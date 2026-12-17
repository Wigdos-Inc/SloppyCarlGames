// Floating damage numbers and HP bars over hurt foes (E5): the game's own DOM, placed by projecting world
// points with the camera's public position and direction and the engine's field of view (Config.Camera.Fov).
import { settings } from "../settings.js";

const BAR_TIME = 3;
let root = null;
const numbers = [];
const bars = new Map();

export function CreateFloat() {
	const style = document.createElement("style");
	style.textContent = `
#ddd-float { position: fixed; inset: 0; z-index: 9; pointer-events: none; overflow: hidden; }
.f-num { position: absolute; transform: translate(-50%, -50%); font: 900 20px 'Arial Black', Impact, sans-serif; color: #fff3dc;
	text-shadow: 0 2px 0 #3a1f0a, 0 0 6px #000; white-space: nowrap; }
.f-num.f-big { font-size: 28px; color: #f2b33a; }
.f-bar { position: absolute; width: 54px; height: 7px; transform: translate(-50%, -50%); background: #2a0505; border: 1px solid #000; border-radius: 4px; overflow: hidden; }
.f-fill { height: 100%; background: linear-gradient(#ff8a5a, #c02a1a); }`;
	document.head.appendChild(style);
	root = document.createElement("div");
	root.id = "ddd-float";
	document.body.appendChild(root);
}

export function FloatReset() {
	for (const entry of numbers) entry.el.remove();
	numbers.length = 0;
	for (const bar of bars.values()) bar.el.remove();
	bars.clear();
}

// World point to page pixels, or null when it is behind the camera. Up is world up (the orbit camera
// doesn't roll outside loops).
function Project(p, frame) {
	const d = { x: p.x - frame.cam.x, y: p.y - frame.cam.y, z: p.z - frame.cam.z };
	const depth = d.x * frame.f.x + d.y * frame.f.y + d.z * frame.f.z;
	if (depth < 0.2) return null;
	const sx = d.x * frame.right.x + d.z * frame.right.z;
	const sy = d.x * frame.up.x + d.y * frame.up.y + d.z * frame.up.z;
	return { x: frame.left + (sx / (depth * frame.tan * frame.aspect) * 0.5 + 0.5) * frame.width, y: frame.top + (0.5 - (sy / (depth * frame.tan)) * 0.5) * frame.height };
}

function Frame() {
	const canvas = document.querySelector("#engine-level-root canvas");
	const rect = canvas.getBoundingClientRect();
	const f = ENGINE.Level.Camera.GetDirection();
	// Camera axes: back = -forward, right = up × back, up = back × right.
	const back = { x: -f.x, y: -f.y, z: -f.z };
	const length = Math.hypot(back.z, back.x) || 1;
	const right = { x: back.z / length, y: 0, z: -back.x / length };
	const up = { x: back.y * right.z - back.z * right.y, y: back.z * right.x - back.x * right.z, z: back.x * right.y - back.y * right.x };
	return { cam: ENGINE.Level.Camera.GetPosition(), f, right, up, tan: Math.tan((ENGINE.Config.Camera.Fov * Math.PI) / 360), aspect: rect.width / rect.height, width: rect.width, height: rect.height, left: rect.left, top: rect.top };
}

export function FloatNumber(position, amount, big = false) {
	if (!settings.numbers) return;
	const el = document.createElement("div");
	el.className = big ? "f-num f-big" : "f-num";
	el.textContent = String(Math.round(amount));
	root.appendChild(el);
	numbers.push({ el, pos: { ...position }, age: 0, drift: (Math.random() - 0.5) * 0.6 });
}

// Shows (or refreshes) a foe's HP bar for a few seconds after a hit.
export function FloatBar(id) {
	if (!settings.numbers) return;
	const bar = bars.get(id) ?? { el: Object.assign(document.createElement("div"), { className: "f-bar", innerHTML: `<div class="f-fill"></div>` }) };
	if (!bars.has(id)) root.appendChild(bar.el);
	bar.left = BAR_TIME;
	bars.set(id, bar);
}

// foes(id) gives { pos (top of the foe), fraction } or null once it's gone.
export function FloatUpdate(dt, foes) {
	const frame = Frame();
	for (const entry of [...numbers]) {
		entry.age += dt;
		if (entry.age > 0.9) {
			entry.el.remove();
			numbers.splice(numbers.indexOf(entry), 1);
			continue;
		}
		const screen = Project({ x: entry.pos.x + entry.drift * entry.age, y: entry.pos.y + 0.6 + entry.age * 1.6, z: entry.pos.z }, frame);
		entry.el.style.display = screen ? "block" : "none";
		if (!screen) continue;
		entry.el.style.left = `${screen.x}px`;
		entry.el.style.top = `${screen.y}px`;
		entry.el.style.opacity = String(Math.min(1, (0.9 - entry.age) * 3));
	}
	for (const [id, bar] of bars) {
		bar.left -= dt;
		const foe = foes(id);
		if (bar.left <= 0 || !foe) {
			bar.el.remove();
			bars.delete(id);
			continue;
		}
		const screen = Project(foe.pos, frame);
		bar.el.style.display = screen ? "block" : "none";
		if (!screen) continue;
		bar.el.style.left = `${screen.x}px`;
		bar.el.style.top = `${screen.y}px`;
		bar.el.firstChild.style.width = `${Math.max(0, foe.fraction) * 100}%`;
	}
}
