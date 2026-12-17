// Piazza Cappuccino: an Italian square. The Golden Plunger waits on the Palazzo roof (Dooky's legs needed).
import { FLOOR, Box, Cyl, Ball, Cone, Sign, Arch, Zone, Turds, Pads, Enclosure, Tube } from "./kit.js";

const HOUSE_COLORS = ["#e8a87a", "#f2d27a", "#d88a8a", "#e8c8a0", "#c8a0d8", "#e89a6a"];
const XS = [15, 38, 61, 84, 107, 129];

function Houses() {
	const t = [];
	XS.forEach((x, i) => {
		const north = [12, 10, 14, 11, 13, 12][i];
		const south = [11, 13, 10, 12, 9, 12][i];
		t.push(Box(`house-n${i}`, [x, FLOOR, 131], [22, north, 16], HOUSE_COLORS[i]));
		t.push(Box(`roof-n${i}`, [x, FLOOR + north, 131], [23, 0.6, 17], "#b0502a"));
		t.push(Box(`house-s${i}`, [x, FLOOR, 9], [22, south, 18], HOUSE_COLORS[(i + 3) % 6]));
		t.push(Box(`roof-s${i}`, [x, FLOOR + south, 9], [23, 0.6, 19], "#b0502a"));
		for (const dx of [-5, 5]) {
			t.push(Box(`shutter-n${i}${dx}`, [x + dx, 6, 122.9], [2.2, 3, 0.3], "#3a7a4a"));
			t.push(Box(`shutter-s${i}${dx}`, [x + dx, 6, 18.1], [2.2, 3, 0.3], "#3a7a4a"));
		}
	});
	return t;
}

function Terrain() {
	return [
		Box("ground", [70, 0, 70], [140, 2, 140], "#b8a890", { tex: "dddCobble" }),
		...Houses(),
		Box("west-a", [5, FLOOR, 40], [10, 10, 44], "#e8c8a0"),
		Box("west-b", [5, FLOOR, 102], [10, 12, 40], "#d8b890"),
		Box("east-a", [135, FLOOR, 50], [10, 12, 64], "#e8b08a"),
		Box("edge-e", [139.5, FLOOR, 70], [1, 20, 140], null, { mode: "invisible" }),
		Box("edge-w", [0.5, FLOOR, 70], [1, 20, 140], null, { mode: "invisible" }),
		...Arch("arch-exit", 11, 70, 8, 6, "#9a8a7a", "img.signPiazza", "x"),

		// Fountain with a very proud poop statue.
		Cyl("fountain", [70, FLOOR, 70], [12, 1, 12], "#d8d0c0", { tex: "stone-block" }),
		Cyl("fountain-water", [70, FLOOR, 70], [10.5, 1.1, 10.5], "#4a8ab8"),
		Box("obelisk", [70, 3, 70], [1.2, 8, 1.2], "#e8e0d0"),
		Ball("statue-1", [70, 11, 70], [2, 1, 2], "#6b4423"),
		Ball("statue-2", [70, 11.8, 70], [1.4, 0.9, 1.4], "#6b4423"),

		// Caffè Capochina terrace (north-west) and Pizzeria L'abizzo (south).
		Sign("cafe-sign", [15, 7, 122.8], [12, 2.4, 0.3], "img.signCafe", "#f6efe0", "back"),
		Box("cafe-awning", [15, 6, 120], [14, 0.3, 5], "#c83a3a"),
		Cyl("table-1", [10, FLOOR, 112], [1.6, 1.1, 1.6], "#f2f2f2"),
		Cyl("table-2", [20, FLOOR, 112], [1.6, 1.1, 1.6], "#f2f2f2"),
		Cyl("table-3", [15, FLOOR, 106], [1.6, 1.1, 1.6], "#f2f2f2"),
		Sign("pizza-sign", [107, 7, 18.2], [12, 2.4, 0.3], "img.signPizzeria", "#2a6a2a", "front"),
		Box("pizza-awning", [107, 6, 20.5], [14, 0.3, 5], "#2a8a3a"),

		// Market stall (a Golden Bean sits on its roof).
		Box("stall", [40, FLOOR, 40], [4, 2.2, 3], "#c8964a"),
		Box("stall-roof", [40, 4.2, 40], [5, 0.3, 4], "#e84a4a"),
		Box("stall-crate", [43.5, FLOOR, 40], [1.6, 1.4, 1.6], "#a0703a", { tex: "wood-planks" }),

		// The Palazzo: arena on the roof (top at y 10), reached by steps along its north passage.
		Box("palazzo", [120, FLOOR, 101], [32, 8, 34], "#e8c8a0", { tex: "stone-block" }),
		Box("parapet-s", [120, 10, 84.4], [32, 1.4, 0.8], "#c8b090"),
		Box("rail-s", [120, 11.4, 84.4], [32, 2.6, 0.8], null, { mode: "invisible" }),
		Box("parapet-e", [135.6, 10, 101], [0.8, 1.4, 34], "#c8b090"),
		Box("rail-e", [135.6, 11.4, 101], [0.8, 2.6, 34], null, { mode: "invisible" }),
		Box("parapet-w", [104.4, 10, 101], [0.8, 1.4, 34], "#c8b090"),
		Box("rail-w", [104.4, 11.4, 101], [0.8, 2.6, 34], null, { mode: "invisible" }),
		Box("step-1", [108, FLOOR, 120.5], [3, 1.4, 4.6], "#d8c0a0"),
		Box("step-2", [112, FLOOR, 120.5], [3, 2.8, 4.6], "#d8c0a0"),
		Box("step-3", [116, FLOOR, 120.5], [3, 4.2, 4.6], "#d8c0a0"),
		Box("step-4", [120, FLOOR, 120.5], [3, 5.0, 4.6], "#d8c0a0"),
		Box("chimney-1", [110, 10, 92], [1.5, 3, 1.5], "#b0502a"),
		Box("chimney-2", [130, 10, 110], [1.5, 3, 1.5], "#b0502a"),
		Cyl("flagpole", [130, 10, 90], [0.2, 6, 0.2], "#f2f2f2"),
		Box("flag", [131, 14.5, 90], [2, 1.2, 0.1], "#3a9a4a"),
	];
}

