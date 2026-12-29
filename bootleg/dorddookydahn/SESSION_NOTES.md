# Session notes (for Claude after context compaction)

Read this first, then PROGRESS.md, then EXPANSIONS.md (author's answers are in its top tables).

## The rules I'm working under (from the author's original brief)
- **Isolation:** only `bootleg/dorddookydahn/` (and read-only `bootleg/studio/` for the splash). Never read/list/search outside it. No web, no libraries, no installs.
- **Engine knowledge only via the `sage` agent** (Agent tool, `subagent_type: "sage"`). Use the engine only via global `ENGINE`. No engine internals except approved jailbreaks.
- **Jailbreaks:** ask the author per case with AskUserQuestion, stating the feature and the exact access. Log each in ENGINE_OBSTACLES.md (jailbreak table, with code locations). All jailbreak code lives in `src/jailbreak.js` only.
- **ENGINE_OBSTACLES.md:** log engine problems as I go (ID, phase, trying, expected/actual, type, severity, SAGE said, workaround+where, jailbreak). Not my own bugs.
- **Assets:** every asset is referenced by ID through `src/manifest.js`; swapping = manifest change only. Track every asset in ASSET_LIST.md. All text lives in `data/text.json` / `data/dialogue.json`.
- **PROGRESS.md:** done / in progress / next + Decisions. Keep it updated.
- **Phases:** 1 Build (done) → 2 Handoff (done) → 3 Finish with real assets (in progress).
- **Testing:** Live Server on port 5500 (the author runs it). **Never start my own server.** Never resize the browser or emulate throttling.
- **The author wants to play mostly blind:** keep spoilers out of what I show them.
- Memory: [[feedback-ask-jailbreak-dont-cut]]. When a feature needs a jailbreak, ask; don't cut the feature.

## Where we are / next steps (in order)
1. **DONE: AUDIO_BRIEF.md** (music, jingles, sfx, voice barks incl. expansion audio; new IDs like mus.minigame, jgl.goldenTurd, sfx.poopTube must be added to manifest + ASSET_LIST when built). Original task: The author asked for this last: they'll compose from my detailed creative direction. Include per-track mood, tempo/BPM, instrumentation, structure, loop needs, length, key moments and references to the trio/park. Also cover the briefs for sounds the approved expansions need. Probably as a new file, MUSIC_BRIEF.md (or extend ASSET_LIST.md), then tell them.
2. **DONE: images wired (2026-12-16).** Manifest points at the flat files in `assets/img/`; 6 portraits without art use `portraitPlaceholder.jpeg` (it looks like an early Dooky, flagged to the author). Logo/map size by limits, portraits `object-fit: cover`, ending text raised (`.ddd-raised`). Screen + portrait SVGs deleted. Verified title, dialogue, HUD, Team, Map and Ending in the browser; no console errors.
3. **Build the approved expansions** (from EXPANSIONS.md):
   - **Jailbreaks allowed:** JB-2, JB-3, JB-4, JB-5, JB-6. **Denied:** JB-7, JB-8, JB-9.
   - **Build:** A1 double jump (Dahn), A2 knockback, A4 Dord ground pound, A5 Dooky bomb jump, A6 Dahn dash, A7 sticky wax / slow sand / slippery spills, A8 Chug sugar rush.
   - **Build:** B1 tints/flashes, B2 screen shake, B3 custom particles (verify first), B4 animated foes/NPCs/bosses, B5 attack animations.
   - **Build:** C1 tag-in attacks, C2 Stink Meter ultimates, C3 new foes (Diaper Bomber, Plunger Knight, Stink Cloud, Porta-Potty Mimic).
   - **Build:** D1 carnival games (Pop-a-Turd, Whack-a-Turd, Demolition Dooky; tickets), D2 gift shop cosmetics, D3 Golden Turds ×30, D4 Burt playable, D6 ride cutscenes **without** fast travel, D7 After Dark.
   - **Build:** E1 difficulty + New Game+, E2 Poop Tube fast travel (author wants **dirty brown particles dripping from the character for a short bit** after travelling), E4 stats/achievements, E5 damage numbers + HP bars.
   - **STATUS (2026-12-17): all approved expansions are BUILT** (new files: src/moves.js, fx.js, animate.js, minigames.js, rides.js, stats.js, ui/float.js; big rewrites of game.js, combat.js; zones got turds/pads/tubes/foes/night content). Placeholder audio + icons/signs generated; manifest, text.json, dialogue.json updated.
     - **Browser-verified so far:** particle templates (B3 works!), double jump (+0.92), dash, ground pound (breaks crates; fixed coyote + landing-on-entity), bomb jump (rise 7.6), knockback, all 4 hub pads land on targets, golden turd pickup, Burt waving (JB-5), attack/victory poses (JB-6; negative rx = forward), 3 ultimates, knight shield, mimic ambush, damage numbers + HP bars, all 7 zones build day+night without errors, all 3 carnival games + payouts, gift shop buy/wear/rebuild, Burt playable (tag 4, lash, shield, ult), Ferris ride.
     - **Also verified (2026-12-17):** coaster ride, Poop Tube travel + drips (made bigger), stats screen, NG+, Plunger stagger (fixed quake order + melee reach on tall bosses), Shitty phase 3 hat-off, sugar rush, spill/wax, cloud + bomber damage, all non-hub pads, After Dark toggle, 180 fps unthrottled. Fixed: AbortError (music after jingles), tube spawn camera, Burt wave arm, ride HUD hide + pause during ride.
     - **Docs DONE:** ENGINE_OBSTACLES (JB-2..9 rows, OBS-26 resolved, OBS-28..34 new; OBS-30/31 are engine bugs per SAGE), ASSET_LIST, AUDIO_BRIEF (sfx.whoopee), PROGRESS, EXPANSIONS status. Test saves cleared.
     - **Next:** wait for the author (playtest feedback, audio assets). Untested: real mouse play, throttled perf, every Golden Turd's reachability by hand (cushions and a few were checked).
   - **A3 launch pads: YES** (author answered 2026-12-16). **Not building:** C4, C5, D5 (maybe later), D8 (maybe later), E3.
   - Images are sorted into `assets/img/screen/`, `assets/img/portrait/` and `assets/img/icon/` (author drops new files flat; I sort them). 2026-12-17: all 16 portraits + iconCoin.png are real; `gen_images.mjs` skips any icon/sign that has a non-SVG file of the same name. 2026-12-19: icons (all but iconCoffee), portraitBarker.png, gate Front/Back art (sprites via `Gate`), castle cut-out, Burt poster cut-out, café board sign. Barker renamed Bazza with Aussie lines. OBS-35/36 logged.
   - **Build plan / design calls (my decisions, keep consistent):**
     - Jailbreak code only in `src/jailbreak.js` (JB-2 Launch/jump fields, JB-3 Stat clone+set, JB-4 Tint, JB-5 part pose, JB-6 player set). Game-side systems: `src/moves.js` (A-series + speed modifiers + ramps), `src/fx.js` (B1 flash timers, B2 CSS shake, B3 particle ids), `src/animate.js` (B4 keyframe sampler + clips per kind), `src/minigames.js` (D1), `src/stats.js` (E4), `src/ui/float.js` (E5 numbers + bars).
     - Speed modifiers multiply MOVEMENT base; lower the cap by ramping (no hard clamp snap).
     - A1 Dahn double jump on jump press in air (coyote ≤ 0), resets on ground. A4 Dord: Special in air = dive, slam on landing scaled by fall height, breaks crates, 1.2 s cd. A5 Dooky: detonating a bomb under/near you launches you up (no self-damage). A6 Dahn: new `dash` key (ShiftLeft), 0.18 s burst, 0.25 s i-frames, 0.9 s cd. A7 surfaces as layout `surfaces` rects (wax: slow+low jump; sand dunes: drag; spills: fast+slippery). A8 Chug: 8 s ×1.4 speed.
     - A2 knockback: HurtPlayer(amount, from) pops up + away (JB-3 briefly lifts the speed cap). Rebalance: invisible rails on Quai deck + Beach castle top, Piazza parapets taller; foe damage −10%.
     - A3 cushions: non-solid entity kind `cushion`; overlap → Launch (+ optional direction). Hub rooftop routes, shortcuts, secret homes.
     - B1: foe hit white flash 0.1 s, player hurt red 0.2 s, gold shimmer during tag i-frames/dash, boss glow: Plunger stuck = yellow pulse, bosses winding up = red pulse.
     - C1 tag-in: Dord mini-slam, Dooky free bomb auto-blows after 0.6 s, Dahn 3-bolt fan. Tag cooldown 4 s.
     - C2 Stink Meter (team, session-only): fills from damage dealt/taken. New `ultimate` key (KeyR). Dord Flush Quake (big slam + stun; makes Plunger "stuck"), Dooky Carpet Bomb (2 rings of blasts), Dahn Mothership Beam (piercing line). Bosses +25% HP.
     - C3 foes: `bomber` (flying, drops stink bombs), `knight` (front shield blocks non-blast hits), `cloud` (slow drifting poison zone, killable), `mimic` (dormant porta-potty, ambushes within 4).
     - D1 booths in hub: Pop-a-Turd (Dahn, targets), Whack-a-Turd (Dord, hp-1 foes in a 3×3 grid), Demolition Dooky (crates vs clock). Tickets in progress.
     - D2 gift shop NPC "Tilly Tchotchke" (snow globe; placeholder portrait). Hats replace caps; recolours; equip in shop; rebuild after change.
     - D3 30 Golden Turds: hub 6, piazza 5, quai 5, beach 5, dome 2, cave 4, castle 3. Rewards at 10/20/30 (20 also unlocks Burt).
     - D4 Burt playable (after ending or 20 turds): lash (long narrow melee) + Buckle Up shield (5 s, ×0.3 damage). Team list becomes dynamic (TRIO + burt).
     - D6 rides: Ferris wheel scenic loop + coaster fly-by (manual camera per frame), no travel.
     - D7 After Dark: after the ending, Burt offers day/night toggle; night sky/water, foes ×1.5 + extra night foes, 6 Ghost Turds (night-only) → glow cosmetic.
     - E1: Easy/Normal/Shitty on New Game; NG+ from a finished save (keeps level, upgrades, cosmetics, tickets, turds; foes ×1.5 per NG+ cycle).
     - E2 Poop Tubes: hub tube lists visited zones; each zone has a tube at its entrance back to the hub; brown drip particles ~3 s after arrival.
     - E4 stats in progress.stats + ~16 achievements; Pause → Stats screen. E5 floating numbers + HP bars (project with camera pos/dir/FOV).
   - Add the new jailbreaks JB-2..JB-6 to ENGINE_OBSTACLES.md's jailbreak table as approved (date of approval: when the author filled EXPANSIONS.md, after 2026-12-16).
   - Update ASSET_LIST.md with the new assets the expansions need, and PROGRESS.md.
   - Rebalance where EXPANSIONS.md said so (tag cooldown 3 → 4 s with C1, bosses +25% HP with C2, low walls on high arenas with A2, raise a few tall ledges with A1 so Dooky stays special).

## Jailbreak technical details (from SAGE, engine v0.36; verify in the browser)
Frame order per fixed step (Level.js): 0 PrepareCamera, 1 UpdateMovement (reads Input + meta, clamps speed, jump logic), 2 player physics (gravity, drag, collision, grounded; `launched` cleared), 3 enemy collisions, 4 pickups, 5 ResolvePlayerState (action recomputed except Dead/Stunned), 6 non-player entities (`UpdateEntityModel`), particles, camera, 7 ResolveEntityAnimation(player), render. My rAF runs before the engine's loop callback, so my writes land before the next step.

- **JB-2 impulses:**
  - Write `s = ENGINE.Level.Player.GetState(); s.velocity.set({x,y,z}); s.physics.launched = true;`.
  - `launched` clears at the end of the first step where velocity is no longer rising. While launched, rising, and `Input.jump` false, gravity ramps ×1 → ×2 over 200 ms, so holding jump gives full height.
  - Horizontal (tangent) speed is clamped to `meta.maxSpeed` every step, before physics; vertical isn't clamped. Air drag: v *= (1 - 0.333·dt).
  - Double jump: gate on `!s.physics.grounded && s.movement.jump.window.coyote <= 0`. After it, zero `s.movement.jump.window.buffer`, or a landing within 120 ms fires a ground jump. To get the Jumping animation, set `s.action = "Jumping"; s.movement.jump.startY.value = s.transform.position.y`.
  - Real jump launch speed: listen to `PLAYER_STATE {label:"jumpStart"}` `velocity.y` (needs `customEvents.State: ["movement"]` + Config gate). Rough estimate: `sqrt(2·10·h)`.
  - Ground pound: `velocity.set({x:0,y:-40,z:0})`, no launched flag needed. Detect landing via `PLAYER_PHYSICS` correction/grounded (gated) or by polling `s.physics.grounded`.
  - `combat.invulnerable` is not counted down by the engine (irrelevant; we use our own i-frames).
- **JB-3 live stats:**
  - `meta = s.character.meta`. Unit fields `maxSpeed`, `acceleration`, `deceleration`, `jumpHeight` (`.value`) and `momentumTurnRate` (Unit, radians) are **shared with the engine's character template module**, so clone before editing: `meta.maxSpeed = meta.maxSpeed.clone(); meta.maxSpeed.value = X`. Keep the original to restore.
  - Plain numbers (safe to write): `airControl`, `underwaterAirControl`, `airFloatiness`, `waterFloatiness`, `stoppingThresholdRatio`.
  - Lowering `maxSpeed` while faster hard-clamps next step, so ramp it down. The `jumpHeight` change re-solves the jump (single cache).
  - Dash = raise maxSpeed, then `velocity.set` along `s.facing` at ≤ the new cap.
- **JB-4 tint:**
  - `part.mesh.display.color = {r,g,b,a}` multiplies the colour (values >1 brighten); `null` restores. Keep a=1 (a<1 → translucent pass).
  - Foe parts: `GetScene().entities[i].model.parts[j]`. Player parts: `GetState().model.parts[j]`. Persistent until cleared.
  - Decals aren't tinted. Avoid parts with animation colour tracks.
- **JB-5 entity part animation:**
  - Parts are in `entity.model.parts[]` / `entity.model.index[id]`. Each has `.localTransform = {position (UnitVector3, CNU), rotation (UnitVector3, radians), scale (plain obj)}`. Rest pose is in `entity.model.defaultPose.parts[i].localTransform`.
  - Write `part.localTransform.rotation.set(...)` / `.position.set(...)`, then force a re-pose by changing `entity.model.posedTransform.rotation.y` (a private clone) by ~1 rad. `UpdateEntityModel` re-poses when rotation or scale differ from posedTransform. Never write `mesh.transform` directly.
  - Parts rotate about their centre: for a hinge, offset the position: newPos = restPos + R(rest)·anchorOffset − R(new)·anchorOffset. Euler order Z then X then Y.
  - Cost is ~10 allocations per part per re-pose: animate only near-camera, moving entities. The culling box isn't refit (minor pop at screen edges).
  - Hide a leaf part by scale {0,0,0} (children hide too). The engine animator can't be pointed at non-players, so I write my own keyframe sampler (same data format as player animations: offsets, time 0..1, easing).
- **JB-6 player attack poses:**
  - `rt = s.display.animationRuntime`. Author extra sets in level `player.animations` (any names, e.g. "attackSwing").
  - Start: `rt.snapshots = new Map(rt.displayedOffsets); rt.colorSnapshots = new Map(rt.colorDisplayed); rt.correctionN = 6; rt.correctionCounter = 6; rt.elapsed = 0; rt.currentSetName = "attackSwing";`.
  - End (game timer): `rt.lastAction = null;`, which re-resolves from the action and blends back. Any action change cancels it with a blend.
  - The set replaces the whole pose (author legs too). A non-looping set holds its last frame.
  - Alternative: rotate `s.model.defaultPose.parts[k].localTransform.rotation` (radians) for additive tweaks, but only while some set plays.
- **Not needed as jailbreaks:**
  - B2 shake: CSS transform on `document.getElementById("engine-level-root")` (with a small scale to hide the edges).
  - B3 particles: per SAGE's 2nd answer, level `templates.particles.<id>` (part, count, spread, physics, color, velocity, duration, amount) is registered live, so `SpawnParticles({id})` works. **Unverified; test first** (conflicts with SAGE's first answer, OBS-26).
  - D6 ride cutscenes: `ENGINE.Level.Camera.Switch("manual"|"trackCam", …)` / SetPosition / SetTarget / Switch("release").

