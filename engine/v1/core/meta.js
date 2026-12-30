// Actively tracks metadata and handles logging.

// Accessible to all files for logging and metadata accesibility for debugging, math, positioning, etc

/* === IMPORTS === */
// Engine configuration access.

import { StopAll } from "../handlers/Sound.js";
import { CONFIG } from "./config.js";

/* === STORAGE === */
// Reads and writes JSON in the browser's storage.

function accessStore(store) {
  return {
    get: (key)        => JSON.parse(store.getItem(key)),
    set: (key, value) => store.setItem(key, JSON.stringify(value)),
  };
}

// Note: Every game on a site shares Local. Clearing it would wipe them all.
const STORAGE = {
  Keys: {
    Cache       : "ENGINE_CACHE",
    SplashPlayed: "ENGINE_SPLASH_PLAYED",
    Settings    : "ENGINE_SETTINGS",
  },
  Local  : accessStore(localStorage),
  Session: { ...accessStore(sessionStorage), clear: () => sessionStorage.clear() },
};

/* === STATE === */
// Stored log history.

const logs = {
  all     : [],
  engine  : [],
  game    : [],
  controls: [],
  other   : [],
}

// Cache last known payloads for quick lookups.
const Cache = STORAGE.Session.get(STORAGE.Keys.Cache) ?? {
  UI: {
    lastPayload : null,
    screenID    : null,
    elementIndex: {},
    uiRuntime: {
      hoverOverMap: {},
      hoverOutMap : {},
      clickMap    : {},
      inputMap    : {},
      changeMap   : {},
      keyMap      : {},
    },
  },
  Level   : { lastPayload: null },
  Cutscene: { lastPayload: null },
}

const Wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

// Pointer lock controls for the level canvas.
const Pointer = {
  IsLocked   : () => Boolean(document.pointerLockElement),
  RequestLock: function(target) {
    const element = target || document.getElementById("engine-level-root-canvas") || document.body;
    element.requestPointerLock()?.catch(() => {});
    Log("ENGINE", "Pointer lock requested.", "log", "Meta")
    return true;
  },
  ReleaseLock: function() {
    if (!this.IsLocked()) return true;
	  document.exitPointerLock();
	  Log("ENGINE", "Pointer lock released.", "log", "Meta");
	  return true;
  },
};

// Make a word's first letter uppercase.
const Capitalize = (name) => name.charAt(0).toUpperCase() + name.slice(1);


/* === LOGGING === */

// Last entry per source and channel
const latestByChannel = new Map();

function shouldLog(source, channel, level) {
  // Is Logging allowed?
  const { All, Type, Source, Channel } = CONFIG.Debug.Logging;
  if (CONFIG.Debug.All !== true || All !== true) return false;

  // Is the Logging Type allowed?
  if (Type[Capitalize(level)] === false) return false;

  // Is the Logging Source allowed?
  if (Source[Capitalize(source.toLowerCase())] === false) return false;

  // Is the Logging Channel allowed?
  const [name, subChannel] = channel.split(".");
  const flag = Channel[Capitalize(name)];
  return subChannel === undefined ? flag : flag[subChannel];
}

function Log(source, message, level, channel) {
  // Normalize incoming log
  level  = level.toLowerCase();
  source = source.toUpperCase();

  // Invalid sources result in an error
  if (!/^[A-Z0-9_]+$/i.test(source)) {
    message = `Invalid log source "${source}". ${message}`;
    source  = "ENGINE";
    level   = "error";
  }

  let resolvedLevel;
  switch(level) {
    case "warn"   :
    case "warning": resolvedLevel = "warn";  break;
    case "error"  : resolvedLevel = "error"; break;
    default       : resolvedLevel = "log";   break;
  }

  const entry = {
    time   : new Date(Date.now()).toISOString().replace("T", " | "),
    level  : resolvedLevel,
    source : source,
    channel: channel || "All",
    message: message,
  };

  // Prevent duplicate logs
  const channelKey = `${entry.source}|${entry.channel}`;
  const recent     = entry.channel.startsWith("Controls") ? logs.controls.slice(-3) : [latestByChannel.get(channelKey)];
  if (recent.some((existing) => ["source", "channel", "level", "message"].every((key) => existing?.[key] === entry[key]))) return;

  // Log caching
  logs.all.push(entry);
  latestByChannel.set(channelKey, entry);
  if (entry.channel && entry.channel.startsWith("Controls")) logs.controls.push(entry);
  else if (entry.source === "ENGINE") logs.engine.push(entry);
  else if (entry.source === "GAME")   logs.game.push(entry);
  else                                logs.other.push(entry);

  // Unregistered channels block logging
  if (!(Capitalize(entry.channel.split(".")[0]) in CONFIG.Debug.Logging.Channel)) {
    Log("ENGINE", `Log channel "${entry.channel}" is not recognized. Add it with ENGINE.Meta.Logging.AddChannel("${entry.channel}").`, "error", "Meta");
    return;
  }

  // Skip console output when debug gating fails.
  if (!shouldLog(entry.source, entry.channel, entry.level)) return;

  const logger = console[resolvedLevel] || console.log;
  logger(
    `[${entry.time}] [${entry.source}] [${entry.channel}]`,
    entry.message
  );
}

