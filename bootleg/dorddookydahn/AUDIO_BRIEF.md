# Audio Brief — Dord, Dooky & Dahn

Creative direction for every music track, jingle and sound effect, plus the new sounds the approved expansions need.
IDs match [ASSET_LIST.md](ASSET_LIST.md). Name files after the ID's last part (`mus.hub` → `hub.ogg`) and I'll wire them up.
Any format and length works; specs below are what fits best.

---

## The sound of Poopland

**One sentence:** a gaudy, slightly broken 1950s theme park run by a soulless corporation and invaded by sewage. Cheerful on the
surface, rotten underneath, and never too proud for a fart.

**Palette:** band organ / calliope, oom-pah brass (tuba, sousaphone, trombone), honky-tonk piano, accordion, glockenspiel, toy
percussion (wood blocks, slide whistle, kazoo, bike horn, squeaky toys). Dirty it up with a slightly detuned "worn tape" wobble and
the occasional wrong note held a beat too long. The villains bring their own instruments (below), so each zone sounds like
the park *and* like who's taken it over.

**Avoid:** literal fart noises inside music (save them for sfx and jingles, where they land as punchlines), and anything that
sounds like a specific existing game's soundtrack.

### Recurring themes (leitmotifs)

Write these first; every track borrows from them.

| Theme | Character | Sketch |
|---|---|---|
| **Poopland Theme** | The park itself | A bouncy 8-bar calliope melody in major, the kind of jingle a mascot would sing. Should work as a 2-second sting (first 4 notes) *and* a full tune. Appears in Title, Hub, Credits, the Golden Plunger jingle. |
| **Trio Theme** | Dord, Dooky & Dahn together | A heroic but scrappy brass phrase. Built from three short ideas stacked, one per hero. Appears in Title, Victory, Credits, and the bosses' final phases (the heroes pushing back). |
| ↳ Dord's cell | Big, slow, stompy | Low tuba / bari sax, 2–3 heavy notes. Think a wrestler entering a pub. |
| ↳ Dooky's cell | Wobbly, old, mischievous | Ragtime piano or accordion run with a theremin/saw wobble on the last note. A fuse burning. |
| ↳ Dahn's cell | Quick, alien, bright | A fast synth or chiptune arpeggio, slightly out-of-tune "alien" intervals. |
| **Mr Shitty's Theme** | Main villain, pompous showman | A grand minor-key villain march: pipe organ + tuba + mocking trombone glissandos. He thinks he's a star; it should sound like a cheap star's entrance music. |
| **The Plunger's Theme** | Relentless brute | Industrial and mechanical: pistons, clanks, a rubbery suction "thwop" as a rhythm element, distorted bass. Very few notes, very loud. |
| **Burt's Motif** | Corporate safety | Smooth elevator jazz / Rhodes / soft vibraphone, like a safety-training video. Always resolves to a chord that's *almost* right. |

---

## Music (loops)

**Technical notes for every loop**

- Loops play back-to-back with no crossfade, and zone changes hard-cut, so **start strong**: no long fade-ins. Avoid long tails
  that would get chopped.
- Make the loop point seamless: end on the bar before the downbeat, matching reverb tail into the start.
- 1:30–3:00 per loop is the sweet spot. Shorter loops get repetitive in the hub, where players linger.
- Jingles pause the music and then resume it from where it stopped, so tracks don't need to leave room for them.
- Stereo OGG or MP3 at -14 to -16 LUFS integrated keeps them consistent; I'll balance with the volume settings.

