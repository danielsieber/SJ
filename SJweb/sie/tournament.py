"""Lists › Tournament: an overall rating of all jumpers from pairwise comparisons.

Every competition and qualification round (all cups; training and trial do not count)
compares each pair of jumpers who jumped in it. The points difference d of one pair
gives a soft win p = Phi(d / (sigma * sqrt 2)) (sigma: noise of one jump), so
one metre ahead counts a little, 20 points ahead almost a full win, a fall not
more than a loss. The comparisons are summed with a weight 0.5 ** (age /
half-life) over the window; the default since 2026-12-14: the age in weeks with jumping (a week
without jumping does not age: no change in the spring break), half-life 4 such weeks, every
competition and qualification jump the same (no cap). Backtest (rating-test/golf_weeks.py,
training.py: the lists since 2023-07 against the competitions of the next 8 weeks): better than
30 calendar days with training half and at most 20 jumps per period for men, the same for women,
and steadier (in the summer a third of the rank changes); training and the cap changed < 0.1 %.
W[i, j] (soft wins of i over j) and N[i, j] (comparisons).

Bradley-Terry on W, N (MM algorithm, Hunter 2004) gives a strength s per
jumper; P(i ahead of j in one jump) = logistic((s_i - s_j) / C_CAL). C_CAL was
fitted by predicting each week of 2025-12 … 2026-12 from the weeks before
(walk-forward, 260 000 pairs; 76 % of the pairs right). Elo: the same on the
chess scale (400 points = odds 10 : 1), median of the rated jumpers 1500.

The tournament of the best (matrix, voting rules) uses per pair
P = (W + K * P_model) / (N + K): pairs that met often count by what happened,
pairs that never met by the model (K pseudo comparisons); Condorcet winner, cycles and
Copeland from it (the maximal lottery was removed on 2026-12-13).

The linear model points = theta_jumper + delta_round (Massey, robust) gives
the expected points difference per jump of a pair.
"""
from __future__ import annotations

import bisect
import json
import math
import time
import sqlite3
from collections import OrderedDict, Counter, defaultdict
from datetime import date, timedelta

import numpy as np

from . import api

C_CAL = 0.80            # calibration of one jump (walk-forward test)
HALF_LIFE = 4           # weeks with jumping (default of the list)
HALF_LIFE_DAYS = 30     # the default when the age is counted in calendar days
DEFAULT_MODE = "weeks"
COUNTED = ("W", "Q")    # the rounds compared: competition and qualification (the default; T/P/Q/C chosen in the page)
ROUND_TYPES = "TPQW"


def round_types(text: str | None) -> tuple:
    """The round types chosen (letters of T, P, Q, W, also C for W) in the order W, Q, T, P; none or
    unknown: COUNTED."""
    chosen = {"C" if c == "W" else c for c in (text or "").upper() if c in "TPQWC"}
    chosen = tuple(t for t in ("W", "Q", "T", "P") if ("C" if t == "W" else t) in chosen)
    return chosen or COUNTED


def _types_key(types: tuple) -> str:
    """The suffix of the stored lists and the cache: none for the default."""
    return "" if tuple(types) == COUNTED else "/" + "".join(types)
TRAINING_WEIGHT = 0.0   # training and trial: left out (before 2026-12-14: 0.5)
JUMP_CAP = 0            # jumps per jumper and World Cup period (0: no cap; before 2026-12-14: 20)
PRIORITY = {"W": 0, "Q": 1, "T": 2, "P": 2}
K_SHRINK = 10.0         # pseudo comparisons at the model value per pair
MIN_COMPARISONS = 25    # weighted comparisons to be rated
ELO_SCALE = 400 / math.log(10)
CUP_NAMES = {"WC": "WC", "OWG": "WC", "WSC": "WC", "GP": "GP", "COC": "COC", "ICOC": "COC", "FC": "FC",
             "AC": "AC", "WJC": "JWSC", "YOG": "JWSC", "OPA": "AC", "CHI": "FC"}
