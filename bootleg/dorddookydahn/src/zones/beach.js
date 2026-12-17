// Shneesshnoar Beach: sand, a pier and a giant sandcastle. Clog Crates block the castle ramp;
// the Golden Plunger appears in its courtyard once the goons up there are gone.
import { FLOOR, Box, Cyl, Ball, Cone, Ramp, Arch, Zone, Patches, Turds, Pads, Enclosure, Tube } from "./kit.js";

const UMBRELLAS = [[30, 30, "#e84a4a"], [60, 25, "#4ab0e8"], [95, 35, "#f2c020"], [130, 50, "#3aa84a"], [110, 85, "#e84ab0"]];

// Dry dunes drag at your feet (A7).
const SURFACES = [
	{ kind: "sand", x1: 85, z1: 8, x2: 118, z2: 28, top: FLOOR },
	{ kind: "sand", x1: 15, z1: 48, x2: 36, z2: 62, top: FLOOR },
];

function Terrain() {
	const t = [
		Box("sand", [80, 0, 55], [160, 2, 110], "#ecd9a0", { tex: "dddSand" }),
		Box("sea-bed", [80, -2, 135], [160, 1, 50], "#c8b070"),
		Ramp("shore", [80, -1, 112], [160, 3, 4], "#e0c888", { rot: [0, 180, 0] }),
		Box("edge-w", [0.5, -2, 80], [1, 30, 160], null, { mode: "invisible" }),
		Box("edge-e", [159.5, -2, 80], [1, 30, 160], null, { mode: "invisible" }),
		Box("edge-s", [80, -2, 0.5], [160, 30, 1], null, { mode: "invisible" }),
		Box("edge-n", [80, -2, 152], [160, 30, 1], null, { mode: "invisible" }),
		...Arch("arch-exit", 8, 40, 8, 6, "#c8a878", "img.signBeach", "x"),

		// Pier out over the sea.
		Box("pier", [120, FLOOR, 125], [5, 0.6, 50], "#8a6a4a", { tex: "wood-planks" }),
		Cyl("pier-post-a", [118, -1, 115], [0.6, 3, 0.6], "#5a4a3a"),
		Cyl("pier-post-b", [122, -1, 130], [0.6, 3, 0.6], "#5a4a3a"),
		Cyl("pier-post-c", [118, -1, 145], [0.6, 3, 0.6], "#5a4a3a"),

		// The giant sandcastle: base top at y 6, ramp up its east side.
		Box("castle-base", [50, FLOOR, 75], [24, 4, 24], "#e8cf90", { tex: "dddSand" }),
		Ramp("castle-ramp", [69, FLOOR, 75], [6, 4, 14], "#e0c888", { rot: [0, -90, 0] }),
		Box("ramp-wall-a", [69, FLOOR, 71.7], [14, 4.6, 0.5], "#e8cf90"),
		Box("ramp-wall-b", [69, FLOOR, 78.3], [14, 4.6, 0.5], "#e8cf90"),
		Cyl("castle-tower-a", [39, 6, 64], [4, 5, 4], "#e8cf90"),
		Cyl("castle-tower-b", [61, 6, 64], [4, 5, 4], "#e8cf90"),
		Cyl("castle-tower-c", [39, 6, 86], [4, 5, 4], "#e8cf90"),
		Cyl("castle-tower-d", [61, 6, 86], [4, 5, 4], "#e8cf90"),
		Cone("castle-cap-a", [39, 11, 64], [4.4, 3, 4.4], "#d8b870"),
		Cone("castle-cap-b", [61, 11, 64], [4.4, 3, 4.4], "#d8b870"),
		Cone("castle-cap-c", [39, 11, 86], [4.4, 3, 4.4], "#d8b870"),
		Cone("castle-cap-d", [61, 11, 86], [4.4, 3, 4.4], "#d8b870"),
		Box("castle-keep", [50, 6, 82], [8, 4, 5], "#e8cf90"),
		Box("castle-flag", [50, 10, 82], [0.2, 3, 0.2], "#8a6a4a"),
		Box("castle-banner", [51, 12, 82], [2, 1, 0.1], "#3a8ae8"),

		// Lifeguard tower and a tall rock (Dooky-only shell on top).
		Box("lifeguard-legs", [140, FLOOR, 70], [3, 3, 3], "#f2f2f2"),
		Box("lifeguard-cabin", [140, 5, 70], [3.4, 2.2, 3.4], "#e84a4a"),
		Box("tall-rock", [150, FLOOR, 92], [4, 3, 4], "#8a8a82", { tex: "stone-block" }),
		Ball("rock-a", [20, FLOOR, 100], [4, 2.5, 3.5], "#8a8a82"),
		Ball("rock-b", [100, FLOOR, 104], [3, 2, 3], "#8a8a82"),
	];
	// Invisible rails round the sandcastle top (knockback); the ramp entry on the east side stays open.
	t.push(
		Box("rail-w", [37.8, 6, 75], [0.4, 2.5, 24], null, { mode: "invisible" }),
		Box("rail-n", [50, 6, 87.2], [24, 2.5, 0.4], null, { mode: "invisible" }),
		Box("rail-s", [50, 6, 62.8], [24, 2.5, 0.4], null, { mode: "invisible" }),
		Box("rail-e1", [62.2, 6, 67.3], [0.4, 2.5, 8.6], null, { mode: "invisible" }),
		Box("rail-e2", [62.2, 6, 82.7], [0.4, 2.5, 8.6], null, { mode: "invisible" }),
		...Patches(SURFACES),
	);
	for (const [x, z, color] of UMBRELLAS) {
		t.push(Cyl(`umbrella-pole-${x}`, [x, FLOOR, z], [0.2, 3, 0.2], "#f2f2f2"));
		t.push(Cone(`umbrella-top-${x}`, [x, 5, z], [4, 1.2, 4], color, { collision: "none" }));
		t.push(Box(`towel-${x}`, [x + 2, FLOOR, z + 1], [1.6, 0.05, 3], color));
	}
	for (const [i, x, z] of [[0, 12, 70], [1, 145, 20], [2, 90, 95], [3, 25, 15]]) {
		t.push(Cyl(`palm-trunk-${i}`, [x, FLOOR, z], [0.7, 6, 0.7], "#8a6a3a", { rot: [0, 0, 8] }));
		t.push(Cone(`palm-leaves-${i}`, [x + 0.8, 7.6, z], [5, 1.4, 5], "#3a9a3a", { collision: "none" }));
	}
	return t;
}

