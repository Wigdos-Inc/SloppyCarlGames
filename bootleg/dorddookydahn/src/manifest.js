// Every asset the game uses, by stable ID. Swapping a placeholder for a real asset is an edit here only.
// IDs: img.* images, mus.* music loops, jgl.* jingles, sfx.* sound effects, vox.* voice, font.* fonts.
// `world` marks images the engine draws in-world (sign decals). They are loaded at boot to read their
// aspect ratio, so any size fits its board. SVGs among them are converted to PNG, because the engine
// can't decode SVG in-world. A real PNG/JPG just replaces the file path.

const IMAGES = {
	"img.studioSplash": { file: "img/screen/studioSplash.png" },
	"img.titleLogo": { file: "img/screen/titleLogo.png" },
	"img.titleBg": { file: "img/screen/titleBg.jpeg" },
	"img.parkMap": { file: "img/screen/parkMap.png" },
	"img.endingCard": { file: "img/screen/endingCard.jpeg" },

	"img.portraitDord": { file: "img/portrait/portraitDord.jpeg" },
	"img.portraitDooky": { file: "img/portrait/portraitDooky.jpeg" },
	"img.portraitDahn": { file: "img/portrait/portraitDahn.jpeg" },
	"img.portraitBurt": { file: "img/portrait/portraitBurt.jpeg" },
	"img.portraitCapochina": { file: "img/portrait/portraitCapochina.jpeg" },
	"img.portraitPizza": { file: "img/portrait/portraitPizza.jpeg" },
	"img.portraitPoisson": { file: "img/portrait/portraitPoisson.jpeg" },
	"img.portraitShneesshnoar": { file: "img/portrait/portraitShneesshnoar.jpeg" },
	"img.portraitScoozy": { file: "img/portrait/portraitScoozy.jpeg" },
	"img.portraitChug": { file: "img/portrait/portraitChug.jpeg" },
	"img.portraitEarwax": { file: "img/portrait/portraitEarwax.jpeg" },
	"img.portraitMrShitty": { file: "img/portrait/portraitMrShitty.jpeg" },
	"img.portraitPlunger": { file: "img/portrait/portraitPlunger.jpeg" },
	"img.portraitTilly": { file: "img/portrait/portraitTilly.jpeg" },
	"img.portraitBarker": { file: "img/portrait/portraitBarker.png" },
	"img.portraitTube": { file: "img/portrait/portraitTube.jpeg" },

	"img.iconCoin": { file: "img/icon/iconCoin.png" },
	"img.iconCoffee": { file: "img/icon/iconCoffee.svg" },
	"img.iconChug": { file: "img/icon/iconChug.png" },
	"img.iconGoldenPlunger": { file: "img/icon/iconGoldenPlunger.png" },
	"img.iconDrainKey": { file: "img/icon/iconDrainKey.png" },
	"img.iconWaxSeal": { file: "img/icon/iconWaxSeal.png" },
	"img.iconBean": { file: "img/icon/iconBean.png" },
	"img.iconLace": { file: "img/icon/iconLace.png" },
	"img.iconShell": { file: "img/icon/iconShell.png" },
	"img.iconTicket": { file: "img/icon/iconTicket.png" },
	"img.iconGoldenTurd": { file: "img/icon/iconGoldenTurd.png" },

	"img.signPooplandFront": { file: "img/sign/signPooplandFront.png", world: true },
	"img.signPooplandBack": { file: "img/sign/signPooplandBack.png", world: true },
	"img.signPiazzaFront": { file: "img/sign/signPiazzaFront.png", world: true },
	"img.signPiazzaBack": { file: "img/sign/signPiazzaBack.png", world: true },
	"img.signQuaiFront": { file: "img/sign/signQuaiFront.png", world: true },
	"img.signQuaiBack": { file: "img/sign/signQuaiBack.png", world: true },
	"img.signBeachFront": { file: "img/sign/signBeachFront.png", world: true },
	"img.signBeachBack": { file: "img/sign/signBeachBack.png", world: true },
	"img.signDomeFront": { file: "img/sign/signDomeFront.png", world: true },
	"img.signDomeBack": { file: "img/sign/signDomeBack.png", world: true },
	"img.signCaveFront": { file: "img/sign/signCaveFront.png", world: true },
	"img.signCaveBack": { file: "img/sign/signCaveBack.png", world: true },
	"img.signCastle": { file: "img/sign/signCastle.png", world: true },
	"img.signBurt": { file: "img/sign/signBurt.png", world: true },
	"img.signCafe": { file: "img/sign/signCafe.png", world: true },
	"img.signPizzeria": { file: "img/sign/signPizzeria.svg", world: true },
	"img.signChug": { file: "img/sign/signChug.svg", world: true },
	"img.signPopATurd": { file: "img/sign/signPopATurd.svg", world: true },
	"img.signWhackATurd": { file: "img/sign/signWhackATurd.svg", world: true },
	"img.signDemolition": { file: "img/sign/signDemolition.svg", world: true },
	"img.signGiftShop": { file: "img/sign/signGiftShop.svg", world: true },
};

