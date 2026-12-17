// Shared look for menus (engine menu stylesheet) and the game's own HUD/dialogue DOM.
import { Font, FontFaces } from "../manifest.js";

export function MenuCss() {
	const display = Font("font.display");
	const body = Font("font.body");
	return `${FontFaces()}
.ddd-screen { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
	background: radial-gradient(ellipse at center, rgba(60,35,15,0.82), rgba(20,10,5,0.95)); background-size: cover; background-position: center;
	font-family: ${body}; color: #fff3dc; user-select: none; }
.ddd-logo { max-width: min(70vw, 820px); max-height: 42vh; margin-bottom: 1vh; filter: drop-shadow(0 6px 10px rgba(0,0,0,0.6)); pointer-events: none; }
.ddd-title { font-family: ${display}; font-size: clamp(28px, 5vw, 64px); color: #f2b33a; text-shadow: 0 4px 0 #5a2a0a, 0 0 18px rgba(0,0,0,0.6); margin: 0 0 2vh; text-align: center; }
.ddd-sub { font-size: clamp(13px, 1.4vw, 18px); color: #e8d2a8; margin-bottom: 2.5vh; text-align: center; max-width: 70vw; text-shadow: 0 2px 4px rgba(0,0,0,0.9); }
.ddd-list { display: flex; flex-direction: column; gap: 7px; min-width: min(80vw, 460px); }
.ddd-btn, .ddd-row { font-family: ${display}; font-size: clamp(15px, 1.8vw, 22px); padding: 7px 22px; border-radius: 12px; cursor: pointer;
	background: linear-gradient(#8a5a2a, #5a3415); border: 3px solid #3a1f0a; color: #fff3dc; box-shadow: 0 4px 0 #2a1505; text-align: center; transition: transform 0.08s; }
.ddd-btn *, .ddd-row > span { pointer-events: none; }
.ddd-btn:hover, .ddd-btn.ddd-sel, .ddd-row:hover, .ddd-row.ddd-sel { background: linear-gradient(#f2b33a, #c87a1a); color: #3a1f0a; transform: scale(1.04); border-color: #fff3dc; }
.ddd-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; text-align: left; }
.ddd-arrow { pointer-events: auto; padding: 0 10px; border-radius: 8px; background: rgba(0,0,0,0.25); }
.ddd-arrow:hover { background: rgba(255,255,255,0.35); }
.ddd-hint { margin-top: 2.5vh; font-size: 14px; color: #c8b088; text-align: center; }
.ddd-panel { background: rgba(30,18,8,0.88); border: 3px solid #8a5a2a; border-radius: 16px; padding: 18px 26px; max-width: min(92vw, 980px); max-height: 66vh; overflow-y: auto; }
.ddd-cols { display: flex; gap: 18px; flex-wrap: wrap; justify-content: center; }
.ddd-card { background: rgba(0,0,0,0.3); border-radius: 12px; padding: 12px; width: 260px; text-align: center; }
.ddd-card img { width: 96px; height: 96px; border-radius: 12px; object-fit: cover; }
.ddd-card.ddd-ko img { filter: grayscale(1) brightness(0.6); }
.ddd-cardname { font-family: ${display}; font-size: 22px; color: #f2b33a; }
.ddd-card.ddd-wide { width: auto; min-width: 300px; columns: 2; text-align: left; }
.ddd-got { color: #f2d27a; }
.ddd-locked { color: #8a7a68; }
.ddd-line { margin: 4px 0; }
.ddd-credit { font-size: 20px; margin: 6px 0; text-align: center; }
.ddd-raised { display: flex; flex-direction: column; align-items: center; margin-bottom: 40vh; }
.ddd-map { max-width: 80vw; max-height: 62vh; border-radius: 12px; }
`;
}

