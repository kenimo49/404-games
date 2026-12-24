# 404 Games

Twenty single-file canvas mini games for your 404 page: ten inspired by famous
error pages and arcade classics, three original ruler games, six original paper-and-ink games (three of them about AI-sounding writing), and one PC-building game. Vanilla JS, zero dependencies, no build step,
10–32 KB per game. Drop one `<script>` tag into your 404 page and let visitors
play instead of bouncing.

[日本語版 README](README.ja.md) · **Play all twenty and read the docs: [kenimoto.dev/products/404-games](https://kenimoto.dev/products/404-games/?utm_source=github&utm_medium=readme&utm_campaign=404-games)**

![The same 404 Games on two live 404 pages: kenimoto.dev (dark navy, the arcade) and kusamitori.com (off-white and green, the paper plane)](docs/in-use.png)

In use on two sites, each in its own colors: [kenimoto.dev/notexist](https://kenimoto.dev/notexist)
(the arcade) and [kusamitori.com/no-such-page/](https://kusamitori.com/no-such-page/) (just the paper plane).

## The games

![All twenty games, mid-play](docs/games.png)

| Game | Inspired by | File |
|------|-------------|------|
| 🦖 RUNNER | Chrome's offline dinosaur runner. Jump over the 404 blocks | `games/runner.js` |
| 👾 INVADERS | [Kualo's Space Invaders 404](https://www.kualo.com/404). The formation spells "404" | `games/invaders.js` |
| 🧱 BREAKOUT | Atari Breakout. The bricks spell "404" | `games/breakout.js` |
| 🐍 SNAKE | Nokia / Google Snake. Eat the zeros | `games/snake.js` |
| 🏓 PONG | Pong (Atari, 1972). First to 7 beats the machine | `games/pong.js` |
| 🐤 FLAPPY | Flappy Bird. Flap between the 4-0-4 pipes | `games/flappy.js` |
| 👻 MAZE | The classic arcade dot-muncher. Clear the maze, dodge two ghosts | `games/maze.js` |
| ☄️ ASTEROIDS | Asteroids (Atari, 1979). Blast the drifting 4s and 0s | `games/asteroids.js` |
| 🔨 WHACK | Whack-a-mole, HTTP edition. Smash the 404s, spare the 200 OK | `games/whack.js` |
| 🔢 2048 | [2048 by Gabriele Cirulli](https://github.com/gabrielecirulli/2048). Slide and merge | `games/2048.js` |
| 📏 RULER | The school reaction-time experiment. Catch the falling ruler; the mark you caught it at becomes milliseconds (d = ½gt²) | `games/ruler.js` |
| 🎯 NEEDLE | Stop the sweeping needle at 404 on a 300-500 scale. Five rounds, faster each time | `games/needle.js` |
| 👁️ EYEBALL | A ruler with only its end labels: tap where the number sits, then the ticks show how far off you were. The last round asks for 404 | `games/eyeball.js` |
| 🖍️ MARK | Mark the AI-sounding words in a short memo before the 30-second ruler runs out. Plain words cost points | `games/mark.js` |
| ✒️ STRIKE | Words fall down a ruled page; strike out only the AI-sounding ones. Three missed ones and the page smells | `games/strike.js` |
| ✂️ TRIM | A wordy business sentence: put the pen down and lift it so the strike-through covers exactly the padding. Five rounds | `games/trim.js` |
| 💮 STAMP | Documents slide past on a conveyor. Stamp the seal box dead center, and keep the rocking hanko straight | `games/stamp.js` |
| ✈️ PLANE | Throw a paper plane to land on 404. AI-sounding word bubbles bend the flight the way the word does, and each landing gets an over-the-top review | `games/plane.js` |
| 🗂️ STACK | Drop sliding sheets onto a growing pile; the overhang tears off. Something is waiting at sheet 404 | `games/stack.js` |
| 🖥️ BUILD | Build a PC off a conveyor: let the CPU, memory, GPU, SSD, fan and PSU into the case, flick the steak and carrots away. From the second PC on, the chocolate bar that looks like an SSD and the gum that looks like memory join in | `games/build.js` |

The six paper games and BUILD carry their words in Japanese and English. They follow `data-lang` on the container, or the page's `<html lang>` (`ja*` → Japanese, anything else → English).

All implementations are original homages: generic shapes, pixel-art drawn in
code, no copied assets or trademarks.

## Used on

| | Site | What runs on its 404 |
|---|------|----------------------|
| <a href="https://kenimoto.dev/notexist"><img src="docs/used-on/kenimoto-dev.jpg" width="240" alt="kenimoto.dev"></a> | [kenimoto.dev](https://kenimoto.dev/notexist) | Arcade (all twenty) |
| <a href="https://kusamitori.com/no-such-page/"><img src="docs/used-on/kusamitori.jpg" width="240" alt="kusamitori.com"></a> | [kusamitori.com](https://kusamitori.com/no-such-page/) | PLANE |
| <a href="https://mypcrig.com/no-such-page/"><img src="docs/used-on/mypcrig.jpg" width="240" alt="mypcrig.com"></a> | [mypcrig.com](https://mypcrig.com/no-such-page/) | BUILD |

Put 404 Games on your site? Open a PR adding a row to this table, or open an issue.

> We may not be able to list every site that is sent in. Thanks for understanding.

## Quick start

### Option A: the arcade (menu of all twenty, recommended)

Copy the `games/` directory to your site, then:

```html
<div data-404-arcade></div>
<script src="/404-games/arcade.js"></script>
```

`arcade.js` renders a game menu and lazy-loads the chosen game from the same
directory it was served from (override with `data-base="/some/path/"`).
Deep-link a game with `?g404=runner` in the page URL (`?g404=menu` forces
the menu even when `data-default` is set). Add `data-no-title` to
the container to hide the built-in "404 ARCADE" heading when your page
provides its own, and `data-default="runner"` to open a game right away (the
menu stays one back-button away).

You can also add your own site-specific game to the menu: serve a `<id>.js`
file next to the others (same mount conventions) and register its metadata
before `arcade.js` loads. It appears first in the menu
(ids must be lowercase alphanumerics to stay deep-linkable):

```html
<script>
  window.Games404 = window.Games404 || {};
  window.Games404.extraGames = [{ id: 'ship', icon: '⛵', label: 'SHIP' }];
</script>
<script src="/404-games/arcade.js"></script>
```

### Option B: a single game

Copy one file. Each game is fully standalone:

```html
<div data-404-game="runner"></div>
<script src="/404-games/runner.js"></script>
```

### Option C: programmatic

```js
const instance = Games404.runner.mount(document.querySelector('#stage'));
// later:
instance.destroy();
```

## Theming

Games read three CSS custom properties from their container once a second, so
they follow your light/dark theme toggle live:

```html
<div data-404-game="snake"
     style="--g404-fg: #1f2937; --g404-bg: transparent; --g404-accent: #1e3a5f;">
</div>
```

| Variable | Used for | Default |
|----------|----------|---------|
| `--g404-fg` | text, player, HUD, walls | container's `color` |
| `--g404-bg` | canvas background | `transparent` |
| `--g404-accent` | obstacles, bricks, invaders, tiles | same as `--g404-fg` |

## Controls

Every game starts with a click / tap / `Space` (when focused) and restarts the
same way after game over. Keyboard input is only captured while the canvas has
focus, so the game never hijacks the page.

| Game | Keyboard | Touch / mouse |
|------|----------|---------------|
| RUNNER | `Space` / `↑` jump | tap to jump |
| INVADERS | `←` `→` move, `Space` fire | drag to move, tap to fire |
| BREAKOUT | `←` `→` move, `Space` launch | move pointer, tap to launch |
| SNAKE | arrows / WASD | swipe |
| PONG | `↑` `↓` | move pointer |
| FLAPPY | `Space` / `↑` flap | tap to flap |
| MAZE | arrows / WASD | swipe |
| ASTEROIDS | `←` `→` rotate, `↑` thrust, `Space` fire | drag to steer, tap to fire |
| WHACK | `1`-`9` hit the nine holes | click / tap the 404s |
| 2048 | arrows / WASD | swipe |
| RULER | `Space` / `↓` to catch | tap to catch |
| NEEDLE | `Space` to stop | tap to stop |
| EYEBALL | `←` `→` aim (`Shift` for big steps), `Space` answer | tap where it sits |

## Behavior notes

- **High scores** persist per game in `localStorage` (`g404:hi:<game>`), and
  fail silently where storage is blocked.
- **Responsive**: the canvas fills its container up to the game's native width
  and stays sharp on HiDPI screens.
- **Language-neutral**: numbers, hearts and a handful of arcade-English words
  (`GAME OVER`, `HI`), so it works on multilingual 404 pages as-is.
- **Well-behaved 404 citizen**: no external requests, no cookies; games sit in
  a light ~4fps standby until the visitor starts one. Keep your 404 HTTP status and `noindex`.
- **Browser support**: evergreen browsers and Safari/iOS 13+ (Pointer Events
  are the baseline; everything else degrades gracefully).

## Development

There is no build. Edit a file under `games/`, open `demo/index.html` in a
browser (a `file://` URL works), and play. The demo page includes a light/dark
toggle to check theming.

### Testing

`test/smoke.mjs` mounts every game plus the arcade in headless Chrome, starts
each one, pokes the controls, and fails on any page error. puppeteer is the
only requirement (not vendored):

```bash
npm install --no-save --no-package-lock puppeteer
node test/smoke.mjs
```

`scripts/check-health.sh` is an optional lint/complexity gate for maintainers.
It runs only when the internal code-health harness is installed locally and
skips cleanly otherwise, so contributors can ignore it.

## License

[MIT](LICENSE) © ken imoto
