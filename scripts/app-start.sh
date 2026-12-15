#!/bin/zsh -l
# Starts the app's server (if it isn't already running) and opens it in the
# browser. Used by the "On a Budget" desktop app; can also be run directly.
# PORT and BUDGET_DB_PATH can be set to try it on a test database.
set -u
cd "${0:A:h}/.."

PORT="${PORT:-3000}"
URL="http://localhost:$PORT"
STATE_DIR="$HOME/Library/Logs/OnABudget"
PID_FILE="$STATE_DIR/server-$PORT.pid"
LOG_FILE="$STATE_DIR/server-$PORT.log"
mkdir -p "$STATE_DIR"

is_up() { curl -s -o /dev/null --max-time 2 "$URL"; }

if ! is_up; then
  if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "Something else is using port $PORT, so the app can't start." >&2
    exit 1
  fi
  [[ -d node_modules ]] || npm install >>"$LOG_FILE" 2>&1
  echo "--- $(date) starting on port $PORT" >>"$LOG_FILE"
  # Start it in its own session (macOS has no setsid command, so perl does it),
  # so stopping it later takes its child processes too.
  nohup /usr/bin/perl -MPOSIX -e 'POSIX::setsid(); exec @ARGV or die $!' \
    npx next dev --port "$PORT" >>"$LOG_FILE" 2>&1 </dev/null &
  echo $! >"$PID_FILE"
  disown

  for _ in {1..120}; do
    is_up && break
    if ! kill -0 "$(<"$PID_FILE")" 2>/dev/null; then
      echo "The server stopped while starting. See $LOG_FILE" >&2
      rm -f "$PID_FILE"
      exit 1
    fi
    sleep 0.5
  done
  if ! is_up; then
    echo "The server didn't answer within 60 seconds. See $LOG_FILE" >&2
    exit 1
  fi
fi

[[ "${NO_BROWSER:-}" == 1 ]] || open "$URL"
