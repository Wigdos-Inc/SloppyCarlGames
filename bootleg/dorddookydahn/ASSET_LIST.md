# Asset List — Dord, Dooky & Dahn

Every asset is used by **ID** through [`src/manifest.js`](src/manifest.js). To replace a placeholder, drop the file in
`assets/` and change that ID's `file` path in the manifest. No gameplay code changes.

- **Naming:** IDs are `kind.camelName` (`img.portraitDord`, `mus.hub`, `sfx.coin`). Files are `assets/<group>/<camelName>.<ext>`.
- **Formats:** images: PNG/JPG/WebP. SVG also works in menus and the HUD, but not for in-world signs. Audio: anything the browser plays (WAV, MP3, OGG, M4A).
- **Sizes are flexible.** Portraits and icons are scaled by CSS. Sign images are fitted inside their board and keep their own aspect ratio. Music just loops, whatever its length.
- **Priority:** **P1** needed to play · **P2** needed for polish · **P3** nice to have.

---

## Images — screens

| ID | Used | Spec | Description | Placeholder | Pri |
|---|---|---|---|---|---|
| `img.studioSplash` | Boot splash | PNG 676×369 (supplied) | Super Shitty Studios Inc. logo | **real asset** | P1 |
| `img.titleLogo` | Title screen | PNG 1152×864, transparent (supplied). Any shape fits: shown at most 42 % of screen height and 820 px wide | "DORD, DOOKY & DAHN" lettering with the trio | **real asset** | P2 |
| `img.titleBg` | Behind every title-side menu | JPEG 1344×756 (supplied); the game darkens it | The Poopland gate at dusk | **real asset** | P2 |
| `img.parkMap` | Pause → Park Map | PNG 1024×1024, transparent corners (supplied). Any shape fits: shown at most 62 % of screen height | Illustrated park map | **real asset** | P2 |
| `img.endingCard` | Ending screen background | JPEG 1344×756, no text (supplied). The screen's text sits in the upper half, so keep the lower half for the focal art | Fireworks over the liberated park, trio silhouettes | **real asset** | P2 |

## Images — portraits (dialogue box, HUD team list, Team screen)

Square, any size (the supplied ones are 1024×1024 JPEG). Shown at 40–180 px with rounded corners. A non-square image is
cropped to fill the square, not stretched.

| ID | Description | Status | Pri |
|---|---|---|---|
| `img.portraitDord` | Dord: green-yellow orc, red "B" cap, black beard, orange nose | **real asset** | P1 |
| `img.portraitDooky` | Dooky: lanky old elf-man, navy "D" cap, big grin, grey stache | **real asset** | P1 |
| `img.portraitDahn` | Dahn: blue alien kid, huge ears, green eyes, toothy grin | **real asset** | P1 |
| `img.portraitBurt` | Burt ist Gurt: smiling seatbelt mascot, unsettling corporate cheer | **real asset** | P1 |
| `img.portraitCapochina` | Capochina Torotina: calf barista with a coffee-cup hat | **real asset** | P2 |
| `img.portraitPizza` | Pizza L'abizzo: a talking pizza (the game's model is a square Roman slice) | **real asset** | P2 |
| `img.portraitPoisson` | Mon Poisson-Chaussure: fish in a brogue, beret, striped scarf | **real asset** | P2 |
| `img.portraitShneesshnoar` | Shneesshnoar: yellow beach creature, blue fin hair, shell backpack | **real asset** | P2 |
| `img.portraitScoozy` | Scoozy Beeperdoo: teal ride-repair robot with bulb antennae | **real asset** | P2 |
| `img.portraitChug` | Chug the Nug: chicken nugget with a sports bottle | **real asset** | P2 |
| `img.portraitEarwax` | Scarry EarWax: dripping earwax blob with a Q-tip | **real asset** | P2 |
| `img.portraitMrShitty` | Mr Shitty: poop pile with top hat, yellow eyes. Also used for the park loudspeaker | **real asset** | P1 |
| `img.portraitPlunger` | The Unstoppable Shitty Plunger: furious red plunger-bot | **real asset** | P1 |
| `img.portraitTilly` | Tilly Tchotchke (expansion D2): the gift shop's talking snow globe, pink castle inside, desperate saleswoman smile | **real asset** | P2 |
| `img.portraitBarker` | Barker Bazza (expansion D1): Aussie Shepherd carnival barker, straw boater, red-striped jacket, megaphone | **real asset** | P2 |
| `img.portraitTube` | The Poop Tube (expansion E2): a green pipe with a brown gurgle on top; it only gurgles | **real asset** | P3 |

