#!/bin/bash
# Cloud sessions only: install the plugins listed in .claude/settings.json and
# PPT Master's Python dependencies. Cloud containers start empty and Claude Code
# does not install project plugins on its own there. On the local machine the
# plugins are already installed, so skip.
[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0

plugins=(
  "heygen-com/hyperframes hyperframes@hyperframes"
  "hugohe3/ppt-master ppt-master@ppt-master"
  "Leonxlnx/taste-skill taste-skill@taste-skill"
  "pbakaus/impeccable impeccable@impeccable"
  "anthropics/claude-plugins-official frontend-design@claude-plugins-official"
)

installed="$HOME/.claude/plugins/installed_plugins.json"
for entry in "${plugins[@]}"; do
  read -r repo id <<<"$entry"
  grep -q "\"$id\"" "$installed" 2>/dev/null && continue
  claude plugin marketplace add "$repo" >/dev/null 2>&1
  claude plugin install "$id" >/dev/null 2>&1 || echo "cloud-plugins: failed to install $id" >&2
done

# PPT Master Python dependencies
marker="$HOME/.cache/ppt-master-deps.done"
if [ ! -f "$marker" ]; then
  req=$(find "$HOME/.claude/plugins" -path '*ppt-master*' -name requirements.txt 2>/dev/null | head -n1)
  [ -z "$req" ] && req="https://raw.githubusercontent.com/hugohe3/ppt-master/main/skills/ppt-master/requirements.txt"
  # Retry with --ignore-installed: some base packages (e.g. blinker) come from
  # the OS package manager and pip can't upgrade them in place.
  if python3 -m pip install -q -r "$req" >/dev/null 2>&1 ||
     python3 -m pip install -q --ignore-installed -r "$req" >/dev/null 2>&1; then
    mkdir -p "$(dirname "$marker")" && touch "$marker"
  fi
fi
exit 0
