// Progression rules: which doors are open and what the player should do next.
import { T } from "./text.js";

export const TUTORIAL_DONE = 7;

export function PlungerCount(progress) {
	return Object.values(progress.plungers).filter(Boolean).length;
}

// Golden Turds (30, ids "gturd-…") and the night-only Ghost Turds (6, ids "ghost-…").
export const TURD_TOTAL = 30;
export const GHOST_TOTAL = 6;

export function TurdCount(progress) {
	return progress.collected.filter((id) => id.startsWith("gturd-")).length;
}

export function GhostCount(progress) {
	return progress.collected.filter((id) => id.startsWith("ghost-")).length;
}

export function Unlocked(lock, progress) {
	if (lock === "tutorial") return progress.tutorial >= TUTORIAL_DONE;
	if (lock === "plungers") return PlungerCount(progress) === 3;
	if (lock === "drainKey") return progress.drainKey;
	if (lock === "waxSeal") return progress.waxSeal;
	return true;
}

export const LOCK_TEXT = {
	tutorial: "prompt.lockedTutorial",
	plungers: "prompt.lockedPlungers",
	drainKey: "prompt.lockedDrainKey",
	waxSeal: "prompt.lockedWaxSeal",
};

// The park-wide goal shown when the zone has nothing more specific to say.
export function MainObjective(progress) {
	if (progress.tutorial < TUTORIAL_DONE) return T("objective.tutorialTalk");
	if (progress.bosses.shitty) return T("objective.done");
	if (progress.waxSeal) return T("objective.castle");
	if (progress.drainKey) return T("objective.cave");
	if (PlungerCount(progress) === 3) return T("objective.dome");
	return T("objective.plungers", { n: PlungerCount(progress) });
}
