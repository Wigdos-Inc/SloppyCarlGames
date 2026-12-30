import { StartEngine } from "../../engine/v1/Bootup.js";
import { validatePlayerEntry, synthesizePlayerEntity, toCharactersJsonEntry, PLAYER_TYPE } from "./playerMode.js";
import { fromEngineEntry } from "./loader.js";

// ── Boot ────────────────────────────────────────────────────────────────────

StartEngine();
ENGINE.Config.Debug.Skip.Splash = true;
ENGINE.Config.Debug.Skip.Intro  = true;
ENGINE.Config.Debug.Logging.All = false;

const { Start, Load, Clear, Cache } = ENGINE.Simulator;
window.load = Load;

// ── Session ──────────────────────────────────────────────────────────────────
// Custom JSON lives for the tab session only; engine definitions are never copied.

const sessionKey = "SIMULATOR_SESSION";
const session = ENGINE.Meta.Storage.Session.get(sessionKey) ?? { lastId: null, lastMode: null, custom: [] };
const saveSession = () => ENGINE.Meta.Storage.Session.set(sessionKey, session);

// ── Imports ──────────────────────────────────────────────────────────────────
// Imported files persist across sessions until Clear Cache.

const importKey = "sim_imports";
let imports = JSON.parse(localStorage.getItem(importKey) ?? "[]");
const saveImports = () => localStorage.setItem(importKey, JSON.stringify(imports));

// ── Registries ────────────────────────────────────────────────────────────────
// Engine definitions come from ENGINE.Blueprints and load by the ids the engine
// simulator caches them under (template.<key>, player.<key>).

const MODES = ["entity", "player", "obstacle", "terrain"];
const modeForType = (type) => type === PLAYER_TYPE ? "player" : type === "obstacle" ? "obstacle" : type === "terrain" ? "terrain" : "entity";

const { PlayerCharacters, Characters, Enemies, Projectiles, Obstacles, Terrain } = ENGINE.Blueprints;
const engineEntries = (collection, mode, prefix) => Object.entries(collection).map(([key, def]) => {
    const definition = fromEngineEntry(key, def, mode);
    return { id: `${prefix}.${key}`, objectType: definition.type, definition, engine: true };
});

const engineRegistries = {
    entity  : [Characters, Enemies, Projectiles].flatMap((collection) => engineEntries(collection, "entity", "template")),
    player  : engineEntries(PlayerCharacters, "player", "player"),
    obstacle: engineEntries(Obstacles, "obstacle", "template"),
    terrain : engineEntries(Terrain, "terrain", "template"),
};

const registries = {};
function rebuildRegistries() {
    const listed = (defs, m, imported) => defs.filter(d => modeForType(d.type) === m).map(d => ({ id: d.id, objectType: d.type, definition: d, engine: false, imported }));
    for (const m of MODES) registries[m] = [...engineRegistries[m], ...listed(imports, m, true), ...listed(session.custom, m, false)];
}

// Upsert a loaded definition: an imported id updates the import, anything else goes to the session.
function persistCustom(def) {
    const i = imports.findIndex(d => d.id === def.id);
    if (i !== -1) {
        imports[i] = def;
        saveImports();
    }
    else {
        const j = session.custom.findIndex(d => d.id === def.id);
        if (j !== -1) session.custom[j] = def; else session.custom.push(def);
        saveSession();
    }
    rebuildRegistries();
}

rebuildRegistries();
Cache([...imports, ...session.custom].filter(d => d.type !== PLAYER_TYPE).map(d => ({ objectType: d.type, definition: d })));

// Debug
window.entity = registries.entity[0]?.definition;

// ── Mode ───────────────────────────────────────────────────────────────────────

let mode = MODES.includes(localStorage.getItem("sim_mode")) ? localStorage.getItem("sim_mode") : "entity";

const activeRegistry = () => registries[mode];

// ── Overlay DOM refs (populated by buildOverlay) ──────────────────────────────