## Engine facts that bit me (already handled in code)
- Entity `spawnSurfaceId: null` falls back to the FIRST terrain object, so all entities use a hidden "origin" cube (kit.js ORIGIN, needs `collisionShape: "none"`).
- Terrain/obstacle `position.y` = bottom face; entity root y = bottom of its collision.
- Rotations: degrees in payloads, radians at runtime. Model faces +Z; yaw 0 faces +Z.
- Entity `transform.position`/`rotation` are UnitVector3 (`.set({x,y,z})`, object form only); `transform.scale` is a plain object.
- Validation prints false "not recognized, dropped" for animation `parts`/`value`, skybox `color`, decal `opacity` (they work).
- Decal `localTransform.scale` is in CNU. Signs are fitted keeping the image aspect (manifest `world: true`, measured at boot; SVG rasterised).
- `ApplyScreen.Menu` mid-level breaks camera input, so the HUD and dialogue are my own DOM. Engine menus only while paused or outside levels.
- Only camera triggers do anything: I poll `GetState().activeTriggers`. No per-frame hook: own rAF. Level `music` is never played by the engine.
- Pickups: ENTITY_LIFETIME `{label:"collect"}`, gated by `Config.CustomEvents.Entities.Lifetime = true` + blueprint `customEvents`.
- Falling death: PLAYER_LIFETIME `death`. The engine respawns at the build spawn; I `SetPosition` to my checkpoint after ~260 ms.
- Dev mode (`?dev`) draws trigger volumes full-height (translucent boxes; the camera sits inside them at zone exits). Not a bug.
- Splash plays once per tab (sessionStorage).

