"""Lists › Tournament: an overall rating of all jumpers from pairwise comparisons.

Every round (competition, qualification, training, trial; all cups) compares
each pair of jumpers who jumped in it. The points difference d of one pair
gives a soft win p = Phi(d / (sigma * sqrt 2)) (sigma: noise of one jump), so
one metre ahead counts a little, 20 points ahead almost a full win, a fall not
more than a loss. The comparisons are summed with a weight 0.5 ** (age /
half-life) over the window (default 365 days, half-life 90 days):
W[i, j] (soft wins of i over j) and N[i, j] (comparisons).

Bradley-Terry on W, N (MM algorithm, Hunter 2004) gives a strength s per
jumper; P(i ahead of j in one jump) = logistic((s_i - s_j) / C_CAL). C_CAL was
fitted by predicting each week of 2025-12 … 2026-12 from the weeks before
(walk-forward, 260 000 pairs; 76 % of the pairs right). Elo: the same on the
chess scale (400 points = odds 10 : 1), median of the rated jumpers 1500.

The tournament of the best (matrix, voting rules) uses per pair
P = (W + K * P_model) / (N + K): pairs that met often count by what happened,
pairs that never met by the model (K pseudo comparisons). Maximal lottery: the
optimal mixed strategy of the symmetric zero-sum game with the margins
M = P - P^T (Fishburn; Brandl, Brandt, Seedig 2016).

The linear model points = theta_jumper + delta_round (Massey, robust) gives
the expected points difference per jump of a pair.
"""
from __future__ import annotations

import bisect
import math
import sqlite3
from collections import OrderedDict, Counter, defaultdict
from datetime import date, timedelta

import numpy as np

from . import api

C_CAL = 0.80            # calibration of one jump (walk-forward test)
K_SHRINK = 10.0         # pseudo comparisons at the model value per pair
MIN_COMPARISONS = 25    # weighted comparisons to be rated
ELO_SCALE = 400 / math.log(10)
CUP_NAMES = {"WC": "WC", "OWG": "WC", "WSC": "WC", "GP": "GP", "COC": "COC", "ICOC": "COC", "FC": "FC",
             "AC": "AC", "WJC": "JWSC", "YOG": "JWSC", "OPA": "AC", "CHI": "FC"}
_CACHE: "OrderedDict[tuple, dict]" = OrderedDict()


def _erf(x: np.ndarray) -> np.ndarray:
    """erf, vectorised (Abramowitz-Stegun 7.1.26, error < 1.5e-7)."""
    x = np.asarray(x, dtype=float)
    a = np.abs(x)
    t = 1.0 / (1.0 + 0.3275911 * a)
    y = 1.0 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * np.exp(-a * a)
    return np.sign(x) * y


def _phi(x: np.ndarray) -> np.ndarray:
    return 0.5 * (1.0 + _erf(np.asarray(x, dtype=float) / math.sqrt(2.0)))


def _rows(connection: sqlite3.Connection, gender: str, start: str, end: str):
    """(round_id, date, category, fis_code, points) of every jump in the window."""
    rows = connection.execute("""
        select r.round_id, r.date, c.category, j.fis_code,
          case when j.dpts is not null
               then j.dpts + coalesce(j.jpts, 0) + coalesce(j.gate_pts, 0) + coalesce(j.wpts, 0)
               else j.rpts end as points
        from jump j join round r using (round_id) join competition c using (comp_id)
          join jumper p on p.fis_code = j.fis_code
        where (j.status is null or j.status = 'Not Qualified') and p.gender = ?
          and r.date > ? and r.date <= ?""", (gender, start, end)).fetchall()
    return [tuple(row.values()) if isinstance(row, dict) else tuple(row) for row in rows]


def _massey(obs_j, obs_r, y, w0, J, R, ridge=3.0):
    """points = theta + delta_round, weighted, robust (Huber); returns theta and sigma."""
    theta = np.zeros(J)
    delta = np.bincount(obs_r, w0 * y, R) / np.bincount(obs_r, w0, R)
    rw = np.ones_like(y)
    sigma = 10.0
    for _ in range(8):
        w = w0 * rw
        for _ in range(30):
            theta = np.bincount(obs_j, w * (y - delta[obs_r]), J) / (np.bincount(obs_j, w, J) + ridge)
            delta = np.bincount(obs_r, w * (y - theta[obs_j]), R) / np.bincount(obs_r, w, R)
        resid = y - theta[obs_j] - delta[obs_r]
        sigma = max(1.4826 * float(np.median(np.abs(resid))), 1.0)
        a = np.abs(resid)
        rw = np.where(a <= 1.5 * sigma, 1.0, 1.5 * sigma / np.maximum(a, 1e-9))
    return theta, sigma