let overlayEl;
let modeSelectEl;
let sectionLabelEl;
let selectEl;
let textareaEl;
let errorEl;
let copyBtnEl;
let urlInputEl;
let fileInputEl;
let autoRestoreToggle;

// ── Simulator state ───────────────────────────────────────────────────────────

let somethingLoaded = false;

// ── Helpers ──────────────────────────────────────────────────────────────────

function showOverlay(fade) {
    if (fade) overlayEl.classList.add("sim-overlay--fade");
    else      overlayEl.classList.remove("sim-overlay--fade");
    overlayEl.style.display = "flex";
}

const hideOverlay = () => overlayEl.style.display = "none";

function refreshDropdown() {
    const registry = activeRegistry();
    selectEl.innerHTML = "";
    if (registry.length === 0) {
        const opt = document.createElement("option");
        opt.textContent = mode === "player" ? "(no characters)" : `(no ${mode}s)`;
        opt.disabled = true;
        selectEl.appendChild(opt);
        return;
    }
    registry.forEach(entry => {
        const opt = document.createElement("option");
        opt.value = entry.id;
        opt.textContent = entry.engine ? entry.id : `${entry.id} (${entry.imported ? "imported" : "custom"})`;
        selectEl.appendChild(opt);
    });
}

const SECTION_LABEL = { entity: "Entity", player: "Character", obstacle: "Obstacle", terrain: "Terrain" };
function applyModeUI() {
    modeSelectEl.value = mode;
    sectionLabelEl.textContent = SECTION_LABEL[mode];
    copyBtnEl.style.display = mode === "player" ? "" : "none";
    refreshDropdown();
}

function setMode(newMode) {
    mode = MODES.includes(newMode) ? newMode : "entity";
    localStorage.setItem("sim_mode", mode);
    applyModeUI();
    textareaEl.value = "";
    setError("");
}

// Cache while capturing the engine's "[Validation]" console errors, so schema
// failures surface in the overlay instead of only the devtools console.
async function cacheWithCapture(entries) {
    const captured = [];
    const originalConsoleError = console.error;
    console.error = (...args) => {
        if (typeof args[0] === "string" && args[0].includes("[Validation]")) captured.push(args[1] ?? args[0]);
        originalConsoleError.apply(console, args);
    };
    await Cache(entries);
    console.error = originalConsoleError;
    return captured;
}

// Load-by-id used by the dropdown and session restore. Custom player drafts render
// through a synthesized entity wrapper; everything else is already engine-cached.
async function loadEntry(id) {
    const entry = activeRegistry().find(e => e.id === id);
    if (!entry) return false;
    if (!entry.engine && entry.objectType === PLAYER_TYPE) {
        const synth = synthesizePlayerEntity(entry.definition);
        await Cache([{ objectType: "entity", definition: synth }]);
        await Load({ id: synth.id });
    } else {
        await Load({ id });
    }
    return true;
}

function rememberLoaded(id) {
    session.lastId = id;
    session.lastMode = mode;
    saveSession();
}

const autoRestoreEnabled = () => localStorage.getItem("sim_auto_restore") !== "false";

async function restoreSessionState() {
    if (session.lastId === null) return;
    setMode(session.lastMode);
    if (!(await loadEntry(session.lastId))) return;
    somethingLoaded = true;
    hideOverlay();
}

const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

function validateEntry(v) {
    const errors = [];
    if (!isObject(v)) {
        errors.push("Root must be a JSON object.");
        return errors;
    }
    if (typeof v.type !== "string") errors.push("type: must be a string.");
    if (typeof v.id !== "string" || v.id.trim() === "") errors.push("id: must be a non-empty string.");
    return errors;
}

function validateForMode(def) {
    if (mode === "player") return validatePlayerEntry(def);
    if (isObject(def) && def.type === PLAYER_TYPE) return [`This definition is tagged "${PLAYER_TYPE}". Switch to Player mode to load it.`];
    return validateEntry(def);
}

