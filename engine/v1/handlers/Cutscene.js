// Maintains Full Cutscene State.
// Handles startup intro cinematics (pre-rendered video or in-engine payloads).

import { Wait, Log } from "../core/meta.js";
import { CONFIG } from "../core/config.js";
import { RenderPayload } from "./Render.js";
import { UIElement } from "../builder/NewUI.js";
import { ValidateCutscenePayload } from "../core/validate.js";
import { Clamp01 } from "../math/Utilities.js";

const defaultCutsceneConfig = {
	rootId: "engine-startup-overlay",
	videoId: "engine-intro-video",
	fallbackWaitMs: null,
	fadeOutSeconds: 0.5,
};

async function playRenderedCutscene(payload, options) {
	// Build the video element and container styling.
	const video = document.createElement("video");
	video.id = options.videoId;
	video.src = payload.source;
	video.autoplay = true;
	video.playsInline = true;
	video.controls = false;
	video.muted = payload.muted;
	video.loop = payload.loop;
	video.style.position = "absolute";
	video.style.inset = "0";
	video.style.width = "100%";
	video.style.height = "100%";
	video.style.objectFit = payload.fit;
	video.style.opacity = "1";

	video.volume = video.muted ? 0 : Clamp01(CONFIG.Volume.Master * CONFIG.Volume.Cutscene);

	const fragment = document.createDocumentFragment();
	fragment.appendChild(video);
	RenderPayload({
		rootId: options.rootId,
		rootStyles: {
			position: "fixed",
			inset: "0",
			background: "black",
			zIndex: "9999",
		},
		replace: false,
		elements: fragment,
	});

	// Wait for metadata so duration and seeking are valid.
	await new Promise((resolve) => {
		if (Number.isFinite(video.duration) && video.duration > 0) {
			resolve();
			return;
		}
		video.addEventListener("loadedmetadata", resolve, { once: true });
		video.addEventListener("error", resolve, { once: true });
	});

	// Start from frame 2 to avoid first-frame flashes.
	const frameStartSeconds = 1 / 30;
	if (Number.isFinite(video.duration) && video.duration > frameStartSeconds) video.currentTime = frameStartSeconds;

	// Skip a video if it fails to play
	try {
		await video.play();
	}
	catch (error) {
		Log("ENGINE", `Cutscene video skipped: ${error.message}`, "error", "Cutscene");
		UIElement.get(options.videoId).remove();
		return;
	}

	// Schedule a fade before the video ends.
	let fadePromise = null;
	if (!video.loop && Number.isFinite(video.duration)) {
		const fadeStartSeconds = Math.max(0, video.duration - payload.fadeLeadSeconds);
		fadePromise = (async () => {
			await Wait(Math.max(0, (fadeStartSeconds - video.currentTime) * 1000));
			await UIElement.get(options.videoId).fadeTo(0, payload.fadeOutSeconds);
		})();
	}

	if (!video.loop) {
		// Wait until the video ends or errors.
		await new Promise((resolve) => {
			video.addEventListener("ended", resolve, { once: true });
			video.addEventListener("error", resolve, { once: true });
		});
	}

	if (fadePromise) {
		// Hold on black before removing the element
		await fadePromise;
		await Wait(1000);
	}
	UIElement.get(options.videoId).remove();
}

function ensureCurtain(rootId) {
	let curtain = document.getElementById("engine-cutscene-curtain");
	if (!curtain) {
		curtain                     = document.createElement("div");
		curtain.id                  = "engine-cutscene-curtain";
		curtain.style.position      = "absolute";
		curtain.style.inset         = "0";
		curtain.style.background    = "black";
		curtain.style.opacity       = "0";
		curtain.style.pointerEvents = "none";
		curtain.style.zIndex        = "9999";
		RenderPayload({ rootId, rootStyles: {}, replace: false, elements: curtain });
	}

	return curtain;
}

async function playEngineCutscene(payload, options) {
	// Fade to black before the end of the cutscene
	await Wait(Math.max(0, (payload.durationSeconds - payload.fadeLeadSeconds) * 1000));
	await UIElement.get(ensureCurtain(options.rootId).id).fadeTo(1, options.fadeOutSeconds);
	await Wait(payload.fadeLeadSeconds * 1000);
	await Wait(1000);
	return;
}

// Play a "rendered" video or an "engine" cutscene
async function Play(payload, type, options = defaultCutsceneConfig) {
	const normalized = ValidateCutscenePayload(payload, type);
	if (normalized === null) return false;

	if (CONFIG.Debug.Skip.Cutscene === true) {
		Log("ENGINE", `Cutscene (${type}) skipped by settings.`, "log", "Cutscene");
		return false;
	}

	// Note: Playing the cutscene creates a missing root.
	const newRoot = document.getElementById(options.rootId) === null;
	type === "rendered" ? await playRenderedCutscene(normalized, options) : await playEngineCutscene(normalized, options);

	// Remove a root made just for this cutscene.
	if (newRoot) UIElement.removeRoot(options.rootId);
	return true;
}

export { Play };