Every portrait has real art. The supplied `assets/img/portrait/portraitPlaceholder.jpeg` is no longer used; a new speaker can borrow it
until their portrait arrives.

## Images — icons (HUD, Team screen)

Square PNG with a transparent background, any size (the supplied ones are 1024×1024). Shown at 26–34 px.

| ID | Used | Description | Status | Pri |
|---|---|---|---|---|
| `img.iconCoin` | HUD coin counter | Plop Coin (gold coin with a poop emblem) | **real asset** | P2 |
| `img.iconCoffee` | HUD item slot (F) | Capochina-ccino cup | placeholder SVG | P2 |
| `img.iconChug` | HUD item slot (G) | Chug Juice bottle | **real asset** | P2 |
| `img.iconGoldenPlunger` | HUD key items | Golden Plunger | **real asset** | P2 |
| `img.iconDrainKey` | HUD key items | Drain Key | **real asset** | P2 |
| `img.iconWaxSeal` | HUD key items | Wax Seal | **real asset** | P2 |
| `img.iconBean`, `img.iconLace`, `img.iconShell` | Reserved for quest items (not shown yet) | Golden Bean, shoelace, seashell | **real assets** | P3 |
| `img.iconTicket` | HUD ticket counter (expansion D1/D2) | Red carnival ticket, "ADMIT 1" | **real asset** | P2 |
| `img.iconGoldenTurd` | HUD Golden Turd counter (expansion D3) | A shiny golden poop swirl | **real asset** | P2 |

## Images — in-world art

PNG or JPG; **not SVG**, because the engine can't decode SVG in-world (the placeholder SVGs are rasterised at boot). Two kinds:

- **Cut-outs** (transparent PNG) stand free in the world as engine sprites: transparent pixels show what's behind. Any shape
  works; tell me where it goes and I size it to the spot.
- **Board signs** are painted on the face of a box, so transparent pixels show the board's own colour. The image is fitted
  inside the face keeping its shape; matching the board's aspect fills it edge to edge. Use an opaque background.

### Gates (cut-outs, a front and a back each)

Each gate is a whole archway on a transparent 1080×607 canvas. **Front** is seen when walking toward the place, **Back**
("thank you / exit" side) when leaving it. The code is measured to this layout: the opening centred, the pillars' inner edges
468 px apart, the painted ground 62 px above the bottom edge, the arch's underside about 300 px above the ground. New gate art
with the same layout is a manifest-only swap; a different layout needs me to re-measure.

| ID | Where | Status | Pri |
|---|---|---|---|
| `img.signPooplandFront` / `Back` | Main entrance (hub). Front faces the arrival side | **real asset** | P2 |
| `img.signPiazzaFront` / `Back` | Hub west gate (Front) + Piazza exit (Back) | **real asset** | P2 |
| `img.signQuaiFront` / `Back` | Hub north-west gate (Front) + Quai exit (Back) | **real asset** | P2 |
| `img.signBeachFront` / `Back` | Hub east gate (Front) + Beach exit (Back) | **real asset** | P2 |
| `img.signDomeFront` / `Back` | Hub north-east gate (Front; the Back faces the wall) | **real asset** | P2 |
| `img.signCaveFront` / `Back` | Hub far-east gate (Front; the Back faces the wall) | **real asset** | P2 |

### Other cut-outs

| ID | Where | Spec | Status | Pri |
|---|---|---|---|---|
| `img.signCastle` | Castle Plopsworth over the hub's north wall: the art *is* the castle (an invisible block behind it). Door centred, painted ground 27 px above the bottom edge | 1080×607 transparent | **real asset** | P2 |
| `img.signBurt` | "SAFETY IS MANDATORY" poster on two posts by the safety yard fence | 810×1080 transparent | **real asset** | P3 |

### Board signs

