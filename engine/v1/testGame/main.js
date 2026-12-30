// Entry point for the test game. Importing Bootup auto-starts the engine.

console.log("Importing Engine");

import { StartEngine } from "../Bootup.js";
import entitiesData from "./levels/entities.json" with { type: "json" };
import levelsData   from "./levels/levels.json"   with { type: "json" };
StartEngine();

// Initialize testGame engine helpers (throws if ENGINE missing).
const { initEngine } = await import("./engineHelpers.js");
initEngine(ENGINE);

// Game log channels the engine doesn't define.
ENGINE.Meta.Logging.AddChannel("Game");
ENGINE.Meta.Logging.AddChannel("Settings");

// Import other testGame modules after engine helpers are initialized.
await import("./menus/ui.js");
await import("./cutscene/cutscene.js");
const { RequestLevelCreate } = await import("./levels/level.js");
const { RequestLvl1Stage2Create } = await import("./levels/lvl1_stage2.js");

// Use the engine default built-in splash sequence.
const resolveStartupSplashPayload = () => ({ outputType: "default" });

const handleSplashRequest = () => ENGINE.Startup.SubmitSplashScreens(resolveStartupSplashPayload());

// Proactively provide a splash payload; Bootup opens the acceptance window during init.
ENGINE.Startup.SubmitSplashScreens(resolveStartupSplashPayload());


const SAVE_KEY = "saveData";

// Scatter quality and sim distance are always-on grades; the rest can be switched off.
// Ultra sits outside PRESET_TIERS, so selecting it always resolves the preset to Custom.
const TIER_LEVELS = ["Disabled", "Low", "Medium", "High"];
const GRADED_LEVELS = ["Low", "High"];
const DISTANCE_LEVELS = ["Low", "Medium", "High", "Ultra"];
const PRESET_LEVELS = ["Low", "Medium", "High", "Custom"];
const PRESET_TIERS = PRESET_LEVELS.slice(0, -1);

// Last frame rate slider notch, sent to the engine as Infinity.
const UNCAPPED_FRAME_RATE = 145;

function normalizeStep(value, step) {
	if (typeof value !== "number" || Number.isNaN(value)) return null;
	const normalized = Math.round(value / step) * step;
	return ENGINE.Math.Other.Clamp(Number(normalized.toFixed(2)), 0, 1);
}

const toPercent = (value) => Math.round(value * 100);

const buildSliderGradient = (percent) => `linear-gradient(90deg, rgba(123,85,255,0.5) 0%, rgba(74,220,255,0.35) ${percent}%, rgba(255,255,255,0.15) ${percent}%)`;

function updateSliderVisual(targetId, value) {
	const input = document.getElementById(targetId);
	if (!input) return;

	const stepped = normalizeStep(value, 0.1);
	if (stepped === null) return;

	const percent = toPercent(stepped);
	input.value = String(stepped);
	input.style.background = buildSliderGradient(percent);

	const percentElement = document.getElementById(`${targetId}-percent`);
	if (percentElement) percentElement.textContent = `${percent}%`;
}

const stepPercent = (value, min) => Math.round(ENGINE.Math.Other.Clamp(value, min, 100) * 0.2) * 5;

function updatePercentSliderVisual(targetId, value, min) {
	const input = document.getElementById(targetId);
	if (!input) return;
	const stepped = stepPercent(value, min);
	input.value = String(stepped);
	input.style.background = buildSliderGradient(stepped);

	const percentElement = document.getElementById(`${targetId}-percent`);
	if (percentElement) percentElement.textContent = `${stepped}%`;
}

function updateLeveledSliderVisual(targetId, levels, levelName) {
	const input = document.getElementById(targetId);
	if (!input) return;
	const index = Math.max(0, levels.indexOf(levelName));
	const percent = Math.round((index / (levels.length - 1)) * 100);
	input.value = String(index);
	input.style.background = buildSliderGradient(percent);

	const labelElement = document.getElementById(`${targetId}-percent`);
	if (labelElement) labelElement.textContent = levelName.toUpperCase();
}

