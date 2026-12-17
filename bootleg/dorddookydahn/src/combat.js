// Real-time combat, all game-side (the engine has none a game can drive): the team's weapons, ultimates
// and tag-in moves, projectiles, bombs, enemy AI and damage. Entities move through src/jailbreak.js.
import * as Jail from "./jailbreak.js";
import { ENEMIES } from "./catalog.js";
import { DamageMult } from "./team.js";
import { Sfx } from "./sound.js";
import { Burst, FlashFoe, Shake } from "./fx.js";
import { Dist, FlatDist, YawTo, Clamp } from "./util.js";
import { PoolIds } from "./zones/kit.js";

const GRAVITY = -16;
const PICKUP_KINDS = new Set(["coin", "bean", "lace", "shell", "goldenPlunger", "drainKey", "waxSeal", "goldenTurd", "ghostTurd"]);

// Weapon tuning per character. Cooldowns in seconds, ranges in CNU.
const WEAPONS = {
	dord: { attackCooldown: 0.5, reach: 2.8, arc: Math.cos((75 * Math.PI) / 180), swing: 14, slamCooldown: 3.5, slamRadius: 4.5, slam: 22 },
	dooky: { attackCooldown: 0.35, maxBombs: 3, detonateCooldown: 0.6, blast: 30, blastRadius: 3.4 },
	dahn: { attackCooldown: 0.22, boltSpeed: 28, boltLife: 1.3, bolt: 7, chargeTime: 0.6, bigBolt: 32, bigCooldown: 1.0 },
	burt: { attackCooldown: 0.55, reach: 4.8, arc: Math.cos((20 * Math.PI) / 180), lash: 13, shieldCooldown: 14, shieldTime: 5 },
};

let hooks = null;
let S = null;

// hooks: { HurtPlayer(amount, from), OnDefeat(id, enemy), OnBreak(id), OnTargetHit(id), OnDamage(id, amount, pos),
// OnBlast(center), Count(stat), Shield(seconds), Progress(), Active() }
export function CombatInit(gameHooks) {
	hooks = gameHooks;
}

function Enemy(thing, stats, tuning, runtime) {
	const max = Math.round(stats.hp * tuning.hp);
	return {
		id: thing.id,
		kind: thing.kind,
		stats,
		max,
		hp: runtime.hp.get(thing.id) ?? max,
		home: thing.pos,
		yaw: ((thing.yaw ?? 0) * Math.PI) / 180,
		dormant: thing.hidden && !runtime.revealed.has(thing.id),
		awake: stats.ai !== "mimic",
		attackTimer: 0,
		shootTimer: stats.rate ?? 0,
		hitTimer: 0,
		stun: 0,
		flyPhase: Math.random() * 6,
	};
}

// Rebuilds combat bookkeeping for a freshly built zone. Hidden things start dormant.
// tuning: { hp, damage, rate } multipliers (zone, difficulty, New Game+ and night combined).
export function CombatSetup(layout, runtime, tuning) {
	S = {
		things: new Map(layout.things.map((thing) => [thing.id, thing])),
		enemies: new Map(),
		crates: new Set(),
		targets: new Set(),
		pickups: [],
		bolts: [],
		bombs: [],
		shots: [],
		timers: [],
		beam: null,
		free: PoolIds(layout),
		boss: null,
		cooldown: { attack: 0, special: 0 },
		charge: null,
		spin: 0,
		tuning,
		runtime,
	};
	for (const thing of layout.things) {
		if (runtime.gone.has(thing.id)) continue;
		const stats = ENEMIES[thing.kind];
		if (stats) S.enemies.set(thing.id, Enemy(thing, stats, tuning, runtime));
		if (thing.kind === "crate") S.crates.add(thing.id);
		if (thing.kind === "target" && !thing.unarmed) S.targets.add(thing.id);
		if (PICKUP_KINDS.has(thing.kind)) S.pickups.push(thing.id);
	}
}

// Registers a boss controller; its entity becomes damageable through TakeHit.
export function SetBoss(boss, max, runtime) {
	S.boss = boss;
	boss.max = max;
	boss.hp = runtime.hp.get(boss.id) ?? max;
}

export function Boss() {
	return S?.boss ?? null;
}

// Copies live enemy positions and health into the zone runtime (before a rebuild).
export function Snapshot(runtime) {
	for (const enemy of S.enemies.values()) {
		runtime.hp.set(enemy.id, enemy.hp);
		if (!enemy.dormant) runtime.pos.set(enemy.id, Vec(Jail.Pos(enemy.id)));
	}
	if (S.boss) runtime.hp.set(S.boss.id, S.boss.hp);
}

function Vec(p) {
	return [p.x, p.y, p.z];
}

// Runs `run` after `seconds` of combat time (frozen during talks and pauses).
function After(seconds, run) {
	S.timers.push({ left: seconds, run });
}

