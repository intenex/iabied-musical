#!/bin/zsh
# protoqa.sh <base> [tag]: every film and side at <base>: jump/strobe/snap, then iris-hidden (one job at a time, 2 workers); results in out/toycast/qa-<tag>* (or $TOYCAST_OUT)
T=${0:A:h}
A=(book-00 book-01 book-01~why-quit book-02 book-03 book-03~look-inside book-04 book-04~real-case book-05 book-05~retrain book-06 book-06~learn-values book-07 book-07~a-little-care book-08 book-08~air-gap book-09 book-09~speed-limits book-09b book-10 book-11 book-11~balance)
B=(book-12 book-13 book-13~ai-checks-ai book-14 book-14~warning book-15 book-15~the-cures book-16 book-16~the-number book-17 book-17~china book-18 book-18~enforce book-19)
for v in $A $B; do $T/qa1.sh ${2:-proto} $1 $v; done
$T/irisall.sh ${2:-proto}-iris $1 $A $B
echo PROTOQA DONE
