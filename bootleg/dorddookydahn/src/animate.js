// Part animation for foes, NPCs and bosses (the engine animates only the player). Each clip is a set of
// looping sine tracks; poses are written through JB-5 (src/jailbreak.js). Every pose rebuilds all of an
// entity's parts, so only the nearest few entities animate.
import * as Jail from "./jailbreak.js";

const DEG = Math.PI / 180;
const RANGE = 24;
const LIMIT = 10;

// Track: [part, channel, amount, cycles per second, phase (0..1)]. Channels: rx/ry/rz swing in degrees,
// px/py/pz move in CNU. A 0 Hz track with phase 0.25 is a constant offset. "spin" turns ry at `amount`
// turns per second.
const Track = (part, channel, amount, hz, phase = 0) => [part, channel, amount, hz, phase];
const Hold = (part, channel, amount) => [part, channel, amount, 0, 0.25];

// Where each animated part swings from: offset from its centre in its own axes (CNU).
const HINGES = {
	grunt: { legLeft: [0, 0.15, 0], legRight: [0, 0.15, 0], handle: [0, -0.35, 0] },
	knight: { legLeft: [0, 0.2, 0], legRight: [0, 0.2, 0], brush: [0, -0.45, 0] },
	cannon: { barrel: [0, -0.4, 0] },
	wraith: { sheet: [0, 0.35, 0] },
	mimic: { door: [-0.5, 0, 0] },
	burt: { armLeft: [0, 0.225, 0], armRight: [0, 0.225, 0] },
	tilly: { armLeft: [0, 0.2, 0], armRight: [0, 0.2, 0] },
	capochina: { armLeft: [0, 0.17, 0], armRight: [0, 0.17, 0] },
	pizza: { crust: [0, -0.65, 0] },
	poisson: { tail: [0, 0, 0.175] },
	shnee: { armLeft: [0, 0.18, 0], armRight: [0, 0.18, 0], fin: [0, -0.175, 0] },
	scoozy: { antennaLeft: [0, -0.175, 0], antennaRight: [0, -0.175, 0], armLeft: [0, 0.2, 0], armRight: [0, 0.2, 0] },
	chug: { armLeft: [0, 0.18, 0], armRight: [0, 0.18, 0] },
	bossPlunger: { armLeft: [0.7, 0, 0], armRight: [-0.7, 0, 0], handle: [0, -2.25, 0] },
	bossShitty: { armLeft: [0.8, 0, 0], armRight: [-0.8, 0, 0] },
	bossEarwax: { antennaLeft: [0, -0.35, 0], antennaRight: [0, -0.35, 0] },
};

const TURD_WALK = [Track("tier1", "rz", 9, 2.8), Track("tier1", "py", 0.05, 5.6), Track("tier3", "rz", 10, 2.8, 0.3)];
const TURD_IDLE = [Track("tier1", "py", 0.025, 0.9), Track("tier3", "rz", 5, 0.7)];