// ── Pools ────────────────────────────────────────────────────────────────

export function Take(kind) {
	const id = S.free[kind].pop();
	if (id) Jail.Show(id);
	return id ?? null;
}

export function Give(kind, id) {
	Jail.Hide(id);
	S.free[kind].push(id);
}

// ── Revivals (carnival games reuse their foes, crates and targets) ──────

export function ReviveEnemy(id, position) {
	const thing = S.things.get(id);
	S.runtime.gone.delete(id);
	S.runtime.hp.delete(id);
	S.enemies.set(id, Enemy({ ...thing, hidden: false }, ENEMIES[thing.kind], S.tuning, S.runtime));
	Jail.Show(id);
	Jail.Place(id, position);
	Jail.Size(id, { x: 1, y: 1, z: 1 });
}

export function ReviveCrate(id, position) {
	S.runtime.gone.delete(id);
	S.crates.add(id);
	Jail.Show(id);
	Jail.Place(id, position);
}

// Puts a revived foe away again (no reward). It stays in the zone's stock, so a rebuild keeps it parked.
export function Dismiss(id) {
	S.enemies.delete(id);
	S.runtime.gone.delete(id);
	Jail.Hide(id);
}

export function StowCrate(id) {
	S.crates.delete(id);
	S.runtime.gone.delete(id);
	Jail.Hide(id);
}

export function ArmTarget(id) {
	S.targets.add(id);
}

export function DisarmTarget(id) {
	S.targets.delete(id);
}

// ── Damage ───────────────────────────────────────────────────────────────

function Center(enemy) {
	const p = Jail.Pos(enemy.id);
	return { x: p.x, y: p.y + (enemy.stats.height ?? 0.6), z: p.z };
}

// opts.blast: area damage (bombs, slams, ultimates) gets around a Plunger Knight's shield.
export function DamageEnemy(id, amount, from, opts = {}) {
	if (S.boss && id === S.boss.id) {
		const before = S.boss.hp;
		S.boss.TakeHit(amount, from);
		if (S.boss && S.boss.hp < before) hooks.OnDamage(id, before - S.boss.hp, S.boss.Center());
		return;
	}
	const enemy = S.enemies.get(id);
	const center = Center(enemy);
	if (enemy.stats.ai === "knight" && !opts.blast && Blocked(enemy, from)) {
		Burst("spark", center, 10);
		Sfx("sfx.knightBlock");
		return;
	}
	enemy.hp -= amount;
	enemy.hitTimer = 0.22;
	FlashFoe(id);
	Sfx("sfx.enemyHit");
	Burst("dddFire", center, 12);
	hooks.OnDamage(id, amount, center);
	if (enemy.stats.ai === "chase" || enemy.stats.ai === "mimic") {
		const away = Away(from, center, 5);
		Jail.Push(id, { x: away.x, y: 2.5, z: away.z });
	}
	if (!enemy.awake) Ambush(enemy);
	if (enemy.hp <= 0) Defeat(enemy);
}

// A Plunger Knight's toilet-lid shield covers its front 130°.
function Blocked(enemy, from) {
	const p = Jail.Pos(enemy.id);
	const toward = YawTo(p, from);
	const diff = Math.atan2(Math.sin(toward - enemy.yaw), Math.cos(toward - enemy.yaw));
	return Math.abs(diff) < (65 * Math.PI) / 180;
}

function Away(from, to, speed) {
	const dx = to.x - from.x;
	const dz = to.z - from.z;
	const length = Math.hypot(dx, dz) || 1;
	return { x: (dx / length) * speed, z: (dz / length) * speed };
}

function Defeat(enemy) {
	const center = Center(enemy);
	Burst("dddSplat", center, 24);
	Sfx("sfx.enemyDefeat");
	Jail.Hide(enemy.id);
	S.enemies.delete(enemy.id);
	S.runtime.gone.add(enemy.id);
	hooks.OnDefeat(enemy.id, enemy);
}

// Boss controllers call this when the boss's health runs out.
export function DefeatBoss() {
	const boss = S.boss;
	Burst("dddSplat", Jail.Pos(boss.id), 50);
	Burst("dddFire", Jail.Pos(boss.id), 50);
	Burst("dddConfetti", { ...Jail.Pos(boss.id), y: Jail.Pos(boss.id).y + 4 }, 60);
	Sfx("sfx.explosion");
	Shake(1);
	Jail.Hide(boss.id);
	S.runtime.gone.add(boss.id);
	S.boss = null;
}

function BreakCrate(id) {
	const p = Jail.Pos(id);
	Burst("dust", { x: p.x, y: p.y + 0.8, z: p.z }, 30);
	Burst("pebbles", { x: p.x, y: p.y + 1.2, z: p.z }, 20);
	Sfx("sfx.splat");
	Jail.Hide(id);
	S.crates.delete(id);
	S.runtime.gone.add(id);
	hooks.Count("crates");
	hooks.OnBreak(id);
}

