# Source from a builder running with set -euo pipefail.
# Preserve Blender's compressed format and compare every byte before use.
pack_blend() {
  local src_file=$1 packed_file=$2 before after level=-17
  # Keep all 74 actions including the lip contacts in one portable file.
  if [[ ${packed_file##*/} == Performances.blend ]]; then level=-19; fi
  zstd -qdc "$src_file" | zstd -T1 -q "$level" --long=27 -o "$packed_file"
  before=$(zstd -qdc "$src_file" | shasum -a 256)
  after=$(zstd -qdc "$packed_file" | shasum -a 256)
  if [[ $before != "$after" ]]; then
    echo "Repack failed for $src_file" >&2
    return 1
  fi
}
