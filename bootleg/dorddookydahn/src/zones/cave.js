// EarWax Caverns: sticky tunnels, pits to jump, a wax gate opened by Dahn's target, and Scarry EarWax.
import { Box, Ball, Cone, Zone, Patches, Turds, Enclosure, Tube } from "./kit.js";
import { EarwaxBoss, SpawnBoss } from "../bosses.js";
import { T } from "../text.js";

const F = 2;
const CENTER = [70, F, 140];
const ARENA = { center: CENTER, radius: 19 };
const MINIONS = ["minion-1", "minion-2", "minion-3", "minion-4", "minion-5", "minion-6"];
const ROCK = "#4a3a22";

function Terrain() {
	const t = [
		// Floor pieces: the gaps between them are pits.
		Box("floor-entry", [70, 0, 25], [20, 2, 50], "#6a5428", { tex: "dddWax" }),
		Box("floor-a1", [70, 0, 60], [80, 2, 20], "#6a5428", { tex: "dddWax" }),
		Box("floor-a2", [70, 0, 82], [80, 2, 16], "#6a5428", { tex: "dddWax" }),
		Box("floor-b", [70, 0, 102], [24, 2, 20], "#6a5428", { tex: "dddWax" }),
		Box("floor-boss", [70, 0, 140], [60, 2, 56], "#7a6230", { tex: "dddWax" }),
		Box("stone-1", [40, 0, 72], [3, 2, 3], "#8a6a2a"),
		Box("stone-2", [100, 0, 72], [3, 2, 3], "#8a6a2a"),

		// Walls.
		Box("wall-entry-w", [55, F, 25], [10, 14, 50], ROCK, { tex: "stone-block" }),
		Box("wall-entry-e", [85, F, 25], [10, 14, 50], ROCK, { tex: "stone-block" }),
		Box("wall-a-w", [25, F, 71], [10, 14, 42], ROCK, { tex: "stone-block" }),
		Box("wall-a-e", [115, F, 71], [10, 14, 42], ROCK, { tex: "stone-block" }),
		Box("wall-a-sw", [42, F, 49], [24, 14, 2], ROCK),
		Box("wall-a-se", [98, F, 49], [24, 14, 2], ROCK),
		Box("wall-a-nw", [48.5, F, 91], [37, 14, 2], ROCK),
		Box("wall-a-ne", [91.5, F, 91], [37, 14, 2], ROCK),
		Box("ledge-target", [52, F, 88.5], [3, 7, 3], "#8a6a2a"),
		Box("wall-b-w", [62.5, F, 102], [9, 14, 20], ROCK),
		Box("wall-b-e", [77.5, F, 102], [9, 14, 20], ROCK),
		Box("wall-boss-s-w", [46, F, 113], [24, 14, 2], ROCK),
		Box("wall-boss-s-e", [94, F, 113], [24, 14, 2], ROCK),
		Box("wall-boss-w", [38, F, 140], [4, 14, 56], ROCK),
		Box("wall-boss-e", [102, F, 140], [4, 14, 56], ROCK),
		Box("wall-boss-n", [70, F, 167], [68, 14, 2], ROCK),
		Box("edge-s", [70, 0, 0.5], [140, 30, 1], null, { mode: "invisible" }),
	];
	// Stalagmites and glowing mushrooms for mood.
	const spikes = [[40, 56], [100, 64], [55, 86], [90, 80], [45, 125], [95, 155], [48, 160], [92, 122]];
	spikes.forEach(([x, z], i) => t.push(Cone(`spike-${i}`, [x, F, z], [2, 4 + (i % 3), 2], "#8a6a2a")));
	const glows = [[64, 20, "#6affd0"], [76, 40, "#f2c020"], [40, 62, "#6affd0"], [100, 85, "#ff8a3a"], [62, 100, "#6affd0"], [80, 104, "#f2c020"], [44, 150, "#ff8a3a"], [96, 135, "#6affd0"]];
	glows.forEach(([x, z, color], i) => t.push(Ball(`glow-${i}`, [x, F, z], [0.8, 0.8, 0.8], color, { tex: "energy-core", collision: "none" })));
	return [...t, ...Patches(SURFACES)];
}

// Sticky wax pools slow the team and sap their jumps (A7).
const SURFACES = [
	{ kind: "wax", x1: 55, z1: 54, x2: 85, z2: 66, top: F },
	{ kind: "wax", x1: 40, z1: 76, x2: 60, z2: 88, top: F },
];