| ID | Where | Board (w × h, aspect) | Description | Status | Pri |
|---|---|---|---|---|---|
| `img.signCafe` | Caffè Capochina front (Piazza) | 4.5 × 6 (3:4) | Wooden sign with Capochina | **real asset** | P3 |
| `img.signPizzeria` | Pizzeria front (Piazza) | 12 × 2.4 (5:1) | "PIZZERIA L'ABIZZO" | placeholder SVG | P3 |
| `img.signChug` | Chug the Nug stand (hub) | 6 × 1.4 (≈ 4.3:1) | "CHUG THE NUG" | placeholder SVG | P3 |
| `img.signPopATurd` | Pop-a-Turd booth board (hub carnival row) | 6 × 1.4 (≈ 4.3:1) | "POP-A-TURD", carnival lettering with a turd balloon | placeholder SVG | P2 |
| `img.signWhackATurd` | Whack-a-Turd booth board | 6 × 1.4 (≈ 4.3:1) | "WHACK-A-TURD", a mallet bopping a turd | placeholder SVG | P2 |
| `img.signDemolition` | Demolition Dooky booth board | 6 × 1.4 (≈ 4.3:1) | "DEMOLITION DOOKY", hazard stripes and a cartoon bomb | placeholder SVG | P2 |
| `img.signGiftShop` | Gift shop roof by the entrance | 5 × 1.3 (≈ 3.8:1) | "GIFT SHOP" ("Exit through it. It's mandatory.") | placeholder SVG | P2 |

Any board sign can become a cut-out instead (a transparent PNG in any shape); the board's size and shape then change to suit it.

---

## Music (loops)

Any length; the file loops. Stereo is fine. Changing zones hard-cuts to the next track (the engine has no crossfade), so tracks
that start strong work best. One track plays at a time, and zone music keeps playing through tag swaps.

| ID | Used | Mood / brief | Pri |
|---|---|---|---|
| `mus.title` | Title + all title-side menus | Grand, cheesy theme-park overture with the main theme | P1 |
| `mus.hub` | Poopland Plaza | Calliope / band-organ waltz, sunny and a little off | P1 |
| `mus.piazza` | Piazza Cappuccino | Tarantella / mandolin, café bustle | P1 |
| `mus.quai` | Quai Hon Hon | Accordion musette waltz, romantic and river-brown | P1 |
| `mus.beach` | Shneesshnoar Beach | Surf-ukulele beach party | P1 |
| `mus.cave` | EarWax Caverns (exploring) | Sticky, creepy, dripping ambience | P1 |
| `mus.castle` | Castle Plopsworth (the climb) | Pompous gothic march, rising tension | P1 |
| `mus.bossPlunger` | Drain Dome (zone + fight) | Industrial heavy stomp, relentless | P1 |
| `mus.bossEarwax` | Scarry EarWax fight | Grotesque minor-key waltz | P1 |
| `mus.bossShitty` | Mr Shitty final fight | Over-the-top villain anthem, choir optional | P1 |
| `mus.credits` | Ending screen + credits | Triumphant, a little sentimental, ends on a fart joke if you like | P2 |
| `mus.minigame` | Carnival games (D1) | Frantic carnival galop, 170+ BPM (see AUDIO_BRIEF.md) | P2 |
| `mus.giftShop` | While Tilly's gift shop is open (D2) | Lounge-jazz muzak version of the Poopland Theme | P3 |
| `mus.rideWheel` | Ferris-wheel ride cutscene (D6) | Tender music-box Poopland Theme, 30–40 s | P3 |
| `mus.hubNight`, `mus.piazzaNight`, `mus.quaiNight`, `mus.beachNight`, `mus.caveNight`, `mus.castleNight` | After Dark (D7) | Night remixes of the zone loops. Optional: each plays its day loop until supplied. If you make one, make `mus.hubNight` | P3 |

Placeholders: chiptune loops from `tools/gen_audio.mjs` (`assets/audio/music/*.wav`, 22.05 kHz mono).

## Jingles (one-shots; zone music pauses while they play, then resumes)

