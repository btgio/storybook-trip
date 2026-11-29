# Models

The game looks in this folder for these files. If a file is here, the game uses it.
If it is not, the game uses a simple stand-in shape.

| File | What it replaces | Stand-in |
| --- | --- | --- |
| `hero.glb` | The hero you steer (Marella) | A capsule with a face |
| `castle.glb` | The castle at the end of the street | A plain box |
| `mama.glb`, `papa.glb`, `naenae.glb` | The rest of the family | Capsules with faces |

How to add one: on GitHub, open this folder (`public/models`), choose **Add file > Upload files**,
drop the file in with exactly one of the names above, and commit. A new build publishes in a few minutes.

Notes:

- Files must be `.glb` (binary glTF). A model is resized and stood on the ground automatically.
- If a character model has animations with "walk" or "idle" in their names, the game plays them.
- This repo is public. Anything you put here is published, so only add models you have the right to share.

The `kit/` folder holds the park's buildings, trees and street furniture. They are from the KayKit
packs by Kay Lousberg (www.kaylousberg.com), released as CC0 (public domain).