function Things(progress) {
	const things = [
		{ id: "blob-1", kind: "waxblob", pos: [60, F, 60] },
		{ id: "blob-2", kind: "waxblob", pos: [85, F, 82] },
		{ id: "blob-3", kind: "waxblob", pos: [70, F, 30] },
		{ id: "wraith-1", kind: "wraith", pos: [50, 4, 64] },
		{ id: "wraith-2", kind: "wraith", pos: [92, 4, 58] },
		{ id: "wraith-3", kind: "wraith", pos: [70, 4, 100] },
		{ id: "wraith-4", kind: "wraith", pos: [60, 4, 84] },
		{ id: "turd-1", kind: "turdling", pos: [75, F, 15] },
		{ id: "turd-2", kind: "turdling", pos: [45, F, 80] },
		{ id: "turd-3", kind: "turdling", pos: [100, F, 82] },
		{ id: "cannon-1", kind: "cannon", pos: [100, F, 56], yaw: 270 },
		{ id: "gate-wax", kind: "gate", pos: [70, F, 92.2], yaw: 0 },
		{ id: "target-wax", kind: "target", pos: [52, 9, 88.5], yaw: 180 },
		{ id: "clog-1", kind: "crate", pos: [66.8, F, 111] },
		{ id: "clog-2", kind: "crate", pos: [68.4, F, 111] },
		{ id: "clog-3", kind: "crate", pos: [70, F, 111] },
		{ id: "clog-4", kind: "crate", pos: [71.6, F, 111] },
		{ id: "clog-5", kind: "crate", pos: [73.2, F, 111] },
	];
	if (!progress.bosses.earwax) {
		things.push({ id: "earwax-boss", kind: "bossEarwax", pos: [70, F, 150], yaw: 180 });
		for (const id of MINIONS) things.push({ id, kind: "waxblob", pos: [70, F, 140], hidden: true });
	}
	if (!progress.waxSeal) things.push({ id: "waxSeal", kind: "waxSeal", pos: [70, F, 140], hidden: !progress.bosses.earwax });
	const coins = [[70, 40], [50, 70], [90, 70], [70, 85], [40, 72], [100, 72], [70, 120]];
	coins.forEach(([x, z], i) => things.push({ id: `cave-coin-${i}`, kind: "coin", pos: [x, F, z] }));
	things.push(
		Tube([63, F, 16], 0),
		{ id: "cloud-1", kind: "cloud", pos: [60, F, 75] },
		{ id: "cloud-2", kind: "cloud", pos: [85, F, 60] },
		{ id: "cloud-3", kind: "cloud", pos: [70, F, 100] },
		// The target ledge (Dooky's bomb jump), a crate nook, over the first pit, and deep in a wax pool.
		...Turds("cave", [
			[51, 9, 87.4],
			[45, F, 62],
			[85, 3.6, 72],
			[58, F, 86],
		]),
		...Enclosure("cave-crates", [45, F, 62]),
	);
	if (progress.night) {
		things.push(
			{ id: "ghost-cave", kind: "ghostTurd", pos: [70, F, 104] },
			{ id: "night-cloud-1", kind: "cloud", pos: [50, F, 58] },
			{ id: "night-cloud-2", kind: "cloud", pos: [90, F, 85] },
			{ id: "night-mimic-1", kind: "mimic", pos: [75, F, 106], yaw: 180 },
		);
	}
	return things;
}

export const CAVE = {
	id: "cave",
	name: "zone.cave",
	music: "mus.cave",
	difficulty: 1.6,
	boss: null,

	Layout(progress) {
		return {
			id: "cave",
			size: [140, 40, 170],
			sky: ["#2a1e0a", "#1a1208", "#0a0804"],
			water: null,
			deathY: -6,
			terrain: Terrain(),
			triggers: [Zone("door-exit", 62, 1.5, 78, 6), Zone("cp-a", 50, 52, 90, 58), Zone("cp-b", 62, 94, 78, 100), Zone("cp-boss", 50, 116, 90, 120), Zone("boss-arena", 52, 122, 88, 158)],
			spawns: { start: { pos: [70, 2.5, 10], yaw: 0 }, tube: { pos: [67, 2.5, 19], yaw: 0 } },
			surfaces: SURFACES,
			doors: { "door-exit": { to: "hub", spawn: "fromCave", zone: "zone.hub", lock: null } },
			checkpoints: { "cp-a": [70, 2.5, 54], "cp-b": [70, 2.5, 97], "cp-boss": [70, 2.5, 118] },
			things: Things(progress),
			pools: { waxBall: 8, poopBall: 4 },
		};
	},

	Setup(ctx) {
		this.boss = ctx.progress.bosses.earwax ? null : SpawnBoss(ctx, EarwaxBoss, "earwax-boss", 525, ARENA, MINIONS);
	},

	OnEnter(ctx) {
		if (ctx.progress.seen.includes("cave")) return;
		ctx.progress.seen.push("cave");
		ctx.Talk("cave.enter");
	},

	OnTargetHit(ctx, id) {
		if (id !== "target-wax" || ctx.Gone("gate-wax")) return;
		ctx.Remove("gate-wax");
		ctx.Sfx("sfx.doorOpen");
		ctx.Toast(T("toast.gateOpen"));
	},

	OnTrigger(ctx, id) {
		if (id !== "boss-arena" || !this.boss || ctx.Flag("bossStarted")) return;
		ctx.SetFlag("bossStarted");
		this.boss.Begin("boss.earwax.intro", "mus.bossEarwax");
	},

	Objective(ctx) {
		if (!ctx.progress.bosses.earwax) return T("objective.boss", { boss: T("boss.earwax") });
		return null;
	},
};
