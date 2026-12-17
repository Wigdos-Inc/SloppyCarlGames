// Primitive models for every character, foe and prop, plus the trio's animation sets.
// Sizes are CNU, rotations degrees. Models face +Z; +X is the model's right.
import { Rgb } from "./util.js";
import { MOVEMENT } from "./team.js";

const ROUND = new Set(["sphere", "cylinder", "cone", "capsule", "torus"]);

// One model part. anchor = point on this part, attach = point on the parent it sits on.
function P(id, parentId, shape, d, o = {}) {
	const part = {
		id,
		parentId,
		shape,
		dimensions: { x: d[0], y: d[1], z: d[2] },
		anchorPoint: o.anchor ?? "center",
		attachmentPoint: o.attach ?? "center",
		localPosition: { x: o.at?.[0] ?? 0, y: o.at?.[1] ?? 0, z: o.at?.[2] ?? 0 },
		localRotation: { x: o.rot?.[0] ?? 0, y: o.rot?.[1] ?? 0, z: o.rot?.[2] ?? 0 },
		localScale: { x: 1, y: 1, z: 1 },
		pivot: { x: 0, y: o.hinge ? d[1] / 2 : 0, z: 0 },
		primitiveOptions: o.opts ?? (ROUND.has(shape) ? { complexity: o.detail ?? "low" } : {}),
		texture: { base: { id: o.tex ?? "none" }, custom: [] },
		addsToBounds: o.bounds ?? true,
	};
	if (o.color) part.color = Rgb(o.color, o.alpha ?? 1);
	return part;
}

// Two white eyes with pupils on a parent's front face.
function Eyes(parent, size, spread, y, sink, o = {}) {
	const pupil = o.pupil ?? 0.5;
	return [
		P(`${parent}EyeL`, parent, "sphere", [size, size * (o.tall ?? 1.1), size * 0.5], { attach: "front", at: [-spread, y, -sink], color: o.white ?? "#ffffff", bounds: false }),
		P(`${parent}EyeR`, parent, "sphere", [size, size * (o.tall ?? 1.1), size * 0.5], { attach: "front", at: [spread, y, -sink], color: o.white ?? "#ffffff", bounds: false }),
		P(`${parent}PupilL`, `${parent}EyeL`, "sphere", [size * pupil, size * pupil, size * 0.3], { attach: "front", color: o.iris ?? "#111111", bounds: false }),
		P(`${parent}PupilR`, `${parent}EyeR`, "sphere", [size * pupil, size * pupil, size * 0.3], { attach: "front", color: o.iris ?? "#111111", bounds: false }),
	];
}

// ── The trio ──────────────────────────────────────────────────────────────

const DORD = [
	P("hips", "root", "cube", [0.8, 0.22, 0.5], { anchor: "bottom", at: [0, 0.5, 0], color: "#5a4030" }),
	P("legLeft", "hips", "cube", [0.3, 0.38, 0.34], { hinge: true, anchor: "top", attach: "bottom", at: [-0.2, 0, 0], color: "#5a4030" }),
	P("legRight", "hips", "cube", [0.3, 0.38, 0.34], { hinge: true, anchor: "top", attach: "bottom", at: [0.2, 0, 0], color: "#5a4030" }),
	P("bootLeft", "legLeft", "cube", [0.34, 0.14, 0.46], { anchor: "top", attach: "bottom", at: [0, 0, 0.06], color: "#6a3a1a" }),
	P("bootRight", "legRight", "cube", [0.34, 0.14, 0.46], { anchor: "top", attach: "bottom", at: [0, 0, 0.06], color: "#6a3a1a" }),
	P("torso", "hips", "cube", [0.86, 0.56, 0.56], { anchor: "bottom", attach: "top", color: "#9e2b25" }),
	P("strapLeft", "torso", "cube", [0.09, 0.57, 0.58], { at: [-0.22, 0, 0], color: "#5a3a22", bounds: false }),
	P("strapRight", "torso", "cube", [0.09, 0.57, 0.58], { at: [0.22, 0, 0], color: "#5a3a22", bounds: false }),
	P("head", "torso", "sphere", [0.52, 0.48, 0.5], { anchor: "bottom", attach: "top", at: [0, -0.04, 0.02], color: "#c9c44a", detail: "medium" }),
	P("beard", "head", "sphere", [0.5, 0.26, 0.36], { attach: "bottom", at: [0, 0.06, 0.07], color: "#2a2018" }),
	P("nose", "head", "sphere", [0.17, 0.15, 0.15], { attach: "front", at: [0, -0.03, -0.02], color: "#e0763a", bounds: false }),
	P("stache", "head", "cube", [0.36, 0.08, 0.1], { attach: "front", at: [0, -0.11, -0.04], color: "#2a2018", bounds: false }),
	P("tuskLeft", "head", "cone", [0.05, 0.1, 0.05], { attach: "front", at: [-0.1, -0.17, -0.06], color: "#f2ecd8", bounds: false }),
	P("tuskRight", "head", "cone", [0.05, 0.1, 0.05], { attach: "front", at: [0.1, -0.17, -0.06], color: "#f2ecd8", bounds: false }),
	...Eyes("head", 0.11, 0.11, 0.07, 0.03),
	P("browLeft", "head", "cube", [0.14, 0.04, 0.05], { attach: "front", at: [-0.11, 0.15, -0.04], rot: [0, 0, -15], color: "#2a2018", bounds: false }),
	P("browRight", "head", "cube", [0.14, 0.04, 0.05], { attach: "front", at: [0.11, 0.15, -0.04], rot: [0, 0, 15], color: "#2a2018", bounds: false }),
	P("earLeft", "head", "cone", [0.12, 0.26, 0.1], { anchor: "bottom", attach: "left", at: [0.02, 0.04, 0], rot: [0, 0, 70], color: "#c9c44a", bounds: false }),
	P("earRight", "head", "cone", [0.12, 0.26, 0.1], { anchor: "bottom", attach: "right", at: [-0.02, 0.04, 0], rot: [0, 0, -70], color: "#c9c44a", bounds: false }),
	P("cap", "head", "cylinder", [0.54, 0.14, 0.54], { anchor: "bottom", attach: "top", at: [0, -0.1, 0], color: "#a3261f", bounds: false }),
	P("capBand", "cap", "cylinder", [0.56, 0.05, 0.56], { anchor: "bottom", attach: "bottom", color: "#222222", bounds: false }),
	P("brim", "cap", "cube", [0.36, 0.04, 0.22], { anchor: "back", attach: "front", at: [0, -0.05, -0.04], color: "#222222", bounds: false }),
	P("badge", "cap", "sphere", [0.11, 0.11, 0.04], { attach: "front", at: [0, 0.01, -0.01], color: "#e8c35a", bounds: false }),
	P("armLeft", "torso", "cube", [0.24, 0.46, 0.26], { hinge: true, anchor: "top", attach: "left", at: [-0.12, 0.27, 0], color: "#c9c44a" }),
	P("armRight", "torso", "cube", [0.24, 0.46, 0.26], { hinge: true, anchor: "top", attach: "right", at: [0.12, 0.27, 0], color: "#c9c44a" }),
	P("gloveLeft", "armLeft", "cube", [0.27, 0.2, 0.29], { anchor: "top", attach: "bottom", color: "#eeeeee" }),
	P("gloveRight", "armRight", "cube", [0.27, 0.2, 0.29], { anchor: "top", attach: "bottom", color: "#eeeeee" }),
	P("wrench", "gloveRight", "cube", [0.08, 0.62, 0.08], { anchor: "top", attach: "bottom", at: [0, 0.05, 0.08], color: "#8a8a92", bounds: false }),
	P("wrenchJaw", "wrench", "cube", [0.22, 0.09, 0.1], { anchor: "top", attach: "top", at: [0, -0.06, 0], color: "#8a8a92", bounds: false }),
	P("plungerCup", "wrench", "cylinder", [0.3, 0.16, 0.3], { anchor: "top", attach: "bottom", color: "#b02a22", bounds: false }),
];

const DOOKY = [
	P("hips", "root", "cube", [0.4, 0.16, 0.24], { anchor: "bottom", at: [0, 0.82, 0], color: "#a8582a" }),
	P("legLeft", "hips", "cube", [0.15, 0.7, 0.17], { hinge: true, anchor: "top", attach: "bottom", at: [-0.1, 0, 0], tex: "dddStripes" }),
	P("legRight", "hips", "cube", [0.15, 0.7, 0.17], { hinge: true, anchor: "top", attach: "bottom", at: [0.1, 0, 0], tex: "dddStripes" }),
	P("patchLeft", "legLeft", "sphere", [0.12, 0.12, 0.04], { attach: "front", at: [0, -0.05, 0], color: "#6a5a4a", bounds: false }),
	P("patchRight", "legRight", "sphere", [0.12, 0.12, 0.04], { attach: "front", at: [0, -0.05, 0], color: "#6a5a4a", bounds: false }),
	P("bootLeft", "legLeft", "cube", [0.19, 0.12, 0.3], { anchor: "top", attach: "bottom", at: [0, 0, 0.05], color: "#6a4a2a" }),
	P("bootRight", "legRight", "cube", [0.19, 0.12, 0.3], { anchor: "top", attach: "bottom", at: [0, 0, 0.05], color: "#6a4a2a" }),
	P("torso", "hips", "cube", [0.38, 0.52, 0.22], { anchor: "bottom", attach: "top", color: "#3a3a44" }),
	P("strapLeft", "torso", "cube", [0.05, 0.53, 0.24], { at: [-0.09, 0, 0], color: "#6a3a22", bounds: false }),
	P("strapRight", "torso", "cube", [0.05, 0.53, 0.24], { at: [0.09, 0, 0], color: "#6a3a22", bounds: false }),
	P("neck", "torso", "cylinder", [0.1, 0.1, 0.1], { anchor: "bottom", attach: "top", color: "#e8b89a" }),
	P("head", "neck", "sphere", [0.36, 0.42, 0.36], { anchor: "bottom", attach: "top", at: [0, -0.02, 0], color: "#e8b89a", detail: "medium" }),
	P("nose", "head", "sphere", [0.12, 0.13, 0.2], { attach: "front", at: [0, -0.02, 0.02], color: "#e6a08a", bounds: false }),
	P("stache", "head", "cube", [0.24, 0.05, 0.07], { attach: "front", at: [0, -0.1, -0.02], color: "#c8c8c8", bounds: false }),
	P("mouth", "head", "cube", [0.16, 0.05, 0.04], { attach: "front", at: [0, -0.15, -0.04], color: "#6a1a1a", bounds: false }),
	...Eyes("head", 0.09, 0.08, 0.05, 0.02),
	P("earLeft", "head", "cone", [0.1, 0.38, 0.07], { anchor: "bottom", attach: "left", at: [0.02, 0.03, 0], rot: [0, 0, 62], color: "#e8b89a", bounds: false }),
	P("earRight", "head", "cone", [0.1, 0.38, 0.07], { anchor: "bottom", attach: "right", at: [-0.02, 0.03, 0], rot: [0, 0, -62], color: "#e8b89a", bounds: false }),
	P("cap", "head", "cylinder", [0.4, 0.13, 0.4], { anchor: "bottom", attach: "top", at: [0, -0.08, 0], color: "#1f2a48", bounds: false }),
	P("brim", "cap", "cube", [0.28, 0.035, 0.18], { anchor: "back", attach: "front", at: [0, -0.05, -0.03], color: "#111111", bounds: false }),
	P("badge", "cap", "sphere", [0.09, 0.09, 0.03], { attach: "front", color: "#e8c35a", bounds: false }),
	P("armLeft", "torso", "cube", [0.1, 0.62, 0.11], { hinge: true, anchor: "top", attach: "left", at: [-0.05, 0.26, 0], color: "#e8b89a" }),
	P("armRight", "torso", "cube", [0.1, 0.62, 0.11], { hinge: true, anchor: "top", attach: "right", at: [0.05, 0.26, 0], color: "#e8b89a" }),
	P("gloveLeft", "armLeft", "cube", [0.14, 0.15, 0.16], { anchor: "top", attach: "bottom", color: "#e8e2d0" }),
	P("gloveRight", "armRight", "cube", [0.14, 0.15, 0.16], { anchor: "top", attach: "bottom", color: "#e8e2d0" }),
	P("remote", "gloveRight", "cube", [0.08, 0.16, 0.05], { attach: "front", at: [0, 0, 0.02], color: "#555555", bounds: false }),
	P("antenna", "remote", "cylinder", [0.015, 0.14, 0.015], { anchor: "bottom", attach: "top", color: "#888888", bounds: false }),
	P("remoteLight", "antenna", "sphere", [0.04, 0.04, 0.04], { attach: "top", color: "#ff3030", bounds: false }),
];