function HitTarget(id) {
	const p = Jail.Pos(id);
	Burst("dddPlasma", { x: p.x, y: p.y + 1.7, z: p.z }, 30);
	Sfx(S.things.get(id).hitSfx ?? "sfx.checkpoint");
	hooks.OnTargetHit(id);
}

// Area damage around a point. Breaks Clog Crates when asked.
function Blast(center, radius, amount, breaksCrates) {
	for (const enemy of [...S.enemies.values()]) {
		if (enemy.dormant) continue;
		if (Dist(Center(enemy), center) <= radius + enemy.stats.radius) DamageEnemy(enemy.id, amount, center, { blast: true });
	}
	if (S.boss && Dist(S.boss.Center(), center) <= radius + S.boss.radius) DamageEnemy(S.boss.id, amount, center, { blast: true });
	if (!breaksCrates) return;
	for (const id of [...S.crates]) {
		const p = Jail.Pos(id);
		if (Dist({ x: p.x, y: p.y + 0.8, z: p.z }, center) <= radius + 0.9) BreakCrate(id);
	}
}

function Explode(center, radius, amount) {
	Burst("dddFire", center, 40);
	Burst("smoke", center, 30);
	Sfx("sfx.explosion");
	Shake(0.45);
	Blast(center, radius, amount, true);
	hooks.OnBlast(center);
}

export function Stun(enemy, seconds) {
	enemy.stun = Math.max(enemy.stun, seconds);
	if (enemy.stats.ai === "chase" || enemy.stats.ai === "knight" || enemy.stats.ai === "mimic") Jail.Push(enemy.id, { x: 0, y: 0, z: 0 });
}

// ── Player weapons ───────────────────────────────────────────────────────

function Facing(player) {
	const f = player.facing;
	const length = Math.hypot(f.x, f.z) || 1;
	return { x: f.x / length, z: f.z / length };
}

function Mult() {
	return DamageMult(hooks.Progress(), hooks.Active());
}

export function Attack(player) {
	if (S.cooldown.attack > 0) return false;
	const who = hooks.Active();
	const weapon = WEAPONS[who];
	if (who === "dord") Melee(player, weapon.reach, weapon.arc, weapon.swing * Mult(), "sfx.dordSwing", "sfx.dordHit");
	else if (who === "burt") Melee(player, weapon.reach, weapon.arc, weapon.lash * Mult(), "sfx.burtLash", "sfx.dordHit");
	else if (who === "dooky") PlantBomb(player, weapon);
	else Shoot(player, weapon.bolt * Mult(), false);
	S.cooldown.attack = weapon.attackCooldown / (who === "dahn" ? 1 + 0.1 * hooks.Progress().upgrades.dahn : 1);
	return true;
}

// pressed is true on key/button down and false on release; only Dahn's charged shot uses the release.
// Returns the move used ("slam", "detonate", "bigShot", "shield", "charge") or null.
export function Special(player, pressed) {
	const who = hooks.Active();
	const weapon = WEAPONS[who];
	if (who === "dahn") {
		if (pressed && S.cooldown.special <= 0) {
			S.charge = performance.now();
			Sfx("sfx.dahnCharge");
			return "charge";
		}
		if (!pressed && S.charge !== null) {
			const held = (performance.now() - S.charge) / 1000;
			S.charge = null;
			if (held >= weapon.chargeTime) {
				Shoot(player, weapon.bigBolt * Mult(), true);
				S.cooldown.special = weapon.bigCooldown;
				return "bigShot";
			}
		}
		return null;
	}
	if (!pressed || S.cooldown.special > 0) return null;
	if (who === "dord") {
		Slam(player, weapon);
		return "slam";
	}
	if (who === "burt") {
		hooks.Shield(weapon.shieldTime);
		Sfx("sfx.burtShield");
		S.cooldown.special = weapon.shieldCooldown;
		return "shield";
	}
	return Detonate(weapon) ? "detonate" : null;
}

// A melee arc in front of the player (Dord's wrench, Burt's seatbelt lash).
function Melee(player, reach, arc, damage, swingSfx, hitSfx) {
	const f = Facing(player);
	const p = player.pos;
	Sfx(swingSfx);
	Burst("dust", { x: p.x + f.x * 1.3, y: p.y + 0.8, z: p.z + f.z * 1.3 }, 10);
	let landed = false;
	// `tall` is how far above or below the swing a target's centre may sit (bosses are several CNU tall).
	const inArc = (center, radius, tall = 2.2) => {
		const dx = center.x - p.x;
		const dz = center.z - p.z;
		const distance = Math.hypot(dx, dz);
		if (distance > reach + radius || Math.abs(center.y - p.y - 0.6) > tall) return false;
		return distance < 0.8 || (dx * f.x + dz * f.z) / distance >= arc;
	};
	for (const enemy of [...S.enemies.values()]) {
		if (!enemy.dormant && S.enemies.has(enemy.id) && inArc(Center(enemy), enemy.stats.radius)) {
			DamageEnemy(enemy.id, damage, p);
			landed = true;
		}
	}
	if (S.boss && inArc(S.boss.Center(), S.boss.radius, Math.max(2.2, S.boss.height * 0.55))) {
		DamageEnemy(S.boss.id, damage, p);
		landed = true;
	}
	if (landed) Sfx(hitSfx);
}