# the level of a jumper: the cup with the most competition rounds (W, Q) in the window
LEVELS = {"M": ("WC", "COC", "FC", "AC"), "W": ("WC", "COC", "AC")}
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
    """(round_id, date, category, fis_code, points, round_type) of every jump in the window."""
    rows = connection.execute("""
        select r.round_id, r.date, c.category, j.fis_code,
          case when j.dpts is not null
               then j.dpts + coalesce(j.jpts, 0) + coalesce(j.gate_pts, 0) + coalesce(j.wpts, 0)
               else j.rpts end as points, r.round_type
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


def _bradley_terry(W: np.ndarray, N: np.ndarray, iters: int = 400, prior: float = 0.5,
                   start: np.ndarray | None = None) -> np.ndarray:
    """start: log strengths to begin with (the list of the month or week before: fewer steps)."""
    n = len(W)
    Wp = W + prior * (N > 0) / max(1, n)
    Np = Wp + Wp.T
    wins = Wp.sum(1)
    pi = np.ones(n) if start is None else np.exp(start - float(np.mean(start)))
    for _ in range(iters):
        new = wins / np.maximum((Np / (pi[:, None] + pi[None, :])).sum(1), 1e-12)
        new /= math.exp(float(np.mean(np.log(np.maximum(new, 1e-300)))))
        if np.max(np.abs(np.log(new) - np.log(pi))) < 1e-7:
            pi = new
            break
        pi = new
    return np.log(pi)


# How the age of a round is counted (window «days» and «half_life» in these units):
#   days     calendar days before the evaluation date
#   freeze   calendar days before the last round up to the evaluation date (a break freezes the list)
#   active   months with competitions (of this gender) before the month of the last round
#   periods  World Cup periods (ranking_period, 7 per season; a round between two periods
#            belongs to the next one) before the period of the last round
#   weeks    weeks with jumping (at least 3 rounds of this gender) before the week of the last
#            round; the window stays in calendar days
MODES = ("days", "freeze", "active", "periods", "weeks")


def _monday(day: str) -> str:
    d = date.fromisoformat(day)
    return (d - timedelta(days=d.weekday())).isoformat()


def _time_units(connection: sqlite3.Connection, gender: str, mode: str):
    """For active/periods/weeks: a function date -> index of its unit (month, period or week)."""
    if mode == "weeks":
        count = Counter()
        for day, n in _plain(connection.execute(
                "select r.date, count(*) from round r join competition c using (comp_id) "
                "where c.gender in (?, 'A') and r.date is not null group by 1", (gender,))):
            count[_monday(day)] += n
        weeks = sorted(w for w, n in count.items() if n >= 3)
        memo: dict = {}

        def unit(day: str) -> int:   # a week without jumping: the next one with
            w = _monday(day)
            if w not in memo:
                memo[w] = bisect.bisect_left(weeks, w)
            return memo[w]
        return unit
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
    ends = [row[2] for row in _periods(connection, gender)]

    def unit(day: str) -> int:
        return bisect.bisect_left(ends, day)               # rounds after the last known period: the next one
    return unit


def _cap(by_round: dict, period_of) -> dict:
    """At most JUMP_CAP jumps per jumper and World Cup period: all competition jumps count; above
    that the qualifications, then training and trial, the latest first."""
    groups = defaultdict(list)
    for k, v in by_round.items():
        for day, _category, f, _points, rtype in v:
            groups[(f, period_of(day))].append((PRIORITY.get(rtype, 2), -int(day.replace("-", "")), k))
    drop = set()
    for (f, _p), jumps in groups.items():
        if len(jumps) > JUMP_CAP:
            jumps.sort()
            drop.update((k, f) for prio, _d, k in jumps[JUMP_CAP:] if prio > 0)
    if not drop:
        return by_round
    out = {k: [r for r in v if (k, r[2]) not in drop] for k, v in by_round.items()}
    return {k: v for k, v in out.items() if len(v) >= 5}


def _day(row) -> str:
    return row[1] or ""


def _periods(connection: sqlite3.Connection, gender: str) -> list[tuple]:
    """(season, period, end) of the World Cup periods by end; the women's lists are known only
    since 2025/26 III: the other periods from the men's lists."""
    own = {(r[0], r[1]): r[2] for r in _plain(connection.execute(
        "select season, period, end from ranking_period where cup = 'WC' and gender = ?", (gender,)))}
    men = {(r[0], r[1]): r[2] for r in _plain(connection.execute(
        "select season, period, end from ranking_period where cup = 'WC' and gender = 'M'"))}
    return sorted(((s, p, e) for (s, p), e in {**men, **own}.items()), key=lambda r: r[2])


def _plain(rows):
    return [tuple(row.values()) if isinstance(row, dict) else tuple(row) for row in rows]


def _model(connection: sqlite3.Connection, gender: str, end: str, days: int, half_life: int,
           mode: str = DEFAULT_MODE, rows: list | None = None, units=None, init: dict | None = None,
           period_of=None, types: tuple = COUNTED) -> dict:
    """types: the round types compared (W, Q, T, P). rows, units, period_of: preloaded jumps (sorted by date), time units and World Cup periods
    (elo_history: many lists)."""
    stamp = api._db_stamp(connection)
    key = (stamp, gender, end, days, half_life, mode, tuple(types))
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
    unit = units or (_time_units(connection, gender, mode) if mode in ("active", "periods", "weeks") else None)
    reach = days if unit is None or mode == "weeks" else 31 * days if mode == "active" else 120 * days
    start = (end_day - timedelta(days=reach)).isoformat()
    by_round = defaultdict(list)
    stop = end_day.isoformat()
    source = (_rows(connection, gender, start, stop) if rows is None
              else rows[bisect.bisect_right(rows, start, key=_day):bisect.bisect_right(rows, stop, key=_day)])
    for round_id, day, category, fis_code, points, rtype in source:
        if points is not None and fis_code is not None and day and rtype in types:
            by_round[round_id].append((day, category, fis_code, float(points), rtype))
    by_round = {k: v for k, v in by_round.items() if len(v) >= 5}
    if unit is not None:
        now = unit(end_day.isoformat())
        age_of = {k: now - unit(v[0][0]) for k, v in by_round.items()}
        if mode != "weeks":
            by_round = {k: v for k, v in by_round.items() if age_of[k] < days}
        if by_round:
            start = min(v[0][0] for v in by_round.values())
    if JUMP_CAP:
        by_round = _cap(by_round, period_of or _time_units(connection, gender, "periods"))
    jumpers = sorted({r[2] for v in by_round.values() for r in v})
    ji = {f: i for i, f in enumerate(jumpers)}
    rounds = sorted(by_round)
    J, R = len(jumpers), len(rounds)
    weight = {}
    obs_j, obs_r, y, w0 = [], [], [], []
    cups = defaultdict(Counter)
    competition = defaultdict(Counter)   # competition rounds (W, Q) per cup: the level
    last = {}
    for r_index, k in enumerate(rounds):
        v = by_round[k]
        age = (end_day - date.fromisoformat(v[0][0])).days if unit is None else age_of[k]
        weight[k] = (0.5 ** (age / half_life) if half_life else 1.0)
        for day, category, f, points, rtype in v:
            obs_j.append(ji[f]); obs_r.append(r_index); y.append(points); w0.append(weight[k])
            cups[f][CUP_NAMES.get(category, category)] += 1
            if rtype in ("W", "Q"):
                competition[f][CUP_NAMES.get(category, category)] += 1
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
    strength = _bradley_terry(W, N, start=None if init is None else np.array([init.get(f, 0.0) for f in jumpers]))
    # uncertainty: Fisher information of Bradley-Terry (graph Laplacian)
    P = 1.0 / (1.0 + np.exp(-(strength[:, None] - strength[None, :])))
    L = -(N * P * (1 - P))
    np.fill_diagonal(L, 0.0)
    np.fill_diagonal(L, -L.sum(1))
    # a weak prior (variance 1 / 0.05 = 20 logits²) keeps jumpers with hardly any links from blowing it up
    cov = np.linalg.inv(L + 0.05 * np.eye(J)) if rows is None else None
    model = dict(jumpers=jumpers, ji=ji, strength=strength, theta=theta, sigma=sigma, W=W, N=N, C=C,
                 cov=cov, cups=cups, competition=competition, last=last, by_round=by_round, start=start, end=end)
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


def level(rounds: Counter | None, gender: str) -> str:
    """WC, COC, FC, AC (women: WC, COC, AC): the level with the most competition rounds, a tie the higher one;
    «other» without a competition round in these cups."""
    levels = LEVELS.get(gender, LEVELS["M"])
    if not rounds or not any(rounds[c] for c in levels):
        return "other"
    most = max(rounds[c] for c in levels)
    return next(c for c in levels if rounds[c] == most)


def tournament(connection: sqlite3.Connection, gender: str = "M", half_life: int = HALF_LIFE, days: int = 365,
               top: int = 30, until: str | None = None, compare: int = 7, mode: str = DEFAULT_MODE,
               types: tuple = COUNTED) -> dict:
    end = until or _last_day(connection)
    model = _model(connection, gender, end, days, half_life, mode, types=types)
    # the same list «compare» days before: who moved up or down
    before = {}
    if compare:
        then = (date.fromisoformat(end) - timedelta(days=compare)).isoformat()
        before = dict(zip(("rank", "elo"), _ranks(_model(connection, gender, then, days, half_life, mode, types=types))))
        before["until"] = then
    names = _names(connection)
    base = {"kind": "tournament", "gender": gender, "half_life": half_life, "days": days, "mode": mode, "until": end,
            "training_weight": TRAINING_WEIGHT, "cap": JUMP_CAP, "counted": list(types),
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
    per_nation = Counter()
    for rank, i in enumerate(rated, 1):
        f = J[i]
        name, nsa, _ = names.get(f, (str(f), "", ""))
        per_nation[nsa] += 1
        rows.append({"rank": rank, "fis_code": f, "name": name, "nsa": nsa, "nsa_rank": per_nation[nsa],
                     "elo": round(float(elo[i])),
                     "se": round(float(se[i])), "theta": round(float(model["theta"][i] - model["theta"][best]), 1),
                     "p_first": round(1 / (1 + math.exp(-(s[i] - s[best]) / C_CAL)), 3),
                     "comparisons": round(float(N[i].sum())), "rounds": int(sum(model["cups"][f].values())),
                     "cups": dict(model["cups"][f].most_common()), "last": model["last"].get(f),
                     # the level from the competition rounds; only training or trial chosen: from these
                     "level": level(model.get("competition", {}).get(f) or model["cups"].get(f), gender)})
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
        "votes": {"condorcet": J[core[condorcet[0]]] if condorcet else None,
                    "copeland": [int(x) for x in beats], "borda": [rank_of(borda)[k] for k in range(top)],
                    "cycles": cyc, "triads": tot},
    })
    return base


