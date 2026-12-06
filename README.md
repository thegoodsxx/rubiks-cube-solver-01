# rubiks-cube-solver-01

Deterministic Node 22 ESM Rubik's Cube solver implementing Kociemba's two-phase algorithm from scratch.

- Cubie model (corner/edge permutations and orientations) with startup-generated move and BFS pruning tables in typed arrays.
- Multi-phase IDA* search with deterministic node budgets, canonical face/axis move pruning, and internal cubie verification before writing solutions.