// Replay all stored logs in order.
function LogAll() {
  logs.all.forEach((entry) => {
    const logger = console[entry.level] || console.log;
    logger(`[${entry.time}] [${entry.source}] [${entry.channel}]`, entry.message);
  });
}

// Adds an enabled log channel, capitalized like the engine's own.
function AddLogChannel(name) {
  const channel = Capitalize(name);
  CONFIG.Debug.Logging.Channel[channel] = true;
  Log("ENGINE", `Log channel "${channel}" added.`, "log", "Meta");
}

// Log the current cache snapshot.
function LogCache() {
  Log("ENGINE", "Cache snapshot:", "log", "Meta");
  Log("ENGINE", JSON.stringify(Cache, null, 2), "log", "Meta");
}

const Cursor = {
  currentState: "enabled",
  currentShape: "auto",

  changeState: function(state) {
    const resolvedState = state || "enabled";
    this.currentState = resolvedState;
    this.apply();
    Log("ENGINE", `Cursor state: ${resolvedState}`, "log", "Controls");
  },
  changeShape: function(shape) {
    const resolvedShape = shape || "auto";
    this.currentShape = resolvedShape;
    this.apply();
    Log("ENGINE", `Cursor shape: ${resolvedShape}`, "log", "Controls");
  },
  apply: function() {
    const hidden = this.currentState !== "enabled";
    const cursorValue = hidden ? "none" : this.currentShape;
    const pointerValue = hidden ? "none" : "auto";

    if (document.documentElement) {
      document.documentElement.style.cursor = cursorValue;
      document.documentElement.style.pointerEvents = pointerValue;
    }

    if (document.body) {
      document.body.style.cursor = cursorValue;
      document.body.style.pointerEvents = pointerValue;
    }

    const overlay = document.getElementById("engine-startup-overlay");
    if (overlay) {
      overlay.style.cursor = cursorValue;
      overlay.style.pointerEvents = pointerValue;
    }

    let styleTag = document.getElementById("engine-cursor-style");
    if (!styleTag) {
      styleTag = document.createElement("style");
      styleTag.id = "engine-cursor-style";
      document.head.appendChild(styleTag);
    }
    styleTag.textContent = hidden
      ? "html, body, #engine-startup-overlay { cursor: none !important; }"
      : "";
  },
};

function ExitGame() {
  Log("ENGINE", "Exit requested.", "log", "Meta");
  STORAGE.Session.clear();

  Cursor.changeState("hidden");
  document.body.style.background = "black";
  while (document.body.firstChild) document.body.removeChild(document.body.firstChild);
  StopAll();

  window.close();
}

// The CONFIG.CustomEvents group for each event name prefix.
const eventGroups = { PLAYER: "Entities", ENTITY: "Entities", OBSTACLE: "Obstacles", TERRAIN: "Terrain", TRIGGER: "Triggers" };

function SendEvent(eventName, payload = {}) {
  // Skip events the config switched off. Events without a flag always send.
  const [prefix, category = ""] = eventName.split("_");
  if (CONFIG.CustomEvents[eventGroups[prefix]]?.[Capitalize(category.toLowerCase())] === false) return;

  // Dispatch with payload as detail.
  if (eventName !== "USER_INPUT") Log(
    "ENGINE", 
    `Event: ${eventName}\n\nPayload:\n${JSON.stringify(payload).replaceAll(",", "\n")}`, 
    "log", 
    "Events"
  );
  window.dispatchEvent(new CustomEvent(eventName, { detail: payload }));
}

const EPSILON = 0.000001;
const ENTITY_TYPES = ["entity", "enemy", "npc", "collectible", "projectile"];

let EngineInitialized = false;
const SetEngineInitialized = () => EngineInitialized = true;

/* === FREEZING === */

// Recursive freezing of objects (with exclusions).
function DeepFreeze(object, exclusions = []) {
  const unfreezable = [EventTarget, Map, Set, WeakMap, WeakSet, Date, Promise, RegExp, ArrayBuffer];
  const freeze = (value) => {
    if (value === null || typeof value !== "object") return;
    if (value === globalThis || ArrayBuffer.isView(value) || unfreezable.some((type) => value instanceof type)) return;
    for (const key of Object.keys(value)) if (!exclusions.includes(key)) freeze(value[key]);
    Object.freeze(value);
  };
  freeze(object);
  return object;
}

// Populate a number of fields with "null"
const AssignFields = (value, ...fields) => Object.fromEntries(fields.map(key => [key, value]));

// Give a field its own get and set.
function JailbreakField(path, key, get, set, config = true, enumerate = true) {
  Object.defineProperty(path, key, { get, set, configurable: config, enumerable: enumerate });
}

/* === EXPORTS === */
// Public metadata API for engine modules.

export {
  DeepFreeze,
  EPSILON,
  ENTITY_TYPES,
  EngineInitialized,
  Log,
  LogAll,
  LogCache,
  AddLogChannel,
  SendEvent,
  Wait,
  Pointer,
  Cache,
  Cursor,
  ExitGame,
  STORAGE,
  SetEngineInitialized,
  AssignFields,
  JailbreakField,
  Capitalize,
};