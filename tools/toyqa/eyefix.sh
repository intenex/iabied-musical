#!/bin/bash
# (paths: REPO = the repo (default: two up from this script), WT = $REPO/out/wt-props, TOYQA_OUT = where outputs go)
T=$(cd "$(dirname "$0")" && pwd)
REPO=${REPO:-$(cd "$T/../.." && pwd)}
M=${TOYQA_OUT:-$HOME/toyqa-out}
# the eye fix (262265a4): 1. the full QA (finalqa5, iris-hidden in it) on 12, 14-19 and their sides; 2. iris-hidden on every live film
H=262265a4
$T/finalqa5.sh $H $M/final-2622 book-14 book-14~warning book-12 book-15 book-15~the-cures book-16 book-16~the-number book-17 book-17~china book-18 book-18~enforce book-19
echo "STEP1 DONE"
$T/iris-rel.sh $M/iris-fix "$H book-00 book-01 book-03 book-05 book-06 book-06~learn-values book-07~a-little-care book-08 book-08~air-gap book-09 book-09b book-10 book-11 book-13 book-01~why-quit book-02 book-03~look-inside book-04 book-04~real-case book-05~retrain book-07 book-09~speed-limits book-11~balance book-13~ai-checks-ai"
echo "STEP2 DONE"
