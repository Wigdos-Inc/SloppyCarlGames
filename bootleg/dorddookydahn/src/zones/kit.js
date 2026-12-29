// Shape helpers for zone layouts and the assembly of a full engine level payload.
// Terrain positions: x/z = centre, y = bottom face (the engine lifts objects by half their height).
import { Rgb } from "../util.js";
import { Img, Aspect } from "../manifest.js";
import { Blueprint, BucketOf, KindOf, PHYSICS, PlayerTemplates, ANIMATIONS, TEXTURES } from "../models.js";
import { PARTICLE_TEMPLATES } from "../fx.js";

// Standard ground: a 2-thick slab whose top sits at y = 2.
export const FLOOR = 2;

function Obj(shape, id, pos, dims, color, o = {}) {
	const object = {
		id,
		shape,
		dimensions: { x: dims[0], y: dims[1], z: dims[2] },
		position: { x: pos[0], y: pos[1], z: pos[2] },
		texture: { base: { id: o.tex ?? "none" }, custom: o.decals ?? [] },
	};
	if (color) object.color = Rgb(color);
	if (o.rot) object.rotation = { x: o.rot[0], y: o.rot[1], z: o.rot[2] };
	if (o.mode) object.mode = o.mode;
	if (o.collision) object.collisionShape = o.collision;
	if (o.opts) object.primitiveOptions = o.opts;
	if (o.scatter) object.detail = { scatter: o.scatter };
	return object;
}

export const Box = (id, pos, dims, color, o) => Obj("cube", id, pos, dims, color, o);
export const Cyl = (id, pos, dims, color, o = {}) => Obj("cylinder", id, pos, dims, color, { collision: "triangle-soup", opts: { complexity: "medium" }, ...o });
export const Ball = (id, pos, dims, color, o = {}) => Obj("sphere", id, pos, dims, color, { opts: { complexity: "medium" }, ...o });
export const Cone = (id, pos, dims, color, o = {}) => Obj("cone", id, pos, dims, color, { opts: { complexity: "medium" }, ...o });
export const Pyramid = (id, pos, dims, color, o) => Obj("pyramid", id, pos, dims, color, o);
export const Ramp = (id, pos, dims, color, o) => Obj("ramp-simple", id, pos, dims, color, o);
export const Torus = (id, pos, dims, color, radius, thickness, o = {}) =>
	Obj("torus", id, pos, dims, color, { opts: { radius, thickness, complexity: "medium" }, collision: "none", ...o });

// A flat board with an image decal on one face ("back" faces -Z viewers, "front" faces +Z viewers).
// Decal scale is the image's width and height in CNU: the image is fitted inside the face, keeping its shape.
export function Sign(id, pos, dims, imageId, color, side = "back") {
	const across = (side === "left" || side === "right" ? dims[2] : dims[0]) * 0.96;
	const height = Math.min(dims[1] * 0.92, across / Aspect(imageId));
	const decal = {
		decalType: "image",
		imagePath: Img(imageId),
		sourceType: "url",
		opacity: 1,
		side,
		localTransform: { position: { x: 0, y: 0, z: 0 }, rotation: 0, scale: { x: height * Aspect(imageId), y: height, z: 1 } },
	};
	return Box(id, pos, dims, color, { decals: [decal] });
}

// A free-standing cut-out picture (an engine sprite plane, fixed in place): its transparent pixels show
// the world behind. `width` is the whole image in CNU; the height follows the image's shape.
export function Flat(id, pos, width, imageId, yaw = 0) {
	return {
		id,
		shape: "plane",
		dimensions: { x: width, y: width / Aspect(imageId), z: 0 },
		position: { x: pos[0], y: pos[1], z: pos[2] },
		rotation: { x: 0, y: yaw, z: 0 },
		collisionShape: "none",
		primitiveOptions: { sprite: { image: { path: Img(imageId), sourceType: "url" }, follow: "none" } },
	};
}

// Gate art is a whole archway on a transparent 1080×607 canvas: the pillars' inner edges sit 468 px
// apart around the centre, the painted ground is at 545 px, and the arch's underside about 300 px above it.
const GATE_ART = { gap: 468, below: 62, pillar: 176, tall: 380, under: 300 };

