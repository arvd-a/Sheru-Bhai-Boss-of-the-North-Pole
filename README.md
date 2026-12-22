# Sheru Bhai: Boss of the North Pole

A lion in a white suit is buying the entire North Pole. The AI slop that lives there disagrees.

A funny 3D arcade game that runs in the browser. Protect the giant Christmas tree, "buy" every creature that attacks it, and hang them up as ornaments. Built with Three.js for a 72-hour "AI slop" game jam.

**Play:** https://arvd-a.github.io/Sheru-Bhai-Boss-of-the-North-Pole/

![Sheru Bhai running and throwing cash at six-fingered elves near the grinning tree](docs/gameplay.jpg)

| | |
|---|---|
| ![Sheru floating with his arms up inside a tornado of banknotes](docs/gangster-entry.jpg) | ![A huge Sheru seen from the ground, arms raised](docs/giant-bhai.jpg) |
| **Gangster Entry** | **Giant Bhai** |
| ![Sheru in white facing his copy in a black suit](docs/naqli-bhai.jpg) | ![Close-up of a grinning, sharp-toothed Santa](docs/uncanny-santa.jpg) |
| **Naqli Bhai** | **Uncanny Santa** |

![Pacha Marco, a huge green bruiser in a tiny Santa hat, cracking his knuckles](docs/pacha-marco.jpg)

**Pacha Marco**, head of parking enforcement.

![Mukhathala Sravanan in bronze armour, mace on his shoulder, twirling his moustache](docs/sravanan.jpg)

**Mukhathala Sravanan**, the friend you call when it gets serious.

## How to play

**Goal:** protect the tree and survive as many waves as you can. There are two ways to lose:

- **Bankrupt:** the tree's HP reaches zero.
- **Outbid:** a boss empties Sheru's own health bar in a duel.

Normal enemies can't kill Sheru. They only knock him around and make him drop coins.

1. **Run and aim.** Sheru throws cash and gifts on his own. Point the crosshair roughly at the enemies you want hit; red brackets mark the one he is aiming at.
2. **Collect coins.** Sold enemies drop them. Coins pay for Buy Orders.
3. **Press B early.** You start with 30 coins and the first order costs 15. Type anything and it becomes a weapon for 32 seconds. Each order costs 5 more than the last.
4. **Press Q when it glows.** Gangster Entry hits everything around you. Time stops while Sheru makes his entrance, so it is safe to use in a tight spot.
5. **Press G to become Giant Bhai.** Twelve seconds of double size and double damage. It charges like Gangster Entry, but takes more than twice as long.
6. **Press F to call Mukhathala Sravanan.** He drops from the sky and wipes out the entire wave with one swing of his mace, then rests for 100 seconds.
7. **Pick an upgrade** between waves with 1, 2 or 3. You have 10 seconds, then Sheru buys one at random.

### Controls

| Key | Action |
|---|---|
| W A S D or arrows | Move |
| Mouse | Aim (throwing is automatic) |
| Shift or Space | Dash through enemies |
| Q | Gangster Entry, when charged |
| G | Giant Bhai, when charged |
| F | Call Mukhathala Sravanan, when he has rested |
| B | Buy Order |
| 1 2 3 | Choose an upgrade in the Shopping Break |
| L | Toggle mouse-look camera |
| P or Esc | Pause |
| M | Mute |
| R | Restart after game over |
| Enter or click | Skip a boss's entrance or victory scene |
| Enter | Skip the Gangster Entry, Giant Bhai and Sravanan scenes |

**On a phone or tablet:** put your left thumb anywhere on the lower left to steer. Sheru aims and throws by himself, even while running away. Dash, Entry, Giant, Mace (Sravanan) and Buy are on the right; tap Dash without steering to jump back from danger. There is a pause button at the top right, and a tap skips boss scenes. Enemies and bosses are a bit weaker than on a computer. Landscape shows more of the arena.

### Enemies

| Enemy | Watch out for |
|---|---|
| Six-fingered elf | Fast and weak, comes in crowds |
| Melting snowman | Slow and tough, leaves slippery puddles |
| Spaghetti reindeer | Stops, shakes, then charges in a wobbly line |
| Naqli Bhai | Boss on waves 3, 9, 15 and so on. "Naqli" means counterfeit: he is a copy of Sheru in a black suit |
| Pacha Marco | Boss on waves 5, 11, 17 and so on. Big, green ("pacha") and very serious about parking |
| Uncanny Santa | Boss on waves 6, 12, 18 and so on |

### Boss fights

