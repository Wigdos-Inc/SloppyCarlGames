// Feel and feedback: hit flashes, boss glows and the player's gold shimmer (JB-4 tints), screen shake
// (a CSS transform on the game's own page layer, not engine state) and named particle bursts.
import * as Jail from "./jailbreak.js";

const WHITE = { r: 3, g: 3, b: 3, a: 1 };
const RED = { r: 2.2, g: 0.35, b: 0.3, a: 1 };

// The game's own particle effects, carried in every level payload as `templates.particles`.
function Particle(shape, size, o) {
	return {
		count: o.count,
		spread: o.spread,
		physics: o.physics,
		color: { start: o.color, variance: o.variance ?? 0.1, end: o.end ?? null },
		velocity: { x: 0, y: o.up, z: 0 },
		duration: { mode: o.mode ?? "fade", holdTimeMs: o.hold, endTimeMs: o.end_ms, intervalMs: o.end_ms },
		amount: 1,
		part: {
			id: "particle",
			parentId: "root",
			anchorPoint: "center",
			attachmentPoint: "center",
			shape,
			dimensions: { x: size[0], y: size[1], z: size[2] },
			localPosition: { x: 0, y: 0, z: 0 },
			localRotation: { x: 0, y: 0, z: 0 },
			localScale: { x: 1, y: 1, z: 1 },
			pivot: { x: 0, y: 0, z: 0 },
			primitiveOptions: shape === "sphere" ? { complexity: "low" } : {},
			texture: { base: { id: "none" }, custom: [] },
			addsToBounds: true,
		},
	};
}

export const PARTICLE_TEMPLATES = {
	dddPlasma: Particle("sphere", [0.14, 0.14, 0.14], { count: 14, spread: "max", physics: "none", up: 0.8, color: { r: 0.4, g: 1, b: 0.8, a: 0.9 }, end: { r: 0.2, g: 0.6, b: 1 }, hold: 80, end_ms: 520 }),
	dddSplat: Particle("cube", [0.2, 0.16, 0.2], { count: 16, spread: "wide", physics: "full", up: 4.5, color: { r: 0.42, g: 0.27, b: 0.14, a: 1 }, variance: 0.12, mode: "shrink", hold: 450, end_ms: 1300 }),
	dddFire: Particle("sphere", [0.16, 0.16, 0.16], { count: 12, spread: "max", physics: "simple", up: 3, color: { r: 1, g: 0.75, b: 0.25, a: 1 }, end: { r: 1, g: 0.2, b: 0 }, hold: 60, end_ms: 480 }),
	dddConfetti: Particle("cube", [0.14, 0.14, 0.03], { count: 20, spread: "wide", physics: "simple", up: 7, color: { r: 1, g: 0.3, b: 0.3, a: 1 }, variance: 0.05, mode: "shrink", hold: 900, end_ms: 1800 }),
	dddWax: Particle("sphere", [0.22, 0.22, 0.22], { count: 12, spread: "wide", physics: "full", up: 3, color: { r: 0.86, g: 0.64, b: 0.12, a: 1 }, mode: "shrink", hold: 400, end_ms: 1100 }),
	dddFart: Particle("sphere", [0.4, 0.4, 0.4], { count: 10, spread: "max", physics: "none", up: 0.5, color: { r: 0.62, g: 0.7, b: 0.25, a: 0.55 }, hold: 250, end_ms: 1700 }),
	dddDrip: Particle("sphere", [0.16, 0.22, 0.16], { count: 4, spread: "medium", physics: "full", up: -0.4, color: { r: 0.36, g: 0.22, b: 0.1, a: 1 }, variance: 0.06, hold: 350, end_ms: 950 }),
	dddStars: Particle("sphere", [0.12, 0.12, 0.12], { count: 6, spread: "max", physics: "none", up: 1, color: { r: 1, g: 1, b: 0.5, a: 1 }, hold: 100, end_ms: 520 }),
	dddGold: Particle("sphere", [0.1, 0.1, 0.1], { count: 12, spread: "max", physics: "none", up: 1.5, color: { r: 1, g: 0.82, b: 0.25, a: 1 }, end: { r: 1, g: 1, b: 0.7 }, hold: 120, end_ms: 760 }),
};