const AUDIO = {
	"jgl.studioSplash": { file: "audio/jingle/studioSplash.mp3" },

	"mus.title": { file: "audio/music/title.wav" },
	"mus.hub": { file: "audio/music/hub.wav" },
	"mus.piazza": { file: "audio/music/piazza.wav" },
	"mus.quai": { file: "audio/music/quai.wav" },
	"mus.beach": { file: "audio/music/beach.wav" },
	"mus.cave": { file: "audio/music/cave.wav" },
	"mus.castle": { file: "audio/music/castle.wav" },
	"mus.bossPlunger": { file: "audio/music/bossPlunger.wav" },
	"mus.bossEarwax": { file: "audio/music/bossEarwax.wav" },
	"mus.bossShitty": { file: "audio/music/bossShitty.wav" },
	"mus.credits": { file: "audio/music/credits.wav" },
	"mus.minigame": { file: "audio/music/minigame.wav" },
	"mus.rideWheel": { file: "audio/music/rideWheel.wav" },
	"mus.giftShop": { file: "audio/music/giftShop.wav" },
	// After Dark night loops: each plays its day loop until a night remix arrives.
	"mus.hubNight": { file: "audio/music/hub.wav" },
	"mus.piazzaNight": { file: "audio/music/piazza.wav" },
	"mus.quaiNight": { file: "audio/music/quai.wav" },
	"mus.beachNight": { file: "audio/music/beach.wav" },
	"mus.caveNight": { file: "audio/music/cave.wav" },
	"mus.castleNight": { file: "audio/music/castle.wav" },

	"jgl.victory": { file: "audio/jingle/victory.wav" },
	"jgl.gameOver": { file: "audio/jingle/gameOver.wav" },
	"jgl.levelUp": { file: "audio/jingle/levelUp.wav" },
	"jgl.goldenPlunger": { file: "audio/jingle/goldenPlunger.wav" },
	"jgl.cafe": { file: "audio/jingle/cafe.wav" },
	"jgl.pizza": { file: "audio/jingle/pizza.wav" },
	"jgl.chug": { file: "audio/jingle/chug.wav" },
	"jgl.burt": { file: "audio/jingle/burt.wav" },
	"jgl.scoozy": { file: "audio/jingle/scoozy.wav" },
	"jgl.goldenTurd": { file: "audio/jingle/goldenTurd.wav" },
	"jgl.gameWin": { file: "audio/jingle/gameWin.wav" },
	"jgl.gameLose": { file: "audio/jingle/gameLose.wav" },
	"jgl.ticket": { file: "audio/jingle/ticket.wav" },
	"jgl.giftShop": { file: "audio/jingle/giftShop.wav" },
	"jgl.achievement": { file: "audio/jingle/achievement.wav" },
	"jgl.sugarRush": { file: "audio/jingle/sugarRush.wav" },
	"jgl.ultimateReady": { file: "audio/jingle/ultimateReady.wav" },
	"jgl.burtUnlock": { file: "audio/jingle/burtUnlock.wav" },
	"jgl.afterDark": { file: "audio/jingle/afterDark.wav" },

	"sfx.uiMove": { file: "audio/sfx/uiMove.wav" },
	"sfx.uiSelect": { file: "audio/sfx/uiSelect.wav" },
	"sfx.uiBack": { file: "audio/sfx/uiBack.wav" },
	"sfx.jump": { file: "audio/sfx/jump.wav" },
	"sfx.land": { file: "audio/sfx/land.wav" },
	"sfx.dordSwing": { file: "audio/sfx/dordSwing.wav" },
	"sfx.dordHit": { file: "audio/sfx/dordHit.wav" },
	"sfx.dordPound": { file: "audio/sfx/dordPound.wav" },
	"sfx.dookyPlace": { file: "audio/sfx/dookyPlace.wav" },
	"sfx.dookyBeep": { file: "audio/sfx/dookyBeep.wav" },
	"sfx.explosion": { file: "audio/sfx/explosion.wav" },
	"sfx.dahnShot": { file: "audio/sfx/dahnShot.wav" },
	"sfx.dahnCharge": { file: "audio/sfx/dahnCharge.wav" },
	"sfx.dahnBigShot": { file: "audio/sfx/dahnBigShot.wav" },
	"sfx.enemyHit": { file: "audio/sfx/enemyHit.wav" },
	"sfx.enemyDefeat": { file: "audio/sfx/enemyDefeat.wav" },
	"sfx.playerHurt": { file: "audio/sfx/playerHurt.wav" },
	"sfx.playerKo": { file: "audio/sfx/playerKo.wav" },
	"sfx.coin": { file: "audio/sfx/coin.wav" },
	"sfx.heal": { file: "audio/sfx/heal.wav" },
	"sfx.tagSwap": { file: "audio/sfx/tagSwap.wav" },
	"sfx.doorOpen": { file: "audio/sfx/doorOpen.wav" },
	"sfx.splat": { file: "audio/sfx/splat.wav" },
	"sfx.bossLaugh": { file: "audio/sfx/bossLaugh.wav" },
	"sfx.plungerSlam": { file: "audio/sfx/plungerSlam.wav" },
	"sfx.buy": { file: "audio/sfx/buy.wav" },
	"sfx.denied": { file: "audio/sfx/denied.wav" },
	"sfx.checkpoint": { file: "audio/sfx/checkpoint.wav" },
	"sfx.dahnHop": { file: "audio/sfx/dahnHop.wav" },
	"sfx.knockback": { file: "audio/sfx/knockback.wav" },
	"sfx.dordDive": { file: "audio/sfx/dordDive.wav" },
	"sfx.bombJump": { file: "audio/sfx/bombJump.wav" },
	"sfx.dahnDash": { file: "audio/sfx/dahnDash.wav" },
	"sfx.squelch": { file: "audio/sfx/squelch.wav" },
	"sfx.sand": { file: "audio/sfx/sand.wav" },
	"sfx.slip": { file: "audio/sfx/slip.wav" },
	"sfx.whoopee": { file: "audio/sfx/whoopee.wav" },
	"sfx.tagIn": { file: "audio/sfx/tagIn.wav" },
	"sfx.ultDord": { file: "audio/sfx/ultDord.wav" },
	"sfx.ultDooky": { file: "audio/sfx/ultDooky.wav" },
	"sfx.ultDahn": { file: "audio/sfx/ultDahn.wav" },
	"sfx.diaperBomber": { file: "audio/sfx/diaperBomber.wav" },
	"sfx.knightBlock": { file: "audio/sfx/knightBlock.wav" },
	"sfx.stinkCloud": { file: "audio/sfx/stinkCloud.wav" },
	"sfx.mimicDoor": { file: "audio/sfx/mimicDoor.wav" },
	"sfx.poopTube": { file: "audio/sfx/poopTube.wav" },
	"sfx.whack": { file: "audio/sfx/whack.wav" },
	"sfx.popTarget": { file: "audio/sfx/popTarget.wav" },
	"sfx.burtLash": { file: "audio/sfx/burtLash.wav" },
	"sfx.burtShield": { file: "audio/sfx/burtShield.wav" },

	"vox.blipDord": { file: "audio/sfx/blipDord.wav" },
	"vox.blipDooky": { file: "audio/sfx/blipDooky.wav" },
	"vox.blipDahn": { file: "audio/sfx/blipDahn.wav" },
	"vox.blipBurt": { file: "audio/sfx/blipBurt.wav" },
	"vox.blipNpc": { file: "audio/sfx/blipNpc.wav" },
	"vox.blipVillain": { file: "audio/sfx/blipVillain.wav" },
	"vox.tagInDord": { file: "audio/voice/tagInDord.wav" },
	"vox.tagInDooky": { file: "audio/voice/tagInDooky.wav" },
	"vox.tagInDahn": { file: "audio/voice/tagInDahn.wav" },
	"vox.ultDord": { file: "audio/voice/ultDord.wav" },
	"vox.ultDooky": { file: "audio/voice/ultDooky.wav" },
	"vox.ultDahn": { file: "audio/voice/ultDahn.wav" },
	"vox.burtLash": { file: "audio/voice/burtLash.wav" },
	"vox.burtShield": { file: "audio/voice/burtShield.wav" },
	"vox.announcer": { file: "audio/voice/announcer.wav" },
};

