// Lifetime stats and achievements (E4). Stats live in the save (progress.stats); each achievement unlocks once.
// Names and descriptions are in data/text.json as `ach.<id>` and `ach.<id>.desc`.
import { PlungerCount, TurdCount, GhostCount, TURD_TOTAL, GHOST_TOTAL } from "./rules.js";

export const ACHIEVEMENTS = [
	{ id: "firstFlush", test: (p) => p.stats.goons >= 1 },
	{ id: "goons100", test: (p) => p.stats.goons >= 100 },
	{ id: "goons300", test: (p) => p.stats.goons >= 300 },
	{ id: "plungers", test: (p) => PlungerCount(p) === 3 },
	{ id: "bossPlunger", test: (p) => p.bosses.plunger },
	{ id: "bossEarwax", test: (p) => p.bosses.earwax },
	{ id: "bossShitty", test: (p) => p.bosses.shitty },
	{ id: "shittyMode", test: (p) => p.bosses.shitty && p.difficulty === "shitty" },
	{ id: "turds10", test: (p) => TurdCount(p) >= 10 },
	{ id: "turdsAll", test: (p) => TurdCount(p) >= TURD_TOTAL },
	{ id: "ghosts", test: (p) => GhostCount(p) >= GHOST_TOTAL },
	{ id: "burt", test: (p) => p.burtUnlocked },
	{ id: "carnival", test: (p) => p.stats.carnivalWins >= 3 },
	{ id: "fashion", test: (p) => p.cosmetics.owned.length >= 5 },
	{ id: "ultimate", test: (p) => p.stats.ultimates >= 1 },
	{ id: "ultimates25", test: (p) => p.stats.ultimates >= 25 },
	{ id: "crates50", test: (p) => p.stats.crates >= 50 },
	{ id: "tags100", test: (p) => p.stats.tags >= 100 },
	{ id: "rich", test: (p) => p.stats.coins >= 1000 },
	{ id: "pads", test: (p) => p.stats.pads >= 25 },
	{ id: "ngPlus", test: (p) => p.ngPlus >= 1 },
];

export function Count(progress, stat, amount = 1) {
	progress.stats[stat] += amount;
}

// Marks and returns every achievement that just became true.
export function NewAchievements(progress) {
	const fresh = ACHIEVEMENTS.filter((entry) => !progress.achievements.includes(entry.id) && entry.test(progress));
	for (const entry of fresh) progress.achievements.push(entry.id);
	return fresh;
}
