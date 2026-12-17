// Quai Hon Hon: a river with two quays. Dahn shoots the bridge target to open the way north,
// then the trio climbs the Tour Hon Hon; the Golden Plunger waits on its top deck.
import { Box, Cyl, Cone, Pyramid, Ramp, Arch, Zone, Turds, Pads, Enclosure, Tube } from "./kit.js";
import { T } from "../text.js";

const SOUTH = 3;
const NORTH = 5;

function Terrain() {
	const t = [
		Box("quay-s", [90, 0, 25], [180, SOUTH, 50], "#b8a890", { tex: "dddCobble" }),
		Box("quay-n", [90, 0, 95], [180, NORTH, 50], "#b8a890", { tex: "dddCobble" }),
		Box("river-bed", [90, 0, 60], [180, 0.4, 20], "#3a3020"),
		Ramp("river-ramp-a", [40, 0.4, 54], [4, 2.6, 8], "#a89880", { rot: [0, 180, 0] }),
		Ramp("river-ramp-b", [150, 0.4, 54], [4, 2.6, 8], "#a89880", { rot: [0, 180, 0] }),
		Ramp("bridge", [120, SOUTH, 60], [6, 2, 20], "#c8b898", { tex: "stone-block" }),
		Box("bridge-rail-a", [116.8, SOUTH, 60], [0.4, 3.2, 20], "#8a7a6a"),
		Box("bridge-rail-b", [123.2, SOUTH, 60], [0.4, 3.2, 20], "#8a7a6a"),
		Box("barge-1", [30, 0.8, 53], [10, 1.6, 4], "#6a3a1a", { tex: "wood-planks" }),
		Box("barge-2", [80, 0.8, 53], [12, 1.6, 4], "#2a4a6a"),
		Box("barge-2-cabin", [77, 2.4, 53], [4, 1.6, 3], "#e8e0d0"),
		Box("edge-w", [0.5, 0, 60], [1, 30, 120], null, { mode: "invisible" }),
		Box("edge-e", [179.5, 0, 60], [1, 30, 120], null, { mode: "invisible" }),
		Box("edge-s", [90, 0, 0.5], [180, 30, 1], null, { mode: "invisible" }),
		Box("edge-n", [90, 0, 119.5], [180, 30, 1], null, { mode: "invisible" }),
		...Arch("arch-exit", 8, 25, 8, 6, "#9a8a7a", "img.signQuai", "x").map(Lift),

		// Tour Hon Hon: legs, a first deck (arena, top 9.6) and a top deck (top 15.6).
		Box("tower-leg-a", [56, NORTH, 96], [1, 4, 1], "#5a5a62"),
		Box("tower-leg-b", [64, NORTH, 96], [1, 4, 1], "#5a5a62"),
		Box("tower-leg-c", [56, NORTH, 104], [1, 4, 1], "#5a5a62"),
		Box("tower-leg-d", [64, NORTH, 104], [1, 4, 1], "#5a5a62"),
		Box("tower-deck-1", [60, 9, 100], [10, 0.6, 10], "#6a6a72", { tex: "metal-panel" }),
		Box("tower-deck-2", [60, 15, 100], [6, 0.6, 6], "#6a6a72", { tex: "metal-panel" }),
		Box("tower-mast-a", [57.5, 15.6, 102.5], [0.3, 5, 0.3], "#5a5a62"),
		Box("tower-mast-b", [62.5, 15.6, 102.5], [0.3, 5, 0.3], "#5a5a62"),
		Box("tower-mast-top", [60, 20.6, 102.5], [5.3, 0.3, 0.3], "#5a5a62"),
		Box("climb-a", [50, NORTH, 96], [3, 1.4, 3], "#8a8a92"),
		Box("climb-b", [50, NORTH, 102], [3, 2.8, 3], "#8a8a92"),
		Box("climb-c", [52, 8.6, 107], [3, 0.6, 3], "#8a8a92"),
		Box("climb-d", [67, 10.4, 100], [2.5, 0.6, 2.5], "#8a8a92"),
		Box("climb-e", [67, 11.8, 94], [2.5, 0.6, 2.5], "#8a8a92"),
		Box("climb-f", [61, 13.2, 92.5], [2.5, 0.6, 2.5], "#8a8a92"),
		Box("climb-g", [56, 14.6, 95.5], [2.5, 0.6, 2.5], "#8a8a92"),
		// Invisible rails round the first deck so a knockback can't throw the team off; the climb gaps stay open.
		Box("rail-s", [60, 9.6, 94.8], [10, 2.4, 0.4], null, { mode: "invisible" }),
		Box("rail-w", [54.8, 9.6, 99], [0.4, 2.4, 8], null, { mode: "invisible" }),
		Box("rail-n", [61, 9.6, 105.2], [8, 2.4, 0.4], null, { mode: "invisible" }),
		Box("rail-e1", [65.2, 9.6, 96.5], [0.4, 2.4, 3], null, { mode: "invisible" }),
		Box("rail-e2", [65.2, 9.6, 103.5], [0.4, 2.4, 3], null, { mode: "invisible" }),
	];
	// Parisian façades and blue roofs along both quays.
	for (let i = 0; i < 7; i++) {
		const x = 14 + i * 26;
		t.push(Box(`facade-s${i}`, [x, SOUTH, 4], [22, 9, 6], i % 2 ? "#e8dcc0" : "#f0e6d0"));
		t.push(Pyramid(`roof-s${i}`, [x, SOUTH + 9, 4], [22, 3, 6], "#4a5a8a"));
		if (x < 40 || x > 80) {
			t.push(Box(`facade-n${i}`, [x, NORTH, 116], [22, 10, 6], i % 2 ? "#f0e6d0" : "#e8dcc0"));
			t.push(Pyramid(`roof-n${i}`, [x, NORTH + 10, 116], [22, 3, 6], "#4a5a8a"));
		}
	}
	for (let i = 0; i < 6; i++) {
		t.push(Cyl(`lamp-s${i}`, [20 + i * 28, SOUTH, 47], [0.25, 4, 0.25], "#2a2a30"));
		t.push(Box(`stall-${i}`, [10 + i * 30, SOUTH, 40], [4, 1.4, 2], "#2a6a3a"));
	}
	t.push(Cone("tree-a", [100, SOUTH, 30], [3, 6, 3], "#4a8a3a"));
	t.push(Cone("tree-b", [140, NORTH, 90], [3, 6, 3], "#4a8a3a"));
	return t;
}

