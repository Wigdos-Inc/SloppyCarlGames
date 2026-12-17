// Generates every placeholder audio file listed in AUDIO below as 16-bit mono WAV.
// Run from the project folder: node tools/gen_audio.mjs
// Real assets replace these by editing src/manifest.js only.
import { writeFileSync, mkdirSync } from "node:fs";

const RATE = 22050;

// Seeded random so regenerating gives identical files.
function Rng(seed) {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 4294967296;
	};
}

function Freq(midi) {
	return 440 * Math.pow(2, (midi - 69) / 12);
}

function Osc(wave, phase) {
	const p = phase - Math.floor(phase);
	if (wave === "sine") return Math.sin(p * Math.PI * 2);
	if (wave === "square") return p < 0.5 ? 1 : -1;
	if (wave === "pulse") return p < 0.25 ? 1 : -1;
	if (wave === "saw") return p * 2 - 1;
	return 1 - Math.abs(p * 4 - 2); // triangle
}

// Adds one note into the buffer with a simple attack/decay envelope.
function Note(buf, start, dur, midi, wave, vol, opts = {}) {
	const a = opts.attack ?? 0.01;
	const r = opts.release ?? 0.05;
	const slide = opts.slide ?? 0;
	const vib = opts.vibrato ?? 0;
	const i0 = Math.floor(start * RATE);
	const n = Math.floor((dur + r) * RATE);
	let phase = 0;
	for (let i = 0; i < n && i0 + i < buf.length; i++) {
		const t = i / RATE;
		const f = Freq(midi + slide * (t / (dur + r))) * (1 + vib * Math.sin(t * 30));
		phase += f / RATE;
		let env = t < a ? t / a : 1;
		if (t > dur) env *= Math.max(0, 1 - (t - dur) / r);
		if (opts.decay) env *= Math.exp(-t * opts.decay);
		buf[i0 + i] += Osc(wave, phase) * vol * env;
	}
}

function Noise(buf, start, dur, vol, rng, decay = 30, lowpass = 1) {
	const i0 = Math.floor(start * RATE);
	const n = Math.floor(dur * RATE);
	let last = 0;
	for (let i = 0; i < n && i0 + i < buf.length; i++) {
		const t = i / RATE;
		last += ((rng() * 2 - 1) - last) * lowpass;
		buf[i0 + i] += last * vol * Math.exp(-t * decay);
	}
}

function Kick(buf, start, vol) {
	const i0 = Math.floor(start * RATE);
	let phase = 0;
	for (let i = 0; i < RATE * 0.25 && i0 + i < buf.length; i++) {
		const t = i / RATE;
		phase += (50 + 120 * Math.exp(-t * 25)) / RATE;
		buf[i0 + i] += Math.sin(phase * Math.PI * 2) * vol * Math.exp(-t * 12);
	}
}

function WriteWav(path, buf) {
	let peak = 0;
	for (const v of buf) peak = Math.max(peak, Math.abs(v));
	const gain = peak > 0.9 ? 0.9 / peak : 1;
	const data = Buffer.alloc(buf.length * 2);
	for (let i = 0; i < buf.length; i++) {
		data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, buf[i] * gain)) * 32767), i * 2);
	}
	const head = Buffer.alloc(44);
	head.write("RIFF", 0);
	head.writeUInt32LE(36 + data.length, 4);
	head.write("WAVEfmt ", 8);
	head.writeUInt32LE(16, 16);
	head.writeUInt16LE(1, 20);
	head.writeUInt16LE(1, 22);
	head.writeUInt32LE(RATE, 24);
	head.writeUInt32LE(RATE * 2, 28);
	head.writeUInt16LE(2, 32);
	head.writeUInt16LE(16, 34);
	head.write("data", 36);
	head.writeUInt32LE(data.length, 40);
	writeFileSync(path, Buffer.concat([head, data]));
}

// Chord roots are semitones above the key; quality picks the triad.
const TRIADS = { maj: [0, 4, 7], min: [0, 3, 7], dim: [0, 3, 6], sus: [0, 5, 7], dom: [0, 4, 7, 10] };

