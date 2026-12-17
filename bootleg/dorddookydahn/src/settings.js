// Pushes the player's settings into the engine's live config.
import { LoadSettings, SaveSettings } from "./save.js";

export const QUALITIES = ["Low", "Medium", "High"];

const QUALITY_PRESETS = {
	Low: { simDistance: "Low", scatter: "Low", resolution: 70 },
	Medium: { simDistance: "Medium", scatter: "Medium", resolution: 100 },
	High: { simDistance: "High", scatter: "High", resolution: 100 },
};

export const settings = LoadSettings();
let baseSensitivity = null;

export function ApplySettings() {
	const config = ENGINE.Config;
	baseSensitivity ??= config.Camera.Sensitivity.Mouse;
	Object.assign(config.Volume, settings.volume);
	ENGINE.Audio.ApplyVolume();
	const preset = QUALITY_PRESETS[settings.quality];
	config.Performance.SimDistance = preset.simDistance;
	config.Performance.Scatter.Density = preset.scatter;
	config.Performance.Resolution = preset.resolution;
	config.Performance.FrameCounter = settings.fps;
	config.Camera.Sensitivity.Mouse = baseSensitivity * settings.sensitivity;
	config.Rendering.Filters.ToonLines = settings.outlines;
	SaveSettings(settings);
}
