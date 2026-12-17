// Generates every placeholder image as SVG.
// Run from the project folder: node tools/gen_images.mjs
// Real assets replace these by editing src/manifest.js only.
import { writeFileSync, mkdirSync, readdirSync } from "node:fs";

const FONT = "Arial Black, Impact, sans-serif";

function Svg(w, h, body) {
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
}

// A cartoon bust: head, optional ears, cap with letter, eyes, nose, mouth.
function Portrait(p) {
	const ears = p.ears ? `
		<polygon points="70,118 10,${p.earsTall ? 60 : 90} 78,142" fill="${p.skin}" stroke="#0006" stroke-width="3"/>
		<polygon points="186,118 246,${p.earsTall ? 60 : 90} 178,142" fill="${p.skin}" stroke="#0006" stroke-width="3"/>` : "";
	const cap = p.cap ? `
		<path d="M58,104 Q128,30 198,104 Z" fill="${p.cap}" stroke="#0007" stroke-width="3"/>
		<rect x="52" y="98" width="152" height="14" rx="6" fill="${p.capBand ?? "#222"}"/>
		<text x="128" y="92" text-anchor="middle" font-family="${FONT}" font-size="34" fill="#e8c35a">${p.letter}</text>` : "";
	const hat = p.topHat ? `
		<rect x="78" y="18" width="100" height="70" fill="#2b2b2b"/><rect x="58" y="84" width="140" height="14" rx="5" fill="#2b2b2b"/>
		<rect x="78" y="70" width="100" height="10" fill="#5a3a22"/>` : "";
	const stache = p.stache ? `<path d="M88,170 Q128,150 168,170 Q150,186 128,176 Q106,186 88,170 Z" fill="${p.stache}"/>` : "";
	return Svg(256, 256, `
		<rect width="256" height="256" rx="24" fill="${p.bg}"/>
		<rect x="40" y="200" width="176" height="80" rx="30" fill="${p.shirt}"/>
		${ears}
		<ellipse cx="128" cy="${p.headY ?? 140}" rx="${p.headW ?? 66}" ry="${p.headH ?? 72}" fill="${p.skin}" stroke="#0006" stroke-width="3"/>
		<circle cx="104" cy="128" r="${p.eye ?? 12}" fill="#fff"/><circle cx="152" cy="128" r="${p.eye ?? 12}" fill="#fff"/>
		<circle cx="106" cy="130" r="${(p.eye ?? 12) / 2}" fill="${p.iris ?? "#222"}"/><circle cx="150" cy="130" r="${(p.eye ?? 12) / 2}" fill="${p.iris ?? "#222"}"/>
		<path d="M${p.angry ? "88,108 L118,118" : "88,112 L118,110"}" stroke="#222" stroke-width="5"/>
		<path d="M${p.angry ? "168,108 L138,118" : "168,112 L138,110"}" stroke="#222" stroke-width="5"/>
		<ellipse cx="128" cy="152" rx="${p.nose ?? 12}" ry="${(p.nose ?? 12) * 0.8}" fill="${p.noseColor ?? p.skin}" stroke="#0005" stroke-width="2"/>
		${stache}
		<path d="M100,182 Q128,${p.grin ? 210 : 196} 156,182" stroke="#3a1010" stroke-width="5" fill="${p.grin ? "#7a1f1f" : "none"}"/>
		${cap}${hat}
		<text x="128" y="246" text-anchor="middle" font-family="${FONT}" font-size="20" fill="#fff" stroke="#000" stroke-width="1">${p.label}</text>`);
}

// An object-shaped character (seatbelt, pizza, robot...) drawn from raw SVG parts.
function Mascot(bg, label, body) {
	return Svg(256, 256, `<rect width="256" height="256" rx="24" fill="${bg}"/>${body}
		<text x="128" y="246" text-anchor="middle" font-family="${FONT}" font-size="20" fill="#fff" stroke="#000" stroke-width="1">${label}</text>`);
}

