// Initializes and Controls Sound Files

// Used by cutscene/AudioSync.js, UI.js and game/Level.js for managing audio files.

/* === IMPORTS === */
// Logging support.

import { CONFIG } from "../core/config.js";
import { ValidateAudioPayload } from "../core/validate.js";
import { Log } from "../core/meta.js";
import { Clamp01 } from "../math/Utilities.js";
import { UIElement } from "../builder/NewUI.js";

/* === STATE === */
// Active music tracking.

const activeMusic = {
	name: null,
	audio: null,
	options: null,
};

const oneShotChannels = {
	Sfx: {
		active  : [],
		logLabel: "sfx",
		nextId  : 1,
	},
	Voice: {
		active  : [],
		logLabel: "voice",
		nextId  : 1,
	},
};

/* === INTERNALS === */
// Audio creation helpers.

// Pull channel-specific volume from config.
function resolveVolume(channel, options) {
	const applyMaster = (value) => Clamp01(CONFIG.Volume.Master * value);
	switch (channel) {
		case "Music"   : return applyMaster(CONFIG.Volume.Music);
		case "Sfx"     : return applyMaster(options.category === "Menu" ? CONFIG.Volume.MenuSfx : CONFIG.Volume.GameSfx);
		case "Voice"   : return applyMaster(CONFIG.Volume.Voice);
		case "Cutscene": return applyMaster(CONFIG.Volume.Cutscene);
		default        : return applyMaster(1);
	}
}

function configureAudio(audio, options, channel) {
	// Apply volume, rate, and looping options.
	audio.volume = Clamp01(resolveVolume(channel, options));
	audio.playbackRate = options.rate;
	audio.loop = options.loop;
}

// Create and start a new audio instance.
function playAudio(src, options, channel) {
	const audio = new Audio(src);
	configureAudio(audio, options, channel);
	audio.play();
	return audio;
}

function stopTrackedAudio(item, logLabel) {
	Log("ENGINE", `Audio stop (${logLabel}): ${item.id} ${item.label}`, "log", "Audio");
	item.audio.pause();
	item.audio.currentTime = 0;
}

/* === ONE-SHOT AUDIO === */
// Shared one-shot playback for SFX and voice.

function playOneShot(channel, src, options) {
	const audioPayload = ValidateAudioPayload({ src, options });
	if (audioPayload === null) return Promise.resolve();

	const state = oneShotChannels[channel];
	const id = ++state.nextId;
	const label = audioPayload.id || audioPayload.name || audioPayload.src;

	Log("ENGINE", `Audio play (${state.logLabel}): ${id} ${label}`, "log", "Audio");

	const audio = playAudio(audioPayload.src, audioPayload, channel);
	state.active.push({ id, src: audioPayload.src, label, audio, options: audioPayload });

	return new Promise((resolve) => {
		// Clean up audio tracking on completion.
		const finalize = () => {
			const index = state.active.findIndex((item) => item.id === id);
			if (index >= 0) state.active.splice(index, 1);
			resolve();
		};

		audio.addEventListener("ended", finalize, { once: true });
		audio.addEventListener("error", finalize, { once: true });
	});
}

// Stop one-shots on a channel by id or src.
function stopOneShot(channel, idOrSrc) {
	const state = oneShotChannels[channel];
	const matches = (item) => item.id === idOrSrc || item.src === idOrSrc;

	state.active.filter(matches).forEach((item) => stopTrackedAudio(item, state.logLabel));
	for (let index = state.active.length - 1; index >= 0; index--) if (matches(state.active[index])) state.active.splice(index, 1);
}

const Sfx = {
	Play: (src, options) => playOneShot("Sfx", src, options),
	Stop: (idOrSrc)      => stopOneShot("Sfx", idOrSrc),
};

const Voice = {
	Play: (src, options) => playOneShot("Voice", src, options),
	Stop: (idOrSrc)      => stopOneShot("Voice", idOrSrc),
};

/* === MUSIC === */
// Persistent music playback with track swapping.

function playMusic(trackName, src, options) {
	const audioPayload = ValidateAudioPayload({ name: trackName, src, options });
	if (audioPayload === null) return;
	if (activeMusic.name === audioPayload.name && activeMusic.audio) return;

	if (activeMusic.audio) {
		// Stop the previous track before swapping.
		Log("ENGINE", `Audio stop (music): ${activeMusic.name}`, "log", "Audio");
		activeMusic.audio.pause();
		activeMusic.audio.currentTime = 0;
	}

	Log("ENGINE", `Audio play (music): ${audioPayload.name}`, "log", "Audio");

	activeMusic.name = audioPayload.name;
	activeMusic.audio = playAudio(audioPayload.src, audioPayload, "Music");
	activeMusic.options = audioPayload;
}

function pauseMusic() {
	// Pause only when a track is active.
	if (!activeMusic.audio || activeMusic.audio.paused) return;

	Log("ENGINE", `Audio pause (music): ${activeMusic.name}`, "log", "Audio");
	activeMusic.audio.pause();
}

function resumeMusic() {
	// Resume only when a track is paused.
	if (!activeMusic.audio || !activeMusic.audio.paused) return;

	Log("ENGINE", `Audio resume (music): ${activeMusic.name}`, "log", "Audio");
	activeMusic.audio.play();
}

function stopMusic() {
	// Stop and clear active music.
	if (!activeMusic.audio) return;

	Log("ENGINE", `Audio stop (music): ${activeMusic.name}`, "log", "Audio");

	activeMusic.audio.pause();
	activeMusic.audio.currentTime = 0;
	activeMusic.audio = null;
	activeMusic.name = null;
	activeMusic.options = null;
}

const Music = {
	Play  : playMusic,
	Pause : pauseMusic,
	Resume: resumeMusic,
	Stop  : stopMusic,
};

/* === ALL CHANNELS === */
// Controls that span music, SFX and voice.

function StopAll() {
	// Stop music and clear active one-shots.
	stopMusic();
	if (oneShotChannels.Sfx.active.length === 0 && oneShotChannels.Voice.active.length === 0) return;

	oneShotChannels.Sfx.active.forEach((item) => stopTrackedAudio(item, "sfx"));
	oneShotChannels.Voice.active.forEach((item) => stopTrackedAudio(item, "voice"));

	oneShotChannels.Sfx.active.length = 0;
	oneShotChannels.Voice.active.length = 0;
}

function ApplyVolume() {
	// Refresh volumes for any currently playing audio.
	if (activeMusic.audio) configureAudio(activeMusic.audio, activeMusic.options, "Music");

	oneShotChannels.Sfx.active.forEach((item) => configureAudio(item.audio, item.options, "Sfx"));
	oneShotChannels.Voice.active.forEach((item) => configureAudio(item.audio, item.options, "Voice"));

	const cutsceneVideo = UIElement.get("engine-intro-video").element ?? null;
	if (cutsceneVideo) cutsceneVideo.volume = Clamp01(resolveVolume("Cutscene", null));
}

/* === EXPORTS === */
// Public audio controls for engine modules.

export { Sfx, Voice, Music, StopAll, ApplyVolume };
