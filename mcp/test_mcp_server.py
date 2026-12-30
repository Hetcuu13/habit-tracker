#!/usr/bin/env python3
"""Unit tests for Habit Tracker MCP Server operations and weekly skip rules."""

import tempfile
import unittest
from pathlib import Path

from mcp_server import (
    monday_of_week,
    op_add_habit,
    op_add_todo,
    op_get_today_status,
    op_reset_bad_habit,
    op_toggle_habit_progress,
    op_use_skip,
)


class TestHabitTrackerMCP(unittest.TestCase):
    def setUp(self):
        self.tmp_dir = tempfile.TemporaryDirectory()
        self.habits_file = Path(self.tmp_dir.name) / "habits.json"

    def tearDown(self):
        self.tmp_dir.cleanup()

    def test_add_habits_todos_and_get_status(self):
        h1 = op_add_habit(
            name="Uống nước",
            habit_type="counter",
            target=8,
            unit="ly",
            step=2,
            target_time="08:00",
            file_path=self.habits_file,
        )
        self.assertTrue(h1["ok"])

        h2 = op_add_habit(
            name="Thiền sáng",
            habit_type="boolean",
            target_time="07:00",
            file_path=self.habits_file,
        )
        self.assertTrue(h2["ok"])

        h3 = op_add_habit(
            name="Bỏ đồ ngọt",
            habit_type="quit",
            file_path=self.habits_file,
        )
        self.assertTrue(h3["ok"])

        t1 = op_add_todo(
            title="Hoàn thiện tài liệu",
            target_date="2026-12-30",
            time="14:00",
            file_path=self.habits_file,
        )
        self.assertTrue(t1["ok"])

        status = op_get_today_status(target_date="2026-12-30", file_path=self.habits_file)
        self.assertEqual(len(status["habits"]), 3)
        self.assertEqual(len(status["todos"]), 1)
        self.assertEqual(status["skips"]["remaining"], 3)
        self.assertEqual(status["skips"]["weekStart"], "2026-12-28")

    def test_toggle_progress_and_streak(self):
        op_add_habit(
            name="Đọc sách",
            habit_type="counter",
            target=30,
            unit="phút",
            step=15,
            file_path=self.habits_file,
        )
        # Complete day 1 and day 2
        res1 = op_toggle_habit_progress("Đọc sách", delta=30, target_date="2026-12-28", file_path=self.habits_file)
        self.assertTrue(res1["ok"])
        self.assertTrue(res1["entry"]["completed"])
        self.assertEqual(res1["streak"], 1)

        # Skip day 2 -> streak should be preserved!
        skip_res = op_use_skip("Đọc sách", target_date="2026-12-29", file_path=self.habits_file)
        self.assertTrue(skip_res["ok"])
        self.assertEqual(skip_res["skipsRemaining"], 2)
        self.assertEqual(skip_res["preservedStreak"], 1)

        # Complete day 3 -> streak should bridge over skipped day 2 and become 2!
        res3 = op_toggle_habit_progress("Đọc sách", delta=15, target_date="2026-12-30", file_path=self.habits_file)
        self.assertFalse(res3["entry"]["completed"])
        res3b = op_toggle_habit_progress("Đọc sách", delta=15, target_date="2026-12-30", file_path=self.habits_file)
        self.assertTrue(res3b["entry"]["completed"])
        self.assertEqual(res3b["streak"], 2)

    def test_weekly_skip_limit_and_monday_reset(self):
        for i in range(4):
            op_add_habit(name=f"Thói quen {i}", habit_type="boolean", file_path=self.habits_file)

        # Use 3 skips in week starting Monday 2026-12-28
        for i in range(3):
            res = op_use_skip(f"Thói quen {i}", target_date="2026-12-30", file_path=self.habits_file)
            self.assertTrue(res["ok"])
            self.assertEqual(res["skipsRemaining"], 2 - i)

        # 4th skip in same week (even on Sunday 2027-01-03) must fail
        fail_res = op_use_skip("Thói quen 3", target_date="2027-01-03", file_path=self.habits_file)
        self.assertFalse(fail_res["ok"])
        self.assertEqual(fail_res["skipsRemaining"], 0)
        self.assertEqual(monday_of_week("2027-01-03"), "2026-12-28")

        # Next Monday 2027-01-04 automatically resets quota back to 3!
        reset_res = op_use_skip("Thói quen 3", target_date="2027-01-04", file_path=self.habits_file)
        self.assertTrue(reset_res["ok"])
        self.assertEqual(reset_res["weekStart"], "2027-01-04")
        self.assertEqual(reset_res["skipsRemaining"], 2)

    def test_reset_bad_habit(self):
        op_add_habit(name="Thức khuya", habit_type="quit", file_path=self.habits_file)
        reset = op_reset_bad_habit("Thức khuya", note="test reset", file_path=self.habits_file)
        self.assertTrue(reset["ok"])
        self.assertEqual(reset["totalResets"], 1)


if __name__ == "__main__":
    unittest.main()