| ID | Used | Length | Brief | Pri |
|---|---|---|---|---|
| `jgl.studioSplash` | Boot splash | supplied | Studio sting | **real asset** |
| `jgl.victory` | Boss defeated, Drain Key / Wax Seal picked up, quest done | 2–4 s | Fanfare | P1 |
| `jgl.gameOver` | Game over screen | 2–4 s | Sad trombone / flush | P1 |
| `jgl.levelUp` | Team level up | 1–2 s | Quick rising sting | P1 |
| `jgl.goldenPlunger` | Golden Plunger collected | 2–3 s | Big shiny "item get" | P1 |
| `jgl.cafe` | Opening Capochina's shop | 1–3 s | Espresso-machine Italian sting | P2 |
| `jgl.pizza` | Opening Pizza L'abizzo's shop | 1–3 s | "Funiculì" vibe | P2 |
| `jgl.chug` | Opening Chug the Nug's stand | 1–2 s | Sporty energy-drink ad sting | P2 |
| `jgl.scoozy` | Opening Scoozy's workshop | 1–2 s | Robotic beep tune | P2 |
| `jgl.goldenTurd` | Golden or Ghost Turd picked up (D3, D7) | ~1.5 s | Shiny, slightly gross fanfare | P2 |
| `jgl.gameWin` / `jgl.gameLose` | Carnival game won / lost (D1) | ~2 s | Carnival win bell / sad trombone | P2 |
| `jgl.ticket` | Tickets paid out after a win (D1) | ~1 s | Ticket-machine chatter + "ding" | P3 |
| `jgl.giftShop` | Gift shop opens (D2) | ~2 s | Cash-register "ka-ching" into Burt's motif | P3 |
| `jgl.achievement` | Achievement unlocked (E4) | ~1.5 s | Short proud sting | P2 |
| `jgl.sugarRush` | Chug Juice sugar rush starts (A8) | ~1 s | Rising sped-up scale | P3 |
| `jgl.ultimateReady` | Stink Meter full (C2) | ~1 s | A stinky "ding": bell + rising bubbly whoosh (played over the music, no pause) | P2 |
| `jgl.burtUnlock` | Burt joins the team (D4) | ~2.5 s | Burt's motif, triumphant and slightly wrong | P3 |
| `jgl.afterDark` | After Dark turned on (D7) | ~3 s | Poopland Theme slowed and pitched down, owl hoot or creaking gate | P3 |
| `jgl.burt` | Safety orientation completed | 2–3 s | Corporate safety-video chime, slightly wrong | P2 |

## Sound effects (one-shots unless noted)

| ID | Used | Brief | Pri |
|---|---|---|---|
| `sfx.uiMove` / `sfx.uiSelect` / `sfx.uiBack` | Menu navigation / confirm / back | Clicky carnival UI | P2 |
| `sfx.jump` | Plunger boss leap | Spring / whoosh | P3 |
| `sfx.land` | Reserved | Thud | P3 |
| `sfx.dordSwing` | Dord's wrench swing | Heavy whoosh | P1 |
| `sfx.dordHit` | Dord's swing connects | Clang + squelch | P1 |
| `sfx.dordPound` | Plunger Slam, EarWax swipe | Ground-shaking slam | P1 |
| `sfx.dookyPlace` | Planting a bomb | Clunk + fuse hiss | P1 |
| `sfx.dookyBeep` | Remote detonator click | Old-remote beep-beep | P1 |
| `sfx.explosion` | Bomb blasts, boss death | Comedic boom | P1 |
| `sfx.dahnShot` | Plasma bolt | Pew | P1 |
| `sfx.dahnCharge` | Charging the big shot (hold) | Rising whine, about 0.8 s | P1 |
| `sfx.dahnBigShot` | Charged shot release | Fat plasma blast | P1 |
| `sfx.enemyHit` | Any foe hit | Squish / bonk | P1 |
| `sfx.enemyDefeat` | Foe defeated | Deflating fart-pop | P1 |
| `sfx.playerHurt` | Active teammate hurt | Grunt / ouch | P1 |
| `sfx.playerKo` | Teammate knocked out | Collapse | P1 |
| `sfx.coin` | Plop Coin picked up | Bright coin | P1 |
| `sfx.heal` | Items used, quest item picked up | Sparkle gulp | P2 |
| `sfx.tagSwap` | Tag swap | Slap + whoosh ("TAG!") | P1 |
| `sfx.doorOpen` | Entering zones, gates opening | Creaky gate | P2 |
| `sfx.splat` | Crate breaks, poop/wax ball impacts | Wet splat | P1 |
| `sfx.bossLaugh` | Boss intros, phase changes | Villain cackle | P2 |
| `sfx.plungerSlam` | Plunger boss landing | Huge suction slam | P1 |
| `sfx.buy` / `sfx.denied` | Shop purchase / can't do that | Cash register / buzzer | P2 |
| `sfx.checkpoint` | Checkpoints, targets hit | Ding | P2 |
| `sfx.dahnHop` | Dahn's double jump (A1) | Springy alien "boing" | P2 |
| `sfx.knockback` | Player knocked back by a hit (A2) | Thump + whoosh | P2 |
| `sfx.whoopee` | Whoopee-cushion launch pad (A3) | A long, proud whoopee-cushion blat (one file; vary it if you like) | P1 |
| `sfx.dordDive` | Dord's ground-pound dive starts (A4) | Falling whistle | P2 |
| `sfx.bombJump` | Dooky's bomb jump (A5) | Explosion + rising whoosh | P2 |
| `sfx.dahnDash` | Dahn's dash (A6) | Quick plasma zip | P2 |
| `sfx.squelch` / `sfx.sand` / `sfx.slip` | Stepping onto wax / dry sand / spilled juice (A7) | Sticky squelch / sandy crunch / comedy slip whistle | P3 |
| `sfx.tagIn` | Tag-in entrance (C1) | Wrestling-style tag slap + sting | P2 |
| `sfx.ultDord` / `sfx.ultDooky` / `sfx.ultDahn` | Ultimates (C2): Flush Quake, Carpet Bomb, Mothership Beam | Huge flush-and-quake / rolling chain of blasts / sci-fi beam | P1 |
| `sfx.diaperBomber` | Diaper Bomber drops a stink bomb (C3) | Falling whistle | P2 |
| `sfx.knightBlock` | Plunger Knight blocks with its lid (C3) | Heavy rubber "thunk", clearly "no damage" | P2 |
| `sfx.stinkCloud` | Stink Cloud hurts you (C3) | Gassy hiss | P2 |
| `sfx.mimicDoor` | Porta-Potty Mimic ambush (C3) | Door bang + gross roar | P2 |
| `sfx.poopTube` | Poop Tube travel (E2) | Long flushing gurgle | P2 |
| `sfx.whack` | Whack-a-Turd hit (D1) | Squeaky mallet bonk | P3 |
| `sfx.popTarget` | Pop-a-Turd balloon popped (D1) | Balloon pop | P3 |
| `sfx.burtLash` / `sfx.burtShield` | Burt's seatbelt lash / Buckle Up (D4) | Belt whip crack / seatbelt "click" + chime | P2 |

