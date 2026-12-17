# Expansions — Dord, Dooky & Dahn

> **Status (2026-12-17): every expansion marked Y below is built.** What each one became in the game is in PROGRESS.md
> under "Expansions"; the jailbreaks are logged in ENGINE_OBSTACLES.md. Everything marked N was left out.

A menu of what I'd add next. Fill in the two tables at the top: which jailbreaks you allow, and which expansions you
want. The details underneath explain each one. Leave anything blank you haven't decided.

It's written spoiler-light: it says what each expansion adds, not how the existing zones and bosses play.

**Sizes:** small = under ~100 lines of code · medium = ~100–300 · large = 300+.
**Rebalance** notes say what would need retuning if it's built.

---

## Your decisions

### Jailbreaks

| ID | What it unlocks | Fragility | Allow? |
|---|---|---|---|
| **JB-2** | Player impulses: knockback, double jump, launch pads, ground pound, bomb jump | low–medium | Y |
| **JB-3** | Live movement stats: dash, speed buffs, slow/sticky ground, stronger knockback | medium | Y |
| **JB-4** | Tints: hit flashes on foes, hurt flash on you, boss glows, invulnerability shimmer | low | Y |
| **JB-5** | Animated foes, NPCs and bosses (walk cycles, waving, swinging arms, props popping off) | high | Y |
| **JB-6** | Attack animations for the trio (wrench swing, bomb toss, aiming, victory poses) | high | Y |
| **JB-7** | Instant tagging (no ~0.5 s rebuild); needs JB-3 too | high | N |
| **JB-8** | Gamepad right-stick camera (synthetic look input) | low | N |
| **JB-9** | Rideable moving platforms (gondolas, carousel, coaster carts) | medium | N |

*Fragility* means how likely a future engine update breaks it. Each JB names the engine backlog item that would replace it.

### Expansions

| ID | Expansion | Size | Needs | Build? |
|---|---|---|---|---|
| A1 | Dahn's double jump | small | JB-2 | Y |
| A2 | Knockback when hit | small | JB-2 (JB-3 for a bigger shove) | Y |
| A3 | Whoopee-cushion launch pads | small + level work | JB-2 | Y |
| A4 | Dord's mid-air Ground Pound | small | JB-2 | Y |
| A5 | Dooky's Bomb Jump | small | JB-2 | Y |
| A6 | Dahn's Dash | small | JB-2 + JB-3 | Y |
| A7 | Sticky wax, slow sand, slippery spills | small + level work | JB-3 | Y |
| A8 | Chug Juice sugar rush (speed boost) | tiny | JB-3 | Y |
| B1 | Hit flashes, hurt flash, boss glows | small | JB-4 | Y |
| B2 | Screen shake | tiny | none | Y |
| B3 | Custom particle effects (real splats, plasma, confetti) | small–medium | none (to be verified) | Y |
| B4 | Animated foes, NPCs, bosses | medium–large | JB-5 | Y |
| B5 | Attack animations for the trio | medium | JB-6 | Y |
| C1 | Tag-In attacks | small | none | Y |
| C2 | Stink Meter ultimates | medium | none | Y |
| C3 | New foe types | medium | none (B1 makes them readable) | Y |
| C4 | Status effects (Stinky, Waxed) | small | none / JB-3 for Waxed | N |
| C5 | Instant tag | medium–large | JB-7 + JB-3 | N |
| D1 | Carnival games (3 booths) | medium–large | none | Y |
| D2 | Gift shop with cosmetics | medium | none | Y |
| D3 | Golden Turds (30 hidden collectibles) | medium | none (better with A-series) | Y |
| D4 | Burt ist Gurt, playable | medium | none | Y |
| D5 | Two new zones | large | none | N (maybe in the future) |
| D6 | Ride cutscenes + Ferris-wheel fast travel | small–medium | none | Y (but no fast travel) |
| D7 | After Dark (post-game night park) | medium | none | Y |
| D8 | Sewer Coliseum (horde arena / boss rush) | medium | none | N (maybe in the future) |
| E1 | Difficulty select + New Game+ | small | none | Y |
| E2 | Poop Tube fast travel | small | none | Y (use particle system so dirty brown particles drip from the character for a short bit) |
| E3 | Gamepad support | small–medium | none (JB-8 for camera) | N |
| E4 | Stats & achievements | small | none | Y |
| E5 | Damage numbers + foe HP bars | small–medium | none | Y |