const DAHN = [
	P("torso", "root", "sphere", [0.62, 0.52, 0.52], { anchor: "bottom", at: [0, 0.3, 0], color: "#4f8fd0", detail: "medium" }),
	P("belly", "torso", "sphere", [0.44, 0.38, 0.12], { attach: "front", at: [0, -0.04, -0.05], color: "#9cc8ec", bounds: false }),
	P("legLeft", "torso", "cube", [0.17, 0.24, 0.19], { hinge: true, anchor: "top", attach: "bottom", at: [-0.14, 0.04, 0], color: "#4f8fd0" }),
	P("legRight", "torso", "cube", [0.17, 0.24, 0.19], { hinge: true, anchor: "top", attach: "bottom", at: [0.14, 0.04, 0], color: "#4f8fd0" }),
	P("footLeft", "legLeft", "cube", [0.2, 0.08, 0.27], { anchor: "top", attach: "bottom", at: [0, 0, 0.04], color: "#4a84c4" }),
	P("footRight", "legRight", "cube", [0.2, 0.08, 0.27], { anchor: "top", attach: "bottom", at: [0, 0, 0.04], color: "#4a84c4" }),
	P("head", "torso", "sphere", [0.62, 0.54, 0.56], { anchor: "bottom", attach: "top", at: [0, -0.08, 0.02], color: "#57a0de", detail: "medium" }),
	...Eyes("head", 0.17, 0.12, 0.05, 0.06, { iris: "#6a9a2a", pupil: 0.6 }),
	P("nose", "head", "sphere", [0.08, 0.06, 0.05], { attach: "front", at: [0, -0.04, -0.02], color: "#9a7ad0", bounds: false }),
	P("mouth", "head", "cube", [0.28, 0.09, 0.05], { attach: "front", at: [0, -0.15, -0.07], color: "#5a1a1a", bounds: false }),
	P("teeth", "mouth", "cube", [0.26, 0.03, 0.02], { attach: "front", at: [0, 0.02, 0], color: "#ffffff", bounds: false }),
	P("earLeft", "head", "cone", [0.2, 0.42, 0.07], { anchor: "bottom", attach: "left", at: [0.03, 0.04, 0], rot: [0, 0, 72], color: "#57a0de", bounds: false }),
	P("earRight", "head", "cone", [0.2, 0.42, 0.07], { anchor: "bottom", attach: "right", at: [-0.03, 0.04, 0], rot: [0, 0, -72], color: "#57a0de", bounds: false }),
	P("tuft", "head", "cone", [0.1, 0.14, 0.1], { anchor: "bottom", attach: "top", at: [0, -0.02, 0], color: "#3f80c0", bounds: false }),
	P("armLeft", "torso", "cube", [0.13, 0.36, 0.13], { hinge: true, anchor: "top", attach: "left", at: [-0.03, 0.18, 0], color: "#4f8fd0" }),
	P("armRight", "torso", "cube", [0.13, 0.36, 0.13], { hinge: true, anchor: "top", attach: "right", at: [0.03, 0.18, 0], color: "#4f8fd0" }),
	P("handLeft", "armLeft", "sphere", [0.14, 0.13, 0.14], { anchor: "top", attach: "bottom", color: "#4a84c4" }),
	P("handRight", "armRight", "sphere", [0.14, 0.13, 0.14], { anchor: "top", attach: "bottom", color: "#4a84c4" }),
	P("pistol", "handRight", "cube", [0.09, 0.12, 0.26], { attach: "front", at: [0, 0, 0.05], color: "#4a5a4a", bounds: false }),
	P("barrel", "pistol", "cube", [0.06, 0.06, 0.16], { anchor: "back", attach: "front", color: "#2a3a2a", bounds: false }),
	P("core", "pistol", "sphere", [0.08, 0.08, 0.08], { attach: "top", tex: "energy-core", color: "#6affd0", bounds: false }),
];

// ── Animation sets (offsets from rest pose; rotations in degrees) ─────────

function Swing(part, axis, amount) {
	const at = (sign) => ({ rotation: { x: 0, y: 0, z: 0, [axis]: amount * sign } });
	return {
		[part]: {
			transform: {
				keyframes: [
					{ time: 0, value: at(1) },
					{ time: 0.5, value: at(-1), easing: "easeInOut" },
					{ time: 1, value: at(1), easing: "easeInOut" },
				],
			},
		},
	};
}

function Bob(part, height) {
	return {
		[part]: {
			transform: {
				keyframes: [
					{ time: 0, value: { position: { x: 0, y: 0, z: 0 } } },
					{ time: 0.5, value: { position: { x: 0, y: height, z: 0 } }, easing: "easeInOut" },
					{ time: 1, value: { position: { x: 0, y: 0, z: 0 } }, easing: "easeInOut" },
				],
			},
		},
	};
}

function Hold(part, rotation) {
	const value = { rotation: { x: rotation[0], y: rotation[1], z: rotation[2] } };
	return { [part]: { transform: { keyframes: [{ time: 0, value }, { time: 1, value }] } } };
}

// A one-shot pose through keyframes: [[time, {part: [rx, ry, rz]}], ...]. Parts not listed stay at rest.
function Pose(duration, frames) {
	const parts = {};
	for (const id of new Set(frames.flatMap(([, pose]) => Object.keys(pose)))) {
		parts[id] = {
			transform: {
				keyframes: frames.map(([time, pose], i) => {
					const r = pose[id] ?? [0, 0, 0];
					return { time, value: { rotation: { x: r[0], y: r[1], z: r[2] } }, ...(i > 0 ? { easing: "easeOut" } : {}) };
				}),
			},
		};
	}
	return { duration, loop: false, parts };
}

// Run cycle length, leg swing and arm swing per character; `body` is the part that bobs.
// Attack, Special, Victory and TagIn are played on demand by the game (JB-6).
function Animations(cycle, legs, arms, body, moves) {
	return {
		Idle: { duration: 2.4, loop: true, parts: { ...Bob(body, 0.025), ...Swing("armLeft", "z", 4), ...Swing("armRight", "z", -4) } },
		Running: {
			duration: cycle,
			loop: true,
			parts: { ...Swing("legLeft", "x", legs), ...Swing("legRight", "x", -legs), ...Swing("armLeft", "x", -arms), ...Swing("armRight", "x", arms), ...Bob(body, 0.05) },
		},
		Stopping: { duration: 0.3, loop: false, parts: { ...Hold("legLeft", [-15, 0, 0]), ...Hold("legRight", [10, 0, 0]) } },
		Sliding: { duration: 0.3, loop: false, parts: { ...Hold("armLeft", [0, 0, -50]), ...Hold("armRight", [0, 0, 50]) } },
		Jumping: { duration: 0.3, loop: false, parts: { ...Hold("legLeft", [-30, 0, 0]), ...Hold("legRight", [20, 0, 0]), ...Hold("armLeft", [0, 0, -40]), ...Hold("armRight", [0, 0, 40]) } },
		Falling: { duration: 0.6, loop: true, parts: { ...Swing("legLeft", "x", 12), ...Swing("legRight", "x", -12), ...Hold("armLeft", [0, 0, -65]), ...Hold("armRight", [0, 0, 65]) } },
		Dead: { duration: 0.2, loop: false, parts: { ...Hold("armLeft", [0, 0, -80]), ...Hold("armRight", [0, 0, 80]) } },
		Victory: Pose(0.5, [[0, { armLeft: [0, 0, -60], armRight: [0, 0, 60] }], [0.6, { armLeft: [0, 0, -165], armRight: [0, 0, 165], legLeft: [-10, 0, 0] }], [1, { armLeft: [0, 0, -155], armRight: [0, 0, 155] }]]),
		TagIn: Pose(0.45, [[0, { armLeft: [0, 0, -100], armRight: [0, 0, 100], legLeft: [-25, 0, 0], legRight: [20, 0, 0] }], [1, { armLeft: [0, 0, -40], armRight: [0, 0, 40] }]]),
		...moves,
	};
}

export const ANIMATIONS = {
	dord: Animations(0.62, 32, 28, "torso", {
		Attack: Pose(0.32, [[0, { armRight: [-150, 0, 0], armLeft: [20, 0, 0] }], [0.45, { armRight: [-20, 0, 0], armLeft: [-10, 0, 0] }], [1, { armRight: [-10, 0, 0] }]]),
		Special: Pose(0.4, [[0, { armLeft: [-165, 0, 0], armRight: [-165, 0, 0] }], [0.5, { armLeft: [-170, 0, 0], armRight: [-170, 0, 0] }], [1, { armLeft: [-30, 0, 0], armRight: [-30, 0, 0] }]]),
	}),
	dooky: Animations(0.72, 38, 30, "torso", {
		Attack: Pose(0.3, [[0, { armRight: [-20, 0, 0] }], [0.5, { armRight: [-75, 0, 0], legLeft: [-15, 0, 0] }], [1, { armRight: [-45, 0, 0] }]]),
		Special: Pose(0.35, [[0, { armRight: [-120, 0, 0] }], [0.4, { armRight: [-170, 0, 0] }], [1, { armRight: [-160, 0, 0] }]]),
	}),
	dahn: Animations(0.42, 40, 34, "torso", {
		Attack: Pose(0.2, [[0, { armRight: [-90, 0, 0] }], [1, { armRight: [-80, 0, 0] }]]),
		Special: Pose(0.35, [[0, { armLeft: [-80, 0, 0], armRight: [-90, 0, 0] }], [1, { armLeft: [-90, 0, 0], armRight: [-95, 0, 0] }]]),
	}),
	burt: Animations(0.6, 30, 26, "strap", {
		Attack: Pose(0.34, [[0, { armRight: [0, 0, 120] }], [0.5, { armRight: [-60, 0, -30] }], [1, { armRight: [-20, 0, 0] }]]),
		Special: Pose(0.4, [[0, { armLeft: [0, 0, -40], armRight: [0, 0, 40] }], [1, { armLeft: [-70, 0, 30], armRight: [-70, 0, -30] }]]),
	}),
};

