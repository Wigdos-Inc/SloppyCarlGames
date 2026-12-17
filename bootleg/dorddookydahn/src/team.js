// The playable team: movement tuning, health, levels and damage scaling. Burt joins after the ending
// or at 20 Golden Turds.

export const TRIO = ["dord", "dooky", "dahn"];
export const MEMBERS = [...TRIO, "burt"];

export const PORTRAITS = { dord: "img.portraitDord", dooky: "img.portraitDooky", dahn: "img.portraitDahn", burt: "img.portraitBurt" };

// Who can be played right now, in tag order.
export function Team(progress) {
	return progress.burtUnlocked ? MEMBERS : TRIO;
}

// Movement stats handed to the engine's player template. Dooky's jump is the only one that clears tall
// ledges (3.0); Dahn's double jump tops out just under that.
export const MOVEMENT = {
	dord: { maxSpeed: 6.5, acceleration: 16, deceleration: 14, airControl: 0.35, jumpHeight: 1.7, momentumTurnRate: 540 },
	dooky: { maxSpeed: 7.5, acceleration: 18, deceleration: 12, airControl: 0.45, jumpHeight: 3.4, momentumTurnRate: 480 },
	dahn: { maxSpeed: 10, acceleration: 26, deceleration: 16, airControl: 0.6, jumpHeight: 2.0, momentumTurnRate: 720 },
	burt: { maxSpeed: 7, acceleration: 16, deceleration: 14, airControl: 0.4, jumpHeight: 2.2, momentumTurnRate: 540 },
};

const BASE_HP = { dord: 140, dooky: 95, dahn: 75, burt: 110 };
const PIZZA_HP = 15;

export function MaxHp(progress, id) {
	return Math.round(BASE_HP[id] * (1 + 0.1 * (progress.level - 1))) + PIZZA_HP * progress.upgrades.pizza;
}

export function Hp(progress, id) {
	return progress.hp[id] ?? MaxHp(progress, id);
}

export function SetHp(progress, id, value) {
	progress.hp[id] = Math.max(0, Math.min(MaxHp(progress, id), Math.round(value)));
}

export function IsKo(progress, id) {
	return Hp(progress, id) <= 0;
}

export function Alive(progress) {
	return Team(progress).filter((id) => !IsKo(progress, id));
}

// Level scaling plus each character's weapon upgrade tier.
export function DamageMult(progress, id) {
	const upgrade = id === "dooky" ? 0.12 : 0.2;
	return (1 + 0.08 * (progress.level - 1)) * (1 + upgrade * progress.upgrades[id]);
}

export function XpToNext(level) {
	return Math.round(50 * level ** 1.5);
}

// Adds XP and returns how many levels were gained. Levelling heals everyone by a third.
export function GrantXp(progress, amount) {
	let gained = 0;
	progress.xp += amount;
	while (progress.xp >= XpToNext(progress.level)) {
		progress.xp -= XpToNext(progress.level);
		progress.level += 1;
		gained += 1;
	}
	if (gained > 0) {
		for (const id of Team(progress)) {
			if (!IsKo(progress, id)) SetHp(progress, id, Hp(progress, id) + MaxHp(progress, id) / 3);
		}
	}
	return gained;
}

export function HealAll(progress, amount, revive) {
	for (const id of Team(progress)) {
		if (IsKo(progress, id) && !revive) continue;
		SetHp(progress, id, Hp(progress, id) + amount);
	}
}
