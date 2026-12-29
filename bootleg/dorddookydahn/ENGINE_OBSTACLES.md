# Engine Obstacle Log — Dord, Dooky & Dahn

Engine problems hit while building this game on CNE v0.36: gaps, bugs, documentation gaps and awkward API.
Game-side bugs are not logged here. Each entry gives: phase · what I was trying to do · expected vs actual · type ·
severity · what SAGE said · the workaround and where it lives · whether a jailbreak was involved.

## Summary

| Severity | Entries |
|---|---|
| **Blocker** | OBS-01 runtime entity control |
| **Major** | OBS-02 no game-usable combat · OBS-03 stun soft-lock · OBS-04 no character swap · OBS-05 no enemy AI · OBS-06 entities never animate · OBS-12 menus mid-level break camera input · OBS-19 null spawn surface silently re-anchored · OBS-24 no model/texture import |
| **Minor** | OBS-07 to OBS-11, OBS-13 to OBS-18, OBS-20 to OBS-23, OBS-25 to OBS-36 (OBS-30 and OBS-31 are engine bugs) |

The single biggest ask from this game: an **entity API** (spawn, despawn, move, velocity, rotate, scale, tint, part poses) plus
a **player API** (swap, launch, live stats, play an animation set). Together they would remove all six jailbreaks and the
rebuild-on-tag workaround, and most of the combat glue.

## Jailbreaks

| ID | Case | Status | Code location |
|---|---|---|---|
| JB-1 | Live scene-graph entity control. Read `ENGINE.Level.GetScene().entities` (id, type, transform, velocity). Write `transform.position`/`transform.rotation`/`velocity` with `.set({x,y,z})` and `transform.scale` by field. `splice` to hide and `push` to restore pooled entities. | **approved 2026-12-16** | [`src/jailbreak.js`](src/jailbreak.js) is the only file that touches the scene graph. Its callers are `src/combat.js` (enemy AI, projectiles, bombs, hit squash, pickup spin), `src/bosses.js` (boss movement, rings, rain markers) and `src/game.js` (`Build`: hide pools and hidden things; `Ctx.Reveal`/`Remove`; NPC turn-to-talk). |

