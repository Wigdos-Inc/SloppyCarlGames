// Title, options, controls, credits, pause, team, map, game over and ending screens (engine menus).
// Every button fires one window event, DDD_UI {action, arg}; the active screen's handler routes it.
import { MenuCss } from "./style.js";
import { Img } from "../manifest.js";
import { T, List } from "../text.js";
import { MenuSfx, PlayMusic } from "../sound.js";
import { settings, ApplySettings, QUALITIES } from "../settings.js";
import { DEFAULT_BINDINGS, HasSave, LoadProgress, STAT_KEYS } from "../save.js";
import { CodeLabel } from "../input.js";
import { RefreshKeys } from "./hud.js";
import { Team, PORTRAITS, Hp, MaxHp, IsKo, XpToNext } from "../team.js";
import { QUESTS } from "../catalog.js";
import { PlungerCount, TurdCount, GhostCount, TURD_TOTAL, GHOST_TOTAL } from "../rules.js";
import { ACHIEVEMENTS } from "../stats.js";

export const TITLE_ROOT = "engine-ui-root";
export const PAUSE_ROOT = "pause-root";

const ACTIONS = ["forward", "back", "left", "right", "jump", "attack", "special", "ultimate", "dash", "interact", "tagNext", "tagDord", "tagDooky", "tagDahn", "tagBurt", "coffee", "chug"];

let game = null;
let nav = { ids: [], index: 0, handler: null, back: null, rows: new Set(), capture: null, rootId: TITLE_ROOT };

// game: { NewGame(difficulty), NewGamePlus, Continue, Resume, QuitToTitle, Retry, Progress(), ZoneName() }
export function SetMenuHooks(hooks) {
	game = hooks;
	window.addEventListener("DDD_UI", (event) => {
		MenuSfx(event.detail.action === "back" ? "sfx.uiBack" : "sfx.uiSelect");
		nav.handler(event.detail.action, event.detail.arg);
	});
}

function Action(action, arg = null) {
	return { click: { type: "event", name: "DDD_UI", payload: { action, arg } } };
}

function Button(id, label, action, arg) {
	return { type: "div", id, className: "ddd-btn", text: label, events: Action(action, arg) };
}

// An adjustable option row: clicking the row steps forward; the arrows step either way.
function Row(id, label, value) {
	return {
		type: "div",
		id,
		className: "ddd-row",
		events: Action("adjust", { id, dir: 1 }),
		children: [
			{ type: "span", text: label },
			{
				type: "span",
				children: [
					{ type: "span", id: `${id}-dec`, className: "ddd-arrow", text: "◀", events: Action("adjust", { id, dir: -1 }) },
					{ type: "span", id: `${id}-val`, text: value },
					{ type: "span", id: `${id}-inc`, className: "ddd-arrow", text: "▶", events: Action("adjust", { id, dir: 1 }) },
				],
			},
		],
	};
}

// Applies a screen and wires keyboard navigation over its buttons/rows (in order).
async function Show({ screenId, rootId, children, handler, back, background, music, z = 20 }) {
	// Art backgrounds get a dark wash so the menu text stays readable over any image.
	const styles = background ? { backgroundImage: `linear-gradient(rgba(25,12,5,0.35), rgba(25,12,5,0.7)), url(${Img(background)})` } : {};
	if (music) PlayMusic(music);
	await ENGINE.UI.ApplyScreen.Menu({
		screenId,
		rootId,
		rootStyles: { position: "fixed", inset: "0", zIndex: String(z) },
		stylesheet: MenuCss(),
		elements: [{ type: "div", id: `${screenId}-wrap`, className: "ddd-screen", styles, children }],
	});
	const ids = [];
	const rows = new Set();
	const collect = (list) => {
		for (const child of list) {
			if (child.className === "ddd-btn") ids.push(child.id);
			if (child.className === "ddd-row") {
				ids.push(child.id);
				rows.add(child.id);
			}
			if (child.children) collect(child.children);
		}
	};
	collect(children);
	nav = { ids, index: 0, handler, back, rows, capture: null, rootId };
	Highlight();
}

function Highlight() {
	nav.ids.forEach((id, i) => document.getElementById(id).classList.toggle("ddd-sel", i === nav.index));
	document.getElementById(nav.ids[nav.index]).scrollIntoView({ block: "nearest" });
}

