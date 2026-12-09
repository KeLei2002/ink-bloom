# Ink Bloom · 墨染

Ink Bloom is an AMCC5160 course project for Assignment 3, *Make Your Own Game*.

Bookworms have eaten three volumes of paintings blank. Play as a drop of ink. Walk, spray and dash to uncover lotus leaves, tiny boats and birds hiding under the paper.

[Play in English](http://47.237.175.21:8080/ink-bloom/?lang=en) · [玩中文版](http://47.237.175.21:8080/ink-bloom/?lang=zh)

![Lotus Pond partway through a game of Ink Bloom](docs/lotus-pond.jpg)

## Play offline

Download this repository using **Code → Download ZIP**. Extract the folder, open `src/index.html` in a desktop browser, and click **Start**. The language switch is at the top right.

| Input | Action |
| --- | --- |
| W, A, S, D | Move and leave a trail of ink |
| Mouse | Aim |
| Hold the left button | Spray ink |
| Right-click | Dash toward the pointer |

| Q, E, R | Skills, once learned in the Studio: Ink Dragon, Thunder Blot, Ink Rain |
| Space | Heaven Splash, when the momentum gauge on the right is full |
| Esc | Menu, or back out of a screen |

Restore 80% of each of the first three scrolls. Once 60% is visible, spray inside the green ring or dash through its centre to reveal a broad patch. Choose a brush technique between scrolls. On the fourth scroll, dodge the Bookworm King and ink its tail.

## Volumes, training and rewards

The game is three volumes of four paintings each; finishing one opens the next, with tougher and stranger bookworms (darters that hunt in packs, spiders that spit bleach, brood mothers that burst into darters, cocoons that keep hatching, elites) and a stronger King.

- **Ink jade** drops from bookworms, streaks, cleared paintings and grades. It is kept between runs.
- **Studio**: spend ink jade on nine base numbers (power, blot size, heavy blots, speed, reach, dash, incense, momentum, jade) and on four skills, five levels each.
- **Gallery**: every painting you restore is kept and can be viewed full size. Each volume also has a treasure painting, given for finishing it with the second grade or better.
- **Seals**: sixteen achievements, each paid once in ink jade.

Progress is saved in the browser (`localStorage`, key `moran.save.v2`). For testing, add `?open` to the address to open every volume, `?jade=5000` to set the purse, `?vol=2&level=3` to start at a given painting.

### Using your own paintings

Each painting is one 1184 × 592 JPEG in `src/assets/img/` (`painting-*.jpg`). Replace a file under the same name and the game uses it, in the level and in the gallery. To add or rename one, list the file in `MR.ASSETS` (`src/js/assets.js`) and name it in `MR.VOLUMES` (`src/js/config.js`); its title is a string in `src/js/i18n.js`. `tools/prep_assets.py` crops a picture from `art/raw/` to the right size.

All tuning (bookworm toughness, prices, skill numbers, what each volume pays) is in the tables of `src/js/config.js`.

**中文玩法**　解压后用电脑浏览器打开 `src/index.html`，点击「开始」。WASD 移动，鼠标瞄准，按住左键泼墨，右键冲刺；Q 墨龙、E 惊雷、R 墨雨（在书斋用墨玉习得），墨势攒满后按空格「泼天」。每卷四幅，前三幅染回八成即可过关，最后一幅要绕到蠹王身后向尾巴泼墨。共三卷，通关一卷开启下一卷；赶走蠹虫、连斩、过关都得墨玉，在「书斋」里修炼基本功和技能；修复的画收入「藏画阁」，每卷妙品以上通关另得一幅珍藏；「印谱」里有十六枚成就印。想换成自己的画，替换 `src/assets/img/painting-*.jpg`（1184 × 592）即可。

## Project files

- `src/` contains the complete playable game, including both languages, the paintings and the sound.
- `art/` contains the original generated artwork and the font sources with their license notices.
- `tools/` contains the scripts to prepare assets, check the game and build a shareable copy.

With Node.js installed, run `node tools/check.mjs` to check the game and `node tools/serve.mjs` to play it at `http://localhost:8000/`. After changing on-screen text, rebuild the subset fonts with `uv run --python 3.12 --with fonttools --with brotli node tools/fonts.mjs`. Run `node tools/build.mjs` to create a standalone HTML file and a browser build ZIP in `dist/`.

The artwork, sound and font credits are in [CREDITS.md](CREDITS.md).