**My picks, if you want my vision:** JB-2, JB-3 and JB-4. With those: A1–A5, B1, B2, B3, C1, C2, D1 and D3. That's the
movement and feedback the combat is missing, a reason to tag mid-fight, and the theme park feeling like a theme park. JB-5 and JB-6
look great but are the most fragile and the most work. JB-7 and JB-9 I'd only prototype, because of the trade-offs below.

---

## The jailbreaks in detail

All of them were checked with SAGE against the engine source. Each one lives in [src/jailbreak.js](src/jailbreak.js) only, like JB-1.

### JB-2 · Player impulses
- **Touches:**
  - Writes `ENGINE.Level.Player.GetState().velocity.set({x,y,z})` and `GetState().physics.launched = true` (the engine's own knockback does exactly this).
  - Reads `physics.grounded` and `movement.jump.window.coyote`.
  - Clears `movement.jump.window.buffer` after a double jump, so landing doesn't fire an extra jump.
  - Optionally sets `action = "Jumping"` and `movement.jump.startY.value`, so a double jump replays the jump animation.
- **Limits:** horizontal speed is clamped to the character's top speed every step. On its own, a knockback is mostly a pop upward plus a small shove (JB-3 lifts that cap briefly). Vertical launches aren't clamped.
- **Replaced by (engine backlog):** `Player.Launch(velocity)`.

### JB-3 · Live movement stats
- **Touches:**
  - Replaces `GetState().character.meta.maxSpeed`, `.acceleration`, `.deceleration` and `.jumpHeight` with private copies (`.clone()`) and edits those. The originals are shared with the engine's character template, so editing them directly would leak into later builds.
  - Plain fields `airControl` and `airFloatiness` are edited directly.
- **Limits:** dropping the speed cap while moving faster snaps your speed down, so I'd ramp it. A raised cap also changes how the engine's camera judges "fast".
- **Replaced by:** `Player.SetMeta`.

### JB-4 · Tints
- **Touches:** `part.mesh.display.color` on foe parts (`GetScene().entities[i].model.parts[j]`) and on the player's parts (`GetState().model.parts[j]`). `{r,g,b,a}` multiplies the part's colour; `null` restores it.
- **Limits:** painted-on details (decals) don't tint, so eyes stay their colour during a flash. Nearly free in performance.
- **Replaced by:** nothing in the backlog yet. The engine has an unused flash-timer field, so it may be planned.

### JB-5 · Animated foes, NPCs and bosses
- **Touches:**
  - Writes each part's `localTransform.rotation` and `.position` on `GetScene().entities[i].model.parts[j]`.
  - Then nudges `entity.model.posedTransform` so the engine re-poses the model that frame.
  - A small keyframe player in game code does the timing, reusing the engine's animation data format.
- **Limits:** the engine never animates non-player entities, so all the timing is mine. Re-posing allocates per part, so only foes near the camera would animate (the cost matters on your throttled machine). A big arm swing near the screen edge can pop out a moment early.
- **Replaced by:** `Entities.Animate` / entity AI (backlog 0.39).

### JB-6 · Attack animations for the trio
- **Touches:** `GetState().display.animationRuntime`. It sets `currentSetName`, `elapsed`, the blend snapshots and the blend counters to play an authored set ("attackSwing", "bombToss"…) on demand, then clears `lastAction` to blend back.
- **Limits:** an attack pose replaces the whole body pose. Running legs only keep moving if I author leg motion into the attack. Any jump or landing cancels the pose with a blend.
- **Replaced by:** `Player.Animate` / `SetAction`.

### JB-7 · Instant tagging
- **Touches:**
  - All three characters are built into one player model through the normal `player.modelParts` payload.
  - Tagging hides two of them by shrinking their parts in `GetState().model.defaultPose.parts[i].localTransform.scale`.
  - It swaps their speed and jump stats live (JB-3) and their animation sets.
- **Limits:**
  - **All three share one collision size.** Dahn can't be physically smaller and Dord can't be bulkier.
  - All three bodies (~85 parts) are always posed and drawn, which costs frame time on your machine.
  - In return, swaps take a few frames instead of ~0.5 s, planted bombs and flying bolts survive, and mid-air swaps become possible.
- **Replaced by:** `Player.CharacterSwitch`.

### JB-8 · Gamepad camera
- **Touches:** dispatches synthetic `mousemove` events (with `movementX/Y`) on `window` while the pointer is locked, so the engine's orbit camera turns from the right stick. It reads no engine state. It does rely on the engine not checking whether input is real, which is undocumented, so I'm listing it as a jailbreak.
- **Replaced by:** controller support (backlog 0.40).

### JB-9 · Rideable moving platforms
- **Touches:** while you stand on a moving entity (detected from the player's and platform's `physics.collision.aabb`), it adds the platform's movement to `GetState().transform.position` each frame.
- **Limits:** SAGE warns that standing on an entity may not count as "grounded", in which case you couldn't jump off a platform. Prototype first; if that's true I'd drop it.
- **Replaced by:** moving terrain (backlog 0.44).

---

## The expansions in detail

### A · Movement

- **A1 Dahn's double jump.** Dahn gets a second jump in mid-air, with a little plasma puff. He becomes the agile one.
  - *Rebalance:* a few tall ledges get raised so Dooky's long legs still matter.
  - *Assets:* `sfx.dahnHop`.
- **A2 Knockback when hit.** Getting hit pops you up and away from the attacker.
  - *Rebalance:* rooftop and tower arenas get low walls so a hit isn't a free fall; foe damage drops a little.
  - *Assets:* none.
- **A3 Whoopee-cushion launch pads.** Giant cushions fling you high, with a fart. Shortcuts in every zone, rooftop routes in the hub, and homes for secrets.
  - *Assets:* `sfx.whoopee` (several variants welcome).
- **A4 Dord's Ground Pound.** Special in mid-air makes Dord dive. The slam grows with fall height, and it breaks Clog Crates from above.
  - *Assets:* `sfx.dordDive`.
- **A5 Dooky's Bomb Jump.** A bomb detonated right under Dooky launches him: classic rocket-jump tech for secrets. No self-damage.
  - *Assets:* none (reuses the explosion).
- **A6 Dahn's Dash.** A quick dodge-dash with a brief invulnerability window.
  - *Rebalance:* foes on later zones attack a bit faster.
  - *Assets:* `sfx.dahnDash`.
- **A7 Sticky, slow and slippery ground.** Wax pools in the caverns slow you, dry sand drags, spilled Chug Juice makes you zoom.
  - *Assets:* `sfx.squelch`.
- **A8 Chug Juice sugar rush.** Chug Juice also gives 8 seconds of +40% speed.
  - *Assets:* `sfx.sugarRush` (or a jingle).

### B · Feel & feedback

- **B1 Flashes and glows.** Foes flash white when hit, you flash red when hurt, bosses glow during their weak moments, and a gold shimmer shows your invulnerability after a tag.
  - *Assets:* none.
- **B2 Screen shake.** Explosions, slams and big landings shake the view. Done by nudging the game's own page layer, not engine state.
  - *Assets:* none.
- **B3 Custom particle effects.** Real poop splats, green plasma bursts, Golden Plunger confetti, wax drips and fart clouds, instead of recoloured sparks and smoke. SAGE says this works through the normal level payload; its earlier answer said otherwise, so I'd verify it first.
  - *Assets:* none.
- **B4 Animated foes, NPCs and bosses.** Turdlings waddle, Burt waves and buckles, shopkeepers gesture, bosses swing and stomp, and Mr Shitty's hat flies off when he's hurt badly.
  - *Assets:* none.
- **B5 Attack animations for the trio.** Wrench swings, bomb tosses, pistol aim, a victory pose on boss kills, a tag-in pose.
  - *Assets:* none.

### C · Combat depth

- **C1 Tag-In attacks.** The arriving teammate makes an entrance: Dord lands with a mini-slam, Dooky drops a free bomb, Dahn fires a 3-bolt fan. Tagging becomes a combat move, not just a swap.
  - *Rebalance:* tag cooldown 3 → 4 s.
  - *Assets:* 3 tag-in voice barks, `sfx.tagIn`.
- **C2 Stink Meter ultimates.** A meter fills as you fight. A new Ultimate key fires each character's big move:
  - Dord's *Flush Quake* (huge stunning slam).
  - Dooky's *Carpet Bomb* (a ring of blasts).
  - Dahn's *Mothership Beam* (a piercing beam).
  - *Rebalance:* bosses +25% HP.
  - *Assets:* 3 ultimate sfx, 3 voice barks, HUD meter art (optional).
- **C3 New foe types:**
  - Diaper Bombers (flying, drop bombs).
  - Plunger Knights (shielded from the front; flank or blast them).
  - Stink Clouds (lingering poison zones).
  - Porta-Potty Mimics (ambush).
  - *Assets:* a sound per foe.
- **C4 Status effects.** *Stinky*: poison from poop splats, cured by coffee. *Waxed*: slowed, needs JB-3.
  - *Assets:* `sfx.stinky`.
- **C5 Instant tag.** See JB-7 for the trade-off.
  - *Assets:* none.

### D · Content

- **D1 Carnival games** in the hub. Three booths:
  - *Pop-a-Turd*: Dahn's timed shooting gallery.
  - *Whack-a-Turd*: Dord.
  - *Demolition Dooky*: crates against the clock.
  - Prizes: Plop Coins and tickets for the gift shop.
  - *Assets:* 3 booth signs, a minigame loop (or one each), win/lose jingles, announcer barks.
- **D2 Gift shop.** "Exit through the gift shop", made real. Hats and recolours for the trio, bought with tickets or coins.
  - *Assets:* shop jingle, cosmetic icons.
- **D3 Golden Turds.** 30 hidden collectibles that need specific characters (and the A-series moves, if built). A counter on the map, and rewards every 10.
  - *Assets:* icon, pickup jingle.
- **D4 Burt ist Gurt, playable.** Unlocked after the ending (or by Golden Turds). A 4th teammate with a long seatbelt lash and *Buckle Up*, a damage shield.
  - *Assets:* Burt voice barks (safety announcements while fighting).
- **D5 Two new zones:**
  - *Food Court of Doom*: Chug the Nug's turf, grease slicks, fry swarms, a Hot Dog mini-boss.
  - *Scoozy's Robot Garden*: lawnmower bots, sprinklers, a rogue Topiary mini-boss.
  - Each gets a quest and a reward.
  - *Assets:* 2 music loops, 2 mini-boss loops, signs, sfx.
- **D6 Ride cutscenes.** Ride the Ferris wheel for a scenic camera loop that doubles as fast travel; a coaster fly-by intro. Uses the engine's supported camera API.
  - *Assets:* ride jingle.
- **D7 After Dark.** A post-game night park with darker skies, tougher remixed foes and a night-only secret hunt.
  - *Assets:* night variants of the zone loops (optional).
- **D8 Sewer Coliseum.** A wave arena and boss rush with a local best score.
  - *Assets:* arena loop, wave jingles.

### E · Quality of life

- **E1** Difficulty select (Easy / Normal / Shitty) and New Game+ (keep level and upgrades, tougher foes).
- **E2** Poop Tube fast travel between the hub and every zone entrance.
- **E3** Gamepad support: move, jump, attack and tag through the browser Gamepad API. The right-stick camera needs JB-8.
- **E4** Stats & achievements screen ("Goons flushed: 142").
- **E5** Floating damage numbers and HP bars over foes.

---

**Not an expansion, but worth knowing:** I could only test with simulated keyboard input. Real mouse play is untested:
pointer lock, mouse look, click attacks, and whether the lock survives a tag swap. When you play, anything off there is the first
thing I'd fix.
