// Poopland Plaza: the hub. Burt's safety orientation runs here, and every other zone opens off it.
// Also: the carnival row (D1), the gift shop by the entrance (D2), rides (D6) and the plaza Poop Tube (E2).
import { FLOOR, Box, Cyl, Ball, Cone, Torus, Sign, Arch, Zone, Patches, Turds, Pads, Enclosure, Tube } from "./kit.js";
import { Unlocked, TUTORIAL_DONE } from "../rules.js";
import { T } from "../text.js";

const SURFACES = [{ kind: "spill", x1: 62, z1: 92, x2: 68, z2: 101, top: FLOOR }];

// Carnival row (north of the fountain): Pop-a-Turd gallery, Whack-a-Turd grid, Demolition pen.
const POP_SLOTS = [[92, FLOOR, 146], [96, 3.4, 147], [100, FLOOR, 146], [104, 3.4, 147], [108, FLOOR, 146], [100, 4.8, 148]];
const WHACK_HOLES = [116.5, 120, 123.5].flatMap((x) => [133.5, 137, 140.5].map((z) => [x, FLOOR, z]));
const DEMO_SPOTS = [53, 57, 61, 65, 67].flatMap((x, i) => [135, 140, 145].slice(0, i % 2 ? 2 : 3).map((z) => [x, FLOOR, z])).slice(0, 12);
const CARNIVAL = {
	pop: { stand: [100, 2.5, 131], pieces: POP_SLOTS.map((pos, i) => ({ id: `pop-${i}`, pos })) },
	whack: { stand: [120, 2.5, 130.5], pieces: WHACK_HOLES.map((pos, i) => ({ id: `whack-${i}`, pos })) },
	demo: { stand: [60, 2.5, 130.5], pieces: DEMO_SPOTS.map((pos, i) => ({ id: `demo-${i}`, pos })) },
};

// A sign board on two posts.
function Board(id, x, z, width, imageId) {
	return [
		Box(`${id}-postA`, [x - width / 2 + 0.2, FLOOR, z], [0.3, 4.6, 0.3], "#6a4a2a"),
		Box(`${id}-postB`, [x + width / 2 - 0.2, FLOOR, z], [0.3, 4.6, 0.3], "#6a4a2a"),
		Sign(`${id}-sign`, [x, FLOOR + 4.6, z], [width, 1.4, 0.3], imageId, "#f2e6c8", "back"),
	];
}

function Carnival() {
	return [
		Box("gallery-wall", [100, FLOOR, 152], [24, 7, 1], "#4ab0e8", { tex: "dddCheck" }),
		Box("gallery-shelf", [100, FLOOR, 148.5], [22, 1.2, 1], "#c8964a"),
		...Board("board-pop", 100, 126.4, 6, "img.signPopATurd"),
		...WHACK_HOLES.map(([x, , z], i) => Cyl(`whack-hole-${i}`, [x, FLOOR, z], [2.2, 0.06, 2.2], "#2a1a0a")),
		...Board("board-whack", 120, 126.4, 6, "img.signWhackATurd"),
		Box("demo-fence-w", [51, FLOOR, 140.5], [0.4, 1.1, 17], "#f2c020"),
		Box("demo-fence-e", [69, FLOOR, 140.5], [0.4, 1.1, 17], "#f2c020"),
		Box("demo-fence-n", [60, FLOOR, 149], [18.4, 1.1, 0.4], "#f2c020"),
		...Board("board-demo", 60, 126.4, 6, "img.signDemolition"),
		Sign("giftshop-sign", [96, 5.6, 11.8], [5, 1.3, 0.3], "img.signGiftShop", "#f2e6c8", "back"),
	];
}

const WALL = "#8a7a6a";
const STONE = "#9a8a7a";

function Tree(id, x, z, size = 1) {
	return [
		Cyl(`${id}-trunk`, [x, FLOOR, z], [0.6 * size, 2.4 * size, 0.6 * size], "#6a4a2a"),
		Ball(`${id}-crown`, [x, FLOOR + 2 * size, z], [3.2 * size, 3 * size, 3.2 * size], "#4a8a3a", { tex: "tree-leaves-green", collision: "none" }),
	];
}

function Lamp(id, x, z) {
	return [Cyl(`${id}-post`, [x, FLOOR, z], [0.25, 4, 0.25], "#2a2a30"), Ball(`${id}-bulb`, [x, FLOOR + 4, z], [0.7, 0.7, 0.7], "#ffe8a0", { collision: "none" })];
}