Boss waves are one-on-one duels, each with its own cutscene and music. The bosses hunt Sheru, the tree can't be hurt, and nobody else attacks.

- Sheru gets his own health bar, full at the start of every duel.
- He gets a random free weapon that lasts for the whole fight. A paid Buy Order is put aside and returned afterwards.
- Red circles on the ground show where a big attack will land. Leave before they fill up, or dash through the hit.
- Bosses drop coins as they lose health, and every coin heals Sheru by 1.
- Giant Bhai works in duels. Sravanan can't end one alone: he takes a quarter of the boss's full health.
- Below 45% health a boss gets angry: faster, with double leaps, dashes, charges or shockwaves.

| Boss | Attacks |
|---|---|
| Naqli Bhai | Throws fake cash, dashes at you, and charges his own Naqli Entry. Hide behind the tree to block the cash, or shred it with a dash |
| Pacha Marco | Charges down a red lane, slams the ground so a shockwave rolls outwards (dash through it), and throws crates. Bait his charge into the tree or the edge of the arena: he gets dizzy and takes double damage |
| Uncanny Santa | The final boss, and the hardest. Stomps with a shockwave, leaps onto your position, calls down a storm of falling gifts, throws gifts that explode, and glitches out of sight to reappear behind you. Below 45% health he leaps three times in a row |

### Upgrades

You are offered 3 of these after every wave:

| Upgrade | Effect |
|---|---|
| Gold chain magnet | Coins fly to you from twice as far |
| Bigger wallet | Every throw hits 30% harder |
| Double throw | One more projectile per throw |
| Mall security | A guard patrols the tree and throws donuts (up to 3) |
| Cutting chai | Throw 20% faster |
| Italian shoes | Run 12% faster |
| Tree insurance | Heal the tree by 60 and raise its max HP by 20 |

### Tips

- When Santa vanishes, dash straight away: he comes back behind you with a stomp ready. In the gift storm, keep moving and change direction.
- Shoot Santa's gifts before they go off. The blast then hurts him instead of you.
- Go for reindeer while they shake. That is your warning before the charge.
- Every ornament helps: they raise the tree's HP and your throw speed, up to 150 ornaments.
- Use the radar in the corner to spot enemies attacking the far side of the tree.
- Save Gangster Entry for a crowd at the tree, or use it in a duel when you need a breather.

### Chaos events

Every 18 to 25 seconds something goes wrong for 12 seconds: low gravity, a blackout, surge pricing (double score), enemies from all sides, a slippery floor, or mandatory disco. Sometimes two hit at once. That is Chaos Mode, worth triple score. Every event turns up before any of them comes round again. Only low gravity, blackout, surge pricing and the slippery floor can happen during a boss fight.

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
models/          the eight 3D models (.glb); Naqli Bhai reuses Sheru's
sounds/          song clips for the big moments (.mp3, .m4a)
docs/            README screenshots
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
| `GIANT` | Giant Bhai: charge speed, duration and damage |
| `ALLY` | Sravanan: first wait, rest time and his hit on bosses |
| `DUEL` | Boss fights: Sheru's health, coin healing, boss growth |
| `TOUCH` | Difficulty on phones and tablets; 1 means the same as desktop |
| `CINEMATICS` | Set to `false` to remove the Gangster Entry, Giant Bhai, Sravanan and defeat scenes |
| `BOSS_INTRO` | Set to `false` to remove the boss entrance scenes |
| `WAVES.naqliOn`, `WAVES.marcoOn` | When Naqli Bhai and Pacha Marco appear in each set of six waves; -1 removes them |
| `CLIPS` | Song files and their volumes |
| `FLEX` | How bendy the characters are: 0 is stiff, 1.4 is rubbery |

## How it works

- Most models have no skeletons. A vertex shader bends them around joint positions set in `CONFIG.MODELS`, which gives walking, throwing and wobbling at little cost.
- Mukhathala Sravanan and Pacha Marco have real skeletons. Their poses run through springs, and their arms and legs are solved from hand and foot positions. Sravanan's shawl is simulated cloth, and Marco's belly has its own bone and physics.
- The cutscenes are played live in the game world with scripted cameras, so there are no video files.
- Naqli Bhai is Sheru's model with the suit dyed black in the shader.
- Enemies, projectiles, coins and particles are pooled and instanced, so large crowds need few draw calls.
- The jingle and sound effects are generated with WebAudio. Six song clips in `sounds/` play for Gangster Entry, Giant Bhai, Sravanan and the three bosses.

Built with [Three.js](https://threejs.org) and [Claude Code](https://claude.com/claude-code).