function Ring(center, radius, count, kind) {
	for (let i = 0; i < count; i++) {
		const a = (i / count) * Math.PI * 2;
		Burst(kind, { x: center.x + Math.cos(a) * radius, y: center.y + 0.3, z: center.z + Math.sin(a) * radius }, 8);
	}
}

function Slam(player, weapon) {
	const p = player.pos;
	Sfx("sfx.dordPound");
	Ring(p, 2.5, 8, "dddSplat");
	Burst("pebbles", { x: p.x, y: p.y + 2, z: p.z }, 16);
	Shake(0.35);
	Blast({ x: p.x, y: p.y + 0.6, z: p.z }, weapon.slamRadius, weapon.slam * Mult(), true);
	S.cooldown.special = weapon.slamCooldown;
}

// Dord's ground pound landing: bigger and harder the further he fell. Breaks crates from above.
export function PoundSlam(pos, fall) {
	const radius = Math.min(6.5, 2.6 + fall * 0.35);
	const damage = Math.min(52, 16 + fall * 4) * Mult();
	Sfx("sfx.dordPound");
	Ring(pos, radius * 0.6, 10, "dddSplat");
	Burst("pebbles", { x: pos.x, y: pos.y + 2, z: pos.z }, 20);
	Shake(Math.min(1, 0.35 + fall * 0.05));
	Blast({ x: pos.x, y: pos.y + 0.5, z: pos.z }, radius, damage, true);
}

function PlantBomb(player, weapon) {
	if (S.bombs.length >= weapon.maxBombs) {
		Sfx("sfx.denied");
		return;
	}
	const id = Take("bomb");
	const f = Facing(player);
	const p = player.pos;
	Jail.Place(id, { x: p.x + f.x * 0.9, y: p.y + 0.4, z: p.z + f.z * 0.9 });
	Jail.Push(id, { x: 0, y: -1, z: 0 });
	S.bombs.push(id);
	Sfx("sfx.dookyPlace");
}

function Detonate(weapon) {
	if (S.bombs.length === 0) {
		Sfx("sfx.denied");
		return false;
	}
	Sfx("sfx.dookyBeep");
	const radius = weapon.blastRadius + 0.4 * hooks.Progress().upgrades.dooky;
	for (const id of S.bombs) {
		const p = Jail.Pos(id);
		Give("bomb", id);
		Explode({ x: p.x, y: p.y + 0.3, z: p.z }, radius, weapon.blast * Mult());
		hooks.Count("bombs");
	}
	S.bombs = [];
	S.cooldown.special = weapon.detonateCooldown;
	return true;
}

// Aims along the camera, snapping to a foe or target near the crosshair.
function Aim(origin) {
	const camera = ENGINE.Level.Camera.GetDirection();
	let best = null;
	let bestScore = 0;
	// Score is how far inside its cone a point sits; targets get a wider cone (they sit high up).
	const consider = (point, cone) => {
		const dx = point.x - origin.x;
		const dy = point.y - origin.y;
		const dz = point.z - origin.z;
		const length = Math.hypot(dx, dy, dz);
		if (length > 36 || length < 0.5) return;
		const score = (dx * camera.x + dy * camera.y + dz * camera.z) / length - Math.cos((cone * Math.PI) / 180);
		if (score > bestScore) {
			bestScore = score;
			best = { x: dx / length, y: dy / length, z: dz / length };
		}
	};
	for (const enemy of S.enemies.values()) if (!enemy.dormant) consider(Center(enemy), 12);
	if (S.boss) consider(S.boss.Center(), 12);
	for (const id of S.targets) {
		const p = Jail.Pos(id);
		consider({ x: p.x, y: p.y + 1.7, z: p.z }, 16);
	}
	return best ?? { x: camera.x, y: camera.y, z: camera.z };
}

// Turns a direction around the vertical axis.
function Yawed(dir, radians) {
	const c = Math.cos(radians);
	const s = Math.sin(radians);
	return { x: dir.x * c + dir.z * s, y: dir.y, z: -dir.x * s + dir.z * c };
}