const EYES = (y = 110, r = 14) => `<circle cx="104" cy="${y}" r="${r}" fill="#fff"/><circle cx="152" cy="${y}" r="${r}" fill="#fff"/>
	<circle cx="106" cy="${y + 2}" r="${r / 2}" fill="#222"/><circle cx="150" cy="${y + 2}" r="${r / 2}" fill="#222"/>`;

const PORTRAITS = {
	portraitDord: Portrait({ label: "DORD", bg: "#7a2a22", skin: "#c9c44a", shirt: "#9e2b25", cap: "#a3261f", letter: "B", ears: true, nose: 18, noseColor: "#e0763a", stache: "#2a2018", angry: true, grin: true }),
	portraitDooky: Portrait({ label: "DOOKY", bg: "#2c3550", skin: "#e8b89a", shirt: "#3a3a44", cap: "#1f2a48", letter: "D", ears: true, earsTall: true, headW: 54, headH: 76, nose: 16, stache: "#bbb", grin: true }),
	portraitDahn: Portrait({ label: "DAHN", bg: "#1c4f73", skin: "#4f9ad8", shirt: "#4f9ad8", ears: true, earsTall: true, eye: 20, iris: "#4a7a20", nose: 8, noseColor: "#9a7ad0", grin: true, headW: 72, headH: 66 }),
	portraitMrShitty: Portrait({ label: "MR SHITTY", bg: "#3b2612", skin: "#7a4b22", shirt: "#6a3f1c", topHat: true, eye: 14, iris: "#e8a800", nose: 10, angry: true, grin: true, headW: 80 }),
	portraitCapochina: Portrait({ label: "CAPOCHINA", bg: "#c98f5a", skin: "#efe0cc", shirt: "#7a4a2a", ears: true, eye: 16, iris: "#5a3010", nose: 16, noseColor: "#e7a8a0" }),
	portraitShneesshnoar: Portrait({ label: "SHNEESSHNOAR", bg: "#3aa0d8", skin: "#f2cf3a", shirt: "#f2cf3a", ears: true, eye: 18, nose: 8, grin: true }),
	portraitBurt: Mascot("#2e5a3a", "BURT IST GURT", `
		<rect x="88" y="30" width="80" height="190" rx="10" fill="#6d6d68" stroke="#333" stroke-width="4"/>
		<rect x="76" y="150" width="104" height="44" rx="8" fill="#c8c8c8" stroke="#555" stroke-width="4"/>
		<text x="128" y="180" text-anchor="middle" font-family="${FONT}" font-size="18" fill="#444">BURT</text>
		${EYES(80, 13)}<path d="M104,118 Q128,138 152,118" stroke="#3a1010" stroke-width="5" fill="#b33"/>`),
	portraitPizza: Mascot("#7a3a1a", "PIZZA L'ABIZZO", `
		<circle cx="128" cy="120" r="92" fill="#d79a4a"/><circle cx="128" cy="120" r="76" fill="#c0392b"/>
		<circle cx="128" cy="120" r="70" fill="#f1d27a" opacity="0.7"/>
		<circle cx="90" cy="160" r="9" fill="#5a1a1a"/><circle cx="170" cy="150" r="9" fill="#5a1a1a"/><circle cx="150" cy="70" r="9" fill="#5a1a1a"/>
		${EYES(108, 14)}<path d="M100,140 Q128,164 156,140" stroke="#3a1010" stroke-width="5" fill="#7a1f1f"/>`),
	portraitPoisson: Mascot("#5a7a8a", "MON POISSON", `
		<ellipse cx="118" cy="110" rx="92" ry="52" fill="#6e9a8a" stroke="#355" stroke-width="3"/>
		<polygon points="200,110 246,70 246,150" fill="#8aa"/>
		<ellipse cx="80" cy="58" rx="40" ry="14" fill="#1d1d2a"/>
		<circle cx="70" cy="100" r="16" fill="#fff"/><circle cx="70" cy="102" r="8" fill="#222"/>
		<path d="M40,130 Q60,140 80,128" stroke="#222" stroke-width="4" fill="none"/>
		<path d="M40,138 L80,150" stroke="#c33" stroke-width="10"/>
		<path d="M30,170 Q128,150 220,190 L220,220 L30,220 Z" fill="#8a4a22"/>`),
	portraitScoozy: Mascot("#2f6b6a", "SCOOZY BEEPERDOO", `
		<rect x="58" y="50" width="140" height="150" rx="34" fill="#4aa0a0" stroke="#2a5a5a" stroke-width="4"/>
		<circle cx="100" cy="104" r="24" fill="#e8c35a"/><circle cx="156" cy="104" r="24" fill="#e8c35a"/>
		<circle cx="100" cy="106" r="11" fill="#222"/><circle cx="156" cy="106" r="11" fill="#222"/>
		<rect x="88" y="142" width="80" height="34" rx="6" fill="#123"/><path d="M100,156 Q128,172 156,156" stroke="#6ff" stroke-width="4" fill="none"/>
		<line x1="90" y1="50" x2="80" y2="16" stroke="#888" stroke-width="4"/><circle cx="80" cy="14" r="8" fill="#f55"/>
		<line x1="166" y1="50" x2="176" y2="16" stroke="#888" stroke-width="4"/><circle cx="176" cy="14" r="8" fill="#fd5"/>`),
	portraitChug: Mascot("#e8a84a", "CHUG THE NUG", `
		<ellipse cx="128" cy="120" rx="76" ry="96" fill="#d99a3a" stroke="#8a5a1a" stroke-width="4"/>
		${EYES(100, 16)}<path d="M100,140 Q128,170 156,140" stroke="#3a1010" stroke-width="5" fill="#c0392b"/>
		<rect x="176" y="90" width="44" height="70" rx="10" fill="#4ab0e8" stroke="#246" stroke-width="3"/>`),
	portraitEarwax: Mascot("#5a4a12", "SCARRY EARWAX", `
		<path d="M30,220 Q40,60 128,40 Q216,60 226,220 Z" fill="#d8a520" stroke="#8a6a10" stroke-width="4"/>
		<circle cx="100" cy="100" r="22" fill="#fff"/><circle cx="160" cy="96" r="18" fill="#fff"/>
		<circle cx="104" cy="104" r="8" fill="#222"/><circle cx="158" cy="100" r="7" fill="#222"/>
		<path d="M80,150 Q128,210 176,150 Z" fill="#5a1a1a"/><path d="M90,152 L100,170 L110,154 L120,172 L130,154 L140,172 L150,154 L160,168 L168,152" stroke="#fff" stroke-width="5" fill="none"/>`),
	portraitPlunger: Mascot("#4a1a1a", "SHITTY PLUNGER", `
		<rect x="114" y="0" width="28" height="90" fill="#8a5a2a"/>
		<path d="M40,210 L60,100 Q128,60 196,100 L216,210 Z" fill="#c0392b" stroke="#6a1a1a" stroke-width="4"/>
		<circle cx="100" cy="140" r="16" fill="#fff"/><circle cx="156" cy="140" r="16" fill="#fff"/>
		<circle cx="102" cy="142" r="7" fill="#222"/><circle cx="154" cy="142" r="7" fill="#222"/>
		<path d="M80,118 L118,130 M176,118 L138,130" stroke="#3a0a0a" stroke-width="7"/>
		<rect x="96" y="168" width="64" height="22" fill="#fff" stroke="#3a0a0a" stroke-width="4"/>`),
};

