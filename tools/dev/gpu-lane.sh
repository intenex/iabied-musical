# gpu-lane.sh : source this at the top of any quick native render (from the repo root). While the script runs, a long
# render under give-way.sh pauses, so there is only ever one job on the GPU.
if [ -z "${GIVES_WAY:-}" ]; then
  mkdir -p out/.gpu-lane; : > "out/.gpu-lane/quick-$$"; trap 'rm -f "out/.gpu-lane/quick-$$"' EXIT
  if [ -d out/.gpu-lane/long ]; then sleep 1.2; fi   # let the long one finish the frame it is on
fi
