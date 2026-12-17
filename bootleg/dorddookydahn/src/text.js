// All player-facing words come from data/text.json and data/dialogue.json through here.
import TEXT from "../data/text.json" with { type: "json" };
import DIALOGUE from "../data/dialogue.json" with { type: "json" };

// Looks up a UI string and fills {name} slots from vars.
export function T(key, vars = {}) {
	return TEXT[key].replace(/\{(\w+)\}/g, (_, name) => String(vars[name]));
}

// Returns a list-valued UI entry (credits lines, loading tips).
export function List(key) {
	return TEXT[key];
}

export function Lines(key) {
	return DIALOGUE[key];
}

export function Speaker(id) {
	return DIALOGUE.speakers[id];
}