function Icon(bg, body) {
	return Svg(128, 128, `<rect width="128" height="128" rx="20" fill="${bg}"/>${body}`);
}

const ICONS = {
	iconCoin: Icon("#00000000", `<circle cx="64" cy="64" r="52" fill="#e8b93a" stroke="#8a6a10" stroke-width="6"/>
		<path d="M44,80 Q64,30 84,80 Z" fill="#7a4b22"/><text x="64" y="104" text-anchor="middle" font-family="${FONT}" font-size="18" fill="#7a4b22">PLOP</text>`),
	iconCoffee: Icon("#5a3a22", `<rect x="30" y="50" width="56" height="50" rx="10" fill="#fff"/><path d="M86,60 Q108,70 86,90" stroke="#fff" stroke-width="8" fill="none"/>
		<ellipse cx="58" cy="52" rx="28" ry="8" fill="#c08a5a"/>`),
	iconChug: Icon("#1d5a8a", `<rect x="40" y="22" width="48" height="86" rx="12" fill="#4ab0e8" stroke="#bfe6ff" stroke-width="4"/>
		<text x="64" y="74" text-anchor="middle" font-family="${FONT}" font-size="14" fill="#fff">CHUG</text>`),
	iconGoldenPlunger: Icon("#00000000", `<rect x="58" y="8" width="12" height="70" fill="#e8c35a"/>
		<path d="M24,118 L34,74 Q64,58 94,74 L104,118 Z" fill="#f2c94c" stroke="#8a6a10" stroke-width="5"/>`),
	iconDrainKey: Icon("#00000000", `<circle cx="40" cy="64" r="24" fill="none" stroke="#9aa" stroke-width="10"/><rect x="60" y="58" width="56" height="12" fill="#9aa"/>
		<rect x="98" y="70" width="10" height="18" fill="#9aa"/>`),
	iconWaxSeal: Icon("#00000000", `<circle cx="64" cy="64" r="48" fill="#d8a520" stroke="#8a6a10" stroke-width="6"/>
		<text x="64" y="78" text-anchor="middle" font-family="${FONT}" font-size="40" fill="#8a6a10">W</text>`),
	iconBean: Icon("#00000000", `<ellipse cx="64" cy="64" rx="30" ry="42" fill="#c8962a" stroke="#6a4a10" stroke-width="5"/><path d="M64,26 Q50,64 64,102" stroke="#6a4a10" stroke-width="5" fill="none"/>`),
	iconLace: Icon("#00000000", `<path d="M20,90 Q50,20 70,70 T110,40" stroke="#eee" stroke-width="10" fill="none"/><rect x="100" y="30" width="16" height="10" fill="#c33"/>`),
	iconShell: Icon("#00000000", `<path d="M64,110 L20,50 Q64,0 108,50 Z" fill="#f2b6a0" stroke="#a0604a" stroke-width="5"/>
		<path d="M64,110 L44,40 M64,110 L64,30 M64,110 L84,40" stroke="#a0604a" stroke-width="4"/>`),
	iconTicket: Icon("#00000000", `<path d="M14,36 H114 V54 A10,10 0 0 0 114,74 V92 H14 V74 A10,10 0 0 0 14,54 Z" fill="#e84a4a" stroke="#7a1a1a" stroke-width="5"/>
		<text x="64" y="72" text-anchor="middle" font-family="${FONT}" font-size="20" fill="#fff3dc">ADMIT 1</text>`),
	iconGoldenTurd: Icon("#00000000", `<ellipse cx="64" cy="98" rx="46" ry="16" fill="#f2c94c" stroke="#8a6a10" stroke-width="5"/>
		<ellipse cx="64" cy="76" rx="34" ry="14" fill="#f2c94c" stroke="#8a6a10" stroke-width="5"/><ellipse cx="64" cy="56" rx="22" ry="12" fill="#f2c94c" stroke="#8a6a10" stroke-width="5"/>
		<path d="M54,46 Q64,14 72,44 Z" fill="#f2c94c" stroke="#8a6a10" stroke-width="5"/>`),
};