| ID | Where | Tempo / feel | Brief |
|---|---|---|---|
| `mus.title` | Title + all title-side menus | 110–120 BPM, 4/4, major | The overture. Opens with the Poopland Theme on band organ, then the Trio Theme on brass. A middle section teases Mr Shitty's Theme (a sour minor turn) before snapping back to the cheerful theme. Should make someone grin before they press Start. |
| `mus.hub` | Poopland Plaza (players spend a lot of time here) | ~150 BPM waltz, 3/4 | A carousel band-organ waltz on the Poopland Theme. Breezy, lots of glockenspiel. Every 16 bars something is slightly off — a note bends flat, a tuba hiccups — to hint that the park's gone wrong. Must not tire on repeat: vary the instrumentation per pass. |
| `mus.piazza` | Piazza Cappuccino | 160–170 BPM, 6/8 tarantella | Mandolin and accordion tarantella, café bustle. The Poopland Theme in a minor Italian guise. Short tambourine breaks. Feels like a fight in a coffee shop. |
| `mus.quai` | Quai Hon Hon | 130–140 BPM, 3/4 musette | Paris musette accordion waltz, romantic and a bit too sincere, with a brown river flowing under it. Add pizzicato strings and a lazy clarinet. Mon Poisson would hum this. |
| `mus.beach` | Shneesshnoar Beach | 120–125 BPM, 4/4 | Surf rock meets ukulele beach party: twangy reverb guitar lead, ukulele strum, bongos, seagull-like slide whistle. Bright and goofy. |
| `mus.cave` | EarWax Caverns (exploring) | 80–90 BPM, free/4/4 | Sticky, damp ambience: dripping, low drones, a detuned music-box fragment of the Poopland Theme half-buried in reverb. Slow, creepy, a little gross: wet sounds as texture. Keep melodic content sparse so the boss music hits harder. |
| `mus.castle` | Castle Plopsworth (the climb) | ~100 BPM, 4/4 | A pompous gothic march: pipe organ, timpani, choir "aahs", building as you climb. Uses Mr Shitty's Theme in full. Should feel like climbing toward a self-important villain's throne. |
| `mus.bossPlunger` | Drain Dome (zone + fight) | 160–170 BPM, 4/4 | The Plunger's Theme as a full track: industrial stomp, distorted bass, pistons and suction thwops on the beat. Relentless and simple. A brief brass stab of the Trio Theme every so often, the heroes refusing to quit. |
| `mus.bossEarwax` | Scarry EarWax fight | ~130 BPM, 3/4 | A grotesque, warped waltz: out-of-tune calliope, celesta, a tuba that sounds like it's drowning in wax. Waltz time is a nod to the hub's waltz, gone horribly wrong. Squelchy percussion. |
| `mus.bossShitty` | Mr Shitty, final fight | 145–150 BPM, 4/4 | Over-the-top villain anthem. Pipe organ + full oom-pah brass + choir chanting nonsense syllables, on Mr Shitty's Theme. Second half: the Trio Theme fights back against it (alternate phrases), building to a key change. The biggest track in the game. |
| `mus.credits` | Ending + credits | ~100 BPM, 4/4 | Triumphant and a little sentimental: the Trio Theme in full, then the Poopland Theme slowed to a warm ballad. End on one deadpan tuba "pfft". Can be a non-looping 2–3 min piece. |

### Expansion music (approved expansions)

| ID (new) | For | Tempo / feel | Brief |
|---|---|---|---|
| `mus.minigame` | D1 carnival booths (shared) | ~140 BPM, 4/4 | Frantic carnival-game music: fast calliope, ticking wood block, a rising key every 8 bars to build pressure. One loop shared by all three booths works; a variant per booth (Dord: tuba-heavy, Dooky: ragtime, Dahn: chiptune) is a bonus. |
| `mus.giftShop` | D2 gift shop (optional; otherwise the hub plays) | ~90 BPM | Muzak. A lounge-jazz version of the Poopland Theme, the music of a shop that wants your money. Burt's motif can sneak in. |
| `mus.rideWheel` | D6 Ferris-wheel ride cutscene | ~70 BPM, 3/4 | A tender music-box / celesta version of the Poopland Theme. A brief moment of peace over the park. 30–40 s is enough. |
| `mus.hubNight`, `mus.piazzaNight`, … | D7 After Dark (optional per zone) | same as day | Night remixes of the zone loops: slower, darker, a lone instrument, more reverb. If you only make one, make `mus.hubNight`; other zones can keep their day loops. |

---

## Jingles (one-shots)

Short, punchy, self-contained. Music pauses while they play and resumes after, so a clean ending matters more than a tail.

| ID | When | Length | Brief |
|---|---|---|---|
| `jgl.victory` | Boss beaten, key item, quest complete | 3–4 s | Trio Theme fanfare in full brass, ending on a cymbal crash and a single triumphant bike horn. |
| `jgl.gameOver` | Whole team KO'd | 3–4 s | Sad trombone descending, then a toilet flush as the punchline. |
| `jgl.levelUp` | Team level up | 1.5–2 s | Quick rising brass arpeggio of the Trio Theme's first notes, plus a sparkly glockenspiel. |
| `jgl.goldenPlunger` | Golden Plunger collected | 2.5–3 s | The "item get" moment: the Poopland Theme's opening phrase on organ + choir "aah", ending on a gleaming chord. Should feel almost holy. |
| `jgl.cafe` | Capochina's shop opens | 1.5–2.5 s | Espresso machine hiss → a little Italian mandolin flourish. |
| `jgl.pizza` | Pizza L'abizzo's shop opens | 1.5–2.5 s | Accordion "funiculì" style flourish, ends with a cheesy "mamma mia!"-style tuba blat. |
| `jgl.chug` | Chug the Nug's stand opens | 1.5 s | Sports-drink ad sting: electric guitar power chord + a gulp + "ahh". |
| `jgl.scoozy` | Scoozy's workshop opens | 1.5 s | Cheerful robot beeps forming a tiny tune, ends with a "boop". |
| `jgl.burt` | Safety orientation completed | 2–3 s | Burt's Motif as a safety-video outro chime (vibraphone), resolving to a slightly wrong chord. Unsettling. |
| `jgl.studioSplash` | Boot | supplied | — |