def head_to_head(connection: sqlite3.Connection, a: int, b: int, gender: str = "M", half_life: int = HALF_LIFE,
                 days: int = 365, until: str | None = None, mode: str = DEFAULT_MODE,
                 types: tuple = COUNTED) -> dict:
    """Prediction and the direct meetings of two jumpers in the window (rounds of the types chosen)."""
    end = until or _last_day(connection)
    model = _model(connection, gender, end, days, half_life, mode, types=types)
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
    # newest first, within a day the last round on top (round ids in the order of the rounds)
    meetings.sort(key=lambda m: (m["date"], m["round_id"]), reverse=True)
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
HISTORY_VARIANTS = {   # mode, window, half-life (in the units of the mode; weeks: window in days)
    "weeks": ("weeks", 365, HALF_LIFE),
    "days": ("days", 365, HALF_LIFE_DAYS),
    "freeze": ("freeze", 365, HALF_LIFE_DAYS),
    "active": ("active", 7, 3),
    "periods": ("periods", 7, 3),
}
_HISTORY: dict = {}


def history_dates(start: str, end: str, step: str = "month") -> list[str]:
    """The evaluation dates from start to end: start itself, the 1st of each month (step month) or
    each Monday (step week), and end itself (the last update or the date chosen)."""
    first, last = date.fromisoformat(start), date.fromisoformat(end)
    out = []
    if step == "week":
        day = first + timedelta(days=(7 - first.weekday()) % 7)
        while day <= last:
            out.append(day.isoformat())
            day += timedelta(days=7)
    else:
        y, m = first.year, first.month + (first.day > 1)
        while True:
            y, m = y + (m - 1) // 12, (m - 1) % 12 + 1
            day = date(y, m, 1)
            if day > last:
                break
            out.append(day.isoformat())
            m += 1
    if not out or out[0] != start:
        out.insert(0, start)
    if out[-1] != end:
        out.append(end)
    return out