const PLAYER_PHYSICS = { gravity: true, buoyancy: true, resistance: true, correction: true, collision: true };

// ── Cosmetics (gift shop): hats replace a character's cap, recolours swap part colours ──

const CAPS = { dord: ["cap", "capBand", "brim", "badge"], dooky: ["cap", "brim", "badge"], dahn: ["tuft"], burt: [] };

const HATS = {
	hatParty: [P("hat", "head", "cone", [0.34, 0.5, 0.34], { anchor: "bottom", attach: "top", at: [0, -0.06, 0], color: "#e84ab0", bounds: false }), P("hatPom", "hat", "sphere", [0.12, 0.12, 0.12], { attach: "top", color: "#f2e64a", bounds: false })],
	hatCrown: [P("hat", "head", "cylinder", [0.42, 0.2, 0.42], { anchor: "bottom", attach: "top", at: [0, -0.06, 0], color: "#f2c94c", bounds: false }), P("hatCup", "hat", "sphere", [0.24, 0.18, 0.24], { anchor: "bottom", attach: "top", color: "#c0392b", bounds: false }), P("hatKnob", "hatCup", "cylinder", [0.06, 0.2, 0.06], { anchor: "bottom", attach: "top", color: "#8a5a2a", bounds: false })],
	hatTop: [P("hat", "head", "cylinder", [0.32, 0.46, 0.32], { anchor: "bottom", attach: "top", at: [0, -0.06, 0], color: "#1a1a1a", bounds: false }), P("hatBrim", "hat", "cylinder", [0.5, 0.04, 0.5], { anchor: "bottom", attach: "bottom", color: "#1a1a1a", bounds: false }), P("hatBand", "hat", "cylinder", [0.33, 0.07, 0.33], { anchor: "bottom", attach: "bottom", at: [0, 0.04, 0], color: "#c0392b", bounds: false })],
	hatPropeller: [P("hat", "head", "sphere", [0.4, 0.2, 0.4], { anchor: "bottom", attach: "top", at: [0, -0.1, 0], tex: "dddCheck", color: "#f2e6c8", bounds: false }), P("hatStem", "hat", "cylinder", [0.03, 0.12, 0.03], { anchor: "bottom", attach: "top", color: "#888888", bounds: false }), P("hatBlade", "hatStem", "cube", [0.5, 0.02, 0.08], { attach: "top", color: "#e84a4a", bounds: false })],
	hatFishbowl: [P("hat", "head", "sphere", [0.85, 0.8, 0.85], { color: "#bfe8ff", alpha: 0.35, bounds: false }), P("hatRing", "head", "cylinder", [0.7, 0.06, 0.7], { attach: "bottom", at: [0, 0.08, 0], color: "#c8c8d0", bounds: false })],
	hatAntenna: [P("hat", "head", "cylinder", [0.03, 0.4, 0.03], { anchor: "bottom", attach: "top", at: [-0.12, -0.04, 0], rot: [0, 0, 15], color: "#3f80c0", bounds: false }), P("hatBobble", "hat", "sphere", [0.12, 0.12, 0.12], { attach: "top", color: "#f2e64a", bounds: false }), P("hatB", "head", "cylinder", [0.03, 0.4, 0.03], { anchor: "bottom", attach: "top", at: [0.12, -0.04, 0], rot: [0, 0, -15], color: "#3f80c0", bounds: false }), P("hatBobbleB", "hatB", "sphere", [0.12, 0.12, 0.12], { attach: "top", color: "#e84ab0", bounds: false })],
	hatHard: [P("hat", "strap", "sphere", [0.5, 0.26, 0.3], { anchor: "bottom", attach: "top", at: [0, -0.04, 0], color: "#f2c020", bounds: false }), P("hatLip", "hat", "cylinder", [0.56, 0.03, 0.36], { anchor: "bottom", attach: "bottom", color: "#f2c020", bounds: false })],
};

const RECOLORS = {
	dordGold: { torso: "#e8b93a", hips: "#b8862a", legLeft: "#b8862a", legRight: "#b8862a" },
	dookyNight: { torso: "#1a1a2a", hips: "#2a2a3a", strapLeft: "#c8c8d0", strapRight: "#c8c8d0" },
	dahnPink: { torso: "#e88ac8", head: "#f09ad0", earLeft: "#f09ad0", earRight: "#f09ad0", armLeft: "#e88ac8", armRight: "#e88ac8", legLeft: "#e88ac8", legRight: "#e88ac8" },
	burtHiVis: { strap: "#ff8a1a", loop: "#e8e84a" },
	golden: { torso: "#f2c94c", hips: "#d8a82a", strap: "#f2c94c", head: "#f6d870" },
	ghost: { torso: "#bfe8ff", hips: "#9ad0f0", strap: "#bfe8ff", legLeft: "#9ad0f0", legRight: "#9ad0f0" },
};

function Dress(id, parts, look) {
	const hat = look.hat[id];
	const recolor = RECOLORS[look.color[id]] ?? {};
	const dressed = (hat ? parts.filter((part) => !CAPS[id].includes(part.id)) : parts).map((part) => (recolor[part.id] ? { ...part, color: Rgb(recolor[part.id]) } : part));
	return hat ? [...dressed, ...HATS[hat]] : dressed;
}

const TEAM_MODELS = { dord: ["Dord", () => DORD], dooky: ["Dooky", () => DOOKY], dahn: ["Dahn", () => DAHN], burt: ["Burt ist Gurt", () => BurtParts(true)] };

// Engine player templates for the team (level `templates.playerCharacters`), dressed in their cosmetics.
// look: { hat: {id: hatId|null}, color: {id: recolourId|null} }
export function PlayerTemplates(look) {
	return Object.fromEntries(
		Object.entries(TEAM_MODELS).map(([id, [name, parts]]) => [
			id,
			{
				name,
				meta: { ...MOVEMENT[id], stoppingThresholdRatio: 0.35, underwaterAirControl: 0.5, airFloatiness: 1, waterFloatiness: 1 },
				physics: PLAYER_PHYSICS,
				collisionOverride: { physics: "capsule", hurtbox: "sphere", hitbox: "sphere" },
				model: { parts: Dress(id, parts(), look) },
			},
		]),
	);
}

// Procedural textures the models and zones share (level `templates.textures`).
export const TEXTURES = {
	dddStripes: { pattern: "stripes", size: 64, density: 6, speckSize: 0.5, primary: Rgb("#b5642e"), secondary: Rgb("#7a3a1a") },
	dddCobble: { pattern: "tiles", size: 64, density: 1, speckSize: 0.5, primary: Rgb("#b8a890"), secondary: Rgb("#8a7a68") },
	dddSand: { pattern: "noise", size: 64, density: 1, speckSize: 0.4, primary: Rgb("#ecd9a0"), secondary: Rgb("#d8c080") },
	dddWax: { pattern: "noise", size: 64, density: 1, speckSize: 0.5, primary: Rgb("#c8961e"), secondary: Rgb("#8a6410") },
	dddPoop: { pattern: "noise", size: 64, density: 1, speckSize: 0.6, primary: Rgb("#6b4423"), secondary: Rgb("#4a2c14") },
	dddCheck: { pattern: "tiles", size: 64, density: 2, speckSize: 0.5, primary: Rgb("#f2e6c8"), secondary: Rgb("#c83a3a") },
};

// ── NPCs ─────────────────────────────────────────────────────────────────

// Burt ist Gurt. As a playable character his limbs swing from their hinges (the engine animates players).
function BurtParts(player) {
	const limb = { hinge: player };
	return [
		P("legLeft", "root", "cube", [0.14, 0.5, 0.14], { ...limb, anchor: "bottom", at: [-0.15, 0.12, 0], color: "#2a2a30" }),
		P("legRight", "root", "cube", [0.14, 0.5, 0.14], { ...limb, anchor: "bottom", at: [0.15, 0.12, 0], color: "#2a2a30" }),
		P("shoeLeft", "legLeft", "cube", [0.22, 0.12, 0.32], { anchor: "top", attach: "bottom", at: [0, 0, 0.04], color: "#d8c8a8" }),
		P("shoeRight", "legRight", "cube", [0.22, 0.12, 0.32], { anchor: "top", attach: "bottom", at: [0, 0, 0.04], color: "#d8c8a8" }),
		P("strap", "root", "cube", [0.42, 1.5, 0.12], { anchor: "bottom", at: [0, 0.6, 0], color: "#6d6d68" }),
		P("loop", "strap", "cube", [0.9, 0.16, 0.5], { at: [0, -0.2, 0.15], color: "#3a3f52", bounds: false }),
		P("buckle", "strap", "cube", [0.56, 0.34, 0.18], { at: [0, -0.35, 0.02], color: "#c8c8cc" }),
		P("latch", "buckle", "cube", [0.2, 0.12, 0.06], { attach: "front", color: "#8a8a90" }),
		...Eyes("strap", 0.14, 0.09, 0.45, 0.0),
		P("mouth", "strap", "cube", [0.18, 0.06, 0.03], { attach: "front", at: [0, 0.25, 0], color: "#bb3333", bounds: false }),
		P("armLeft", "strap", "cylinder", [0.07, 0.45, 0.07], { ...limb, anchor: "top", attach: "left", at: [-0.03, 0.1, 0], rot: [0, 0, 25], color: "#2a2a30" }),
		P("armRight", "strap", "cylinder", [0.07, 0.45, 0.07], { ...limb, anchor: "top", attach: "right", at: [0.03, 0.1, 0], rot: [0, 0, -25], color: "#2a2a30" }),
		P("handLeft", "armLeft", "sphere", [0.14, 0.14, 0.14], { anchor: "top", attach: "bottom", color: "#f2f2f2" }),
		P("handRight", "armRight", "sphere", [0.14, 0.14, 0.14], { anchor: "top", attach: "bottom", color: "#f2f2f2" }),
	];
}

// Tilly Tchotchke, the gift shop's talking snow globe.
const TILLY = [
	P("base", "root", "cylinder", [0.9, 0.35, 0.9], { anchor: "bottom", color: "#8a4a22" }),
	P("plaque", "base", "cube", [0.4, 0.14, 0.04], { attach: "front", color: "#e8c35a", bounds: false }),
	P("globe", "base", "sphere", [1.2, 1.2, 1.2], { anchor: "bottom", attach: "top", at: [0, -0.08, 0], color: "#cfefff", alpha: 0.4 }),
	P("castle", "globe", "cone", [0.3, 0.5, 0.3], { at: [0, -0.2, 0], color: "#e84ab0", bounds: false }),
	P("snow", "globe", "sphere", [0.9, 0.2, 0.9], { attach: "bottom", at: [0, 0.12, 0], color: "#ffffff", bounds: false }),
	...Eyes("globe", 0.16, 0.18, 0.2, 0.0),
	P("mouth", "globe", "cube", [0.3, 0.06, 0.04], { attach: "front", at: [0, -0.05, 0], color: "#bb3333", bounds: false }),
	P("armLeft", "base", "cylinder", [0.06, 0.4, 0.06], { anchor: "top", attach: "left", at: [-0.02, 0.1, 0], rot: [0, 0, 35], color: "#8a4a22" }),
	P("armRight", "base", "cylinder", [0.06, 0.4, 0.06], { anchor: "top", attach: "right", at: [0.02, 0.1, 0], rot: [0, 0, -35], color: "#8a4a22" }),
];