function Sign(w, h, text, bg, fg) {
	return Svg(w, h, `<rect width="${w}" height="${h}" rx="${h / 5}" fill="${bg}" stroke="#4a2a10" stroke-width="10"/>
		<text x="${w / 2}" y="${h / 2 + h * 0.18}" text-anchor="middle" font-family="${FONT}" font-size="${h * 0.5}" fill="${fg}" stroke="#2a1505" stroke-width="3">${text}</text>`);
}

const SIGNS = {
	signPoopland: Sign(1024, 256, "POOPLAND", "#c8964a", "#ff5a5a"),
	signPiazza: Sign(1024, 256, "PIAZZA CAPPUCCINO", "#e8d8b8", "#7a3a1a"),
	signQuai: Sign(1024, 256, "QUAI HON HON", "#3a4a7a", "#f2f2f2"),
	signBeach: Sign(1024, 256, "SHNEESSHNOAR BEACH", "#f2d27a", "#1a6aa0"),
	signDome: Sign(1024, 256, "DRAIN DOME", "#5a1a1a", "#ff4a3a"),
	signCave: Sign(1024, 256, "EARWAX CAVERNS", "#3a2a0a", "#f2c020"),
	signCastle: Sign(1024, 256, "CASTLE PLOPSWORTH", "#2a1a3a", "#e8c35a"),
	signBurt: Sign(1024, 256, "SAFETY IS MANDATORY", "#e8e8e8", "#2a6a3a"),
	signCafe: Sign(1024, 256, "CAFFÈ CAPOCHINA", "#f6efe0", "#6a3a1a"),
	signPizzeria: Sign(1024, 256, "PIZZERIA L'ABIZZO", "#2a6a2a", "#ffffff"),
	signChug: Sign(1024, 256, "CHUG THE NUG", "#4ab0e8", "#ffd84a"),
	signPopATurd: Sign(1024, 256, "POP-A-TURD", "#4ab0e8", "#fff3dc"),
	signWhackATurd: Sign(1024, 256, "WHACK-A-TURD", "#e84a4a", "#fff3dc"),
	signDemolition: Sign(1024, 256, "DEMOLITION DOOKY", "#f2c020", "#3a1f0a"),
	signGiftShop: Sign(1024, 256, "GIFT SHOP", "#e84ab0", "#fff3dc"),
};