// A walk-through gate drawn as two cut-outs, `art` + "Front" seen from the side `facing` points to
// (+1 or -1 along the gate's normal) and `art` + "Back" from the other. Invisible pillars and a beam
// match the painted ones. A wall should end at the painted pillars' outer edges, so it can't hide them.
export function Gate(id, x, z, width, axis, art, facing) {
	const px = width / GATE_ART.gap;
	const across = 1080 * px;
	const at = (along, normal) => (axis === "z" ? [x + along, 0, z + normal] : [x + normal, 0, z + along]);
	const yaw = axis === "z" ? 0 : 90;
	const flat = (key, side) => {
		const pos = at(0, side * 0.15);
		pos[1] = FLOOR - GATE_ART.below * px;
		return Flat(`${id}-${key}`, pos, across, `img.sign${art}${key === "front" ? "Front" : "Back"}`, yaw + (side > 0 ? 0 : 180));
	};
	const solid = (key, along, dims, y) => {
		const pos = at(along, 0);
		pos[1] = y;
		return Box(`${id}-${key}`, pos, axis === "z" ? dims : [dims[2], dims[1], dims[0]], null, { mode: "invisible" });
	};
	const pillarAt = width / 2 + (GATE_ART.pillar * px) / 2;
	return [
		flat("front", facing),
		flat("back", -facing),
		solid("pillarA", -pillarAt, [GATE_ART.pillar * px, GATE_ART.tall * px, 1.2], FLOOR),
		solid("pillarB", pillarAt, [GATE_ART.pillar * px, GATE_ART.tall * px, 1.2], FLOOR),
		solid("beam", 0, [width, (GATE_ART.tall - GATE_ART.under) * px, 1.2], FLOOR + GATE_ART.under * px),
	];
}

// A trigger volume over [x1..x2] × [z1..z2], from y upward.
export function Zone(id, x1, z1, x2, z2, y = 0) {
	return { id, type: "custom", start: { x: x1, y, z: z1 }, end: { x: x2, y, z: z2 }, payload: {}, activateOnce: false };
}

// Ground patches that change how the player moves (src/moves.js): sticky wax, dry sand, spilled Chug Juice.
// Each is { kind, x1, z1, x2, z2, top }; these are their thin, visible slabs.
const PATCH_LOOK = { wax: ["#c8961e", "dddWax"], sand: ["#d8b868", "dddSand"], spill: ["#4ab0e8", "none"] };

export function Patches(surfaces) {
	return surfaces.map((s, i) => Box(`patch-${s.kind}-${i}`, [(s.x1 + s.x2) / 2, s.top - 0.04, (s.z1 + s.z2) / 2], [s.x2 - s.x1, 0.06, s.z2 - s.z1], PATCH_LOOK[s.kind][0], { tex: PATCH_LOOK[s.kind][1] }));
}

// Golden Turds for a zone: ids "gturd-<zone>-<n>" (n from 1), one per position.
export function Turds(zone, positions) {
	return positions.map((pos, i) => ({ id: `gturd-${zone}-${i + 1}`, kind: "goldenTurd", pos }));
}

// Whoopee cushions. launch: { up (CNU/s), push (CNU/s), yaw (degrees, 0 = +Z) }. With jump released a launch
// rises about up²/42; held, about up²/24 (measured).
export function Pads(zone, list) {
	return list.map(([pos, up, push = 0, yaw = 0], i) => ({ id: `pad-${zone}-${i}`, kind: "cushion", pos, launch: { up, push, yaw } }));
}

// Four Clog Crates around a spot plus one on top: only a blast (slam, bombs, beam) gets in.
export function Enclosure(prefix, center) {
	const [x, y, z] = center;
	return [[x - 1.6, z], [x + 1.6, z], [x, z - 1.6], [x, z + 1.6]].map(([cx, cz], i) => ({ id: `${prefix}-${i}`, kind: "crate", pos: [cx, y, cz] })).concat({ id: `${prefix}-top`, kind: "crate", pos: [x, y + 1.6, z] });
}

// A Poop Tube (E2): ride it to the plaza, or from the plaza to any zone already visited.
export function Tube(pos, yaw = 0) {
	return { id: "tube", kind: "tube", pos, yaw, use: "tube" };
}

// Pool sizes every zone gets for the team's weapons.
const HERO_POOLS = { bolt: 9, bigBolt: 2, bomb: 3 };

// After Dark: a night sky, and the world's colours dimmed toward blue (the engine has no lighting).
// Lamps, glows and signs keep their colour so they read in the dark.
const NIGHT_SKY = ["#2a2050", "#120c2a", "#05040f"];
const BRIGHT = /bulb|glow|sign|lamp|light/;