## Architecture cheat sheet
- `src/game.js`:
  - State `G` (mode: title/loading/play/talk/paused/over/ending). `Ctx` is handed to zone and boss scripts: Talk, Toast, Sfx, Jingle, Save, Gone, Flag/SetFlag, Player, HurtPlayer, RestoreMusic, Boss, Reveal, RevealAt, Remove, Alive, LookAt, ReleaseCamera, Finish.
  - Flow functions: `EnterZone(zoneId, spawnKey)`, `Swap(to)` (tag = rebuild via `Build(spawn)`), `Scene()` (talk freeze, nests). Frame loop: triggers, combat, zone Update, NPC prompt, HUD.
  - `DebugState()` → `window.__ddd` in dev.
- `src/zones/kit.js`: shape helpers (Box/Cyl/Ball/Cone/Ramp/Torus/Sign/Arch/Zone), `PoolIds`, `Payload(layout, runtime, character, spawn)`.
  - Zone layout: `{id,size,sky,water,deathY,terrain,triggers,spawns,doors,checkpoints,arena?,things,pools}`.
  - Things: `{id,kind,pos,yaw?,hidden?,talk?}`.
  - Runtime: `{gone,pos,hp,revealed,flags}`.
- `src/zones/*.js`: each exports `{id,name,music,difficulty,Layout(progress), OnEnter, OnTalk, OnTrigger, OnDefeat, OnBreak, OnTargetHit, Setup, Update, Objective}` (all optional except Layout/id/name/music/difficulty).
- `src/combat.js`:
  - `WEAPONS` tuning; `CombatSetup`/`CombatUpdate`/`CombatView`; `Attack`/`Special`; `DamageEnemy`; `Blast`; `Lob(kind, from, to, flight, dmg, splash)`; pools `Take`/`Give`; `Burst(kind,pos,count,color)` particles.
  - `SetBoss`; `Snapshot` (before a rebuild).