function updateFrameRateVisual(targetId, value) {
	const input = document.getElementById(targetId);
	if (!input) return;
	const min = Number(input.min) || 30;
	const max = Number(input.max) || UNCAPPED_FRAME_RATE;
	const stepped = ENGINE.Math.Other.Clamp(Math.round(value), min, max);
	const percent = Math.round(((stepped - min) / (max - min)) * 100);
	input.value = String(stepped);
	input.style.background = buildSliderGradient(percent);

	const labelElement = document.getElementById(`${targetId}-percent`);
	if (labelElement) labelElement.textContent = stepped === UNCAPPED_FRAME_RATE ? "∞" : String(stepped);
}

function updateToggleVisual(toggleId, isOn) {
	const toggle = document.getElementById(toggleId);
	if (!toggle) return;

	const label = document.getElementById(`${toggleId}-label`);
	const knob = document.getElementById(`${toggleId}-knob`);
	const onGradient = "linear-gradient(90deg, rgba(123,85,255,0.5), rgba(74,220,255,0.35))";
	const offGradient = "rgba(12, 10, 22, 0.7)";

	toggle.style.background = isOn ? onGradient : offGradient;
	if (label) {
		label.textContent = isOn ? "ON" : "OFF";
		label.style.left = isOn ? "14px" : "auto";
		label.style.right = isOn ? "auto" : "14px";
		label.style.opacity = isOn ? "1" : "0.75";
	}
	if (knob) {
		knob.style.left = isOn ? "62px" : "4px";
	}
}

function resolveSettingsTargetId(targetId) {
	if (!targetId) return null;
	if (targetId === "setting-skip-intro-label" || targetId === "setting-skip-intro-knob") return "setting-skip-intro";
	if (targetId === "setting-debug-mode-label" || targetId === "setting-debug-mode-knob") return "setting-debug-mode";
	return targetId;
}

// Show the engine's config in the settings menu.
function syncSettingsUi() {
	VOLUME_SLIDER_MAP.forEach((entry) => updateSliderVisual(entry.id, entry.group[entry.key]));
	TOGGLE_MAP.forEach((entry) => updateToggleVisual(entry.id, entry.group[entry.key]));
	PERCENT_SLIDER_MAP.forEach((entry) => updatePercentSliderVisual(entry.id, entry.group[entry.key], entry.min));
	TIER_SLIDER_MAP.forEach((entry) => updateLeveledSliderVisual(entry.id, entry.levels, entry.group[entry.key]));
	updateFrameRateVisual(FRAME_RATE_SLIDER.id, FRAME_RATE_SLIDER.group[FRAME_RATE_SLIDER.key]);
	updateLeveledSliderVisual(PRESET_SLIDER_ID, PRESET_LEVELS, derivePerformancePreset());
}

function loadSave() {
	const raw = localStorage.getItem(SAVE_KEY);
	return raw ? JSON.parse(raw) : null;
}

const saveProgress = (saveData) => localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));

function deleteSaveData() {
	localStorage.removeItem(SAVE_KEY);
	ENGINE.Log("GAME", "Save data deleted.", "log", "Game");
}

function startGame(saveData) {
	const payload = saveData || { levelIndex: 0, stageIndex: 0 };
	saveProgress(payload);
	ENGINE.Log(
		"GAME",
		`Start game: level=${payload.levelIndex} stage=${payload.stageIndex}`,
		"log",
		"Game"
	);
}

async function requestLevelLoad(payload) {
	const loadOptions = {
		source: "testGame",
		renderOptions: { rootId: "engine-level-root" },
	};

	if (payload.levelIndex === 0 && payload.stageIndex === 1) return RequestLvl1Stage2Create(payload, loadOptions);
	return RequestLevelCreate(payload, loadOptions);
}

function handleLevelRequest(event) {
	const request = event.detail;
	const startPayload = request || { levelIndex: 0, stageIndex: 0 };
	startGame(startPayload);
	void requestLevelLoad(startPayload);
}

function handleLoadGame() {
	const saveData = loadSave() || { levelIndex: 0, stageIndex: 0 };
	startGame(saveData);
	void requestLevelLoad(saveData);
}

const PAUSE_ROOT_ID = "engine-pause-root";

function handleLevelPaused() {
	window.dispatchEvent(new CustomEvent("UI_REQUEST", { detail: { screenId: "pause" } }));
}

function handleLevelResumed() {
	ENGINE.UI.Clear(PAUSE_ROOT_ID);
}

