#!/bin/bash
# Installs PPT Master's Python dependencies in cloud sessions.
# On the local Windows machine they are already installed, so skip there.
[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0

marker="$HOME/.cache/ppt-master-deps.done"
[ -f "$marker" ] && exit 0

req=$(find "$HOME/.claude/plugins" -path '*ppt-master*' -name requirements.txt 2>/dev/null | head -n1)
if [ -z "$req" ]; then
  # Plugin not installed yet: fall back to the file from the repo
  req="https://raw.githubusercontent.com/hugohe3/ppt-master/main/skills/ppt-master/requirements.txt"
fi

# Retry with --ignore-installed: some base packages (e.g. blinker) come from
# the OS package manager and pip can't upgrade them in place.
if python3 -m pip install -q -r "$req" >/dev/null 2>&1 ||
   python3 -m pip install -q --ignore-installed -r "$req" >/dev/null 2>&1; then
  mkdir -p "$(dirname "$marker")" && touch "$marker"
fi
exit 0