| JB-2 | Player impulses. Write `GetState().velocity.set({x,y,z})` and `physics.launched = true`; read `physics.grounded` and `movement.jump.window.coyote`; zero `movement.jump.window.buffer`, set `action = "Jumping"` and `movement.jump.startY.value` after a mid-air jump. | **approved** (EXPANSIONS.md, after 2026-12-16) | [`src/jailbreak.js`](src/jailbreak.js) `Launch`, `Drive`, `PlayerVelocity`, `InCoyote`, `AirJumpPose`. Callers: [`src/moves.js`](src/moves.js) (double jump, dive, dash, knockback, bomb jump, launch pads). |
| JB-3 | Live movement stats. Replace `GetState().character.meta.maxSpeed`/`acceleration`/`deceleration`/`jumpHeight` with private `.clone()`s after every build (the originals are shared with the character template), then scale their `.value`; `airControl` is a plain number. | **approved** | `src/jailbreak.js` `OwnStats`, `ScaleStat`. Caller: `src/moves.js` (`Apply`: dash, knockback, pads, sugar rush, wax/sand/spill ground). Verified: no leak into later builds. |
| JB-4 | Tints. Write `part.mesh.display.color` (`{r,g,b,a}` multiplier, `null` restores) on entity parts and the player's parts. | **approved** | `src/jailbreak.js` `Tint`, `TintPlayer`. Caller: [`src/fx.js`](src/fx.js) (hit flash, hurt flash, gold shimmer, boss glows). |
| JB-5 | Non-player part posing. Write `entity.model.index[part].localTransform.position`/`.rotation` (and `.scale` by assignment), read `entity.model.defaultPose`, then nudge `entity.model.posedTransform.rotation.y` by 1e-6 so the engine re-poses. | **approved** | `src/jailbreak.js` `PartRest`, `PosePart`, `ScalePart`, `Repose`. Callers: [`src/animate.js`](src/animate.js) (walk/idle/talk clips for foes, NPCs, bosses; Mr Shitty's hat). |
| JB-6 | Player poses on demand. Set `display.animationRuntime.currentSetName`, `elapsed`, the blend snapshots and counters to play an authored set; clear `lastAction` to hand back. | **approved** | `src/jailbreak.js` `PlayPose`, `EndPose`. Caller: `src/game.js` (`Pose`: Attack, Special, Victory, TagIn). |
| JB-7 | Instant tagging (one model with all three characters). | **denied** | — |
| JB-8 | Gamepad camera (synthetic mouse look). | **denied** | — |
| JB-9 | Rideable moving platforms. | **denied** | — |

JB-2 to JB-9 were proposed in EXPANSIONS.md; the author marked each one there. Everything they touch was checked with SAGE first.

---

## Entries

### OBS-01 · Design · No runtime entity control — **blocker**
- **Trying to:** move enemies, remove defeated ones, fire projectiles, plant bombs, move bosses.
- **Expected:** an API to spawn, despawn, move or set velocity on entities at runtime.
- **Actual:** nothing on `ENGINE`. `SpawnIntoScene`/`DespawnFromScene` exist internally but aren't exposed. `GetScene()` returns the live scene graph, but mutating it has no contract.
- **Type:** missing feature
- **SAGE:** no supported route; a `Level.Entities` namespace is backlog only.
- **Workaround:** JB-1. Each zone pre-places pools (bolts, bombs, enemy shots, rings, markers, boss minions) hidden below the map. They are spliced out after `Build` and pushed back in when used — `src/zones/kit.js` (`PoolIds`), `src/combat.js` (`Take`/`Give`).
- **Jailbreak:** JB-1 approved.

### OBS-02 · Design · No combat a game can drive — major
- **Trying to:** melee, ranged and explosive attacks that damage enemies.
- **Actual:** engine combat is contact-only and off by default. The player's attack flag (`combat.hitboxActive`) has no API. It removes 1 hp per fixed step while overlapping, with no cooldown, and only hurts `type:"enemy"`. There is no area damage, no projectile damage and no player HP.
- **Type:** missing feature
- **SAGE:** combat is roadmap (0.39, 0.41); build it game-side.
- **Workaround:** all combat is game-side: arc and radius distance checks, own HP, i-frames and damage — `src/combat.js`, `src/game.js` (`HurtPlayer`).
- **Jailbreak:** relies on JB-1 to remove defeated enemies.

### OBS-03 · Design · Contact-damage stun soft-lock (reported by SAGE from source) — major
- **Actual (per SAGE):** after one non-fatal engine hit, the player stays `Stunned` and `invulnerable` until respawn. The hit also drops every collectible, ring-style.
- **Type:** engine bug
- **Workaround:** `Config.Physics.Collision.Hurtbox` stays off and foe blueprints use `hitbox: null` — `src/models.js` (`Blueprint`). Not hit in play.

### OBS-04 · Design · No runtime character switching — major
- **Trying to:** tag between Dord, Dooky and Dahn on the fly. They differ in model, size, speed and jump height.
- **Actual:** the player's model, colliders and stats are baked at `Build`; there is no swap API.
- **Type:** missing feature
- **SAGE:** rebuild the level with the new `player.character`, re-emitting game-owned state.
- **Workaround:** a tag snapshots enemy positions and HP, then rebuilds the zone at the player's position and facing. That costs about 0.5 s per tag here (zone builds measured at 280–460 ms on this machine), hidden behind a "TAG!" card. In-flight bolts and planted bombs are lost on a swap. Boss fights resume through a runtime flag — `src/game.js` (`Swap`), `src/combat.js` (`Snapshot`), `src/bosses.js` (`SpawnBoss`). A 3 s tag cooldown keeps rebuilds from being spammed.

### OBS-05 · Design · No enemy AI — major
- **Actual:** `chase`, `aggroRange`, `attacks`, `jumpOnSight` and `disappear` validate but do nothing. Only scripted linear paths move entities.
- **Type:** missing feature
- **Workaround:** game-side AI — chase (velocity-driven, engine gravity and collision), fly (kinematic), lob (turret), plus three boss state machines — `src/combat.js` (`UpdateEnemy`), `src/bosses.js`. Velocity-driven walkers worked well: the engine integrates velocity with gravity and terrain collision as SAGE described.

### OBS-06 · Design · Non-player entities never animate — major (visual)
- **Actual:** entity `animations` only play in the Simulator; enemies, NPCs and bosses are rigid in levels.
- **Type:** missing feature
- **Workaround:** whole-entity motion only: turning to face the player, a squash when hit, the stuck plunger's wobble, the top-hat spin and pickups spinning — JB-1 calls in `src/combat.js` / `src/bosses.js`.
- **Since the expansions:** JB-5 poses parts with the game's own sine-track clips (walk, idle, talk, boss states) — [`src/animate.js`](src/animate.js). Every re-pose rebuilds all of an entity's parts, so only the 10 nearest within 24 CNU animate.

### OBS-07 · Design · Non-camera triggers fire nothing — minor
- **Actual:** `custom`, `dialogue`, `cutscene` and `combat` triggers validate but send no event, and `activateOnce` only works for camera triggers.
- **Type:** API ergonomics
- **SAGE:** poll `Player.GetState().activeTriggers` each frame.
- **Workaround:** enter/leave diffing in the game loop drives doors, checkpoints, tutorial steps, arenas and boss starts — `src/game.js` (`PollTriggers`). Works reliably.

### OBS-08 · Design · No per-frame hook, no `IsPaused()` — minor
- **Type:** API ergonomics
- **Workaround:** the game runs its own `requestAnimationFrame` loop and tracks pause from `LEVEL_PAUSED`/`LEVEL_RESUMED` — `src/game.js` (`Frame`).

### OBS-09 · Design · No player impulse API — minor (design cut)
- **Trying to:** knockback on hit, double jump, launch pads.
- **Actual:** the only player write is `SetPosition` (teleport, zeroes velocity); writing `GetState().velocity` has no contract.
- **Type:** missing feature
- **Workaround (Phase 1):** none; cut from the design. **Since the expansions:** JB-2 (impulses) and JB-3 (live stats) — knockback, Dahn's double jump and dash, Dord's ground pound, Dooky's bomb jump, launch pads — [`src/moves.js`](src/moves.js).

### OBS-10 · Design · No checkpoint API — minor
- **Actual:** after a fall death, the engine respawns the player at the build's spawn point. After a tag rebuild, that is wherever the tag happened.
- **Type:** missing feature
- **Workaround:** on `PLAYER_LIFETIME` `death` the game waits for the engine respawn, then `SetPosition`s to its own checkpoint. Verified in the EarWax pits — `src/game.js` (`OnDeath`).

### OBS-11 · Design · Audio is file-only — minor
- **Actual:** no synthesis, crossfade or positional audio. `Music.Play` with the current track's name is ignored even with a new src, and `Sfx.Play` returns no handle.
- **Type:** missing feature
- **Workaround:** placeholder WAVs generated offline (`tools/gen_audio.mjs`). The game tracks the current track itself so tag rebuilds don't restart music — `src/sound.js`.

### OBS-12 · Design · Menus mid-level break camera input — major
- **Actual:** `ENGINE.UI.ApplyScreen.Menu` during a level switches input routing to UI mode; mouse look and zoom stop until `Pause`/`Resume` or `Build`. Applying a menu also replaces the global click-action map.
- **Type:** API ergonomics
- **Workaround:** the HUD, dialogue and shops are the game's own DOM — `src/ui/hud.js`, `src/ui/dialogue.js`. Engine menus are only used outside levels or while paused (pause, team, map, options, game over).

### OBS-13 · Design · No dialogue system — minor
- **Actual:** `dialogue` on entity placements is stored but never read, and `dialogue` triggers do nothing.
- **Type:** missing feature (roadmap 0.49)
- **Workaround:** game-side dialogue box with typewriter, choices and shops, plus a proximity check for NPCs — `src/ui/dialogue.js`, `src/game.js` (`NearestNpc`, `TalkTo`).

### OBS-14 · Design · Can't force a player action or animation — minor
- **Trying to:** attack poses (wrench swing, bomb plant, shooting).
- **Actual:** the action is recomputed every tick from movement; there is no override.
- **Type:** missing feature
- **Workaround (Phase 1):** attacks read through particles and sound only. **Since the expansions:** JB-6 plays authored sets (Attack, Special, Victory, TagIn) on demand — `src/game.js` `Pose`, sets in `src/models.js`. A pose replaces the whole body, and any action change cancels it with a blend.

### OBS-15 · Design · Level `music` is validated but never played — minor
- **Type:** documentation gap
- **Workaround:** the game plays zone music after `Build` — `src/game.js` (`EnterZone`).

### OBS-16 · Design · Stale engine startup docs (reported by SAGE) — minor
- **Actual:** the engine's startup guide names `ApplyMenuUI`, `DEBUG.SKIP` and `CreateLevel`, none of which exist. The real calls are `UI.ApplyScreen.Menu`, `Config.Debug.Skip.*` and `Level.Build`.
- **Type:** documentation gap

### OBS-17 · Design · No moving terrain, no lighting — minor
- **Actual:** the Ferris wheel and carousel must be static (moving terrain is roadmap 0.44). There is no sun, ambient light or shadows (0.46).
- **Type:** missing feature
- **Workaround:** static rides; mood comes from sky gradients and colours. The ride cutscenes fly the manual camera instead of moving the rides — `src/rides.js`.
- **After Dark (expansion):** SAGE confirmed there are no lights at all (no ambient, sun, point lights or exposure), so night is a dark sky gradient plus every terrain colour dimmed toward blue, with lamps, glows and signs kept bright — `src/zones/kit.js` `Night`. Fog follows the sky colour, so it darkens too.

### OBS-18 · Design · Entity `meta` drops game fields — minor
- **Actual:** only `hp` (and `aggroRange` on enemies) survive; anything else warns and is dropped.
- **Type:** API ergonomics
- **Workaround:** game data lives in game tables keyed by entity id — `src/catalog.js`, zone `things`.

### OBS-19 · First run · `spawnSurfaceId: null` silently re-anchored — SAGE answer wrong — major
- **Trying to:** place entities in absolute world coordinates.
- **Expected (per SAGE):** `spawnSurfaceId: null` means `rootTransform.position` is absolute.
- **Actual:** the engine logs `invalid spawnSurfaceId for '<id>', using 'ground'` and offsets each entity by the top-centre of the first terrain object. Burt, authored at (84,2,34), landed at (164,4,134).
- **Type:** engine bug / documentation gap
- **SAGE:** first said null means absolute. On follow-up it confirmed null is absolute only for `player.spawnSurfaceId`. Entities have no absolute placement, and a null or unknown id falls back to the first terrain object.
- **Workaround:** every zone gets a hidden 1-CNU `origin` cube whose top-centre is world (0,0,0), and every entity uses `spawnSurfaceId: "origin"`. The cube also needs `collisionShape: "none"`, because `mode: "invisible"` objects still collide — `src/zones/kit.js` (`ORIGIN`).

### OBS-20 · First run · Menu image preload can't decode SVG — minor
- **Actual:** `Image: failed to load '...svg' (menu): The source image could not be decoded` on every apply. The image still shows through the `<img>` fallback. In-world decals and sprites drop SVG images entirely.
- **Type:** engine bug (the `createImageBitmap` decode path rejects a format the browser renders)
- **SAGE:** confirmed.
- **Workaround:** menus: none needed. In-world sign images are rasterised to PNG at boot — `src/manifest.js` (`PrepareImages`).

### OBS-21 · First run · Validation says "not recognized, dropped" for fields it uses — minor
- **Actual:** `levelAnimationSet.parts`, `levelAnimationKeyframe.value`, `world.skybox.color` and `levelCustomTexture.opacity` print "not recognized, dropped" on every build, yet the engine reads them from the raw payload and they work. That's up to 16 false warnings per zone build in this game.
- **Type:** engine bug (misleading validation). It sent me hunting for a wrong schema, which cost one SAGE round trip.
- **SAGE:** confirmed all four are false alarms.
- **Workaround:** ignored.

### OBS-22 · First run · Decal scale is in CNU, not relative to the face — minor
- **Actual:** `localTransform.scale` is the decal size in CNU, so a 1×1 decal is a 1-CNU square. My first pass drew every sign as a tiny square in the middle of its board.
- **Type:** documentation gap
- **Workaround:** `Sign()` fits the image inside its board, keeping the image's aspect ratio (measured at boot) — `src/zones/kit.js`, `src/manifest.js` (`Aspect`).

### OBS-23 · First run · Dev mode draws trigger volumes full-height — minor (dev only)
- **Actual:** with `Debug.All` on, every trigger draws as a translucent box from its start height to the world ceiling. At zone exits the camera sits inside one and the whole view is tinted.
- **Type:** API ergonomics
- **Workaround:** none; the release config runs with `Debug.All = false`. `?dev` in the URL turns it on.

### OBS-24 · Asset handoff · No model or surface-image import — major (asset pipeline)
- **Trying to:** make every asset swappable through the manifest.
- **Actual:** characters, foes and props can only be engine primitives built in code, with no mesh/model file import. Images go on surfaces only as decals or sprites, not as whole-surface textures.
- **Type:** missing feature
- **Workaround:** models are primitive part lists in `src/models.js`. ASSET_LIST.md says plainly that models and surface textures can't be swapped as files.

### OBS-25 · Testing · Entity transform fields don't share one shape — minor
- **Actual:** `transform.position` and `transform.rotation` are engine vectors with `.set({x,y,z})`, but `transform.scale` is a plain `{x,y,z}` object. Calling `scale.set(...)` threw every frame until fixed. Related: positional `.set(x, y, z)` silently writes `undefined` (per SAGE).
- **Type:** API ergonomics (only reachable through JB-1)
- **Workaround:** `Size()` assigns fields — `src/jailbreak.js`.

### OBS-26 · Design → expansion research · Conflicting SAGE answers on runtime particle templates — minor
- **Trying to:** use game-made particle effects (poop splats, plasma sparks) with `ENGINE.Level.SpawnParticles`.
- **SAGE, first answer:** runtime requests accept engine templates only (`dust`, `spark`, `smoke`, `falling_pebbles`); level `templates.particles` work only as part-attached generators.
- **SAGE, second answer (expansion research):** level `templates.particles` are registered into the live engine particle collection at build, so runtime requests can use them by id.
- **Type:** documentation gap (the docs don't say which is true).
- **Resolved by testing (expansions):** the second answer is right. Nine game templates in the level payload (`templates.particles`) spawn by id at runtime. SAGE's later full answer also gave the schema; note that overriding `duration` needs all four fields.
- **Now:** [`src/fx.js`](src/fx.js) `PARTICLE_TEMPLATES` (splats, plasma, fire, confetti, wax, fart clouds, drips, stars, gold), passed in by `src/zones/kit.js`.

### OBS-27 · Testing · No way to tint or flash an entity — minor
- **Trying to:** flash a foe white or red when hit, and grey out the KO'd.
- **Actual:** `ENGINE` exposes no colour/tint write for entities. I didn't look for a scene-graph route, which would have needed another jailbreak.
- **Type:** missing feature
- **Workaround:** hit feedback is a squash (scale write, JB-1) plus sparks and sound — `src/combat.js` (`UpdateEnemy`).
- **Since the expansions:** JB-4 writes `mesh.display.color` — `src/fx.js` (flashes, glows, shimmer).

### OBS-28 · Expansions · No camera or screen shake — minor
- **Trying to:** shake the view on explosions, slams and boss landings.
- **Expected:** a camera shake/trauma call or addon.
- **Actual:** none. The camera API is `Switch`, `SetPosition`, `SetTarget`, `GetPosition`, `GetDirection`; the addons are blocker zoom/fade, auto-scroll, teleporting, cutscene and loop controls.
- **Type:** missing feature
- **SAGE:** confirmed there's no shake anywhere in the engine; suggested manual-mode jitter, which would give up the chase camera.
- **Workaround:** a decaying CSS `translate` + slight `scale` on the game's page layer `#engine-level-root` — [`src/fx.js`](src/fx.js) `Shake`. No engine state touched.

### OBS-29 · Expansions · No world-to-screen projection — minor
- **Trying to:** float damage numbers and HP bars over foes.
- **Actual:** no projection utility on `ENGINE`. The camera's up vector is only in internal state (`GetScene().cameraConfig.state.up`).
- **Type:** missing feature / documentation gap (FOV is `ENGINE.Config.Camera.Fov`, vertical, 60°; near plane 0.1)
- **SAGE:** gave the render's exact `lookAt` basis and projection.
- **Workaround:** own projection from the public `Camera.GetPosition()`, `GetDirection()` and `Config.Camera.Fov`, assuming world up (the orbit camera only rolls in loops) — [`src/ui/float.js`](src/ui/float.js) `Project`.

### OBS-30 · Expansions testing · Unhandled `play()` promise: AbortError when music is paused right after it starts — minor (engine bug)
- **Trying to:** end a carnival game: switch back to the zone's music, then play a win jingle.
- **Expected:** no console error.
- **Actual:** `Uncaught (in promise) AbortError: The play() request was interrupted by a call to pause()`. The jingle helper calls `Music.Pause()` in the same tick as the new track's `Music.Play()`.
- **Type:** engine bug
- **SAGE:** `playAudio` discards the `play()` promise (`handlers/Sound.js:61`); `Music.Resume` does the same (`Sound.js:154`). `pauseMusic` only checks `audio.paused`, which is already false while `play()` is pending. `Music.Stop`, a track swap, `Sfx.Stop` and `Voice.Stop` right after a start reject the same way. Playback is unaffected, but a game can't catch it because the promise is never exposed. Fix: catch AbortError on those `play()` calls.
- **Workaround:** the game starts the zone music only after the jingles finish — `src/game.js` `CarnivalDone`. Any other music switch followed by a jingle in the same tick would show it again.

### OBS-31 · Expansions testing · `Player.SetPosition` starts a coyote window — minor (engine bug)
- **Trying to:** test Dord's mid-air dive right after teleporting him into the air.
- **Expected:** a teleport leaves no jump window behind.
- **Actual:** `movement.jump.window.coyote` becomes 0.1 a few frames after a teleport from the ground, so for 0.1 s a jump press counts as a ground jump.
- **Type:** engine bug
- **SAGE:** `Movement.js:377-379` starts coyote when last step was grounded and this one isn't. `SetPosition` (`player/Master.js:258-266`) doesn't reset `inputFrame` or `jump.window`, unlike `RespawnPlayer` (`Master.js:232, 241`), which does.
- **Workaround:** the dive no longer waits out the coyote window (it doesn't need to) — `src/moves.js` `OnSpecial`. The game's own teleports (checkpoint respawn, carnival start) can still briefly allow a ground jump; harmless.

### OBS-32 · Expansions · Standing on an entity doesn't count as grounded — minor
- **Trying to:** end Dord's ground-pound dive when he lands, including on a crate.
- **Actual:** SAGE warned (JB-9 research) that the player standing on an entity may keep `physics.grounded` false. A dive onto a crate would then never "land".
- **Type:** missing feature / documentation gap
- **Workaround:** the dive also lands when the player stops falling — [`src/moves.js`](src/moves.js) `MovesUpdate`.

### OBS-33 · Expansions · Character meta Units are shared with the template — minor
- **Trying to:** change speed and jump height at runtime (JB-3).
- **Actual:** per SAGE, `character.meta.maxSpeed`/`acceleration`/`deceleration`/`jumpHeight` are the same `Unit` objects the character template module holds, so writing `.value` would leak into every later build.
- **Type:** API ergonomics (only reachable through JB-3)
- **Workaround:** clone them after each build before editing — `src/jailbreak.js` `OwnStats`. Verified in the browser: a rebuild after editing shows the original values.

### OBS-34 · Expansions · A held jump key decides how high a launch goes — minor
- **Trying to:** tune double-jump, launch-pad and bomb-jump heights.
- **Actual:** with jump released, a launch's gravity ramps to ×2 over 200 ms, so it rises about v²/42 CNU; with jump held it rises about v²/24 (measured). Holding jump while grounded also lets the engine's own jump overwrite a launch set that frame. Neither is in the docs.
- **Type:** documentation gap
- **SAGE:** confirmed the release-gravity ramp (`MOVEMENT_TUNING.ReleaseGravity`, `ReleaseRampMs`) and that the jump speed is solved by simulation, not a formula.
- **Workaround:** heights measured in the browser and tuned with a flight model; pads accept the held-jump bonus as a feature — `src/moves.js`, cushion values in `src/zones/*.js`.

### OBS-35 · Phase 3 (sign art) · An image sprite always logs a validation warning — minor
- **Trying to:** show the supplied gate and castle art (transparent PNG cut-outs) free-standing in the world, as `shape: "plane"` objects with `primitiveOptions.sprite.image` and `follow: "none"`.
- **Expected:** one clean way to author an image sprite.
- **Actual:** both forms warn in dev mode. With `texture.base` (even `{ id: "none" }`), every sprite logs "a sprite with an image draws no base texture, dropping it once the image loads". Without `texture`, the build logs `generatedTexture.id: missing, using fallback "default-tiles"` (once per batch). The sprites themselves render correctly, with real transparency.
- **Type:** API ergonomics
- **SAGE:** no payload form avoids both. `normalizeTexture` always validates `base` against `generatedTexture`, where `id` is expected (`normalize.js:629`, `canonSchemas.json:990-994`); the sprite check fires on any key in `base` (`normalize.js:811`). Omitting `texture` is the intended form (SAGE's inference from source).
- **Workaround:** `texture` is omitted and the harmless fallback warning stays — [`src/zones/kit.js`](src/zones/kit.js) `Flat`.

### OBS-36 · Phase 3 (sign art) · A decal can't show the world through its transparent pixels — minor
- **Trying to:** mount cut-out art (a gate whose opening must be see-through) as a decal on a box.
- **Expected:** transparent decal pixels on an invisible host would show the world behind.
- **Actual:** an image decal honours PNG alpha, but transparent pixels show the host's own face, and `mode: "invisible"` hides the host's decals too (`Render.js:1281, 1687`, per SAGE). Only a sprite plane shows the world through.
- **Type:** missing feature
- **SAGE:** suggested the sprite plane (`shape: "plane"`, `primitiveOptions.sprite`, `follow: "none"`); also inferred, untested, that a host with a fully transparent base colour might work.
- **Workaround:** gates, the castle and Burt's poster are sprites; opaque signs stay board decals — [`src/zones/kit.js`](src/zones/kit.js) `Flat` and `Gate`.