// The exit arch stands on the south quay, so lift it from the standard floor height to the quay top.
function Lift(object) {
	return { ...object, position: { ...object.position, y: object.position.y + SOUTH - 2 } };
}

const ARENA_FOES = ["deck-turd-1", "deck-turd-2", "deck-grunt-1", "deck-grunt-2"];

function Things(progress) {
	const things = [
		{ id: "poisson", kind: "poisson", pos: [40, SOUTH, 42], yaw: 0, talk: "poisson" },
		{ id: "gate-bridge", kind: "gate", pos: [120, SOUTH, 50.6], yaw: 0 },
		{ id: "target-bridge", kind: "target", pos: [127, NORTH, 74], yaw: 180 },
		{ id: "turd-1", kind: "turdling", pos: [60, SOUTH, 30] },
		{ id: "turd-2", kind: "turdling", pos: [90, SOUTH, 20] },
		{ id: "turd-3", kind: "turdling", pos: [130, SOUTH, 35] },
		{ id: "turd-4", kind: "turdling", pos: [160, SOUTH, 25] },
		{ id: "grunt-1", kind: "grunt", pos: [110, SOUTH, 40] },
		{ id: "grunt-2", kind: "grunt", pos: [70, SOUTH, 15] },
		{ id: "cannon-1", kind: "cannon", pos: [30, 2.4, 53], yaw: 180 },
		{ id: "turd-5", kind: "turdling", pos: [100, NORTH, 85] },
		{ id: "turd-6", kind: "turdling", pos: [130, NORTH, 100] },
		{ id: "turd-7", kind: "turdling", pos: [80, NORTH, 105] },
		{ id: "grunt-3", kind: "grunt", pos: [150, NORTH, 85] },
		{ id: "grunt-4", kind: "grunt", pos: [45, NORTH, 85] },
		{ id: "cannon-2", kind: "cannon", pos: [90, NORTH, 110], yaw: 180 },
		{ id: "lace-1", kind: "lace", pos: [84, 2.4, 53] },
		{ id: "lace-2", kind: "lace", pos: [170, SOUTH, 10] },
		{ id: "lace-3", kind: "lace", pos: [64, 9.6, 104] },
		{ id: "plunger-quai", kind: "goldenPlunger", pos: [60, 15.6, 99], hidden: true },
	];
	if (!progress.plungers.quai) {
		things.push(
			{ id: "deck-turd-1", kind: "turdling", pos: [57, 9.6, 97], hidden: true },
			{ id: "deck-turd-2", kind: "turdling", pos: [63, 9.6, 103], hidden: true },
			{ id: "deck-grunt-1", kind: "grunt", pos: [63, 9.6, 97], hidden: true },
			{ id: "deck-grunt-2", kind: "grunt", pos: [57, 9.6, 103], hidden: true },
		);
	}
	const coins = [[20, SOUTH, 30], [50, SOUTH, 20], [80, SOUTH, 35], [140, SOUTH, 20], [165, SOUTH, 40], [32, 2.4, 53], [120, 4.2, 62], [100, NORTH, 100], [150, NORTH, 105], [50, 6.4, 96], [52, 9.2, 107], [67, 12.4, 94]];
	coins.forEach((pos, i) => things.push({ id: `quai-coin-${i}`, kind: "coin", pos }));
	things.push(
		Tube([22, SOUTH, 33], 180),
		{ id: "bomber-1", kind: "bomber", pos: [70, 9, 30] },
		{ id: "bomber-2", kind: "bomber", pos: [140, 11, 95] },
		{ id: "knight-1", kind: "knight", pos: [110, NORTH, 95], yaw: 180 },
		{ id: "mimic-1", kind: "mimic", pos: [150, SOUTH, 45], yaw: 0 },
		// Over the deck-2 top (Dooky's bomb jump), out over the river (Dahn's double jump and dash), a crate nook,
		// a cushion launch and a corner behind the tree.
		...Pads("quai", [[[90, SOUTH, 32], 18]]),
		...Turds("quai", [
			[60, 19.5, 99],
			[100, 4.2, 62],
			[150, NORTH, 110],
			[90, 9.5, 32],
			[143, NORTH, 93],
		]),
		...Enclosure("quai-crates", [150, NORTH, 110]),
	);
	if (progress.night) {
		things.push(
			{ id: "ghost-quai", kind: "ghostTurd", pos: [77, 4.0, 53] },
			{ id: "night-bomber-1", kind: "bomber", pos: [40, 9, 20] },
			{ id: "night-bomber-2", kind: "bomber", pos: [120, 11, 100] },
			{ id: "night-cloud-1", kind: "cloud", pos: [95, SOUTH, 15] },
		);
	}
	return things;
}

