let uiDataPromise = null;
let sampleHtmlPromise = null;

function loadUiData() {
	if (!uiDataPromise) {
		uiDataPromise = fetch(new URL("./ui.json", import.meta.url))
			.then((response) => response.json());
	}

	return uiDataPromise;
}

function loadSampleHtml() {
	if (!sampleHtmlPromise) {
		sampleHtmlPromise = fetch(new URL("./sample.html", import.meta.url))
			.then((response) => response.text());
	}

	return sampleHtmlPromise;
}

function resolvePayloadEntry(uiData, payloadId) {
	if (uiData.menuUI[payloadId]) return { payload: uiData.menuUI[payloadId], type: "menu" };
	if (uiData.levelUI[payloadId]) return { payload: uiData.levelUI[payloadId], type: "level" };
	return null;
}

async function processSamplePayload() {
	// HTML-authored screen: convert, then apply through the normal path.
	const payload = ENGINE.UI.ConvertHTML(await loadSampleHtml(), { screenId: "Sample", rootId: "engine-ui-root" });

	ENGINE.Log("GAME", "Sending Sample UI Payload (converted from HTML).", "log", "UI");
	ENGINE.UI.ApplyScreen.Menu(payload);

	window.addEventListener(
		"UI_RENDERED",
		() => document.getElementById("sample-close").addEventListener("click", () => ENGINE.UI.Clear(payload.rootId)),
		{ once: true }
	);
}

function injectVersionIntoPayload(payload, screenId) {
	if (screenId === "TitleScreen" && payload.elements?.[0]?.children) {
		const logoWrap = payload.elements[0].children.find(el => el.id === "logo-wrap");
		if (logoWrap?.children?.[1]) {
			logoWrap.children[1].text = `Engine - v${ENGINE.Meta.Version}`;
		}
	}
}

async function processPayload(payloadId) {
	if (payloadId === "Sample") return processSamplePayload();

	const uiData = await loadUiData();
	const entry = resolvePayloadEntry(uiData, payloadId);
	if (!entry) {
		ENGINE.Log("GAME", `Missing UI payload: ${payloadId}`, "error", "UI");
		return;
	}

	const { payload, type: payloadType } = entry;

	if (payload.music && payload.music.src) {
		payload.music = {
			...payload.music,
			src: new URL(payload.music.src, import.meta.url).href,
		};
	}

	if (!payload.screenId) payload.screenId = payloadId;

	injectVersionIntoPayload(payload, payloadId);

	ENGINE.Log(
		"GAME",
		`Sending ${payloadId} ${payloadType} UI Payload.`,
		"log",
		"UI"
	);

	ENGINE.UI.ApplyScreen.Menu(payload);
}

function handleUiRequest(event) {
	if (!event.detail) return;
	processPayload(event.detail.screenId);
}

window.addEventListener("UI_REQUEST", handleUiRequest);