function Night(object) {
	if (!object.color || BRIGHT.test(object.id)) return object;
	const c = object.color;
	return { ...object, color: { r: c.r * 0.38, g: c.g * 0.42, b: c.b * 0.62, a: c.a } };
}

// Lists every pooled projectile id for a layout: { kind: [ids] }.
export function PoolIds(layout) {
	const pools = { ...HERO_POOLS, ...layout.pools };
	return Object.fromEntries(Object.entries(pools).map(([kind, count]) => [kind, Array.from({ length: count }, (_, i) => `${kind}-${i}`)]));
}

// Entities are placed relative to a surface's top centre (the engine rejects a null surface), so every
// zone gets this hidden 1-CNU cube whose top centre is world (0, 0, 0): offsets from it are absolute.
const ORIGIN = Box("origin", [0, -1, 0], [1, 1, 1], null, { mode: "invisible", collision: "none" });

// Builds the engine payload. `runtime` carries what changed since the zone was entered; `spawn` is {pos, yaw}.
// who: { character, look (cosmetics), night }.
export function Payload(layout, runtime, spawn, who) {
	const { character, look, night } = who;
	const under = layout.deathY + 3;
	const placements = [];
	const kinds = new Set();

	const place = (id, kind, pos, yaw) => {
		kinds.add(kind);
		placements.push({
			id,
			type: KindOf(kind).type,
			blueprintId: `bp.${kind}`,
			spawnSurfaceId: "origin",
			rootTransform: { position: { x: pos[0], y: pos[1], z: pos[2] }, rotation: { x: 0, y: yaw ?? 0, z: 0 }, scale: { x: 1, y: 1, z: 1 } },
			movement: {
				start: { x: pos[0], y: pos[1], z: pos[2] },
				end: { x: pos[0], y: pos[1], z: pos[2] },
				speed: 0,
				repeat: false,
				backAndForth: false,
				physics: PHYSICS[KindOf(kind).physics],
			},
		});
	};

	for (const thing of layout.things) {
		if (runtime.gone.has(thing.id)) continue;
		const pos = runtime.pos.get(thing.id) ?? thing.pos;
		const parked = thing.hidden && !runtime.revealed.has(thing.id);
		place(thing.id, thing.kind, parked ? [thing.pos[0], under, thing.pos[2]] : pos, thing.yaw);
	}
	for (const [kind, ids] of Object.entries(PoolIds(layout))) {
		ids.forEach((id, i) => place(id, kind, [2 + i, under, 2], 0));
	}

	const entityBlueprints = { enemies: [], npcs: [], collectibles: [], projectiles: [], entities: [] };
	for (const kind of kinds) entityBlueprints[BucketOf(kind)].push(Blueprint(kind));

	return {
		id: layout.id,
		title: layout.id,
		meta: { levelId: "poopland", stageId: layout.id },
		world: {
			dimensions: { x: layout.size[0], y: layout.size[1], z: layout.size[2] },
			deathBarrierY: layout.deathY,
			water: layout.water ? { topY: layout.water.topY, tint: Rgb(night ? "#05101a" : layout.water.tint) } : { topY: null, tint: Rgb("#08202e") },
			skybox: { mode: "gradient", color: (night ? NIGHT_SKY : layout.sky).map((hex) => Rgb(hex)) },
			textureScale: 1,
			scatterScale: 1,
		},
		camera: {
			activeSet: "custom",
			situations: { slowMovement: "orbitCam" },
			orbitCam: { distance: { min: 3, default: 7, max: 14 }, heightOffset: 1.6, aimHeight: 1.1, pitchLimit: { top: 70, bottom: 45 }, addons: [{ id: "blockerFade" }] },
			levelOpening: { startPosition: { x: spawn.pos[0], y: spawn.pos[1] + 12, z: spawn.pos[2] - 12 } },
		},
		terrain: { objects: [ORIGIN, ...(night ? layout.terrain.map(Night) : layout.terrain)], triggers: layout.triggers },
		obstacles: layout.obstacles ?? [],
		entities: placements,
		entityBlueprints,
		templates: { playerCharacters: PlayerTemplates(look), textures: TEXTURES, particles: PARTICLE_TEMPLATES },
		player: {
			character,
			spawnSurfaceId: null,
			rootTransform: { position: { x: spawn.pos[0], y: spawn.pos[1], z: spawn.pos[2] }, rotation: { x: 0, y: spawn.yaw, z: 0 }, scale: { x: 1, y: 1, z: 1 } },
			animations: ANIMATIONS[character],
			customEvents: { Lifetime: ["despawn"] },
		},
	};
}