ROMAN = ("I", "II", "III", "IV", "V", "VI", "VII")


def period_points(connection: sqlite3.Connection, gender: str, start: str, end: str) -> list[tuple[str, str, bool]]:
    """(date, label) per World Cup period from start to end: the day of the last round (all cups,
    this gender) of the period, e.g. ('2026-12-20', '2026/27 III'); a round between two periods
    belongs to the next one. The period still running (after the last known one, or the one with
    end in it): its last round up to end, complete False."""
    periods = _periods(connection, gender)
    days = [row[0] for row in _plain(connection.execute(
        "select distinct r.date from round r join competition c using (comp_id) "
        "where c.gender in (?, 'A') and r.date is not null and r.date <= ? order by 1", (gender, end)))]
    label = lambda season, period: f"{season}/{str(season + 1)[2:]} {ROMAN[period - 1]}"
    points, before = [], ""
    for season, period, last in periods:
        inside = [d for d in days if before < d <= last]
        before = last
        if inside and inside[-1] >= start:
            points.append((inside[-1], label(season, period), last <= end))
        if last >= end:
            return points
    later = [d for d in days if d > before]
    if later and periods and later[-1] >= start:   # the next period, not yet in ranking_period
        season, period, _last = periods[-1]
        season, period = (season, period + 1) if period < 7 else (season + 1, 1)
        points.append((later[-1], label(season, period), False))
    return points