- `src/bosses.js`: `BossBase` + `PlungerBoss` / `EarwaxBoss` / `ShittyBoss`; `SpawnBoss` resumes via the "bossStarted" flag.
- `src/models.js`:
  - `P()` part helper (opts: anchor, attach, at, rot, color, tex, bounds, hinge, opts, detail); `Eyes()`; models for every kind.
  - `ANIMATIONS` (Idle/Running/Stopping/Sliding/Jumping/Falling/Dead), `PLAYER_TEMPLATES`, `TEXTURES`, `KINDS` table, `Blueprint(kind)`, `PHYSICS` (walk/float/rest).
- `src/team.js` (MOVEMENT, HP, XP, DamageMult), `src/catalog.js` (ITEMS, SHOPS, QUESTS, ENEMIES, COIN_VALUE), `src/rules.js` (Unlocked locks, MainObjective).
- `src/ui/`: `hud.js` (own DOM; Toast, Prompt, Hurt, Cover, BossBar, UpdateHud), `dialogue.js` (Talk/Choose/DialogueInput; per-line `"v"` voice), `menus.js` (engine menus; DDD_UI events; keyboard nav), `style.js`.
- `src/sound.js` (PlayMusic tracks current; Sfx; MenuSfx; Voice; Jingle ducks music), `src/settings.js` (quality presets), `src/save.js` (`ddd.save`, `ddd.settings`), `src/input.js` (bindings; Press/Release/Freeze).
- Tools: `tools/gen_audio.mjs`, `tools/gen_images.mjs` (placeholders).