function Terrain() {
	const t = [
		Box("ground", [80, 0, 100], [160, 2, 200], "#b8a382", { tex: "dddCobble" }),
		Box("outside-path", [80, 2, 12], [18, 0.05, 24], "#a08a6a"),
		Box("lawn-west", [30, 2, 150], [40, 0.1, 50], "#5a9a3a", { scatter: [{ typeID: "grass", density: 6 }] }),
		Box("lawn-east", [132, 2, 60], [40, 0.1, 50], "#5a9a3a", { scatter: [{ typeID: "grass", density: 6 }] }),
		Box("lawn-yard", [46, 2, 47], [34, 0.1, 34], "#6aa84a"),

		// Park boundary with openings for the gates.
		Box("wall-south-a", [36.5, 2, 24], [73, 5, 1.6], WALL, { tex: "stone-block" }),
		Box("wall-south-b", [123.5, 2, 24], [73, 5, 1.6], WALL, { tex: "stone-block" }),
		Box("wall-west-a", [1, 2, 60], [2, 5, 72], WALL, { tex: "stone-block" }),
		Box("wall-west-b", [1, 2, 152], [2, 5, 96], WALL, { tex: "stone-block" }),
		Box("wall-east-a", [159, 2, 60], [2, 5, 72], WALL, { tex: "stone-block" }),
		Box("wall-east-b", [159, 2, 130], [2, 5, 52], WALL, { tex: "stone-block" }),
		Box("wall-east-c", [159, 2, 182], [2, 5, 36], WALL, { tex: "stone-block" }),
		Box("wall-north-a", [18, 2, 199], [36, 5, 2], WALL, { tex: "stone-block" }),
		Box("wall-north-b", [80, 2, 199], [72, 5, 2], WALL, { tex: "stone-block" }),
		Box("wall-north-c", [142, 2, 199], [36, 5, 2], WALL, { tex: "stone-block" }),
		Box("edge-outside", [80, 2, 0.5], [160, 8, 1], null, { mode: "invisible" }),
		Box("edge-west-out", [0.5, 2, 12], [1, 8, 24], null, { mode: "invisible" }),
		Box("edge-east-out", [159.5, 2, 12], [1, 8, 24], null, { mode: "invisible" }),

		// Main entrance.
		...Arch("arch-main", 80, 24, 14, 7, STONE, "img.signPoopland", "z"),
		Ball("topper-a1", [71.8, 9, 24], [2, 1, 2], "#6b4423"),
		Ball("topper-a2", [71.8, 9.8, 24], [1.4, 0.9, 1.4], "#6b4423"),
		Cone("topper-a3", [71.8, 10.5, 24], [0.7, 0.9, 0.7], "#6b4423"),
		Ball("topper-b1", [88.2, 9, 24], [2, 1, 2], "#6b4423"),
		Ball("topper-b2", [88.2, 9.8, 24], [1.4, 0.9, 1.4], "#6b4423"),
		Cone("topper-b3", [88.2, 10.5, 24], [0.7, 0.9, 0.7], "#6b4423"),
		Box("booth-a", [64, 2, 14], [4, 3.2, 4], "#d84a4a"),
		Box("booth-a-roof", [64, 5.2, 14], [5, 0.4, 5], "#f2e6c8"),
		Box("booth-b", [96, 2, 14], [4, 3.2, 4], "#d84a4a"),
		Box("booth-b-roof", [96, 5.2, 14], [5, 0.4, 5], "#f2e6c8"),

		// Zone gates.
		...Arch("arch-piazza", 3, 100, 8, 6, STONE, "img.signPiazza", "x"),
		Box("portal-piazza", [0.3, 2, 100], [0.6, 6, 8], "#20140c"),
		...Arch("arch-quai", 40, 197, 8, 6, STONE, "img.signQuai", "z"),
		Box("portal-quai", [40, 2, 199.7], [8, 6, 0.6], "#20140c"),
		...Arch("arch-beach", 157, 100, 8, 6, STONE, "img.signBeach", "x"),
		Box("portal-beach", [159.7, 2, 100], [0.6, 6, 8], "#20140c"),
		...Arch("arch-dome", 120, 197, 8, 6, "#7a3a3a", "img.signDome", "z"),
		Box("portal-dome", [120, 2, 199.7], [8, 6, 0.6], "#20140c"),
		...Arch("arch-cave", 157, 160, 8, 6, "#7a6a2a", "img.signCave", "x"),
		Box("portal-cave", [159.7, 2, 160], [0.6, 6, 8], "#20140c"),

		// Castle Plopsworth looms over the north wall.
		Box("castle-keep", [80, 2, 192], [26, 16, 12], "#8a7aa8", { tex: "stone-block" }),
		Cyl("castle-tower-a", [66, 2, 188], [6, 22, 6], "#9a8ab8", { tex: "stone-block" }),
		Cone("castle-roof-a", [66, 24, 188], [7, 6, 7], "#5a6ad8"),
		Cyl("castle-tower-b", [94, 2, 188], [6, 22, 6], "#9a8ab8", { tex: "stone-block" }),
		Cone("castle-roof-b", [94, 24, 188], [7, 6, 7], "#5a6ad8"),
		Cyl("castle-tower-c", [80, 18, 194], [5, 14, 5], "#e8b8c8"),
		Cone("castle-roof-c", [80, 32, 194], [6, 7, 6], "#d84a8a"),
		Box("castle-door", [80, 2, 185.9], [5, 6, 0.3], "#2a1a2a"),
		Sign("castle-sign", [80, 11, 185.7], [12, 2.4, 0.3], "img.signCastle", "#c8964a", "back"),

		// Central fountain (it's chocolate. Officially.)
		Cyl("fountain-basin", [80, 2, 100], [16, 1.2, 16], "#a8a8a0", { tex: "stone-block" }),
		Cyl("fountain-pool", [80, 2, 100], [14, 1.3, 14], "#7a5428"),
		Ball("swirl-1", [80, 3.2, 100], [5, 2, 5], "#6b4423"),
		Ball("swirl-2", [80, 4.6, 100], [3.8, 1.8, 3.8], "#6b4423"),
		Ball("swirl-3", [80, 5.9, 100], [2.6, 1.6, 2.6], "#6b4423"),
		Cone("swirl-4", [80, 7.2, 100], [1.2, 1.6, 1.2], "#6b4423"),

		// Chug the Nug's stand and Scoozy's repair shed.
		Box("chug-booth", [59, 2, 86], [3, 3, 7], "#4ab0e8"),
		Box("chug-awning", [60, 5, 86], [5, 0.3, 8], "#ffd84a"),
		Sign("chug-sign", [60.8, 5.3, 86], [0.3, 1.4, 6], "img.signChug", "#4ab0e8", "right"),
		Box("scoozy-shed", [103.5, 2, 86], [3, 3.6, 6], "#c8a040", { tex: "metal-panel" }),
		Box("scoozy-roof", [103, 5.6, 86], [4.4, 0.3, 7], "#4aa0a0"),

		// Safety orientation yard.
		Box("yard-fence-w", [29, 2, 47], [0.4, 1.2, 34], "#f2f2f2"),
		Box("yard-fence-n", [46, 2, 64], [34, 1.2, 0.4], "#f2f2f2"),
		Box("yard-fence-s", [38, 2, 30], [18, 1.2, 0.4], "#f2f2f2"),
		Box("safety-mat", [46, 2.1, 38], [4, 0.08, 4], "#3aa84a"),
		Box("safety-crate", [54, 2, 47], [3, 1.4, 3], "#f2c020", { tex: "dddCheck" }),
		Sign("safety-sign", [46, 3.5, 63.6], [10, 2.5, 0.3], "img.signBurt", "#e8e8e8", "back"),

		// Rides (static: the engine has no moving terrain yet).
		Torus("ferris-wheel", [135, 14, 55], [20, 0.6, 20], "#d84a4a", 10, 0.35, { rot: [90, 0, 0] }),
		Box("ferris-leg-a", [131, 2, 54], [0.8, 13, 0.8], "#e8e8e8", { rot: [0, 0, -14] }),
		Box("ferris-leg-b", [139, 2, 54], [0.8, 13, 0.8], "#e8e8e8", { rot: [0, 0, 14] }),
		Box("ferris-spoke-a", [135, 4.3, 55], [0.3, 20, 0.3], "#e8e8e8"),
		Box("ferris-spoke-b", [135, 4.3, 55], [0.3, 20, 0.3], "#e8e8e8", { rot: [0, 0, 60] }),
		Box("ferris-spoke-c", [135, 4.3, 55], [0.3, 20, 0.3], "#e8e8e8", { rot: [0, 0, -60] }),
		Cyl("carousel-base", [40, 2, 145], [14, 1, 14], "#e8c35a"),
		Cyl("carousel-pole", [40, 3, 145], [0.8, 6, 0.8], "#f2f2f2"),
		Cone("carousel-roof", [40, 9, 145], [15, 3, 15], "#d84a8a"),
		Box("coaster-track", [138, 9, 140], [4, 0.6, 40], "#5a3a1a"),
		Box("coaster-col-a", [138, 2, 124], [0.8, 7, 0.8], "#8a8a92"),
		Box("coaster-col-b", [138, 2, 140], [0.8, 7, 0.8], "#8a8a92"),
		Box("coaster-col-c", [138, 2, 156], [0.8, 7, 0.8], "#8a8a92"),
		Box("coaster-car", [138, 9.6, 132], [3, 1.4, 4], "#6b4423"),

		...Tree("tree-1", 20, 40),
		...Tree("tree-2", 14, 70, 1.2),
		...Tree("tree-3", 20, 170),
		...Tree("tree-4", 145, 30),
		...Tree("tree-5", 150, 80, 1.3),
		...Tree("tree-6", 112, 170),
		...Tree("tree-7", 60, 160, 0.9),
		...Lamp("lamp-1", 70, 80),
		...Lamp("lamp-2", 90, 80),
		...Lamp("lamp-3", 70, 120),
		...Lamp("lamp-4", 90, 120),
	];
	for (let i = 0; i < 6; i++) {
		const angle = (i / 6) * Math.PI * 2;
		t.push(Box(`carousel-horse-${i}`, [40 + Math.cos(angle) * 5, 3, 145 + Math.sin(angle) * 5], [0.6, 1.1, 1.4], i % 2 ? "#f2f2f2" : "#c8964a"));
	}
	return [...t, ...Carnival(), ...Patches(SURFACES)];
}

