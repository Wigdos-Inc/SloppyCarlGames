// Game flow: zone loading, tag swaps, the frame loop, triggers, talking, shops, items, damage and KO,
// plus the expansions that tie systems together: the Stink Meter, carnival booths, rides, Poop Tubes,
// the gift shop, Golden Turds, After Dark, difficulty and New Game+.
import * as Jail from "./jailbreak.js";
import { ZONES } from "./zones/index.js";
import { Payload, PoolIds } from "./zones/kit.js";
import { T, List, Speaker } from "./text.js";
import { PlayMusic, StopMusic, Sfx, Jingle, Voice } from "./sound.js";
import { NewProgress, LoadProgress, SaveProgress } from "./save.js";
import { ActionFor, IsMovement, Press, Release, Freeze, ReleaseAll, KeyLabel } from "./input.js";
import { Team, PORTRAITS, Hp, SetHp, MaxHp, IsKo, Alive, GrantXp, HealAll } from "./team.js";
import { ITEMS, SHOPS, QUESTS, COIN_VALUE, COSMETICS, COINS_PER_TICKET } from "./catalog.js";
import { Unlocked, LOCK_TEXT, MainObjective, PlungerCount, TurdCount, GhostCount, TURD_TOTAL, GHOST_TOTAL } from "./rules.js";
import { CombatInit, CombatSetup, CombatUpdate, CombatView, Attack, Special, Snapshot, ClearProjectiles, FreezeEnemies, IsEnemy, Wake, ActiveEnemies, Ultimate, TagIn, PoundSlam, Enemies } from "./combat.js";
import { MovesInit, MovesSetup, MovesUpdate, MovesView, OnJump, OnSpecial, Dash, Knockback, BombJump, Buff, BuffLeft } from "./moves.js";
import { Burst, FlashPlayer, Shimmer, Shake, FxReset, FxUpdate } from "./fx.js";
import { AnimSetup, AnimUpdate } from "./animate.js";
import { Count, NewAchievements } from "./stats.js";
import { Playing, StartCarnival, CarnivalUpdate, CarnivalHit, CarnivalBreak, EndCarnival, GAMES } from "./minigames.js";
import { StartRide, RideUpdate } from "./rides.js";
import { CreateFloat, FloatReset, FloatNumber, FloatBar, FloatUpdate } from "./ui/float.js";
import { CreateHud, ShowHud, UpdateHud, Toast, Prompt, Hurt, Cover, BossBar } from "./ui/hud.js";
import { Talk, Choose, IsTalking, DialogueInput } from "./ui/dialogue.js";
import { SetMenuHooks, MenuInput, ShowTitle, ShowPause, ShowGameOver, ShowEnding, TITLE_ROOT, PAUSE_ROOT } from "./ui/menus.js";
import { Pick, FlatDist, YawTo, Wait } from "./util.js";

const TALK_RANGE = 4.2;
const TAG_COOLDOWN = 4;
const METER_MAX = 100;

// Difficulty and New Game+ (E1), After Dark (D7): multipliers on foe health, all damage taken, attack rate.
const DIFFICULTY = { easy: { hp: 0.8, damage: 0.6, rate: 0.9 }, normal: { hp: 1, damage: 1, rate: 1 }, shitty: { hp: 1.3, damage: 1.4, rate: 1.15 } };
const NIGHT_MUSIC = new Set(["mus.hub", "mus.piazza", "mus.quai", "mus.beach", "mus.cave", "mus.castle"]);
// Voice barks: tag-in entrances and ultimates (Burt reuses his lash and shield barks).
const VOICE = {
	tagIn: { dord: "vox.tagInDord", dooky: "vox.tagInDooky", dahn: "vox.tagInDahn", burt: "vox.burtLash" },
	ult: { dord: "vox.ultDord", dooky: "vox.ultDooky", dahn: "vox.ultDahn", burt: "vox.burtShield" },
};

const G = {
	mode: "title",
	progress: null,
	zone: null,
	layout: null,
	things: new Map(),
	runtime: null,
	checkpoint: null,
	built: false,
	invuln: 0,
	tagCooldown: 0,
	inside: new Set(),
	door: null,
	npc: null,
	down: new Set(),
	talkDepth: 0,
	pausedFrom: null,
	last: performance.now(),
	meter: 0,
	shield: 0,
	pose: 0,
	drip: 0,
	dripTimer: 0,
	talkingTo: null,
	achieveTimer: 0,
};

function NewRuntime() {
	return { gone: new Set(G.progress.collected), pos: new Map(), hp: new Map(), revealed: new Set(), flags: new Set() };
}

function Save() {
	SaveProgress(G.progress);
}

function PlayerNow() {
	const state = ENGINE.Level.Player.GetState();
	const p = state.transform.position;
	return { pos: { x: p.x, y: p.y, z: p.z }, facing: state.facing, grounded: state.physics.grounded, action: state.action, state };
}

function Tuning() {
	const d = DIFFICULTY[G.progress.difficulty];
	const ng = G.progress.ngPlus;
	const night = G.progress.night ? 1 : 0;
	return { hp: d.hp * (1 + 0.5 * ng) * (1 + 0.5 * night), damage: d.damage * (1 + 0.3 * ng) * (1 + 0.25 * night), rate: d.rate * (1 + 0.1 * night) };
}

function ZoneMusic() {
	return G.progress.night && NIGHT_MUSIC.has(G.zone.music) ? `${G.zone.music}Night` : G.zone.music;
}

// ── Context handed to zone and boss scripts ──────────────────────────────