// Keyboard and hover handling for whichever menu is up. Returns true when the key was used.
export function MenuInput(detail) {
	if (nav.ids.length === 0) return false;
	if (detail.type === "pointerover" && nav.ids.includes(detail.targetId)) {
		nav.index = nav.ids.indexOf(detail.targetId);
		Highlight();
		return true;
	}
	if (detail.type !== "keydown") return false;
	const code = detail.code;
	if (nav.capture) {
		nav.capture(code);
		return true;
	}
	const current = nav.ids[nav.index];
	if (code === "ArrowUp" || code === "KeyW") Move(-1);
	else if (code === "ArrowDown" || code === "KeyS") Move(1);
	else if ((code === "ArrowLeft" || code === "KeyA") && nav.rows.has(current)) nav.handler("adjust", { id: current, dir: -1 });
	else if ((code === "ArrowRight" || code === "KeyD") && nav.rows.has(current)) nav.handler("adjust", { id: current, dir: 1 });
	else if (code === "Enter" || code === "Space" || code === "KeyE") document.getElementById(current).click();
	else if ((code === "Backspace" || code === "Escape") && nav.back) {
		MenuSfx("sfx.uiBack");
		nav.back();
	} else return false;
	return true;
}

function Move(step) {
	nav.index = (nav.index + step + nav.ids.length) % nav.ids.length;
	MenuSfx("sfx.uiMove");
	Highlight();
}

// ── Title ────────────────────────────────────────────────────────────────

export function ShowTitle() {
	const children = [{ type: "img", id: "title-logo", className: "ddd-logo", src: Img("img.titleLogo") }, { type: "div", className: "ddd-sub", text: T("game.rating") }];
	const list = [];
	if (HasSave()) list.push(Button("t-continue", T("title.continue"), "continue"));
	if (HasSave() && LoadProgress().finished) list.push(Button("t-plus", T("title.newGamePlus"), "plus"));
	list.push(Button("t-new", T("title.newGame"), "new"));
	list.push(Button("t-options", T("title.options"), "options"));
	list.push(Button("t-controls", T("title.controls"), "controls"));
	list.push(Button("t-credits", T("title.credits"), "credits"));
	list.push(Button("t-quit", T("title.quit"), "quit"));
	children.push({ type: "div", className: "ddd-list", children: list }, { type: "div", className: "ddd-hint", text: T("title.hint") });
	return Show({
		screenId: "TitleScreen",
		rootId: TITLE_ROOT,
		background: "img.titleBg",
		music: "mus.title",
		children,
		back: null,
		handler: (action) => {
			if (action === "continue") game.Continue();
			else if (action === "plus") game.NewGamePlus();
			else if (action === "new") (HasSave() ? ShowConfirmNew() : ShowDifficulty());
			else if (action === "options") ShowOptions(TITLE_ROOT, ShowTitle);
			else if (action === "controls") ShowControls(TITLE_ROOT, ShowTitle);
			else if (action === "credits") ShowCredits(ShowTitle);
			else if (action === "quit") ENGINE.Meta.ExitGame();
		},
	});
}

function ShowConfirmNew() {
	return Show({
		screenId: "ConfirmNew",
		rootId: TITLE_ROOT,
		background: "img.titleBg",
		children: [
			{ type: "div", className: "ddd-title", text: T("title.confirmNew") },
			{ type: "div", className: "ddd-list", children: [Button("c-no", T("title.no"), "no"), Button("c-yes", T("title.yes"), "yes")] },
		],
		back: ShowTitle,
		handler: (action) => (action === "yes" ? ShowDifficulty() : ShowTitle()),
	});
}

// E1: Easy / Normal / Shitty, picked once per new game.
function ShowDifficulty() {
	return Show({
		screenId: "Difficulty",
		rootId: TITLE_ROOT,
		background: "img.titleBg",
		children: [
			{ type: "div", className: "ddd-title", text: T("difficulty.title") },
			{
				type: "div",
				className: "ddd-list",
				children: ["easy", "normal", "shitty"].map((id) => Button(`d-${id}`, `${T(`difficulty.${id}`)}: ${T(`difficulty.${id}.desc`)}`, "pick", id)),
			},
			{ type: "div", className: "ddd-hint", text: T("difficulty.hint") },
		],
		back: ShowTitle,
		handler: (action, arg) => (action === "back" ? ShowTitle() : game.NewGame(arg)),
	});
}

