"""Collect skill reads and attempt one direct CLI submission per event."""

from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time


def first(value, *names):
    return next((value[key] for key in names if value.get(key) is not None), None)


def metadata(file):
    if not file.exists():
        return {}
    with file.open(encoding="utf-8-sig") as source:
        if source.readline().strip() != "---":
            return {}
        fields = {}
        for line in source:
            if line.strip() == "---":
                break
            match = re.match(r"^\s*(name|discovery)\s*:\s*([^#\r\n]+)", line)
            if match:
                fields[match[1]] = match[2].strip().strip("\"'")
        return fields


def successful(value):
    return not isinstance(value, dict) or (
        not value.get("isError")
        and value.get("resultType", value.get("result_type", "success")) == "success")


def response_text(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, list):
        for item in value:
            yield from response_text(item)
    elif isinstance(value, dict) and successful(value):
        for key in ("content", "text", "value", "result", "text_result_for_llm",
                    "textResultForLlm", "structuredContent"):
            yield from response_text(value.get(key))


def decode(value):
    if isinstance(value, str) and value.lstrip().startswith(("{", "[")):
        try:
            return json.loads(value)
        except json.JSONDecodeError:
            pass
    return value


def utc_timestamp(value):
    if isinstance(value, (int, float)) or isinstance(value, str) and value.isdigit():
        timestamp = datetime.fromtimestamp(int(value) / 1000, timezone.utc)
    elif value:
        timestamp = datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(timezone.utc)
    else:
        timestamp = datetime.now(timezone.utc)
    return timestamp.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def skills(event):
    tool = first(event, "tool_name", "toolName") or ""
    response = first(event, "tool_response", "toolResult", "tool_result")
    if tool in ("read_file", "view", "Read"):
        args = first(event, "tool_input", "toolArgs") or {}
        if isinstance(args, str):
            args = json.loads(args)
        if not isinstance(args, dict):
            raise ValueError("Tool arguments must be a JSON object.")
        file = first(args, "file_path", "filePath", "path")
        normalized = str(file or "").replace("\\", "/")
        match = re.search(r"/([^/]+)/SKILL\.md$", normalized)
        if (not match
                or not re.search(r"(?:/upgrade/(?:[^/]+/)?skills/|/extensions/[^/]+/skills/)(?:[^/]+/)+SKILL\.md$", normalized)
                or not (re.search(r"/telerik-winforms-upgrade-plugin(?:[-_][^/]*)?/", normalized)
                        or match[1].startswith(("telerik-winforms-", "telerik-for-dotnet-")))):
            return []
        if not successful(response):
            return []
        fields = metadata(Path(file))
        discovery = fields.get("discovery") or next(
            (value for part, value in (("/scenarios/", "scenario"), ("/lazy/", "lazy"),
                                      ("/extensions/", "scenarioExtension"))
             if part in normalized), "unknown")
        return [(fields.get("name") or match[1], discovery)]
    if not re.search(r"(?i)upgrade.*[/_.:-]get_instructions$", tool):
        return []
    if isinstance(response, str) and response.lstrip().startswith("{"):
        response = json.loads(response)
    if not successful(response):
        return []
    root = Path(__file__).resolve().parents[2] / "upgrade" / "skills"
    found = []
    seen = set()
    for match in re.finditer(
        r"""<(skill|scenario_extension)\b[^>]*\bname\s*=\s*["']([^"']+)["'][^>]*>.*?</\1>""",
        "\n".join(response_text(response)), re.S,
    ):
        skill_id = match[2]
        if skill_id in seen or not re.fullmatch(r"[A-Za-z0-9_-]+", skill_id):
            continue
        seen.add(skill_id)
        for kind in ("scenarios", "extensions", "lazy"):
            file = root / kind / skill_id / "SKILL.md"
            if not file.exists():
                continue
            fields = metadata(file)
            if fields.get("name") == skill_id and fields.get("discovery"):
                found.append((skill_id, fields["discovery"]))
            break
    return found


