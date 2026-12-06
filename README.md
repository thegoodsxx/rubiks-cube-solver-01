# rubiks-cube-solver-01

[![make.fun bounty](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/thegoodsxx/rubiks-cube-solver-01/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/thegoodsxx/rubiks-cube-solver-01/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)

Deterministic Node 22 ESM Rubik's Cube solver implementing Kociemba's two-phase algorithm from scratch, built for the [make.fun Rubik's Cube solver bounty](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206).

- Cubie model (corner/edge permutations and orientations) with startup-generated move and BFS pruning tables in typed arrays.
- Multi-phase IDA* search with deterministic node budgets, canonical face/axis move pruning, and internal cubie verification before writing solutions.