const BIG = {
	titleLogo: Svg(1200, 420, `
		<text x="600" y="170" text-anchor="middle" font-family="${FONT}" font-size="150" fill="#f2b33a" stroke="#5a2a0a" stroke-width="8">DORD, DOOKY</text>
		<text x="600" y="340" text-anchor="middle" font-family="${FONT}" font-size="150" fill="#f05a3a" stroke="#5a2a0a" stroke-width="8">&amp; DAHN</text>
		<text x="600" y="408" text-anchor="middle" font-family="${FONT}" font-size="34" fill="#fff" stroke="#000" stroke-width="2">ESCAPE FROM POOPLAND</text>`),
	titleBg: Svg(1920, 1080, `
		<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6aa8e8"/><stop offset="0.7" stop-color="#f2c89a"/><stop offset="1" stop-color="#c88a5a"/></linearGradient></defs>
		<rect width="1920" height="1080" fill="url(#sky)"/>
		<rect x="0" y="820" width="1920" height="260" fill="#a8825a"/>
		<rect x="360" y="300" width="140" height="560" fill="#8a7a6a"/><rect x="1420" y="300" width="140" height="560" fill="#8a7a6a"/>
		<path d="M340,330 Q960,120 1580,330 L1580,420 Q960,220 340,420 Z" fill="#a8723a" stroke="#5a3a1a" stroke-width="8"/>
		<path d="M400,300 L430,240 L470,300 Z M1440,300 L1470,240 L1510,300 Z" fill="#6a3a1a"/>
		<circle cx="250" cy="500" r="200" fill="none" stroke="#c84a4a" stroke-width="14"/>
		<rect x="900" y="80" width="120" height="260" fill="#e8b8c8"/><path d="M880,80 L960,0 L1040,80 Z" fill="#6a7ad8"/>`),
	parkMap: Svg(1024, 1024, `
		<rect width="1024" height="1024" fill="#e8d8b0"/><rect x="24" y="24" width="976" height="976" fill="none" stroke="#7a5a2a" stroke-width="10" stroke-dasharray="30 12"/>
		<text x="512" y="90" text-anchor="middle" font-family="${FONT}" font-size="56" fill="#7a3a1a">POOPLAND PARK MAP</text>
		<circle cx="512" cy="560" r="110" fill="#c8a87a"/><text x="512" y="570" text-anchor="middle" font-family="${FONT}" font-size="30" fill="#5a2a0a">PLAZA</text>
		<rect x="70" y="500" width="220" height="120" rx="20" fill="#e8b88a"/><text x="180" y="570" text-anchor="middle" font-family="${FONT}" font-size="26" fill="#5a2a0a">PIAZZA</text>
		<rect x="150" y="190" width="220" height="120" rx="20" fill="#8aa0d8"/><text x="260" y="260" text-anchor="middle" font-family="${FONT}" font-size="26" fill="#1a2a5a">QUAI</text>
		<rect x="734" y="500" width="220" height="120" rx="20" fill="#f2d27a"/><text x="844" y="570" text-anchor="middle" font-family="${FONT}" font-size="26" fill="#1a5a8a">BEACH</text>
		<rect x="654" y="190" width="220" height="120" rx="20" fill="#c86a5a"/><text x="764" y="260" text-anchor="middle" font-family="${FONT}" font-size="26" fill="#fff">DRAIN DOME</text>
		<rect x="804" y="340" width="170" height="110" rx="20" fill="#a8822a"/><text x="889" y="400" text-anchor="middle" font-family="${FONT}" font-size="22" fill="#fff">CAVERNS</text>
		<rect x="402" y="140" width="220" height="140" rx="20" fill="#6a4a8a"/><text x="512" y="220" text-anchor="middle" font-family="${FONT}" font-size="26" fill="#fff">CASTLE</text>
		<rect x="432" y="860" width="160" height="80" rx="16" fill="#c8964a"/><text x="512" y="910" text-anchor="middle" font-family="${FONT}" font-size="26" fill="#fff">GATE</text>`),
	endingCard: Svg(1600, 900, `
		<defs><linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1040"/><stop offset="1" stop-color="#5a2a3a"/></linearGradient></defs>
		<rect width="1600" height="900" fill="url(#night)"/>
		${[[300, 200, "#f2b33a"], [800, 140, "#ff5a5a"], [1300, 220, "#6affd0"], [550, 330, "#d84ad8"], [1080, 320, "#ffe84a"]]
			.map(([x, y, c]) => Array.from({ length: 12 }, (_, i) => {
				const a = (i / 12) * Math.PI * 2;
				return `<line x1="${x}" y1="${y}" x2="${x + Math.cos(a) * 90}" y2="${y + Math.sin(a) * 90}" stroke="${c}" stroke-width="6" stroke-linecap="round"/>`;
			}).join(""))
			.join("")}
		<rect x="0" y="720" width="1600" height="180" fill="#2a1a10"/>
		<rect x="560" y="430" width="70" height="300" fill="#1a1008"/><rect x="970" y="430" width="70" height="300" fill="#1a1008"/>
		<path d="M540,460 Q800,330 1060,460 L1060,500 Q800,380 540,500 Z" fill="#1a1008"/>`),
};

