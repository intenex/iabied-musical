# tools/toyact: pixar-acting's checks

Run from the repo root (Node 22). The page tools take a port: a vite server on the tree under test (default 5178).

- `npx tsx tools/toyact/sched.mts NN`: each actor's gesture phrases and strokes (acting.ts) with their words.
- `npx tsx tools/toyact/rest.mts NN`: the seated rest schedule (perform.ts restSchedule).
- `npx tsx tools/toyact/lsched.mts NN WHO t0 t1`: LISTEN's beats (listens, aways, reacts, curls, blinks) and the upper face per 1/12 s (node only).
- `npx tsx tools/toyact/headdir.mts book-NN WHO t0 t1 step [port]`: the posed head's facing against the look point, deg (page).
- `npx tsx tools/toyact/joints.mts book-NN WHO t0 t1 step [port] [bones]`: posed joints in world space (page).
