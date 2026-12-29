# Dord, Dooky & Dahn — Progress

Engine: CarlNet Engine (CNE) v0.36, used only through the global `ENGINE` API, plus six approved jailbreaks (JB-1 to JB-6, see ENGINE_OBSTACLES.md).
Rating: M for Mature, RP S for Shitty.

## Status

- **Phase 1 — Build: complete.** The game is playable start to finish with placeholder assets.
- **Phase 2 — Handoff: delivered.** See ASSET_LIST.md and ENGINE_OBSTACLES.md.
- **Phase 3 — Finish: in progress.** Images wired (2026-12-16): title logo, title background, park map, ending card, and 7 portraits (Dord, Dooky, Dahn, Burt, Pizza, Poisson, Shneesshnoar). 2026-12-17: the other 9 portraits and the coin icon. 2026-12-19: 9 more icons, a new Barker portrait (PNG), front/back gate art for all six gates, the castle, Burt's poster and the café sign. Every portrait is real; `portraitPlaceholder.jpeg` and the old `portraitBarker.jpeg` are unused. Still placeholder: `iconCoffee`, the pizzeria/Chug/booth/gift-shop signs, all music, jingles, sfx and voice barks (AUDIO_BRIEF.md has the creative direction).
- **Expansions: built (2026-12-17).** Everything the author approved in EXPANSIONS.md: jailbreaks JB-2 to JB-6, and A1–A8, B1–B5, C1–C3, D1–D4, D6 (no fast travel), D7, E1, E2, E4, E5. Not built (author's call): C4, C5, D5, D8, E3; JB-7 to JB-9 denied.

## Expansions (what each one is in the game)

- **Movement (A):** Dahn double-jumps (+0.9) and dashes (L-Shift, brief i-frames). Dord's Special in mid-air is a ground pound that grows with the fall and breaks crates. Dooky detonating a bomb under himself rocket-jumps (~7.6 up, ~12 holding jump). Hits knock the player back. Whoopee cushions launch you (hub rooftops, shortcuts, launch-through turds). Wax pools (caverns) slow and sap jumps, dry dunes (beach) drag, spilled Chug Juice (hub) is fast and slippery. Chug Juice also gives 8 s of sugar rush.
- **Feel (B):** foes flash white when hit, the player flashes red when hurt, a gold shimmer shows i-frames, bosses glow red while winding up and yellow when hurtable. Screen shake on blasts and slams. Nine custom particle effects. Foes, NPCs and bosses animate (walk, idle, talk; Burt waves; Mr Shitty loses his hat). The team has attack, special, victory and tag-in poses.
- **Combat (C):** tagging in makes an entrance (Dord mini-slam, Dooky free bomb, Dahn 3-bolt fan, Burt ring lash). Stink Meter (R) fills from fighting: Flush Quake (stuns, pins the Plunger), Carpet Bomb, Mothership Beam, Burt's Safety Seminar. New foes: Diaper Bomber, Plunger Knight (front shield), Stink Cloud, Porta-Potty Mimic.
- **Content (D):** three carnival booths in the hub (Pop-a-Turd for Dahn, Whack-a-Turd for Dord, Demolition Dooky) paying tickets; Tilly's gift shop by the entrance (11 hats/recolours, bought with tickets or coins, worn at once). 30 Golden Turds (rewards at 10, 20 = Burt joins, 30 = golden look). Burt playable (tag 4): seatbelt lash, Buckle Up shield. Ferris-wheel and coaster rides (camera tours). After Dark: Burt switches the park to night after the ending (tougher, more foes, 6 Ghost Turds → ghostly look).
- **Quality of life (E):** Easy / Normal / Shitty on New Game; New Game+ from a finished save. Poop Tubes link the plaza with every visited zone (brown drips after). Pause → Stats & Achievements (14 stats, 21 achievements). Floating damage numbers and foe HP bars (toggle in Options).

## How to run

- Serve the repo root with Live Server (port 5500) and open `http://127.0.0.1:5500/bootleg/dorddookydahn/index.html`.
- `?dev` on the URL turns on engine debug (logs, trigger volumes, KeyR = kill) and exposes `window.__ddd` (game state).
- The studio splash plays once per browser tab; a reload skips it (engine behaviour).

## What's built

- **Boot:** studio splash (supplied image + sound) → title (New Game / Continue / Options / Controls / Credits / Quit).
- **The trio, tag any time (Q or 1/2/3):**
  - Dord: wrench swing in a front arc; Plunger Slam in a radius, which breaks Clog Crates.
  - Dooky: plant up to 3 bombs, then detonate; highest jump.
  - Dahn: plasma bolts with aim assist; hold Special for a piercing charged shot; fastest.
- **Combat:** chase, flying and turret foes (Turdlings, Suction Grunts, Plop Cannons, Paper Wraiths, Wax Blobs), lobbed shots, i-frames, damage flash, KO → auto-tag, game over → retry (lose 10% coins).
- **RPG:** shared team level and XP, Plop Coins, per-character HP, items (Coffee F, Chug Juice G), permanent upgrades (Pizza = max HP, Scoozy = weapon tiers), three side quests (beans, laces, shells).
- **Seven zones:**
  - Poopland Plaza hub, with Burt ist Gurt's 7-step safety orientation.
  - Piazza Cappuccino: rooftop arena, needs Dooky's jump.
  - Quai Hon Hon: Dahn opens the bridge with a target shot; tower climb and arena.
  - Shneesshnoar Beach: crate-gated sandcastle arena.
  - Drain Dome: The Unstoppable Shitty Plunger, hurtable only while stuck. 3 phases, shockwave, minions.
  - EarWax Caverns: pits, a target gate, crates, then Scarry EarWax (wax volleys, Q-tip swipe, waxlings).
  - Castle Plopsworth: stair climb, then Mr Shitty (circling lobs, top-hat charge, poop rain, growth).
  - After that: ending, then credits.
- **Progression:** 3 Golden Plungers → Dome → Drain Key → Caverns → Wax Seal → Castle → ending. Checkpoints, fall respawn (−15% HP), autosave.
- **UI:** game-owned HUD (team bars, level/XP, coins, key items, items, cooldowns, objective, boss bar, prompts, toasts, crosshair for Dahn). Dialogue with typewriter and per-speaker blips, choices and shops. Pause → Team & Quests, Park Map, Options (volumes, quality, sensitivity, FPS, outlines), Controls (rebind every action).
- **Data:** every word lives in `data/text.json` and `data/dialogue.json`. Every asset goes through `src/manifest.js`.

## How it was tested (in Chrome through Live Server)

Every zone was built and played through scripted input (synthetic key events plus teleports between areas). Checked:

- Splash → title; New Game and Continue.
- All seven orientation steps; tag swaps (≈0.5 s), with zone state kept through them.
- Melee, bombs, bolts and the charged shot hitting foes, crates and targets.
- Chase AI and contact damage; the KO chain → game over → retry.
- Fall death → checkpoint respawn.
- Every Golden Plunger arena; all three bosses through every phase, mid-fight tagging, drops, the ending and credits.
- Shops (buy and denied), items, a quest from offer to reward, pause / team / map / options / controls (rebind and reset).
- All 7 zones build in 280–460 ms with no console errors. The only remaining validation warnings are the engine's false alarms (OBS-21).

**Not verified (I can't from here):**

- Real mouse play: pointer lock, mouse look and click attacks, including whether pointer lock survives tag rebuilds.
- Hearing the audio (files load and play without errors).
- Every platforming jump done by hand. Jump gaps were designed from the movement numbers, and stair pillars were stood on, but most climbs were crossed by teleport.
- Performance on your throttled test machine (180 fps here, unthrottled).

## Parked / cut

- **Phase 1 cuts now built as expansions:** double jump, knockback, launch pads (JB-2/JB-3), attack poses (JB-6). Rides still don't move (OBS-17); the ride cutscenes move the camera instead.
- **Not built (author's choice in EXPANSIONS.md):** status effects (C4), instant tag (C5), two new zones (D5), Sewer Coliseum (D8), gamepad (E3), Ferris-wheel fast travel.
- **Reserved, unused:** `img.iconBean/Lace/Shell`, `sfx.land`.
- **Gamepad/touch:** not supported (the engine has no gamepad input; the game would have to poll the Gamepad API itself).

## Decisions

- **Combat is game-side** (the engine has none usable). Distance and arc checks, own HP and i-frames, foes driven by game AI through JB-1.
- **Tagging rebuilds the zone** (the engine can't swap a player). The game owns enemy and zone state and re-emits it, behind a "TAG!" card. Tag cooldown 4 s. In-flight bolts and bombs are dropped on a swap. A boss resumes in the phase it had reached (without replaying that phase's dialogue).
- **KO auto-tags** to the next teammate still standing. With everyone down it's game over; retry restores the team to 60% and costs 10% of coins. Continuing a save made at game over revives the team the same way.
- **Jump heights (expansions):** Dooky's jump rose to 3.4 and the Dooky-only ledges to 3.0 (Palazzo's top step, the beach tall rock), so Dahn's double jump (~2.9) still can't reach them. Tag cooldown 3 → 4 s (tag-ins are attacks now); bosses +25% HP (ultimates); foe damage −10% (knockback). Invisible rails ring the Quai deck and the sandcastle top, and the Palazzo parapets are taller.
- **Expansion tuning:** launch heights were measured in the browser (≈ v²/42 with jump released, v²/24 held) and every cushion was placed with a flight model and checked by landing on it. Later zones' foes attack faster (rate scales with zone difficulty). Difficulty: Easy (foe HP ×0.8, damage ×0.6), Shitty (×1.3, ×1.4, faster); NG+ adds ×1.5 HP and ×1.3 damage per cycle; After Dark ×1.5 HP, ×1.25 damage.
- **Melee reach on tall bosses (fix during the expansions):** a swing's vertical reach now scales with a boss's height. Before, Dord could never melee the 7-tall Plunger.
- **Dialogue never pauses the engine.** The game freezes its own logic and player input, so pointer lock and the camera stay live. Choices use W/S + E.
- **HUD, dialogue and shops are the game's own DOM.** Engine menus are only used outside levels or while paused.
- **Placeholder audio = generated WAVs; placeholder images = SVGs.** In-world sign images are measured at boot and fitted to their boards keeping aspect ratio; SVGs among them are rasterised.
- **Cut-out art is drawn as engine sprites** (`Flat` in `zones/kit.js`: a fixed sprite plane, transparent pixels see-through). Gates are two sprites back to back, 0.3 apart (`Gate`), with invisible pillars and a beam; the old 3D arches and the main gate's toppers are gone, and the south wall now ends at the painted gate. The castle art replaces the primitive castle in the hub (an invisible block behind it keeps the footprint solid). Gate Front art faces the side you approach the place from, Back faces the side you leave from.
- **The Barker is Barker Bazza**, an Aussie Shepherd, to match the new portrait. His lines and the carnival rules/win/lose text use Australian slang. He has no 3D model (he's only a portrait and voice at the booths), so nothing in the world changed.
- **Zones reset foes on re-entry.** Coins, quest items, Golden Plungers, keys and boss kills persist. Autosave on zone change, every pickup, quests and key events.
- **Difficulty:** foes scale by zone (Piazza 1.0 → Castle 1.9). Contact damage was tuned down after testing (Turdling 6, Grunt 10), with 1.0 s i-frames.
- **Aim assist:** Dahn's bolts snap to foes within 12° and to plasma targets within 16° of the camera, range 36.
- **Talk range 4.2**, because NPC colliders keep the player about 3.5 away.
- **Optional voice:** any dialogue line can take `"v": "vox.<id>"` to play a recorded clip instead of blips (data + manifest only).
- **Release config:** `Debug.All = false`; FPS counter off by default (toggle in Options).
- **Supplied images are sorted into the subfolders** (`assets/img/screen/`, `assets/img/portrait/`; the author may drop new files flat in `assets/img/` and I sort them). Replaced placeholder SVGs were deleted; `tools/gen_images.mjs` can still regenerate them.
- **Images fit by limits, not fixed sizes:** the title logo is capped at 42% of screen height and 820 px wide, the map at 62% height; portraits crop to their square (`object-fit: cover`). Any shape the author supplies fits.
- **Ending text sits in the upper half,** so the ending card's lower half (the trio) stays uncovered. Menu subtitles have a dark shadow for busy art.

## File map

| Path | What |
|---|---|
| `index.html`, `main.js` | Page and boot (engine start, splash, title) |
| `src/manifest.js` | Every asset by ID |
| `src/game.js` | Flow: zones, tags, frame loop, triggers, talk, shops, gift shop, items, damage, KO, Stink Meter, carnival, rides, Poop Tubes, Golden Turds, After Dark, NG+, pause, ending |
| `src/combat.js`, `src/bosses.js` | Weapons, ultimates, tag-in moves, projectiles, foe AI (incl. the four expansion foes); the three bosses |
| `src/jailbreak.js` | JB-1 to JB-6: the only engine-internal access |
| `src/moves.js` | Double jump, dash, ground pound, bomb jump, knockback, launch pads, ground patches, speed buffs |
| `src/fx.js` | Particle templates and bursts, hit flashes, glows, shimmer, screen shake |
| `src/animate.js` | Part animation clips for foes, NPCs and bosses |
| `src/minigames.js`, `src/rides.js`, `src/stats.js` | Carnival booths; ride cutscenes; stats and achievements |
| `src/models.js` | Primitive models, team animations and poses, cosmetics, procedural textures, blueprints |
| `src/zones/*.js` | Zone layouts and scripts; `kit.js` builds payloads (night look, ground patches, turds, cushions, tubes) |
| `src/ui/*.js` | HUD, dialogue, menus, styles; `float.js` damage numbers and foe HP bars |
| `src/team.js`, `catalog.js`, `rules.js` | Stats and XP; shops, quests, foes and cosmetics; progression locks and collectible counts |
| `data/*.json` | All text and dialogue |
| `tools/gen_audio.mjs`, `tools/gen_images.mjs` | Placeholder generators |
