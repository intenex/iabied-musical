#!/bin/bash
# Build just the requested interludes from a checkout. Keep paths relative
# to the caller so that the user can put the project outside the repository.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
if (( $# == 0 )) || [[ $1 == -h || $1 == --help ]]; then
  cat <<'EOF'
Usage
  bash edit.sh --list
  bash edit.sh NewProject.blend [scene numbers...]

Leave the scene list empty for the 36 interludes in script order.
Use 20 on its own for the silent curtain call. A matching JSON shot
list is written beside the project. Both paths must be unused.
EOF
  exit 0
fi
blender=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
if [[ ! -x "$blender" ]]; then
  if ! blender=$(command -v "${BLENDER:-blender}"); then
    echo 'Set BLENDER to the Blender 4.5 LTS executable.' >&2
    exit 1
  fi
fi
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 VECLIB_MAXIMUM_THREADS=1
exec "$blender" --background --factory-startup --disable-autoexec -t 3 \
  --python-exit-code 1 -P "$here/make_scene.py" -- "$@"
