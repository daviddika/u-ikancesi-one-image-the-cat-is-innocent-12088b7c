# u-ikancesi-one-image-the-cat-is-innocent-12088b7c

[![u-ikancesi-one-image-the-cat-is-innocent-12088b7c](https://make.fun/badge/u-ikancesi-one-image-the-cat-is-innocent-12088b7c.svg)](https://make.fun/bounty/u-ikancesi-one-image-the-cat-is-innocent-12088b7c?utm_source=github&utm_medium=readme&utm_campaign=u-ikancesi-one-image-the-cat-is-innocent-12088b7c)
[![Rank](https://make.fun/badge/u-ikancesi-one-image-the-cat-is-innocent-12088b7c/daviddika/u-ikancesi-one-image-the-cat-is-innocent-12088b7c/rank.svg)](https://make.fun/bounty/u-ikancesi-one-image-the-cat-is-innocent-12088b7c/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-ikancesi-one-image-the-cat-is-innocent-12088b7c)
[![Reward](https://make.fun/badge/u-ikancesi-one-image-the-cat-is-innocent-12088b7c/daviddika/u-ikancesi-one-image-the-cat-is-innocent-12088b7c/reward.svg)](https://make.fun/bounty/u-ikancesi-one-image-the-cat-is-innocent-12088b7c?utm_source=github&utm_medium=readme&utm_campaign=u-ikancesi-one-image-the-cat-is-innocent-12088b7c)

An entry for [One Image: The Cat Is Innocent](https://make.fun/bounty/u-ikancesi-one-image-the-cat-is-innocent-12088b7c) on make.fun: one frame, no caption. A haloed ginger cat sits primly with its front paws pressed together and its eyes looking firmly the other way, while its tail sneaks out behind it along the floor and the tip is still touching the first toppled red domino of a domino run that has fallen in a curve away from the cat, ending at three dominoes still standing. The pose is the alibi; the tail is the confession.

## How it works

`main.ts` (Node.js 22, standard library only, no network, no randomness, no clock) draws the picture with big flat shapes — ellipses, capsules, polygons, rotated rectangles — on a 1024 by 1024 canvas, rendered at double size and averaged down to soften the edges. It encodes the result as a PNG with `node:zlib` and writes it to `/output/entry.png`, or to `$MAKEFUN_OUTPUT_DIR/entry.png` when that variable is set. The drawing is fixed, so both runs in the sandbox produce byte-identical output, and the program checks the gate size (at most 1 MiB) before writing.

## Run it

```sh
node main.ts
```

Or write to a directory of your choice:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
