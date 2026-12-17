#!/bin/zsh -l
# Starts the app's server (if it isn't already running) and opens it in the
# browser. Used by the "On a Budget" desktop app; can also be run directly.
# PORT and BUDGET_DB_PATH can be set to try it on a test database.
# PROJECT_DIR is set by the desktop app, which runs its own copy of this script;
# otherwise it's the folder above this one.
set -u
PROJECT_DIR="${PROJECT_DIR:-${0:A:h:h}}"
if [[ ! -f "$PROJECT_DIR/package.json" ]]; then
  echo "Can't find the project at $PROJECT_DIR. Rebuild the app with scripts/build-desktop-app.sh." >&2
  exit 1
fi
cd "$PROJECT_DIR"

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
      # Show the server's own explanation, e.g. "Another next dev server is
      # already running" when one is open on another port.
      echo "The server stopped while starting:" >&2
      /usr/bin/perl -pe 's/\e\[[0-9;?]*[A-Za-z]//g' "$LOG_FILE" | grep -v '^\s*$' | tail -n 8 | cut -c1-160 >&2
      echo "Full log: $LOG_FILE" >&2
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