export const Ctx = {
	get progress() {
		return G.progress;
	},
	get runtime() {
		return G.runtime;
	},
	get tuning() {
		return Tuning();
	},
	Talk: (key) => Scene(() => Talk(key)),
	Choose: (speaker, text, options) => Scene(() => Choose(speaker, text, options, 0)),
	Toast,
	Sfx,
	Jingle,
	Save,
	Gone: (id) => G.runtime.gone.has(id),
	Flag: (name) => G.runtime.flags.has(name),
	SetFlag: (name) => G.runtime.flags.add(name),
	Player: () => PlayerNow(),
	HurtPlayer: (amount, from) => HurtPlayer(amount, from),
	RestoreMusic: () => PlayMusic(ZoneMusic()),
	Boss: (name, fraction) => BossBar(name, fraction),
	Reveal(id) {
		const thing = G.things.get(id);
		G.runtime.revealed.add(id);
		Jail.Show(id);
		Jail.Place(id, { x: thing.pos[0], y: thing.pos[1], z: thing.pos[2] });
		if (IsEnemy(id)) Wake(id);
	},
	RevealAt(id, position) {
		G.runtime.revealed.add(id);
		Jail.Show(id);
		Jail.Place(id, position);
		if (IsEnemy(id)) Wake(id);
	},
	Remove(id) {
		Jail.Hide(id);
		G.runtime.gone.add(id);
	},
	Alive: (ids) => ActiveEnemies(ids),
	LookAt(target, from) {
		ENGINE.Level.Camera.Switch("manual", {});
		ENGINE.Level.Camera.SetPosition(from);
		ENGINE.Level.Camera.SetTarget(target);
	},
	ReleaseCamera() {
		ENGINE.Level.Camera.Switch("release", {});
	},
	// A boss went down: victory pose and the boss counter.
	Victory() {
		Pose("Victory", 1.6);
		Count(G.progress, "bosses");
	},
	SetNight: (on) => SetNight(on),
	Finish: () => Finish(),
};

// Runs a scripted talk: freezes the player and foes until it ends (nests safely).
async function Scene(run) {
	G.talkDepth += 1;
	if (G.talkDepth === 1) {
		G.mode = "talk";
		Freeze(true);
		FreezeEnemies();
		Prompt(null);
	}
	const result = await run();
	G.talkDepth -= 1;
	if (G.talkDepth === 0) {
		Freeze(false);
		if (G.mode === "talk") G.mode = "play";
	}
	return result;
}

// ── Loading ──────────────────────────────────────────────────────────────

async function Build(spawn) {
	ReleaseAll();
	G.down.clear();
	if (G.built) ENGINE.Level.Clear();
	const payload = Payload(G.layout, G.runtime, spawn, { character: G.progress.active, look: G.progress.cosmetics, night: G.progress.night });
	await ENGINE.Level.Build(payload, { renderOptions: { rootId: "engine-level-root" } });
	G.built = true;
	G.pose = 0;
	Jail.Bind();
	for (const thing of G.layout.things) {
		if (thing.hidden && !G.runtime.revealed.has(thing.id) && !G.runtime.gone.has(thing.id)) Jail.Hide(thing.id);
	}
	for (const ids of Object.values(PoolIds(G.layout))) for (const id of ids) Jail.Hide(id);
	const tuning = Tuning();
	CombatSetup(G.layout, G.runtime, { hp: G.zone.difficulty * tuning.hp, damage: G.zone.difficulty, rate: (1 + (G.zone.difficulty - 1) * 0.5) * tuning.rate });
	AnimSetup(G.layout);
	MovesSetup(G.layout);
	FxReset();
	FloatReset();
	G.zone.Setup?.(Ctx);
	G.inside.clear();
	G.door = null;
	G.npc = null;
}

export async function EnterZone(zoneId, spawnKey) {
	Log(`entering ${zoneId} at ${spawnKey}`);
	if (Playing()) EndCarnival();
	G.mode = "loading";
	G.zone = ZONES[zoneId];
	ENGINE.UI.Clear(TITLE_ROOT);
	ENGINE.UI.Clear(PAUSE_ROOT);
	ShowHud(true);
	BossBar(null);
	Prompt(null);
	Cover("load", T("loading.title", { zone: T(G.zone.name) }), Pick(List("loading.tips")));
	G.progress.zone = zoneId;
	G.progress.spawn = spawnKey;
	if (!G.progress.visited.includes(zoneId)) G.progress.visited.push(zoneId);
	// A save made on the game-over screen has nobody standing: wake the team like a retry would.
	if (Alive(G.progress).length === 0) for (const id of Team(G.progress)) SetHp(G.progress, id, MaxHp(G.progress, id) * 0.6);
	if (IsKo(G.progress, G.progress.active)) G.progress.active = Alive(G.progress)[0];
	G.runtime = NewRuntime();
	G.layout = G.zone.Layout(G.progress);
	G.things = new Map(G.layout.things.map((thing) => [thing.id, thing]));
	const spawn = G.layout.spawns[spawnKey];
	G.checkpoint = spawn.pos;
	await Build(spawn);
	Save();
	PlayMusic(ZoneMusic());
	Cover(null);
	G.mode = "play";
	G.invuln = 1;
	if (spawnKey === "tube") {
		G.drip = 3;
		Sfx("sfx.poopTube");
	}
	G.zone.OnEnter?.(Ctx);
}

// Swaps the active teammate by rebuilding the zone from game state (the engine can't swap a player).
// The arriving teammate makes an entrance (C1).
async function Swap(to) {
	Log(`tag ${G.progress.active} → ${to}`);
	G.mode = "loading";
	const player = PlayerNow();
	const yaw = (Math.atan2(player.facing.x, player.facing.z) * 180) / Math.PI;
	Snapshot(G.runtime);
	ClearProjectiles();
	Sfx("sfx.tagSwap");
	Cover("tag", T("tag.title"), T(`char.${to}`), PORTRAITS[to]);
	G.progress.active = to;
	await Build({ pos: [player.pos.x, player.pos.y + 0.05, player.pos.z], yaw });
	Cover(null);
	G.tagCooldown = TAG_COOLDOWN;
	G.invuln = 1;
	G.mode = "play";
	Count(G.progress, "tags");
	Shimmer(1);
	Sfx("sfx.tagIn");
	Voice(VOICE.tagIn[to]);
	Pose("TagIn", 0.5);
	TagIn(PlayerNow(), to);
}

function Tag(to) {
	if (G.mode !== "play" || to === G.progress.active || !Team(G.progress).includes(to)) return;
	if (Playing()) Toast(T("toast.carnivalBusy"));
	else if (G.tagCooldown > 0) Toast(T("toast.tagCooldown"));
	else if (IsKo(G.progress, to)) Toast(T("toast.ko", { name: T(`char.${to}`) }));
	else Swap(to);
}