const GATES = [
	{ id: "gate-piazza", pos: [2.6, FLOOR, 100], yaw: 90, lock: "tutorial" },
	{ id: "gate-quai", pos: [40, FLOOR, 196.4], yaw: 0, lock: "tutorial" },
	{ id: "gate-beach", pos: [157.4, FLOOR, 100], yaw: 90, lock: "tutorial" },
	{ id: "gate-dome", pos: [120, FLOOR, 196.4], yaw: 0, lock: "plungers" },
	{ id: "gate-cave", pos: [157.4, FLOOR, 160], yaw: 90, lock: "drainKey" },
	{ id: "gate-castle", pos: [80, FLOOR, 185.5], yaw: 0, lock: "waxSeal" },
];

const DUMMIES = ["dummy-1", "dummy-2", "dummy-3"];

function Things(progress) {
	const things = [
		{ id: "burt", kind: "burt", pos: [84, FLOOR, 34], yaw: 180, talk: "burt" },
		{ id: "chug", kind: "chug", pos: [63, FLOOR, 86], yaw: 90, talk: "chug" },
		{ id: "scoozy", kind: "scoozy", pos: [98, FLOOR, 86], yaw: 270, talk: "scoozy" },
		{ id: "tClog", kind: "crate", pos: [34, FLOOR, 40] },
		{ id: "tTarget", kind: "target", pos: [58, FLOOR, 60], yaw: 225 },
		{ id: "dummy-1", kind: "dummy", pos: [36, FLOOR, 52], yaw: 120, hidden: progress.tutorial < 3 },
		{ id: "dummy-2", kind: "dummy", pos: [40, FLOOR, 57], yaw: 150, hidden: progress.tutorial < 3 },
		{ id: "dummy-3", kind: "dummy", pos: [45, FLOOR, 54], yaw: 180, hidden: progress.tutorial < 3 },
	];
	for (const gate of GATES) {
		if (!Unlocked(gate.lock, progress)) things.push({ id: gate.id, kind: gate.id === "gate-castle" ? "gateSmall" : "gate", pos: gate.pos, yaw: gate.yaw });
	}
	const coins = [[70, 60], [90, 60], [60, 100], [100, 100], [80, 140], [30, 150], [130, 60], [80, 170], [120, 120], [40, 110]];
	coins.forEach(([x, z], i) => things.push({ id: `hub-coin-${i}`, kind: "coin", pos: [x, FLOOR, z] }));
	things.push(
		Tube([96, FLOOR, 112], 180),
		{ id: "tilly", kind: "tilly", pos: [92, FLOOR, 18.5], yaw: 200, talk: "tilly" },
		{ id: "booth-pop", kind: "boothPop", pos: [100, FLOOR, 128], yaw: 180, use: "boothPop" },
		{ id: "booth-whack", kind: "boothWhack", pos: [120, FLOOR, 128], yaw: 180, use: "boothWhack" },
		{ id: "booth-demo", kind: "boothDemo", pos: [60, FLOOR, 128], yaw: 180, use: "boothDemo" },
		{ id: "ride-wheel", kind: "rideSign", pos: [127, FLOOR, 50], yaw: 270, use: "rideWheel" },
		{ id: "ride-coaster", kind: "rideSign", pos: [132, FLOOR, 116], yaw: 270, use: "rideCoaster" },
		...CARNIVAL.pop.pieces.map(({ id, pos }) => ({ id, kind: "popTarget", pos, hidden: true, hitSfx: "sfx.popTarget" })),
		...CARNIVAL.whack.pieces.map(({ id, pos }) => ({ id, kind: "whackTurd", pos, hidden: true })),
		...CARNIVAL.demo.pieces.map(({ id, pos }) => ({ id, kind: "crate", pos, hidden: true })),
		// Rooftop routes: the entrance booth, Scoozy's shed, the south wall and the coaster track.
		...Pads("hub", [
			[[58, FLOOR, 19], 15, 5, 124],
			[[109, FLOOR, 86], 14, 6, 270],
			[[30, FLOOR, 27.5], 15.5, 3.5, 180],
			[[133, FLOOR, 150], 19, 4, 90],
		]),
		...Turds("hub", [
			[60, 5.3, 86],
			[64, 5.6, 14],
			[103, 5.9, 86],
			[138, 9.6, 157],
			[24, FLOOR, 118],
			[34, 7, 24],
		]),
		...Enclosure("hub-crates", [24, FLOOR, 118]),
	);
	if (progress.night) {
		things.push(
			{ id: "ghost-hub", kind: "ghostTurd", pos: [80, 7.5, 100] },
			{ id: "night-mimic-1", kind: "mimic", pos: [52, FLOOR, 150], yaw: 90 },
			{ id: "night-mimic-2", kind: "mimic", pos: [128, FLOOR, 138], yaw: 270 },
			{ id: "night-cloud-1", kind: "cloud", pos: [80, FLOOR, 80] },
			{ id: "night-turd-1", kind: "turdling", pos: [40, FLOOR, 100] },
			{ id: "night-turd-2", kind: "turdling", pos: [120, FLOOR, 160] },
			{ id: "night-knight-1", kind: "knight", pos: [100, FLOOR, 170] },
		);
	}
	return things;
}