def period_list(connection: sqlite3.Connection, gender: str, end: str | None = None) -> list[dict]:
    """All World Cup periods with jumping up to end (default the last update), newest first:
    label «2026/27 III», day (its last jump: the list), begin (the day after the list of the
    period before: the From of a range) and complete (False: the period running)."""
    end = end or _last_day(connection)
    points = period_points(connection, gender, first_day(connection, gender), end)
    out = []
    for k, (day, label, complete) in enumerate(points):
        begin = (date.fromisoformat(points[k - 1][0]) + timedelta(days=1)).isoformat() if k else first_day(connection, gender)
        out.append({"label": label, "day": day, "begin": begin, "complete": complete})
    return out[::-1]


def default_start(connection: sqlite3.Connection, gender: str, end: str) -> str:
    """Without a From: period VII two seasons back, the closing of the season before the last one
    (on 2026-12-12: 2024/25 VII), so its list and the last season and the one running: one to two
    seasons, quick. Without periods one year before end."""
    periods = period_list(connection, gender, end)
    if periods:
        season = int(periods[0]["label"][:4])
        target = f"{season - 2}/{str(season - 1)[2:]} VII"
        for p in periods:
            if p["label"] == target:
                return p["begin"]
    return (date.fromisoformat(end) - timedelta(days=365)).isoformat()


def first_day(connection: sqlite3.Connection, gender: str) -> str:
    """The first round of this gender in the database (the result lists start in 2015)."""
    row = _plain(connection.execute(
        "select min(r.date) from round r join competition c using (comp_id) where c.gender in (?, 'A')", (gender,)))
    return row[0][0] if row and row[0][0] else "2015-01-01"


def _months_back(end: str, months: int) -> list[str]:
    """The 1st of each of the last «months» months up to the month of end, and end."""
    y, m, _d = (int(x) for x in end.split("-"))
    yy, mm = divmod(y * 12 + m - 1 - months, 12)
    return history_dates(f"{yy}-{mm + 1:02d}-01", end, "month")


MAX_HISTORY_POINTS = 400
_PACE: dict = {}   # seconds per list on this server (gender -> moving average), for the estimate


def history_estimate(connection: sqlite3.Connection, gender: str, variant: str, start: str, end: str,
                     step: str, types: tuple = COUNTED) -> dict:
    """How long elo_history will take: the number of lists times the seconds per list measured on
    this server (the first time a guess); 0 if it is in the cache."""
    dates = ([p[0] for p in period_points(connection, gender, start, end)] if step == "period"
             else history_dates(start, end, step))[-MAX_HISTORY_POINTS:]
    points = len(dates)
    key = (api._db_stamp(connection), gender, variant, start, end, step, MAX_HISTORY_POINTS, tuple(types))
    stored = len(load_lists(connection, gender, variant + _types_key(types), dates)) if dates else 0   # if still valid: read, not computed
    pace = _PACE.get(gender, 0.6)
    return {"points": points, "stored": stored, "seconds_per_list": round(pace, 2), "measured": gender in _PACE,
            "seconds": 0 if key in _HISTORY else round((points - stored) * pace + (2 if stored else 0)),
            "cached": key in _HISTORY, "max_points": MAX_HISTORY_POINTS}


