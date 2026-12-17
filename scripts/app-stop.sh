#!/bin/zsh -l
# Stops the server that app-start.sh started. A server started some other way
# (e.g. `npm run dev` in a terminal) is left running.
set -u
PORT="${PORT:-3000}"
PID_FILE="$HOME/Library/Logs/OnABudget/server-$PORT.pid"
[[ -f "$PID_FILE" ]] || exit 0

PID="$(<"$PID_FILE")"
rm -f "$PID_FILE"
# The server leads its own process group; signal the whole group.
kill -TERM -- "-$PID" 2>/dev/null || exit 0
for _ in {1..20}; do
  kill -0 -- "-$PID" 2>/dev/null || exit 0
  sleep 0.25
done
kill -KILL -- "-$PID" 2>/dev/null
exit 0