function handlePauseResume() {
	ENGINE.Level.Resume();
}

function handlePauseRestart() {
	const saveData = loadSave() || { levelIndex: 0, stageIndex: 0 };
	ENGINE.UI.Clear(PAUSE_ROOT_ID);
	ENGINE.Level.Clear();
	startGame(saveData);
	void requestLevelLoad(saveData);
}

function handlePauseExit() {
	ENGINE.UI.Clear(PAUSE_ROOT_ID);
	ENGINE.Level.Clear();
	ENGINE.Audio.Music.Stop();
	window.dispatchEvent(new CustomEvent("UI_REQUEST", { detail: { screenId: "TitleScreen" } }));
}

const { Volume, Debug, Camera, Performance } = ENGINE.Config;

const VOLUME_SLIDER_MAP = [
	{ id: "setting-master",           group: Volume, key: "Master" },
	{ id: "setting-music",            group: Volume, key: "Music" },
	{ id: "setting-voice",            group: Volume, key: "Voice" },
	{ id: "setting-menu-sfx",         group: Volume, key: "MenuSfx" },
	{ id: "setting-game-sfx",         group: Volume, key: "GameSfx" },
	{ id: "setting-cutscenes-volume", group: Volume, key: "Cutscene" },
];

// Resolution floors at 5; a 0% buffer makes the projection aspect NaN.
const PERCENT_SLIDER_MAP = [
	{ id: "setting-sensitivity-mouse",    group: Camera.Sensitivity, key: "Mouse",      min: 0 },
	{ id: "setting-sensitivity-keyboard", group: Camera.Sensitivity, key: "Keyboard",   min: 0 },
	{ id: "setting-resolution",           group: Performance,        key: "Resolution", min: 5 },
];

const TOGGLE_MAP = [
	{ id: "setting-skip-intro", group: Debug.Skip, key: "Intro" },
	{ id: "setting-debug-mode", group: Debug,      key: "All" },
];

const TIER_SLIDER_MAP = [
	{ id: "setting-scatter-density", group: Performance.Scatter, key: "Density",     levels: TIER_LEVELS },
	{ id: "setting-scatter-quality", group: Performance.Scatter, key: "Quality",     levels: GRADED_LEVELS },
	{ id: "setting-particles",       group: Performance,         key: "Particles",   levels: TIER_LEVELS },
	{ id: "setting-sim-distance",    group: Performance,         key: "SimDistance", levels: DISTANCE_LEVELS },
	{ id: "setting-animations",      group: Performance,         key: "Animations",  levels: TIER_LEVELS },
];

const FRAME_RATE_SLIDER = { id: "setting-frame-rate", group: Performance, key: "FrameRate" };
const PRESET_SLIDER_ID = "setting-performance-preset";

// Map a preset tier a slider lacks (Medium on scatter quality) to High.
const presetLevel = (entry, tier) => entry.levels.includes(tier) ? tier : "High";

// Presets only span Low/Medium/High, so a Disabled tier always reads as Custom.
// A slider being dragged counts at its dragged level.
function derivePerformancePreset(dragged = null, draggedLevel = null) {
	const levelOf = (entry) => entry === dragged ? draggedLevel : entry.group[entry.key];
	return PRESET_TIERS.find((tier) => TIER_SLIDER_MAP.every((entry) => levelOf(entry) === presetLevel(entry, tier))) || "Custom";
}

