// Dialogue box and choice lists on the game's own DOM. Driven by keys forwarded from game.js.
import { DialogueNode } from "./hud.js";
import { Img } from "../manifest.js";
import { Lines, Speaker, T } from "../text.js";
import { Voice, MenuSfx } from "../sound.js";
import { KeyLabel } from "../input.js";

const CHARS_PER_SECOND = 55;
const BLIP_EVERY = 4;

let session = null;

function Parts() {
	const node = DialogueNode();
	return {
		node,
		img: node.querySelector("img"),
		speaker: node.querySelector(".h-speaker"),
		text: node.querySelector(".h-text"),
		choices: node.querySelector(".h-choices"),
		desc: node.querySelector(".h-desc"),
		next: node.querySelector(".h-next"),
	};
}

function ShowLine(line) {
	const parts = Parts();
	const speaker = Speaker(line.s);
	parts.node.classList.add("h-show");
	parts.img.src = Img(speaker.portrait);
	parts.speaker.textContent = speaker.name;
	parts.text.textContent = "";
	parts.choices.innerHTML = "";
	parts.desc.textContent = "";
	parts.next.textContent = "";
	session.full = line.t;
	session.shown = 0;
	// A line with a recorded voice clip ("v": manifest id) plays it instead of the typing blips.
	session.blip = line.v ? null : speaker.blip;
	if (line.v) Voice(line.v);
	session.started = performance.now();
	session.typing = true;
}

function Type() {
	if (!session || !session.typing) return;
	const parts = Parts();
	const count = Math.min(session.full.length, Math.floor(((performance.now() - session.started) / 1000) * CHARS_PER_SECOND));
	if (session.blip && Math.floor(count / BLIP_EVERY) > Math.floor(session.shown / BLIP_EVERY)) Voice(session.blip);
	session.shown = count;
	parts.text.textContent = session.full.slice(0, count);
	if (count >= session.full.length) Finish();
	else requestAnimationFrame(Type);
}

function Finish() {
	const parts = Parts();
	session.typing = false;
	parts.text.textContent = session.full;
	if (session.options) RenderChoices();
	else parts.next.textContent = T("dialogue.next", { key: KeyLabel("interact") });
}

function RenderChoices() {
	const parts = Parts();
	parts.choices.innerHTML = "";
	session.options.forEach((option, i) => {
		const node = document.createElement("div");
		node.className = `h-choice${i === session.pick ? " h-sel" : ""}${option.disabled ? " h-off" : ""}`;
		node.textContent = option.label;
		parts.choices.appendChild(node);
	});
	parts.desc.textContent = session.options[session.pick].desc ?? "";
	parts.next.textContent = T("dialogue.choose", { key: KeyLabel("interact") });
}

function Close(result) {
	Parts().node.classList.remove("h-show");
	const resolve = session.resolve;
	session = null;
	resolve(result);
}

export function IsTalking() {
	return session !== null;
}

// Plays a conversation from data/dialogue.json. Resolves when the last line is dismissed.
export function Talk(key) {
	return new Promise((resolve) => {
		session = { lines: Lines(key), index: 0, resolve, options: null };
		ShowLine(session.lines[0]);
		requestAnimationFrame(Type);
	});
}

// Shows one line with a pick list. Resolves with the chosen index, or -1 if the player backs out.
export function Choose(speaker, text, options, pick = 0) {
	return new Promise((resolve) => {
		session = { lines: [{ s: speaker, t: text }], index: 0, resolve, options, pick };
		ShowLine(session.lines[0]);
		requestAnimationFrame(Type);
	});
}

// Swaps the option list in place (shop stock changed) without retyping the line.
export function UpdateChoices(options) {
	session.options = options;
	if (!session.typing) RenderChoices();
}

// kind: "confirm" | "up" | "down" | "back". Returns nothing; dialogue owns input while open.
export function DialogueInput(kind) {
	if (!session) return;
	if (session.typing) {
		if (kind === "confirm") Finish();
		return;
	}
	if (session.options) {
		if (kind === "up" || kind === "down") {
			session.pick = (session.pick + (kind === "up" ? -1 : 1) + session.options.length) % session.options.length;
			MenuSfx("sfx.uiMove");
			RenderChoices();
		} else if (kind === "confirm") Close(session.pick);
		else if (kind === "back") Close(-1);
		return;
	}
	if (kind !== "confirm") return;
	session.index += 1;
	if (session.index >= session.lines.length) Close(null);
	else {
		ShowLine(session.lines[session.index]);
		requestAnimationFrame(Type);
	}
}