def _bradley_terry(W: np.ndarray, N: np.ndarray, iters: int = 400, prior: float = 0.5) -> np.ndarray:
    n = len(W)
    Wp = W + prior * (N > 0) / max(1, n)
    Np = Wp + Wp.T
    wins = Wp.sum(1)
    pi = np.ones(n)
    for _ in range(iters):
        new = wins / np.maximum((Np / (pi[:, None] + pi[None, :])).sum(1), 1e-12)
        new /= math.exp(float(np.mean(np.log(np.maximum(new, 1e-300)))))
        if np.max(np.abs(np.log(new) - np.log(pi))) < 1e-7:
            pi = new
            break
        pi = new
    return np.log(pi)


def maximal_lottery(M: np.ndarray, iters: int = 20000) -> tuple[np.ndarray, float]:
    """Optimal mixed strategy of the symmetric zero-sum game M (skew-symmetric): multiplicative
    weights against a best response, averaged; value >= 0 up to the convergence."""
    n = len(M)
    x = np.ones(n) / n
    avg = np.zeros(n)
    for _ in range(iters):
        j = int(np.argmin(x @ M))
        x = x * np.exp(0.05 * M[:, j])
        x /= x.sum()
        avg += x
    p = avg / iters
    p[p < 1e-3] = 0.0
    p /= p.sum()
    return p, float((p @ M).min())


# How the age of a round is counted (window «days» and «half_life» in these units):
#   days     calendar days before the evaluation date
#   freeze   calendar days before the last round up to the evaluation date (a break freezes the list)
#   active   months with competitions (of this gender) before the month of the last round
#   periods  World Cup periods (ranking_period, 7 per season; a round between two periods
#            belongs to the next one) before the period of the last round
MODES = ("days", "freeze", "active", "periods")


def _time_units(connection: sqlite3.Connection, gender: str, mode: str):
    """For active/periods: a function date -> index of its unit (month or period)."""
    if mode == "active":
        months = sorted({row[0] for row in _plain(connection.execute(
            "select substr(r.date, 1, 7), count(*) from round r join competition c using (comp_id) "
            "where c.gender in (?, 'A') and r.date is not null group by 1 having count(*) >= 3", (gender,)))})
        index = {m: k for k, m in enumerate(months)}

        def unit(day: str) -> int:
            month = day[:7]
            if month in index:
                return index[month]
            return sum(1 for m in months if m < month)    # a month without competitions: the next one
        return unit
    ends = [row[0] for row in _plain(connection.execute(
        "select end from ranking_period where cup = 'WC' and gender = ? order by end", (gender,)))]
    if not ends:
        ends = [row[0] for row in _plain(connection.execute(
            "select end from ranking_period where cup = 'WC' and gender = 'M' order by end"))]

    def unit(day: str) -> int:
        return sum(1 for e in ends if e < day)              # rounds after the last known period: the next one
    return unit


def _day(row) -> str:
    return row[1] or ""


def _plain(rows):
    return [tuple(row.values()) if isinstance(row, dict) else tuple(row) for row in rows]