const ARENA_FOES = ["roof-turd-1", "roof-turd-2", "roof-turd-3", "roof-grunt-1", "roof-grunt-2", "roof-cannon"];

function Things(progress) {
	const taken = progress.plungers.piazza;
	const things = [
		{ id: "capochina", kind: "capochina", pos: [18, FLOOR, 116], yaw: 180, talk: "capochina" },
		{ id: "pizza", kind: "pizza", pos: [107, FLOOR, 23], yaw: 0, talk: "pizza" },
		{ id: "turd-1", kind: "turdling", pos: [50, FLOOR, 50] },
		{ id: "turd-2", kind: "turdling", pos: [60, FLOOR, 92] },
		{ id: "turd-3", kind: "turdling", pos: [82, FLOOR, 40] },
		{ id: "turd-4", kind: "turdling", pos: [90, FLOOR, 85] },
		{ id: "turd-5", kind: "turdling", pos: [45, FLOOR, 100] },
		{ id: "turd-6", kind: "turdling", pos: [96, FLOOR, 60] },
		{ id: "grunt-1", kind: "grunt", pos: [76, FLOOR, 106] },
		{ id: "grunt-2", kind: "grunt", pos: [100, FLOOR, 45] },
		{ id: "cannon-1", kind: "cannon", pos: [62, FLOOR, 24], yaw: 0 },
		{ id: "cannon-2", kind: "cannon", pos: [40, FLOOR, 117], yaw: 180 },
		{ id: "clog-1", kind: "crate", pos: [104.8, FLOOR, 118.9] },
		{ id: "clog-2", kind: "crate", pos: [104.8, FLOOR, 120.5] },
		{ id: "clog-3", kind: "crate", pos: [104.8, FLOOR, 122.1] },
		{ id: "bean-1", kind: "bean", pos: [70, 3.1, 76.5] },
		{ id: "bean-2", kind: "bean", pos: [116, 6.2, 120.5] },
		{ id: "bean-3", kind: "bean", pos: [40, 4.5, 40] },
		{ id: "plunger-piazza", kind: "goldenPlunger", pos: [120, 10, 100], hidden: true },
	];
	if (!taken) {
		things.push(
			{ id: "roof-turd-1", kind: "turdling", pos: [112, 10, 94], hidden: true },
			{ id: "roof-turd-2", kind: "turdling", pos: [128, 10, 94], hidden: true },
			{ id: "roof-turd-3", kind: "turdling", pos: [120, 10, 108], hidden: true },
			{ id: "roof-grunt-1", kind: "grunt", pos: [110, 10, 104], hidden: true },
			{ id: "roof-grunt-2", kind: "grunt", pos: [130, 10, 102], hidden: true },
			{ id: "roof-cannon", kind: "cannon", pos: [120, 10, 88], yaw: 0, hidden: true },
		);
	}
	const coins = [[30, 60], [30, 80], [55, 70], [85, 70], [70, 50], [70, 95], [100, 100], [95, 30], [20, 30], [50, 115], [112, 4.9, 120.5], [124, 10, 98]];
	coins.forEach((c, i) => things.push({ id: `piazza-coin-${i}`, kind: "coin", pos: c.length === 2 ? [c[0], FLOOR, c[1]] : c }));
	things.push(
		Tube([26, FLOOR, 78], 180),
		{ id: "knight-1", kind: "knight", pos: [80, FLOOR, 60], yaw: 270 },
		{ id: "knight-2", kind: "knight", pos: [60, FLOOR, 105], yaw: 180 },
		{ id: "mimic-1", kind: "mimic", pos: [28, FLOOR, 116], yaw: 90 },
		{ id: "bomber-1", kind: "bomber", pos: [90, 8, 75] },
		// A house roof (cushion), a chimney (Dooky, from the Palazzo roof), the café awning (cushion),
		// the pizzeria awning (Dooky's bomb jump) and a crate nook (blast it open).
		...Pads("piazza", [
			[[38, FLOOR, 120], 23, 3.5, 0],
			[[15, FLOOR, 109], 16, 8, 0],
		]),
		...Turds("piazza", [
			[38, 12.6, 127],
			[110, 13, 92],
			[15, 6.3, 120],
			[107, 6.3, 20.5],
			[25, FLOOR, 50],
		]),
		...Enclosure("piazza-crates", [25, FLOOR, 50]),
	);
	if (progress.night) {
		things.push(
			{ id: "ghost-piazza", kind: "ghostTurd", pos: [41.5, 4.5, 41] },
			{ id: "night-cloud-1", kind: "cloud", pos: [70, FLOOR, 85] },
			{ id: "night-cloud-2", kind: "cloud", pos: [45, FLOOR, 60] },
			{ id: "night-knight-1", kind: "knight", pos: [95, FLOOR, 95], yaw: 180 },
			{ id: "night-mimic-1", kind: "mimic", pos: [100, FLOOR, 30], yaw: 0 },
		);
	}
	return things;
}