export function HudCss() {
	const display = Font("font.display");
	const body = Font("font.body");
	return `${FontFaces()}
#ddd-hud { position: fixed; inset: 0; z-index: 10; pointer-events: none; font-family: ${body}; color: #fff3dc; display: none; }
#ddd-hud.ddd-on { display: block; }
.h-team { position: absolute; left: 16px; top: 16px; display: flex; flex-direction: column; gap: 8px; }
.h-member { display: flex; align-items: center; gap: 10px; background: rgba(20,10,5,0.6); border-radius: 12px; padding: 6px 10px 6px 6px; }
.h-member img { width: 40px; height: 40px; border-radius: 8px; object-fit: cover; }
.h-member.h-active { padding: 8px 14px 8px 8px; border: 2px solid #f2b33a; }
.h-member.h-active img { width: 72px; height: 72px; }
.h-member.h-ko img { filter: grayscale(1) brightness(0.5); }
.h-name { font-family: ${display}; font-size: 15px; }
.h-member.h-active .h-name { font-size: 22px; color: #f2b33a; }
.h-bar { width: 120px; height: 10px; background: #2a1505; border-radius: 6px; overflow: hidden; margin-top: 3px; }
.h-member.h-active .h-bar { width: 220px; height: 16px; }
.h-fill { height: 100%; background: linear-gradient(#7ee05a, #3a9a2a); transition: width 0.15s; }
.h-fill.h-low { background: linear-gradient(#ff7a5a, #c02a1a); }
.h-hpnum { font-size: 12px; color: #e8d2a8; }
.h-stats { position: absolute; right: 16px; top: 16px; text-align: right; background: rgba(20,10,5,0.6); border-radius: 12px; padding: 8px 14px; }
.h-level { font-family: ${display}; font-size: 22px; color: #f2b33a; }
.h-xpbar { width: 180px; height: 8px; background: #2a1505; border-radius: 5px; overflow: hidden; margin: 4px 0 6px auto; }
.h-xpfill { height: 100%; background: linear-gradient(#9ad8ff, #3a8ad8); }
.h-coins { font-family: ${display}; font-size: 20px; display: flex; align-items: center; justify-content: flex-end; gap: 6px; }
.h-coins img { width: 26px; height: 26px; }
.h-coins.h-small { font-size: 15px; gap: 4px; margin-top: 4px; }
.h-coins.h-small img { width: 20px; height: 20px; margin-left: 6px; }
.h-buffs { position: absolute; left: 16px; bottom: 74px; font-family: ${display}; font-size: 16px; color: #f2b33a; text-shadow: 0 2px 0 #000; display: none; }
.h-ult { border-color: #6a8a2a; }
.h-ult .h-cool { background: rgba(60,80,20,0.75); }
.h-ult.h-full { border-color: #c8f04a; box-shadow: 0 0 14px #a8e04a; animation: h-pulse 0.8s ease-in-out infinite alternate; }
@keyframes h-pulse { from { transform: scale(1); } to { transform: scale(1.08); } }
.h-keys { display: flex; gap: 4px; justify-content: flex-end; margin-top: 6px; }
.h-keys img { width: 28px; height: 28px; }
.h-items { position: absolute; left: 16px; bottom: 16px; display: flex; gap: 10px; }
.h-item { background: rgba(20,10,5,0.6); border-radius: 12px; padding: 6px 10px; display: flex; align-items: center; gap: 6px; font-family: ${display}; }
.h-item img { width: 34px; height: 34px; border-radius: 6px; }
.h-key { font-size: 11px; background: #fff3dc; color: #3a1f0a; border-radius: 4px; padding: 1px 5px; }
.h-abilities { position: absolute; right: 16px; bottom: 16px; display: flex; gap: 10px; }
.h-ability { width: 64px; height: 64px; border-radius: 14px; background: rgba(20,10,5,0.7); border: 2px solid #8a5a2a; position: relative; overflow: hidden;
	display: flex; flex-direction: column; align-items: center; justify-content: center; font-family: ${display}; font-size: 13px; }
.h-cool { position: absolute; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.6); }
.h-ability .h-key { position: relative; margin-top: 4px; }
.h-objective { position: absolute; top: 16px; left: 50%; transform: translateX(-50%); background: rgba(20,10,5,0.65); border-radius: 12px;
	padding: 8px 18px; font-size: 16px; max-width: 46vw; text-align: center; }
.h-zone { font-family: ${display}; font-size: 13px; color: #f2b33a; letter-spacing: 1px; }
.h-boss { position: absolute; top: 74px; left: 50%; transform: translateX(-50%); width: min(60vw, 640px); text-align: center; display: none; }
.h-boss.h-show { display: block; }
.h-bossname { font-family: ${display}; font-size: 20px; color: #ff9a6a; text-shadow: 0 2px 0 #000; }
.h-bossbar { height: 18px; background: #2a0505; border: 2px solid #000; border-radius: 9px; overflow: hidden; }
.h-bossfill { height: 100%; background: linear-gradient(#ff6a3a, #a01a0a); transition: width 0.2s; }
.h-prompt { position: absolute; bottom: 24%; left: 50%; transform: translateX(-50%); background: rgba(20,10,5,0.8); border: 2px solid #f2b33a;
	border-radius: 12px; padding: 8px 18px; font-family: ${display}; font-size: 18px; display: none; }
.h-prompt.h-show { display: block; }
.h-cross { position: absolute; left: 50%; top: 50%; width: 22px; height: 22px; margin: -11px 0 0 -11px; border: 2px solid rgba(255,255,255,0.8);
	border-radius: 50%; display: none; }
.h-cross.h-show { display: block; }
.h-toasts { position: absolute; top: 30%; left: 50%; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 6px; }
.h-toast { font-family: ${display}; font-size: 22px; color: #fff3dc; text-shadow: 0 2px 0 #000, 0 0 8px #000; animation: h-rise 2.2s ease-out forwards; }
.h-toast.h-big { font-size: 34px; color: #f2b33a; }
@keyframes h-rise { 0% { opacity: 0; transform: translateY(12px); } 12% { opacity: 1; transform: translateY(0); } 75% { opacity: 1; } 100% { opacity: 0; transform: translateY(-24px); } }
.h-hurt { position: absolute; inset: 0; box-shadow: inset 0 0 120px 30px rgba(220,30,10,0.75); opacity: 0; transition: opacity 0.35s; }
.h-hurt.h-show { opacity: 1; transition: none; }
.h-cover { position: absolute; inset: 0; background: #1a0d05; display: none; align-items: center; justify-content: center; flex-direction: column; pointer-events: auto; }
.h-cover.h-show { display: flex; }
.h-covertitle { font-family: ${display}; font-size: clamp(32px, 6vw, 80px); color: #f2b33a; text-shadow: 0 5px 0 #5a2a0a; }
.h-covertip { margin-top: 18px; font-size: 18px; color: #e8d2a8; max-width: 60vw; text-align: center; }
.h-cover img { width: 180px; height: 180px; border-radius: 20px; margin-bottom: 14px; object-fit: cover; }
.h-cover.h-tag { background: radial-gradient(circle, #f2b33a 0%, #c84a1a 60%, #5a1a0a 100%); }
.h-dialogue { position: absolute; left: 50%; bottom: 3%; transform: translateX(-50%); width: min(92vw, 1000px); background: rgba(25,14,6,0.93);
	border: 3px solid #f2b33a; border-radius: 18px; padding: 14px 18px; display: none; gap: 16px; align-items: flex-start; }
.h-dialogue.h-show { display: flex; }
.h-dialogue img { width: 110px; height: 110px; border-radius: 14px; flex: none; object-fit: cover; }
.h-dlgbody { flex: 1; min-height: 110px; display: flex; flex-direction: column; }
.h-speaker { font-family: ${display}; font-size: 22px; color: #f2b33a; margin-bottom: 6px; }
.h-text { font-size: 20px; line-height: 1.4; flex: 1; }
.h-choices { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
.h-choice { font-family: ${display}; font-size: 18px; padding: 6px 12px; border-radius: 8px; background: rgba(255,255,255,0.08); }
.h-choice.h-sel { background: #f2b33a; color: #3a1f0a; }
.h-choice.h-off { opacity: 0.45; }
.h-desc { font-size: 15px; color: #c8b088; margin-top: 6px; min-height: 20px; }
.h-next { align-self: flex-end; font-size: 14px; color: #c8b088; }
`;
}