// A looping track: drums, bass, chord stabs and a seeded melody over a progression.
function Track(spec) {
	const beat = 60 / spec.bpm;
	const barLen = beat * spec.meter;
	const bars = spec.chords.length * (spec.repeat ?? 2);
	const total = bars * barLen;
	const buf = new Float32Array(Math.ceil(total * RATE));
	const rng = Rng(spec.seed);
	for (let bar = 0; bar < bars; bar++) {
		const [root, quality] = spec.chords[bar % spec.chords.length];
		const triad = TRIADS[quality];
		const t0 = bar * barLen;
		for (let b = 0; b < spec.meter; b++) {
			const t = t0 + b * beat;
			// Bass: root on downbeats, fifth on others (oom-pah for waltzes and marches).
			const bassNote = spec.key - 24 + root + (b % 2 === 0 ? 0 : 7);
			Note(buf, t, beat * 0.45, bassNote, spec.bassWave ?? "triangle", 0.35, { release: 0.03 });
			if (spec.oompah && b > 0) {
				for (const iv of triad) Note(buf, t, beat * 0.25, spec.key + root + iv - 12, spec.padWave ?? "square", 0.06, { release: 0.02 });
			}
			if (spec.drums) {
				if (b === 0 || (spec.meter === 4 && b === 2)) Kick(buf, t, 0.5);
				if (spec.meter === 4 && (b === 1 || b === 3)) Noise(buf, t, 0.15, 0.25, rng, 25, 0.6);
				Noise(buf, t + beat / 2, 0.04, 0.08, rng, 80, 0.9);
			}
		}
		if (!spec.oompah) {
			for (const iv of triad) Note(buf, t0, barLen * 0.9, spec.key + root + iv - 12, spec.padWave ?? "triangle", 0.05, { attack: 0.08, release: 0.2 });
		}
		// Melody: chord tones and passing steps on a fixed rhythm grid.
		const steps = spec.meter * (spec.melodySub ?? 2);
		const stepLen = barLen / steps;
		for (let s = 0; s < steps; s++) {
			if (rng() < (spec.rest ?? 0.3)) continue;
			const pool = rng() < 0.75 ? triad : [2, 5, 9, 11];
			const note = spec.key + root + pool[Math.floor(rng() * pool.length)] + (rng() < 0.3 ? 12 : 0);
			const len = stepLen * (rng() < 0.3 ? 2 : 1) * 0.9;
			Note(buf, t0 + s * stepLen, len, note, spec.leadWave ?? "square", spec.leadVol ?? 0.14, { vibrato: spec.vibrato ?? 0.004, release: 0.04 });
		}
	}
	return buf;
}

// A short one-shot jingle: an ascending or descending figure over one chord.
function Jingle(spec) {
	const buf = new Float32Array(Math.ceil(spec.length * RATE));
	const step = spec.length / (spec.notes.length + 2);
	spec.notes.forEach((n, i) => {
		Note(buf, i * step, step * (i === spec.notes.length - 1 ? 2.5 : 0.9), spec.key + n, spec.wave ?? "square", 0.2, { vibrato: 0.005, release: 0.1 });
		Note(buf, i * step, step * 0.9, spec.key + n - 12, "triangle", 0.15);
	});
	return buf;
}

function Sfx(len, draw) {
	const buf = new Float32Array(Math.ceil(len * RATE));
	draw(buf, Rng(len * 1000 + 7));
	return buf;
}