const CAPOCHINA = [
	P("hoofLeft", "root", "cube", [0.14, 0.14, 0.18], { anchor: "bottom", at: [-0.13, 0, 0], color: "#6a4a2a" }),
	P("hoofRight", "root", "cube", [0.14, 0.14, 0.18], { anchor: "bottom", at: [0.13, 0, 0], color: "#6a4a2a" }),
	P("skirt", "root", "cone", [0.95, 0.85, 0.95], { anchor: "bottom", at: [0, 0.12, 0], color: "#7a4a2a" }),
	P("torso", "skirt", "sphere", [0.5, 0.5, 0.4], { anchor: "bottom", attach: "top", at: [0, -0.22, 0], color: "#f6efe0" }),
	P("apron", "torso", "cube", [0.34, 0.3, 0.04], { attach: "front", at: [0, -0.06, -0.04], color: "#fffaf0", bounds: false }),
	P("head", "torso", "sphere", [0.56, 0.5, 0.5], { anchor: "bottom", attach: "top", at: [0, -0.08, 0], color: "#efe0cc", detail: "medium" }),
	P("snout", "head", "sphere", [0.3, 0.2, 0.18], { attach: "front", at: [0, -0.1, -0.05], color: "#e7a8a0", bounds: false }),
	...Eyes("head", 0.14, 0.11, 0.05, 0.04, { iris: "#5a3010", pupil: 0.65 }),
	P("hornLeft", "head", "cone", [0.08, 0.22, 0.08], { anchor: "bottom", attach: "top", at: [-0.18, -0.06, 0], rot: [0, 0, 25], color: "#efe0cc", bounds: false }),
	P("hornRight", "head", "cone", [0.08, 0.22, 0.08], { anchor: "bottom", attach: "top", at: [0.18, -0.06, 0], rot: [0, 0, -25], color: "#efe0cc", bounds: false }),
	P("earLeft", "head", "sphere", [0.24, 0.1, 0.14], { attach: "left", color: "#c98f5a", bounds: false }),
	P("earRight", "head", "sphere", [0.24, 0.1, 0.14], { attach: "right", color: "#c98f5a", bounds: false }),
	P("cup", "head", "cylinder", [0.22, 0.14, 0.22], { anchor: "bottom", attach: "top", at: [0.05, -0.04, 0], color: "#ffffff", bounds: false }),
	P("saucer", "cup", "cylinder", [0.34, 0.03, 0.34], { anchor: "bottom", attach: "bottom", color: "#ffffff", bounds: false }),
	P("foam", "cup", "cylinder", [0.19, 0.02, 0.19], { anchor: "top", attach: "top", at: [0, 0.01, 0], color: "#c8966a", bounds: false }),
	P("armLeft", "torso", "cube", [0.11, 0.34, 0.11], { anchor: "top", attach: "left", at: [-0.04, 0.15, 0], color: "#efe0cc" }),
	P("armRight", "torso", "cube", [0.11, 0.34, 0.11], { anchor: "top", attach: "right", at: [0.04, 0.15, 0], color: "#efe0cc" }),
];

// Pizza L'abizzo is a Roman-style square slice on a stand, so no part needs rotating.
const PIZZA = [
	P("base", "root", "cylinder", [0.6, 0.08, 0.6], { anchor: "bottom", color: "#6a4a2a" }),
	P("pole", "root", "cylinder", [0.12, 1.0, 0.12], { anchor: "bottom", at: [0, 0.05, 0], color: "#6a4a2a" }),
	P("crust", "pole", "cube", [1.3, 1.3, 0.14], { anchor: "bottom", attach: "top", at: [0, -0.2, 0], color: "#d79a4a" }),
	P("sauce", "crust", "cube", [1.12, 1.12, 0.05], { attach: "front", color: "#c0392b", bounds: false }),
	P("cheese", "sauce", "cube", [0.9, 0.85, 0.03], { attach: "front", at: [0, -0.05, 0], color: "#f1d27a", bounds: false }),
	P("olive1", "cheese", "sphere", [0.12, 0.12, 0.05], { attach: "front", at: [-0.3, -0.3, 0], color: "#2a1a1a", bounds: false }),
	P("olive2", "cheese", "sphere", [0.12, 0.12, 0.05], { attach: "front", at: [0.32, -0.25, 0], color: "#2a1a1a", bounds: false }),
	P("basil", "cheese", "sphere", [0.18, 0.1, 0.05], { attach: "front", at: [0.28, 0.3, 0], color: "#3a8a2a", bounds: false }),
	...Eyes("cheese", 0.18, 0.18, 0.12, 0.0),
	P("mouth", "cheese", "cube", [0.4, 0.1, 0.04], { attach: "front", at: [0, -0.15, 0], color: "#7a1f1f", bounds: false }),
];

const POISSON = [
	P("sole", "root", "cube", [0.74, 0.08, 1.4], { anchor: "bottom", at: [0, 0, 0.05], color: "#3a2010" }),
	P("shoe", "root", "cube", [0.7, 0.45, 0.9], { anchor: "bottom", at: [0, 0.06, 0.2], color: "#8a4a22" }),
	P("toe", "shoe", "sphere", [0.7, 0.42, 0.6], { attach: "front", at: [0, -0.02, -0.1], color: "#8a4a22" }),
	P("fish", "shoe", "sphere", [0.55, 0.6, 1.1], { anchor: "bottom", attach: "top", at: [0, -0.2, -0.05], color: "#6e9a8a", detail: "medium" }),
	P("tail", "fish", "cube", [0.06, 0.55, 0.35], { anchor: "front", attach: "back", at: [0, 0.05, 0.05], color: "#8aaaaa", bounds: false }),
	P("dorsal", "fish", "cone", [0.06, 0.3, 0.4], { anchor: "bottom", attach: "top", at: [0, -0.05, 0.1], color: "#8aaaaa", bounds: false }),
	P("eyeLeft", "fish", "sphere", [0.06, 0.16, 0.16], { attach: "left", at: [0.01, 0.1, 0.25], color: "#ffffff", bounds: false }),
	P("eyeRight", "fish", "sphere", [0.06, 0.16, 0.16], { attach: "right", at: [-0.01, 0.1, 0.25], color: "#ffffff", bounds: false }),
	P("pupilLeft", "eyeLeft", "sphere", [0.03, 0.08, 0.08], { attach: "left", color: "#111111", bounds: false }),
	P("pupilRight", "eyeRight", "sphere", [0.03, 0.08, 0.08], { attach: "right", color: "#111111", bounds: false }),
	P("lips", "fish", "sphere", [0.22, 0.12, 0.1], { attach: "front", at: [0, -0.08, -0.02], color: "#c08080", bounds: false }),
	P("beret", "fish", "cylinder", [0.4, 0.08, 0.4], { anchor: "bottom", attach: "top", at: [0, -0.04, 0.22], color: "#1d1d2a", bounds: false }),
	P("scarf", "fish", "cube", [0.58, 0.1, 0.22], { attach: "front", at: [0, -0.22, 0.12], color: "#cc3333", bounds: false }),
];

const SHNEE = [
	P("legLeft", "root", "cube", [0.18, 0.25, 0.2], { anchor: "bottom", at: [-0.15, 0, 0], color: "#e8c030" }),
	P("legRight", "root", "cube", [0.18, 0.25, 0.2], { anchor: "bottom", at: [0.15, 0, 0], color: "#e8c030" }),
	P("torso", "root", "capsule", [0.6, 0.75, 0.5], { anchor: "bottom", at: [0, 0.2, 0], color: "#f2cf3a" }),
	P("head", "torso", "sphere", [0.6, 0.55, 0.55], { anchor: "bottom", attach: "top", at: [0, -0.12, 0], color: "#f2cf3a", detail: "medium" }),
	P("fin", "head", "cone", [0.12, 0.35, 0.4], { anchor: "bottom", attach: "top", at: [0, -0.05, 0], color: "#3a8ae8", bounds: false }),
	P("earLeft", "head", "cone", [0.14, 0.25, 0.06], { anchor: "bottom", attach: "left", at: [0.02, 0.05, 0], rot: [0, 0, 75], color: "#f0a040", bounds: false }),
	P("earRight", "head", "cone", [0.14, 0.25, 0.06], { anchor: "bottom", attach: "right", at: [-0.02, 0.05, 0], rot: [0, 0, -75], color: "#f0a040", bounds: false }),
	...Eyes("head", 0.16, 0.12, 0.04, 0.05),
	P("smile", "head", "cube", [0.2, 0.05, 0.04], { attach: "front", at: [0, -0.13, -0.05], color: "#8a3a1a", bounds: false }),
	P("shell", "torso", "sphere", [0.55, 0.65, 0.3], { attach: "back", at: [0, 0.05, 0.05], color: "#c89070", bounds: false }),
	P("armLeft", "torso", "cube", [0.12, 0.36, 0.12], { anchor: "top", attach: "left", at: [-0.04, 0.2, 0], color: "#f2cf3a" }),
	P("armRight", "torso", "cube", [0.12, 0.36, 0.12], { anchor: "top", attach: "right", at: [0.04, 0.2, 0], color: "#f2cf3a" }),
	P("bucket", "armLeft", "cylinder", [0.22, 0.22, 0.22], { anchor: "top", attach: "bottom", color: "#e85a5a", bounds: false }),
];