// Portraits and screens have real art now; `--all` still writes their old placeholders.
const ALL = process.argv.includes("--all");
for (const dir of ["portrait", "icon", "sign", "screen"]) mkdirSync(`assets/img/${dir}`, { recursive: true });
// Skip an icon or sign whose real art (a non-SVG file with the same name) is already in place.
const Real = (dir, id) => !ALL && readdirSync(`assets/img/${dir}`).some((f) => f.startsWith(`${id}.`) && !f.endsWith(".svg"));
if (ALL) for (const [id, svg] of Object.entries(PORTRAITS)) writeFileSync(`assets/img/portrait/${id}.svg`, svg);
for (const [id, svg] of Object.entries(ICONS)) if (!Real("icon", id)) writeFileSync(`assets/img/icon/${id}.svg`, svg);
for (const [id, svg] of Object.entries(SIGNS)) if (!Real("sign", id)) writeFileSync(`assets/img/sign/${id}.svg`, svg);
if (ALL) for (const [id, svg] of Object.entries(BIG)) writeFileSync(`assets/img/screen/${id}.svg`, svg);
console.log(`icons ${Object.keys(ICONS).length}, signs ${Object.keys(SIGNS).length}${ALL ? `, portraits ${Object.keys(PORTRAITS).length}, screens ${Object.keys(BIG).length}` : ""}`);
