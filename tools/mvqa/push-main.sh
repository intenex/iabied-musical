#!/bin/bash
# Push wt-director's main to origin, then fast-forward the main checkout (~/code/iabied-musical) to it.
# The release queues commit their CLEAN_LIVE + looks from the main checkout with a dirty tree (so their
# rebase can't run) and then deploy the site from it: the checkout must never fall behind origin/main.
set -e
R=$HOME/code/iabied-musical
git -C $R/out/wt-director push -q origin HEAD:main
git -C $R fetch -q origin
git -C $R merge -q --ff-only origin/main
echo "pushed + main checkout at $(git -C $R rev-parse --short HEAD) (origin $(git -C $R rev-parse --short origin/main))"