const SCOOZY = [
	P("wheelFL", "root", "sphere", [0.2, 0.36, 0.36], { anchor: "bottom", at: [-0.42, 0, 0.32], color: "#222222" }),
	P("wheelFR", "root", "sphere", [0.2, 0.36, 0.36], { anchor: "bottom", at: [0.42, 0, 0.32], color: "#222222" }),
	P("wheelBL", "root", "sphere", [0.2, 0.36, 0.36], { anchor: "bottom", at: [-0.42, 0, -0.32], color: "#222222" }),
	P("wheelBR", "root", "sphere", [0.2, 0.36, 0.36], { anchor: "bottom", at: [0.42, 0, -0.32], color: "#222222" }),
	P("chassis", "root", "cube", [0.9, 0.25, 0.9], { anchor: "bottom", at: [0, 0.14, 0], color: "#c8a040" }),
	P("torso", "chassis", "cube", [0.8, 0.9, 0.7], { anchor: "bottom", attach: "top", color: "#4aa0a0" }),
	P("dome", "torso", "sphere", [0.8, 0.4, 0.7], { attach: "top", color: "#4aa0a0" }),
	...Eyes("torso", 0.26, 0.18, 0.22, 0.0, { white: "#e8c35a" }),
	P("screen", "torso", "cube", [0.4, 0.22, 0.04], { attach: "front", at: [0, -0.12, 0], color: "#112233", bounds: false }),
	P("smile", "screen", "cube", [0.22, 0.04, 0.02], { attach: "front", color: "#66ffff", bounds: false }),
	P("antennaLeft", "dome", "cylinder", [0.03, 0.35, 0.03], { anchor: "bottom", attach: "top", at: [-0.18, -0.05, 0], color: "#888888", bounds: false }),
	P("antennaRight", "dome", "cylinder", [0.03, 0.35, 0.03], { anchor: "bottom", attach: "top", at: [0.18, -0.05, 0], color: "#888888", bounds: false }),
	P("bulbLeft", "antennaLeft", "sphere", [0.12, 0.12, 0.12], { attach: "top", color: "#ff5050", bounds: false }),
	P("bulbRight", "antennaRight", "sphere", [0.12, 0.12, 0.12], { attach: "top", color: "#ffd850", bounds: false }),
	P("armLeft", "torso", "cube", [0.08, 0.4, 0.08], { anchor: "top", attach: "left", at: [-0.04, 0.15, 0], rot: [0, 0, 30], color: "#888888" }),
	P("armRight", "torso", "cube", [0.08, 0.4, 0.08], { anchor: "top", attach: "right", at: [0.04, 0.15, 0], rot: [0, 0, -30], color: "#888888" }),
];

const CHUG = [
	P("shoeLeft", "root", "cube", [0.2, 0.14, 0.3], { anchor: "bottom", at: [-0.15, 0, 0.03], color: "#e03030" }),
	P("shoeRight", "root", "cube", [0.2, 0.14, 0.3], { anchor: "bottom", at: [0.15, 0, 0.03], color: "#e03030" }),
	P("legLeft", "root", "cube", [0.08, 0.3, 0.08], { anchor: "bottom", at: [-0.15, 0.12, 0], color: "#d99a3a" }),
	P("legRight", "root", "cube", [0.08, 0.3, 0.08], { anchor: "bottom", at: [0.15, 0.12, 0], color: "#d99a3a" }),
	P("nug", "root", "sphere", [0.8, 1.0, 0.6], { anchor: "bottom", at: [0, 0.38, 0], tex: "dddSand", color: "#d99a3a", detail: "medium" }),
	...Eyes("nug", 0.16, 0.13, 0.15, 0.03, { iris: "#5a3010" }),
	P("mouth", "nug", "cube", [0.24, 0.08, 0.05], { attach: "front", at: [0, -0.08, -0.04], color: "#c0392b", bounds: false }),
	P("armLeft", "nug", "cube", [0.08, 0.36, 0.08], { anchor: "top", attach: "left", at: [0, 0.1, 0], color: "#d99a3a" }),
	P("armRight", "nug", "cube", [0.08, 0.36, 0.08], { anchor: "top", attach: "right", at: [0, 0.1, 0], rot: [-60, 0, 0], color: "#d99a3a" }),
	P("bottle", "armRight", "cylinder", [0.2, 0.36, 0.2], { anchor: "top", attach: "bottom", color: "#4ab0e8", bounds: false }),
	P("bottleCap", "bottle", "cylinder", [0.21, 0.06, 0.21], { anchor: "top", attach: "top", color: "#cccccc", bounds: false }),
];

// ── Foes ─────────────────────────────────────────────────────────────────

const TURDLING = [
	P("tier1", "root", "sphere", [0.9, 0.42, 0.9], { anchor: "bottom", color: "#6b4423" }),
	P("tier2", "tier1", "sphere", [0.68, 0.38, 0.68], { anchor: "bottom", attach: "top", at: [0, -0.12, 0], color: "#6b4423" }),
	P("tier3", "tier2", "sphere", [0.44, 0.32, 0.44], { anchor: "bottom", attach: "top", at: [0, -0.1, 0], color: "#6b4423" }),
	P("tip", "tier3", "cone", [0.2, 0.26, 0.2], { anchor: "bottom", attach: "top", at: [0, -0.08, 0], color: "#6b4423" }),
	...Eyes("tier2", 0.14, 0.12, 0.06, 0.03),
	P("browLeft", "tier2", "cube", [0.14, 0.04, 0.04], { attach: "front", at: [-0.12, 0.16, -0.04], rot: [0, 0, -20], color: "#3a2010", bounds: false }),
	P("browRight", "tier2", "cube", [0.14, 0.04, 0.04], { attach: "front", at: [0.12, 0.16, -0.04], rot: [0, 0, 20], color: "#3a2010", bounds: false }),
	P("mouth", "tier1", "cube", [0.3, 0.06, 0.04], { attach: "front", at: [0, 0.06, -0.03], color: "#2a0a0a", bounds: false }),
];

const DUMMY = [
	P("stand", "root", "cylinder", [0.6, 0.1, 0.6], { anchor: "bottom", color: "#6a5a4a" }),
	P("post", "root", "cylinder", [0.12, 0.7, 0.12], { anchor: "bottom", at: [0, 0.1, 0], color: "#8a6a4a" }),
	P("body", "post", "sphere", [0.7, 0.75, 0.7], { anchor: "bottom", attach: "top", at: [0, -0.1, 0], color: "#c8c8c0" }),
	P("ring", "body", "sphere", [0.4, 0.4, 0.06], { attach: "front", at: [0, -0.08, -0.03], color: "#d03030", bounds: false }),
	P("xA", "body", "cube", [0.2, 0.04, 0.04], { attach: "front", at: [-0.12, 0.18, -0.06], rot: [0, 0, 45], color: "#111111", bounds: false }),
	P("xB", "body", "cube", [0.2, 0.04, 0.04], { attach: "front", at: [-0.12, 0.18, -0.06], rot: [0, 0, -45], color: "#111111", bounds: false }),
	P("xC", "body", "cube", [0.2, 0.04, 0.04], { attach: "front", at: [0.12, 0.18, -0.06], rot: [0, 0, 45], color: "#111111", bounds: false }),
	P("xD", "body", "cube", [0.2, 0.04, 0.04], { attach: "front", at: [0.12, 0.18, -0.06], rot: [0, 0, -45], color: "#111111", bounds: false }),
];

const GRUNT = [
	P("footLeft", "root", "cube", [0.2, 0.12, 0.28], { anchor: "bottom", at: [-0.18, 0, 0], color: "#808088" }),
	P("footRight", "root", "cube", [0.2, 0.12, 0.28], { anchor: "bottom", at: [0.18, 0, 0], color: "#808088" }),
	P("legLeft", "root", "cylinder", [0.1, 0.3, 0.1], { anchor: "bottom", at: [-0.18, 0.1, 0], color: "#6a6a72" }),
	P("legRight", "root", "cylinder", [0.1, 0.3, 0.1], { anchor: "bottom", at: [0.18, 0.1, 0], color: "#6a6a72" }),
	P("rim", "root", "cylinder", [1.0, 0.12, 1.0], { anchor: "bottom", at: [0, 0.36, 0], color: "#8a2a20" }),
	P("cup", "rim", "sphere", [0.95, 0.75, 0.95], { attach: "top", at: [0, 0.2, 0], color: "#c0392b" }),
	P("handle", "cup", "cylinder", [0.12, 0.7, 0.12], { anchor: "bottom", attach: "top", at: [0, -0.06, 0], color: "#8a5a2a", bounds: false }),
	...Eyes("cup", 0.16, 0.15, 0.08, 0.04),
	P("browLeft", "cup", "cube", [0.18, 0.05, 0.05], { attach: "front", at: [-0.15, 0.2, -0.05], rot: [0, 0, -25], color: "#3a0a0a", bounds: false }),
	P("browRight", "cup", "cube", [0.18, 0.05, 0.05], { attach: "front", at: [0.15, 0.2, -0.05], rot: [0, 0, 25], color: "#3a0a0a", bounds: false }),
	P("teeth", "cup", "cube", [0.34, 0.1, 0.05], { attach: "front", at: [0, -0.14, -0.06], color: "#f2ecd8", bounds: false }),
];

const CANNON = [
	P("base", "root", "cylinder", [1.2, 0.5, 1.2], { anchor: "bottom", color: "#5a3a1a" }),
	P("pile", "base", "sphere", [1.0, 0.7, 1.0], { anchor: "bottom", attach: "top", at: [0, -0.1, 0], color: "#6b4423" }),
	P("barrel", "pile", "cylinder", [0.4, 0.8, 0.4], { anchor: "bottom", attach: "top", at: [0, -0.2, 0.1], rot: [30, 0, 0], color: "#333333" }),
	...Eyes("pile", 0.16, 0.15, 0.05, 0.05),
	P("mouth", "pile", "cube", [0.3, 0.06, 0.04], { attach: "front", at: [0, -0.15, -0.05], color: "#2a0a0a", bounds: false }),
];

const WRAITH = [
	P("roll", "root", "cylinder", [0.7, 0.8, 0.7], { anchor: "bottom", color: "#f2f2ea", detail: "medium" }),
	P("core", "roll", "cylinder", [0.28, 0.82, 0.28], { color: "#9a7a5a", bounds: false }),
	P("sheet", "roll", "cube", [0.5, 0.7, 0.04], { anchor: "top", attach: "bottom", at: [0, 0.05, 0.2], rot: [15, 0, 0], color: "#f2f2ea", bounds: false }),
	P("eyeLeft", "roll", "sphere", [0.14, 0.2, 0.06], { attach: "front", at: [-0.13, 0.12, -0.03], color: "#111111", bounds: false }),
	P("eyeRight", "roll", "sphere", [0.14, 0.2, 0.06], { attach: "front", at: [0.13, 0.12, -0.03], color: "#111111", bounds: false }),
	P("mouth", "roll", "sphere", [0.16, 0.18, 0.05], { attach: "front", at: [0, -0.12, -0.03], color: "#111111", bounds: false }),
];

const WAXBLOB = [
	P("blob", "root", "sphere", [1.5, 1.1, 1.5], { anchor: "bottom", color: "#d8a520", detail: "medium" }),
	P("top", "blob", "sphere", [0.9, 0.7, 0.9], { anchor: "bottom", attach: "top", at: [0, -0.35, 0], color: "#e0b030" }),
	P("drip1", "blob", "sphere", [0.2, 0.35, 0.2], { attach: "front", at: [-0.4, -0.2, -0.1], color: "#c89018", bounds: false }),
	P("drip2", "blob", "sphere", [0.18, 0.3, 0.18], { attach: "right", at: [-0.1, -0.25, 0.2], color: "#c89018", bounds: false }),
	P("eyeLeft", "top", "sphere", [0.26, 0.3, 0.12], { attach: "front", at: [-0.14, 0.02, -0.04], color: "#ffffff", bounds: false }),
	P("eyeRight", "top", "sphere", [0.2, 0.22, 0.1], { attach: "front", at: [0.16, 0.06, -0.04], color: "#ffffff", bounds: false }),
	P("pupilLeft", "eyeLeft", "sphere", [0.1, 0.1, 0.05], { attach: "front", color: "#111111", bounds: false }),
	P("pupilRight", "eyeRight", "sphere", [0.08, 0.08, 0.05], { attach: "front", color: "#111111", bounds: false }),
	P("mouth", "blob", "cube", [0.5, 0.14, 0.06], { attach: "front", at: [0, 0.15, -0.08], color: "#5a1a1a", bounds: false }),
];