export const QUAI = {
	id: "quai",
	name: "zone.quai",
	music: "mus.quai",
	difficulty: 1.15,

	Layout(progress) {
		return {
			id: "quai",
			size: [180, 40, 120],
			sky: ["#f0d0c0", "#a8b8e0", "#5a7ac8"],
			water: { topY: 1.9, tint: "#2a3a2a" },
			deathY: -8,
			terrain: Terrain(),
			triggers: [Zone("door-exit", 6, 20, 11, 30, SOUTH), Zone("cp-bridge", 114, 70, 126, 78, NORTH - 0.1), Zone("cp-tower", 46, 90, 54, 94, NORTH - 0.1), Zone("arena", 55, 95, 65, 105, 9.5)],
			spawns: { start: { pos: [16, 3.5, 25], yaw: 90 }, tube: { pos: [22, 3.5, 29], yaw: 90 } },
			doors: { "door-exit": { to: "hub", spawn: "fromQuai", zone: "zone.hub", lock: null } },
			checkpoints: { "cp-bridge": [120, 5.5, 74], "cp-tower": [50, 5.5, 92], arena: [60, 10.1, 100] },
			arena: { trigger: "arena", enemies: ARENA_FOES, reward: "plunger-quai" },
			things: Things(progress),
			pools: { poopBall: 6, stinkBomb: 6 },
		};
	},

	OnEnter(ctx) {
		if (ctx.progress.seen.includes("quai")) return;
		ctx.progress.seen.push("quai");
		ctx.Talk("quai.enter");
	},

	OnTargetHit(ctx, id) {
		if (id !== "target-bridge" || ctx.Gone("gate-bridge")) return;
		ctx.Remove("gate-bridge");
		ctx.Sfx("sfx.doorOpen");
		ctx.Toast(T("toast.gateOpen"));
	},
};
