# Sheru Bhai: Boss of the North Pole

A lion in a white suit is buying the entire North Pole. The AI slop that lives there disagrees.

A funny 3D arcade game that runs in the browser. Protect the giant Christmas tree, "buy" every creature that attacks it, and hang them up as ornaments. Built with Three.js for a 72-hour "AI slop" game jam.

**Play:** https://arvd-a.github.io/Sheru-Bhai-Boss-of-the-North-Pole/

![Sheru Bhai running and throwing cash at six-fingered elves near the grinning tree](docs/gameplay.jpg)

## How to play

**Goal:** keep the tree alive for as many waves as you can. If its HP reaches zero, Sheru Bhai goes bankrupt. Normal enemies can't kill Sheru himself; they only knock him around and make him drop coins. Bosses can.

1. **Run and aim.** Sheru throws cash and gifts on his own. Point the mouse roughly at the enemies you want hit.
2. **Collect coins.** Sold enemies drop them. Coins pay for Buy Orders.
3. **Press B early.** You start with 30 coins and the first order costs 15. Type anything and it becomes a weapon for 32 seconds. Each order costs 5 more than the last.
4. **Press Q when it glows.** Gangster Entry hits everything around you. Time stops while Sheru makes his entrance, so it is safe to use in a tight spot.
5. **Pick an upgrade** between waves with 1, 2 or 3. You have 10 seconds.

### Controls

| Key | Action |
|---|---|
| W A S D or arrows | Move |
| Mouse | Aim (throwing is automatic) |
| Shift or Space | Dash through enemies |
| Q | Gangster Entry, when charged |
| B | Buy Order |
| 1 2 3 | Choose an upgrade in the Shopping Break |
| L | Toggle mouse-look camera |
| P or Esc | Pause |
| M | Mute |
| R | Restart after game over |
| Enter or click | Skip the boss cutscene (Enter also skips Sheru's own scenes) |

**On a phone or tablet:** put your left thumb anywhere on the lower left to steer. Sheru aims and throws by himself, even while running away. Dash, Entry and Buy are on the right; tap Dash without steering to jump back from danger. Enemies and bosses are a bit weaker than on a computer. Landscape shows more of the arena.

### Enemies

| Enemy | Watch out for |
|---|---|
| Six-fingered elf | Fast and weak, comes in crowds |
| Melting snowman | Slow and tough, leaves slippery puddles |
| Spaghetti reindeer | Stops, shakes, then charges in a wobbly line |
| Naqli Bhai | Boss on waves 3, 8, 13 and so on. A counterfeit Sheru in a black suit: throws fake cash, dashes and copies your Gangster Entry |
| Uncanny Santa | Boss on every 5th wave. Throws glitchy gifts that explode |

### Boss fights

Boss waves are one-on-one duels. The bosses ignore the tree and hunt Sheru, and nothing else attacks.

- Sheru gets his own health bar, full at the start of every duel. If it runs out, the game is over.
- He gets a random free weapon that lasts for the whole fight.
- Red circles on the ground show where an attack will land. Leave before they fill up, or dash through the hit.
- Bosses drop coins as they lose health, and every coin heals Sheru by 1.
- Below 45% health a boss gets angry: faster, with double leaps or double dashes.
- Hide behind the tree to block Naqli Bhai's fake cash.

### Tips

- Shoot Santa's gifts before they go off. The blast then hurts his side instead of your tree.
- Go for reindeer while they shake. That is your warning before the charge.
- Every ornament helps: they raise the tree's HP and your throw speed, up to 150 ornaments.
- Use the radar in the corner to spot enemies attacking the far side of the tree.
- Save Gangster Entry for a crowd at the tree, or for Santa.

### Chaos events

Every 18 to 25 seconds something goes wrong for 12 seconds: low gravity, a blackout, surge pricing (double score), enemies from all sides, a slippery floor, a giant Sheru, or mandatory disco. Sometimes two hit at once. That is Chaos Mode, worth triple score.

## Run it locally

The game needs a web server; opening `index.html` directly will not work. There is nothing to install or build, but you need internet access because Three.js and the fonts load from a CDN.

```
git clone https://github.com/arvd-a/Sheru-Bhai-Boss-of-the-North-Pole.git
cd Sheru-Bhai-Boss-of-the-North-Pole
python -m http.server 8000
```

Then open http://localhost:8000.

### Releasing an update

Raise the number in `main.js?v=...` near the bottom of `index.html` every time you publish. The title screen shows it, and players with an older cached copy are switched to the new one.

## AI Buy Orders (optional)

Without any setup, Buy Orders use a built-in offline generator. To have an LLM invent the weapons, deploy `worker.js` to Cloudflare Workers with a free Gemini API key:

1. Follow the six steps at the top of [worker.js](worker.js).
2. Put your worker's URL into `CONFIG.PROXY_URL` in [main.js](main.js).

The key stays in the worker and never reaches the browser. If the AI is slow or fails, the game quietly uses the offline generator.

## Project files

```
index.html       page, styles and menus
main.js          the whole game; all settings are in CONFIG at the top
worker.js        Cloudflare Worker proxy for AI Buy Orders
wrangler.toml    worker settings and rate limit
models/          the six 3D models (.glb); Naqli Bhai reuses Sheru's
sounds/          song clips for the big moments (.mp3)
docs/            README images
```

If a model is missing, the game builds a low-poly stand-in, so it always runs. If a sound clip is missing, it uses a built-in sound instead.

## Tuning

Useful settings in `CONFIG`:

| Setting | Changes |
|---|---|
| `TREE.hp` | Overall forgiveness |
| `WAVES.perWave` | Crowd size |
| `WAVES.hpCompound` | How hard late waves get |
| `GUN.interval` | Throw speed |
| `CHAOS.stackChance` | How often Chaos Mode happens |
| `DUEL` | Boss fights: Sheru's health, coin healing, boss growth |
| `TOUCH` | Difficulty on phones and tablets; 1 means the same as desktop |
| `CINEMATICS` | Set to `false` to skip the Gangster Entry and giant mode scenes |
| `BOSS_INTRO` | Set to `false` to turn off the boss cutscenes |
| `WAVES.naqliOn` | When Naqli Bhai appears; -1 removes him |
| `CLIPS` | Song files and their volumes |
| `FLEX` | How bendy the characters are: 0 is stiff, 1.4 is rubbery |

## How it works

- The models have no skeletons. A vertex shader bends them around joint positions set in `CONFIG.MODELS`, which gives walking, throwing and wobbling at little cost.
- Enemies, projectiles, coins and particles are pooled and instanced, so large crowds need few draw calls.
- The jingle and sound effects are generated with WebAudio. Four song clips in `sounds/` play for Gangster Entry, giant mode, Naqli Bhai and Uncanny Santa.

Built with [Three.js](https://threejs.org) and [Claude Code](https://claude.com/claude-code).