### Expansion jingles

| ID (new) | When | Length | Brief |
|---|---|---|---|
| `jgl.goldenTurd` | D3 Golden Turd found | 1.5 s | A small cousin of `jgl.goldenPlunger`: four bright organ notes, a fart-shaped trill at the end. |
| `jgl.gameWin` / `jgl.gameLose` | D1 booth result | 2 s each | Carnival bell + fanfare / a deflating kazoo. |
| `jgl.ticket` | D1 tickets awarded | 1 s | Ticket-machine chatter + "ding". |
| `jgl.giftShop` | D2 gift shop opens | 2 s | A cash-register "ka-ching" into Burt's Motif. |
| `jgl.achievement` | E4 achievement unlocked | 1.5 s | Toilet-chain pull → a tiny triumphant trumpet. |
| `jgl.sugarRush` | A8 Chug sugar rush starts | 1 s | Fast-forward record scratch + a hyper drum fill. |
| `jgl.ultimateReady` | C2 Stink Meter full | 1 s | A stinky "ding": a bell with a rising bubbly whoosh. |
| `jgl.burtUnlock` | D4 Burt becomes playable | 3 s | Burt's Motif as an ominous fanfare: "you have been selected." |
| `jgl.afterDark` | D7 night mode begins | 3 s | The Poopland Theme slowed and pitched down on a detuned organ, ending in an owl hoot or a creaking gate. |

---

## Sound effects

**Technical notes:** mono is fine, short and trimmed tight (no silence at the start, it delays the hit). Normalise peaks to about
-1 dBFS and let me balance. Variants welcome: name them `hit1`, `hit2`… and I'll randomise between them.

### The trio

