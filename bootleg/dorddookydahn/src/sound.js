// Plays manifest audio IDs through the engine's audio handler.
import { Snd } from "./manifest.js";

let current = null;

// Starts a music loop unless it is already the one playing, so zone rebuilds keep the track going.
export function PlayMusic(id) {
	if (current === id) return;
	current = id;
	ENGINE.Audio.Music.Play(id, Snd(id), { loop: true });
}

export function StopMusic() {
	current = null;
	ENGINE.Audio.Music.Stop();
}

export function Sfx(id) {
	ENGINE.Audio.Sfx.Play(Snd(id), { category: "Game" });
}

export function MenuSfx(id) {
	ENGINE.Audio.Sfx.Play(Snd(id), { category: "Menu" });
}

export function Voice(id) {
	ENGINE.Audio.Voice.Play(Snd(id), {});
}

// Ducks the music under a jingle and brings it back when the jingle ends.
export async function Jingle(id) {
	ENGINE.Audio.Music.Pause();
	await ENGINE.Audio.Sfx.Play(Snd(id), { category: "Game" });
	ENGINE.Audio.Music.Resume();
}
