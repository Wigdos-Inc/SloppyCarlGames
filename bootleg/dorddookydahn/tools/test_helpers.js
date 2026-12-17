window.__tap = async (code, hold = 60) => {
	const key = code.startsWith("Key") ? code.slice(3).toLowerCase() : code === "Space" ? " " : code;
	document.dispatchEvent(new KeyboardEvent("keydown", { code, key, bubbles: true }));
	await new Promise((r) => setTimeout(r, hold));
	document.dispatchEvent(new KeyboardEvent("keyup", { code, key, bubbles: true }));
	await new Promise((r) => setTimeout(r, 40));
};
window.__wait = (ms) => new Promise((r) => setTimeout(r, ms));
window.__drain = async () => {
	for (let i = 0; i < 40; i++) {
		if (!document.querySelector(".h-dialogue.h-show")) break;
		await window.__tap("KeyE");
		await window.__wait(90);
	}
};
window.__ready = async () => {
	for (let i = 0; i < 100; i++) {
		await window.__wait(60);
		if (!document.querySelector(".h-cover").classList.contains("h-show")) break;
	}
};
window.__go = async () => {
	for (let i = 0; i < 40; i++) {
		if (document.getElementById("t-continue")) break;
		await window.__wait(250);
	}
	ENGINE.Config.Debug.All = false;
	document.getElementById("t-continue").click();
	await window.__wait(500);
	await window.__ready();
	await window.__wait(300);
	await window.__drain();
	window.__enter = (await import("/bootleg/dorddookydahn/src/game.js")).EnterZone;
	setInterval(() => {
		if (window.__god) __ddd.invuln = 5;
	}, 100);
};
window.__aim = async (t) => {
	const p = ENGINE.Level.Player.GetState().transform.position;
	const dx = t.x - p.x, dy = t.y - (p.y + 0.9), dz = t.z - p.z, l = Math.hypot(dx, dy, dz);
	ENGINE.Level.Camera.Switch("manual", {});
	ENGINE.Level.Camera.SetPosition({ x: p.x - (dx / l) * 4, y: p.y + 0.9 - (dy / l) * 4, z: p.z - (dz / l) * 4 });
	ENGINE.Level.Camera.SetTarget(t);
	await window.__wait(150);
};
window.__tag = async (n) => {
	await window.__tap("Digit" + n);
	await window.__wait(150);
	await window.__ready();
	await window.__wait(250);
};
window.__talkAt = async (x, y, z) => {
	ENGINE.Level.Player.SetPosition({ x, y, z });
	await window.__wait(450);
	await window.__tap("KeyE");
	await window.__wait(250);
	const lines = [];
	for (let i = 0; i < 30; i++) {
		if (!document.querySelector(".h-dialogue.h-show")) break;
		if (document.querySelector(".h-choices").children.length) break;
		lines.push(document.querySelector(".h-text").textContent.slice(0, 40));
		await window.__tap("KeyE");
		await window.__wait(110);
	}
	return lines;
};
// Kills every live entity whose id starts with prefix, using Dord's slam at boosted level.
window.__clear = async (prefix, yOffset = 0.5) => {
	const realLevel = __ddd.progress.level;
	__ddd.progress.level = 20;
	for (let round = 0; round < 10; round++) {
		const list = ENGINE.Level.GetScene().entities.filter((e) => e.id.startsWith(prefix) && e.type === "enemy");
		if (!list.length) break;
		const f = list[0].transform.position;
		ENGINE.Level.Player.SetPosition({ x: f.x + 1, y: f.y + yOffset, z: f.z });
		await window.__wait(200);
		await window.__tap("KeyK");
		await window.__wait(3600);
	}
	__ddd.progress.level = realLevel;
	return ENGINE.Level.GetScene().entities.filter((e) => e.id.startsWith(prefix) && e.type === "enemy").length;
};
window.__god = true;
"helpers ready";