| ID | Brief |
|---|---|
| `sfx.dordSwing` | Heavy, slow whoosh of a big metal wrench — weight before speed. |
| `sfx.dordHit` | Wrench connecting: a metallic *clang* layered with a wet squelch (the targets are poop). |
| `sfx.dordPound` | The Plunger Slam: a deep ground thump, debris, a rubbery suction *thwop* at the end. |
| `sfx.dookyPlace` | A clunky bomb set down + a short fizzing fuse. |
| `sfx.dookyBeep` | An old TV-remote button click, two beeps. Dooky's remote is ancient. |
| `sfx.explosion` | Cartoon boom with a comedic edge — low punch, debris, a tiny ringing tail. 2–3 variants please, it's frequent. |
| `sfx.dahnShot` | A "pew" — alien, liquid, high. Frequent, so it must be pleasant at 4 shots a second. 2–3 variants. |
| `sfx.dahnCharge` | A rising alien whine that loops or lasts ~1 s, wobbling as it fills. |
| `sfx.dahnBigShot` | Fat plasma discharge with a sub-bass thump. |
| `sfx.tagSwap` | A hand slap + whoosh: the tag-team "TAG!". |
| `sfx.playerHurt` | A comedic grunt (or a generic punchy hit if you'd rather keep voices for barks). |
| `sfx.playerKo` | A slide-whistle down + a collapse thud. |

### Foes, bosses & the world

| ID | Brief |
|---|---|
| `sfx.enemyHit` | A squishy bonk (poop being smacked). Variants welcome. |
| `sfx.enemyDefeat` | A deflating raspberry-pop: the foe goes "pbbbt" and is gone. |
| `sfx.splat` | Wet impact splat: crates breaking, poop balls and wax balls landing. |
| `sfx.plungerSlam` | The Plunger landing: huge rubber suction impact + metal clank + a long "thwoooop". |
| `sfx.bossLaugh` | A villain cackle. Mr Shitty is the main user: a pompous, gloopy "hohohoho". |
| `sfx.jump` | A spring "boing" (used when the Plunger leaps). |
| `sfx.coin` | A bright little coin ding with a squeak — Plop Coins. |
| `sfx.heal` | A gulp + sparkle. |
| `sfx.checkpoint` | A cheerful turnstile ding. |
| `sfx.doorOpen` | A creaky old park gate swinging open. |
| `sfx.buy` / `sfx.denied` | Cash register "ka-ching" / a game-show buzzer. |
| `sfx.uiMove` / `sfx.uiSelect` / `sfx.uiBack` | Clicky, toy-like UI ticks; Select has a little carnival bell, Back a softer "plonk". |
| `sfx.land` | Reserved (unused now). |

### Voice blips (dialogue typing)

Very short (≤60 ms) mumble syllables, played every few letters while text types out. 2–3 variants per voice make it sound like speech.

| ID | Voice |
|---|---|
| `vox.blipDord` | Low gruff grunt-syllable ("hrm"). |
| `vox.blipDooky` | Creaky old-man syllable ("heh"). |
| `vox.blipDahn` | High squeaky alien chirp ("bwee"). |
| `vox.blipBurt` | Smooth, soft, slightly too-calm ("mm"). |
| `vox.blipNpc` | Neutral friendly syllable. |
| `vox.blipVillain` | Low, gloopy, sinister ("blrgh"). |

Full voiced lines are optional: any dialogue line can play a recorded clip instead of blips.

### Expansion sounds (approved expansions)

| ID (new) | For | Brief |
|---|---|---|
| `sfx.dahnHop` | A1 double jump | A springy alien "boing-pew" puff. |
| `sfx.knockback` | A2 being knocked back | A cartoon "bonk" with a short whoosh. |
| `sfx.whoopee` | A3 whoopee-cushion launch pad | A long, proud, rubbery whoopee-cushion blat that rises in pitch as you fly. The one place a fart is the whole joke, so commit to it. ~1 s. |
| `sfx.dordDive` | A4 ground pound start | A falling whistle (descending) for the dive, then `sfx.dordPound` on impact. |
| `sfx.bombJump` | A5 bomb jump | Explosion + Dooky yelling "WHEEE" (or a rising whistle). |
| `sfx.dahnDash` | A6 dash | A quick sci-fi zip. |
| `sfx.squelch` | A7 sticky wax | A sticky, sucking footstep (play while slowed). |
| `sfx.sand` | A7 slow sand | A soft drag/scrape. |
| `sfx.slip` | A7 slippery spills | A cartoon banana-peel skid. |
| `sfx.tagIn` | C1 tag-in attack | A wrestling-ring bell + impact. |
| `sfx.ultDord` | C2 Flush Quake | A colossal toilet flush + earthquake rumble. |
| `sfx.ultDooky` | C2 Carpet Bomb | A rapid chain of explosions ending in one big boom. |
| `sfx.ultDahn` | C2 Mothership Beam | A spaceship hum descending into a sustained laser beam (2 s). |
| `sfx.diaperBomber` | C3 Diaper Bomber | Flapping + a falling-bomb whistle. |
| `sfx.knightBlock` | C3 Plunger Knight blocks | A heavy rubber shield "thunk" — clearly "no damage". |
| `sfx.stinkCloud` | C3 Stink Cloud | A low bubbling hiss, loopable while near it. |
| `sfx.mimicDoor` | C3 Porta-Potty Mimic | A porta-potty door slamming open + a monster belch. |
| `sfx.poopTube` | E2 Poop Tube travel | A pneumatic-tube *THWOOMP*, a long suck, then a plop and dripping on arrival. |
| `sfx.whack` | D1 Whack-a-Turd | Rubber mallet bonk. |
| `sfx.popTarget` | D1 Pop-a-Turd | A balloon pop with a squelch. |
| `sfx.burtLash` | D4 Burt's seatbelt lash | A whip-crack of seatbelt webbing + a buckle click. |
| `sfx.burtShield` | D4 Buckle Up | A seatbelt "click-zzzip" tightening. |

### Voice barks (C1, C2, D4)

Short shouted lines, 1–2 s. Here are draft scripts. When I build these, the text will move into `data/dialogue.json`, so change any line you like when you record it.

| ID (new) | Line |
|---|---|
| `vox.tagInDord` | "Outta the way, I got this!" |
| `vox.tagInDooky` | "Stand back, sonny!" |
| `vox.tagInDahn` | "Pew pew time!" |
| `vox.ultDord` | "FLUSH... QUAKE!" |
| `vox.ultDooky` | "Fire in the hole! All the holes!" |
| `vox.ultDahn` | "Mom! Bring the ship!" |
| `vox.burtLash` | "Please remain seated." |
| `vox.burtShield` | "Buckle up. It's the law." |
| `vox.announcer` | D1 booth announcer Barker Bazza, an Aussie Shepherd in a boater: broad, sunny Australian accent through a tinny megaphone, a bark tucked into the end. "Roll up, roll up!" / "Time's up!" / "Ripper!" (3 short clips) |
