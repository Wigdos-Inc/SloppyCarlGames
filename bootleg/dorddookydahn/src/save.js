// Progress and settings persistence (localStorage). Stored data is the game's own and trusted as written.
const SAVE_KEY = "ddd.save";
const SETTINGS_KEY = "ddd.settings";

export const DEFAULT_BINDINGS = {
	forward: "KeyW",
	back: "KeyS",
	left: "KeyA",
	right: "KeyD",
	jump: "Space",
	attack: "KeyJ",
	special: "KeyK",
	interact: "KeyE",
	tagNext: "KeyQ",
	tagDord: "Digit1",
	tagDooky: "Digit2",
	tagDahn: "Digit3",
	coffee: "KeyF",
	chug: "KeyG",
	dash: "ShiftLeft",
	ultimate: "KeyR",
	tagBurt: "Digit4",
};

export const STAT_KEYS = ["goons", "bosses", "coins", "damageDealt", "damageTaken", "tags", "bombs", "bolts", "crates", "falls", "ultimates", "carnivalWins", "pads", "seconds"];

export function NewProgress() {
	return {
		zone: "hub",
		spawn: "start",
		active: "dord",
		tutorial: 0,
		introSeen: false,
		level: 1,
		xp: 0,
		coins: 0,
		coffee: 2,
		chug: 1,
		hp: { dord: null, dooky: null, dahn: null, burt: null },
		upgrades: { pizza: 0, dord: 0, dooky: 0, dahn: 0, burt: 0 },
		plungers: { piazza: false, quai: false, beach: false },
		drainKey: false,
		waxSeal: false,
		bosses: { plunger: false, earwax: false, shitty: false },
		quests: { beans: 0, laces: 0, shells: 0 },
		collected: [],
		seen: [],
		burtTip: 0,
		finished: false,
		burtUnlocked: false,
		tickets: 0,
		best: { pop: 0, whack: 0, demo: 0 },
		cosmetics: { owned: [], hat: { dord: null, dooky: null, dahn: null, burt: null }, color: { dord: null, dooky: null, dahn: null, burt: null } },
		turdRewards: 0,
		stats: Object.fromEntries(STAT_KEYS.map((key) => [key, 0])),
		achievements: [],
		difficulty: "normal",
		ngPlus: 0,
		night: false,
		visited: ["hub"],
	};
}

// Saves made before an update get the fields it added, at their starting values.
export function LoadProgress() {
	const raw = localStorage.getItem(SAVE_KEY);
	return raw === null ? null : { ...NewProgress(), ...JSON.parse(raw) };
}

export function SaveProgress(progress) {
	localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
}

export function HasSave() {
	return localStorage.getItem(SAVE_KEY) !== null;
}

export function DefaultSettings() {
	return {
		volume: { Master: 0.6, Music: 0.7, Voice: 1, GameSfx: 0.9, MenuSfx: 0.8 },
		quality: "Medium",
		sensitivity: 1,
		fps: false,
		outlines: true,
		numbers: true,
		bindings: { ...DEFAULT_BINDINGS },
	};
}

// Settings saved before an update get any options and key bindings it added.
export function LoadSettings() {
	const raw = localStorage.getItem(SETTINGS_KEY);
	if (raw === null) return DefaultSettings();
	const stored = JSON.parse(raw);
	return { ...DefaultSettings(), ...stored, bindings: { ...DEFAULT_BINDINGS, ...stored.bindings } };
}

export function SaveSettings(settings) {
	localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
