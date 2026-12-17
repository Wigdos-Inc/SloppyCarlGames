// Key bindings and the player's movement flags. Gameplay actions are dispatched by game.js.
import { settings } from "./settings.js";

const MOVES = new Set(["forward", "back", "left", "right"]);
const held = new Set();
let frozen = false;

const LABELS = { Space: "Space", Enter: "Enter", ShiftLeft: "L-Shift", ShiftRight: "R-Shift", ControlLeft: "L-Ctrl", Tab: "Tab", Backspace: "Backspace" };

export function ActionFor(code) {
	for (const [action, bound] of Object.entries(settings.bindings)) {
		if (bound === code) return action;
	}
	return null;
}

export function CodeLabel(code) {
	if (LABELS[code]) return LABELS[code];
	if (code.startsWith("Key")) return code.slice(3);
	if (code.startsWith("Digit")) return code.slice(5);
	return code;
}

export function KeyLabel(action) {
	return CodeLabel(settings.bindings[action]);
}

export function IsMovement(action) {
	return MOVES.has(action) || action === "jump";
}

export function Press(action) {
	held.add(action);
	if (action === "jump") ENGINE.Level.Player.Input.jump = !frozen;
	else DriveAxes();
}

export function Release(action) {
	held.delete(action);
	if (action === "jump") ENGINE.Level.Player.Input.jump = false;
	else DriveAxes();
}

// Freezing zeroes movement (dialogue, tag swaps); held keys resume when unfrozen.
export function Freeze(on) {
	frozen = on;
	ENGINE.Level.Player.Input.jump = false;
	DriveAxes();
}

export function ReleaseAll() {
	held.clear();
	ENGINE.Level.Player.Input.jump = false;
	DriveAxes();
}

function DriveAxes() {
	const on = (action) => !frozen && held.has(action);
	const input = ENGINE.Level.Player.Input;
	input.forward = (on("forward") ? 1 : 0) - (on("back") ? 1 : 0);
	input.right = (on("right") ? 1 : 0) - (on("left") ? 1 : 0);
}