const MUSIC = {
	title: { bpm: 112, meter: 4, key: 62, seed: 11, drums: true, chords: [[0, "maj"], [5, "maj"], [7, "dom"], [0, "maj"], [9, "min"], [5, "maj"], [7, "dom"], [0, "maj"]], leadWave: "square" },
	hub: { bpm: 150, meter: 3, key: 65, seed: 21, oompah: true, chords: [[0, "maj"], [0, "maj"], [7, "dom"], [7, "dom"], [5, "maj"], [0, "maj"], [7, "dom"], [0, "maj"]], leadWave: "pulse", vibrato: 0.01 },
	piazza: { bpm: 168, meter: 3, key: 57, seed: 31, oompah: true, melodySub: 2, rest: 0.15, chords: [[0, "min"], [0, "min"], [5, "min"], [0, "min"], [7, "dom"], [7, "dom"], [0, "min"], [0, "min"]], leadWave: "saw", leadVol: 0.1 },
	quai: { bpm: 138, meter: 3, key: 60, seed: 41, oompah: true, chords: [[0, "maj"], [9, "min"], [2, "min"], [7, "dom"], [0, "maj"], [4, "min"], [5, "maj"], [7, "dom"]], leadWave: "pulse", vibrato: 0.02 },
	beach: { bpm: 124, meter: 4, key: 64, seed: 51, drums: true, chords: [[0, "maj"], [5, "maj"], [0, "maj"], [7, "dom"]], leadWave: "triangle", leadVol: 0.2 },
	cave: { bpm: 84, meter: 4, key: 50, seed: 61, chords: [[0, "min"], [1, "maj"], [0, "min"], [6, "dim"]], leadWave: "sine", leadVol: 0.18, rest: 0.55, vibrato: 0.03 },
	castle: { bpm: 100, meter: 4, key: 55, seed: 71, drums: true, chords: [[0, "min"], [8, "maj"], [3, "maj"], [10, "maj"]], leadWave: "saw", leadVol: 0.1 },
	bossPlunger: { bpm: 160, meter: 4, key: 52, seed: 81, drums: true, chords: [[0, "min"], [0, "min"], [10, "maj"], [8, "maj"]], leadWave: "square", rest: 0.1, melodySub: 4 },
	bossEarwax: { bpm: 132, meter: 3, key: 47, seed: 111, oompah: true, chords: [[0, "min"], [1, "maj"], [0, "min"], [6, "dim"], [0, "min"], [8, "maj"], [7, "dom"], [7, "dom"]], leadWave: "sine", leadVol: 0.2, vibrato: 0.03, rest: 0.2 },
	bossShitty: { bpm: 146, meter: 4, key: 49, seed: 91, drums: true, chords: [[0, "min"], [1, "maj"], [0, "min"], [7, "dom"], [8, "maj"], [6, "dim"], [7, "dom"], [7, "dom"]], leadWave: "saw", rest: 0.1, melodySub: 4, leadVol: 0.12 },
	credits: { bpm: 104, meter: 4, key: 60, seed: 101, drums: true, chords: [[0, "maj"], [7, "maj"], [9, "min"], [5, "maj"]], leadWave: "triangle", leadVol: 0.2, repeat: 4 },
	minigame: { bpm: 176, meter: 4, key: 67, seed: 121, drums: true, oompah: true, chords: [[0, "maj"], [5, "maj"], [7, "dom"], [0, "maj"]], leadWave: "pulse", melodySub: 4, rest: 0.1 },
	rideWheel: { bpm: 70, meter: 3, key: 72, seed: 131, chords: [[0, "maj"], [5, "maj"], [7, "dom"], [0, "maj"]], leadWave: "triangle", leadVol: 0.22, rest: 0.3 },
	giftShop: { bpm: 90, meter: 4, key: 65, seed: 141, chords: [[0, "maj"], [9, "min"], [2, "min"], [7, "dom"]], leadWave: "sine", leadVol: 0.2, vibrato: 0.02, rest: 0.25 },
};

const JINGLES = {
	victory: { key: 72, length: 3, notes: [0, 4, 7, 12, 7, 12, 16] },
	gameOver: { key: 60, length: 3, notes: [7, 6, 5, 4, 0, -12], wave: "triangle" },
	levelUp: { key: 72, length: 1.6, notes: [0, 4, 7, 12] },
	goldenPlunger: { key: 67, length: 2.4, notes: [0, 2, 4, 5, 7, 9, 11, 12] },
	cafe: { key: 69, length: 2.2, notes: [0, 4, 7, 4, 9, 7] },
	pizza: { key: 62, length: 2.2, notes: [0, 3, 7, 3, 0, 12], wave: "saw" },
	chug: { key: 74, length: 1.8, notes: [0, 0, 7, 7, 12], wave: "pulse" },
	burt: { key: 60, length: 2.6, notes: [0, 4, 7, 11, 12, 11], wave: "sine" },
	scoozy: { key: 76, length: 1.6, notes: [0, 12, 7, 12, 19], wave: "pulse" },
	goldenTurd: { key: 79, length: 1.4, notes: [0, 4, 7, 12, 16], wave: "triangle" },
	gameWin: { key: 72, length: 2, notes: [0, 4, 7, 12, 7, 12] },
	gameLose: { key: 60, length: 1.6, notes: [4, 3, 2, -1], wave: "saw" },
	ticket: { key: 84, length: 1, notes: [0, 0, 0, 7], wave: "pulse" },
	giftShop: { key: 76, length: 1.8, notes: [12, 7, 0, 4, 7], wave: "sine" },
	achievement: { key: 74, length: 1.4, notes: [0, 7, 12, 19], wave: "triangle" },
	sugarRush: { key: 72, length: 1.2, notes: [0, 2, 4, 7, 9, 12, 14, 16], wave: "pulse" },
	ultimateReady: { key: 67, length: 0.9, notes: [0, 12, 19], wave: "sine" },
	burtUnlock: { key: 60, length: 2.4, notes: [0, 4, 7, 11, 12, 16], wave: "sine" },
	afterDark: { key: 48, length: 3, notes: [0, -1, -5, -12, -13], wave: "triangle" },
};

