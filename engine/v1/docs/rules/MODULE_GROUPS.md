# Module Groups

The engine is organized into module groups, each with a defined responsibility and set of access rules. Every engine file belongs to at most exactly one group. These groupings dictate who can call whom and where logic should live.

---

## 1. `player/`

All scripts pertaining to the player character.

- **Called by**: Handlers.
- **Managed by**: `Master.js` — the central coordinator for player state and lifecycle.
- **Contains**: Player state management, movement logic, abilities, animation, model synchronization.
- **Does not**: Manage its own update loop. Handlers call into the player pipeline at the appropriate time.

---

## 2. `physics/`

All logic belonging to the physics pipeline.

- **Called by**: `handlers/game/Level.js` — the level orchestrator calls `physics/Master.js` directly each frame.
- **Contains**: Gravity, collision detection, alignment correction, buoyancy, resistance, water currents.
- **Does not**: Read input, manage state, or drive its own update loop. It receives state and returns results.

---

## 3. `math/`

All math helper functions needed by multiple files.

- **Can be accessed**: Anywhere at will — no restrictions on who imports from `math/`.
- **May import/export**: Anywhere at will — math is a global helper layer on par with `core/`.
- **Contains**: Vector operations, unit conversion helpers (`CNUtoWorldUnit`, `DegreesToRadians`), interpolation functions (`Lerp`, `SmoothStep`), clamping (`Clamp`), number parsing (`ToNumber`), geometry (triangles, boxes, colliders from boxes, polygon splitting), collision math (narrowphase contacts, triangle grids, sweeps, rays), force math, curve utilities.
- **Does not**: Hold state of its own, or use `Unit`/`UnitVector3`. Math stays stateless even when it imports shared engine primitives or constants. It may change data passed into it, such as a caller-owned scratch buffer. Math takes and returns plain numbers and `{x, y, z}` vectors, so games can call it.
- **`Utilities.js` has no subject.** It holds only helpers that work on any data: unit conversion, number handling, interpolation, generic picks. A helper about a specific kind of data goes in that data's module: shapes, meshes and their triangles in `Geometry.js`, vectors in `Vector3.js`. Never park a specific helper in `Utilities.js` because it has no obvious home. Find or ask for its home.
- **Note**: `Unit` and `UnitVector3` are defined in `Utilities.js` only as engine-private convenience. They are engine-exclusive: games never receive them, and using them anywhere else in `math/` breaks statelessness. The one exception is `CloneTransform` in `Vector3.js`, which checks `instanceof UnitVector3` so a transform clone keeps engine vectors instanced and game vectors plain. Transforms cross most module groups and the ENGINE API, so it has to take both.

---

## 4. `handlers/`

State managers. These orchestrate the behaviours of other module groups.

- **Role**: Most pipelines start here. Handlers manage the lifecycle and update flow of their respective systems.
- **Contains**: Level handler, renderer, sound handler, UI handler, controls handler, cutscene handler, entity animation handler, entity behaviour handlers, performance flags, the Simulator, texture animation.
- **Calls into**: `camera/`, `player/`, `physics/`, `builder/`, `cutscene/`, `math/`, `core/`.
- **Does not**: Implement low-level logic directly. Handlers delegate to the appropriate module group and coordinate results.

### Sub-structure

- `handlers/game/` — Handlers specific to in-game (level) state: `Level.js`, `Enemy.js`, `Collectible.js`, `Animation.js`, `Boss.js`, `Performance.js`, `Texture.js`, `Simulator.js`.
- `handlers/menu/` — Handlers for menu state: `Credits.js`, `LoadScreen.js`, `Splash.js`.
- `handlers/utilities/` — Handler utilities: `Shaders.js`.
- `handlers/` (root) — Cross-cutting handlers: `Render.js`, `Sound.js`, `UI.js`, `Controls.js`, `Cutscene.js`.

---

## 5. `cutscene/`

All logic belonging to the cutscene pipeline.

- **Called by**: Cutscene handler (`handlers/Cutscene.js`).
- **Contains**: Scene sequencing, actor management, animation scripting, audio synchronization.
- **Does not**: Manage its own lifecycle. The cutscene handler drives playback and coordinates with other systems.

---

## 6. `core/`

Anything of critical importance to the functionality of the engine.

- **Role**: Foundation layer. Everything else depends on `core/`, but `core/` should minimize dependencies on other groups.
- **Contains**:
  - **Configs** — `config.js`: Runtime configuration values.
  - **Debug switches** — Declared in config and exposed through ini.
  - **Custom Event API** — `meta.js:SendEvent`: Engine-to-game communication.
  - **Custom Logging API** — `meta.js:Log`: Centralized, channel-aware logging.
  - **Helper functions** — `meta.js`: Cursor control, pointer lock, session storage, wait utilities.
  - **Payload validation** — `validate.js`: Structural validation of incoming game payloads.
  - **Data normalization** — `normalize.js`: Unit instancing of raw payload values.
  - **Engine API initialization & export** — `ini.js`: Bootstraps the engine and returns the public API surface.
