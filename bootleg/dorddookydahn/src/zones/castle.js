// Castle Plopsworth: climb the stair pillars around the keep, then fight Mr Shitty on the roof (top y 22).
import { FLOOR, Box, Cyl, Cone, Zone, Turds, Pads, Enclosure, Tube } from "./kit.js";
import { ShittyBoss, SpawnBoss } from "../bosses.js";
import { T } from "../text.js";

const ROOF = 22;
const CENTER = [60, ROOF, 75];
const ARENA = { center: CENTER, radius: 19 };
const MINIONS = ["minion-1", "minion-2", "minion-3", "minion-4", "minion-5", "minion-6"];
const STONE = "#8a7aa8";

function Terrain() {
	const t = [
		Box("ground", [60, 0, 60], [120, 2, 120], "#6a6a5a", { tex: "dddCobble" }),
		Box("keep", [60, FLOOR, 75], [44, ROOF - FLOOR, 44], STONE, { tex: "stone-block" }),
		Box("roof-floor", [60, ROOF - 0.1, 75], [44, 0.1, 44], "#5a4a6a"),
		Box("edge-w", [0.5, 0, 60], [1, 60, 120], null, { mode: "invisible" }),
		Box("edge-e", [119.5, 0, 60], [1, 60, 120], null, { mode: "invisible" }),
		Box("edge-s", [60, 0, 0.5], [120, 60, 1], null, { mode: "invisible" }),
		Box("edge-n", [60, 0, 119.5], [120, 60, 1], null, { mode: "invisible" }),
		Box("courtyard-wall-w", [20, FLOOR, 25], [1.5, 6, 50], "#7a6a8a"),
		Box("courtyard-wall-e", [100, FLOOR, 25], [1.5, 6, 50], "#7a6a8a"),
		Box("gate-arch", [60, FLOOR, 52.6], [8, 8, 0.6], "#2a1a2a"),
	];
	// Crenellations around the roof edge keep most falls off the arena.
	for (let i = 0; i < 11; i++) {
		const x = 40 + i * 4;
		t.push(Box(`cren-s${i}`, [x, ROOF, 53.6], [2, 1.2, 0.8], STONE));
		if (x < 72 || x > 80) t.push(Box(`cren-n${i}`, [x, ROOF, 96.4], [2, 1.2, 0.8], STONE));
		t.push(Box(`cren-w${i}`, [38.6, ROOF, 55 + i * 4], [0.8, 1.2, 2], STONE));
		t.push(Box(`cren-e${i}`, [81.4, ROOF, 55 + i * 4], [0.8, 1.2, 2], STONE));
	}
	// Corner towers.
	for (const [i, x, z] of [[0, 38, 53], [1, 82, 53], [2, 38, 97], [3, 82, 97]]) {
		t.push(Cyl(`tower-${i}`, [x, FLOOR, z], [6, ROOF + 6 - FLOOR, 6], "#9a8ab8", { tex: "stone-block" }));
		t.push(Cone(`tower-roof-${i}`, [x, ROOF + 6, z], [7, 5, 7], i % 2 ? "#5a6ad8" : "#d84a8a"));
	}
	// Stair pillars: up the west face (south to north), then along the north face (west to east).
	for (let i = 0; i < 8; i++) {
		const top = 3.2 + i * 1.25;
		t.push(Box(`stair-w${i}`, [34, FLOOR, 58 + i * 5], [4, top - FLOOR, 4], "#a89ac8"));
	}
	t.push(Box("stair-corner", [35, FLOOR, 100], [4, 12.6 - FLOOR, 4], "#a89ac8"));
	for (let j = 0; j < 8; j++) {
		const top = 13.2 + j * 1.25;
		t.push(Box(`stair-n${j}`, [41 + j * 5, FLOOR, 101], [4, top - FLOOR, 4], "#a89ac8"));
	}
	// A lone pillar beyond the top stair: only Dahn's double jump (and dash) makes the gap.
	t.push(Box("secret-pillar", [76, FLOOR, 116], [3, 19.4, 3], "#a89ac8"));
	// Invisible rails above the crenellations (north side leaves the stair entry open).
	t.push(Box("rail-s", [60, ROOF, 53.2], [44, 8, 0.4], null, { mode: "invisible" }));
	t.push(Box("rail-w", [38.2, ROOF, 75], [0.4, 8, 44], null, { mode: "invisible" }));
	t.push(Box("rail-e", [81.8, ROOF, 75], [0.4, 8, 44], null, { mode: "invisible" }));
	t.push(Box("rail-n", [55, ROOF, 96.8], [34, 8, 0.4], null, { mode: "invisible" }));
	return t;
}

