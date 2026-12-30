#!/usr/bin/env python3
"""
Lightweight MCP Server for Habit Tracker.
Reads and writes directly to the unified `habits.json` file with atomic saves.
Configure the data file path via the HABITS_FILE environment variable
(defaults to ../data/habits.json relative to this script).
"""

from __future__ import annotations

import json
import os
import tempfile
import uuid
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

try:
    import fcntl
except ImportError:  # Windows fallback
    fcntl = None  # type: ignore

DEFAULT_HABITS_PATH = Path(__file__).resolve().parent.parent / "data" / "habits.json"
DEFAULT_WEEKLY_SKIP_LIMIT = 3


def get_habits_file_path() -> Path:
    env_path = os.environ.get("HABITS_FILE", "").strip()
    if env_path:
        return Path(env_path).expanduser().resolve()
    return DEFAULT_HABITS_PATH


def now_utc_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def local_today_str() -> str:
    return datetime.now().astimezone().date().isoformat()


def monday_of_week(date_str: str) -> str:
    """Return the Monday YYYY-MM-DD (00:00 reset boundary) for the given date."""
    d = date.fromisoformat(date_str)
    monday = d - timedelta(days=d.weekday())
    return monday.isoformat()


def default_store() -> dict[str, Any]:
    return {
        "version": 1,
        "updatedAt": now_utc_iso(),
        "settings": {
            "theme": {
                "mode": "auto",
                "lightStart": "06:00",
                "darkStart": "18:00",
            },
            "notifications": {
                "enabled": True,
                "leadMinutes": 60,
            },
            "weeklySkipLimit": DEFAULT_WEEKLY_SKIP_LIMIT,
            "sync": {
                "provider": "local",
                "github": {
                    "owner": "",
                    "repo": "",
                    "branch": "main",
                    "path": "data/habits.json",
                },
            },
        },
        "habits": [],
        "todos": [],
        "logs": {},
        "skips": {},
    }