MODEL_VERSION = f"2/{'+'.join(COUNTED)}/{JUMP_CAP}/{C_CAL}/{MIN_COMPARISONS}"


def _checksums(rows: list) -> list[int]:
    """Prefix sums of a checksum per jump (round, jumper, points, type): the checksum of the jumps
    from row a to b is sums[b] - sums[a]; a changed or new jump changes it."""
    sums, total = [0], 0
    for round_id, _day, _category, fis_code, points, rtype in rows:
        total = (total + round_id * 1_000_003 + (fis_code or 0) * 7919
                 + int(round((points or 0) * 10)) * 31 + ord((rtype or "-")[0])) % (1 << 61)
        sums.append(total)
    return sums


def load_lists(connection: sqlite3.Connection, gender: str, variant: str, days: list[str]) -> dict:
    """Stored lists {day: (fingerprint, (rank, elo))}; none if the table is not there (an older
    database opened read-only)."""
    out = {}
    try:
        for day, fingerprint, payload in _plain(connection.execute(
                f"select day, fingerprint, payload from elo_list where gender = ? and variant = ? "
                f"and day in ({','.join('?' * len(days))})", (gender, variant, *days))):
            data = json.loads(payload)
            out[day] = (fingerprint, ({int(f): r for f, r in data["rank"].items()},
                                      {int(f): e for f, e in data["elo"].items()}))
    except sqlite3.Error:
        return {}
    return out


def store_lists(connection: sqlite3.Connection, gender: str, variant: str, lists: list) -> None:
    """lists: (day, fingerprint, (rank, elo)) computed; replaces the stored ones."""
    from .db import now
    with connection:
        connection.executemany(
            "insert into elo_list(gender, variant, day, fingerprint, payload, computed) values (?,?,?,?,?,?) "
            "on conflict(gender, variant, day) do update set fingerprint = excluded.fingerprint, "
            "payload = excluded.payload, computed = excluded.computed",
            [(gender, variant, day, fingerprint,
              json.dumps({"rank": rank, "elo": {f: round(e, 4) for f, e in elo.items()}}), now())
             for day, fingerprint, (rank, elo) in lists])