function Shoot(player, damage, big, direction = null) {
	const kind = big ? "bigBolt" : "bolt";
	const id = Take(kind);
	if (!id) return;
	const p = player.pos;
	const origin = { x: p.x, y: p.y + 0.9, z: p.z };
	const dir = direction ?? Aim(origin);
	const pos = { x: origin.x + dir.x * 0.6, y: origin.y + dir.y * 0.6, z: origin.z + dir.z * 0.6 };
	Jail.Place(id, pos);
	S.bolts.push({ id, kind, pos, dir, life: WEAPONS.dahn.boltLife, damage, big, hit: new Set() });
	Sfx(big ? "sfx.dahnBigShot" : "sfx.dahnShot");
	hooks.Count("bolts");
}

function UpdateBolts(dt) {
	const speed = WEAPONS.dahn.boltSpeed;
	for (const bolt of [...S.bolts]) {
		bolt.pos = { x: bolt.pos.x + bolt.dir.x * speed * dt, y: bolt.pos.y + bolt.dir.y * speed * dt, z: bolt.pos.z + bolt.dir.z * speed * dt };
		bolt.life -= dt;
		Jail.Place(bolt.id, bolt.pos);
		const size = bolt.big ? 0.6 : 0.25;
		let spent = bolt.life <= 0;
		for (const enemy of [...S.enemies.values()]) {
			if (enemy.dormant || bolt.hit.has(enemy.id) || !S.enemies.has(enemy.id)) continue;
			if (Dist(Center(enemy), bolt.pos) <= enemy.stats.radius + size) {
				bolt.hit.add(enemy.id);
				DamageEnemy(enemy.id, bolt.damage, bolt.pos);
				if (!bolt.big) spent = true;
			}
		}
		if (S.boss && !bolt.hit.has(S.boss.id) && Dist(S.boss.Center(), bolt.pos) <= S.boss.radius + size) {
			bolt.hit.add(S.boss.id);
			DamageEnemy(S.boss.id, bolt.damage, bolt.pos);
			if (!bolt.big) spent = true;
		}
		for (const id of S.targets) {
			const p = Jail.Pos(id);
			if (Dist({ x: p.x, y: p.y + 1.7, z: p.z }, bolt.pos) <= 0.75 + size) {
				S.targets.delete(id);
				HitTarget(id);
				spent = true;
				break;
			}
		}
		if (spent) {
			Burst("dddPlasma", bolt.pos, 8);
			Give(bolt.kind, bolt.id);
			S.bolts.splice(S.bolts.indexOf(bolt), 1);
		}
	}
}

// Drops every in-flight weapon object (before a tag swap or zone change).
export function ClearProjectiles() {
	S.bolts = [];
	S.bombs = [];
	S.shots = [];
	S.timers = [];
	S.beam = null;
	S.charge = null;
}

// ── Ultimates (Stink Meter) and tag-in moves ─────────────────────────────

export function Ultimate(player) {
	const who = hooks.Active();
	const p = player.pos;
	if (who === "dord") {
		// Flush Quake: a huge slam that stuns everything nearby (and pins the Plunger in place).
		Sfx("sfx.ultDord");
		Shake(1.2);
		Ring(p, 3, 12, "dddSplat");
		Ring(p, 6.5, 16, "dust");
		Burst("pebbles", { x: p.x, y: p.y + 4, z: p.z }, 40);
		// Stagger first, so the quake itself lands on a Plunger it has just pinned.
		if (S.boss && FlatDist(S.boss.Center(), p) < 14) S.boss.Stagger(3);
		Blast({ x: p.x, y: p.y + 0.6, z: p.z }, 9, 55 * Mult(), true);
		for (const enemy of S.enemies.values()) if (!enemy.dormant && FlatDist(Center(enemy), p) < 11) Stun(enemy, 2.5);
	} else if (who === "dooky") {
		// Carpet Bomb: two rings of blasts rolling outward.
		Sfx("sfx.ultDooky");
		const center = { ...p };
		for (const [delay, radius, count] of [[0.2, 3.5, 8], [0.55, 7, 12]]) {
			After(delay, () => {
				for (let i = 0; i < count; i++) {
					const a = (i / count) * Math.PI * 2;
					Explode({ x: center.x + Math.cos(a) * radius, y: center.y + 0.4, z: center.z + Math.sin(a) * radius }, 2.6, 32 * Mult());
				}
			});
		}
	} else if (who === "dahn") {
		// Mothership Beam: a piercing line along the aim, ticking for 0.8 s.
		Sfx("sfx.ultDahn");
		S.beam = { left: 0.8, tick: 0, damage: 15 * Mult() };
	} else {
		// Burt's Safety Seminar: a ring lash that stuns and a long shield.
		Sfx("sfx.burtShield");
		Ring(p, 4, 16, "dddGold");
		Blast({ x: p.x, y: p.y + 0.6, z: p.z }, 5.5, 40 * Mult(), true);
		for (const enemy of S.enemies.values()) if (!enemy.dormant && FlatDist(Center(enemy), p) < 7) Stun(enemy, 3);
		hooks.Shield(8);
	}
}