const ARENA_FOES = ["top-turd-1", "top-turd-2", "top-turd-3", "top-grunt-1", "top-grunt-2"];

function Things(progress) {
	const things = [
		{ id: "shnee", kind: "shnee", pos: [100, FLOOR, 62], yaw: 200, talk: "shnee" },
		{ id: "turd-1", kind: "turdling", pos: [40, FLOOR, 40] },
		{ id: "turd-2", kind: "turdling", pos: [75, FLOOR, 50] },
		{ id: "turd-3", kind: "turdling", pos: [110, FLOOR, 30] },
		{ id: "turd-4", kind: "turdling", pos: [130, FLOOR, 90] },
		{ id: "turd-5", kind: "turdling", pos: [85, FLOOR, 80] },
		{ id: "grunt-1", kind: "grunt", pos: [60, FLOOR, 45] },
		{ id: "grunt-2", kind: "grunt", pos: [120, FLOOR, 60] },
		{ id: "grunt-3", kind: "grunt", pos: [90, FLOOR, 100] },
		{ id: "cannon-1", kind: "cannon", pos: [25, FLOOR, 85], yaw: 90 },
		{ id: "cannon-2", kind: "cannon", pos: [120, 2.6, 140], yaw: 180 },
		...[72.6, 74.2, 75.8, 77.4].flatMap((z, i) => [
			{ id: `clog-${i}`, kind: "crate", pos: [76.8, FLOOR, z] },
			{ id: `clog-top-${i}`, kind: "crate", pos: [76.8, FLOOR + 1.6, z] },
		]),
		{ id: "shell-1", kind: "shell", pos: [120, 2.6, 147] },
		{ id: "shell-2", kind: "shell", pos: [20, FLOOR, 20] },
		{ id: "shell-3", kind: "shell", pos: [140, 7.2, 70] },
		{ id: "shell-4", kind: "shell", pos: [50, FLOOR, 92] },
		{ id: "shell-5", kind: "shell", pos: [150, 5, 92] },
		{ id: "plunger-beach", kind: "goldenPlunger", pos: [50, 6, 72], hidden: true },
	];
	if (!progress.plungers.beach) {
		things.push(
			{ id: "top-turd-1", kind: "turdling", pos: [44, 6, 70], hidden: true },
			{ id: "top-turd-2", kind: "turdling", pos: [56, 6, 70], hidden: true },
			{ id: "top-turd-3", kind: "turdling", pos: [50, 6, 66], hidden: true },
			{ id: "top-grunt-1", kind: "grunt", pos: [44, 6, 78], hidden: true },
			{ id: "top-grunt-2", kind: "grunt", pos: [56, 6, 78], hidden: true },
		);
	}
	const coins = [[20, 50], [45, 20], [70, 30], [100, 20], [130, 35], [150, 50], [100, 75], [70, 95], [30, 60], [120, 120]];
	coins.forEach(([x, z], i) => things.push({ id: `beach-coin-${i}`, kind: "coin", pos: [x, z === 120 ? 2.6 : FLOOR, z] }));
	things.push(
		Tube([22, FLOOR, 48], 180),
		{ id: "bomber-1", kind: "bomber", pos: [60, 8, 30] },
		{ id: "bomber-2", kind: "bomber", pos: [120, 8, 80] },
		{ id: "mimic-1", kind: "mimic", pos: [35, FLOOR, 30], yaw: 90 },
		{ id: "cloud-1", kind: "cloud", pos: [100, FLOOR, 50] },
		// The sandcastle keep (cushion on the castle top), out past the pier end (Dahn), a crate nook,
		// the tall rock (Dooky) and a launch-through over the dunes.
		...Pads("beach", [
			[[56, 6, 84], 14, 4, 252],
			[[130, FLOOR, 20], 17],
		]),
		...Turds("beach", [
			[51.5, 10, 82.5],
			[120, 4.5, 156],
			[30, FLOOR, 100],
			[150.8, 5, 92.8],
			[130, 8.5, 20],
		]),
		...Enclosure("beach-crates", [30, FLOOR, 100]),
	);
	if (progress.night) {
		things.push(
			{ id: "ghost-beach", kind: "ghostTurd", pos: [121.5, 2.6, 149] },
			{ id: "night-mimic-1", kind: "mimic", pos: [60, FLOOR, 18], yaw: 0 },
			{ id: "night-cloud-1", kind: "cloud", pos: [130, FLOOR, 80] },
			{ id: "night-bomber-1", kind: "bomber", pos: [90, 8, 90] },
		);
	}
	return things;
}

