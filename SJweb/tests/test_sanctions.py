import io
import unittest

import openpyxl

from sie import db, sanctions


def workbook(rows):
    book = openpyxl.Workbook()
    sheet = book.active
    sheet.append(["Sanctions 2027 Ski Jumping"])
    head = ["Function", "Fiscode", "Lastname", "Firstname", "Gender", "Nationcode", "Sanctions", "Violations",
            "Violation_remarks", "Race_date", "Category", "Place", "Race", "Codex", "Card", "Card_status", "Valid_from",
            "Valid_until", "Superseded_by", "Red_card_number", "Suspension_level", "Suspension_competitions",
            "Suspension_from", "Suspension_until", "Start_authorized_from", "Suspension_status",
            "Suspended_competitions", "NSA_quota_reduction", "NSA_quota_events"]
    sheet.append(head)
    for row in rows:
        sheet.append([row.get(h) for h in head])
    data = io.BytesIO()
    book.save(data)
    return data.getvalue()


class SanctionsTest(unittest.TestCase):
    def test_read_and_save(self):
        data = workbook([
            {"Function": "Athlete", "Fiscode": 7091, "Lastname": "PREVC", "Firstname": "Domen", "Gender": "M",
             "Nationcode": "SLO", "Sanctions": "Disqualification (DSQ)", "Violations": "SCE C 10 - Missing helmet conformity label",
             "Race_date": "06.12.2026", "Category": "QUA", "Place": "Wisla", "Codex": "0080", "Card": "Red",
             "Card_status": "Active", "Valid_from": "06.12.2026", "Valid_until": "05.12.2027", "Red_card_number": 1,
             "Suspension_competitions": 2, "Start_authorized_from": "13.12.2026", "NSA_quota_reduction": 1},
            {"Function": "Athlete", "Fiscode": 7091, "Lastname": "PREVC", "Firstname": "Domen", "Gender": "M",
             "Sanctions": "Not permitted to start (NPS)", "Codex": "0296", "Card": "Yellow", "Race_date": "04.10.2026",
             "Superseded_by": "Red card of 06.12.2026 (Codex 0080)"},
        ])
        season, rows = sanctions.read(data)
        self.assertEqual(season, 2027)
        self.assertEqual(rows[0]["codex"], "2027JP0080")
        self.assertEqual(rows[0]["race_date"], "2026-12-06")
        self.assertEqual(rows[0]["start_from"], "2026-12-13")
        self.assertEqual(rows[0]["name"], "PREVC Domen")
        self.assertEqual(rows[1]["sanction"], "NPS")
        connection = db.connect(":memory:")
        self.assertEqual(sanctions.save(connection, season, rows), 2)
        self.assertEqual(sanctions.save(connection, season, rows[:1]), 1)   # the list replaces the season
        self.assertEqual(connection.execute("SELECT COUNT(*) FROM fis_sanction").fetchone()[0], 1)


if __name__ == "__main__":
    unittest.main()