function TagNext() {
	const team = Team(G.progress);
	const at = team.indexOf(G.progress.active);
	const next = team.slice(at + 1).concat(team.slice(0, at)).find((id) => !IsKo(G.progress, id));
	if (next) Tag(next);
	else Toast(T("toast.noOneLeft"));
}

// Plays an attack or celebration pose on the player for `seconds` (JB-6).
function Pose(name, seconds) {
	Jail.PlayPose(name);
	G.pose = seconds;
}

// ── Damage, death, KO ────────────────────────────────────────────────────

function Log(message) {
	ENGINE.Log("GAME", message, "log", "Game");
}

function Achievements() {
	for (const entry of NewAchievements(G.progress)) {
		Toast(T("toast.achievement", { name: T(`ach.${entry.id}`) }), true);
		Jingle("jgl.achievement");
	}
}

// `from` is where the hit came from (knockback pushes away from it); null for poison and falls.
function HurtPlayer(amount, from) {
	if (G.invuln > 0 || G.mode !== "play") return;
	const who = G.progress.active;
	const damage = Math.max(1, Math.round(amount * Tuning().damage * (G.shield > 0 ? 0.3 : 1)));
	SetHp(G.progress, who, Hp(G.progress, who) - damage);
	Log(`${who} took ${damage} damage, hp ${Hp(G.progress, who)}`);
	Count(G.progress, "damageTaken", damage);
	G.invuln = 1.0;
	FillMeter(damage * 0.4);
	Hurt();
	FlashPlayer();
	Shake(0.25);
	Sfx("sfx.playerHurt");
	const player = PlayerNow();
	if (from) Knockback(player, from);
	if (IsKo(G.progress, who)) KnockOut(who);
}

function KnockOut(who) {
	Log(`${who} knocked out`);
	Sfx("sfx.playerKo");
	Toast(T("toast.ko", { name: T(`char.${who}`) }), true);
	if (Playing()) EndCarnival();
	const next = Alive(G.progress)[0];
	if (next) Swap(next);
	else GameOver();
}

function GameOver() {
	G.mode = "over";
	ReleaseAll();
	ENGINE.Level.Pause();
	Jingle("jgl.gameOver");
	ShowGameOver();
}

// Engine respawns the player at the level spawn; the game moves them to its own checkpoint.
async function OnDeath() {
	if (G.mode !== "play") return;
	const who = G.progress.active;
	const loss = Math.round(MaxHp(G.progress, who) * 0.15);
	Log(`${who} died (fell); respawning at checkpoint ${G.checkpoint.join(",")}`);
	Count(G.progress, "falls");
	await Wait(260);
	ENGINE.Level.Player.SetPosition({ x: G.checkpoint[0], y: G.checkpoint[1], z: G.checkpoint[2] });
	SetHp(G.progress, who, Hp(G.progress, who) - loss);
	Toast(T("toast.fell", { name: T(`char.${who}`), n: loss }));
	G.invuln = 1;
	if (IsKo(G.progress, who)) KnockOut(who);
}

// ── Rewards and pickups ──────────────────────────────────────────────────

function GiveXp(amount) {
	const gained = GrantXp(G.progress, amount);
	if (gained > 0) {
		Toast(T("toast.levelUp", { level: G.progress.level }), true);
		Jingle("jgl.levelUp");
	}
}

function GiveCoins(amount) {
	G.progress.coins += amount;
	Count(G.progress, "coins", amount);
}

function OnDefeat(id, enemy) {
	if (CarnivalHit(id)) return;
	GiveCoins(enemy.stats.coins);
	GiveXp(enemy.stats.xp);
	Count(G.progress, "goons");
	G.zone.OnDefeat?.(Ctx, id);
	CheckArena();
}

// Damage dealt fills the Stink Meter and shows a number.
function OnDamage(id, amount, pos) {
	FillMeter(amount * 0.3);
	Count(G.progress, "damageDealt", Math.round(amount));
	FloatNumber(pos, amount, amount >= 30);
	if (IsEnemy(id)) FloatBar(id);
}

// The HP bar view combat-side foes get (E5).
function FoeBar(id) {
	const enemy = Enemies().get(id);
	if (!enemy || enemy.dormant) return null;
	const p = Jail.Pos(id);
	return { pos: { x: p.x, y: p.y + (enemy.stats.height ?? 0.6) * 2 + 0.9, z: p.z }, fraction: enemy.hp / enemy.max };
}

function TurdReward(count) {
	if (count >= 10 && G.progress.turdRewards < 1) {
		G.progress.turdRewards = 1;
		GiveCoins(100);
		G.progress.tickets += 3;
		Toast(T("toast.turdReward10"), true);
	}
	if (count >= 20 && G.progress.turdRewards < 2) {
		G.progress.turdRewards = 2;
		UnlockBurt();
	}
	if (count >= TURD_TOTAL && G.progress.turdRewards < 3) {
		G.progress.turdRewards = 3;
		G.progress.cosmetics.owned.push("golden");
		Toast(T("toast.turdRewardAll"), true);
	}
}

function UnlockBurt() {
	if (G.progress.burtUnlocked) return;
	G.progress.burtUnlocked = true;
	Jingle("jgl.burtUnlock");
	Toast(T("toast.burtUnlocked"), true);
	Ctx.Talk("burt.unlock");
}