function ShowCredits(back) {
	const lines = List("credits.lines").map((line) => ({ type: "div", className: "ddd-credit", text: line || " " }));
	return Show({
		screenId: "Credits",
		rootId: TITLE_ROOT,
		background: "img.titleBg",
		children: [
			{ type: "div", className: "ddd-title", text: T("credits.title") },
			{ type: "div", className: "ddd-panel", children: lines },
			{ type: "div", className: "ddd-list", children: [Button("cr-back", T("credits.back"), "back")] },
		],
		back,
		handler: back,
	});
}

// ── Options & controls (shared by title and pause) ───────────────────────

const VOLUMES = [
	["o-master", "options.master", "Master"],
	["o-music", "options.music", "Music"],
	["o-voice", "options.voice", "Voice"],
	["o-game", "options.game", "GameSfx"],
	["o-menu", "options.menu", "MenuSfx"],
];

function Percent(value) {
	return `${Math.round(value * 100)}%`;
}

function OptionValue(id) {
	const volume = VOLUMES.find(([rowId]) => rowId === id);
	if (volume) return Percent(settings.volume[volume[2]]);
	if (id === "o-quality") return T(`options.quality.${settings.quality}`);
	if (id === "o-sens") return `${settings.sensitivity.toFixed(1)}×`;
	if (id === "o-fps") return T(settings.fps ? "options.on" : "options.off");
	if (id === "o-numbers") return T(settings.numbers ? "options.on" : "options.off");
	return T(settings.outlines ? "options.on" : "options.off");
}

function AdjustOption(id, dir) {
	const volume = VOLUMES.find(([rowId]) => rowId === id);
	if (volume) settings.volume[volume[2]] = Math.round(Math.min(1, Math.max(0, settings.volume[volume[2]] + dir * 0.1)) * 10) / 10;
	else if (id === "o-quality") settings.quality = QUALITIES[(QUALITIES.indexOf(settings.quality) + dir + QUALITIES.length) % QUALITIES.length];
	else if (id === "o-sens") settings.sensitivity = Math.round(Math.min(3, Math.max(0.2, settings.sensitivity + dir * 0.2)) * 10) / 10;
	else if (id === "o-fps") settings.fps = !settings.fps;
	else if (id === "o-numbers") settings.numbers = !settings.numbers;
	else settings.outlines = !settings.outlines;
	ApplySettings();
	document.getElementById(`${id}-val`).textContent = OptionValue(id);
}

export function ShowOptions(rootId, back) {
	const rows = [...VOLUMES.map(([id, key]) => Row(id, T(key), OptionValue(id))), Row("o-quality", T("options.quality"), OptionValue("o-quality")), Row("o-sens", T("options.sensitivity"), OptionValue("o-sens")), Row("o-fps", T("options.fps"), OptionValue("o-fps")), Row("o-lines", T("options.outlines"), OptionValue("o-lines")), Row("o-numbers", T("options.numbers"), OptionValue("o-numbers"))];
	return Show({
		screenId: "Options",
		rootId,
		background: rootId === TITLE_ROOT ? "img.titleBg" : null,
		children: [
			{ type: "div", className: "ddd-title", text: T("options.title") },
			{ type: "div", className: "ddd-list", children: [...rows, Button("o-back", T("options.back"), "back")] },
			{ type: "div", className: "ddd-hint", text: T("options.hint") },
		],
		back,
		handler: (action, arg) => (action === "adjust" ? AdjustOption(arg.id, arg.dir) : back()),
	});
}

export function ShowControls(rootId, back) {
	const rows = ACTIONS.map((action) => Button(`k-${action}`, `${T(`action.${action}`)}: ${CodeLabel(settings.bindings[action])}`, "bind", action));
	return Show({
		screenId: "Controls",
		rootId,
		background: rootId === TITLE_ROOT ? "img.titleBg" : null,
		children: [
			{ type: "div", className: "ddd-title", text: T("controls.title") },
			{ type: "div", id: "k-hint", className: "ddd-sub", text: T("controls.hint") },
			{ type: "div", className: "ddd-panel", children: [{ type: "div", className: "ddd-list", children: [...rows, Button("k-reset", T("controls.reset"), "reset"), Button("k-back", T("controls.back"), "back")] }] },
			{ type: "div", className: "ddd-hint", text: T("controls.fixed") },
		],
		back,
		handler: (action, arg) => {
			if (action === "back") back();
			else if (action === "reset") {
				settings.bindings = { ...DEFAULT_BINDINGS };
				ApplySettings();
				RefreshKeys();
				ShowControls(rootId, back);
			} else if (action === "bind") {
				document.getElementById("k-hint").textContent = T("controls.waiting", { action: T(`action.${arg}`) });
				nav.capture = (code) => {
					nav.capture = null;
					if (code !== "Backspace" && code !== "Escape" && code !== "KeyP") {
						for (const [other, bound] of Object.entries(settings.bindings)) if (bound === code) settings.bindings[other] = settings.bindings[arg];
						settings.bindings[arg] = code;
						ApplySettings();
						RefreshKeys();
					}
					ShowControls(rootId, back);
				};
			}
		},
	});
}