def _model(connection: sqlite3.Connection, gender: str, end: str, days: int, half_life: int,
           mode: str = "days", rows: list | None = None, units=None) -> dict:
    """rows, units: preloaded jumps (sorted by date) and time units (elo_history: many lists)."""
    stamp = api._db_stamp(connection)
    key = (stamp, gender, end, days, half_life, mode)
    if stamp and key in _CACHE and rows is None:
        _CACHE.move_to_end(key)
        return _CACHE[key]
    end_day = date.fromisoformat(end)
    if mode != "days" and rows is not None:
        k = bisect.bisect_right(rows, end, key=_day)
        if k:
            end_day = date.fromisoformat(rows[k - 1][1])
    elif mode != "days":   # count from the last round up to the evaluation date
        row = _plain(connection.execute(
            "select max(r.date) from round r join competition c using (comp_id) "
            "where c.gender in (?, 'A') and r.date <= ?", (gender, end)))
        if row and row[0][0]:
            end_day = date.fromisoformat(row[0][0])
    unit = units or (_time_units(connection, gender, mode) if mode in ("active", "periods") else None)
    reach = days if unit is None else 31 * days if mode == "active" else 120 * days
    start = (end_day - timedelta(days=reach)).isoformat()
    by_round = defaultdict(list)
    stop = end_day.isoformat()
    source = (_rows(connection, gender, start, stop) if rows is None
              else rows[bisect.bisect_right(rows, start, key=_day):bisect.bisect_right(rows, stop, key=_day)])
    for round_id, day, category, fis_code, points in source:
        if points is not None and fis_code is not None and day:
            by_round[round_id].append((day, category, fis_code, float(points)))
    by_round = {k: v for k, v in by_round.items() if len(v) >= 5}
    if unit is not None:
        now = unit(end_day.isoformat())
        age_of = {k: now - unit(v[0][0]) for k, v in by_round.items()}
        by_round = {k: v for k, v in by_round.items() if age_of[k] < days}
        if by_round:
            start = min(v[0][0] for v in by_round.values())
    jumpers = sorted({r[2] for v in by_round.values() for r in v})
    ji = {f: i for i, f in enumerate(jumpers)}
    rounds = sorted(by_round)
    J, R = len(jumpers), len(rounds)
    weight = {}
    obs_j, obs_r, y, w0 = [], [], [], []
    cups = defaultdict(Counter)
    last = {}
    for r_index, k in enumerate(rounds):
        v = by_round[k]
        age = (end_day - date.fromisoformat(v[0][0])).days if unit is None else age_of[k]
        weight[k] = 0.5 ** (age / half_life) if half_life else 1.0
        for day, category, f, points in v:
            obs_j.append(ji[f]); obs_r.append(r_index); y.append(points); w0.append(weight[k])
            cups[f][CUP_NAMES.get(category, category)] += 1
            last[f] = max(last.get(f, ""), day)
    if not J:
        return {"jumpers": [], "ji": {}}
    obs_j, obs_r = np.array(obs_j), np.array(obs_r)
    y, w0 = np.array(y), np.array(w0)
    theta, sigma = _massey(obs_j, obs_r, y, w0, J, R)
    s2 = sigma * math.sqrt(2.0)
    W = np.zeros((J, J)); N = np.zeros((J, J)); C = np.zeros((J, J))
    for k in rounds:
        v = by_round[k]
        ii = np.array([ji[r[2]] for r in v])
        sc = np.array([r[3] for r in v])
        p = _phi((sc[:, None] - sc[None, :]) / s2)
        W[np.ix_(ii, ii)] += weight[k] * p
        N[np.ix_(ii, ii)] += weight[k]
        C[np.ix_(ii, ii)] += 1
    for m in (W, N, C):
        np.fill_diagonal(m, 0.0)
    strength = _bradley_terry(W, N)
    # uncertainty: Fisher information of Bradley-Terry (graph Laplacian)
    P = 1.0 / (1.0 + np.exp(-(strength[:, None] - strength[None, :])))
    L = -(N * P * (1 - P))
    np.fill_diagonal(L, 0.0)
    np.fill_diagonal(L, -L.sum(1))
    # a weak prior (variance 1 / 0.05 = 20 logits²) keeps jumpers with hardly any links from blowing it up
    cov = np.linalg.inv(L + 0.05 * np.eye(J)) if rows is None else None
    model = dict(jumpers=jumpers, ji=ji, strength=strength, theta=theta, sigma=sigma, W=W, N=N, C=C,
                 cov=cov, cups=cups, last=last, by_round=by_round, start=start, end=end)
    if stamp and rows is None:
        _CACHE[key] = model
        while len(_CACHE) > 12:
            _CACHE.popitem(last=False)
    return model


def _last_day(connection: sqlite3.Connection) -> str:
    row = connection.execute("select max(date) from round").fetchone()
    value = row["max(date)"] if isinstance(row, dict) else row[0]
    return value or date.today().isoformat()