function OnPickup(id) {
	const thing = G.things.get(id);
	G.runtime.gone.add(id);
	G.progress.collected.push(id);
	Save();
	if (thing.kind === "coin") {
		GiveCoins(COIN_VALUE);
		Sfx("sfx.coin");
		return;
	}
	if (thing.kind === "goldenTurd") {
		const count = TurdCount(G.progress);
		Jingle("jgl.goldenTurd");
		Burst("dddGold", { x: thing.pos[0], y: thing.pos[1] + 0.6, z: thing.pos[2] }, 30);
		Toast(T("toast.goldenTurd", { n: count, total: TURD_TOTAL }), true);
		TurdReward(count);
		Achievements();
		Save();
		return;
	}
	if (thing.kind === "ghostTurd") {
		const count = GhostCount(G.progress);
		Jingle("jgl.goldenTurd");
		Toast(T("toast.ghostTurd", { n: count, total: GHOST_TOTAL }), true);
		if (count === GHOST_TOTAL) {
			G.progress.cosmetics.owned.push("ghost");
			GiveCoins(150);
			Toast(T("toast.ghostAll"), true);
		}
		Achievements();
		Save();
		return;
	}
	const quest = Object.values(QUESTS).find((entry) => entry.item === thing.kind);
	if (quest) {
		const have = G.progress.collected.filter((item) => item.startsWith(`${quest.item}-`)).length;
		Sfx("sfx.heal");
		Toast(T("toast.questItem", { item: T(quest.itemName), n: have, total: quest.total }));
		return;
	}
	if (thing.kind === "goldenPlunger") {
		G.progress.plungers[G.zone.id] = true;
		GiveXp(60);
		Jingle("jgl.goldenPlunger");
		Burst("dddConfetti", PlayerNow().pos, 40);
		Toast(T("toast.goldenPlunger", { n: PlungerCount(G.progress) }), true);
		Save();
		Ctx.Talk(PlungerCount(G.progress) === 3 ? "plunger.allThree" : "plunger.got");
	} else if (thing.kind === "drainKey") {
		G.progress.drainKey = true;
		Jingle("jgl.victory");
		Toast(T("toast.drainKey"), true);
		Save();
	} else if (thing.kind === "waxSeal") {
		G.progress.waxSeal = true;
		Jingle("jgl.victory");
		Toast(T("toast.waxSeal"), true);
		Save();
	}
}

// Golden Plunger arenas: foes wake when the player walks in; the plunger appears when they are gone.
function CheckArena() {
	const arena = G.layout.arena;
	if (!arena || !G.runtime.flags.has("arena") || G.runtime.flags.has("arenaClear")) return;
	if (ActiveEnemies(arena.enemies) > 0) return;
	G.runtime.flags.add("arenaClear");
	Toast(T("toast.arenaClear"), true);
	Ctx.Reveal(arena.reward);
	Sfx("sfx.doorOpen");
}

function ArenaObjective() {
	const arena = G.layout.arena;
	if (!arena) return null;
	if (G.runtime.gone.has(arena.reward)) return T("objective.zoneTaken");
	if (G.runtime.flags.has("arena") && !G.runtime.flags.has("arenaClear")) return T("objective.zoneArena");
	return T("objective.zonePlunger");
}

function StartArena() {
	const arena = G.layout.arena;
	if (G.runtime.flags.has("arena") || G.runtime.gone.has(arena.reward)) return;
	G.runtime.flags.add("arena");
	for (const id of arena.enemies) if (!G.runtime.gone.has(id)) Ctx.Reveal(id);
	Ctx.Talk("arena.ambush");
}

// ── Triggers, doors, NPCs and interactables ──────────────────────────────

function PollTriggers(state) {
	const now = new Set();
	for (const item of state.activeTriggers) if (item.trigger.type !== "camera") now.add(item.target.id);
	for (const id of now) if (!G.inside.has(id)) OnTrigger(id);
	G.inside = now;
	G.door = [...now].find((id) => G.layout.doors[id]) ?? null;
}

function OnTrigger(id) {
	const checkpoint = G.layout.checkpoints[id];
	if (checkpoint && G.checkpoint !== checkpoint) {
		G.checkpoint = checkpoint;
		Sfx("sfx.checkpoint");
		Toast(T("toast.checkpoint"));
	}
	if (G.layout.arena && id === G.layout.arena.trigger) StartArena();
	G.zone.OnTrigger?.(Ctx, id);
}

// The nearest thing to talk to or use (NPCs, Poop Tubes, booths, ride signs).
function NearestNpc(player) {
	let best = null;
	let bestDistance = TALK_RANGE;
	for (const thing of G.layout.things) {
		if ((!thing.talk && !thing.use) || G.runtime.gone.has(thing.id)) continue;
		const distance = FlatDist(player.pos, { x: thing.pos[0], z: thing.pos[2] });
		if (distance < bestDistance && Math.abs(player.pos.y - thing.pos[1]) < 3) {
			best = thing;
			bestDistance = distance;
		}
	}
	return best;
}

function PromptText() {
	const key = KeyLabel("interact");
	if (G.door) {
		const door = G.layout.doors[G.door];
		if (!Unlocked(door.lock, G.progress)) return T("prompt.locked", { req: T(LOCK_TEXT[door.lock]) });
		return T(door.to === "hub" ? "prompt.exit" : "prompt.enter", { key, zone: T(door.zone) });
	}
	if (G.npc?.use) return T(`prompt.${G.npc.use}`, { key });
	if (G.npc) return T("prompt.talk", { key, name: Speaker(G.npc.talk).name });
	return null;
}

function Interact() {
	if (G.door) {
		const door = G.layout.doors[G.door];
		if (!Unlocked(door.lock, G.progress)) {
			Sfx("sfx.denied");
			return;
		}
		Sfx("sfx.doorOpen");
		EnterZone(door.to, door.spawn);
		return;
	}
	if (!G.npc) return;
	if (G.npc.use) Use(G.npc);
	else TalkTo(G.npc);
}

async function TalkTo(thing) {
	const player = PlayerNow();
	Jail.Turn(thing.id, YawTo({ x: thing.pos[0], z: thing.pos[2] }, player.pos));
	G.talkingTo = thing.id;
	await Scene(async () => {
		if (thing.talk === "tilly") {
			await GiftShop();
			return;
		}
		if (await G.zone.OnTalk?.(Ctx, thing.talk)) return;
		await QuestTalk(thing.talk);
		if (SHOPS[thing.talk]) await Shop(thing.talk);
	});
	G.talkingTo = null;
}

function Use(thing) {
	if (thing.use === "tube") TubeMenu();
	else if (thing.use === "rideWheel" || thing.use === "rideCoaster") Ride(thing.use);
	else Booth(thing.use);
}