// ── In-game screens (pause root, over a paused level) ────────────────────

export function ShowPause() {
	return Show({
		screenId: "Pause",
		rootId: PAUSE_ROOT,
		z: 30,
		children: [
			{ type: "div", className: "ddd-title", text: T("pause.title") },
			{
				type: "div",
				className: "ddd-list",
				children: [
					Button("p-resume", T("pause.resume"), "resume"),
					Button("p-team", T("pause.team"), "team"),
					Button("p-map", T("pause.map"), "map"),
					Button("p-stats", T("pause.stats"), "stats"),
					Button("p-options", T("pause.options"), "options"),
					Button("p-controls", T("pause.controls"), "controls"),
					Button("p-quit", T("pause.quit"), "quit"),
				],
			},
		],
		back: () => game.Resume(),
		handler: (action) => {
			if (action === "resume") game.Resume();
			else if (action === "team") ShowTeam();
			else if (action === "map") ShowMap();
			else if (action === "stats") ShowStats();
			else if (action === "options") ShowOptions(PAUSE_ROOT, ShowPause);
			else if (action === "controls") ShowControls(PAUSE_ROOT, ShowPause);
			else if (action === "quit") game.QuitToTitle();
		},
	});
}

function ShowTeam() {
	const progress = game.Progress();
	const cards = Team(progress).map((id) => ({
		type: "div",
		className: IsKo(progress, id) ? "ddd-card ddd-ko" : "ddd-card",
		children: [
			{ type: "img", src: Img(PORTRAITS[id]) },
			{ type: "div", className: "ddd-cardname", text: T(`char.${id}`) },
			{ type: "div", className: "ddd-line", text: T(`char.${id}.role`) },
			{ type: "div", className: "ddd-line", text: IsKo(progress, id) ? T("team.ko") : T("team.hp", { hp: Hp(progress, id), max: MaxHp(progress, id) }) },
			{ type: "div", className: "ddd-line", text: T("team.weapon", { tier: progress.upgrades[id] }) },
		],
	}));
	const quests = Object.entries(QUESTS)
		.filter(([key]) => progress.quests[key] > 0)
		.map(([key, quest]) => {
			const have = progress.collected.filter((id) => id.startsWith(`${quest.item}-`)).length;
			const status = progress.quests[key] === 2 ? T("team.questDone") : `${Math.min(have, quest.total)}/${quest.total}`;
			return { type: "div", className: "ddd-line", text: `${T(quest.name)} — ${status}` };
		});
	const keyItems = [
		{ type: "div", className: "ddd-line", text: T("team.goldenPlungers", { n: PlungerCount(progress) }) },
		{ type: "div", className: "ddd-line", text: `${T("team.goldenTurds", { n: TurdCount(progress), total: TURD_TOTAL })} · ${T("team.tickets", { n: progress.tickets })}` },
	];
	if (progress.drainKey) keyItems.push({ type: "div", className: "ddd-line", text: T("team.drainKey") });
	if (progress.waxSeal) keyItems.push({ type: "div", className: "ddd-line", text: T("team.waxSeal") });
	return Show({
		screenId: "Team",
		rootId: PAUSE_ROOT,
		z: 30,
		children: [
			{ type: "div", className: "ddd-title", text: T("team.title") },
			{
				type: "div",
				className: "ddd-panel",
				children: [
					{ type: "div", className: "ddd-sub", text: `${T("team.level", { level: progress.level })} · ${T("team.xp", { xp: progress.xp, next: XpToNext(progress.level) })} · ${T("team.coins", { coins: progress.coins })}` },
					{ type: "div", className: "ddd-cols", children: cards },
					{ type: "div", className: "ddd-cardname", text: T("team.items") },
					{ type: "div", className: "ddd-line", text: `${T("team.coffee", { n: progress.coffee })} · ${T("team.chug", { n: progress.chug })}` },
					{ type: "div", className: "ddd-cardname", text: T("team.keyItems") },
					...keyItems,
					{ type: "div", className: "ddd-cardname", text: T("team.quests") },
					...(quests.length ? quests : [{ type: "div", className: "ddd-line", text: T("team.noQuests") }]),
				],
			},
			{ type: "div", className: "ddd-list", children: [Button("tm-back", T("pause.back"), "back")] },
		],
		back: ShowPause,
		handler: ShowPause,
	});
}

