#!/bin/bash
# checklive.sh SONG : is every file of out/pages/iabied-SONG live, at its full size? (after a deploy, before the site points at it)
set -euo pipefail
cd "$(dirname "$0")/../.."
dir=out/pages/iabied-$1 host=https://iabied-$1.pages.dev; export dir host
one(){
  local want got; want=$(stat -f %z "$dir/$1")
  for try in 1 2 3 4; do
    got=$(curl -s -o /dev/null -H 'Accept-Encoding: identity' -w '%{http_code} %{size_download}' --max-time 90 "$host/$1") || true
    [ "$got" = "200 $want" ] && { [ $try = 1 ] || echo "ok at try $try: $1"; return 0; }; sleep $((try*3))
  done
  echo "BAD $1: $got, expected 200 $want"
}
export -f one
out=$(cd "$dir" && find . -type f ! -name _headers ! -name '.*' | sed 's#^\./##' | xargs -P 12 -I{} bash -c 'cd "$0" && one "$1"' "$OLDPWD" {})
n=$(find "$dir" -type f ! -name _headers ! -name '.*' | wc -l | tr -d ' ')
[ -z "$out" ] || echo "$out"
if grep -q ^BAD <<< "$out"; then echo "$host: $(grep -c ^BAD <<< "$out") of $n files not right"; exit 1; fi
echo "$host: all $n files live"