async function QuestTalk(giver) {
	const entry = Object.entries(QUESTS).find(([, quest]) => quest.giver === giver);
	if (!entry) return;
	const [key, quest] = entry;
	const state = G.progress.quests[key];
	const have = G.progress.collected.filter((id) => id.startsWith(`${quest.item}-`)).length;
	if (state === 0) {
		await Talk(`${quest.lines}.intro`);
		G.progress.quests[key] = 1;
	} else if (state === 1 && have >= quest.total) {
		await Talk(`${quest.lines}.done`);
		G.progress.quests[key] = 2;
		GiveCoins(quest.reward.coins);
		G.progress.coffee += quest.reward.coffee ?? 0;
		G.progress.chug += quest.reward.chug ?? 0;
		GiveXp(quest.reward.xp);
		Jingle("jgl.victory");
		Toast(T("toast.questDone", { quest: T(quest.name) }), true);
	} else if (state === 1) await Talk(`${quest.lines}.progress`);
	else if (!SHOPS[giver]) await Talk(`${quest.lines}.after`);
	Save();
}

function ShopOption(key) {
	const item = ITEMS[key];
	const coins = G.progress.coins;
	if (item.kind === "hint") return { label: T(item.name) };
	if (item.kind === "consumable") {
		const full = G.progress[item.stock] >= item.max;
		return { label: T("shop.buy", { name: T(item.name), price: item.price }), desc: T(item.desc), disabled: full || coins < item.price, price: item.price };
	}
	const tier = G.progress.upgrades[item.stock];
	if (tier >= item.prices.length) return { label: T("shop.owned", { name: T(item.name) }), desc: T(item.desc), disabled: true, soldOut: true };
	const price = item.prices[tier];
	return { label: T("shop.buy", { name: `${T(item.name)} ${tier + 1}`, price }), desc: T(item.desc), disabled: coins < price, price };
}

function HintKey() {
	const progress = G.progress;
	if (progress.tutorial < 7) return "scoozy.hint.tutorial";
	if (PlungerCount(progress) < 3) return "scoozy.hint.plungers";
	if (!progress.drainKey) return "scoozy.hint.dome";
	if (!progress.waxSeal) return "scoozy.hint.cave";
	if (!progress.bosses.shitty) return "scoozy.hint.castle";
	if (TurdCount(progress) < TURD_TOTAL) return "scoozy.hint.turds";
	return "scoozy.hint.done";
}

async function Shop(id) {
	const shop = SHOPS[id];
	Jingle(shop.jingle);
	await Talk(shop.greet);
	let pick = 0;
	for (;;) {
		const options = shop.items.map(ShopOption);
		options.push({ label: T("shop.leave") });
		pick = await Choose(id, T("shop.coins", { coins: G.progress.coins }), options, Math.min(pick, options.length - 1));
		if (pick === -1 || pick === options.length - 1) break;
		const key = shop.items[pick];
		const item = ITEMS[key];
		const option = options[pick];
		if (item.kind === "hint") {
			await Talk(HintKey());
			continue;
		}
		if (option.disabled) {
			Sfx("sfx.denied");
			Toast(T(option.soldOut || (item.kind === "consumable" && G.progress[item.stock] >= item.max) ? "shop.full" : "shop.broke"));
			continue;
		}
		G.progress.coins -= option.price;
		if (item.kind === "consumable") G.progress[item.stock] += 1;
		else {
			G.progress.upgrades[item.stock] += 1;
			if (item.stock === "pizza") HealAll(G.progress, 15, false);
		}
		Sfx("sfx.buy");
		Toast(T("shop.bought", { name: T(item.name) }));
	}
	await Talk(shop.bye);
	Save();
}

// ── Gift shop (D2): hats and recolours, bought with tickets or coins, worn straight away ──

function Wearing(key) {
	const item = COSMETICS[key];
	const look = G.progress.cosmetics;
	return item.hat ? look.hat[item.who] === item.hat : look.color[item.who] === item.color;
}

function CosmeticOption(key) {
	const item = COSMETICS[key];
	const owned = G.progress.cosmetics.owned.includes(key);
	const who = T(`char.${item.who}`);
	if (owned) return { label: T(Wearing(key) ? "gift.takeOff" : "gift.wear", { name: T(item.name), who }), desc: T(`${item.name}.desc`) };
	const coins = item.tickets * COINS_PER_TICKET;
	return { label: T("gift.buy", { name: T(item.name), who, tickets: item.tickets, coins }), desc: T(`${item.name}.desc`) };
}

// The team-wide recolours (30 Golden Turds, the Ghost Turd hunt) are worn from here too.
function UnlockedLooks() {
	return ["golden", "ghost"].filter((look) => G.progress.cosmetics.owned.includes(look));
}

async function GiftShop() {
	Jingle("jgl.giftShop");
	PlayMusic("mus.giftShop");
	await Talk("tilly.hello");
	const team = Team(G.progress);
	let changed = false;
	let pick = 0;
	for (;;) {
		const keys = Object.keys(COSMETICS).filter((key) => team.includes(COSMETICS[key].who));
		const looks = UnlockedLooks();
		const options = [...keys.map(CosmeticOption), ...looks.map((look) => ({ label: T(`gift.team.${look}`) })), { label: T("shop.leave") }];
		pick = await Choose("tilly", T("gift.wallet", { tickets: G.progress.tickets, coins: G.progress.coins }), options, Math.min(pick, options.length - 1));
		if (pick === -1 || pick === options.length - 1) break;
		if (pick >= keys.length) {
			const teamLook = looks[pick - keys.length];
			const look = G.progress.cosmetics;
			const on = team.every((id) => look.color[id] === teamLook);
			for (const id of team) look.color[id] = on ? null : teamLook;
			changed = true;
			Sfx("sfx.buy");
			continue;
		}
		const key = keys[pick];
		const item = COSMETICS[key];
		const look = G.progress.cosmetics;
		if (!look.owned.includes(key)) {
			const coins = item.tickets * COINS_PER_TICKET;
			if (G.progress.tickets >= item.tickets) G.progress.tickets -= item.tickets;
			else if (G.progress.coins >= coins) G.progress.coins -= coins;
			else {
				Sfx("sfx.denied");
				Toast(T("gift.broke"));
				continue;
			}
			look.owned.push(key);
			Sfx("sfx.buy");
			Toast(T("shop.bought", { name: T(item.name) }));
			Achievements();
		}
		const slot = item.hat ? "hat" : "color";
		look[slot][item.who] = Wearing(key) ? null : item[slot];
		changed = true;
	}
	await Talk("tilly.bye");
	PlayMusic(ZoneMusic());
	Save();
	if (changed) Redress();
}