export const BEACH = {
	id: "beach",
	name: "zone.beach",
	music: "mus.beach",
	difficulty: 1.3,

	Layout(progress) {
		return {
			id: "beach",
			size: [160, 40, 160],
			sky: ["#fff2c8", "#8ad0f2", "#3a8ae0"],
			water: { topY: 1.4, tint: "#1a5a7a" },
			deathY: -8,
			terrain: Terrain(),
			triggers: [Zone("door-exit", 6, 35, 11, 45), Zone("cp-ramp", 72, 70, 76, 80), Zone("arena", 40, 66, 60, 84, 5.9)],
			spawns: { start: { pos: [16, 2.5, 40], yaw: 90 }, tube: { pos: [22, 2.5, 44], yaw: 90 } },
			surfaces: SURFACES,
			doors: { "door-exit": { to: "hub", spawn: "fromBeach", zone: "zone.hub", lock: null } },
			checkpoints: { "cp-ramp": [79, 2.5, 75], arena: [50, 6.5, 70] },
			arena: { trigger: "arena", enemies: ARENA_FOES, reward: "plunger-beach" },
			things: Things(progress),
			pools: { poopBall: 6, stinkBomb: 6 },
		};
	},

	OnEnter(ctx) {
		if (ctx.progress.seen.includes("beach")) return;
		ctx.progress.seen.push("beach");
		ctx.Talk("beach.enter");
	},
};