def _names(connection: sqlite3.Connection) -> dict:
    out = {}
    for row in connection.execute("select fis_code, surname, firstname, nsa from jumper"):
        f, s, fn, nsa = (row["fis_code"], row["surname"], row["firstname"], row["nsa"]) if isinstance(row, dict) else row
        out[f] = (f"{s or ''} {fn or ''}".strip(), nsa, s or "")
    return out


def _ranks(model: dict) -> tuple[dict, dict]:
    """rank and Elo per fis_code of the rated jumpers of a model."""
    if not model["jumpers"]:
        return {}, {}
    s, N, J = model["strength"], model["N"], model["jumpers"]
    rated = [i for i in np.argsort(-s) if N[i].sum() >= MIN_COMPARISONS]
    if not rated:
        return {}, {}
    median = float(np.median(s[rated]))
    return ({J[i]: r + 1 for r, i in enumerate(rated)},
            {J[i]: 1500 + ELO_SCALE * (float(s[i]) - median) / C_CAL for i in rated})


def tournament(connection: sqlite3.Connection, gender: str = "M", half_life: int = 90, days: int = 365,
               top: int = 30, until: str | None = None, compare: int = 7) -> dict:
    end = until or _last_day(connection)
    model = _model(connection, gender, end, days, half_life)
    # the same list «compare» days before: who moved up or down
    before = {}
    if compare:
        then = (date.fromisoformat(end) - timedelta(days=compare)).isoformat()
        before = dict(zip(("rank", "elo"), _ranks(_model(connection, gender, then, days, half_life))))
        before["until"] = then
    names = _names(connection)
    base = {"kind": "tournament", "gender": gender, "half_life": half_life, "days": days, "until": end,
            "available": [{"season": end, "label": end}], "rows": []}
    if not model["jumpers"]:
        return base
    J, N, s, cov = model["jumpers"], model["N"], model["strength"], model["cov"]
    rated = [i for i in np.argsort(-s) if N[i].sum() >= MIN_COMPARISONS]
    if not rated:
        return base
    median = float(np.median(s[rated]))
    elo = 1500 + ELO_SCALE * (s - median) / C_CAL
    # standard error against the field (the rated jumpers): var(s_i − mean of the rated)
    sub = cov[:, rated]
    var = np.diag(cov) - 2 * sub.mean(1) + float(cov[np.ix_(rated, rated)].mean())
    se = ELO_SCALE * np.sqrt(np.maximum(var, 0)) / C_CAL
    best = rated[0]
    rows = []
    for rank, i in enumerate(rated, 1):
        f = J[i]
        name, nsa, _ = names.get(f, (str(f), "", ""))
        rows.append({"rank": rank, "fis_code": f, "name": name, "nsa": nsa, "elo": round(float(elo[i])),
                     "se": round(float(se[i])), "theta": round(float(model["theta"][i] - model["theta"][best]), 1),
                     "p_first": round(1 / (1 + math.exp(-(s[i] - s[best]) / C_CAL)), 3),
                     "comparisons": round(float(N[i].sum())), "rounds": int(sum(model["cups"][f].values())),
                     "cups": dict(model["cups"][f].most_common()), "last": model["last"].get(f)})
        if before:
            old = before["rank"].get(f)
            rows[-1]["move"] = (old - rank) if old else None   # + up, − down, None: new in the list
            rows[-1]["elo_change"] = (float(elo[i]) - before["elo"][f]) if old else None
    if before:
        # the anchor (median 1500) moves with the jumpers coming and going: the shift of all is no change
        common = [r["elo_change"] for r in rows if r["elo_change"] is not None]
        shift = float(np.median(common)) if common else 0.0
        for r in rows:
            if r["elo_change"] is not None:
                r["elo_change"] = round(r["elo_change"] - shift)
    # the tournament of the best: P in (0, 1) per pair, the voting rules
    top = max(5, min(top, 50, len(rated)))
    core = rated[:top]
    Pm = 1 / (1 + np.exp(-(s[core][:, None] - s[core][None, :]) / C_CAL))
    Wc, Nc = model["W"][np.ix_(core, core)], N[np.ix_(core, core)]
    P = (Wc + K_SHRINK * Pm) / (Nc + K_SHRINK)
    np.fill_diagonal(P, 0.5)
    M = P - P.T
    lottery, value = maximal_lottery(M)
    beats = (M > 0).sum(1)
    condorcet = [k for k in range(top) if beats[k] == top - 1]
    observed = np.where(Nc > 0, Wc / np.maximum(Nc, 1e-9), -1.0)
    cyc = tot = 0
    for a in range(top):
        for b in range(a + 1, top):
            for c in range(b + 1, top):
                tot += 1
                signs = np.sign([M[a, b], M[b, c], M[c, a]])
                if abs(signs.sum()) == 3:
                    cyc += 1
    borda = P.sum(1) - 0.5
    rank_of = lambda a: {int(i): r + 1 for r, i in enumerate(np.argsort(-a, kind="stable"))}
    base.update({
        "rows": rows, "sigma": round(model["sigma"], 2), "c": C_CAL, "k": K_SHRINK, "start": model["start"],
        "rounds": len(model["by_round"]), "jumpers": len(J), "compare": compare,
        "compare_until": before.get("until"),
        "matrix": {"fis": [J[i] for i in core], "names": [names.get(J[i], ("", "", str(J[i])))[2] for i in core],
                   "p": np.round(P, 3).tolist(), "model": np.round(Pm, 3).tolist(),
                   "observed": np.round(observed, 3).tolist(), "n": np.round(Nc, 1).tolist(),
                   "meetings": model["C"][np.ix_(core, core)].astype(int).tolist()},
        "lottery": {"p": np.round(lottery, 4).tolist(), "value": round(value, 4),
                    "condorcet": J[core[condorcet[0]]] if condorcet else None,
                    "copeland": [int(x) for x in beats], "borda": [rank_of(borda)[k] for k in range(top)],
                    "cycles": cyc, "triads": tot},
    })
    return base


