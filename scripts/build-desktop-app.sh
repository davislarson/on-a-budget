#!/bin/zsh
# Builds "On a Budget.app" (on the Desktop unless a path is given) for this
# project folder, with its own copies of the start and stop scripts.
set -eu
ROOT="${0:A:h:h}"
APP="${1:-$HOME/Desktop/On a Budget.app}"

if pgrep -qf "${APP}/Contents/MacOS/"; then
  echo "Quit On a Budget first, then run this again." >&2
  exit 1
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
# Escape characters that are special in the sed replacement.
ESCAPED_ROOT="$(printf '%s' "$ROOT" | sed 's/[\\&|]/\\&/g')"
sed "s|__PROJECT_DIR__|$ESCAPED_ROOT|" "$ROOT/scripts/desktop-app.applescript" >"$TMP/app.applescript"

rm -rf "$APP"
osacompile -s -o "$APP" "$TMP/app.applescript"
cp "$ROOT/scripts/app-start.sh" "$ROOT/scripts/app-stop.sh" "$APP/Contents/Resources/"
chmod +x "$APP/Contents/Resources/app-start.sh" "$APP/Contents/Resources/app-stop.sh"
# Adding files changes the app, so sign it again (ad hoc, for this Mac only).
codesign --force --deep --sign - "$APP" 2>/dev/null
echo "Built $APP for $ROOT"
