# Sourced (bash or zsh) by the QA and camera scripts (finalqa5.sh, regsweep.sh, finaldiff.sh, readback.sh, pinsweep.sh),
# so they run on any machine without editing:
#   NODE_BIN  a folder holding node 22 (default: nvm's newest v22.x, else the newest nvm node, else node on PATH)
#   PY        a python3 with numpy and Pillow (default: the first of python3.11, 3.12, 3.13, 3.10, python3 that has both)
# toyqa_wt <repo> <worktree>: links the repo's node_modules (and assets/models, if the worktree lacks them) into a
# QA worktree, as the release recipe's first step does by hand.
# Check a machine with tools/toyqa/preflight.sh.
if [ -n "$NODE_BIN" ]; then
  PATH="$NODE_BIN:$PATH"
else
  # (nvm's versions, newest v22 first, else the newest of any; find, not a glob: zsh complains of a glob with no match)
  _toyqa_nvm=$(find "$HOME/.nvm/versions/node" -maxdepth 1 -name 'v*' 2>/dev/null | sed 's|.*/v||' | sort -t. -k1,1n -k2,2n -k3,3n | awk '{a[NR]=$0} /^22\./ {b=$0} END {print (b != "" ? b : a[NR])}')
  [ -n "$_toyqa_nvm" ] && [ -x "$HOME/.nvm/versions/node/v$_toyqa_nvm/bin/node" ] && PATH="$HOME/.nvm/versions/node/v$_toyqa_nvm/bin:$PATH"
  unset _toyqa_nvm
fi
export PATH
if [ -z "$PY" ]; then
  for _toyqa_p in python3.11 python3.12 python3.13 python3.10 python3; do
    if command -v $_toyqa_p > /dev/null 2>&1 && $_toyqa_p -c 'import numpy, PIL' > /dev/null 2>&1; then PY=$_toyqa_p; break; fi
  done
  unset _toyqa_p
fi
export PY=${PY:-python3}

toyqa_wt() {
  [ -e "$2/node_modules" ] || ln -s "$1/node_modules" "$2/node_modules"
  [ -e "$2/assets/models" ] || { [ -e "$1/assets/models" ] && mkdir -p "$2/assets" && ln -s "$1/assets/models" "$2/assets/models"; }
  return 0
}