const CLIPS = {
	turdling: { walk: TURD_WALK, idle: TURD_IDLE },
	whackTurd: { idle: [Track("tier3", "rz", 14, 2.2), Track("tier1", "rz", 6, 1.1)] },
	grunt: {
		walk: [Track("legLeft", "rx", 28, 2.4), Track("legRight", "rx", 28, 2.4, 0.5), Track("footLeft", "pz", 0.12, 2.4, 0.25), Track("footRight", "pz", 0.12, 2.4, 0.75), Track("rim", "rz", 6, 2.4), Track("handle", "rz", 10, 2.4, 0.2)],
		idle: [Track("handle", "rz", 4, 0.5), Track("rim", "py", 0.02, 1)],
	},
	knight: {
		walk: [Track("legLeft", "rx", 24, 2), Track("legRight", "rx", 24, 2, 0.5), Track("rim", "rz", 4, 2), Track("brush", "rx", 18, 2, 0.25), Track("shield", "py", 0.04, 4)],
		idle: [Track("brush", "rx", 6, 0.6), Track("plume", "rz", 8, 0.8)],
	},
	cannon: { idle: [Track("pile", "py", 0.03, 0.7), Track("barrel", "rx", 4, 0.7)] },
	wraith: { walk: [Track("sheet", "rx", 22, 2), Track("roll", "rz", 6, 1)], idle: [Track("sheet", "rx", 22, 2), Track("roll", "rz", 6, 1)] },
	waxblob: { walk: [Track("blob", "py", 0.06, 2), Track("top", "rz", 7, 1.5)], idle: [Track("top", "py", 0.04, 0.8)] },
	bomber: { walk: [Track("hub", "spin", 3, 0), Track("body", "rz", 6, 1.5), Track("tabLeft", "rz", 20, 3), Track("tabRight", "rz", 20, 3, 0.5)], idle: [Track("hub", "spin", 2, 0), Track("body", "rz", 4, 1)] },
	cloud: { walk: [Track("puffB", "py", 0.12, 0.9), Track("puffC", "py", 0.12, 0.9, 0.4), Track("puffD", "py", 0.1, 1.2, 0.7)], idle: [Track("puffB", "py", 0.08, 0.6), Track("puffC", "py", 0.08, 0.6, 0.4), Track("puffD", "py", 0.06, 0.8, 0.7)] },
	mimic: { idle: [], walk: [Hold("door", "ry", -105), Track("door", "ry", 12, 3), Track("booth", "rz", 5, 3)] },

	burt: { idle: [Track("armLeft", "rz", 5, 0.6)], near: [Hold("armRight", "rz", 150), Track("armRight", "rz", 20, 1.6)], talk: [Track("latch", "py", 0.04, 4), Track("armLeft", "rz", 15, 1.2), Track("armRight", "rz", 15, 1.2, 0.5)] },
	tilly: { idle: [Track("snow", "ry", 30, 0.3), Track("globe", "rz", 2, 0.5)], talk: [Track("armLeft", "rz", 20, 1.6), Track("armRight", "rz", 20, 1.6, 0.5), Track("globe", "rz", 4, 1.2)] },
	capochina: { idle: [Track("head", "rz", 3, 0.4), Track("cup", "py", 0.02, 1)], talk: [Track("armLeft", "rx", 30, 1.4), Track("armRight", "rx", 30, 1.4, 0.5), Track("head", "rz", 5, 0.8)] },
	pizza: { idle: [Track("crust", "rz", 4, 0.6)], talk: [Track("crust", "rz", 7, 1.8)] },
	poisson: { idle: [Track("tail", "ry", 25, 1.5), Track("fish", "py", 0.03, 0.8)], talk: [Track("tail", "ry", 30, 2.5), Track("fish", "rz", 6, 2)] },
	shnee: { idle: [Track("fin", "rz", 8, 1), Track("head", "ry", 6, 0.5)], talk: [Track("armRight", "rx", 35, 1.6), Track("head", "ry", 10, 0.7), Track("fin", "rz", 10, 1.4)] },
	scoozy: { idle: [Track("antennaLeft", "rz", 12, 1.3), Track("antennaRight", "rz", 12, 1.3, 0.5)], talk: [Track("armLeft", "rz", 20, 2), Track("armRight", "rz", 20, 2, 0.5), Track("antennaLeft", "rz", 18, 2.6)] },
	chug: { idle: [Track("armRight", "rx", 15, 0.6), Track("nug", "py", 0.03, 1.2)], talk: [Track("armLeft", "rz", 25, 1.8), Track("nug", "rz", 5, 1.4)] },

	bossPlunger: {
		walk: [Track("footLeft", "py", 0.25, 1.4), Track("shinLeft", "py", 0.25, 1.4), Track("thighLeft", "py", 0.25, 1.4), Track("footRight", "py", 0.25, 1.4, 0.5), Track("shinRight", "py", 0.25, 1.4, 0.5), Track("thighRight", "py", 0.25, 1.4, 0.5), Track("rim", "rz", 4, 1.4), Track("armLeft", "rz", 18, 1.4), Track("armRight", "rz", 18, 1.4, 0.5), Track("handle", "rz", 6, 1.4)],
		stuck: [Track("handle", "rz", 10, 6), Hold("armLeft", "rz", 35), Hold("armRight", "rz", -35)],
		leap: [Hold("armLeft", "rz", -55), Hold("armRight", "rz", 55)],
		idle: [Track("handle", "rz", 3, 0.5)],
	},
	bossShitty: {
		walk: [Track("armLeft", "rx", 25, 1), Track("armRight", "rx", 25, 1, 0.5), Track("tier2", "ry", 4, 1), Track("head", "rz", 3, 0.7)],
		windup: [Hold("armLeft", "rz", -45), Hold("armRight", "rz", 45), Track("armLeft", "rx", 40, 4), Track("armRight", "rx", 40, 4, 0.5)],
		charge: [Hold("armLeft", "rx", 60), Hold("armRight", "rx", 60)],
		idle: [Track("head", "rz", 3, 0.5)],
	},
	bossEarwax: {
		walk: [Track("body", "py", 0.06, 1.2), Track("crown", "rz", 5, 0.9), Track("antennaLeft", "rz", 15, 2), Track("antennaRight", "rz", 15, 2, 0.5), Track("qtip", "rz", 10, 1)],
		windup: [Track("qtip", "rz", 60, 3), Track("crown", "rz", 8, 3)],
		idle: [Track("crown", "rz", 3, 0.5)],
	},
};

