# Camera Modes (0.36, stages 2–5)

Temporary scoping document, started 2026-11-27. It follows [carlCamSet-scope.md](carlCamSet-scope.md). The design is settled. The setup shapes in §5 are *drafts*, to be reviewed one object at a time before stage 3.

0.36 adds three modes, turns obstruction handling into addons, and gives games manual camera control. The custom event rework that ships alongside it is in [custom-events-scope.md](../core/custom-events-scope.md).

---

## 1. Principles

- **No mode is trigger-only.** Every mode is reachable from a set. A mode reachable only through a trigger is badly implemented and must be fixed.
- **The engine supplies switches and events; the game decides outcomes.** The engine never kills the player, never releases a mode by itself, and never forces its own will on what the game wants.
- **Switching between modes always eases or interpolates.** The ease time is a feel constant in `CAMERA_TUNING`.
- **The camera never writes to the player or to physics.** Constraints a mode imposes (axis lock, screen edges) go out through `cameraState.modeData`, and player and physics apply them.

## 2. Payload: `level.camera`

`activeSet` is one of three values:
- **A built-in set's name.**
  - Built-in sets follow the sets of SCG-made games. `carlCamSet` is the only one for now.
  - A default set is planned for 0.36.1.
- **`"custom"`.** The level's situations, addons and per-mode setups make up the whole definition.
- **`"manual"`.** The game handles the camera (§7).

**Setups.**
- Each mode gets **one** default setup per level: `level.camera.fixedCam`, `level.camera.staticCam` and `level.camera.trackCam`, the same way `level.camera.freeCam` works today.
- These are the defaults for how the camera acts in common situations. Anything more specific comes from a trigger.