// Named effects: the particle id each one spawns, plus colour overrides. Confetti spawns once per colour.
const EFFECTS = {
	spark: { id: "spark", spread: "max" },
	smoke: { id: "smoke", spread: "max" },
	dust: { id: "dust", spread: "max" },
	pebbles: { id: "falling_pebbles", spread: "max" },
	dddConfetti: { id: "dddConfetti", colors: [{ r: 1, g: 0.3, b: 0.3, a: 1 }, { r: 1, g: 0.85, b: 0.2, a: 1 }, { r: 0.3, g: 0.6, b: 1, a: 1 }, { r: 0.4, g: 0.9, b: 0.4, a: 1 }] },
};

const flashes = new Map();
const glows = new Map();
let playerFlash = 0;
let shimmer = 0;
let playerTinted = false;
let shake = 0;
let clock = 0;

// Spawns a named effect. `count` is capped at the engine's 50 per burst; `color` recolours it.
export function Burst(kind, position, count, color) {
	const effect = EFFECTS[kind] ?? { id: kind };
	const overrides = { count: Math.min(50, Math.max(1, Math.round(count))) };
	if (effect.spread) overrides.spread = effect.spread;
	const tones = color ? [color] : (effect.colors ?? [null]);
	for (const tone of tones) {
		if (tone) overrides.color = { start: tone, variance: 0.12, end: null };
		ENGINE.Level.SpawnParticles({ id: effect.id, position, overrides: { ...overrides, count: Math.max(1, Math.round(overrides.count / tones.length)) } }, false);
	}
}

// A foe or boss flashes white for a moment when hit.
export function FlashFoe(id) {
	flashes.set(id, 0.1);
	Jail.Tint(id, WHITE);
}

export function FlashPlayer() {
	playerFlash = 0.2;
}

// A gold shimmer on the player for `seconds` (tag-in and dash invulnerability).
export function Shimmer(seconds) {
	shimmer = Math.max(shimmer, seconds);
}

// A pulsing glow on a boss: "weak" (yellow, hit it now), "danger" (red, it's winding up) or null.
export function Glow(id, kind) {
	if (kind) glows.set(id, kind);
	else if (glows.delete(id)) Jail.Tint(id, null);
}

// Adds screen shake; it decays on its own. 0.3 is a bump, 1 a big explosion.
export function Shake(amount) {
	shake = Math.min(1.2, shake + amount);
}

// After a rebuild every tint is gone with the old scene.
export function FxReset() {
	flashes.clear();
	glows.clear();
	playerTinted = false;
}

function Pulse(kind) {
	const wave = 0.5 + 0.5 * Math.sin(clock * 9);
	return kind === "weak" ? { r: 1.6 + wave, g: 1.4 + wave, b: 0.4, a: 1 } : { r: 1.6 + wave, g: 0.5, b: 0.4, a: 1 };
}

function PlayerColor() {
	if (playerFlash > 0) return RED;
	if (shimmer > 0) {
		const wave = 0.5 + 0.5 * Math.sin(clock * 14);
		return { r: 1.5 + wave * 0.8, g: 1.25 + wave * 0.6, b: 0.55, a: 1 };
	}
	return null;
}

export function FxUpdate(dt) {
	clock += dt;
	for (const [id, left] of flashes) {
		if (left - dt > 0) flashes.set(id, left - dt);
		else {
			flashes.delete(id);
			Jail.Tint(id, glows.has(id) ? Pulse(glows.get(id)) : null);
		}
	}
	for (const [id, kind] of glows) if (!flashes.has(id)) Jail.Tint(id, Pulse(kind));
	playerFlash = Math.max(0, playerFlash - dt);
	shimmer = Math.max(0, shimmer - dt);
	const color = PlayerColor();
	if (color || playerTinted) Jail.TintPlayer(color);
	playerTinted = color !== null;
	const root = document.getElementById("engine-level-root");
	if (shake > 0) {
		shake = Math.max(0, shake - dt * 2.4);
		const size = shake * shake * 16;
		root.style.transform = `translate(${(Math.random() - 0.5) * size}px, ${(Math.random() - 0.5) * size}px) scale(1.04)`;
	} else if (root.style.transform) root.style.transform = "";
}