// Voice-bark placeholders: a short burble of the speaker's dialogue blip.
function Bark(midi, wave, syllables) {
	return Sfx(syllables * 0.11 + 0.1, (b, r) => {
		for (let i = 0; i < syllables; i++) Note(b, i * 0.11, 0.08, midi + Math.floor(r() * 7) - 3, wave, 0.3);
	});
}

const VOICE = {
	tagInDord: Bark(52, "square", 5),
	tagInDooky: Bark(64, "pulse", 6),
	tagInDahn: Bark(79, "triangle", 5),
	ultDord: Bark(48, "square", 8),
	ultDooky: Bark(62, "pulse", 9),
	ultDahn: Bark(81, "triangle", 8),
	burtLash: Bark(69, "sine", 6),
	burtShield: Bark(69, "sine", 9),
	announcer: Bark(57, "saw", 10),
};

// Sound effects are tiny procedural one-shots.
const SFX = {
	uiMove: Sfx(0.06, (b) => Note(b, 0, 0.04, 84, "square", 0.3)),
	uiSelect: Sfx(0.15, (b) => { Note(b, 0, 0.05, 79, "square", 0.3); Note(b, 0.05, 0.08, 86, "square", 0.3); }),
	uiBack: Sfx(0.15, (b) => { Note(b, 0, 0.05, 79, "square", 0.3); Note(b, 0.05, 0.08, 72, "square", 0.3); }),
	jump: Sfx(0.18, (b) => Note(b, 0, 0.15, 60, "square", 0.25, { slide: 12 })),
	land: Sfx(0.1, (b, r) => Noise(b, 0, 0.1, 0.4, r, 40, 0.3)),
	dordSwing: Sfx(0.2, (b, r) => Noise(b, 0, 0.2, 0.5, r, 12, 0.5)),
	dordHit: Sfx(0.25, (b, r) => { Kick(b, 0, 0.6); Noise(b, 0, 0.15, 0.5, r, 20, 0.8); }),
	dordPound: Sfx(0.6, (b, r) => { Kick(b, 0, 0.9); Noise(b, 0, 0.6, 0.6, r, 6, 0.2); }),
	dookyPlace: Sfx(0.15, (b) => { Note(b, 0, 0.05, 50, "square", 0.3); Note(b, 0.06, 0.05, 55, "square", 0.3); }),
	dookyBeep: Sfx(0.2, (b) => { Note(b, 0, 0.06, 93, "pulse", 0.25); Note(b, 0.1, 0.06, 93, "pulse", 0.25); }),
	explosion: Sfx(1.0, (b, r) => { Kick(b, 0, 1); Noise(b, 0, 1, 0.8, r, 4, 0.15); }),
	dahnShot: Sfx(0.2, (b) => Note(b, 0, 0.15, 96, "saw", 0.25, { slide: -30 })),
	dahnCharge: Sfx(0.8, (b) => Note(b, 0, 0.75, 60, "sine", 0.25, { slide: 24, vibrato: 0.03 })),
	dahnBigShot: Sfx(0.5, (b, r) => { Note(b, 0, 0.4, 84, "saw", 0.35, { slide: -36 }); Noise(b, 0, 0.3, 0.3, r, 10, 0.4); }),
	enemyHit: Sfx(0.15, (b) => Note(b, 0, 0.1, 70, "square", 0.3, { slide: -8 })),
	enemyDefeat: Sfx(0.5, (b, r) => { Note(b, 0, 0.35, 62, "square", 0.3, { slide: -24 }); Noise(b, 0.05, 0.4, 0.3, r, 8, 0.3); }),
	playerHurt: Sfx(0.3, (b) => Note(b, 0, 0.25, 55, "saw", 0.35, { slide: -10 })),
	playerKo: Sfx(0.9, (b) => Note(b, 0, 0.8, 60, "triangle", 0.4, { slide: -24 })),
	coin: Sfx(0.25, (b) => { Note(b, 0, 0.06, 88, "square", 0.25); Note(b, 0.06, 0.15, 95, "square", 0.25); }),
	heal: Sfx(0.5, (b) => { [72, 76, 79, 84].forEach((n, i) => Note(b, i * 0.08, 0.1, n, "sine", 0.3)); }),
	tagSwap: Sfx(0.35, (b, r) => { Noise(b, 0, 0.25, 0.3, r, 10, 0.7); Note(b, 0.05, 0.2, 76, "pulse", 0.25, { slide: 7 }); }),
	doorOpen: Sfx(0.6, (b, r) => { Noise(b, 0, 0.5, 0.25, r, 5, 0.1); Note(b, 0, 0.5, 45, "saw", 0.2, { slide: 5 }); }),
	splat: Sfx(0.4, (b, r) => { Noise(b, 0, 0.35, 0.6, r, 9, 0.25); Note(b, 0, 0.2, 40, "sine", 0.4, { slide: -10 }); }),
	bossLaugh: Sfx(1.2, (b) => { for (let i = 0; i < 6; i++) Note(b, i * 0.18, 0.12, 48 - i, "saw", 0.35, { vibrato: 0.05 }); }),
	plungerSlam: Sfx(0.8, (b, r) => { Kick(b, 0, 1); Note(b, 0, 0.6, 36, "square", 0.3, { slide: -6 }); Noise(b, 0, 0.5, 0.4, r, 7, 0.2); }),
	blipDord: Sfx(0.05, (b) => Note(b, 0, 0.035, 52, "square", 0.25)),
	blipDooky: Sfx(0.05, (b) => Note(b, 0, 0.035, 64, "pulse", 0.25)),
	blipDahn: Sfx(0.05, (b) => Note(b, 0, 0.035, 79, "triangle", 0.3)),
	blipBurt: Sfx(0.05, (b) => Note(b, 0, 0.035, 69, "sine", 0.35)),
	blipNpc: Sfx(0.05, (b) => Note(b, 0, 0.035, 72, "square", 0.2)),
	blipVillain: Sfx(0.05, (b) => Note(b, 0, 0.035, 40, "saw", 0.3)),
	buy: Sfx(0.3, (b) => { Note(b, 0, 0.08, 84, "square", 0.25); Note(b, 0.1, 0.15, 91, "square", 0.25); }),
	denied: Sfx(0.3, (b) => { Note(b, 0, 0.1, 50, "square", 0.3); Note(b, 0.13, 0.12, 49, "square", 0.3); }),
	checkpoint: Sfx(0.5, (b) => { [67, 72, 79].forEach((n, i) => Note(b, i * 0.1, 0.12, n, "triangle", 0.3)); }),
	dahnHop: Sfx(0.2, (b) => Note(b, 0, 0.15, 76, "triangle", 0.3, { slide: 14 })),
	knockback: Sfx(0.25, (b, r) => { Kick(b, 0, 0.5); Note(b, 0, 0.2, 60, "square", 0.25, { slide: -14 }); }),
	dordDive: Sfx(0.4, (b) => Note(b, 0, 0.35, 76, "saw", 0.3, { slide: -30 })),
	bombJump: Sfx(0.7, (b, r) => { Kick(b, 0, 0.9); Noise(b, 0, 0.4, 0.5, r, 8, 0.3); Note(b, 0.05, 0.5, 55, "square", 0.25, { slide: 24 }); }),
	dahnDash: Sfx(0.3, (b, r) => { Noise(b, 0, 0.25, 0.4, r, 12, 0.8); Note(b, 0, 0.2, 84, "saw", 0.2, { slide: -12 }); }),
	squelch: Sfx(0.35, (b, r) => { Noise(b, 0, 0.3, 0.4, r, 10, 0.15); Note(b, 0, 0.25, 45, "sine", 0.35, { slide: 6, vibrato: 0.08 }); }),
	sand: Sfx(0.3, (b, r) => Noise(b, 0, 0.3, 0.35, r, 8, 0.6)),
	slip: Sfx(0.35, (b) => Note(b, 0, 0.3, 72, "sine", 0.3, { slide: 18, vibrato: 0.05 })),
	tagIn: Sfx(0.45, (b, r) => { Kick(b, 0, 0.6); [72, 76, 79].forEach((n, i) => Note(b, 0.05 + i * 0.06, 0.1, n, "pulse", 0.25)); }),
	ultDord: Sfx(1.4, (b, r) => { Kick(b, 0, 1); Kick(b, 0.15, 1); Noise(b, 0, 1.4, 0.8, r, 2.5, 0.12); Note(b, 0, 1.2, 33, "square", 0.3, { slide: -5 }); }),
	ultDooky: Sfx(1.4, (b, r) => { for (let i = 0; i < 6; i++) { Kick(b, i * 0.15, 0.8); Noise(b, i * 0.15, 0.3, 0.5, r, 10, 0.2); } }),
	ultDahn: Sfx(1.2, (b, r) => { Note(b, 0, 1.0, 48, "saw", 0.3, { slide: 36, vibrato: 0.04 }); Note(b, 0, 1.0, 60, "sine", 0.25, { slide: 24 }); Noise(b, 0, 1.1, 0.2, r, 3, 0.5); }),
	diaperBomber: Sfx(0.6, (b) => { Note(b, 0, 0.5, 84, "triangle", 0.25, { slide: -24 }); }),
	knightBlock: Sfx(0.25, (b, r) => { Kick(b, 0, 0.5); Note(b, 0, 0.18, 43, "square", 0.3); }),
	stinkCloud: Sfx(0.5, (b, r) => Noise(b, 0, 0.5, 0.3, r, 4, 0.08)),
	mimicDoor: Sfx(0.7, (b, r) => { Note(b, 0, 0.3, 50, "saw", 0.3, { slide: 10 }); Kick(b, 0.3, 0.8); Noise(b, 0.3, 0.4, 0.4, r, 8, 0.3); }),
	poopTube: Sfx(1.2, (b, r) => { Note(b, 0, 1.0, 72, "sine", 0.3, { slide: -36, vibrato: 0.1 }); Noise(b, 0, 1.1, 0.3, r, 2, 0.1); }),
	whack: Sfx(0.25, (b, r) => { Kick(b, 0, 0.7); Note(b, 0.02, 0.15, 79, "square", 0.25, { slide: -12 }); }),
	popTarget: Sfx(0.25, (b, r) => { Noise(b, 0, 0.1, 0.6, r, 30, 0.9); Note(b, 0.03, 0.15, 88, "triangle", 0.25); }),
	burtLash: Sfx(0.3, (b, r) => { Noise(b, 0, 0.2, 0.5, r, 15, 0.9); Note(b, 0.05, 0.15, 67, "sine", 0.3, { slide: 5 }); }),
	burtShield: Sfx(0.6, (b) => { Note(b, 0, 0.12, 72, "sine", 0.3); Note(b, 0.15, 0.4, 79, "sine", 0.3, { vibrato: 0.02 }); }),
	whoopee: Sfx(0.9, (b, r) => { Note(b, 0, 0.8, 40, "saw", 0.35, { slide: 8, vibrato: 0.12 }); Noise(b, 0, 0.8, 0.2, r, 3, 0.2); }),
};

mkdirSync("assets/audio/music", { recursive: true });
mkdirSync("assets/audio/jingle", { recursive: true });
mkdirSync("assets/audio/sfx", { recursive: true });
mkdirSync("assets/audio/voice", { recursive: true });
for (const [id, spec] of Object.entries(MUSIC)) WriteWav(`assets/audio/music/${id}.wav`, Track(spec));
for (const [id, spec] of Object.entries(JINGLES)) WriteWav(`assets/audio/jingle/${id}.wav`, Jingle(spec));
for (const [id, buf] of Object.entries(SFX)) WriteWav(`assets/audio/sfx/${id}.wav`, buf);
for (const [id, buf] of Object.entries(VOICE)) WriteWav(`assets/audio/voice/${id}.wav`, buf);
console.log(`music ${Object.keys(MUSIC).length}, jingles ${Object.keys(JINGLES).length}, sfx ${Object.keys(SFX).length}, voice ${Object.keys(VOICE).length}`);
