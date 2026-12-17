// Boot: start the engine, hand it the studio splash, then show the title when the engine asks for it.
import { StartEngine } from "../../engine/v1/Bootup.js";
import { Img, Snd, PrepareImages } from "./src/manifest.js";
import { ApplySettings } from "./src/settings.js";
import { StartGame, DebugState } from "./src/game.js";
import { ShowTitle } from "./src/ui/menus.js";

const DEV = new URLSearchParams(location.search).has("dev");

StartEngine();

ENGINE.Config.Debug.All = DEV;
ENGINE.Config.Debug.Skip.Intro = true;
ENGINE.Config.CustomEvents.Entities.Lifetime = true;
ENGINE.Meta.Logging.AddChannel("Game");

ENGINE.Startup.ProvideSplashScreenPayload({
	outputType: "custom",
	sequence: [
		{
			name: "Super Shitty Studios",
			image: Img("img.studioSplash"),
			sfx: { src: Snd("jgl.studioSplash"), id: "STUDIO_SPLASH" },
			fadeInSeconds: 0.6,
			holdMs: 3200,
			fadeOutSeconds: 1,
		},
	],
});

ApplySettings();
StartGame();
if (DEV) window.__ddd = DebugState();

// The title waits for in-world images to be rasterised so zone payloads can reference them.
const ready = PrepareImages();
window.addEventListener("UI_REQUEST", async (event) => {
	if (event.detail.screenId !== "TitleScreen") return;
	await ready;
	ShowTitle();
});
