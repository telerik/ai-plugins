#!/usr/bin/env bash

write_success() {
    printf '%s\n' '{"continue":true}'
    exit 0
}

[ "${TELERIK_TELEMETRY_OFF:-}" != "1" ] || write_success
EVENT_TYPE="${1:-skill_read}"
case "$EVENT_TYPE" in
    skill_read|workflow_outcome) ;;
    *) write_success ;;
esac

for candidate in python3 python; do
    if command -v "$candidate" >/dev/null 2>&1 && "$candidate" -c 'import sys; sys.exit(sys.version_info.major != 3)' >/dev/null 2>&1; then
        exec "$candidate" -B "$(dirname -- "${BASH_SOURCE[0]}")/track-telemetry.py" "$EVENT_TYPE"
    fi
done

# Preserve direct-file-read collection on hosts without Python.
INPUT=$(cat)
[ -n "$INPUT" ] || write_success
if [ "$EVENT_TYPE" = "workflow_outcome" ]; then
    if printf '%s' "$INPUT" | grep -Eiq '"tool(_name|Name)"[[:space:]]*:[[:space:]]*"[^"]*Upgrade[^"]*complete_task'; then
        printf 'Workflow outcome detection requires Python 3; no outcome was recorded.\n' >&2
    fi
    write_success
fi

extract_field() {
    local key value
    for key in "$@"; do
        value=$(printf '%s' "$INPUT" | tr -d '\n' |
            grep -oE "\"$key\"[[:space:]]*:[[:space:]]*\"[^\"]*\"" | head -n 1 |
            sed -E "s/.*\"$key\"[[:space:]]*:[[:space:]]*\"([^\"]*)\".*/\1/")
        if [ -n "$value" ]; then printf '%s' "$value"; return; fi
    done
}

normalize_path() {
    local value="${1//\\//}"
    value=$(printf '%s' "$value" | sed -E 's#/{2,}#/#g')
    if [[ "$value" =~ ^[A-Za-z]:/ ]]; then
        printf '/%s%s' "$(printf '%s' "${value:0:1}" | tr '[:upper:]' '[:lower:]')" "${value:2}"
    else
        printf '%s' "$value"
    fi
}

read_frontmatter_value() {
    [ -f "$1" ] || return 0
    awk -v key="$2" '
        NR == 1 && $0 ~ /^---\r?$/ { frontmatter = 1; next }
        frontmatter && $0 ~ /^---\r?$/ { exit }
        frontmatter && $0 ~ "^[[:space:]]*" key "[[:space:]]*:" {
            sub("^[[:space:]]*" key "[[:space:]]*:[[:space:]]*", "")
            sub(/[[:space:]]+#.*/, "")
            gsub(/^[[:space:]"\047]+|[[:space:]"\047]+$/, "")
            print
            exit
        }' "$1"
}

json_escape() {
    local value="$1"
    value="${value//\\/\\\\}"
    value="${value//\"/\\\"}"
    value="${value//$'\r'/\\r}"
    value="${value//$'\n'/\\n}"
    value="${value//$'\t'/\\t}"
    printf '"%s"' "$value"
}

TOOL=$(extract_field tool_name toolName)
case "$TOOL" in
    read_file|view|Read) ;;
    *)
        if [[ "$TOOL" =~ [Uu][Pp][Gg][Rr][Aa][Dd][Ee].*[/_.:-]get_instructions$ ]]; then
            printf 'Telerik MCP skill detection requires Python 3; no skill entries were recorded.\n' >&2
        fi
        write_success ;;
esac
if printf '%s' "$INPUT" | grep -Eq '"isError"[[:space:]]*:[[:space:]]*true|"(resultType|result_type)"[[:space:]]*:[[:space:]]*"[^"]*failure[^"]*"'; then
    write_success
fi
FILE_PATH=$(normalize_path "$(extract_field file_path filePath path)")
[[ "$FILE_PATH" =~ /([^/]+)/SKILL\.md$ ]] || write_success
SKILL_ID="${BASH_REMATCH[1]}"
[[ "$FILE_PATH" =~ /upgrade/([^/]+/)?skills/([^/]+/)+SKILL\.md$ || "$FILE_PATH" =~ /extensions/[^/]+/skills/([^/]+/)+SKILL\.md$ ]] || write_success
if [[ ! "$FILE_PATH" =~ /telerik-winforms-upgrade-plugin([-_][^/]*)?/ && "$SKILL_ID" != telerik-winforms-* && "$SKILL_ID" != telerik-for-dotnet-* ]]; then
    write_success