function UpdateBeam(dt, player) {
	const beam = S.beam;
	beam.left -= dt;
	beam.tick -= dt;
	if (beam.left <= 0) {
		S.beam = null;
		return;
	}
	const origin = { x: player.pos.x, y: player.pos.y + 1, z: player.pos.z };
	const dir = ENGINE.Level.Camera.GetDirection();
	for (let d = 1.5; d < 30; d += 2.5) Burst("dddPlasma", { x: origin.x + dir.x * d, y: origin.y + dir.y * d, z: origin.z + dir.z * d }, 2);
	if (beam.tick > 0) return;
	beam.tick = 0.1;
	Shake(0.12);
	// Distance from a point to the beam segment.
	const near = (point, radius) => {
		const rx = point.x - origin.x;
		const ry = point.y - origin.y;
		const rz = point.z - origin.z;
		const along = Clamp(rx * dir.x + ry * dir.y + rz * dir.z, 0, 30);
		return Math.hypot(rx - dir.x * along, ry - dir.y * along, rz - dir.z * along) <= radius + 1.4;
	};
	for (const enemy of [...S.enemies.values()]) if (!enemy.dormant && S.enemies.has(enemy.id) && near(Center(enemy), enemy.stats.radius)) DamageEnemy(enemy.id, beam.damage, origin, { blast: true });
	if (S.boss && near(S.boss.Center(), S.boss.radius)) DamageEnemy(S.boss.id, beam.damage, origin, { blast: true });
	for (const id of [...S.crates]) {
		const p = Jail.Pos(id);
		if (near({ x: p.x, y: p.y + 0.8, z: p.z }, 0.9)) BreakCrate(id);
	}
}

// The teammate arriving from a tag makes an entrance.
export function TagIn(player, who) {
	const p = player.pos;
	if (who === "dord") {
		Sfx("sfx.dordPound");
		Ring(p, 2.2, 8, "dust");
		Shake(0.4);
		Blast({ x: p.x, y: p.y + 0.6, z: p.z }, 3.2, 12 * Mult(), true);
	} else if (who === "dooky") {
		const f = Facing(player);
		const spot = { x: p.x + f.x * 1.6, y: p.y + 0.3, z: p.z + f.z * 1.6 };
		Sfx("sfx.dookyPlace");
		After(0.6, () => Explode(spot, 3.4, 24 * Mult()));
	} else if (who === "dahn") {
		const dir = Aim({ x: p.x, y: p.y + 0.9, z: p.z });
		for (const angle of [-0.25, 0, 0.25]) Shoot(player, WEAPONS.dahn.bolt * 1.5 * Mult(), false, Yawed(dir, angle));
	} else {
		Sfx("sfx.burtLash");
		Ring(p, 3, 12, "dddGold");
		Blast({ x: p.x, y: p.y + 0.6, z: p.z }, 4, 10 * Mult(), true);
	}
}

// ── Enemy lobbed shots (poop balls, wax balls, stink bombs) ──────────────

const SHOT_SPLAT = { waxBall: "dddWax", stinkBomb: "dddFart", poopBall: "dddSplat" };

// Lobs a pooled projectile from `from` so it lands on `to` after `flight` seconds.
export function Lob(kind, from, to, flight, damage, splash = 1.5) {
	const id = Take(kind);
	if (!id) return;
	const v = {
		x: (to.x - from.x) / flight,
		y: (to.y - from.y - 0.5 * GRAVITY * flight * flight) / flight,
		z: (to.z - from.z) / flight,
	};
	Jail.Place(id, from);
	S.shots.push({ id, kind, from, v, t: 0, flight, damage, splash });
}

function UpdateShots(dt, player) {
	const chest = { x: player.pos.x, y: player.pos.y + 0.8, z: player.pos.z };
	for (const shot of [...S.shots]) {
		shot.t += dt;
		const t = shot.t;
		const pos = { x: shot.from.x + shot.v.x * t, y: shot.from.y + shot.v.y * t + 0.5 * GRAVITY * t * t, z: shot.from.z + shot.v.z * t };
		Jail.Place(shot.id, pos);
		const direct = Dist(pos, chest) < 0.9;
		if (!direct && t < shot.flight) continue;
		if (direct || FlatDist(pos, player.pos) <= shot.splash) hooks.HurtPlayer(shot.damage, pos);
		Burst(SHOT_SPLAT[shot.kind], pos, 14);
		Sfx(shot.kind === "stinkBomb" ? "sfx.explosion" : "sfx.splat");
		Give(shot.kind, shot.id);
		S.shots.splice(S.shots.indexOf(shot), 1);
	}
}