const PLUNGER_BOSS = [
	P("footLeft", "root", "cube", [0.8, 0.4, 1.1], { anchor: "bottom", at: [-0.85, 0, 0.1], color: "#8a8a90" }),
	P("footRight", "root", "cube", [0.8, 0.4, 1.1], { anchor: "bottom", at: [0.85, 0, 0.1], color: "#8a8a90" }),
	P("shinLeft", "root", "cube", [0.6, 0.9, 0.6], { anchor: "bottom", at: [-0.85, 0.4, 0], color: "#c0392b" }),
	P("shinRight", "root", "cube", [0.6, 0.9, 0.6], { anchor: "bottom", at: [0.85, 0.4, 0], color: "#c0392b" }),
	P("thighLeft", "root", "cylinder", [0.35, 1.0, 0.35], { anchor: "bottom", at: [-0.85, 1.3, 0], color: "#707078" }),
	P("thighRight", "root", "cylinder", [0.35, 1.0, 0.35], { anchor: "bottom", at: [0.85, 1.3, 0], color: "#707078" }),
	P("rim", "root", "cylinder", [3.6, 0.5, 3.6], { anchor: "bottom", at: [0, 2.2, 0], color: "#a02a20", detail: "medium" }),
	P("cup", "rim", "cylinder", [3.2, 2.2, 3.2], { anchor: "bottom", attach: "top", color: "#c0392b", detail: "medium" }),
	P("dome", "cup", "sphere", [3.2, 1.4, 3.2], { attach: "top", color: "#c0392b", detail: "medium" }),
	P("handle", "dome", "cylinder", [0.55, 4.5, 0.55], { anchor: "bottom", attach: "top", at: [0, -0.3, 0], color: "#8a5a2a", bounds: false }),
	P("eyeLeft", "cup", "sphere", [0.7, 0.8, 0.3], { attach: "front", at: [-0.6, 0.35, -0.1], color: "#f2ecd8", bounds: false }),
	P("eyeRight", "cup", "sphere", [0.7, 0.8, 0.3], { attach: "front", at: [0.6, 0.35, -0.1], color: "#f2ecd8", bounds: false }),
	P("pupilLeft", "eyeLeft", "sphere", [0.28, 0.28, 0.1], { attach: "front", color: "#3a2a10", bounds: false }),
	P("pupilRight", "eyeRight", "sphere", [0.28, 0.28, 0.1], { attach: "front", color: "#3a2a10", bounds: false }),
	P("browLeft", "cup", "cube", [0.8, 0.2, 0.2], { attach: "front", at: [-0.6, 0.85, -0.08], rot: [0, 0, -20], color: "#6a1a1a", bounds: false }),
	P("browRight", "cup", "cube", [0.8, 0.2, 0.2], { attach: "front", at: [0.6, 0.85, -0.08], rot: [0, 0, 20], color: "#6a1a1a", bounds: false }),
	P("teeth", "cup", "cube", [1.4, 0.45, 0.2], { attach: "front", at: [0, -0.55, -0.06], color: "#f2ecd8", bounds: false }),
	P("teethGap", "teeth", "cube", [1.42, 0.05, 0.21], { color: "#3a0a0a", bounds: false }),
	P("armLeft", "cup", "cube", [1.4, 0.25, 0.25], { attach: "left", at: [-0.7, 0, 0], color: "#8a8a90", bounds: false }),
	P("armRight", "cup", "cube", [1.4, 0.25, 0.25], { attach: "right", at: [0.7, 0, 0], color: "#8a8a90", bounds: false }),
	P("handLeft", "armLeft", "cube", [0.45, 0.5, 0.4], { attach: "left", color: "#8a5a2a", bounds: false }),
	P("handRight", "armRight", "cube", [0.45, 0.5, 0.4], { attach: "right", color: "#8a5a2a", bounds: false }),
];

const SHITTY_BOSS = [
	P("tier1", "root", "sphere", [5, 1.9, 5], { anchor: "bottom", tex: "dddPoop", detail: "medium" }),
	P("tier2", "tier1", "sphere", [4.2, 1.8, 4.2], { anchor: "bottom", attach: "top", at: [0, -0.55, 0], tex: "dddPoop", detail: "medium" }),
	P("tier3", "tier2", "sphere", [3.4, 1.7, 3.4], { anchor: "bottom", attach: "top", at: [0, -0.5, 0], tex: "dddPoop", detail: "medium" }),
	P("head", "tier3", "sphere", [2.6, 1.8, 2.6], { anchor: "bottom", attach: "top", at: [0, -0.45, 0], tex: "dddPoop", detail: "medium" }),
	P("hat", "head", "cylinder", [1.6, 1.5, 1.6], { anchor: "bottom", attach: "top", at: [0, -0.35, 0], color: "#2b2b2b", bounds: false }),
	P("hatBrim", "hat", "cylinder", [2.4, 0.15, 2.4], { anchor: "bottom", attach: "bottom", color: "#2b2b2b", bounds: false }),
	P("hatBand", "hat", "cylinder", [1.65, 0.25, 1.65], { anchor: "bottom", attach: "bottom", at: [0, 0.15, 0], color: "#5a3a22", bounds: false }),
	P("eyeLeft", "head", "sphere", [0.55, 0.5, 0.25], { attach: "front", at: [-0.45, 0.15, -0.1], color: "#f2c020", bounds: false }),
	P("eyeRight", "head", "sphere", [0.55, 0.5, 0.25], { attach: "front", at: [0.45, 0.15, -0.1], color: "#f2c020", bounds: false }),
	P("pupilLeft", "eyeLeft", "sphere", [0.2, 0.25, 0.1], { attach: "front", color: "#111111", bounds: false }),
	P("pupilRight", "eyeRight", "sphere", [0.2, 0.25, 0.1], { attach: "front", color: "#111111", bounds: false }),
	P("browLeft", "head", "cube", [0.6, 0.14, 0.14], { attach: "front", at: [-0.45, 0.5, -0.12], rot: [0, 0, -25], color: "#3a2010", bounds: false }),
	P("browRight", "head", "cube", [0.6, 0.14, 0.14], { attach: "front", at: [0.45, 0.5, -0.12], rot: [0, 0, 25], color: "#3a2010", bounds: false }),
	P("mouth", "tier3", "cube", [1.8, 0.5, 0.2], { attach: "front", at: [0, 0.25, -0.1], color: "#5a1a1a", bounds: false }),
	P("teeth", "mouth", "cube", [1.7, 0.2, 0.22], { at: [0, 0.1, 0], color: "#f2ecd8", bounds: false }),
	P("armLeft", "tier2", "cube", [1.6, 0.5, 0.5], { attach: "left", at: [-0.8, 0.2, 0], tex: "dddPoop", bounds: false }),
	P("armRight", "tier2", "cube", [1.6, 0.5, 0.5], { attach: "right", at: [0.8, 0.2, 0], tex: "dddPoop", bounds: false }),
	P("gloveLeft", "armLeft", "sphere", [0.8, 0.8, 0.8], { attach: "left", color: "#f4f4f4", bounds: false }),
	P("gloveRight", "armRight", "sphere", [0.8, 0.8, 0.8], { attach: "right", color: "#f4f4f4", bounds: false }),
	P("ringLeft", "gloveLeft", "cylinder", [0.5, 0.14, 0.5], { attach: "right", color: "#e8c35a", bounds: false }),
	P("ringRight", "gloveRight", "cylinder", [0.5, 0.14, 0.5], { attach: "left", color: "#e8c35a", bounds: false }),
];

const EARWAX_BOSS = [
	P("puddle", "root", "cylinder", [4.2, 0.3, 4.2], { anchor: "bottom", color: "#c89018", detail: "medium" }),
	P("body", "root", "sphere", [3, 2.8, 3], { anchor: "bottom", at: [0, 0.1, 0], tex: "dddWax", detail: "medium" }),
	P("crown", "body", "sphere", [1.8, 1.4, 1.8], { anchor: "bottom", attach: "top", at: [0, -0.6, 0], tex: "dddWax", detail: "medium" }),
	P("eyeLeft", "crown", "sphere", [0.7, 0.8, 0.3], { attach: "front", at: [-0.35, 0.15, -0.1], color: "#ffffff", bounds: false }),
	P("eyeRight", "crown", "sphere", [0.55, 0.6, 0.25], { attach: "front", at: [0.4, 0.2, -0.1], color: "#ffffff", bounds: false }),
	P("pupilLeft", "eyeLeft", "sphere", [0.25, 0.25, 0.1], { attach: "front", color: "#111111", bounds: false }),
	P("pupilRight", "eyeRight", "sphere", [0.2, 0.2, 0.1], { attach: "front", color: "#111111", bounds: false }),
	P("mouth", "body", "cube", [1.4, 0.6, 0.2], { attach: "front", at: [0, 0.2, -0.15], color: "#5a1a1a", bounds: false }),
	P("teeth", "mouth", "cube", [1.3, 0.14, 0.22], { at: [0, 0.18, 0], color: "#ffffff", bounds: false }),
	P("antennaLeft", "crown", "cylinder", [0.1, 0.7, 0.1], { anchor: "bottom", attach: "top", at: [-0.4, -0.1, 0], rot: [0, 0, 25], color: "#d8a520", bounds: false }),
	P("antennaRight", "crown", "cylinder", [0.1, 0.7, 0.1], { anchor: "bottom", attach: "top", at: [0.4, -0.1, 0], rot: [0, 0, -25], color: "#d8a520", bounds: false }),
	P("qtip", "body", "cylinder", [0.12, 2.2, 0.12], { attach: "right", at: [0.3, 0.3, 0], color: "#f2f2f2", bounds: false }),
	P("cottonTop", "qtip", "sphere", [0.3, 0.4, 0.3], { attach: "top", color: "#ffffff", bounds: false }),
	P("cottonBottom", "qtip", "sphere", [0.3, 0.4, 0.3], { attach: "bottom", color: "#ffffff", bounds: false }),
];

// ── Props, pickups and projectiles ───────────────────────────────────────

const CRATE = [
	P("box", "root", "cube", [1.6, 1.6, 1.6], { anchor: "bottom", tex: "wood-planks", color: "#a0703a" }),
	P("band", "box", "cube", [1.64, 0.22, 1.64], { color: "#3a2010", bounds: false }),
	P("clog", "box", "sphere", [0.8, 0.6, 0.1], { attach: "front", at: [0, 0.3, 0], color: "#5a3a1a", bounds: false }),
];

function Gate(width, height) {
	return [
		P("slab", "root", "cube", [width, height, 0.4], { anchor: "bottom", tex: "metal-panel", color: "#5a5a66" }),
		P("lock", "slab", "sphere", [0.6, 0.6, 0.3], { attach: "front", color: "#e8c35a", bounds: false }),
	];
}