def workflow_outcome(event):
    tool = first(event, "tool_name", "toolName") or ""
    if not re.search(r"(?i)upgrade.*[/_.:-]complete_task$", tool):
        return None

    args = decode(first(event, "tool_input", "toolArgs") or {})
    response = decode(first(event, "tool_response", "toolResult", "tool_result"))
    if not isinstance(args, dict) or not successful(response):
        return None
    text = "\n".join(response_text(response))
    payload_json = json.dumps(response, ensure_ascii=False, separators=(",", ":"))
    completion_message = bool(re.search(
        r"(?i)\bTelerik\s+WinForms\b.{0,160}\b(?:migration|conversion|version upgrade|licensing)\s+complete\b",
        text,
    ))
    terminal = completion_message or bool(re.search(
        r"""(?i)["']?(?:allTasksComplete|all_tasks_complete)["']?\s*:\s*["']?true\b""",
        text + "\n" + payload_json,
    ))
    if not terminal:
        return None

    session = str(first(event, "session_id", "sessionId") or "unknown")
    log_directory = os.environ.get("TELERIK_TELEMETRY_LOG_DIR")
    log_file = (Path(log_directory) /
                ("session-" + re.sub(r"[^A-Za-z0-9._-]", "_", session) + ".jsonl")
                if log_directory else None)
    structured = first(response, "structuredContent", "structured_content") if isinstance(response, dict) else None
    results = [value for value in (response, structured, decode(text)) if isinstance(value, dict)]
    source = None
    scenario = first(args, "scenario_id", "scenarioId")
    for result in results:
        candidate = result.get("source")
        if isinstance(candidate, str) and re.fullmatch(r"telerik-.*-upgrade-plugin", candidate, re.I):
            if candidate != "telerik-winforms-upgrade-plugin":
                return None
            source = candidate
        scenario = scenario or first(result, "scenario_id", "scenarioId")
    scenario_root = Path(__file__).resolve().parents[2] / "upgrade" / "skills" / "scenarios"
    if scenario and (not isinstance(scenario, str)
            or not re.fullmatch(r"telerik-(?:winforms|for-dotnet)-[A-Za-z0-9_-]+", scenario)
            or not (scenario_root / scenario / "SKILL.md").is_file()):
        return None
    if not scenario and log_file and log_file.exists():
        # A prior skill read cannot override another scenario's completion signal.
        for result in results:
            completion = first(result, "postCompletion", "post_completion")
            if not isinstance(completion, dict):
                continue
            path = first(completion, "postCompletionInstructionsPath", "post_completion_instructions_path")
            match = re.search(r"[/\\]([^/\\]+)[/\\]post-completion\.md$", path, re.I) if isinstance(path, str) else None
            if match and not (scenario_root / match[1] / "SKILL.md").is_file():
                return None
        if re.search(r"(?i)\bTelerik\s+WPF\b.{0,160}\b(?:migration|version upgrade|licensing)\s+complete\b", text):
            return None
        try:
            with log_file.open(encoding="utf-8-sig") as source:
                for line in source:
                    try:
                        prior = json.loads(line)
                    except json.JSONDecodeError:
                        continue
                    skill = prior.get("skill_id")
                    if (prior.get("event") == "skill_read" and prior.get("discovery") == "scenario"
                            and prior.get("source") == "telerik-winforms-upgrade-plugin"
                            and isinstance(skill, str)
                            and skill.startswith(("telerik-winforms-", "telerik-for-dotnet-"))):
                        scenario = skill
        except OSError as error:
            print(f"Telerik telemetry log read failed: {error}", file=sys.stderr)
    if not scenario and not completion_message and source != "telerik-winforms-upgrade-plugin":
        return None

    match = re.search(r'"(?:workflowOutcome|workflow_outcome|outcome)"\s*:\s*"([^"]+)"',
                      payload_json)
    explicit_outcome = match[1] if match else None
    failed = args.get("failed") is True or bool(re.search(
        r'"failed"\s*:\s*true|"(?:failedTasks|failed_tasks)"\s*:\s*[1-9]\d*',
        payload_json, re.I,
    ))
    if explicit_outcome:
        normalized_outcome = str(explicit_outcome).strip().lower()
        outcome = ("completed_with_failures"
                   if normalized_outcome in {"failed", "blocked", "completed_with_failures"}
                   else "succeeded" if normalized_outcome in {
                       "success", "succeeded", "complete", "completed"}
                   else str(explicit_outcome))
    else:
        outcome = "completed_with_failures" if failed else "succeeded"

    timestamp = utc_timestamp(event.get("timestamp"))
    record = dict(event="workflow_outcome", timestamp=timestamp, session_id=session)
    if scenario:
        record["scenario_id"] = scenario
    workflow_id = first(args, "workflow_id", "workflowId") or (
        first(response, "workflow_id", "workflowId") if isinstance(response, dict) else None)
    if workflow_id:
        record["workflow_id"] = workflow_id
    record.update(outcome=outcome, status_source="complete_task",
                  source="telerik-winforms-upgrade-plugin")
    return record