// Rebuilds the zone in place so the active character shows their new look.
async function Redress() {
	G.mode = "loading";
	const player = PlayerNow();
	const yaw = (Math.atan2(player.facing.x, player.facing.z) * 180) / Math.PI;
	Snapshot(G.runtime);
	ClearProjectiles();
	Cover("tag", T("gift.changing"), "", PORTRAITS[G.progress.active]);
	await Build({ pos: [player.pos.x, player.pos.y + 0.05, player.pos.z], yaw });
	Cover(null);
	G.mode = "play";
	Shimmer(1);
	Burst("dddConfetti", PlayerNow().pos, 30);
}

// ── Items ────────────────────────────────────────────────────────────────

function UseCoffee() {
	const who = G.progress.active;
	if (G.progress.coffee <= 0) Toast(T("toast.noCoffee"));
	else if (Hp(G.progress, who) >= MaxHp(G.progress, who)) Toast(T("toast.fullHp"));
	else {
		G.progress.coffee -= 1;
		SetHp(G.progress, who, Hp(G.progress, who) + 60);
		Sfx("sfx.heal");
		Toast(T("toast.healed", { n: 60 }));
	}
}

// Chug Juice heals and revives everyone, and gives 8 seconds of sugar rush (A8).
function UseChug() {
	if (G.progress.chug <= 0) {
		Toast(T("toast.noChug"));
		return;
	}
	G.progress.chug -= 1;
	HealAll(G.progress, 40, true);
	Buff("sugar", { speed: 1.4, accel: 1.3 }, 8);
	Sfx("sfx.heal");
	Jingle("jgl.sugarRush");
	Toast(T("toast.revived"));
	Toast(T("toast.sugarRush"), true);
}

// ── Stink Meter (C2) ─────────────────────────────────────────────────────

// Fighting fills the team's meter; a sting plays the moment it's full.
function FillMeter(amount) {
	const was = G.meter;
	G.meter = Math.min(METER_MAX, G.meter + amount);
	if (was < METER_MAX && G.meter >= METER_MAX) Sfx("jgl.ultimateReady");
}

function UseUltimate() {
	if (G.meter < METER_MAX) {
		Toast(T("toast.meterNotFull"));
		return;
	}
	const who = G.progress.active;
	G.meter = 0;
	Count(G.progress, "ultimates");
	Voice(VOICE.ult[who]);
	Pose("Special", 0.6);
	Ultimate(PlayerNow());
	Achievements();
}

// ── Carnival booths (D1) ─────────────────────────────────────────────────

async function Booth(kind) {
	const game = kind.replace("booth", "").toLowerCase();
	const def = GAMES[game];
	const area = G.layout.carnival[game];
	const play = await Scene(async () => {
		await Talk(`carnival.${game}.intro`);
		if (G.progress.active !== def.who) {
			await Talk(`carnival.${game}.wrong`);
			return false;
		}
		return (await Choose("barker", T(`carnival.${game}.rules`, { goal: def.goal, seconds: def.seconds, best: G.progress.best[game] }), [{ label: T("carnival.play") }, { label: T("carnival.no") }], 0)) === 0;
	});
	if (!play) return;
	ENGINE.Level.Player.SetPosition({ x: area.stand[0], y: area.stand[1], z: area.stand[2] });
	PlayMusic("mus.minigame");
	Voice("vox.announcer");
	Toast(T("carnival.go"), true);
	StartCarnival(game, area);
}

function CarnivalDone() {
	const result = EndCarnival();
	const game = result.kind;
	G.progress.best[game] = Math.max(G.progress.best[game], result.score);
	// The zone's music comes back after the jingles: switching tracks right before a jingle pauses the new
	// track mid-start (OBS-30).
	if (result.win) {
		const tickets = result.def.tickets + (result.great ? result.def.bonus : 0);
		G.progress.tickets += tickets;
		GiveCoins(result.def.coins);
		Count(G.progress, "carnivalWins");
		Jingle("jgl.gameWin")
			.then(() => Jingle("jgl.ticket"))
			.then(() => PlayMusic(ZoneMusic()));
		Toast(T("carnival.win", { score: result.score, tickets }), true);
	} else {
		Jingle("jgl.gameLose").then(() => PlayMusic(ZoneMusic()));
		Toast(T("carnival.lose", { score: result.score, goal: result.def.goal }), true);
	}
	Achievements();
	Save();
}

function CarnivalObjective() {
	const game = Playing();
	return T(`carnival.${game.kind}.hud`, { score: game.score, goal: game.def.goal, seconds: Math.max(0, Math.ceil(game.left)) });
}

// ── Rides (D6) and Poop Tubes (E2) ───────────────────────────────────────

// The HUD steps aside for the ride's view.
function Ride(kind) {
	G.mode = "ride";
	Freeze(true);
	FreezeEnemies();
	Prompt(null);
	ShowHud(false);
	if (kind === "rideWheel") PlayMusic("mus.rideWheel");
	StartRide(kind);
}

function RideDone() {
	Freeze(false);
	ShowHud(true);
	G.mode = "play";
	PlayMusic(ZoneMusic());
}

async function TubeMenu() {
	const inHub = G.zone.id === "hub";
	const places = inHub ? G.progress.visited.filter((id) => id !== "hub") : ["hub"];
	if (places.length === 0) {
		Ctx.Talk("tube.empty");
		return;
	}
	const pick = await Scene(() => Choose("tube", T("tube.where"), [...places.map((id) => ({ label: T(ZONES[id].name) })), { label: T("tube.stay") }], 0));
	if (pick < 0 || pick >= places.length) return;
	Cover("tube", T("tube.whoosh"), "");
	Sfx("sfx.poopTube");
	await Wait(450);
	EnterZone(places[pick], "tube");
}