def head_to_head(connection: sqlite3.Connection, a: int, b: int, gender: str = "M", half_life: int = 90,
                 days: int = 365, until: str | None = None) -> dict:
    """Prediction and the direct meetings of two jumpers in the window."""
    end = until or _last_day(connection)
    model = _model(connection, gender, end, days, half_life)
    ji = model.get("ji", {})
    names = _names(connection)
    out = {"a": a, "b": b, "names": [names.get(a, (str(a),))[0], names.get(b, (str(b),))[0]]}
    if a not in ji or b not in ji:
        return {**out, "error": "not in the window"}
    i, j = ji[a], ji[b]
    s, cov = model["strength"], model["cov"]
    d = (s[i] - s[j]) / C_CAL
    p1 = 1 / (1 + math.exp(-d))
    # a competition of two jumps: the logit of one jump as a normal quantile, times sqrt 2
    z = math.sqrt(2) * math.sqrt(math.pi / 8) * d
    p2 = 0.5 * (1 + math.erf(z / math.sqrt(2)))
    se = math.sqrt(max(cov[i, i] + cov[j, j] - 2 * cov[i, j], 0)) / C_CAL
    meetings = []
    for k, v in model["by_round"].items():
        pa = [r for r in v if r[2] == a]
        pb = [r for r in v if r[2] == b]
        if pa and pb:
            meetings.append({"date": pa[0][0], "cup": CUP_NAMES.get(pa[0][1], pa[0][1]), "round_id": k,
                             "a": round(pa[0][3], 1), "b": round(pb[0][3], 1)})
    meetings.sort(key=lambda m: m["date"], reverse=True)
    types = {}
    if meetings:
        q = ",".join("?" * len(meetings))
        for row in connection.execute(f"""select r.round_id, r.round_type, co.place from round r
                join competition co using (comp_id) where r.round_id in ({q})""", [m["round_id"] for m in meetings]):
            rid, rt, place = (row["round_id"], row["round_type"], row["place"]) if isinstance(row, dict) else row
            types[rid] = (rt, place)
    for m in meetings:
        m["type"], m["place"] = types.get(m["round_id"], ("", ""))
    ahead = sum(1 for m in meetings if m["a"] > m["b"])
    return {**out, "p_jump": round(p1, 3), "p_comp": round(p2, 3),
            "elo_diff": round(ELO_SCALE * d), "elo_se": round(ELO_SCALE * se),
            "points": round(float(model["theta"][i] - model["theta"][j]), 1), "sigma": round(model["sigma"], 1),
            "meetings": meetings[:40], "count": len(meetings), "ahead": ahead,
            "mean_diff": round(float(np.mean([m["a"] - m["b"] for m in meetings])), 1) if meetings else None,
            "soft": round(float(model["W"][i, j] / model["N"][i, j]), 3) if model["N"][i, j] > 0 else None}