function Things(progress) {
	const things = [
		{ id: "turd-1", kind: "turdling", pos: [50, FLOOR, 30] },
		{ id: "turd-2", kind: "turdling", pos: [70, FLOOR, 35] },
		{ id: "grunt-1", kind: "grunt", pos: [60, FLOOR, 40] },
		{ id: "grunt-2", kind: "grunt", pos: [30, FLOOR, 50] },
		{ id: "cannon-1", kind: "cannon", pos: [25, FLOOR, 70], yaw: 90 },
		{ id: "cannon-2", kind: "cannon", pos: [60, FLOOR, 110], yaw: 180 },
		{ id: "wraith-1", kind: "wraith", pos: [30, 10, 75] },
		{ id: "wraith-2", kind: "wraith", pos: [50, 16, 106] },
		{ id: "wraith-3", kind: "wraith", pos: [72, 20, 106] },
		{ id: "turd-3", kind: "turdling", pos: [34, 11.95, 93] },
	];
	if (!progress.bosses.shitty) {
		things.push({ id: "shitty-boss", kind: "bossShitty", pos: [60, ROOF, 70], yaw: 0 });
		for (const id of MINIONS) things.push({ id, kind: "turdling", pos: [60, ROOF, 75], hidden: true });
	}
	const coins = [[40, 20], [80, 20], [34, 4.4, 58], [34, 8.2, 73], [34, 11.95, 93], [56, 18.2, 101], [71, 21.95, 101]];
	coins.forEach((c, i) => things.push({ id: `castle-coin-${i}`, kind: "coin", pos: c.length === 2 ? [c[0], FLOOR, c[1]] : c }));
	things.push(
		Tube([68, FLOOR, 14], 0),
		{ id: "knight-1", kind: "knight", pos: [45, FLOOR, 30], yaw: 0 },
		{ id: "knight-2", kind: "knight", pos: [75, FLOOR, 45], yaw: 180 },
		{ id: "bomber-1", kind: "bomber", pos: [30, 14, 80] },
		{ id: "cloud-1", kind: "cloud", pos: [50, FLOOR, 20] },
		// Above the courtyard wall (cushion), a crate nook, and the lone pillar past the top stair (Dahn).
		...Pads("castle", [[[24, FLOOR, 30], 18]]),
		...Turds("castle", [
			[24, 9, 30],
			[90, FLOOR, 40],
			[76, 21.4, 116],
		]),
		...Enclosure("castle-crates", [90, FLOOR, 40]),
	);
	if (progress.night) {
		things.push(
			{ id: "ghost-castle", kind: "ghostTurd", pos: [60, ROOF, 75] },
			{ id: "night-knight-1", kind: "knight", pos: [65, FLOOR, 25], yaw: 0 },
			{ id: "night-bomber-1", kind: "bomber", pos: [80, 12, 100] },
		);
	}
	return things;
}

export const CASTLE = {
	id: "castle",
	name: "zone.castle",
	music: "mus.castle",
	difficulty: 1.9,
	boss: null,

	Layout(progress) {
		return {
			id: "castle",
			size: [120, 60, 120],
			sky: ["#f28a4a", "#a84a8a", "#3a1a5a"],
			water: null,
			deathY: -10,
			terrain: Terrain(),
			triggers: [Zone("door-exit", 54, 1.5, 66, 6), Zone("cp-stairs", 30, 52, 38, 60), Zone("cp-north", 32, 97, 46, 105, 11), Zone("boss-arena", 40, 56, 80, 95, ROOF - 0.2)],
			spawns: { start: { pos: [60, 2.5, 10], yaw: 0 }, tube: { pos: [64, 2.5, 18], yaw: 0 } },
			doors: { "door-exit": { to: "hub", spawn: "fromCastle", zone: "zone.hub", lock: null } },
			checkpoints: { "cp-stairs": [34, 4, 56], "cp-north": [41, 13.7, 101], "boss-arena": [76, ROOF + 0.5, 92] },
			things: Things(progress),
			pools: { poopBall: 10, marker: 6, stinkBomb: 4 },
		};
	},

	Setup(ctx) {
		this.boss = ctx.progress.bosses.shitty ? null : SpawnBoss(ctx, ShittyBoss, "shitty-boss", 1125, ARENA, MINIONS);
	},

	OnEnter(ctx) {
		if (ctx.progress.seen.includes("castle")) return;
		ctx.progress.seen.push("castle");
		ctx.Talk("castle.enter");
	},

	OnTrigger(ctx, id) {
		if (id !== "boss-arena" || !this.boss || ctx.Flag("bossStarted")) return;
		ctx.SetFlag("bossStarted");
		this.boss.Begin("boss.shitty.intro", "mus.bossShitty");
	},

	Objective(ctx) {
		if (!ctx.progress.bosses.shitty) return T("objective.boss", { boss: T("boss.shitty") });
		return null;
	},
};