- **Does not**: Contain game-specific logic, rendering code, or physics calculations.

---

## 7. `builder/`

All logic for building anything visuals-related.

- **Called by**: Handlers.
- **Contains**: Mesh construction (`NewObject.js`), primitive shape geometry (`NewPrimitive.js`), entity building (`NewEntity.js`), obstacle building (`NewObstacle.js`), scatter/detail generation (`NewScatter.js`), particle group generation (`NewParticles.js`), texture/material management (`NewTexture.js`), level assembly (`NewLevel.js`), UI building (`NewUI.js`), and level build sub-processes that derive data without building meshes (`subProcesses/`: `Occlusion.js`, `Chunks.js`, `Loops.js`).
- **The rendering pipeline depends on these** — builders produce the mesh and scene data that the renderer consumes.
- **Does not**: Manage state or drive update loops. Builders are called, produce output, and return.

---

## 8. `camera/`

The level camera.

- **Called by**: Handlers — `handlers/game/Level.js` and `Simulator.js` drive it each frame, `handlers/Controls.js` routes camera input to it. `core/ini.js` exposes `Master.js`'s `CameraAPI` as `ENGINE.Level.Camera`.
- **Managed by**: `Master.js` — picks the active mode from the level's camera set each frame, then places it.
- **Contains**: Situation detection (loops, slopes, speed), camera sets and modes (`Sets.js`, `sets.json`, `Modes.js`), camera triggers, blocker detection, and the `modeData` that tells Movement how input executes.
- **Calls into**: `physics/`, `player/`, `math/`, `core/`.
- **Does not**: Import handlers, manage its own update loop, or move the player. Movement reads its output through an argument; nothing in `player/` or `physics/` imports `camera/`.

---

## Dependency Direction

```
core/          ← shared foundation layer
math/          ← shared helper layer
  ↑
physics/       ← called by handlers
player/        ← called by handlers
cutscene/      ← called by handlers
builder/       ← called by handlers
camera/        ← called by handlers
  ↑
handlers/      ← top-level orchestrators
```

Most dependencies flow upward through these shared layers. `core/` and `math/` may be used across the engine as needed. `handlers/` still sits at the top and coordinates everything below.

Modules within the same tier may import from each other freely. The one-directional restriction applies only across tier boundaries — lower tiers must not import from higher tiers.

### Approved Exception: `core/normalize.js`

- `core/normalize.js` may import static template JSON from `builder/templates/` strictly for payload canonicalization at the boundary.
- This exception applies only to normalization-time lookups of allowed IDs/defaults.
- `core/normalize.js` must not call builder runtime functions or depend on builder execution flow.
- This exception does not apply to any other `core/` module, with one exception: `core/validate.js` and `core/normalize.js` may both import the static `camera/sets.json` catalogue to check `level.camera` and camera triggers. The same limits apply: lookups of allowed names only, never camera runtime functions.

### Restricted Consumer: `core/normalize.js`

The rule above governs what `normalize.js` may import. This one governs who may import *it*.

- `core/normalize.js` functions may only be called by `core/validate.js`. Normalization is a boundary step, and routing every caller through validation is what keeps it one.
- **Single exception:** `NormalizeImage` may be imported by any module. Bitmap creation is required to preload image assets, which cannot wait for the payload boundary.
- No other `normalize.js` export may be imported outside `core/`.
- A module needing normalized data takes it from the validated payload, never by calling `normalize.js` itself.

---

### Nested Directories

Nested directories belong to their parent module group by default. `builder/templates/` is part of `builder/`. A sub-directory is only a separate module group if it is explicitly declared as one in this document.

---

## Placement Rule

When adding new code, ask:

1. Is it a pure math or conversion utility? → `math/`
2. Is it about validating, configuring, or initializing the engine? → `core/`
3. Is it about constructing visual/mesh data? → `builder/`
4. Is it about the player character? → `player/`
5. Is it about physical forces or collision? → `physics/`
6. Is it about cutscene sequencing? → `cutscene/`
7. Is it about the level camera — its modes, placement, or how it shapes input? → `camera/`
8. Is it about anything else? → probably `handlers/`

---

## testGame/

`engine/v1/testGame/` is not an engine module. It is a game stored inside the engine directory for testing and showcase purposes. It is exempt from all module group rules. Its only constraint is the game communication contract: it may interact with the engine exclusively through the `ENGINE` API exposed by `ini.js` and `Bootup.js`.
