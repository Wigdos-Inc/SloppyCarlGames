// Initializes the Engine. Engages Startup Sequence and Preps relevant Engines Modules to become usable to the game.

// Prepares Modules for the game, which can then insert UI elements into handlers/UI.js


/* === IMPORTS === */
// Core diagnostics and logging support.

// Engine API function imports.
import { Log, AddLogChannel, LogAll, LogCache, Pointer, SendEvent, Wait, Cache, Cursor, ExitGame, STORAGE as Storage, DeepFreeze, AssignFields, JailbreakField, Capitalize } from "./meta.js";
import { CONFIG as Config, CONFIG_DEFAULTS } from "./config.js";
import { ApplyScreen, Clear as ClearUI, ConvertHTML } from "../handlers/UI.js";
import { Controls, StartInputRouter } from "../handlers/Controls.js";
import { Sfx, Voice, Music, StopAll, ApplyVolume } from "../handlers/Sound.js";
import { Build, Clear as ClearLevel, GetScene, Pause, Resume, SpawnParticles } from "../handlers/game/Level.js";
import { Start, Load, Cache as SimulatorCache, Clear, Exit, Download, GetModelState, GetFullState } from "../handlers/game/Simulator.js";
import { Play } from "../handlers/Cutscene.js";
import { SubmitSplashScreens } from "../handlers/menu/Splash.js";
import { PlayerAPI as Player } from "../player/Master.js";
import { CameraAPI as Camera } from "../camera/Master.js";
import { DegreesToRadians, RadiansToDegrees, CNUtoWorldUnit, WorldUnitToCNU, CNU_SCALE, Clamp, Clamp01 } from "../math/Utilities.js"
import { AddVector3, DivideVector3, DotVector3, MultiplyVector3, ScaleVector3, MinVector3, MaxVector3, CompareVector3, CloneTransform } from "../math/Vector3.js";
import { ComputeGravity, ComputeResistance, ComputeBuoyancy, ComputeFrameVelocity, ComputeSubmergence } from "../math/Forces.js";

// Boot-time engine template instancing (owns the blueprint/template JSON imports).
import { InstanceEngineTemplates } from "../builder/templates/Instance.js";

/* === INITIALIZATION === */
// Bootstraps engine subsystems and returns the public API.

// Each game gets a different save path for settings
const settingsKey = Storage.Keys.Settings + location.pathname;

function Initialize() {
  persistConfig(Storage.Local, "Volume", "Performance", "Camera", "Rendering");
  persistConfig(Storage.Session, "Debug");

  // Log startup checkpoints.
  Log("ENGINE", "Initializing Engine Core.", "log", "Startup");
  Log("ENGINE", "Initializing Diagnostics.", "log", "Startup");
  Log("ENGINE", "Initializing Logging System.", "log", "Startup");
  Log("ENGINE", "Initializing Event System.", "log", "Startup");
  Log("ENGINE", "Initializing Background Processes.", "log", "Startup");
  Log("ENGINE", "Initializing ENGINE API.", "log", "Startup");
  
  // Start global input routing.
  const Router = StartInputRouter();

  // Create, freeze and expose the engine public API surface.
  return DeepFreeze({
    Log, Config, Cache,
    Meta: {
      Logging: { LogAll, Cache: LogCache, AddChannel: AddLogChannel },
      ExitGame, SendEvent, Wait, Pointer, Storage, CNU_SCALE, DeepFreeze, AssignFields, Capitalize,
      Version: "0.36",
    },
    Controls,
    Input   : Object.freeze({ Router, StartInputRouter, Pointer, Cursor, }),
    Cutscene: { Play },
    Startup : { SubmitSplashScreens },
    UI      : { ApplyScreen, Clear: ClearUI, ConvertHTML },
    Audio   : { Sfx, Voice, Music, StopAll, ApplyVolume },
    Level   : { Build, Clear: ClearLevel, GetScene, Pause, Resume, SpawnParticles, Player, Camera },
    Math    : {
      Convert   : { DegreesToRadians, RadiansToDegrees, CNUtoWorldUnit, WorldUnitToCNU },
      Vector3   : {
        Add: AddVector3, Divide: DivideVector3, Multiply: MultiplyVector3, Scale: ScaleVector3,
        Dot: DotVector3, Min: MinVector3, Max: MaxVector3, Compare: CompareVector3,
      },
      Physics   : {
        Gravity: ComputeGravity, Resistance: ComputeResistance, Buoyancy: ComputeBuoyancy,
        FrameVelocity: ComputeFrameVelocity, Submergence: ComputeSubmergence,
      },
      Other     : { Clamp, Clamp01, CloneTransform }
    },
    Simulator : { Start, Load, Cache: SimulatorCache, Clear, Exit, Download, GetModelState, GetFullState },
    Blueprints: InstanceEngineTemplates().raw,
  }, ["Config", "Cache", "Input", "Startup"]);
}

// Restore the groups' saved fields and save later changes to them.
function persistConfig(store, ...groups) {
  const saved = store.get(settingsKey) ?? {};

  const persist = (group, defaults, path) => {
    for (const key in defaults) {
      const field = `${path}.${key}`;
      if (typeof defaults[key] === "object") {
        persist(group[key], defaults[key], field);
        continue;
      }

      // Keep a field's own get and set
      let value = group[key];
      const { get = () => value, set = (next) => value = next } = Object.getOwnPropertyDescriptor(group, key);

      // Note: JSON stores Infinity as null
      if (field in saved) set(saved[field] ?? Infinity);

      JailbreakField(group, key, get, (next) => {
        set(next);

        // Leave defaults out. Engine updates will still take effect
        next === defaults[key] ? delete saved[field] : saved[field] = next;
        store.set(settingsKey, saved);
      });
    }
  };

  for (const name of groups) persist(Config[name], CONFIG_DEFAULTS[name], name);
}

/* === EXPORTS === */
// Public initializer for Bootup.

export { Initialize };