function handleSettingsInput(payload) {
	if (!payload.targetId) return;

	const targetId = resolveSettingsTargetId(payload.targetId);
	const value = typeof payload.value === "string" ? Number(payload.value) : payload.value;
	const changes = [];

	const toggleEntry = TOGGLE_MAP.find((entry) => entry.id === targetId);
	if (toggleEntry && payload.type === "click") changes.push([toggleEntry, !toggleEntry.group[toggleEntry.key]]);

	if (typeof value === "number") {
		const volumeEntry = VOLUME_SLIDER_MAP.find((entry) => entry.id === targetId);
		if (volumeEntry) {
			const stepped = normalizeStep(value, 0.1);
			if (stepped !== null) changes.push([volumeEntry, stepped]);
			updateSliderVisual(targetId, value);
		}

		const percentEntry = PERCENT_SLIDER_MAP.find((entry) => entry.id === targetId);
		if (percentEntry) {
			changes.push([percentEntry, stepPercent(value, percentEntry.min)]);
			updatePercentSliderVisual(targetId, value, percentEntry.min);
		}

		const tierEntry = TIER_SLIDER_MAP.find((entry) => entry.id === targetId);
		if (tierEntry) {
			const tierName = tierEntry.levels[ENGINE.Math.Other.Clamp(Math.round(value), 0, tierEntry.levels.length - 1)];
			changes.push([tierEntry, tierName]);
			updateLeveledSliderVisual(targetId, tierEntry.levels, tierName);
			updateLeveledSliderVisual(PRESET_SLIDER_ID, PRESET_LEVELS, derivePerformancePreset(tierEntry, tierName));
		}

		if (targetId === PRESET_SLIDER_ID) {
			const presetName = PRESET_LEVELS[ENGINE.Math.Other.Clamp(Math.round(value), 0, PRESET_LEVELS.length - 1)];
			if (presetName !== "Custom") TIER_SLIDER_MAP.forEach((entry) => changes.push([entry, presetLevel(entry, presetName)]));
			changes.forEach(([entry, level]) => updateLeveledSliderVisual(entry.id, entry.levels, level));
			updateLeveledSliderVisual(targetId, PRESET_LEVELS, presetName);
		}

		if (targetId === FRAME_RATE_SLIDER.id) {
			const stepped = ENGINE.Math.Other.Clamp(Math.round(value), 30, UNCAPPED_FRAME_RATE);
			changes.push([FRAME_RATE_SLIDER, stepped === UNCAPPED_FRAME_RATE ? Infinity : stepped]);
			updateFrameRateVisual(targetId, stepped);
		}
	}

	// Sliders only update visuals while dragged and commit on release.
	if (payload.type === "input") return;

	// Custom has no levels of its own. Move the slider back to the preset in use.
	if (targetId === PRESET_SLIDER_ID && changes.length === 0) syncSettingsUi();
	if (changes.length === 0) return;

	for (const [entry, next] of changes) entry.group[entry.key] = next;
	ENGINE.Audio.ApplyVolume();
	syncSettingsUi();

	ENGINE.Log("GAME", `Settings change: ${changes.map(([entry, next]) => `${entry.id}=${next}`).join(", ")}`, "log", "Settings");
}

function showLevelSelectPanel(panelIndex) {
	const panel1 = document.getElementById("level-panel-1");
	const panel2 = document.getElementById("level-panel-2");
	if (!panel1 || !panel2) return;

	const showFirst = panelIndex === 1;
	panel1.style.display = showFirst ? "flex" : "none";
	panel1.style.opacity = showFirst ? "1" : "0";
	panel1.style.pointerEvents = showFirst ? "auto" : "none";

	panel2.style.display = showFirst ? "none" : "flex";
	panel2.style.opacity = showFirst ? "0" : "1";
	panel2.style.pointerEvents = showFirst ? "none" : "auto";
}

function handleLevelSelectInput(payload) {
	if (payload.screenId !== "LevelSelect") return;

	if (payload.type === "keydown") {
		if (payload.key === "ArrowLeft") {
			showLevelSelectPanel(1);
		}
		if (payload.key === "ArrowRight") {
			showLevelSelectPanel(2);
		}
		return;
	}

	if (payload.type === "click") {
		if (payload.targetId === "level-nav-prev") {
			showLevelSelectPanel(1);
		}
		if (payload.targetId === "level-nav-next") {
			showLevelSelectPanel(2);
		}
	}
}

function showSettingsPage(pageIndex) {
	const page1 = document.getElementById("settings-page-1");
	const page2 = document.getElementById("settings-page-2");
	if (!page1 || !page2) return;

	const showFirst = pageIndex === 1;
	page1.style.display = showFirst ? "flex" : "none";
	page1.style.opacity = showFirst ? "1" : "0";
	page1.style.pointerEvents = showFirst ? "auto" : "none";

	page2.style.display = showFirst ? "none" : "flex";
	page2.style.opacity = showFirst ? "0" : "1";
	page2.style.pointerEvents = showFirst ? "none" : "auto";
}