// Euler rotation in the engine's order: Z, then X, then Y.
function Rotate(v, r) {
	let [x, y, z] = v;
	const [cz, sz] = [Math.cos(r.z), Math.sin(r.z)];
	[x, y] = [x * cz - y * sz, x * sz + y * cz];
	const [cx, sx] = [Math.cos(r.x), Math.sin(r.x)];
	[y, z] = [y * cx - z * sx, y * sx + z * cx];
	const [cy, sy] = [Math.cos(r.y), Math.sin(r.y)];
	[x, z] = [x * cy + z * sy, -x * sy + z * cy];
	return [x, y, z];
}

const A = { entities: new Map(), clock: 0, override: new Map() };

// After every build: lists the zone's animatable things.
export function AnimSetup(layout) {
	A.entities = new Map();
	A.override.clear();
	for (const thing of layout.things) {
		if (CLIPS[thing.kind]) A.entities.set(thing.id, { kind: thing.kind, rest: new Map(), last: null, posed: [] });
	}
}

// Forces a clip on one entity until cleared with null (bosses set theirs from their state).
export function SetClip(id, clip) {
	if (clip) A.override.set(id, clip);
	else A.override.delete(id);
}

function Rest(id, entity, part) {
	if (!entity.rest.has(part)) entity.rest.set(part, Jail.PartRest(id, part));
	return entity.rest.get(part);
}

// Poses one entity from the sum of its clip's tracks at the current time.
function PoseEntity(id, entity, tracks) {
	const offsets = new Map();
	for (const [part, channel, amount, hz, phase] of tracks) {
		const o = offsets.get(part) ?? { r: [0, 0, 0], p: [0, 0, 0] };
		offsets.set(part, o);
		if (channel === "spin") o.r[1] += A.clock * amount * 360;
		else {
			const value = amount * Math.sin((A.clock * hz + phase) * Math.PI * 2);
			(channel[0] === "r" ? o.r : o.p)["xyz".indexOf(channel[1])] += value;
		}
	}
	// Parts the previous clip moved but this one doesn't go back to rest.
	for (const part of entity.posed) if (!offsets.has(part)) offsets.set(part, { r: [0, 0, 0], p: [0, 0, 0] });
	entity.posed = [...offsets.keys()];
	const hinges = HINGES[entity.kind] ?? {};
	for (const [part, o] of offsets) {
		const rest = Rest(id, entity, part);
		const rotation = { x: rest.rotation.x + o.r[0] * DEG, y: rest.rotation.y + o.r[1] * DEG, z: rest.rotation.z + o.r[2] * DEG };
		let { x, y, z } = rest.position;
		const hinge = hinges[part];
		if (hinge) {
			const before = Rotate(hinge, rest.rotation);
			const after = Rotate(hinge, rotation);
			x += before[0] - after[0];
			y += before[1] - after[1];
			z += before[2] - after[2];
		}
		Jail.PosePart(id, part, { x: x + o.p[0], y: y + o.p[1], z: z + o.p[2] }, rotation);
	}
	Jail.Repose(id);
}

// Mr Shitty loses his hat once he's hurt badly (the boss calls this again after a rebuild).
export function KnockHat(id) {
	Jail.ScalePart(id, "hat", { x: 0, y: 0, z: 0 });
	Jail.Repose(id);
}

// visible(id) says whether an entity is in the scene; clipFor(id, moving) picks its clip.
export function AnimUpdate(dt, player, visible, clipFor) {
	A.clock += dt;
	const near = [];
	for (const [id, entity] of A.entities) {
		if (!visible(id)) continue;
		const p = Jail.Pos(id);
		const distance = Math.hypot(p.x - player.pos.x, p.z - player.pos.z);
		const moved = entity.last ? Math.hypot(p.x - entity.last.x, p.z - entity.last.z) / Math.max(dt, 0.001) : 0;
		entity.last = p;
		entity.moving = moved > 0.4;
		if (distance < RANGE) near.push([distance, id, entity]);
	}
	near.sort((a, b) => a[0] - b[0]);
	for (const [, id, entity] of near.slice(0, LIMIT)) {
		const clips = CLIPS[entity.kind];
		const name = A.override.get(id) ?? clipFor(id, entity.kind, entity.moving);
		const tracks = clips[name] ?? clips.idle ?? clips.walk;
		PoseEntity(id, entity, tracks);
	}
}