export const PIAZZA = {
	id: "piazza",
	name: "zone.piazza",
	music: "mus.piazza",
	difficulty: 1,

	Layout(progress) {
		return {
			id: "piazza",
			size: [140, 40, 140],
			sky: ["#f8d8a8", "#88b8e8", "#4a7ad0"],
			water: null,
			deathY: -10,
			terrain: Terrain(),
			triggers: [Zone("door-exit", 9, 65, 14, 75), Zone("cp-passage", 106, 118, 110, 123), Zone("cp-roof", 116, 110, 124, 117, 9.9), Zone("arena", 106, 86, 134, 116, 9.9)],
			spawns: { start: { pos: [18, 2.5, 70], yaw: 90 }, tube: { pos: [26, 2.5, 74], yaw: 90 } },
			doors: { "door-exit": { to: "hub", spawn: "fromPiazza", zone: "zone.hub", lock: null } },
			checkpoints: { "cp-passage": [108, 3.6, 120.5], "cp-roof": [120, 10.5, 113] },
			arena: { trigger: "arena", enemies: ARENA_FOES, reward: "plunger-piazza" },
			things: Things(progress),
			pools: { poopBall: 6, stinkBomb: 4 },
		};
	},

	OnEnter(ctx) {
		if (ctx.progress.seen.includes("piazza")) return;
		ctx.progress.seen.push("piazza");
		ctx.Talk("piazza.enter");
	},
};