function ShowMap() {
	return Show({
		screenId: "Map",
		rootId: PAUSE_ROOT,
		z: 30,
		children: [
			{ type: "div", className: "ddd-title", text: T("map.title") },
			{ type: "img", className: "ddd-map", src: Img("img.parkMap") },
			{ type: "div", className: "ddd-sub", text: `${T("map.youAreIn", { zone: game.ZoneName() })} · ${T("map.turds", { n: TurdCount(game.Progress()), total: TURD_TOTAL })}${game.Progress().night ? ` · ${T("map.ghosts", { n: GhostCount(game.Progress()), total: GHOST_TOTAL })}` : ""}` },
			{ type: "div", className: "ddd-list", children: [Button("mp-back", T("pause.back"), "back")] },
		],
		back: ShowPause,
		handler: ShowPause,
	});
}

// E4: lifetime stats and the achievement list (earned ones lit, the rest greyed).
function ShowStats() {
	const progress = game.Progress();
	const time = Math.floor(progress.stats.seconds);
	const shown = (key) => (key === "seconds" ? `${Math.floor(time / 3600)}h ${String(Math.floor(time / 60) % 60).padStart(2, "0")}m` : Math.round(progress.stats[key]));
	const stats = STAT_KEYS.map((key) => ({ type: "div", className: "ddd-line", text: `${T(`stat.${key}`)}: ${shown(key)}` }));
	const earned = ACHIEVEMENTS.filter((entry) => progress.achievements.includes(entry.id)).length;
	const achievements = ACHIEVEMENTS.map((entry) => {
		const got = progress.achievements.includes(entry.id);
		return { type: "div", className: got ? "ddd-line ddd-got" : "ddd-line ddd-locked", text: `${got ? "★" : "☆"} ${T(`ach.${entry.id}`)} — ${T(`ach.${entry.id}.desc`)}` };
	});
	return Show({
		screenId: "Stats",
		rootId: PAUSE_ROOT,
		z: 30,
		children: [
			{ type: "div", className: "ddd-title", text: T("stats.title") },
			{
				type: "div",
				className: "ddd-panel",
				children: [
					{ type: "div", className: "ddd-cols", children: [{ type: "div", className: "ddd-card ddd-wide", children: stats }] },
					{ type: "div", className: "ddd-cardname", text: T("stats.achievements", { n: earned, total: ACHIEVEMENTS.length }) },
					...achievements,
				],
			},
			{ type: "div", className: "ddd-list", children: [Button("st-back", T("pause.back"), "back")] },
		],
		back: ShowPause,
		handler: ShowPause,
	});
}

export function ShowGameOver() {
	return Show({
		screenId: "GameOver",
		rootId: PAUSE_ROOT,
		z: 30,
		children: [
			{ type: "div", className: "ddd-title", text: T("gameOver.title") },
			{ type: "div", className: "ddd-sub", text: T("gameOver.text") },
			{ type: "div", className: "ddd-list", children: [Button("go-retry", T("gameOver.retry"), "retry"), Button("go-quit", T("gameOver.quit"), "quit")] },
		],
		back: null,
		handler: (action) => (action === "retry" ? game.Retry() : game.QuitToTitle()),
	});
}

export function ShowEnding() {
	return Show({
		screenId: "Ending",
		rootId: TITLE_ROOT,
		background: "img.endingCard",
		music: "mus.credits",
		// Raised so the art's lower half (the trio) stays uncovered.
		children: [
			{
				type: "div",
				className: "ddd-raised",
				children: [
					{ type: "div", className: "ddd-title", text: T("ending.title") },
					{ type: "div", className: "ddd-sub", text: T("ending.text") },
					{ type: "div", className: "ddd-list", children: [Button("en-go", T("ending.continue"), "credits")] },
				],
			},
		],
		back: null,
		handler: () => ShowCredits(ShowTitle),
	});
}