## Voice

| ID | Used | Brief | Pri |
|---|---|---|---|
| `vox.blipDord` / `vox.blipDooky` / `vox.blipDahn` | Typing blips while their lines type out | Very short (≤ 60 ms) mumble syllables per character | P2 |
| `vox.blipBurt` | Burt's lines | Soft, smooth corporate blip | P2 |
| `vox.blipNpc` | All other friendly NPCs | Neutral blip | P3 |
| `vox.blipVillain` | Mr Shitty, the Plunger, EarWax, the loudspeaker | Low gross blip | P3 |
| `vox.tagInDord` / `vox.tagInDooky` / `vox.tagInDahn` | Tag-in entrance barks (C1), 1–2 s each | Draft lines in AUDIO_BRIEF.md | P2 |
| `vox.ultDord` / `vox.ultDooky` / `vox.ultDahn` | Ultimate barks (C2), 1–3 s | Draft lines in AUDIO_BRIEF.md | P2 |
| `vox.burtLash` / `vox.burtShield` | Burt playable (D4): tag-in and ultimate barks, safety announcements | Draft lines in AUDIO_BRIEF.md | P3 |
| `vox.announcer` | Carnival game starts (D1) | Barker Bazza: "Roll up, roll up!" | P3 |

Placeholders for the barks are short blip burbles (`assets/audio/voice/*.wav`).
| *(optional)* `vox.<lineId>` | Any dialogue line | Recorded line. Add `"v": "vox.<id>"` to that line in `data/dialogue.json` and the file to the manifest. It plays instead of the blips | P3 |

## Fonts

| ID | Used | Placeholder | Pri |
|---|---|---|---|
| `font.display` | Titles, buttons, names, HUD numbers | CSS stack: Arial Black / Impact | P2 |
| `font.body` | Dialogue, descriptions, hints | CSS stack: Trebuchet MS / Verdana | P3 |

To use a real font, set `file` on the entry in the manifest (TTF/OTF/WOFF2). It is loaded with `@font-face` automatically.

## Dialogue and text

All words live in data files: [`data/dialogue.json`](data/dialogue.json) (every conversation, with speakers' names, portraits and
blips) and [`data/text.json`](data/text.json) (every UI string, tip and credit). They are draft text, ready to edit.

---

## What can't be swapped as files (engine limits)

- **3D models** for the trio, NPCs, foes, bosses and props are built from engine primitives in [`src/models.js`](src/models.js).
  CNE has no mesh/model file import, so better-looking characters mean editing those part lists, not dropping in files.
- **Surface textures** (ground, walls) are the engine's procedural patterns. Images can only go on surfaces as decals (the sign
  boards above), not as whole-surface textures.
