# Source from a builder running with set -euo pipefail.
# Preserve Blender's compressed format and compare every byte before use.
pack_blend() {
  local src_file=$1 packed_file=$2 before after
  zstd -qdc "$src_file" | zstd -T1 -q -17 --long=27 -o "$packed_file"
  before=$(zstd -qdc "$src_file" | shasum -a 256)
  after=$(zstd -qdc "$packed_file" | shasum -a 256)
  if [[ $before != "$after" ]]; then
    echo "Repack failed for $src_file" >&2
    return 1
  fi
}