def elo_history(connection: sqlite3.Connection, gender: str = "M", variant: str = DEFAULT_MODE,
                start: str | None = None, until: str | None = None, step: str = "month",
                store=None, limit: int = MAX_HISTORY_POINTS, types: tuple = COUNTED) -> dict:
    """store(gender, variant, lists): keeps the lists computed (see store_lists); the stored lists
    with the same fingerprint are read instead of computed."""
    """Elo of every rated jumper on the 1st of each month and on the last day. The lists are chained: the median change of the
    jumpers rated in two following months is 0, the last month as in the list (its own median
    1500), so the level does not jump when the field changes (summer, other cups)."""
    mode, days, half_life = HISTORY_VARIANTS[variant]
    end = until or _last_day(connection)
    if not start:
        start = default_start(connection, gender, end)
    stamp = api._db_stamp(connection)
    key = (stamp, gender, variant, start, end, step, limit, tuple(types))
    stored_as = variant + _types_key(types)   # other round types: their own stored lists
    if stamp and key in _HISTORY:
        return _HISTORY[key]
    if step == "period":
        points = period_points(connection, gender, start, end)[-limit:]
        dates, labels = [p[0] for p in points], [p[1] for p in points]
    else:
        dates, labels = history_dates(start, end, step)[-limit:], None
    if not dates:
        return {"kind": "elo_history", "gender": gender, "variant": variant, "step": step, "dates": [],
                "labels": [], "rated": [], "jumpers": [], "jaggedness": None, "seconds": 0}
    began = time.perf_counter()
    reach = days if mode in ("days", "freeze", "weeks") else 31 * days if mode == "active" else 120 * days
    first = (date.fromisoformat(dates[0]) - timedelta(days=reach + 400)).isoformat()
    rows = sorted((r for r in _rows(connection, gender, first, end) if r[1]), key=_day)
    units = _time_units(connection, gender, mode) if mode in ("active", "periods", "weeks") else None
    period_of = _time_units(connection, gender, "periods")
    sums = _checksums(rows)
    stored = load_lists(connection, gender, stored_as, dates)
    lists, init, new = [], None, []
    for d in dates:
        # the jumps the list reads: the window and a margin before (a period, the warm start)
        lo = bisect.bisect_right(rows, (date.fromisoformat(d) - timedelta(days=reach + 130)).isoformat(), key=_day)
        hi = bisect.bisect_right(rows, d, key=_day)
        fingerprint = f"{MODEL_VERSION}{_types_key(types)}|{HISTORY_VARIANTS[variant]}|{hi - lo}|{(sums[hi] - sums[lo]) % (1 << 61)}"
        if d in stored and stored[d][0] == fingerprint:
            lists.append(stored[d][1])
            continue
        model = _model(connection, gender, d, days, half_life, mode, rows, units, init, period_of, types)
        lists.append(_ranks(model))
        new.append((d, fingerprint, lists[-1]))
        if model["jumpers"]:
            init = dict(zip(model["jumpers"], model["strength"]))
    if new:
        pace = (time.perf_counter() - began) / len(new)
        _PACE[gender] = pace if gender not in _PACE else 0.5 * (_PACE[gender] + pace)
        if store:
            try:
                store(gender, stored_as, new)
            except sqlite3.Error:
                pass   # busy (an update running): computed again next time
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
    # change from one list to the next: how jagged the lines are (mean absolute change, best 50)
    steps = []
    for k in range(1, len(dates)):
        best = sorted(lists[k][1], key=lambda f: -lists[k][1][f])[:50]
        steps += [abs(series[f][k] - series[f][k - 1]) for f in best if series[f][k - 1] is not None]
    jumpers = [{"fis_code": f, "name": names.get(f, ("", "", ""))[0], "nsa": names.get(f, ("", "", ""))[1],
                "elo": series[f], "rank": ranks[f]} for f in series]
    result = {"kind": "elo_history", "gender": gender, "variant": variant, "mode": mode, "days": days,
              "counted": list(types),
              "step": step, "labels": labels, "seconds": round(time.perf_counter() - began, 1),
              # the end of each World Cup period in the range (its last jump): lines in the chart
              "period_ends": [[d, l] for d, l, complete in period_points(connection, gender, dates[0], end) if complete],
              "half_life": half_life, "dates": dates, "rated": [len(r) for r, _e in lists],
              "computed": len(new), "stored": len(dates) - len(new),
              "jaggedness": round(sum(steps) / len(steps), 1) if steps else None, "jumpers": jumpers}
    if stamp:
        _HISTORY[key] = result
        while len(_HISTORY) > 16:
            _HISTORY.pop(next(iter(_HISTORY)))
    return result


def precompute(connection: sqlite3.Connection, log=print) -> None:
    """After an import (the nightly update): the default Elo over time of both genders and the weekly
    lists since the first round (Jumper › Info › Form), so a visit only computes the lists changed."""
    end = _last_day(connection)
    for gender in ("M", "W"):
        began = time.perf_counter()
        h = elo_history(connection, gender, DEFAULT_MODE, default_start(connection, gender, end), end, "period",
                        store=lambda g, v, lists: store_lists(connection, g, v, lists))
        log(f"SJELO over time {gender}: {h['computed']} lists computed, {h['stored']} stored ones still valid "
            f"({time.perf_counter() - began:.0f} s)")
        # the weekly lists since the first round (Jumper › Info › Form)
        began = time.perf_counter()
        w = elo_history(connection, gender, DEFAULT_MODE, first_day(connection, gender), end,
                        "week", store=lambda g, v, lists: store_lists(connection, g, v, lists), limit=5000)
        log(f"SJELO weekly {gender}: {w['computed']} lists computed ({time.perf_counter() - began:.0f} s)")