**Addons.**
- A level's `addons` for a mode **replaces** the set's addon list for that mode, so a level can also remove an addon. Addons are objects with an `id` (§5).
- This fixes [ResolveCameraSet](engine/v1/camera/Sets.js#L9), which ignores the level's addons on built-in sets today.

## 3. Camera triggers

A trigger has the same freedom as a set, focused on one mode. `payload.mode` is one of:
- **a mode**, optionally with its own `addons` list and `setup`. These replace the mode's defaults while the trigger holds.
- **`"manual"`.**
- **`"release"`**, which returns to the set.

Boundary work:
- [normalize.js](engine/v1/core/normalize.js#L1605) instances trigger payload vectors next to `start`/`end`.
- Each mode's setup is validated by its own schema, picked by `mode` (the discriminator). [validateTrigger](engine/v1/core/validate.js#L270) checks only `mode` today.

## 4. New modes

All three go in [CAMERA_MODES](engine/v1/camera/Modes.js#L723). None is a rig mode, so each places the camera itself, the way freeCam does. [takeOverRig](engine/v1/camera/Modes.js#L226) already rebuilds the arm when the camera hands back to a rig mode.

### fixedCam
- **Locked framing.** Height, distance and rotation are locked, and the camera follows the target as it moves.
- **Controls.** Camera-based (`control: "free"`). Because the rotation never changes, that basis never changes either.
- **2.5D axis lock.** This locks the *player's* axes, not the camera's.
  - The setup names the locked axes. Each one uses its authored value if present, otherwise the target's value when the mode starts.
  - Physics hardcodes the position on that axis each frame and zeroes velocity along it.
  - Physics reads the lock from `sceneGraph.cameraConfig.state.modeData`, so no new pipeline parameter is needed.
- **`autoScroll` addon.**
  - The camera scrolls in an authored direction at an authored speed.
  - Each screen edge has its own clamp switch.
  - Clamped edges enter physics as walls, and walls win. A wall pressing the target against a clamped edge is a squeeze.
  - Leaving through an open edge sends `PLAYER_STATE { type: "display", label: "leftView" }`. Nothing else happens.

### staticCam
- **Locked position.** The camera sits at a fixed point and turns to watch the target. The player can't control it.
- **`teleporting` addon.**
  - The camera has several nodes, and the one closest to the target wins.
  - A small hysteresis margin (a functional constant, inline) keeps it from flickering between two nodes.
  - The camera moves quickly from node to node instead of cutting.

### trackCam
- **Track.** The camera follows a fully authored track and never moves the target. The target's position decides where the camera sits on it.
  - The track is interpolated between the authored points, and its turns can be smoothed.
  - The target's position is projected onto the smoothed track. The search stays near last frame's spot, so a track that doubles back on itself doesn't jump between segments.
- **Aim.** The camera points at the target, or along the authored angles.
- **Controls.** Fully camera-based.
- **`cutscene` addon.**
  - A cutscene-like camera: it moves by authored timing instead of following the target. The timing starts when the mode activates.
  - Cutscenes will drive it later. It doesn't drive cutscenes, and has no authority over what a cutscene allows.
  - It never releases by itself.

### General addons

These are catalogued per mode in [sets.json](engine/v1/camera/sets.json).

- **`blockerZoom`** is today's wall pull-in:
  - It moves out of [placeOnRig](engine/v1/camera/Master.js#L413) into a step any mode can call. [checkCameraObstruction](engine/v1/camera/Master.js#L333) does the work today.
  - `carlCamSet` lists it for its modes. testGame's custom sets in `levels.json` opt in.
- **`blockerFade`:**
  - It uses the same camera-to-target ray query.
  - Terrain and obstacles that block it fade to translucent. Entities never fade.
- **Both on the same mode** passes validation, with a warning that they make each other redundant.

### Obstruction translucency rendering (`handlers/Render.js`)
- **Routing.** Translucent hosts go to the translucent pass. Today [collectRenderableMeshes](engine/v1/handlers/Render.js#L1231) sends terrain and obstacles to the opaque pass whatever their alpha.
- **The fade.** A `display.color` alpha override, the same way entity animation fades parts. The original value is restored afterwards.
- **Blockers.** Faded meshes drop out of [chooseBlockers](engine/v1/handlers/Render.js#L1769).
- **Verify before building:** that the translucent path draws everything a host carries (decals, void cuts, triplanar).
- **Already done:** occlusion culling never hides the player (0.35.10 follow-up in [hideOccluded](engine/v1/handlers/Render.js#L1810)).

## 5. Setup shapes (*drafts*)

Each object below gets its own review before stage 3.

**Shared pattern (reviewed 2026-11-30).** Every mode's setup has the same layout:
- The fields the arm modes already use (`distance`, `heightOffset`, `aimHeight`), wherever they apply to the mode.
- `modeOptions`: the mode's own options.
- `addons`: an array of objects, each with an `id` plus that addon's options. An addon with no options is just `{ "id": ... }`.

So the flat `modeAddons` lists, the set's `addons` and a trigger's `addons` list all take this array form. The top-level `distance`, `heightOffset`, `aimHeight` and `pitchLimit` move into each mode's object, and `freeCam`'s flight settings move into its `modeOptions`.

**fixedCam** (reviewed 2026-11-30)
```json
"fixedCam": {
  "distance": 12,
  "heightOffset": 4,
  "aimHeight": 1,
  "modeOptions": {
    "angle": { "yaw": 0, "pitch": -15 },
    "lockAxes": [{ "axis": "z" }, { "axis": "x", "value": 40 }]
  },
  "addons": [
    {
      "id": "autoScroll",
      "direction": { "x": 1, "y": 0, "z": 0 },
      "speed": 4,
      "clamp": { "left": true, "right": true, "top": false, "bottom": false },
      "follow": true
    },
    { "id": "blockerZoom" }
  ]
}
```
- `modeOptions.angle`: the locked view direction. With `distance`, it places the camera.
- `modeOptions.lockAxes`: a `value` is optional; without one, the target's value when the mode starts is locked.
- `autoScroll.follow`: whether the camera keeps following the target on the axes it isn't scrolling along.

**staticCam** (reviewed 2026-11-30)
```json
"staticCam": {
  "aimHeight": 1,
  "modeOptions": {
    "position": { "x": 0, "y": 10, "z": 0 }
  },
  "addons": [
    {
      "id": "teleporting",
      "nodes": [{ "x": 0, "y": 10, "z": 0 }, { "x": 30, "y": 8, "z": -12 }]
    },
    { "id": "blockerFade" }
  ]
}
```
- `aimHeight`: where on the target the camera looks. `distance` and `heightOffset` don't apply to a fixed point.
- `teleporting.nodes`: the closest node to the target wins. The hysteresis margin is an inline functional constant. The move speed between nodes is a `CAMERA_TUNING` feel constant.

**trackCam** (reviewed 2026-12-02)
```json
"trackCam": {
  "aimHeight": 1,
  "modeOptions": {
    "points": [
      { "position": { "x": 0, "y": 6, "z": 0 }, "angle": { "yaw": 0, "pitch": -10 } },
      { "position": { "x": 20, "y": 6, "z": 5 } }
    ],
    "smoothing": 0.5,
    "aim": "target"
  },
  "addons": [
    { "id": "cutscene", "keytimesMs": [0, 3000] },
    { "id": "blockerZoom" }
  ]
}
```
- `aimHeight`: used when `aim` is `"target"`. `distance` and `heightOffset` don't apply, since the track places the camera.
- `modeOptions.smoothing`: 0 keeps sharp corners, 1 fully rounds them.
- `modeOptions.aim`: `"target"` or `"authored"`. With `"authored"`, each point's `angle` is used; a point may leave it out under `"target"`.
- `cutscene.keytimesMs`: milliseconds from when the mode activates, one per point. Validation warns when the two lengths differ.

## 6. Controls and Movement

| Mode | `control` |
|---|---|
| fixedCam | `"free"` |
| trackCam | `"free"` |
| staticCam | `"free"` |
| manual | `"free"`, from the camera's view |

[UpdateMovement](engine/v1/player/Movement.js#L204) already handles `"free"`, and [viewForward](engine/v1/player/Movement.js#L123) already falls back to the camera's up when the camera looks straight down.

## 7. Manual

- **What the engine does.** It doesn't place the camera. It renders from whatever the game sets, and Movement steers by that view.
- **Ways in.**
  - `activeSet: "manual"` for a whole level.
  - A trigger with `mode: "manual"`.
  - `Camera.Switch`.
- **Game-facing API** in [ini.js](engine/v1/core/ini.js), under `ENGINE.Level.Camera`. All values are plain; games never receive `Unit`s.
  - `Switch(mode, { addons, setup })`: the same freedom as a trigger payload, so a mode, `"manual"` or `"release"`.
  - `SetPosition(vector)` and an aim setter.
  - `GetPosition()`: takes over today's `Level.GetCameraPosition`.
  - `GetDirection()`: the camera's forward. It replaces reading `GetActiveLevel().cameraConfig.state.forward`.
- **Open,** to settle before stage 5:
  - the aim setter's form (a target point or a direction);
  - whether roll and FOV are settable;
  - what the camera holds before the game's first write.

## 8. Deferred (decided)

- **staticCam and fixedCam control schemes:** whether held keys keep their meaning across a node move, and whether fixedCam should use locked directions. Both are second-pass material after playtesting.
- **A default built-in set:** 0.36.1.

## 9. Build stages

ED runs each stage, and each stage gets tested before the next one's go-ahead. Stage 1 is the custom event rework.

2. **Groundwork:**
   - set addon replacement;
   - per-mode setups;
   - trigger payload validation and instancing;
   - `blockerZoom` as an addon;
   - easing on every mode switch.
3. **The three new modes:**
   - fixedCam, with the axis lock and `autoScroll`;
   - staticCam, with `teleporting`;
   - trackCam, with `cutscene`.
4. **`blockerFade`.**
5. **Manual and the Camera API.**