// ── Enemy AI ─────────────────────────────────────────────────────────────

export function Wake(id) {
	const enemy = S.enemies.get(id);
	enemy.dormant = false;
}

export function ActiveEnemies(ids) {
	return ids.filter((id) => S.enemies.has(id)).length;
}

export function Enemies() {
	return S.enemies;
}

function Damage(enemy) {
	return Math.round(enemy.stats.damage * S.tuning.damage);
}

// A Porta-Potty Mimic springs its ambush.
function Ambush(enemy) {
	enemy.awake = true;
	const p = Jail.Pos(enemy.id);
	Sfx("sfx.mimicDoor");
	Burst("dddFart", { x: p.x, y: p.y + 1.5, z: p.z }, 30);
	Shake(0.3);
}

function Turn(enemy, yaw, rate, dt) {
	if (rate === null) enemy.yaw = yaw;
	else {
		const diff = Math.atan2(Math.sin(yaw - enemy.yaw), Math.cos(yaw - enemy.yaw));
		enemy.yaw += Clamp(diff, -rate * dt, rate * dt);
	}
	Jail.Turn(enemy.id, enemy.yaw);
}

// Walks toward the player (or back home), turning at `turnRate` rad/s (null snaps).
function Chase(enemy, pos, player, aggro, toPlayer, turnRate, dt) {
	const stats = enemy.stats;
	const velocity = Jail.Velocity(enemy.id);
	if (enemy.hitTimer > 0) return;
	let goal = null;
	if (aggro && toPlayer > stats.radius + 0.7) goal = player.pos;
	else if (!aggro && FlatDist(pos, { x: enemy.home[0], z: enemy.home[2] }) > 1.5) goal = { x: enemy.home[0], y: enemy.home[1], z: enemy.home[2] };
	if (aggro) Turn(enemy, YawTo(pos, player.pos), turnRate, dt);
	if (!goal) {
		Jail.Push(enemy.id, { x: 0, y: velocity.y, z: 0 });
		return;
	}
	if (!aggro) Turn(enemy, YawTo(pos, goal), null, dt);
	// Knights walk where their shield faces, so they can be outrun around the side.
	const step = turnRate === null ? Away(pos, goal, aggro ? stats.speed : stats.speed * 0.5) : { x: Math.sin(enemy.yaw) * stats.speed, z: Math.cos(enemy.yaw) * stats.speed };
	let up = velocity.y;
	if (stats.ai === "mimic" && Math.abs(velocity.y) < 0.05 && Math.random() < dt * 2.5) up = 5;
	Jail.Push(enemy.id, { x: step.x, y: up, z: step.z });
}

function Fly(enemy, pos, player, aggro, height, dt) {
	const stats = enemy.stats;
	enemy.flyPhase += dt;
	const target = aggro ? player.pos : { x: enemy.home[0], y: enemy.home[1] - height + 1.1, z: enemy.home[2] };
	const circle = aggro ? (stats.ai === "bomber" ? 1.2 : 0) : 3;
	const goal = { x: target.x + Math.cos(enemy.flyPhase) * circle, y: target.y + height + Math.sin(enemy.flyPhase * 2) * 0.4, z: target.z + Math.sin(enemy.flyPhase) * circle };
	const dx = goal.x - pos.x;
	const dy = goal.y - pos.y;
	const dz = goal.z - pos.z;
	const length = Math.hypot(dx, dy, dz) || 1;
	const step = Math.min(length, stats.speed * dt);
	if (length > stats.radius + 0.5 || !aggro) Jail.Place(enemy.id, { x: pos.x + (dx / length) * step, y: pos.y + (dy / length) * step, z: pos.z + (dz / length) * step });
	if (aggro) Turn(enemy, YawTo(pos, player.pos), null, dt);
}

