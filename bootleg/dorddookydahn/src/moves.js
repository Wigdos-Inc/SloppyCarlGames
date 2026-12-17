// Movement expansions on top of the engine's player: Dahn's double jump and dash, Dord's ground pound,
// Dooky's bomb jump, knockback, whoopee-cushion launch pads, sticky/slow/slippery ground and timed
// speed buffs. Impulses go through JB-2, speed and jump changes through JB-3 (src/jailbreak.js).
import * as Jail from "./jailbreak.js";
import { FlatDist } from "./util.js";

// Launch speeds were measured in the browser: with jump released a launch rises about v²/42 CNU,
// with jump held about v²/24 (the engine eases gravity while jump is held).
const DOUBLE_JUMP = 4.6;
const DIVE_SPEED = -30;
const DASH_SPEED = 22;
const DASH_TIME = 0.2;
const DASH_COOLDOWN = 0.9;
const POUND_COOLDOWN = 1.0;
const BOMB_JUMP = 18.5;
const PAD_COOLDOWN = 0.6;

// Ground kinds: speed, acceleration, deceleration and jump multipliers while standing on them.
const SURFACES = {
	wax: { speed: 0.5, accel: 0.6, decel: 1.4, jump: 0.65, sfx: "sfx.squelch" },
	sand: { speed: 0.72, accel: 0.7, decel: 1, jump: 0.9, sfx: "sfx.sand" },
	spill: { speed: 1.5, accel: 1.4, decel: 0.12, jump: 1, sfx: "sfx.slip" },
};

let hooks = null;
const M = {
	doubleUsed: false,
	dive: null,
	poundCooldown: 0,
	dashCooldown: 0,
	dashLeft: 0,
	padCooldown: 0,
	pads: [],
	surfaces: [],
	surface: null,
	mods: new Map(),
	applied: { speed: 1, accel: 1, decel: 1, jump: 1 },
};

// hooks: { Sfx(id), Burst(kind, pos, count), Invuln(seconds), Shimmer(seconds), PoundLand(pos, fall), Pad(pad), Gone(id), Who() }
export function MovesInit(gameHooks) {
	hooks = gameHooks;
}

// After every build: owns the fresh player's stats, reads the zone's pads and ground patches.
// Timed buffs (sugar rush) keep running across a tag swap.
export function MovesSetup(layout) {
	Jail.OwnStats();
	M.applied = { speed: 1, accel: 1, decel: 1, jump: 1 };
	M.dive = null;
	M.doubleUsed = false;
	M.dashLeft = 0;
	M.surface = null;
	M.mods.delete("knock");
	M.mods.delete("dash");
	M.mods.delete("pad");
	M.pads = layout.things.filter((thing) => thing.kind === "cushion");
	M.surfaces = layout.surfaces ?? [];
}

// A timed multiplier set: { speed, accel, decel, jump } (any subset), replacing the same source.
export function Buff(source, mod, seconds) {
	M.mods.set(source, { ...mod, left: seconds });
}

export function BuffLeft(source) {
	return M.mods.get(source)?.left ?? 0;
}

// ── Moves ────────────────────────────────────────────────────────────────

// Jump pressed: Dahn's second jump in mid-air. Returns true when it was used.
export function OnJump(player) {
	if (hooks.Who() !== "dahn" || player.grounded || M.doubleUsed || Jail.InCoyote()) return false;
	M.doubleUsed = true;
	const v = Jail.PlayerVelocity();
	Jail.Launch({ x: v.x, y: DOUBLE_JUMP, z: v.z });
	Jail.AirJumpPose();
	hooks.Sfx("sfx.dahnHop");
	hooks.Burst("dddPlasma", { x: player.pos.x, y: player.pos.y + 0.1, z: player.pos.z }, 14);
	return true;
}

// Special pressed: Dord dives from mid-air. Returns true when the press was used for that.
export function OnSpecial(player) {
	if (hooks.Who() !== "dord" || player.grounded || M.dive) return false;
	if (M.poundCooldown > 0) return true;
	M.dive = { startY: player.pos.y, time: 0 };
	Jail.Drive({ x: 0, y: DIVE_SPEED, z: 0 });
	hooks.Sfx("sfx.dordDive");
	return true;
}

// Dahn's dodge-dash along where he faces, with a short invulnerability window.
export function Dash(player) {
	if (hooks.Who() !== "dahn" || M.dashCooldown > 0) return;
	const f = player.facing;
	const length = Math.hypot(f.x, f.z) || 1;
	const v = Jail.PlayerVelocity();
	Buff("dash", { speed: (DASH_SPEED / 10) * 1.05, accel: 3 }, DASH_TIME);
	Jail.Drive({ x: (f.x / length) * DASH_SPEED, y: Math.max(v.y, 0), z: (f.z / length) * DASH_SPEED });
	M.dashCooldown = DASH_COOLDOWN;
	M.dashLeft = DASH_TIME;
	hooks.Invuln(0.3);
	hooks.Shimmer(0.3);
	hooks.Sfx("sfx.dahnDash");
}