function handleSettingsPageInput(payload) {
	if (payload.screenId !== "Settings") return;

	if (payload.type === "keydown") {
		if (payload.key === "ArrowLeft") {
			showSettingsPage(1);
		}
		if (payload.key === "ArrowRight") {
			showSettingsPage(2);
		}
		return;
	}

	if (payload.type === "click") {
		if (payload.targetId === "settings-nav-prev") {
			showSettingsPage(1);
		}
		if (payload.targetId === "settings-nav-next") {
			showSettingsPage(2);
		}
	}
}

// Movement keys held down, so releasing one key hands its axis back to the opposite key.
const heldKeys = new Set();

function handlePlayerInput(payload) {
	const input = window.engineOptional('Level.Player.Input');
	if (!input) return;
	const code = payload.code;

	if (payload.type === "keydown") {
		heldKeys.add(code);
		if (code === "KeyW") { input.forward = 1; }
		if (code === "KeyS") { input.forward = -1; }
		if (code === "KeyA") { input.right = -1; }
		if (code === "KeyD") { input.right = 1; }
		if (code === "Space") { input.jump = true; }
		if (code === "ShiftLeft" || code === "ShiftRight") { input.boost = true; }
		return;
	}

	if (payload.type === "keyup") {
		heldKeys.delete(code);
		if (code === "KeyW" && input.forward > 0) { input.forward = heldKeys.has("KeyS") ? -1 : 0; }
		if (code === "KeyS" && input.forward < 0) { input.forward = heldKeys.has("KeyW") ? 1 : 0; }
		if (code === "KeyA" && input.right < 0) { input.right = heldKeys.has("KeyD") ? 1 : 0; }
		if (code === "KeyD" && input.right > 0) { input.right = heldKeys.has("KeyA") ? -1 : 0; }
		if (code === "Space") { input.jump = false; }
		if (code === "ShiftLeft" || code === "ShiftRight") { input.boost = false; }
		return;
	}
}

// Whether a level is running, so the camera keys only act inside one.
let levelRunning = false;

// Offset a point from where the player stands.
const nearPlayer = (at, x, y, z) => ({ x: at.x + x, y: at.y + y, z: at.z + z });

// A gentle S-curve past the player, bending once on each side.
const testTrack = (at) => [nearPlayer(at, -20, 5, 12), nearPlayer(at, -8, 5, 8), nearPlayer(at, 8, 5, 12), nearPlayer(at, 20, 5, 8)].map((position) => ({ position }));

// Camera test keys. Each one builds its mode around where the player stands, and 0 hands the camera back to the level.
const CAMERA_KEYS = {
	Digit1: () => ["fixedCam", {
		setup : { distance: 10, heightOffset: 2, modeOptions: { angle: { yaw: 0, pitch: -10 }, lockAxes: [{ axis: "z" }] } },
		addons: [{ id: "autoScroll", direction: { x: 1, y: 0, z: 0 }, speed: 3, clamp: { left: true, right: false, top: false, bottom: false } }],
	}],
	Digit2: (at) => ["staticCam", {
		addons: [{ id: "teleporting", nodes: [nearPlayer(at, 15, 6, 0), nearPlayer(at, -15, 6, 0), nearPlayer(at, 0, 6, 15), nearPlayer(at, 0, 6, -15)] }],
	}],
	Digit3: (at) => ["trackCam", { setup: { modeOptions: { points: testTrack(at), aim: "target" } } }],
	Digit4: (at) => ["trackCam", {
		setup : { modeOptions: { points: testTrack(at), aim: "target" } },
		addons: [{ id: "cutscene", keytimesMs: [0, 2000, 4000, 6000] }],
	}],
	Digit0: () => ["release", {}],
};

function handleCameraInput(payload) {
	const build = CAMERA_KEYS[payload.code];
	if (payload.type !== "keydown" || build === undefined || !levelRunning) return;

	const [mode, options] = build(ENGINE.Level.Player.GetState().transform.position);
	ENGINE.Level.Camera.Switch(mode, options);
	ENGINE.Log("GAME", `Camera key ${payload.code}: ${mode}`, "log", "Game");
}

function handleUserInput(event) {
	const payload = event.detail;
	handleSettingsInput(payload);
	handleSettingsPageInput(payload);
	handleLevelSelectInput(payload);
	handlePlayerInput(payload);
	handleCameraInput(payload);
}

