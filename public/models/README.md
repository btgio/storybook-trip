# Models

The game looks in this folder for these files. If a file is here, the game uses it.
If it is not, the game uses its own built-in version.

| File | What it replaces | Built-in version |
| --- | --- | --- |
| `hero.glb` | The hero you steer (Marella) | A dressed, animated pack character in an ice-blue gown and tiara |
| `castle.glb` | The castle at the end of the street | An ivory storybook castle built from pack towers |
| `mama.glb`, `papa.glb`, `naenae.glb` | The rest of the family | Dressed, animated pack characters |

How to add one: on GitHub, open this folder (`public/models`), choose **Add file > Upload files**,
drop the file in with exactly one of the names above, and commit. A new build publishes in a few minutes.
To go back to the built-in version, delete the file.

Notes:

- Files must be `.glb` (binary glTF). A model is resized and stood on the ground automatically.
- If a character model has animations with "walk", "run", "idle" or "cheer" in their names, the game plays them.
- This repo is public. Anything you put here is published, so only add models you have the right to share.

The `kit/` folder holds the park's buildings, trees, street furniture and the built-in family. They are
from the KayKit packs by Kay Lousberg (www.kaylousberg.com), released as CC0 (public domain).
The two character files were trimmed to the six animations the game uses.
The `dino`, `pirate`, `space` and `rover` folders are from packs by Quaternius (quaternius.com), also CC0.