// Pops the player up and away from `from` (a hit). JB-3 lifts the speed cap briefly so the shove carries.
export function Knockback(player, from, strength = 1) {
	if (M.dive) return;
	const dx = player.pos.x - from.x;
	const dz = player.pos.z - from.z;
	const length = Math.hypot(dx, dz) || 1;
	const push = 7.5 * strength;
	hooks.Sfx("sfx.knockback");
	Buff("knock", { speed: 2.2 }, 0.35);
	Jail.Launch({ x: (dx / length) * push, y: 6 * strength, z: (dz / length) * push });
}

// A bomb went off at `center`: Dooky standing on or right next to it gets rocketed upward.
export function BombJump(player, center) {
	if (hooks.Who() !== "dooky") return false;
	if (FlatDist(player.pos, center) > 2.2 || player.pos.y < center.y - 0.8 || player.pos.y > center.y + 1.8) return false;
	const v = Jail.PlayerVelocity();
	Jail.Launch({ x: v.x, y: BOMB_JUMP, z: v.z });
	Jail.AirJumpPose();
	hooks.Sfx("sfx.bombJump");
	return true;
}

// ── Frame update ─────────────────────────────────────────────────────────

function Pads(player) {
	if (M.padCooldown > 0) return;
	for (const pad of M.pads) {
		if (hooks.Gone(pad.id)) continue;
		const rise = player.pos.y - pad.pos[1];
		if (FlatDist(player.pos, { x: pad.pos[0], z: pad.pos[2] }) > 1.3 || rise < -0.3 || rise > 1.1) continue;
		const launch = pad.launch;
		const yaw = ((launch.yaw ?? 0) * Math.PI) / 180;
		const push = launch.push ?? 0;
		if (push > 0) Buff("pad", { speed: push / 6 + 1 }, launch.hold ?? 1.4);
		Jail.Launch({ x: Math.sin(yaw) * push, y: launch.up, z: Math.cos(yaw) * push });
		Jail.AirJumpPose();
		M.padCooldown = PAD_COOLDOWN;
		M.doubleUsed = false;
		hooks.Pad(pad);
		return;
	}
}

function Surface(player) {
	if (!player.grounded) return;
	const here = M.surfaces.find((s) => player.pos.x >= s.x1 && player.pos.x <= s.x2 && player.pos.z >= s.z1 && player.pos.z <= s.z2 && Math.abs(player.pos.y - s.top) < 0.5);
	const kind = here?.kind ?? null;
	if (kind && kind !== M.surface) hooks.Sfx(SURFACES[kind].sfx);
	M.surface = kind;
	if (kind) Buff("ground", SURFACES[kind], 0.25);
}

// Combines every active buff and writes the result. The speed cap ramps down, never snaps (that would
// clamp the player's speed hard on the next engine step).
function Apply(dt) {
	const target = { speed: 1, accel: 1, decel: 1, jump: 1 };
	for (const [source, mod] of M.mods) {
		mod.left -= dt;
		if (mod.left <= 0) {
			M.mods.delete(source);
			continue;
		}
		for (const key of Object.keys(target)) target[key] *= mod[key] ?? 1;
	}
	const applied = M.applied;
	const speed = target.speed >= applied.speed ? target.speed : Math.max(target.speed, applied.speed - dt * 3);
	if (speed !== applied.speed) {
		applied.speed = speed;
		Jail.ScaleStat("maxSpeed", speed);
	}
	for (const [key, stat] of [["accel", "acceleration"], ["decel", "deceleration"], ["jump", "jumpHeight"]]) {
		if (target[key] === applied[key]) continue;
		applied[key] = target[key];
		Jail.ScaleStat(stat, target[key]);
	}
}

export function MovesUpdate(dt, player) {
	M.poundCooldown = Math.max(0, M.poundCooldown - dt);
	M.dashCooldown = Math.max(0, M.dashCooldown - dt);
	M.padCooldown = Math.max(0, M.padCooldown - dt);
	if (M.dashLeft > 0) {
		M.dashLeft -= dt;
		hooks.Burst("dddPlasma", { x: player.pos.x, y: player.pos.y + 0.5, z: player.pos.z }, 3);
	}
	if (player.grounded) M.doubleUsed = false;
	if (M.dive) {
		M.dive.time += dt;
		// Standing on an entity (a crate) doesn't count as grounded, so stopping counts as landing too.
		if (player.grounded || (M.dive.time > 0.1 && Jail.PlayerVelocity().y > -1)) {
			const fall = Math.max(0, M.dive.startY - player.pos.y);
			M.dive = null;
			M.poundCooldown = POUND_COOLDOWN;
			hooks.PoundLand(player.pos, fall);
		} else Jail.Drive({ x: 0, y: DIVE_SPEED, z: 0 });
	}
	Pads(player);
	Surface(player);
	Apply(dt);
}

// HUD view: dash and pound cooldowns as 0..1 remaining.
export function MovesView() {
	return { dash: M.dashCooldown / DASH_COOLDOWN, pound: M.poundCooldown / POUND_COOLDOWN, diving: M.dive !== null };
}