# ---------- Elo over time (Lists › Elo, chart): one list a month, chained ----------
HISTORY_VARIANTS = {   # mode, window, half-life (in the units of the mode)
    "days": ("days", 180, 30),
    "freeze": ("freeze", 180, 30),
    "active": ("active", 7, 3),
    "periods": ("periods", 7, 3),
}
_HISTORY: dict = {}


def _months_back(end: str, months: int) -> list[str]:
    """The evaluation dates: the day of end in each of the last «months» months, oldest first."""
    y, m, d = (int(x) for x in end.split("-"))
    out = []
    for k in range(months, -1, -1):
        yy, mm = divmod(y * 12 + m - 1 - k, 12)
        mm += 1
        dd = min(d, 28 if mm == 2 else 30 if mm in (4, 6, 9, 11) else 31)
        out.append(f"{yy}-{mm:02d}-{dd:02d}")
    return out


def elo_history(connection: sqlite3.Connection, gender: str = "M", variant: str = "periods",
                months: int = 60, until: str | None = None) -> dict:
    """Elo of every rated jumper once a month. The lists are chained: the median change of the
    jumpers rated in two following months is 0, the last month as in the list (its own median
    1500), so the level does not jump when the field changes (summer, other cups)."""
    mode, days, half_life = HISTORY_VARIANTS[variant]
    end = until or _last_day(connection)
    stamp = api._db_stamp(connection)
    key = (stamp, gender, variant, months, end)
    if stamp and key in _HISTORY:
        return _HISTORY[key]
    dates = _months_back(end, months)
    reach = days if mode in ("days", "freeze") else 31 * days if mode == "active" else 120 * days
    first = (date.fromisoformat(dates[0]) - timedelta(days=reach + 400)).isoformat()
    rows = sorted((r for r in _rows(connection, gender, first, end) if r[1]), key=_day)
    units = _time_units(connection, gender, mode) if mode in ("active", "periods") else None
    lists = [_ranks(_model(connection, gender, d, days, half_life, mode, rows, units)) for d in dates]
    shift = [0.0] * len(dates)
    for k in range(len(dates) - 1, 0, -1):
        a, b = lists[k - 1][1], lists[k][1]
        common = sorted(b[f] + shift[k] - a[f] for f in a if f in b)
        shift[k - 1] = common[len(common) // 2] if common else shift[k]
    names = _names(connection)
    series: dict[int, list] = defaultdict(lambda: [None] * len(dates))
    ranks: dict[int, list] = defaultdict(lambda: [None] * len(dates))
    for k, (rank, elo) in enumerate(lists):
        for f, e in elo.items():
            series[f][k] = round(e + shift[k])
            ranks[f][k] = rank[f]
    # month-to-month change: how jagged the lines are (mean absolute change, best 50 of each month)
    steps = []
    for k in range(1, len(dates)):
        best = sorted(lists[k][1], key=lambda f: -lists[k][1][f])[:50]
        steps += [abs(series[f][k] - series[f][k - 1]) for f in best if series[f][k - 1] is not None]
    jumpers = [{"fis_code": f, "name": names.get(f, ("", "", ""))[0], "nsa": names.get(f, ("", "", ""))[1],
                "elo": series[f], "rank": ranks[f]} for f in series]
    result = {"kind": "elo_history", "gender": gender, "variant": variant, "mode": mode, "days": days,
              "half_life": half_life, "dates": dates, "rated": [len(r) for r, _e in lists],
              "jaggedness": round(sum(steps) / len(steps), 1) if steps else None, "jumpers": jumpers}
    if stamp:
        _HISTORY[key] = result
        while len(_HISTORY) > 16:
            _HISTORY.pop(next(iter(_HISTORY)))
    return result