// Fonts: `family` is the CSS stack; `file` (when a real font arrives) is loaded with @font-face under `name`.
const FONTS = {
	"font.display": { name: "DddDisplay", file: null, family: "'Arial Black', Impact, 'Trebuchet MS', sans-serif" },
	"font.body": { name: "DddBody", file: null, family: "'Trebuchet MS', Verdana, sans-serif" },
};

const BASE = new URL("../assets/", import.meta.url);
const rasters = new Map();
const aspects = new Map();

// Width over height of an in-world image, measured at boot.
export function Aspect(id) {
	return aspects.get(id);
}

export function Img(id) {
	return rasters.get(id) ?? new URL(IMAGES[id].file, BASE).href;
}

export function Snd(id) {
	return new URL(AUDIO[id].file, BASE).href;
}

export function Font(id) {
	const font = FONTS[id];
	return font.file ? `'${font.name}', ${font.family}` : font.family;
}

// CSS @font-face rules for any font that has a real file.
export function FontFaces() {
	return Object.values(FONTS)
		.filter((font) => font.file)
		.map((font) => `@font-face { font-family: '${font.name}'; src: url('${new URL(font.file, BASE).href}'); }`)
		.join("\n");
}

// Measures every in-world image and converts SVGs to PNG data URLs so the engine can decode them.
export async function PrepareImages() {
	const jobs = Object.entries(IMAGES).filter(([, entry]) => entry.world).map(async ([id, entry]) => {
		const image = new Image();
		image.src = new URL(entry.file, BASE).href;
		await image.decode();
		aspects.set(id, image.naturalWidth / image.naturalHeight);
		if (!entry.file.endsWith(".svg")) return;
		const canvas = document.createElement("canvas");
		canvas.width = image.naturalWidth;
		canvas.height = image.naturalHeight;
		canvas.getContext("2d").drawImage(image, 0, 0);
		rasters.set(id, canvas.toDataURL("image/png"));
	});
	await Promise.all(jobs);
}