## How I test
- Open `http://127.0.0.1:5500/bootleg/dorddookydahn/index.html?dev` with chrome-devtools MCP, then inject the helpers with `evaluate_script` (sourcePath `c:\Users\Tayri\Desktop\Coding Projects\SloppyCarlGames\bootleg\dorddookydahn\tools\test_helpers.js`, format "script").
  - Provides: `__tap(code, holdMs)`, `__wait`, `__drain` (advance dialogue), `__ready` (wait out the load cover), `__go` (Continue from the title, sets Debug off, defines `__enter` = EnterZone, starts god mode), `__aim(target)` (manual camera aim), `__tag(n)`, `__talkAt(x,y,z)`, `__clear(prefix)` (slam foes at boosted level).
  - The helpers are a test-only file; the game never loads it.
- Press Enter (press_key) to pass the click-to-start overlay first.
- **Live Server reloads the page on every file save.** Edit first, then reload and re-inject the helpers.
- Tag cooldown is 3 s: wait between `__tag` calls.
- Idle time between tool calls is real game time: foes will KO the team unless `window.__god = true`.
- Clear test saves afterwards: `localStorage.removeItem("ddd.save"); localStorage.removeItem("ddd.settings")`.
- Syntax check: copy each .js to the scratchpad as x.mjs and run `node --check`.