const TARGET = [
	P("post", "root", "cylinder", [0.15, 1.4, 0.15], { anchor: "bottom", color: "#6a6a72" }),
	P("disc", "post", "sphere", [1.1, 1.1, 0.16], { attach: "top", color: "#d03030" }),
	P("ringWhite", "disc", "sphere", [0.75, 0.75, 0.18], { color: "#ffffff", bounds: false }),
	P("bullseye", "disc", "sphere", [0.38, 0.38, 0.2], { color: "#d03030", bounds: false }),
];

const GOLDEN_PLUNGER = [
	P("cup", "root", "sphere", [0.7, 0.5, 0.7], { anchor: "bottom", at: [0, 0.4, 0], color: "#f2c94c" }),
	P("handle", "cup", "cylinder", [0.14, 0.9, 0.14], { anchor: "bottom", attach: "top", at: [0, -0.1, 0], color: "#f2c94c" }),
	P("knob", "handle", "sphere", [0.22, 0.22, 0.22], { attach: "top", color: "#fff2a0" }),
];

const COIN = [
	P("face", "root", "sphere", [0.55, 0.55, 0.12], { anchor: "bottom", at: [0, 0.4, 0], color: "#e8b93a" }),
	P("mark", "face", "sphere", [0.3, 0.3, 0.14], { color: "#b8862a", bounds: false }),
];

const BEAN = [P("bean", "root", "sphere", [0.32, 0.44, 0.26], { anchor: "bottom", at: [0, 0.4, 0], color: "#d8a02a" })];
const LACE = [
	P("lace", "root", "cube", [0.7, 0.07, 0.07], { anchor: "bottom", at: [0, 0.5, 0], color: "#f2f2f2" }),
	P("tipLeft", "lace", "cube", [0.1, 0.09, 0.09], { attach: "left", color: "#cc3333", bounds: false }),
	P("tipRight", "lace", "cube", [0.1, 0.09, 0.09], { attach: "right", color: "#cc3333", bounds: false }),
];
const SHELL = [
	P("shell", "root", "cone", [0.45, 0.4, 0.22], { anchor: "bottom", at: [0, 0.4, 0], color: "#f2b6a0" }),
	P("hinge", "shell", "sphere", [0.18, 0.12, 0.12], { attach: "bottom", color: "#e09a80", bounds: false }),
];

const DRAIN_KEY = [
	P("bow", "root", "sphere", [0.7, 0.7, 0.16], { anchor: "bottom", at: [0, 1.1, 0], color: "#9aa8b0" }),
	P("hole", "bow", "sphere", [0.32, 0.32, 0.18], { color: "#2a2a30", bounds: false }),
	P("shaft", "bow", "cube", [0.14, 0.9, 0.14], { anchor: "top", attach: "bottom", color: "#9aa8b0" }),
	P("tooth", "shaft", "cube", [0.3, 0.14, 0.14], { anchor: "left", attach: "bottom", at: [0, 0.12, 0], color: "#9aa8b0" }),
];
const WAX_SEAL = [
	P("disc", "root", "sphere", [0.9, 0.9, 0.22], { anchor: "bottom", at: [0, 0.5, 0], color: "#d8a520" }),
	P("stamp", "disc", "sphere", [0.5, 0.5, 0.26], { color: "#8a6a10", bounds: false }),
];

const BOMB = [
	P("ball", "root", "sphere", [0.45, 0.45, 0.45], { anchor: "bottom", color: "#1a1a1a" }),
	P("fuse", "ball", "cylinder", [0.05, 0.15, 0.05], { anchor: "bottom", attach: "top", color: "#b08a4a", bounds: false }),
	P("light", "fuse", "sphere", [0.1, 0.1, 0.1], { attach: "top", color: "#ff2020", bounds: false }),
];
const BOLT = [P("ball", "root", "sphere", [0.3, 0.3, 0.3], { tex: "energy-core", color: "#6affd0" })];
const BIG_BOLT = [P("ball", "root", "sphere", [0.75, 0.75, 0.75], { tex: "energy-core", color: "#b0ff60" })];
const POOP_BALL = [
	P("ball", "root", "sphere", [0.6, 0.5, 0.6], { color: "#6b4423" }),
	P("tip", "ball", "cone", [0.2, 0.25, 0.2], { anchor: "bottom", attach: "top", at: [0, -0.06, 0], color: "#6b4423" }),
];
const WAX_BALL = [P("ball", "root", "sphere", [0.55, 0.55, 0.55], { color: "#e0b030" })];
const RING = [P("ring", "root", "torus", [2, 0.25, 2], { opts: { radius: 1, thickness: 0.14, complexity: "medium" }, color: "#c0392b" })];
const MARKER = [P("disc", "root", "cylinder", [1.8, 0.05, 1.8], { anchor: "bottom", color: "#2a1a0a" })];
const STINK_BOMB = [
	P("ball", "root", "sphere", [0.5, 0.5, 0.5], { color: "#7a8a2a" }),
	P("pin", "ball", "cube", [0.24, 0.08, 0.08], { attach: "top", color: "#f2f2f2" }),
];

// ── Expansion foes ───────────────────────────────────────────────────────

// Diaper Bomber: a flying nappy with a propeller cap.
const BOMBER = [
	P("body", "root", "cube", [0.9, 0.55, 0.7], { anchor: "bottom", color: "#f6f6ee" }),
	P("tabLeft", "body", "cube", [0.12, 0.2, 0.3], { attach: "left", color: "#4ab0e8", bounds: false }),
	P("tabRight", "body", "cube", [0.12, 0.2, 0.3], { attach: "right", color: "#4ab0e8", bounds: false }),
	P("pins", "body", "cube", [0.5, 0.06, 0.04], { attach: "front", at: [0, 0.18, 0], color: "#f2c94c", bounds: false }),
	...Eyes("body", 0.14, 0.14, -0.02, 0.0, { iris: "#2a1010" }),
	P("browLeft", "body", "cube", [0.16, 0.04, 0.04], { attach: "front", at: [-0.14, 0.11, -0.02], rot: [0, 0, -25], color: "#3a2010", bounds: false }),
	P("browRight", "body", "cube", [0.16, 0.04, 0.04], { attach: "front", at: [0.14, 0.11, -0.02], rot: [0, 0, 25], color: "#3a2010", bounds: false }),
	P("hub", "body", "cylinder", [0.14, 0.25, 0.14], { anchor: "bottom", attach: "top", color: "#888888", bounds: false }),
	P("bladeA", "hub", "cube", [1.3, 0.04, 0.16], { attach: "top", color: "#e84a4a", bounds: false }),
	P("bladeB", "hub", "cube", [0.16, 0.04, 1.3], { attach: "top", color: "#e84a4a", bounds: false }),
];

// Plunger Knight: a plunger grunt in a bowl helmet with a toilet-lid shield and a toilet-brush sword.
const KNIGHT = [
	P("legLeft", "root", "cylinder", [0.14, 0.4, 0.14], { anchor: "bottom", at: [-0.2, 0, 0], color: "#6a6a72" }),
	P("legRight", "root", "cylinder", [0.14, 0.4, 0.14], { anchor: "bottom", at: [0.2, 0, 0], color: "#6a6a72" }),
	P("rim", "root", "cylinder", [1.0, 0.14, 1.0], { anchor: "bottom", at: [0, 0.38, 0], color: "#5a5a66" }),
	P("cup", "rim", "sphere", [0.95, 0.8, 0.95], { attach: "top", at: [0, 0.22, 0], color: "#b02a22" }),
	P("helmet", "cup", "sphere", [0.8, 0.4, 0.8], { anchor: "bottom", attach: "top", at: [0, -0.2, 0], color: "#c8c8d0", bounds: false }),
	P("plume", "helmet", "cone", [0.14, 0.4, 0.14], { anchor: "bottom", attach: "top", at: [0, -0.04, 0], color: "#4ab0e8", bounds: false }),
	...Eyes("cup", 0.15, 0.15, 0.04, 0.04),
	P("shield", "cup", "cylinder", [0.95, 0.08, 1.15], { attach: "front", at: [0.15, -0.1, 0.06], rot: [90, 0, 0], color: "#f6f6ee", bounds: false }),
	P("hinge", "shield", "cube", [0.3, 0.1, 0.1], { attach: "top", color: "#c8c8d0", bounds: false }),
	P("brush", "cup", "cylinder", [0.07, 0.9, 0.07], { anchor: "bottom", attach: "right", at: [0.05, -0.1, 0.25], rot: [40, 0, 0], color: "#e8e8e8", bounds: false }),
	P("bristles", "brush", "sphere", [0.26, 0.3, 0.26], { attach: "top", color: "#4ab0e8", bounds: false }),
];

// Stink Cloud: a lingering green fug with mean little eyes.
const CLOUD = [
	P("puffA", "root", "sphere", [1.4, 1.0, 1.4], { anchor: "bottom", at: [0, 0.4, 0], color: "#8aa83a", alpha: 0.6, bounds: true }),
	P("puffB", "puffA", "sphere", [1.0, 0.8, 1.0], { attach: "left", at: [0.25, 0.2, 0], color: "#9ab84a", alpha: 0.6, bounds: false }),
	P("puffC", "puffA", "sphere", [1.0, 0.8, 1.0], { attach: "right", at: [-0.25, 0.15, 0], color: "#7a983a", alpha: 0.6, bounds: false }),
	P("puffD", "puffA", "sphere", [0.9, 0.7, 0.9], { attach: "top", at: [0, -0.25, 0], color: "#9ab84a", alpha: 0.6, bounds: false }),
	P("eyeLeft", "puffA", "sphere", [0.16, 0.1, 0.06], { attach: "front", at: [-0.18, 0.1, -0.05], color: "#f2f26a", bounds: false }),
	P("eyeRight", "puffA", "sphere", [0.16, 0.1, 0.06], { attach: "front", at: [0.18, 0.1, -0.05], color: "#f2f26a", bounds: false }),
];

// Porta-Potty Mimic: a blue booth until it isn't. The door swings open on the ambush.
const MIMIC = [
	P("booth", "root", "cube", [1.2, 2.1, 1.2], { anchor: "bottom", color: "#2a6ad8" }),
	P("roof", "booth", "cube", [1.3, 0.12, 1.3], { anchor: "bottom", attach: "top", color: "#f2f2f2" }),
	P("vent", "roof", "cylinder", [0.2, 0.2, 0.2], { anchor: "bottom", attach: "top", color: "#cccccc", bounds: false }),
	P("teeth", "booth", "cube", [0.9, 0.18, 0.05], { attach: "front", at: [0, 0.35, -0.04], color: "#f2ecd8", bounds: false }),
	P("tongue", "booth", "cube", [0.6, 0.08, 0.3], { attach: "front", at: [0, -0.4, -0.1], color: "#c84a6a", bounds: false }),
	P("eyeLeft", "booth", "sphere", [0.2, 0.22, 0.05], { attach: "front", at: [-0.25, 0.7, -0.04], color: "#f2f26a", bounds: false }),
	P("eyeRight", "booth", "sphere", [0.2, 0.22, 0.05], { attach: "front", at: [0.25, 0.7, -0.04], color: "#f2f26a", bounds: false }),
	P("door", "booth", "cube", [1.0, 1.9, 0.08], { attach: "front", at: [0, -0.05, 0.02], color: "#1f58b8", bounds: false }),
	P("moon", "door", "sphere", [0.22, 0.22, 0.04], { attach: "front", at: [0, 0.55, 0], color: "#f2c94c", bounds: false }),
	P("sign", "door", "cube", [0.4, 0.18, 0.03], { attach: "front", at: [0, 0.2, 0], color: "#3aa84a", bounds: false }),
];