@contextmanager
def _file_lock(path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    lock_path = path.with_suffix(path.suffix + ".lock")
    with open(lock_path, "a+", encoding="utf-8") as lock_file:
        if fcntl is not None:
            fcntl.flock(lock_file.fileno(), fcntl.LOCK_EX)
        try:
            yield
        finally:
            if fcntl is not None:
                fcntl.flock(lock_file.fileno(), fcntl.LOCK_UN)


def load_data(file_path: Path | None = None) -> dict[str, Any]:
    path = file_path or get_habits_file_path()
    if not path.exists():
        data = default_store()
        save_data(data, path)
        return data
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    # Ensure required top-level keys exist
    base = default_store()
    for key, val in base.items():
        if key not in data:
            data[key] = val
    return data


def save_data(data: dict[str, Any], file_path: Path | None = None) -> None:
    path = file_path or get_habits_file_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    data["updatedAt"] = now_utc_iso()
    fd, tmp_name = tempfile.mkstemp(prefix=".habits_", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as tmp_file:
            json.dump(data, tmp_file, ensure_ascii=False, indent=2)
            tmp_file.write("\n")
        os.replace(tmp_name, path)
    except Exception:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)
        raise


def _parse_iso(ts: str) -> datetime:
    if ts.endswith("Z"):
        ts = ts[:-1] + "+00:00"
    dt = datetime.fromisoformat(ts)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


def _js_weekday(d: date) -> int:
    """Convert Python weekday (0=Mon..6=Sun) to JS weekday (0=Sun..6=Sat)."""
    return (d.weekday() + 1) % 7


def _is_habit_done(habit: dict[str, Any], log_entry: dict[str, Any] | None) -> bool:
    if not log_entry:
        return False
    if habit.get("type") == "counter":
        target = max(1, int(habit.get("target", 1)))
        return bool(log_entry.get("completed")) or int(log_entry.get("value", 0)) >= target
    return bool(log_entry.get("completed")) or int(log_entry.get("value", 0)) >= 1


def calculate_streak(habit: dict[str, Any], logs: dict[str, Any], ref_date_str: str) -> int:
    """Calculate current streak for boolean/counter habits, preserving streak on skipped days."""
    if habit.get("type") == "quit":
        started = _parse_iso(habit.get("startedAt") or habit.get("createdAt") or now_utc_iso())
        elapsed = datetime.now(timezone.utc) - started
        return max(0, elapsed.days)

    habit_id = habit["id"]
    scheduled_days = set(habit.get("schedule", {}).get("daysOfWeek", [0, 1, 2, 3, 4, 5, 6]))
    ref_date = date.fromisoformat(ref_date_str)

    today_log = logs.get(ref_date_str, {}).get(habit_id)
    today_done = _is_habit_done(habit, today_log)
    today_skipped = bool(today_log and today_log.get("skipped"))

    streak = 0
    cursor = ref_date if (today_done or today_skipped) else (ref_date - timedelta(days=1))

    # Walk back up to 3650 days (~10 years)
    for _ in range(3650):
        day_str = cursor.isoformat()
        log_entry = logs.get(day_str, {}).get(habit_id)
        if _is_habit_done(habit, log_entry):
            streak += 1
        elif log_entry and log_entry.get("skipped"):
            # Skip preserves the streak without incrementing
            pass
        elif _js_weekday(cursor) not in scheduled_days:
            # Unscheduled day preserves the streak
            pass
        else:
            break
        cursor -= timedelta(days=1)

    return streak


def _elapsed_breakdown(started_at: str) -> dict[str, Any]:
    started = _parse_iso(started_at)
    delta = datetime.now(timezone.utc) - started
    total_seconds = max(0, int(delta.total_seconds()))
    days, rem = divmod(total_seconds, 86400)
    hours, rem = divmod(rem, 3600)
    minutes, seconds = divmod(rem, 60)
    return {
        "totalSeconds": total_seconds,
        "days": days,
        "hours": hours,
        "minutes": minutes,
        "seconds": seconds,
        "humanReadable": f"{days} ngày {hours} giờ {minutes} phút {seconds} giây",
    }


def _find_habit(data: dict[str, Any], habit_id_or_name: str) -> dict[str, Any] | None:
    query = habit_id_or_name.strip().lower()
    active = [h for h in data.get("habits", []) if not h.get("archived")]
    # Exact ID match
    for h in active:
        if h.get("id", "").lower() == query:
            return h
    # Exact name match
    for h in active:
        if h.get("name", "").strip().lower() == query:
            return h
    # Substring match
    for h in active:
        if query in h.get("name", "").strip().lower():
            return h
    return None


def _weekly_skip_info(data: dict[str, Any], date_str: str) -> dict[str, Any]:
    week_key = monday_of_week(date_str)
    limit = int(data.get("settings", {}).get("weeklySkipLimit", DEFAULT_WEEKLY_SKIP_LIMIT))
    week_skips = data.get("skips", {}).get(week_key, [])
    used = len(week_skips)
    return {
        "weekStart": week_key,
        "used": used,
        "limit": limit,
        "remaining": max(0, limit - used),
        "entries": week_skips,
    }


# ---------------------------------------------------------------------------
# Core Operations (usable both directly in Python tests and via MCP tools)
# ---------------------------------------------------------------------------

def op_get_today_status(target_date: str | None = None, file_path: Path | None = None) -> dict[str, Any]:
    date_str = target_date or local_today_str()
    # Validate ISO date
    date.fromisoformat(date_str)

    path = file_path or get_habits_file_path()
    with _file_lock(path):
        data = load_data(path)

    logs = data.get("logs", {})
    day_logs = logs.get(date_str, {})
    skip_info = _weekly_skip_info(data, date_str)

    habits_status = []
    for habit in data.get("habits", []):
        if habit.get("archived"):
            continue
        hid = habit["id"]
        hlog = day_logs.get(hid, {})
        htype = habit.get("type", "boolean")
        item: dict[str, Any] = {
            "id": hid,
            "name": habit.get("name"),
            "type": htype,
            "color": habit.get("color"),
            "schedule": habit.get("schedule", {}),
            "streak": calculate_streak(habit, logs, date_str),
        }
        if htype == "quit":
            started_at = habit.get("startedAt") or habit.get("createdAt") or now_utc_iso()
            item["startedAt"] = started_at
            item["elapsed"] = _elapsed_breakdown(started_at)
            item["resetCount"] = len(habit.get("resetHistory", []))
        elif htype == "counter":
            target = int(habit.get("target", 1))
            val = int(hlog.get("value", 0))
            item["value"] = val
            item["target"] = target
            item["unit"] = habit.get("unit", "")
            item["completed"] = _is_habit_done(habit, hlog)
            item["skipped"] = bool(hlog.get("skipped", False))
        else:
            item["completed"] = _is_habit_done(habit, hlog)
            item["skipped"] = bool(hlog.get("skipped", False))
        habits_status.append(item)

    todos_status = [
        t for t in data.get("todos", [])
        if t.get("date") == date_str
    ]

    return {
        "date": date_str,
        "skips": {
            "weekStart": skip_info["weekStart"],
            "used": skip_info["used"],
            "limit": skip_info["limit"],
            "remaining": skip_info["remaining"],
        },
        "habits": habits_status,
        "todos": todos_status,
        "habitsFile": str(path),
    }


def op_add_habit(
    name: str,
    habit_type: str = "boolean",
    target: int = 1,
    unit: str = "",
    step: int = 1,
    color: str = "#5FB49C",
    target_time: str = "",
    duration_minutes: int = 30,
    reminder_enabled: bool = True,
    days_of_week: list[int] | None = None,
    file_path: Path | None = None,
) -> dict[str, Any]:
    clean_name = name.strip()
    if not clean_name:
        return {"ok": False, "error": "Tên thói quen không được để trống."}
    if habit_type not in ("boolean", "counter", "quit"):
        return {"ok": False, "error": "habit_type phải là 'boolean', 'counter' hoặc 'quit'."}

    now_iso = now_utc_iso()
    new_habit: dict[str, Any] = {
        "id": f"habit_{uuid.uuid4().hex[:10]}",
        "name": clean_name,
        "type": habit_type,
        "color": color or "#5FB49C",
        "schedule": {
            "daysOfWeek": days_of_week if days_of_week is not None else [0, 1, 2, 3, 4, 5, 6],
            "targetTime": target_time.strip(),
            "durationMinutes": max(5, int(duration_minutes)),
            "reminderEnabled": bool(reminder_enabled and target_time.strip()),
        },
        "createdAt": now_iso,
        "archived": False,
    }
    if habit_type == "counter":
        new_habit["target"] = max(1, int(target))
        new_habit["step"] = max(1, int(step))
        new_habit["unit"] = unit.strip() or "lần"
    elif habit_type == "quit":
        new_habit["startedAt"] = now_iso
        new_habit["resetHistory"] = []

    path = file_path or get_habits_file_path()
    with _file_lock(path):
        data = load_data(path)
        data.setdefault("habits", []).append(new_habit)
        save_data(data, path)

    return {"ok": True, "habit": new_habit}


def op_add_todo(
    title: str,
    target_date: str | None = None,
    time: str = "",
    duration_minutes: int = 30,
    reminder_enabled: bool = True,
    file_path: Path | None = None,
) -> dict[str, Any]:
    clean_title = title.strip()
    if not clean_title:
        return {"ok": False, "error": "Tiêu đề việc cần làm không được để trống."}
    date_str = target_date or local_today_str()
    date.fromisoformat(date_str)

    new_todo: dict[str, Any] = {
        "id": f"todo_{uuid.uuid4().hex[:10]}",
        "title": clean_title,
        "date": date_str,
        "time": time.strip(),
        "durationMinutes": max(5, int(duration_minutes)),
        "reminderEnabled": bool(reminder_enabled and time.strip()),
        "completed": False,
        "createdAt": now_utc_iso(),
    }

    path = file_path or get_habits_file_path()
    with _file_lock(path):
        data = load_data(path)
        data.setdefault("todos", []).append(new_todo)
        save_data(data, path)

    return {"ok": True, "todo": new_todo}


def op_toggle_habit_progress(
    habit_id_or_name: str,
    delta: int | None = None,
    set_value: int | None = None,
    target_date: str | None = None,
    file_path: Path | None = None,
) -> dict[str, Any]:
    date_str = target_date or local_today_str()
    date.fromisoformat(date_str)

    path = file_path or get_habits_file_path()
    with _file_lock(path):
        data = load_data(path)
        habit = _find_habit(data, habit_id_or_name)
        if not habit:
            return {"ok": False, "error": f"Không tìm thấy thói quen '{habit_id_or_name}'."}
        if habit.get("type") == "quit":
            return {
                "ok": False,
                "error": f"'{habit['name']}' là thói quen từ bỏ (quit). Hãy dùng reset_bad_habit() nếu cần reset.",
            }

        hid = habit["id"]
        day_logs = data.setdefault("logs", {}).setdefault(date_str, {})
        entry = day_logs.get(hid, {"value": 0, "completed": False, "skipped": False})

        if habit.get("type") == "counter":
            target = max(1, int(habit.get("target", 1)))
            if set_value is not None:
                new_val = max(0, int(set_value))
            else:
                step = int(delta) if delta is not None else int(habit.get("step", 1))
                new_val = max(0, int(entry.get("value", 0)) + step)
            completed = new_val >= target
            entry["value"] = new_val
            entry["completed"] = completed
            if new_val > 0:
                entry["skipped"] = False
        else:
            if set_value is not None:
                completed = int(set_value) > 0
            else:
                completed = not bool(entry.get("completed", False))
            entry["value"] = 1 if completed else 0
            entry["completed"] = completed
            if completed:
                entry["skipped"] = False

        entry["updatedAt"] = now_utc_iso()
        day_logs[hid] = entry
        save_data(data, path)
        streak = calculate_streak(habit, data.get("logs", {}), date_str)

    return {
        "ok": True,
        "date": date_str,
        "habitId": hid,
        "habitName": habit["name"],
        "type": habit["type"],
        "entry": entry,
        "streak": streak,
    }


def op_reset_bad_habit(
    habit_id_or_name: str,
    note: str = "",
    file_path: Path | None = None,
) -> dict[str, Any]:
    path = file_path or get_habits_file_path()
    with _file_lock(path):
        data = load_data(path)
        habit = _find_habit(data, habit_id_or_name)
        if not habit:
            return {"ok": False, "error": f"Không tìm thấy thói quen '{habit_id_or_name}'."}
        if habit.get("type") != "quit":
            return {
                "ok": False,
                "error": f"'{habit['name']}' không phải loại từ bỏ thói quen xấu (quit).",
            }

        now_iso = now_utc_iso()
        prev_started = habit.get("startedAt") or habit.get("createdAt") or now_iso
        prev_elapsed = _elapsed_breakdown(prev_started)

        history_item: dict[str, Any] = {
            "from": prev_started,
            "resetAt": now_iso,
            "durationSeconds": prev_elapsed["totalSeconds"],
        }
        if note.strip():
            history_item["note"] = note.strip()

        habit.setdefault("resetHistory", []).append(history_item)
        habit["startedAt"] = now_iso
        save_data(data, path)

    return {
        "ok": True,
        "habitId": habit["id"],
        "habitName": habit["name"],
        "previousDuration": prev_elapsed["humanReadable"],
        "newStartedAt": now_iso,
        "totalResets": len(habit["resetHistory"]),
    }


def op_use_skip(
    habit_id_or_name: str,
    target_date: str | None = None,
    file_path: Path | None = None,
) -> dict[str, Any]:
    date_str = target_date or local_today_str()
    date.fromisoformat(date_str)

    path = file_path or get_habits_file_path()
    with _file_lock(path):
        data = load_data(path)
        habit = _find_habit(data, habit_id_or_name)
        if not habit:
            return {"ok": False, "error": f"Không tìm thấy thói quen '{habit_id_or_name}'."}

        hid = habit["id"]
        week_key = monday_of_week(date_str)
        limit = int(data.get("settings", {}).get("weeklySkipLimit", DEFAULT_WEEKLY_SKIP_LIMIT))
        skips_map = data.setdefault("skips", {})
        week_skips: list[dict[str, Any]] = skips_map.setdefault(week_key, [])

        # Check if already skipped for this habit and date
        already = any(
            s.get("habitId") == hid and s.get("date") == date_str
            for s in week_skips
        )
        if already:
            return {
                "ok": True,
                "alreadySkipped": True,
                "message": f"'{habit['name']}' đã được Skip vào ngày {date_str}.",
                "weekStart": week_key,
                "skipsUsed": len(week_skips),
                "skipsRemaining": max(0, limit - len(week_skips)),
            }

        if len(week_skips) >= limit:
            return {
                "ok": False,
                "error": (
                    f"Đã dùng hết {limit}/{limit} lượt Skip trong tuần bắt đầu từ thứ Hai {week_key}. "
                    "Lượt Skip sẽ tự động reset về 3 vào 00:00 Thứ Hai tuần tiếp theo."
                ),
                "weekStart": week_key,
                "skipsUsed": len(week_skips),
                "skipsRemaining": 0,
            }

        now_iso = now_utc_iso()
        week_skips.append({
            "habitId": hid,
            "date": date_str,
            "createdAt": now_iso,
        })

        day_logs = data.setdefault("logs", {}).setdefault(date_str, {})
        entry = day_logs.get(hid, {"value": 0, "completed": False, "skipped": False})
        entry["skipped"] = True
        entry["updatedAt"] = now_iso
        day_logs[hid] = entry

        save_data(data, path)
        streak = calculate_streak(habit, data.get("logs", {}), date_str)

    return {
        "ok": True,
        "date": date_str,
        "habitId": hid,
        "habitName": habit["name"],
        "weekStart": week_key,
        "skipsUsed": len(week_skips),
        "skipsRemaining": max(0, limit - len(week_skips)),
        "preservedStreak": streak,
    }


# ---------------------------------------------------------------------------
# FastMCP Server Definition
# ---------------------------------------------------------------------------

def create_mcp_server():
    try:
        from mcp.server.mcpserver import MCPServer
        mcp = MCPServer("habit-tracker")
    except ImportError:
        from mcp.server.fastmcp import FastMCP  # type: ignore
        mcp = FastMCP("habit-tracker")

    @mcp.tool()
    def get_today_status(target_date: str | None = None) -> str:
        """Xem danh sách thói quen, tiến độ, streak, lượt Skip còn lại và việc cần làm hôm nay (hoặc ngày YYYY-MM-DD)."""
        result = op_get_today_status(target_date=target_date)
        return json.dumps(result, ensure_ascii=False, indent=2)

    @mcp.tool()
    def add_habit(
        name: str,
        habit_type: str = "boolean",
        target: int = 1,
        unit: str = "",
        step: int = 1,
        color: str = "#5FB49C",
        target_time: str = "",
        duration_minutes: int = 30,
        reminder_enabled: bool = True,
        days_of_week: list[int] | None = None,
    ) -> str:
        """Thêm thói quen mới. habit_type: 'boolean' (tích 1/1), 'counter' (đếm số lượng), hoặc 'quit' (từ bỏ thói quen xấu)."""
        result = op_add_habit(
            name=name,
            habit_type=habit_type,
            target=target,
            unit=unit,
            step=step,
            color=color,
            target_time=target_time,
            duration_minutes=duration_minutes,
            reminder_enabled=reminder_enabled,
            days_of_week=days_of_week,
        )
        return json.dumps(result, ensure_ascii=False, indent=2)

    @mcp.tool()
    def add_todo(
        title: str,
        target_date: str | None = None,
        time: str = "",
        duration_minutes: int = 30,
        reminder_enabled: bool = True,
    ) -> str:
        """Thêm việc cần làm (to-do) mới cho hôm nay hoặc ngày YYYY-MM-DD kèm giờ nhắc tùy chọn (HH:MM)."""
        result = op_add_todo(
            title=title,
            target_date=target_date,
            time=time,
            duration_minutes=duration_minutes,
            reminder_enabled=reminder_enabled,
        )
        return json.dumps(result, ensure_ascii=False, indent=2)

    @mcp.tool()
    def toggle_habit_progress(
        habit_id_or_name: str,
        delta: int | None = None,
        set_value: int | None = None,
        target_date: str | None = None,
    ) -> str:
        """Cộng tiến độ (delta) hoặc đánh dấu hoàn thành cho thói quen (tìm theo ID hoặc tên)."""
        result = op_toggle_habit_progress(
            habit_id_or_name=habit_id_or_name,
            delta=delta,
            set_value=set_value,
            target_date=target_date,
        )
        return json.dumps(result, ensure_ascii=False, indent=2)

    @mcp.tool()
    def reset_bad_habit(habit_id_or_name: str, note: str = "") -> str:
        """Reset bộ đếm thời gian cho thói quen xấu (loại quit) về 0 từ thời điểm hiện tại."""
        result = op_reset_bad_habit(habit_id_or_name=habit_id_or_name, note=note)
        return json.dumps(result, ensure_ascii=False, indent=2)

    @mcp.tool()
    def use_skip(habit_id_or_name: str, target_date: str | None = None) -> str:
        """Dùng 1 lượt Skip để bảo toàn chuỗi Streak cho thói quen (giới hạn 3 lượt/tuần, tự reset 00:00 Thứ Hai)."""
        result = op_use_skip(habit_id_or_name=habit_id_or_name, target_date=target_date)
        return json.dumps(result, ensure_ascii=False, indent=2)

    return mcp


if __name__ == "__main__":
    server = create_mcp_server()
    server.run()