function UpdateEnemy(enemy, dt, player) {
	const stats = enemy.stats;
	const pos = Jail.Pos(enemy.id);
	const toPlayer = FlatDist(pos, player.pos);
	const height = Math.abs(player.pos.y - pos.y);
	const aggro = toPlayer < stats.aggro && height < (stats.ai === "bomber" ? 9 : 5);
	enemy.attackTimer = Math.max(0, enemy.attackTimer - dt);
	if (enemy.hitTimer > 0) {
		enemy.hitTimer -= dt;
		const squash = enemy.hitTimer > 0 ? 1 + enemy.hitTimer : 1;
		Jail.Size(enemy.id, { x: squash, y: 2 - squash, z: squash });
	}
	if (enemy.stun > 0) {
		enemy.stun -= dt;
		if (Math.random() < dt * 4) Burst("dddStars", { x: pos.x, y: pos.y + (stats.height ?? 0.6) * 2 + 0.6, z: pos.z }, 3);
		return;
	}
	if (stats.ai === "none") return;
	if (!enemy.awake) {
		if (toPlayer < 4.5 && height < 3) Ambush(enemy);
		return;
	}
	if (stats.ai === "chase" || stats.ai === "mimic") Chase(enemy, pos, player, aggro, toPlayer, null, dt);
	else if (stats.ai === "knight") Chase(enemy, pos, player, aggro, toPlayer, 1.6, dt);
	else if (stats.ai === "fly") Fly(enemy, pos, player, aggro, 1.1, dt);
	else if (stats.ai === "bomber") {
		Fly(enemy, pos, player, aggro, 5.5, dt);
		enemy.shootTimer -= dt;
		if (aggro && toPlayer < 3 && enemy.shootTimer <= 0) {
			enemy.shootTimer = stats.rate / S.tuning.rate;
			Sfx("sfx.diaperBomber");
			Lob("stinkBomb", { x: pos.x, y: pos.y - 0.3, z: pos.z }, { ...player.pos }, 0.75, Damage(enemy), 1.9);
		}
	} else if (stats.ai === "cloud") {
		if (aggro && toPlayer > 0.5) {
			const step = Away(pos, player.pos, stats.speed * dt);
			Jail.Place(enemy.id, { x: pos.x + step.x, y: pos.y, z: pos.z + step.z });
		}
		if (Math.random() < dt * 3) Burst("dddFart", { x: pos.x, y: pos.y + 1, z: pos.z }, 4);
		if (toPlayer < stats.radius + 1.2 && height < 2.5 && enemy.attackTimer <= 0) {
			enemy.attackTimer = 0.5;
			Sfx("sfx.stinkCloud");
			hooks.HurtPlayer(Damage(enemy), null);
		}
		return;
	} else if (stats.ai === "lob" && aggro) {
		enemy.shootTimer -= dt;
		Turn(enemy, YawTo(pos, player.pos), null, dt);
		if (enemy.shootTimer <= 0) {
			enemy.shootTimer = stats.rate / S.tuning.rate;
			const from = { x: pos.x, y: pos.y + 1.6, z: pos.z };
			Lob("poopBall", from, { ...player.pos }, Clamp(toPlayer / 9, 0.8, 1.6), Damage(enemy));
		}
	}

	const contact = stats.ai !== "lob" && stats.ai !== "bomber";
	if (contact && enemy.attackTimer <= 0 && Dist({ x: pos.x, y: pos.y + 0.5, z: pos.z }, { x: player.pos.x, y: player.pos.y + 0.6, z: player.pos.z }) < stats.radius + 0.9) {
		enemy.attackTimer = 1.1 / S.tuning.rate;
		hooks.HurtPlayer(Damage(enemy), pos);
	}
}

// Stops all motion the engine would keep integrating while game logic is frozen.
export function FreezeEnemies() {
	for (const enemy of S.enemies.values()) {
		if (!enemy.dormant && (enemy.stats.ai === "chase" || enemy.stats.ai === "knight" || enemy.stats.ai === "mimic")) Jail.Push(enemy.id, { x: 0, y: 0, z: 0 });
	}
	S.charge = null;
}

// ── Frame update ─────────────────────────────────────────────────────────

export function CombatUpdate(dt, player) {
	S.cooldown.attack = Math.max(0, S.cooldown.attack - dt);
	S.cooldown.special = Math.max(0, S.cooldown.special - dt);
	for (const timer of [...S.timers]) {
		timer.left -= dt;
		if (timer.left > 0) continue;
		S.timers.splice(S.timers.indexOf(timer), 1);
		timer.run();
	}
	if (S.beam) UpdateBeam(dt, player);
	UpdateBolts(dt);
	UpdateShots(dt, player);
	for (const enemy of [...S.enemies.values()]) if (!enemy.dormant && S.enemies.has(enemy.id)) UpdateEnemy(enemy, dt, player);
	if (S.boss) S.boss.Update(dt, player);
	S.spin += dt * 2.5;
	for (const id of S.pickups) if (!S.runtime.gone.has(id)) Jail.Turn(id, S.spin);
}

// HUD cooldown view: fraction of cooldown remaining (1 = just used).
export function CombatView() {
	const who = hooks.Active();
	const weapon = WEAPONS[who];
	const specialMax = { dord: weapon.slamCooldown, dooky: weapon.detonateCooldown, dahn: weapon.bigCooldown, burt: weapon.shieldCooldown }[who];
	return {
		attack: Clamp(S.cooldown.attack / weapon.attackCooldown, 0, 1),
		special: Clamp(S.cooldown.special / specialMax, 0, 1),
		bombs: S.bombs.length,
		maxBombs: WEAPONS.dooky.maxBombs,
		charging: S.charge !== null,
	};
}

export function IsEnemy(id) {
	return S.enemies.has(id);
}