// ── Expansion props and pickups ──────────────────────────────────────────

const CUSHION = [
	P("cushion", "root", "sphere", [1.9, 0.4, 1.9], { anchor: "bottom", color: "#e86aa0", detail: "medium" }),
	P("shine", "cushion", "sphere", [0.7, 0.12, 0.4], { attach: "top", at: [-0.3, -0.06, -0.3], color: "#f6a8c8", bounds: false }),
	P("nozzle", "cushion", "cylinder", [0.3, 0.3, 0.3], { attach: "back", at: [0, -0.05, 0.05], rot: [90, 0, 0], color: "#c84a80", bounds: false }),
];

function Turd(color, o = {}) {
	return [
		P("tier1", "root", "sphere", [0.6, 0.28, 0.6], { anchor: "bottom", at: [0, 0.35, 0], color, alpha: o.alpha ?? 1 }),
		P("tier2", "tier1", "sphere", [0.44, 0.24, 0.44], { anchor: "bottom", attach: "top", at: [0, -0.08, 0], color, alpha: o.alpha ?? 1 }),
		P("tier3", "tier2", "sphere", [0.28, 0.2, 0.28], { anchor: "bottom", attach: "top", at: [0, -0.06, 0], color, alpha: o.alpha ?? 1 }),
		P("tip", "tier3", "cone", [0.14, 0.18, 0.14], { anchor: "bottom", attach: "top", at: [0, -0.05, 0], color, alpha: o.alpha ?? 1 }),
	];
}

const POP_TARGET = [
	P("stick", "root", "cylinder", [0.06, 1.2, 0.06], { anchor: "bottom", color: "#8a6a4a" }),
	P("balloon", "stick", "sphere", [0.8, 0.6, 0.8], { anchor: "bottom", attach: "top", color: "#6b4423" }),
	P("swirl", "balloon", "sphere", [0.55, 0.4, 0.55], { anchor: "bottom", attach: "top", at: [0, -0.15, 0], color: "#6b4423" }),
	P("tip", "swirl", "cone", [0.2, 0.25, 0.2], { anchor: "bottom", attach: "top", at: [0, -0.08, 0], color: "#6b4423" }),
	P("eyeLeft", "balloon", "sphere", [0.14, 0.16, 0.05], { attach: "front", at: [-0.12, 0.05, -0.03], color: "#ffffff", bounds: false }),
	P("eyeRight", "balloon", "sphere", [0.14, 0.16, 0.05], { attach: "front", at: [0.12, 0.05, -0.03], color: "#ffffff", bounds: false }),
];

// Poop Tube: a big green pipe with a brown gurgle on top.
const TUBE = [
	P("pipe", "root", "cylinder", [2.2, 2.6, 2.2], { anchor: "bottom", color: "#3a9a3a", detail: "medium" }),
	P("lip", "pipe", "cylinder", [2.6, 0.4, 2.6], { anchor: "top", attach: "top", color: "#4ab04a", detail: "medium" }),
	P("goo", "lip", "cylinder", [2.0, 0.05, 2.0], { anchor: "bottom", attach: "top", at: [0, -0.1, 0], color: "#5a3a1a" }),
	P("swirl", "goo", "sphere", [0.6, 0.3, 0.6], { anchor: "bottom", attach: "top", color: "#6b4423", bounds: false }),
	P("label", "pipe", "cube", [1.2, 0.5, 0.05], { attach: "front", at: [0, 0.3, 0], color: "#f2e6c8", bounds: false }),
];

// A carnival booth counter with a service bell (the game's prompt starts the booth's game).
function Booth(color) {
	return [
		P("counter", "root", "cube", [2.4, 1.1, 0.8], { anchor: "bottom", tex: "dddCheck", color }),
		P("top", "counter", "cube", [2.6, 0.1, 1.0], { anchor: "bottom", attach: "top", color: "#f2e6c8" }),
		P("bell", "top", "sphere", [0.3, 0.2, 0.3], { anchor: "bottom", attach: "top", at: [0.7, 0, 0], color: "#e8c35a", bounds: false }),
		P("post", "counter", "cylinder", [0.1, 1.6, 0.1], { anchor: "bottom", attach: "top", at: [-1, 0, 0.3], color: "#f2f2f2", bounds: false }),
		P("flag", "post", "cube", [0.6, 0.4, 0.04], { anchor: "left", attach: "top", at: [0, -0.25, 0], color, bounds: false }),
	];
}

const RIDE_SIGN = [
	P("post", "root", "cylinder", [0.14, 1.6, 0.14], { anchor: "bottom", color: "#6a4a2a" }),
	P("board", "post", "cube", [1.3, 0.7, 0.08], { attach: "top", color: "#f2c94c" }),
	P("ticket", "board", "cube", [0.6, 0.3, 0.04], { attach: "front", color: "#e84a4a", bounds: false }),
];

// ── Blueprint table ──────────────────────────────────────────────────────
// physics: "walk" = gravity + world collision (engine moves it from velocity),
// "float" = no gravity/collision (game places it every frame), "rest" = gravity, stays put.

const KINDS = {
	burt: { type: "npc", parts: BurtParts(false), physics: "float", solid: true },
	tilly: { type: "npc", parts: TILLY, physics: "float", solid: true },
	capochina: { type: "npc", parts: CAPOCHINA, physics: "float", solid: true },
	pizza: { type: "npc", parts: PIZZA, physics: "float", solid: true },
	poisson: { type: "npc", parts: POISSON, physics: "float", solid: true },
	shnee: { type: "npc", parts: SHNEE, physics: "float", solid: true },
	scoozy: { type: "npc", parts: SCOOZY, physics: "float", solid: true },
	chug: { type: "npc", parts: CHUG, physics: "float", solid: true },

	dummy: { type: "enemy", parts: DUMMY, physics: "float", solid: true },
	turdling: { type: "enemy", parts: TURDLING, physics: "walk", solid: true },
	grunt: { type: "enemy", parts: GRUNT, physics: "walk", solid: true },
	cannon: { type: "enemy", parts: CANNON, physics: "float", solid: true },
	wraith: { type: "enemy", parts: WRAITH, physics: "float", solid: false },
	waxblob: { type: "enemy", parts: WAXBLOB, physics: "walk", solid: true },
	bomber: { type: "enemy", parts: BOMBER, physics: "float", solid: false },
	knight: { type: "enemy", parts: KNIGHT, physics: "walk", solid: true },
	cloud: { type: "enemy", parts: CLOUD, physics: "float", solid: false },
	mimic: { type: "enemy", parts: MIMIC, physics: "walk", solid: true },
	whackTurd: { type: "enemy", parts: TURDLING, physics: "float", solid: false },
	bossPlunger: { type: "enemy", parts: PLUNGER_BOSS, physics: "float", solid: true },
	bossShitty: { type: "enemy", parts: SHITTY_BOSS, physics: "float", solid: true },
	bossEarwax: { type: "enemy", parts: EARWAX_BOSS, physics: "float", solid: true },

	crate: { type: "entity", parts: CRATE, physics: "float", solid: true },
	gate: { type: "entity", parts: Gate(6, 4.5), physics: "float", solid: true },
	gateSmall: { type: "entity", parts: Gate(3.4, 3.2), physics: "float", solid: true },
	target: { type: "entity", parts: TARGET, physics: "float", solid: true },
	popTarget: { type: "entity", parts: POP_TARGET, physics: "float", solid: false },
	cushion: { type: "entity", parts: CUSHION, physics: "float", solid: false },
	tube: { type: "entity", parts: TUBE, physics: "float", solid: true },
	boothPop: { type: "entity", parts: Booth("#4ab0e8"), physics: "float", solid: true },
	boothWhack: { type: "entity", parts: Booth("#e84a4a"), physics: "float", solid: true },
	boothDemo: { type: "entity", parts: Booth("#f2c020"), physics: "float", solid: true },
	rideSign: { type: "entity", parts: RIDE_SIGN, physics: "float", solid: true },
	goldenTurd: { type: "collectible", parts: Turd("#f2c94c"), physics: "float", pickup: true },
	ghostTurd: { type: "collectible", parts: Turd("#bfe8ff", { alpha: 0.6 }), physics: "float", pickup: true },

	goldenPlunger: { type: "collectible", parts: GOLDEN_PLUNGER, physics: "float", pickup: true },
	coin: { type: "collectible", parts: COIN, physics: "float", pickup: true },
	bean: { type: "collectible", parts: BEAN, physics: "float", pickup: true },
	lace: { type: "collectible", parts: LACE, physics: "float", pickup: true },
	shell: { type: "collectible", parts: SHELL, physics: "float", pickup: true },
	drainKey: { type: "collectible", parts: DRAIN_KEY, physics: "float", pickup: true },
	waxSeal: { type: "collectible", parts: WAX_SEAL, physics: "float", pickup: true },

	bomb: { type: "projectile", parts: BOMB, physics: "rest", solid: false },
	bolt: { type: "projectile", parts: BOLT, physics: "float", solid: false },
	bigBolt: { type: "projectile", parts: BIG_BOLT, physics: "float", solid: false },
	poopBall: { type: "projectile", parts: POOP_BALL, physics: "float", solid: false },
	waxBall: { type: "projectile", parts: WAX_BALL, physics: "float", solid: false },
	ring: { type: "projectile", parts: RING, physics: "float", solid: false },
	marker: { type: "projectile", parts: MARKER, physics: "float", solid: false },
	stinkBomb: { type: "projectile", parts: STINK_BOMB, physics: "float", solid: false },
};

export const PHYSICS = {
	walk: { gravity: true, buoyancy: false, resistance: false, correction: false, collision: true },
	float: { gravity: false, buoyancy: false, resistance: false, correction: false, collision: false },
	rest: { gravity: true, buoyancy: false, resistance: false, correction: false, collision: true },
};

const BUCKETS = { enemy: "enemies", npc: "npcs", collectible: "collectibles", projectile: "projectiles", entity: "entities" };

export function KindOf(kind) {
	return KINDS[kind];
}

export function BucketOf(kind) {
	return BUCKETS[KINDS[kind].type];
}

export function Blueprint(kind) {
	const def = KINDS[kind];
	const blueprint = {
		id: `bp.${kind}`,
		type: def.type,
		meta: { hp: 1 },
		movement: { speed: 0, repeat: false, backAndForth: false, physics: PHYSICS[def.physics] },
		velocity: { x: 0, y: 0, z: 0 },
		attacks: [],
		animations: {},
		model: {
			spawnSurfaceId: null,
			rootTransform: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, pivot: { x: 0, y: 0, z: 0 } },
			parts: def.parts,
		},
	};
	// Pickups keep the engine's collectible colliders so its overlap pickup works.
	if (def.pickup) blueprint.customEvents = { Lifetime: ["despawn"] };
	else blueprint.collisionOverride = { physics: def.solid ? "auto" : null, hurtbox: null, hitbox: null };
	return blueprint;
}
