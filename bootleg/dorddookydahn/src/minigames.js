// Carnival booths in the hub (D1): Pop-a-Turd (Dahn shoots turd balloons), Whack-a-Turd (Dord bops turds
// out of their holes) and Demolition Dooky (bomb every crate in the pen before time runs out).
// The hub layout's `carnival` lists each game's pieces; wins pay carnival tickets for the gift shop.
import * as Jail from "./jailbreak.js";
import { ReviveEnemy, Dismiss, ReviveCrate, StowCrate, ArmTarget, DisarmTarget } from "./combat.js";
import { Burst } from "./fx.js";
import { Sfx } from "./sound.js";
import { Pick } from "./util.js";

// goal wins, great pays the bonus. Demolition's score is crates broken; it ends early when all are down.
export const GAMES = {
	pop: { who: "dahn", seconds: 30, goal: 12, great: 18, tickets: 2, bonus: 2, coins: 15, every: 0.7, upTime: 1.6, most: 3 },
	whack: { who: "dord", seconds: 30, goal: 14, great: 20, tickets: 2, bonus: 2, coins: 15, every: 0.55, upTime: 1.15, most: 3 },
	demo: { who: "dooky", seconds: 40, goal: 12, great: 12, tickets: 3, bonus: 1, coins: 20 },
};

let game = null;

export function Playing() {
	return game;
}

// area: { pieces: [{ id, pos }] } from the hub layout.
export function StartCarnival(kind, area) {
	game = { kind, def: GAMES[kind], left: GAMES[kind].seconds, score: 0, up: new Map(), next: 0.6, area };
	if (kind === "demo") for (const piece of area.pieces) ReviveCrate(piece.id, At(piece.pos));
}

function At(pos) {
	return { x: pos[0], y: pos[1], z: pos[2] };
}

function Raise(piece) {
	if (game.kind === "pop") {
		Jail.Show(piece.id);
		Jail.Place(piece.id, At(piece.pos));
		ArmTarget(piece.id);
	} else ReviveEnemy(piece.id, At(piece.pos));
	game.up.set(piece.id, game.def.upTime);
}

function Lower(id) {
	game.up.delete(id);
	if (game.kind === "pop") {
		DisarmTarget(id);
		Jail.Hide(id);
	} else Dismiss(id);
}

// A balloon popped (Pop-a-Turd) or a turd got whacked (Whack-a-Turd). Returns true if it counted.
export function CarnivalHit(id) {
	if (!game || !game.up.has(id)) return false;
	const p = Jail.Pos(id);
	game.up.delete(id);
	if (game.kind === "pop") Jail.Hide(id);
	else Sfx("sfx.whack");
	game.score += 1;
	Burst("dddConfetti", { x: p.x, y: p.y + 1.4, z: p.z }, 16);
	return true;
}

export function CarnivalBreak(id) {
	if (!game || game.kind !== "demo" || !game.area.pieces.some((piece) => piece.id === id)) return false;
	game.score += 1;
	return true;
}

// Ends the game, cleans up its pieces and returns the result.
export function EndCarnival() {
	const result = { kind: game.kind, score: game.score, win: game.score >= game.def.goal, great: game.score >= game.def.great, def: game.def };
	if (game.kind === "demo") {
		result.great = result.win && game.left >= 15;
		for (const piece of game.area.pieces) StowCrate(piece.id);
	} else if (game.kind === "whack") for (const piece of game.area.pieces) Dismiss(piece.id);
	else for (const id of [...game.up.keys()]) Lower(id);
	game = null;
	return result;
}

// Returns true when the game is over (time up, or every crate broken).
export function CarnivalUpdate(dt) {
	game.left -= dt;
	if (game.kind === "demo") return game.left <= 0 || game.score >= game.def.goal;
	for (const [id, left] of game.up) {
		if (left - dt <= 0) Lower(id);
		else game.up.set(id, left - dt);
	}
	game.next -= dt;
	if (game.next <= 0 && game.up.size < game.def.most) {
		game.next = game.def.every;
		const idle = game.area.pieces.filter((piece) => !game.up.has(piece.id));
		Raise(Pick(idle));
	}
	return game.left <= 0;
}