const fallTestState = {
	startTime: null,
	startPosition: null,
	landed: false,
};

function handleEntityLifetime(event) {
	const detail = event.detail;
	if (detail.type !== "spawn" || detail.id !== "cnu-fall-cube") return;

	fallTestState.startTime = performance.now();
	fallTestState.startPosition = { x: detail.position.x, y: detail.position.y, z: detail.position.z };
	fallTestState.landed = false;

	ENGINE.Log(
		"GAME",
		[
			"CNU fall test: cube spawned",
			`- startPosition.y: ${detail.position.y.toFixed(4)} CNU`,
			`- startVelocity.y: ${detail.velocity.y.toFixed(4)} CNU/s`,
		].join("\n"),
		"log",
		"Level"
	);
}

function handleEntityPhysics(event) {
	const detail = event.detail;
	if (detail.label !== "contact" || detail.id !== "cnu-fall-cube") return;

	// Above the landed latch: sparks on every ground contact, not just the first.
	if (detail.collision.result.includes("floor")) ENGINE.Level.SpawnParticles({ id: "spark", position: detail.position, overrides: { count: 40, spread: "max" } }, false);

	if (fallTestState.landed || fallTestState.startTime === null) return;

	fallTestState.landed = true;
	const endTime = performance.now();
	const elapsedSeconds = (endTime - fallTestState.startTime) / 1000;
	const deltaHeight = fallTestState.startPosition.y - detail.position.y;

	ENGINE.Log(
		"GAME",
		[
			"CNU fall test: cube landed",
			`- endPosition.y: ${detail.position.y.toFixed(4)} CNU`,
			`- endVelocity.y: ${detail.velocity.y.toFixed(4)} CNU/s`,
		].join("\n"),
		"log",
		"Level"
	);
	ENGINE.Log(
		"GAME",
		[
			"CNU fall test: summary",
			`- deltaHeight: ${deltaHeight.toFixed(4)} CNU`,
			`- elapsedTime: ${elapsedSeconds.toFixed(4)} s`,
			`- gravityStrength: ${ENGINE.Config.Physics.Gravity.Strength} CNU/s²`,
		].join("\n"),
		"log",
		"Level"
	);
}

function cacheSimulatorEntries() {
	const entries = [];
	const seen = new Set();

	["enemies", "npcs", "collectibles", "projectiles", "entities"].forEach((bucket) => {
		entitiesData[bucket].forEach((definition) => entries.push({ definition, objectType: definition.type }));
	});

	levelsData.levels.forEach((level) => {
		level.stages.forEach((stage) => {
			stage.terrain.objects.forEach((definition) => {
				if (seen.has(definition.id)) return;
				seen.add(definition.id);
				entries.push({ definition, objectType: "terrain" });
			});
			stage.obstacles.forEach((definition) => {
				if (seen.has(definition.id)) return;
				seen.add(definition.id);
				entries.push({ definition, objectType: "obstacle" });
			});
		});
	});

	void ENGINE.Simulator.Cache(entries);
}

window.addEventListener("SPLASH_REQUEST", handleSplashRequest);
window.addEventListener("UI_REQUEST", cacheSimulatorEntries, { once: true });
window.addEventListener("USER_INPUT", handleUserInput);
window.addEventListener("DELETE_SAVE_DATA", deleteSaveData);
window.addEventListener("LEVEL_REQUEST", handleLevelRequest);
window.addEventListener("LOAD_GAME", handleLoadGame);
window.addEventListener("LEVEL_READY", () => { levelRunning = true; });
window.addEventListener("LEVEL_STOPPED", () => { levelRunning = false; });
window.addEventListener("LEVEL_PAUSED", handleLevelPaused);
window.addEventListener("LEVEL_RESUMED", handleLevelResumed);
window.addEventListener("PAUSE_RESUME", handlePauseResume);
window.addEventListener("PAUSE_RESTART", handlePauseRestart);
window.addEventListener("PAUSE_EXIT", handlePauseExit);
window.addEventListener("ENTITY_LIFETIME", handleEntityLifetime);
window.addEventListener("ENTITY_PHYSICS", handleEntityPhysics);
window.addEventListener("UI_RENDERED", (event) => {
	if (event.detail.screenId === "Settings") syncSettingsUi();
});

void ENGINE;
