// Drain Dome: a round arena for The Unstoppable Shitty Plunger. It drops the Drain Key.
import { FLOOR, Box, Cyl, Zone, Turds, Pads, Tube } from "./kit.js";
import { PlungerBoss, SpawnBoss } from "../bosses.js";
import { T } from "../text.js";

const CENTER = [50, FLOOR, 52];
const ARENA = { center: CENTER, radius: 22 };
const MINIONS = ["minion-1", "minion-2", "minion-3", "minion-4", "minion-5", "minion-6"];

function Terrain() {
	const t = [
		Box("ground", [50, 0, 50], [100, 2, 100], "#4a3a3a", { tex: "metal-panel" }),
		Cyl("arena-floor", [50, FLOOR, 52], [46, 0.1, 46], "#7a5a4a"),
		Cyl("drain", [50, FLOOR, 52], [6, 0.15, 6], "#1a1210"),
		Box("corridor-w", [45, FLOOR, 14], [1.5, 9, 28], "#5a3a3a", { tex: "stone-block" }),
		Box("corridor-e", [55, FLOOR, 14], [1.5, 9, 28], "#5a3a3a", { tex: "stone-block" }),
		Box("corridor-back", [50, FLOOR, 0.6], [10, 9, 1.2], "#5a3a3a"),
		Box("edge", [50, FLOOR, 99.5], [100, 30, 1], null, { mode: "invisible" }),
	];
	// Ring wall (16 tangent segments, the south one left open for the corridor).
	for (let i = 0; i < 16; i++) {
		const angle = (i / 16) * Math.PI * 2;
		if (Math.abs(Math.sin(angle) + 1) < 0.05) continue;
		const yaw = -((angle * 180) / Math.PI + 90);
		t.push(Box(`wall-${i}`, [CENTER[0] + Math.cos(angle) * 25, FLOOR, CENTER[2] + Math.sin(angle) * 25], [10.4, 12, 1.5], i % 2 ? "#6a2a2a" : "#7a3a2a", { rot: [0, yaw, 0] }));
	}
	for (let i = 0; i < 6; i++) {
		const angle = (i / 6) * Math.PI * 2 + 0.3;
		t.push(Cyl(`pipe-${i}`, [CENTER[0] + Math.cos(angle) * 23, FLOOR, CENTER[2] + Math.sin(angle) * 23], [2.2, 14, 2.2], "#8a8a92", { tex: "metal-panel" }));
	}
	return t;
}

function Things(progress) {
	// The drain itself, and a launch-through over a cushion tucked against the corridor wall.
	const things = [Tube([52.5, FLOOR, 9], 0), ...Pads("dome", [[[46.8, FLOOR, 22], 20]]), ...Turds("dome", [[50, 2.15, 48.5], [46.8, 10, 22]])];
	if (!progress.bosses.plunger) {
		things.push({ id: "plunger-boss", kind: "bossPlunger", pos: [50, FLOOR, 64], yaw: 180 });
		for (const id of MINIONS) things.push({ id, kind: "grunt", pos: [50, FLOOR, 52], hidden: true });
	}
	if (!progress.drainKey) things.push({ id: "drainKey", kind: "drainKey", pos: [50, FLOOR, 52], hidden: !progress.bosses.plunger });
	return things;
}

export const DOME = {
	id: "dome",
	name: "zone.dome",
	music: "mus.bossPlunger",
	difficulty: 1.1,
	boss: null,

	Layout(progress) {
		return {
			id: "dome",
			size: [100, 40, 100],
			sky: ["#3a1010", "#6a2a3a", "#2a0a1a"],
			water: null,
			deathY: -10,
			terrain: Terrain(),
			triggers: [Zone("door-exit", 46, 1.5, 54, 6), Zone("boss-arena", 36, 36, 64, 68)],
			spawns: { start: { pos: [50, 2.5, 10], yaw: 0 }, tube: { pos: [47.5, 2.5, 15], yaw: 0 } },
			doors: { "door-exit": { to: "hub", spawn: "fromDome", zone: "zone.hub", lock: null } },
			checkpoints: {},
			things: Things(progress),
			pools: { ring: 2 },
		};
	},

	Setup(ctx) {
		this.boss = ctx.progress.bosses.plunger ? null : SpawnBoss(ctx, PlungerBoss, "plunger-boss", 750, ARENA, MINIONS);
	},

	OnTrigger(ctx, id) {
		if (id !== "boss-arena" || !this.boss || ctx.Flag("bossStarted")) return;
		ctx.SetFlag("bossStarted");
		this.boss.Begin("boss.plunger.intro", "mus.bossPlunger");
	},

	Objective(ctx) {
		if (!ctx.progress.bosses.plunger) return T("objective.boss", { boss: T("boss.plunger") });
		return null;
	},
};