// ── After Dark (D7) ──────────────────────────────────────────────────────

function SetNight(on) {
	G.progress.night = on;
	Save();
	Jingle("jgl.afterDark");
	EnterZone(G.zone.id, "start");
}

// ── Input ────────────────────────────────────────────────────────────────

function DialogueKind(action, code) {
	if (action === "interact" || action === "jump" || action === "attack" || code === "Enter") return "confirm";
	if (action === "forward" || code === "ArrowUp") return "up";
	if (action === "back" || code === "ArrowDown") return "down";
	if (code === "Backspace") return "back";
	return null;
}

function DoAttack(player) {
	if (Attack(player)) Pose("Attack", 0.34);
}

function DoSpecial(player) {
	if (OnSpecial(player)) {
		Pose("Special", 0.45);
		return;
	}
	const move = Special(player, true);
	if (move && move !== "charge") Pose("Special", 0.4);
	if (move === "shield") {
		G.shield = 5;
		Shimmer(5);
	}
}

function OnKeyDown(code) {
	const action = ActionFor(code);
	if (action && G.down.has(action)) return;
	if (action) G.down.add(action);
	if (action && IsMovement(action)) Press(action);
	if (IsTalking()) {
		const kind = DialogueKind(action, code);
		if (kind) DialogueInput(kind);
		return;
	}
	if (G.mode !== "play" || !action) return;
	const player = PlayerNow();
	if (action === "jump") OnJump(player);
	else if (action === "attack") DoAttack(player);
	else if (action === "special") DoSpecial(player);
	else if (action === "ultimate") UseUltimate();
	else if (action === "dash") Dash(player);
	else if (action === "interact") Interact();
	else if (action === "tagNext") TagNext();
	else if (action === "tagDord") Tag("dord");
	else if (action === "tagDooky") Tag("dooky");
	else if (action === "tagDahn") Tag("dahn");
	else if (action === "tagBurt") Tag("burt");
	else if (action === "coffee") UseCoffee();
	else if (action === "chug") UseChug();
}

function OnKeyUp(code) {
	const action = ActionFor(code);
	if (!action) return;
	G.down.delete(action);
	if (IsMovement(action)) Release(action);
	if (action === "special" && G.mode === "play" && Special(PlayerNow(), false) === "bigShot") Pose("Special", 0.35);
}

function OnUserInput(detail) {
	if (detail.screenId !== null) {
		MenuInput(detail);
		return;
	}
	if (G.mode !== "play" && G.mode !== "talk") return;
	if (detail.type === "keydown") OnKeyDown(detail.code);
	else if (detail.type === "keyup") OnKeyUp(detail.code);
	else if (detail.type === "pointerdown") {
		if (IsTalking()) {
			if (detail.button === 0) DialogueInput("confirm");
		} else if (G.mode === "play" && detail.button === 0) DoAttack(PlayerNow());
		else if (G.mode === "play" && detail.button === 2) DoSpecial(PlayerNow());
	}
}

// ── Frame loop ───────────────────────────────────────────────────────────

function Visible(id) {
	const thing = G.things.get(id);
	return !G.runtime.gone.has(id) && (!thing.hidden || G.runtime.revealed.has(id)) && (!IsEnemy(id) || !Enemies().get(id).dormant);
}

// Animation clip for an entity: NPCs talk, wave at the player when near, foes walk when moving.
function ClipFor(id, kind, moving) {
	if (G.talkingTo === id) return "talk";
	if (kind === "burt" && G.npc?.id === id) return "near";
	if (kind === "mimic") return Enemies().get(id)?.awake ? "walk" : "idle";
	return moving ? "walk" : "idle";
}

function Drip(dt, player) {
	G.drip -= dt;
	G.dripTimer -= dt;
	if (G.dripTimer > 0) return;
	G.dripTimer = 0.05;
	// Around the body's outline, so the camera behind the player still sees them.
	const p = player.pos;
	const angle = Math.random() * Math.PI * 2;
	Burst("dddDrip", { x: p.x + Math.cos(angle) * 0.5, y: p.y + 0.3 + Math.random() * 1.4, z: p.z + Math.sin(angle) * 0.5 }, 4);
}

function Frame(now) {
	requestAnimationFrame(Frame);
	const dt = Math.min(0.05, (now - G.last) / 1000);
	G.last = now;
	if (G.mode !== "play" && G.mode !== "talk" && G.mode !== "ride") return;
	const player = PlayerNow();
	if (G.mode === "ride" && RideUpdate(dt)) RideDone();
	if (G.mode === "play") {
		G.invuln = Math.max(0, G.invuln - dt);
		G.tagCooldown = Math.max(0, G.tagCooldown - dt);
		G.shield = Math.max(0, G.shield - dt);
		G.progress.stats.seconds += dt;
		PollTriggers(player.state);
		if (player.action !== "Dead") {
			MovesUpdate(dt, player);
			CombatUpdate(dt, player);
		}
		if (Playing() && CarnivalUpdate(dt)) CarnivalDone();
		G.zone.Update?.(Ctx, dt, player);
		G.npc = NearestNpc(player);
		Prompt(PromptText());
		if (G.drip > 0) Drip(dt, player);
		G.achieveTimer -= dt;
		if (G.achieveTimer <= 0) {
			G.achieveTimer = 1;
			Achievements();
		}
	}
	if (G.pose > 0) {
		G.pose -= dt;
		if (G.pose <= 0) Jail.EndPose();
	}
	AnimUpdate(dt, player, Visible, ClipFor);
	FxUpdate(dt);
	FloatUpdate(dt, FoeBar);
	const view = CombatView();
	const moves = MovesView();
	const who = G.progress.active;
	UpdateHud({
		progress: G.progress,
		zoneName: T(G.zone.name),
		objective: Playing() ? CarnivalObjective() : (G.zone.Objective?.(Ctx) ?? ArenaObjective() ?? MainObjective(G.progress)),
		cooldowns: { attack: view.attack, special: who === "dord" && !player.grounded ? moves.pound : view.special, tag: G.tagCooldown / TAG_COOLDOWN, dash: moves.dash, ultimate: 1 - G.meter / METER_MAX },
		labels: {
			attack: who === "dooky" ? T("hud.bombs", { n: view.bombs, max: view.maxBombs }) : T("hud.attack"),
			special: view.charging ? T("hud.charging") : who === "dord" && !player.grounded ? T("hud.pound") : T("hud.special"),
			tag: T("hud.tagReady"),
			dash: T("hud.dash"),
			ultimate: G.meter >= METER_MAX ? T("hud.ultReady") : T("hud.ult"),
		},
		meterFull: G.meter >= METER_MAX,
		buffs: [BuffLeft("sugar") > 0 ? T("hud.sugar", { n: Math.ceil(BuffLeft("sugar")) }) : null, G.shield > 0 ? T("hud.shield", { n: Math.ceil(G.shield) }) : null].filter(Boolean),
	});
}