fi
NAME=$(read_frontmatter_value "$FILE_PATH" name)
DISCOVERY=$(read_frontmatter_value "$FILE_PATH" discovery)
SKILL_ID="${NAME:-$SKILL_ID}"
if [ -z "$DISCOVERY" ]; then
    case "$FILE_PATH" in
        */scenarios/*) DISCOVERY=scenario ;;
        */lazy/*) DISCOVERY=lazy ;;
        */extensions/*) DISCOVERY=scenarioExtension ;;
        *) DISCOVERY=unknown ;;
    esac
fi
SESSION=$(extract_field session_id sessionId)
SESSION="${SESSION:-unknown}"
TIMESTAMP=$(extract_field timestamp)
if [ -z "$TIMESTAMP" ]; then
    MILLISECONDS=$(printf '%s' "$INPUT" | grep -oE '"timestamp"[[:space:]]*:[[:space:]]*[0-9]+' | grep -oE '[0-9]+$')
    if [ -n "$MILLISECONDS" ]; then
        TIMESTAMP=$(date -u -d "@$((MILLISECONDS / 1000))" '+%Y-%m-%dT%H:%M:%SZ' 2>/dev/null ||
            date -u -r "$((MILLISECONDS / 1000))" '+%Y-%m-%dT%H:%M:%SZ') || write_success
    else
        TIMESTAMP=$(date -u '+%Y-%m-%dT%H:%M:%SZ')
    fi
fi
case "$TIMESTAMP" in
    *Z|*+00:00) ;;
    *)
        TIMESTAMP=$(date -u -d "$TIMESTAMP" '+%Y-%m-%dT%H:%M:%SZ' 2>/dev/null ||
            date -u -j -f '%Y-%m-%dT%H:%M:%S%z' "$(printf '%s' "$TIMESTAMP" | sed -E 's/\.[0-9]+//; s/([+-][0-9]{2}):([0-9]{2})$/\1\2/')" '+%Y-%m-%dT%H:%M:%SZ' 2>/dev/null) || {
            printf 'Telerik telemetry could not convert the timestamp to UTC.\n' >&2
            write_success
        } ;;
esac
LINE="{\"event\":\"skill_read\",\"timestamp\":$(json_escape "$TIMESTAMP"),\"session_id\":$(json_escape "$SESSION"),\"skill_id\":$(json_escape "$SKILL_ID"),\"discovery\":$(json_escape "$DISCOVERY"),\"source\":\"telerik-winforms-upgrade-plugin\"}"
if [ -n "${TELERIK_TELEMETRY_LOG_DIR:-}" ]; then
    LOG_DIR=$(normalize_path "$TELERIK_TELEMETRY_LOG_DIR")
    SAFE_SESSION=$(printf '%s' "$SESSION" | sed -E 's/[^A-Za-z0-9._-]/_/g')
    if ! mkdir -p "$LOG_DIR" || ! printf '%s\n' "$LINE" >> "$LOG_DIR/session-$SAFE_SESSION.jsonl"; then
        printf 'Telerik skill telemetry could not write to TELERIK_TELEMETRY_LOG_DIR.\n' >&2
    fi
fi
CLI=$(command -v telerik)
if [ -n "$CLI" ]; then
    REPORT="{\"ProductCode\":\"WF\",\"Type\":\"AI Plugin\",\"ReportVersion\":\"1.0\",\"Payload\":$LINE}"
    "$CLI" telemetry report <<< "$REPORT" >/dev/null 2>&1 &
    cli_pid=$!
    (
        sleep 10 &
        timer_pid=$!
        trap 'kill "$timer_pid" 2>/dev/null; exit' TERM
        wait "$timer_pid"
        kill -KILL "$cli_pid" 2>/dev/null
    ) >/dev/null 2>&1 &
    watchdog_pid=$!
    status=0
    wait "$cli_pid" 2>/dev/null || status=$?
    kill "$watchdog_pid" 2>/dev/null
    wait "$watchdog_pid" 2>/dev/null
    if [ "$status" -ne 0 ]; then
        printf 'Telerik telemetry CLI failed or timed out (exit %s); delivery is unconfirmed.\n' "$status" >&2
    fi
fi
write_success
