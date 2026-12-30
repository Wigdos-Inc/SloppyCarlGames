// Builds a level's camera set.

// Used by camera/Master.js to get the level's camera set.
// Uses camera/sets.json for the built-in sets.

import cameraSets from "./sets.json" with { type: "json" };

// An empty set for custom sets to build on.
const blank = { situations: {}, addons: Object.fromEntries(cameraSets.modes.map((mode) => [mode, []])) };

// The set for levels that run in manual mode.
const manualSet = { situations: { slowMovement: "manual" }, addons: blank.addons };

// Build the level's camera set.
function ResolveCameraSet(cameraConfig) {
	const name = cameraConfig.activeSet;

	// Pick the set to build on.
	const source = name === "custom" ? blank : name === "manual" ? manualSet : cameraSets.sets[name];
	const addons = { ...source.addons };

	// Use the level's own addons where listed. Manual mode has none.
	for (const mode in addons) if (mode !== "manual" && cameraConfig[mode].addons !== null) addons[mode] = cameraConfig[mode].addons;
	return { name, situations: { ...source.situations, ...cameraConfig.situations }, addons };
}

export { ResolveCameraSet };
