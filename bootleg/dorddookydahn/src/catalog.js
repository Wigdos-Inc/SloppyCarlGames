// Game data tables: shops, items, quests and enemy stats. Display text lives in data/text.json.

export const ITEMS = {
	coffee: { kind: "consumable", stock: "coffee", price: 15, max: 9, name: "item.coffee", desc: "item.coffee.desc", icon: "img.iconCoffee" },
	chug: { kind: "consumable", stock: "chug", price: 30, max: 5, name: "item.chug", desc: "item.chug.desc", icon: "img.iconChug" },
	pizza: { kind: "upgrade", stock: "pizza", prices: [60, 120, 200], name: "item.pizza", desc: "item.pizza.desc" },
	dordUp: { kind: "upgrade", stock: "dord", prices: [50, 110, 190], name: "item.dordUp", desc: "item.dordUp.desc" },
	dookyUp: { kind: "upgrade", stock: "dooky", prices: [50, 110, 190], name: "item.dookyUp", desc: "item.dookyUp.desc" },
	dahnUp: { kind: "upgrade", stock: "dahn", prices: [50, 110, 190], name: "item.dahnUp", desc: "item.dahnUp.desc" },
	hint: { kind: "hint", name: "item.hint" },
};

export const SHOPS = {
	chug: { greet: "chug.hello", bye: "chug.bye", jingle: "jgl.chug", items: ["chug", "coffee"] },
	capochina: { greet: "capochina.shop", bye: "capochina.bye", jingle: "jgl.cafe", items: ["coffee"] },
	pizza: { greet: "pizza.hello", bye: "pizza.bye", jingle: "jgl.pizza", items: ["pizza"] },
	scoozy: { greet: "scoozy.hello", bye: "scoozy.bye", jingle: "jgl.scoozy", items: ["dordUp", "dookyUp", "dahnUp", "hint"] },
};

// Quest state per id in progress.quests: 0 not offered, 1 active, 2 rewarded.
export const QUESTS = {
	beans: { giver: "capochina", item: "bean", total: 3, name: "quest.beans", itemName: "questItem.beans", lines: "capochina", reward: { coins: 40, xp: 30, coffee: 2 } },
	laces: { giver: "poisson", item: "lace", total: 3, name: "quest.laces", itemName: "questItem.laces", lines: "poisson", reward: { coins: 60, xp: 40 } },
	shells: { giver: "shnee", item: "shell", total: 5, name: "quest.shells", itemName: "questItem.shells", lines: "shnee", reward: { coins: 50, xp: 50, chug: 2 } },
};

// Enemy stats before the zone's difficulty multiplier. `radius` is the body size used for hits and contact;
// `height` is how far above its feet a foe is hit (default 0.6). Damage is 10% under the original tuning
// because hits now knock the player back.
export const ENEMIES = {
	dummy: { hp: 1, speed: 0, damage: 0, xp: 2, coins: 0, ai: "none", radius: 0.5, aggro: 0 },
	turdling: { hp: 20, speed: 3.2, damage: 5, xp: 6, coins: 2, ai: "chase", radius: 0.5, aggro: 12 },
	grunt: { hp: 32, speed: 4.6, damage: 9, xp: 9, coins: 3, ai: "chase", radius: 0.55, aggro: 14 },
	cannon: { hp: 36, speed: 0, damage: 9, xp: 10, coins: 4, ai: "lob", radius: 0.7, aggro: 22, rate: 2.6 },
	wraith: { hp: 20, speed: 4.2, damage: 7, xp: 8, coins: 3, ai: "fly", radius: 0.5, aggro: 16 },
	waxblob: { hp: 58, speed: 2.1, damage: 11, xp: 13, coins: 5, ai: "chase", radius: 0.8, aggro: 12 },
	bomber: { hp: 24, speed: 5, damage: 12, xp: 10, coins: 4, ai: "bomber", radius: 0.6, aggro: 18, rate: 2.2, height: 0.3 },
	knight: { hp: 48, speed: 3.4, damage: 12, xp: 14, coins: 5, ai: "knight", radius: 0.6, aggro: 14 },
	cloud: { hp: 16, speed: 1.3, damage: 4, xp: 7, coins: 2, ai: "cloud", radius: 1, aggro: 14, height: 0.9 },
	mimic: { hp: 40, speed: 5.2, damage: 13, xp: 14, coins: 6, ai: "mimic", radius: 0.7, aggro: 16, height: 1 },
	whackTurd: { hp: 1, speed: 0, damage: 0, xp: 0, coins: 0, ai: "none", radius: 0.6, aggro: 0 },
};

// Gift shop cosmetics. `who` wears it; `hat` replaces their cap, `color` is a recolour (models.js).
// Prices are in carnival tickets, or Plop Coins at 30 per ticket.
export const COSMETICS = {
	partyHat: { who: "dord", hat: "hatParty", tickets: 3, name: "cosmetic.partyHat" },
	plungerCrown: { who: "dord", hat: "hatCrown", tickets: 8, name: "cosmetic.plungerCrown" },
	dordGold: { who: "dord", color: "dordGold", tickets: 6, name: "cosmetic.dordGold" },
	topHat: { who: "dooky", hat: "hatTop", tickets: 4, name: "cosmetic.topHat" },
	propellerCap: { who: "dooky", hat: "hatPropeller", tickets: 6, name: "cosmetic.propellerCap" },
	dookyNight: { who: "dooky", color: "dookyNight", tickets: 5, name: "cosmetic.dookyNight" },
	fishbowl: { who: "dahn", hat: "hatFishbowl", tickets: 6, name: "cosmetic.fishbowl" },
	antennae: { who: "dahn", hat: "hatAntenna", tickets: 3, name: "cosmetic.antennae" },
	dahnPink: { who: "dahn", color: "dahnPink", tickets: 5, name: "cosmetic.dahnPink" },
	hardHat: { who: "burt", hat: "hatHard", tickets: 4, name: "cosmetic.hardHat" },
	burtHiVis: { who: "burt", color: "burtHiVis", tickets: 4, name: "cosmetic.burtHiVis" },
};

export const COINS_PER_TICKET = 30;

// Coin pickups are worth more than one so placement stays sparse.
export const COIN_VALUE = 3;