export const HUB = {
	id: "hub",
	name: "zone.hub",
	music: "mus.hub",
	difficulty: 1,

	Layout(progress) {
		return {
			id: "hub",
			size: [160, 50, 200],
			sky: ["#f6d6a8", "#8ab8e8", "#4a7ad0"],
			water: null,
			deathY: -10,
			terrain: Terrain(),
			triggers: [
				Zone("door-piazza", 1, 95, 7, 105),
				Zone("door-quai", 35, 193, 45, 199),
				Zone("door-beach", 153, 95, 159, 105),
				Zone("door-dome", 115, 193, 125, 199),
				Zone("door-cave", 153, 155, 159, 165),
				Zone("door-castle", 75, 178, 85, 185.4),
				Zone("tMat", 44.2, 36.2, 47.8, 39.8),
				Zone("tCrate", 52.8, 45.8, 55.2, 48.2, 3.3),
			],
			spawns: {
				start: { pos: [80, 2.5, 10], yaw: 0 },
				fromPiazza: { pos: [12, 2.5, 100], yaw: 90 },
				fromQuai: { pos: [40, 2.5, 186], yaw: 180 },
				fromBeach: { pos: [148, 2.5, 100], yaw: 270 },
				fromDome: { pos: [120, 2.5, 186], yaw: 180 },
				fromCave: { pos: [148, 2.5, 160], yaw: 270 },
				fromCastle: { pos: [80, 2.5, 172], yaw: 180 },
				tube: { pos: [96, 2.5, 107], yaw: 90 },
			},
			surfaces: SURFACES,
			carnival: CARNIVAL,
			doors: {
				"door-piazza": { to: "piazza", spawn: "start", lock: "tutorial", zone: "zone.piazza", gate: "gate-piazza" },
				"door-quai": { to: "quai", spawn: "start", lock: "tutorial", zone: "zone.quai", gate: "gate-quai" },
				"door-beach": { to: "beach", spawn: "start", lock: "tutorial", zone: "zone.beach", gate: "gate-beach" },
				"door-dome": { to: "dome", spawn: "start", lock: "plungers", zone: "zone.dome", gate: "gate-dome" },
				"door-cave": { to: "cave", spawn: "start", lock: "drainKey", zone: "zone.cave", gate: "gate-cave" },
				"door-castle": { to: "castle", spawn: "start", lock: "waxSeal", zone: "zone.castle", gate: "gate-castle" },
			},
			checkpoints: {},
			things: Things(progress),
			pools: {},
		};
	},

	async OnEnter(ctx) {
		if (!ctx.progress.introSeen) {
			ctx.progress.introSeen = true;
			ctx.Save();
			await ctx.Talk("intro.gate");
		}
	},

	async OnTalk(ctx, npc) {
		if (npc !== "burt") return false;
		const progress = ctx.progress;
		if (progress.tutorial === 0) await Step(ctx, 1, "burt.intro");
		else if (progress.tutorial === 6) {
			await Step(ctx, TUTORIAL_DONE, "burt.target");
			for (const gate of GATES) if (gate.lock === "tutorial") ctx.Remove(gate.id);
			ctx.Sfx("sfx.doorOpen");
			ctx.Jingle("jgl.burt");
			ctx.Save();
		} else if (progress.tutorial < TUTORIAL_DONE) await ctx.Talk("burt.waiting");
		else if (progress.finished) {
			// After the ending Burt runs the night shift: After Dark on or off (D7).
			const pick = await ctx.Choose("burt", T(progress.night ? "burt.night.on" : "burt.night.off"), [{ label: T(progress.night ? "burt.night.day" : "burt.night.night") }, { label: T("burt.night.tip") }, { label: T("burt.night.leave") }]);
			if (pick === 0) ctx.SetNight(!progress.night);
			else if (pick === 1) {
				progress.burtTip = (progress.burtTip % 6) + 1;
				await ctx.Talk(`burt.tip${progress.burtTip}`);
			}
		} else {
			progress.burtTip = (progress.burtTip % 6) + 1;
			await ctx.Talk(`burt.tip${progress.burtTip}`);
		}
		return true;
	},

	async OnTrigger(ctx, id) {
		if (id === "tMat" && ctx.progress.tutorial === 1) await Step(ctx, 2, "burt.mat");
		if (id === "tCrate" && ctx.progress.tutorial === 2) {
			for (const dummy of DUMMIES) ctx.Reveal(dummy);
			await Step(ctx, 3, "burt.crate");
		}
	},

	OnDefeat(ctx) {
		Advance(ctx);
	},

	OnBreak(ctx) {
		Advance(ctx);
	},

	OnTargetHit(ctx, id) {
		if (id === "tTarget" && ctx.progress.tutorial === 5) {
			ctx.progress.tutorial = 6;
			ctx.Sfx("sfx.checkpoint");
		}
	},

	Objective(ctx) {
		const progress = ctx.progress;
		if (progress.tutorial >= TUTORIAL_DONE) return null;
		const down = DUMMIES.filter((id) => ctx.Gone(id)).length;
		const keys = ["objective.tutorialTalk", "objective.tutorialMat", "objective.tutorialCrate", "objective.tutorialDummies", "objective.tutorialClog", "objective.tutorialTarget", "objective.tutorialReport"];
		return T(keys[progress.tutorial], { n: down });
	},
};

async function Step(ctx, next, talk) {
	ctx.progress.tutorial = next;
	await ctx.Talk(talk);
	Advance(ctx);
}

// Moves the orientation on if the current step's goal is already met.
function Advance(ctx) {
	const progress = ctx.progress;
	if (progress.tutorial === 3 && DUMMIES.every((id) => ctx.Gone(id))) Step(ctx, 4, "burt.dummies");
	else if (progress.tutorial === 4 && ctx.Gone("tClog")) Step(ctx, 5, "burt.clog");
}
