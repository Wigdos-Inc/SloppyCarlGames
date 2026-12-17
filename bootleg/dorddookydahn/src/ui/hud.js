// The in-level HUD: the game's own DOM layer, so it never touches the engine's input routing.
import { HudCss } from "./style.js";
import { Img } from "../manifest.js";
import { T } from "../text.js";
import { MEMBERS, PORTRAITS, Team, Hp, MaxHp, IsKo, XpToNext } from "../team.js";
import { KeyLabel } from "../input.js";
import { TurdCount, TURD_TOTAL } from "../rules.js";

let root = null;
const el = {};

const TEMPLATE = `
<div class="h-team"></div>
<div class="h-stats">
	<div class="h-level"></div>
	<div class="h-xpbar"><div class="h-xpfill"></div></div>
	<div class="h-coins"><img alt=""><span></span></div>
	<div class="h-coins h-small"><img alt="" data-icon="img.iconTicket"><span class="h-tickets"></span><img alt="" data-icon="img.iconGoldenTurd"><span class="h-turds"></span></div>
	<div class="h-keys"></div>
</div>
<div class="h-buffs"></div>
<div class="h-objective"><div class="h-zone"></div><div class="h-goal"></div></div>
<div class="h-boss"><div class="h-bossname"></div><div class="h-bossbar"><div class="h-bossfill"></div></div></div>
<div class="h-items">
	<div class="h-item"><img alt="" data-icon="img.iconCoffee"><span class="h-coffee"></span><span class="h-key" data-key="coffee"></span></div>
	<div class="h-item"><img alt="" data-icon="img.iconChug"><span class="h-chug"></span><span class="h-key" data-key="chug"></span></div>
</div>
<div class="h-abilities">
	<div class="h-ability" data-slot="attack"><div class="h-cool"></div><span class="h-alabel"></span><span class="h-key" data-key="attack"></span></div>
	<div class="h-ability" data-slot="special"><div class="h-cool"></div><span class="h-alabel"></span><span class="h-key" data-key="special"></span></div>
	<div class="h-ability" data-slot="dash"><div class="h-cool"></div><span class="h-alabel"></span><span class="h-key" data-key="dash"></span></div>
	<div class="h-ability h-ult" data-slot="ultimate"><div class="h-cool"></div><span class="h-alabel"></span><span class="h-key" data-key="ultimate"></span></div>
	<div class="h-ability" data-slot="tag"><div class="h-cool"></div><span class="h-alabel"></span><span class="h-key" data-key="tagNext"></span></div>
</div>
<div class="h-cross"></div>
<div class="h-prompt"></div>
<div class="h-toasts"></div>
<div class="h-hurt"></div>
<div class="h-dialogue"><img alt=""><div class="h-dlgbody"><div class="h-speaker"></div><div class="h-text"></div><div class="h-choices"></div><div class="h-desc"></div><div class="h-next"></div></div></div>
<div class="h-cover"><img alt=""><div class="h-covertitle"></div><div class="h-covertip"></div></div>
`;

export function CreateHud() {
	const style = document.createElement("style");
	style.textContent = HudCss();
	document.head.appendChild(style);
	root = document.createElement("div");
	root.id = "ddd-hud";
	root.innerHTML = TEMPLATE;
	document.body.appendChild(root);
	for (const name of ["h-team", "h-level", "h-xpfill", "h-zone", "h-goal", "h-boss", "h-bossname", "h-bossfill", "h-coffee", "h-chug", "h-cross", "h-prompt", "h-toasts", "h-hurt", "h-keys", "h-cover", "h-covertitle", "h-covertip", "h-tickets", "h-turds", "h-buffs"]) {
		el[name] = root.querySelector(`.${name}`);
	}
	el.coins = root.querySelector(".h-coins span");
	root.querySelector(".h-coins img").src = Img("img.iconCoin");
	el.coverImg = root.querySelector(".h-cover img");
	for (const icon of root.querySelectorAll("[data-icon]")) icon.src = Img(icon.dataset.icon);
	el.slots = Object.fromEntries([...root.querySelectorAll(".h-ability")].map((node) => [node.dataset.slot, { node, cool: node.querySelector(".h-cool"), label: node.querySelector(".h-alabel") }]));
	el.dialogue = root.querySelector(".h-dialogue");
	el.members = Object.fromEntries(
		MEMBERS.map((id) => {
			const node = document.createElement("div");
			node.className = "h-member";
			node.innerHTML = `<img alt=""><div><div class="h-name"></div><div class="h-bar"><div class="h-fill"></div></div><div class="h-hpnum"></div></div>`;
			node.querySelector("img").src = Img(PORTRAITS[id]);
			node.querySelector(".h-name").textContent = T(`char.${id}`);
			el["h-team"].appendChild(node);
			return [id, { node, fill: node.querySelector(".h-fill"), num: node.querySelector(".h-hpnum") }];
		}),
	);
	RefreshKeys();
}