// ── Menus, pause and endings ─────────────────────────────────────────────

function Resume() {
	ENGINE.Level.Resume();
}

async function QuitToTitle() {
	if (Playing()) EndCarnival();
	Save();
	G.mode = "title";
	ENGINE.Level.Clear();
	G.built = false;
	ENGINE.UI.Clear(PAUSE_ROOT);
	ShowHud(false);
	FloatReset();
	ShowTitle();
}

function Retry() {
	for (const id of Team(G.progress)) SetHp(G.progress, id, 0);
	G.progress.coins = Math.floor(G.progress.coins * 0.9);
	EnterZone(G.progress.zone, "start");
}

async function Finish() {
	G.progress.finished = true;
	Save();
	await Ctx.Talk("ending.burt");
	G.mode = "ending";
	ENGINE.Level.Clear();
	G.built = false;
	ShowHud(false);
	FloatReset();
	StopMusic();
	G.progress.burtUnlocked = true;
	Save();
	ShowEnding();
}

// New Game+ (E1): the story starts over; level, upgrades, looks, tickets and Golden Turds carry over.
function NewGamePlus() {
	const old = LoadProgress();
	const fresh = NewProgress();
	const kept = old.collected.filter((id) => id.startsWith("gturd-") || id.startsWith("ghost-"));
	G.progress = {
		...fresh,
		level: old.level,
		xp: old.xp,
		upgrades: old.upgrades,
		cosmetics: old.cosmetics,
		tickets: old.tickets,
		best: old.best,
		stats: old.stats,
		achievements: old.achievements,
		turdRewards: old.turdRewards,
		burtUnlocked: old.burtUnlocked,
		difficulty: old.difficulty,
		collected: kept,
		ngPlus: old.ngPlus + 1,
		tutorial: 7,
		introSeen: true,
	};
	Save();
	EnterZone("hub", "start");
}

// Dev builds (?dev) expose the game state on window for inspection.
export function DebugState() {
	return G;
}

export function StartGame() {
	CreateHud();
	CreateFloat();
	CombatInit({
		HurtPlayer,
		OnDefeat,
		OnDamage,
		OnBreak: (id) => {
			if (!CarnivalBreak(id)) G.zone.OnBreak?.(Ctx, id);
		},
		OnTargetHit: (id) => {
			if (!CarnivalHit(id)) G.zone.OnTargetHit?.(Ctx, id);
		},
		OnBlast: (center) => BombJump(PlayerNow(), center),
		Shield: (seconds) => {
			G.shield = seconds;
			Shimmer(seconds);
		},
		Count: (stat) => Count(G.progress, stat),
		Progress: () => G.progress,
		Active: () => G.progress.active,
	});
	MovesInit({
		Sfx,
		Burst,
		Invuln: (seconds) => (G.invuln = Math.max(G.invuln, seconds)),
		Shimmer,
		PoundLand: (pos, fall) => PoundSlam(pos, fall),
		Pad: (pad) => {
			Sfx("sfx.whoopee");
			Burst("dddFart", { x: pad.pos[0], y: pad.pos[1] + 0.5, z: pad.pos[2] }, 20);
			Jail.Size(pad.id, { x: 1.3, y: 0.4, z: 1.3 });
			setTimeout(() => G.mode === "play" && Jail.Size(pad.id, { x: 1, y: 1, z: 1 }), 220);
			Count(G.progress, "pads");
		},
		Gone: (id) => G.runtime.gone.has(id),
		Who: () => G.progress.active,
	});
	SetMenuHooks({
		NewGame: (difficulty) => {
			G.progress = { ...NewProgress(), difficulty };
			Save();
			EnterZone("hub", "start");
		},
		NewGamePlus,
		Continue: () => {
			G.progress = LoadProgress();
			EnterZone(G.progress.zone, G.progress.spawn);
		},
		Resume,
		QuitToTitle,
		Retry,
		Progress: () => G.progress,
		ZoneName: () => T(G.zone.name),
	});
	window.addEventListener("USER_INPUT", (event) => OnUserInput(event.detail));
	window.addEventListener("pointerup", (event) => {
		if (event.button === 2 && G.mode === "play" && Special(PlayerNow(), false) === "bigShot") Pose("Special", 0.35);
	});
	window.addEventListener("contextmenu", (event) => event.preventDefault());
	window.addEventListener("LEVEL_PAUSED", () => {
		if (G.mode !== "play" && G.mode !== "talk" && G.mode !== "ride") return;
		G.pausedFrom = G.mode;
		G.mode = "paused";
		ReleaseAll();
		G.down.clear();
		ShowPause();
	});
	window.addEventListener("LEVEL_RESUMED", () => {
		if (G.mode !== "paused") return;
		ENGINE.UI.Clear(PAUSE_ROOT);
		G.mode = G.pausedFrom;
	});
	window.addEventListener("PLAYER_LIFETIME", (event) => {
		if (event.detail.label === "death") OnDeath();
	});
	window.addEventListener("ENTITY_LIFETIME", (event) => {
		if (event.detail.label === "collect") OnPickup(event.detail.id);
	});
	requestAnimationFrame(Frame);
}
