# Ember Isle

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/luthfi130502/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/luthfi130502/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Entry for the make.fun bounty [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200).

A red-hooded castaway washes up on a procedurally generated island (seed 20261130): beach, forest, a fishing pond and rock outcrops. A 100-second day and a 55-second night cycle tick on a sun–moon dial in the HUD, and HP plus hunger are always on screen.

Gather wood by felling trees, stone by mining rocks, berries from bushes and fish from the pond. Build a campfire (5 wood + 3 stone) to stay warm and cook fish, a shelter (8 wood), and a signal fire on the beach (10 wood + 5 stone). Wolves hunt every night — more each night, up to four — but they fear firelight and can be beaten back. Win by lighting the signal fire and surviving until dawn on day 6. Lose if your HP runs out to hunger, cold or wolves. All sound is synthesized WebAudio; there are no audio files and no network requests.

## How to play

- WASD / arrow keys: move
- Mouse click: interact (chop, mine, pick, fish, attack)
- 1–6: hotbar, E: eat, F: build / light fire, C: cook, R: restart

## Run

`node main.ts` writes the playable game into the output directory (`MAKEFUN_OUTPUT_DIR`). The game itself lives in `game/` as plain static files.

## License

MIT