export function HudRoot() {
	return root;
}

export function DialogueNode() {
	return el.dialogue;
}

export function ShowHud(on) {
	root.classList.toggle("ddd-on", on);
}

// Rewrites every key hint after a rebinding.
export function RefreshKeys() {
	for (const node of root.querySelectorAll("[data-key]")) node.textContent = KeyLabel(node.dataset.key);
}

// view: { progress, zoneName, objective, cooldowns: {attack, special, dash, ultimate, tag} as 0..1 remaining,
// labels (same slots), meterFull, buffs: [text] }
export function UpdateHud(view) {
	const { progress } = view;
	const team = Team(progress);
	for (const id of MEMBERS) {
		const member = el.members[id];
		member.node.style.display = team.includes(id) ? "flex" : "none";
		if (!team.includes(id)) continue;
		const hp = Hp(progress, id);
		const max = MaxHp(progress, id);
		member.node.classList.toggle("h-active", id === progress.active);
		member.node.classList.toggle("h-ko", IsKo(progress, id));
		member.fill.style.width = `${(hp / max) * 100}%`;
		member.fill.classList.toggle("h-low", hp / max < 0.3);
		member.num.textContent = IsKo(progress, id) ? T("hud.dead") : `${hp} / ${max}`;
	}
	const ordered = [progress.active, ...team.filter((id) => id !== progress.active)];
	ordered.forEach((id, i) => (el.members[id].node.style.order = String(i)));
	el["h-level"].textContent = T("hud.level", { level: progress.level });
	el["h-xpfill"].style.width = `${(progress.xp / XpToNext(progress.level)) * 100}%`;
	el.coins.textContent = String(progress.coins);
	el["h-tickets"].textContent = String(progress.tickets);
	el["h-turds"].textContent = `${TurdCount(progress)}/${TURD_TOTAL}`;
	el.slots.dash.node.style.display = progress.active === "dahn" ? "flex" : "none";
	el.slots.ultimate.node.classList.toggle("h-full", view.meterFull);
	el["h-buffs"].textContent = view.buffs.join("  ·  ");
	el["h-buffs"].style.display = view.buffs.length ? "block" : "none";
	el["h-coffee"].textContent = `×${progress.coffee}`;
	el["h-chug"].textContent = `×${progress.chug}`;
	el["h-zone"].textContent = view.zoneName;
	el["h-goal"].textContent = view.objective;
	for (const [slot, parts] of Object.entries(el.slots)) {
		parts.cool.style.height = `${view.cooldowns[slot] * 100}%`;
		parts.label.textContent = view.labels[slot];
	}
	el["h-cross"].classList.toggle("h-show", progress.active === "dahn");
	const keys = [];
	const plungers = Object.values(progress.plungers).filter(Boolean).length;
	for (let i = 0; i < plungers; i++) keys.push("img.iconGoldenPlunger");
	if (progress.drainKey) keys.push("img.iconDrainKey");
	if (progress.waxSeal) keys.push("img.iconWaxSeal");
	const signature = keys.join();
	if (el["h-keys"].dataset.sig !== signature) {
		el["h-keys"].dataset.sig = signature;
		el["h-keys"].innerHTML = "";
		for (const id of keys) {
			const img = document.createElement("img");
			img.src = Img(id);
			el["h-keys"].appendChild(img);
		}
	}
}

export function BossBar(name, fraction) {
	el["h-boss"].classList.toggle("h-show", name !== null);
	if (name === null) return;
	el["h-bossname"].textContent = name;
	el["h-bossfill"].style.width = `${Math.max(0, fraction) * 100}%`;
}

export function Prompt(text) {
	el["h-prompt"].classList.toggle("h-show", text !== null);
	if (text !== null) el["h-prompt"].textContent = text;
}

export function Toast(text, big = false) {
	const node = document.createElement("div");
	node.className = big ? "h-toast h-big" : "h-toast";
	node.textContent = text;
	el["h-toasts"].appendChild(node);
	setTimeout(() => node.remove(), 2300);
}

export function Hurt() {
	el["h-hurt"].classList.add("h-show");
	requestAnimationFrame(() => requestAnimationFrame(() => el["h-hurt"].classList.remove("h-show")));
}

// Full-screen card for loading and tag swaps. kind: "load" | "tag" | null.
export function Cover(kind, title = "", tip = "", portrait = null) {
	el["h-cover"].classList.toggle("h-show", kind !== null);
	el["h-cover"].classList.toggle("h-tag", kind === "tag");
	el["h-covertitle"].textContent = title;
	el["h-covertip"].textContent = tip;
	el.coverImg.style.display = portrait ? "block" : "none";
	if (portrait) el.coverImg.src = Img(portrait);
}