// Read parsed JSON as one Simulator definition, or else as an engine-format map of key -> definition.
function readDefinitions(parsed) {
    if (!isObject(parsed)) return { defs: [], errors: ["Root must be a JSON object."] };

    // Tag player drafts so they partition into Player mode and persist as players.
    const single = mode === "player" ? { ...parsed, type: PLAYER_TYPE } : parsed;
    const singleErrors = validateForMode(single);
    if (singleErrors.length === 0) return { defs: [single], errors: [] };

    const defs = [];
    const engineErrors = [];
    for (const [key, entry] of Object.entries(parsed)) {
        // Translation reads into the entry, so malformed input throws instead of failing validation.
        try {
            const def = fromEngineEntry(key, entry, mode);
            validateForMode(def).forEach(e => engineErrors.push(`${key}: ${e}`));
            defs.push(def);
        }
        catch (e) { engineErrors.push(`${key}: ${e.message}`); }
    }
    if (defs.length === 0 && engineErrors.length === 0) engineErrors.push("no entries.");
    if (engineErrors.length === 0) return { defs, errors: [] };

    return { defs: [], errors: ["As a single definition:", ...singleErrors, "", "As an engine collection:", ...engineErrors] };
}

// Read, then cache every definition so engine validation runs. Returns null and shows the errors on failure.
async function acceptDefinitions(parsed) {
    const { defs, errors } = readDefinitions(parsed);
    if (errors.length > 0) {
        setError(errors.join("\n"));
        return null;
    }

    const cacheErrors = [];
    for (const def of defs) {
        const entry = def.type === PLAYER_TYPE ? { objectType: "entity", definition: synthesizePlayerEntity(def) } : { objectType: def.type, definition: def };
        (await cacheWithCapture([entry])).forEach(e => cacheErrors.push(`${def.id}: ${e}`));
    }
    if (cacheErrors.length > 0) {
        setError(cacheErrors.join("\n"));
        return null;
    }
    return defs;
}

// ── Button handlers ───────────────────────────────────────────────────────────

async function handleLoad() {
    const id = selectEl.value;
    if (!id) return;
    if (!(await loadEntry(id))) return;
    rememberLoaded(id);
    somethingLoaded = true;
    hideOverlay();
}

function handleEdit() {
    const id = selectEl.value;
    if (!id) return;
    const entry = activeRegistry().find(e => e.id === id);
    if (!entry) return;
    textareaEl.value = JSON.stringify(entry.definition, null, 2);
    setError("");
}

async function handleLoadJson() {
    setError("");
    let parsed;
    try { parsed = JSON.parse(textareaEl.value); }
    catch (e) { setError(`JSON parse error: ${e.message}`); return; }

    const defs = await acceptDefinitions(parsed);
    if (defs === null) return;

    // Save every entry, load the first.
    const first = defs[0];
    await Load({ id: first.type === PLAYER_TYPE ? synthesizePlayerEntity(first).id : first.id });
    defs.forEach(persistCustom);
    finishJsonLoad(first.id);
}

async function importJson(parsed) {
    const defs = await acceptDefinitions(parsed);
    if (defs === null) return;

    for (const def of defs) {
        const i = imports.findIndex(d => d.id === def.id);
        if (i !== -1) imports[i] = def; else imports.push(def);
    }
    saveImports();
    rebuildRegistries();
    refreshDropdown();
    selectEl.value = defs[0].id;
    setStatus(`Imported ${defs.length} ${defs.length === 1 ? "entry" : "entries"}.`);
}

async function handleImportUrl() {
    setError("");
    let parsed;
    try { parsed = await (await fetch(urlInputEl.value)).json(); }
    catch (e) { setError(`Couldn't read JSON from URL: ${e.message}`); return; }
    await importJson(parsed);
}

async function handleImportFile() {
    setError("");
    const file = fileInputEl.files[0];
    fileInputEl.value = ""; // let the same file be picked again
    let parsed;
    try { parsed = JSON.parse(await file.text()); }
    catch (e) { setError(`JSON parse error: ${e.message}`); return; }
    await importJson(parsed);
}

function handleClearCache() {
    imports = [];
    localStorage.removeItem(importKey);
    rebuildRegistries();
    refreshDropdown();
    setStatus("Cleared imported entries.");
}