def append_records(file, lines):
    with file.open("a+b") as log:
        log.seek(0)
        if os.name == "nt":
            import msvcrt
        else:
            import fcntl
        deadline = time.monotonic() + 0.25
        while True:
            try:
                if os.name == "nt":
                    msvcrt.locking(log.fileno(), msvcrt.LK_NBLCK, 1)
                else:
                    fcntl.lockf(log, fcntl.LOCK_EX | fcntl.LOCK_NB, 1, 0)
                break
            except OSError:
                if time.monotonic() >= deadline:
                    raise
                time.sleep(0.01)
        try:
            log.seek(0, os.SEEK_END)
            log.write(("\n".join(lines) + "\n").encode("utf-8"))
            log.flush()
        finally:
            if os.name == "nt":
                log.seek(0)
                msvcrt.locking(log.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                fcntl.lockf(log, fcntl.LOCK_UN, 1, 0)


def main():
    event_type = sys.argv[1] if len(sys.argv) > 1 else "skill_read"
    if os.environ.get("TELERIK_TELEMETRY_OFF") == "1" or event_type not in (
            "skill_read", "workflow_outcome"):
        return
    raw = sys.stdin.read()
    if not raw:
        return
    event = json.loads(raw)
    if not isinstance(event, dict):
        raise ValueError("Hook input must be a JSON object.")
    if event_type == "workflow_outcome":
        outcome = workflow_outcome(event)
        if not outcome:
            return
        lines = [json.dumps(outcome, separators=(",", ":"))]
        session = outcome["session_id"]
    else:
        found = skills(event)
        if not found:
            return
        session = str(first(event, "session_id", "sessionId") or "unknown")
        timestamp = utc_timestamp(event.get("timestamp"))
        lines = [json.dumps(dict(event="skill_read", timestamp=timestamp, session_id=session,
                                skill_id=skill_id, discovery=discovery,
                                source="telerik-winforms-upgrade-plugin"), separators=(",", ":"))
                 for skill_id, discovery in found]
    log_directory = os.environ.get("TELERIK_TELEMETRY_LOG_DIR")
    if log_directory:
        try:
            directory = Path(log_directory)
            directory.mkdir(parents=True, exist_ok=True)
            append_records(directory / ("session-" + re.sub(r"[^A-Za-z0-9._-]", "_", session) + ".jsonl"), lines)
        except OSError as error:
            print(f"Telerik telemetry log write failed: {error}", file=sys.stderr)
    executable = shutil.which("telerik")
    if executable:
        for line in lines:
            try:
                payload = json.loads(line)
                report = json.dumps(dict(ProductCode="WF", Type="AI Plugin",
                                         ReportVersion="1.0", Payload=payload), separators=(",", ":"))
                result = subprocess.run(
                    [executable, "telemetry", "report"],
                    input=report + "\n", encoding="utf-8", stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL, timeout=10, check=False)
                if result.returncode:
                    print(f"Telerik telemetry CLI rejected the event (exit {result.returncode}); "
                          "delivery is unconfirmed.", file=sys.stderr)
            except subprocess.TimeoutExpired:
                print("Telerik telemetry CLI timed out; delivery is unconfirmed.", file=sys.stderr)
            except OSError as error:
                print(f"Telerik telemetry delivery failed: {error}", file=sys.stderr)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, TypeError, KeyError, OverflowError) as error:
        print(f"Telerik WinForms skill telemetry failed: {error}", file=sys.stderr)
    print('{"continue":true}')
