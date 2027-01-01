# Last Arc

A side-view battle royale on a shrinking planet. Run around a continuous ring until it breaks. After the split, escape the two red ends. The player stays upright in the center of the screen as the terrain rotates.

## Play

[Play Last Arc](https://last-arc.vercel.app) or open `public/index.html` on a computer. The browser game runs without a build, install, account or external assets. The **Range** lets you try every weapon on moving and stationary targets without a time limit.

| Mode | Circumference | Total slots | Solo opponents |
| --- | ---: | ---: | ---: |
| Compact | 600 m | 12 | 11 bots |
| Full ring | 2.4 km | 48 | 47 bots |

Run between the skyrail, street and tunnel. Ladders appear every 25 m. Your fighter is blue. Rival fighters, hovering drones and armored walkers compete for the remaining places. Look for a flash in a robot's visor just before it attacks. Walkers fire volleys and drop shields. Drones drop health.

Aim along the dotted line. A red reticle means the central shot intersects an opponent. Shots stop at the first target or solid surface. A missed shot can strike a wall. The curved road protects the tunnel until the final arc. If multiple players survive the collapse, the player closest to the middle of the remaining path wins.

| Action | Computer | Phone |
| --- | --- | --- |
| Move | A / D or left and right arrows | Single chevrons |
| Take the nearest ladder | W / S or up and down arrows | Double chevrons |
| Jump | Space | Jump |
| Aim and fire | Point and hold left click, J or F | Drag Fire or hold a point in the arena |
| Open a yellow crate | E or click Open crate | Tap Open crate |
| Switch weapons | 1–5, Q or mouse wheel | Tap an unlocked weapon |
| Reload | R | Tap the ammo counter |
| Ring map | M | Tap the small ring |
| Match menu | Esc or P | Pause icon |

Moving cancels an approach to a ladder. The map pauses solo play. Shared matches continue while menus are open. Match history stays in this browser and can be exported as CSV. Range sessions do not enter the match log.

## Equipment

You start with a carbine and a shotgun. Each yellow crate opens once, granting a gun and up to 30 shield or 36 HP. A new weapon equips automatically. A duplicate refills that gun's magazine. Armor absorbs damage first and caps at 50. Walk over blue shields and green crosses to collect them.

| Slot | Weapon | Magazine | Range | Firing pattern |
| ---: | --- | ---: | ---: | --- |
| 1 | Carbine | 22 | 27 m | Steady automatic fire |
| 2 | Shotgun | 6 | 14 m | Seven pellets centered on the pointer |
| 3 | SMG | 36 | 19 m | Rapid close-range fire |
| 4 | Rail rifle | 5 | 41 m | Heavy, slow precision shots |
| 5 | Burst rifle | 24 | 31 m | Three rounds per burst |

Switching weapons preserves magazine counts. Empty weapons reload automatically. In the shared game, the server resolves aim, hits, weapon ownership and who opens a crate first.

## Deploy the browser version with GitHub and Vercel

1. Use the current repository files. The original ZIP is an earlier prototype. Keep `public/`, `server/`, `test/`, `README.md` and `vercel.json` at the top level.
2. [Import the repository into Vercel](https://vercel.com/new). Keep the repository root as the project root. The included configuration selects **Other** and serves `public`. Leave the Build Command empty.
3. Deploy. Open the resulting URL on a computer and a phone. Changes pushed to the connected production branch normally trigger a new deployment.

This publishes the game client. With the supplied settings, each visitor gets a separate bot match. The optional server below enables shared rooms.

## Test a shared room on one computer

Use Node.js 22 or newer. Run this from the repository root. There are no npm packages to install.

```sh
node server/match.cjs
```

1. Open [the local game](http://127.0.0.1:8080) in two browser windows.
2. In the first window choose a ring size, then **Friends** and **Create room**.
3. In the second window select **Friends**, **Join by code**, then enter the six-character room code.
4. Start the match in the first window. Any remaining slots fill with bots. Press Ctrl+C in the terminal to stop the server.

For two devices on the same trusted Wi-Fi network, start the server with `node server/match.cjs --host 0.0.0.0`. Use the computer's local network address and port 8080 in both browsers. The loopback address above works only on the host computer.

## Connect a Vercel client to shared matches

The match server can also serve the whole game itself. To keep the frontend on Vercel, run one persistent Node process on a separate host.

1. Deploy the repository to a Node host that supports long-lived, unbuffered HTTP responses over HTTPS. Set the start command to `node server/match.cjs --host 0.0.0.0`. The process reads the host's `PORT` environment variable. Use one instance for this prototype.
2. Set the server's `GAME_ORIGIN` to the exact production origin of your Vercel site, including `https://`. The server accepts its own origin and any comma-separated origins you specify.
3. Edit `public/connection.js` in GitHub. Replace the empty string with the HTTPS origin of your match server. For example, if your host is `matches.example.com`, the line becomes

```js
window.LAST_ARC_SERVER = 'https://matches.example.com';
```

4. Commit the change. After Vercel redeploys, **Friends** appears next to **Play solo**. Use two devices to join the same room and verify both see the same result.

The server owns movement, damage, loot and the shrinking ring. It simulates 60 steps per second and streams nearby state up to 20 times per second. Clients send input changes. A disconnected player is replaced by a bot. Waiting rooms expire after 15 minutes. A process restart ends active rooms.

This is a private playtest implementation. It has no accounts, public matchmaking, reconnect recovery, latency compensation or persistent leaderboard. The short local 48-client test checks initial synchronization only. Before a public launch, measure complete matches on real devices and networks, add abuse controls and monitor latency, memory and traffic.

## Edit and test

| File | What it controls |
| --- | --- |
| `public/ring.js` | Shared physics, opponents, loot placement and collapse timing |
| `public/combat.js` | Weapon stats, hit detection, shields, crates and weapon switching |
| `public/lines.js` | Canvas drawings, characters, camera, ring and map |
| `public/arc.css`, `public/index.html` | Layout, controls and menus |
| `public/play.js` | Input, audio, match flow and local records |
| `public/rooms.js`, `public/connection.js` | Browser networking and the server address |
| `server/match.cjs` | Optional room server |

Run `node --test test/game.test.cjs test/rooms.test.cjs` from the repository root. The suite uses temporary loopback ports and requires no external services.

## Hosting references

[Vercel static deployments](https://vercel.com/docs/builds) · [Git integration](https://vercel.com/docs/git) · [Project configuration](https://vercel.com/docs/project-configuration/vercel-json)