function finishJsonLoad(id) {
    refreshDropdown();
    selectEl.value = id;
    rememberLoaded(id);
    somethingLoaded = true;
    hideOverlay();
}

// Copy the current player character as a characters.json map entry ("id": {...}).
// Uses the textarea if it has content (validated first), else the selected entry.
async function handleCopyPlayer() {
    let def;
    if (textareaEl.value.trim()) {
        try { def = JSON.parse(textareaEl.value); }
        catch (e) { setError(`JSON parse error: ${e.message}`); return; }
        const validationErrors = validatePlayerEntry(def);
        if (validationErrors.length > 0) {
            setError(validationErrors.join("\n"));
            return;
        }
    } else {
        const entry = registries.player.find(e => e.id === selectEl.value);
        if (!entry) { setError("Select or paste a character first."); return; }
        def = entry.definition;
    }
    await navigator.clipboard.writeText(toCharactersJsonEntry(def));
    setStatus(`Copied "${def.id}" — paste into characters.json.`);
}

function handleClear() {
    Clear();
    somethingLoaded = false;
    showOverlay(true);
}

// ── Overlay builder ───────────────────────────────────────────────────────────

function buildOverlay() {
    // Root overlay
    overlayEl = document.createElement("div");
    overlayEl.id = "sim-overlay";
    overlayEl.style.display = "none";

    // Panel
    const panel = document.createElement("div");
    panel.className = "sim-panel";

    // Header row: auto-restore toggle on left, title on right
    const header = document.createElement("div");
    header.className = "sim-header";

    const toggleLabel = document.createElement("label");
    toggleLabel.className = "sim-toggle-label";

    autoRestoreToggle = document.createElement("input");
    autoRestoreToggle.type = "checkbox";
    autoRestoreToggle.checked = autoRestoreEnabled();
    autoRestoreToggle.addEventListener("change", () => {
        localStorage.setItem("sim_auto_restore", autoRestoreToggle.checked ? "true" : "false");
    });

    toggleLabel.appendChild(autoRestoreToggle);
    toggleLabel.appendChild(document.createTextNode(" Auto-restore session"));

    const titleEl = document.createElement("span");
    titleEl.className = "sim-title";
    titleEl.textContent = "Simulator";

    header.appendChild(toggleLabel);
    header.appendChild(titleEl);

    // Mode section
    const modeLabel = document.createElement("label");
    modeLabel.className = "sim-label";
    modeLabel.textContent = "Mode";

    modeSelectEl = document.createElement("select");
    [["entity", "Entity"], ["player", "Player (character)"], ["obstacle", "Obstacle"], ["terrain", "Terrain"]].forEach(([value, text]) => {
        const opt = document.createElement("option");
        opt.value = value;
        opt.textContent = text;
        modeSelectEl.appendChild(opt);
    });
    modeSelectEl.addEventListener("change", () => setMode(modeSelectEl.value));

    // Entity / Character section
    sectionLabelEl = document.createElement("label");
    sectionLabelEl.className = "sim-label";

    selectEl = document.createElement("select");

    const entityBtnRow = document.createElement("div");
    entityBtnRow.className = "sim-btn-row";

    const loadBtn = document.createElement("button");
    loadBtn.className = "sim-btn";
    loadBtn.textContent = "Load";
    loadBtn.addEventListener("click", handleLoad);

    const editBtn = document.createElement("button");
    editBtn.className = "sim-btn";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", handleEdit);

    entityBtnRow.appendChild(loadBtn);
    entityBtnRow.appendChild(editBtn);

    // Import section
    const importLabel = document.createElement("label");
    importLabel.className = "sim-label";
    importLabel.textContent = "Import";

    const importRow = document.createElement("div");
    importRow.className = "sim-btn-row";

    urlInputEl = document.createElement("input");
    urlInputEl.type = "text";
    urlInputEl.placeholder = "URL to a JSON file";
    urlInputEl.spellcheck = false;

    const urlBtn = document.createElement("button");
    urlBtn.className = "sim-btn";
    urlBtn.textContent = "From URL";
    urlBtn.addEventListener("click", handleImportUrl);

    fileInputEl = document.createElement("input");
    fileInputEl.type = "file";
    fileInputEl.accept = ".json,application/json";
    fileInputEl.style.display = "none";
    fileInputEl.addEventListener("change", handleImportFile);

    const fileBtn = document.createElement("button");
    fileBtn.className = "sim-btn";
    fileBtn.textContent = "From File";
    fileBtn.addEventListener("click", () => fileInputEl.click());

    importRow.appendChild(urlInputEl);
    importRow.appendChild(urlBtn);
    importRow.appendChild(fileBtn);
    importRow.appendChild(fileInputEl);

    // JSON section
    const jsonLabel = document.createElement("label");
    jsonLabel.className = "sim-label";
    jsonLabel.textContent = "JSON";

    textareaEl = document.createElement("textarea");
    textareaEl.spellcheck = false;

    const jsonBtnRow = document.createElement("div");
    jsonBtnRow.className = "sim-btn-row";

    const loadJsonBtn = document.createElement("button");
    loadJsonBtn.className = "sim-btn";
    loadJsonBtn.textContent = "Load JSON";
    loadJsonBtn.addEventListener("click", handleLoadJson);

    copyBtnEl = document.createElement("button");
    copyBtnEl.className = "sim-btn";
    copyBtnEl.textContent = "Copy Player JSON";
    copyBtnEl.addEventListener("click", handleCopyPlayer);

    jsonBtnRow.appendChild(loadJsonBtn);
    jsonBtnRow.appendChild(copyBtnEl);

    errorEl = document.createElement("div");
    errorEl.className = "sim-error";

    // Clear section
    const clearBtnRow = document.createElement("div");
    clearBtnRow.className = "sim-btn-row";

    const clearBtn = document.createElement("button");
    clearBtn.className = "sim-btn";
    clearBtn.textContent = "Clear";
    clearBtn.addEventListener("click", handleClear);

    const clearCacheBtn = document.createElement("button");
    clearCacheBtn.className = "sim-btn";
    clearCacheBtn.textContent = "Clear Cache";
    clearCacheBtn.addEventListener("click", handleClearCache);

    clearBtnRow.appendChild(clearBtn);
    clearBtnRow.appendChild(clearCacheBtn);

    // Assemble panel
    panel.appendChild(header);
    panel.appendChild(modeLabel);
    panel.appendChild(modeSelectEl);
    panel.appendChild(sectionLabelEl);
    panel.appendChild(selectEl);
    panel.appendChild(entityBtnRow);
    panel.appendChild(importLabel);
    panel.appendChild(importRow);
    panel.appendChild(jsonLabel);
    panel.appendChild(textareaEl);
    panel.appendChild(jsonBtnRow);
    panel.appendChild(errorEl);
    panel.appendChild(clearBtnRow);

    overlayEl.appendChild(panel);
    document.body.appendChild(overlayEl);

    applyModeUI();
}

function setError(msg) {
    errorEl.classList.remove("sim-error--ok");
    errorEl.textContent   = msg;
    errorEl.style.display = msg !== "" ? "block" : "none";
}

function setStatus(msg) {
    errorEl.classList.add("sim-error--ok");
    errorEl.textContent   = msg;
    errorEl.style.display = "block";
}

// ── Init ──────────────────────────────────────────────────────────────────────

buildOverlay();
setError("");

document.addEventListener("pointerlockchange", () => {
    if (ENGINE.Input.Pointer.IsLocked() && !somethingLoaded) ENGINE.Input.Pointer.ReleaseLock();
});

// ── Engine event listeners ────────────────────────────────────────────────────

window.addEventListener("UI_REQUEST", async () => {
    await Start();
    showOverlay(false);
    if (autoRestoreEnabled()) await restoreSessionState();
});

window.addEventListener("SIMULATOR_EXITED", () => {
    somethingLoaded = false;
    showOverlay(false);
    setTimeout(async () => {
        await Start();
    }, 50);
});
