# camera/ — Level Camera

## Responsibility
Runs the in-level camera. Each frame it detects the player's situation, maps it through the level's camera **set** to a **mode**, and decides how movement input executes, which it publishes as `cameraState.modeData`. After physics it aims and places the camera and writes the view vectors `Render.js` reads. The camera runs **before** movement: Movement consumes the camera's output, never the other way round. Games steer it through `ENGINE.Level.Camera`.

## Files
- `Master.js` — Orchestrator. Exports `InitializeCameraState(sceneGraph, payloadMeta, target, simulating)`, `PrepareCamera(sceneGraph, deltaSeconds, target, simulating)`, `UpdateCamera(sceneGraph, deltaSeconds, target, simulating)`, `HandleCameraInput(event)`, `FrameCamera({ distance, heightOffset })` (the Simulator's framing) and `CameraAPI`. Module-level stores: `loop` (the loop the player is running), `triggers` (the forced mode with its own addons and setup, plus the `inside`/`entered`/`fired` id sets), `ground` (the ramp check cached per ground surface id), `blend` (the mode-switch easing) and `frame`, the context object every mode is constructed with. `frame.mode` holds the live mode instance.

  **Prepare (before movement).** In order: `readCameraTriggers` acts on newly entered `playerState.activeTriggers` of `type: "camera"` (it is the first reader of that list). `payload.mode` forces a mode along with the payload's `addons` and `setup`, and `"release"` clears the force; `activateOnce` triggers fire once. `speedShare` is the tangent speed over `maxSpeed`, clamped 0–1. `detectSituation` runs `trackLoop` and returns, highest priority first, `smallLoop`/`largeLoop`, then `slope`, then `fastMovement`/`slowMovement` (`speedShare >= Modes.Triggers.FastSpeedFraction`).
  - **Loops.** A loop is active when its radius is set. It counts as small when `loop.radius < LargeLoopScale × PlayerHeight` and the player is within 2 radii of `loop.center`; any other active loop counts as large.
  - **Slopes.** `slope` means `physics.grounded` with `physics.correction.alignedUp` tilted past the medium's `MaxAngleDelta.Ground`. The ramp check is cached per `physics.lastFrame.groundSurfaceId`, and an obstacle part is looked up through its group.
  - **Small loop surfaces.** `frame.onSmallLoop` is set when the ground surface's precomputed loop radius (`sceneGraph.surfaces.loops[medium]`, a `Map` id → radius built by `builder/subProcesses/Loops.js`) is below that same threshold, **and** the slope's tilt axis (`cross(world up, alignedUp)`) runs along a tube's centerline (`alongTube`). So a tube's walls don't roll, while a bend along its length rolls like any slope.
  - **Tube centerlines.** `alongTube(sceneGraph, surfaceId, position, axis)` finds the nearest point on the surface's `sceneGraph.surfaces.tubes` lines and is true when `axis` lies within 45° of the centerline tangent there. A surface with no centerline (not a tube) always passes.
  - **Mode choice.** The set maps the situation to `setMode`. A custom set that leaves the situation unmapped keeps the running mode. The final mode is chosen in this order: debug `freeCamOverride` (`CONFIG.Debug.All && Debug.Levels.FreeCam`), then `simulating` → `orbitCam`, then a forced mode, then `setMode`.
  - **Addons and setup.** `modeParts(mode)` picks what the mode runs with. A forced mode uses the trigger's or switch's own addons and setup where given, then the set's addons and the level's `cameraConfig[mode]` setup. `manual` has no setup.
  - **Restarts.** Any change of mode, addons or setup runs `activateMode`, which builds a fresh `new CAMERA_MODES[mode](frame)` with `frame.lastMode` set to the previous mode. The mode's `prepare` then returns `cameraState.modeData`.

  **trackLoop.** Integrates the net turn of `alignedUp` about one axis while grounded on a loop surface.
  - **Tube bends.** `AzimuthTurnVector3` strips a tube's bend first and rotates the axis with it, so only the leftover tilt counts as loop travel.
  - **Turn accounting.** Crests and curving back subtract. The radius is `arc / arcTurn`. The axis follows the last half lap, and the center settles across the loop while keeping pace along the axis.
  - **Engage.** Needs all of: `Loops.Player.EnterCurve` of turn, a near-horizontal axis, `up.y` below its value at the run's start (climbing), travel within `EnterLean` of around the axis, and, on a tube, the axis along its centerline (`alongTube`). Only engagement is gated; a running loop isn't released on a centerline mismatch.
  - **Events.** Engaging sends `PLAYER_STATE { type: "loop", label: "engaged", objectType, id, position, velocity, axis, center, radius }`, and releasing an active loop sends the same event with `label: "released"` and a `reason`. Both need `"loop"` in the player's `customEvents.State`.
  - **Release.** `releaseLoop(playerState, reason)` sends the release event and resets the loop. The reasons are:
    - lost ground past contact grace;
    - left the loop surface;
    - surface speed below `0.5 × MinGripSpeed[medium] × maxSpeed`;
    - more than `ExitLeanGrace` radii travelled without progress;
    - net turn ≤ 0.

  **Update (after physics).**
  - **Per frame.** Sets `frame.follow = min(1, 15 × Body.LagStrength × dt)` and eases `frame.aimShare` toward 0.5 while looping, otherwise toward the mode's `aimHeight`. Then runs the mode's `update()`.
  - **Rig modes.** Only classes with `static rig = true` return a rig frame, which `placeOnRig` places:
    - **Target.** The target point is the mode's `aimPoint`, or the follow target's position while simulating.
    - **Arm distance.** `settleArm` shortens the arm for blockers when the mode lists the `blockerZoom` addon, and eases it back out after `Walls.ReturnDelayMs`.
    - **Pivot lag.** The pivot lerps toward the center by `follow`. A `holdArm` rig lengthens the arm so the lag never shortens it below the flat-ground equivalent.
    - **View vectors.** Built from the arm. The view's up flips past the top of the arm's pitch arc, using the rig's `tangent`.
  - **Every other mode** places itself in `update()`.
  - **Switch easing.** Every mode switch eases from the view on screen into the new mode's view over `CAMERA_TUNING.Modes.SwitchMs`, except at level start and while simulating. `blend.last` holds the old view and `blend.own` the mode's own one, which is restored before `prepare` so the mode never reads the eased view. `showBlend` eases position, aim direction, reach and up.
  - **Blockers.** With the `blockerFade` addon, `DetectBlockers(frame)` fills `cameraState.blockers` with the meshes between the camera and its target. Without it, or while simulating, the set is cleared. `Render.js` does the fading.

  **Level start.** The planes are cnu `Unit`s: `near` 0.1, `far` the sum of `world.dimensions` x + y + z. The opening view aims from `levelOpening.startPosition` at the world center. The field of view is read live from `CONFIG.Camera.Fov`. `cameraState` adds `activeSet`, `activeMode`, `situation`, `looping`, `modeData`, `blockers` (a `Set`), `aspect` (written by `Render.js` each frame) and `guides` (debug line pieces for trackCam's track and staticCam's nodes, drawn when `Debug.Levels.CameraGuides` is on).

  **CameraAPI** (`ENGINE.Level.Camera`), all in plain CNU vectors:
  - `Switch(mode, options)` forces a mode like a camera trigger does, with optional `addons` and `setup`; `"release"` clears the force. It runs through `ValidateRuntime.Camera`: an invalid call logs its errors and doesn't switch.
  - `SetPosition(position)` and `SetTarget(target)` feed `manual` mode.
  - `GetPosition()` and `GetDirection()` read the current view.
- `Modes.js` — The modes, one class each. Exports `CAMERA_MODES` (name → class), `DetectBlockers(frame)`, `ResetCameraModes(sceneGraph, levelBase)` and `SetManualView(key, point, activeMode)`.
  - **Class tree.** `cameraMode` (base: `addonOf`, `hasAddon`, `takeAim`, `modelFlip`, `aimPoint`, `settleArm`, `handleInput`) → `freeCam`, `manualCam`, `rigCam` → `orbitCam` and `chaseCam` → `sideCam`, and `placedCam` → `fixedCam`, `staticCam`, `trackCam`.
  - **Persisted state.** An instance lasts until the next switch or restart. What outlives it sits in one `persisted` object: `rigCam` (the arm shared by the rig modes: `up`, `direction`, `pivot`, distance and ranges), `freeCam` (saved views per level/stage key, settings, top speed) and `manualCam` (the game's position and target). `lookInput` is shared by every mode.
  - **modeData.** Every `prepare` returns `{ control, basis, limits, … }`. `limits` is `{ axes, edges }`: the player axes to hold and the screen edges to press them back from. Both are empty for every mode except fixedCam. Physics applies them.
  - **Look input.** `lookInput` holds mouse and arrow look plus `wheelNotches`, this frame's wheel notches (+1 per event scrolled in, −1 out). The rig modes apply the whole count as zoom (`distance −= wheelNotches × CONFIG.Camera.ZoomStep`, within the mode's distance range), then look. Sensitivity is read live from `CONFIG.Camera.Sensitivity`: `Mouse × 0.0024` degrees per pixel and `Keyboard × 2 × dt` degrees for the arrows.
  - **rigCam.** The constructor loads the mode's setup into the shared arm, keeping the zoom ratio, so a switch between rig modes carries the arm over. `takeOverRig` seeds the arm at level start, or re-anchors it when the last mode wasn't a rig mode.
    - **Height.** `settlePitch(scale) = asin(heightOffset × scale / distance.default)` seats the camera the setup's `heightOffset` above the aim point. `pitchWindow` turns `pitchLimit {top, bottom}` into a window around the settle pitch. A side above 90 is open, and both open lets the pitch wrap.
    - **Aim and flip.** `aimPoint` is the target's body center offset along the arm's up by `PlayerHeight × (aimShare − 0.5) × modelFlip`. `modelFlip` is the shown model's up dotted with the arm's up: 1 upright, −1 upside down, forced to 1 on ramps. The shown model's up comes from the animation `modelPose.rotation`, or from the body rotation when Animations is `"Disabled"`. Because a rolled camera shares the model's up, the flip stays near 1 wherever the camera rolls.
  - **orbitCam.** A plain manual orbit in yaw and pitch degrees, moved only by look input within the pitch window. It stays upright, has no loop handling, and eases the arm onto the orbit at `follow`. At level start it opens **behind the target's facing** (`yaw = atan2(−facing.x, −facing.z)`), so a level sets the opening view through the player's `rootTransform.rotation`. Taking over mid-level, its angles come from the arm. `prepare` returns `{ control: "carried", basis: { forward: camera forward }, yaw }`. `setFraming` (reached through `FrameCamera`) scales the zoom range with the new distance and resets the pitch to the new settle pitch.
  - **chaseCam / sideCam.** One code path. sideCam trails 90° off the facing, on the side nearest the arm (`pickSide`). Both trail the facing with `TrailStrength`, ramped in over `FollowRampMs`, and scaled by √speedShare while moving. Returning from a loop, they trail the facing held at the loop's exit at full strength, until within 5° or look input cancels.
    - **Look freedom.** Look yaw is free when standing and narrows to `MaxNarrowedYaw` at top speed (`chaseFreedom`); `stiffen` resists look toward the limit.
    - **Roll.** The rig rolls toward `alignedUp` when looping, and on any grounded incline past `FlatSnapDegrees` except a small loop's surface. Addons can exclude it: `noLoopRoll`, `noSlopeRoll`, `noRampRoll` (ramps only).
    - **Settle pitch.** Scaled by cos(roll) outside loops and by `modelFlip`. It updates only once look input has settled (`Look.ReturnDelayMs`).
    - **Large loops** lengthen the arm by `LargeLoopZoom`.
    - **loopCam addon.** In an active loop the camera goes upright, eases onto the nearer end of the loop axis and orbits `loop.center`. Its distance is fitted from `TightFraming × radius / sin(fov/2)`, zoomed toward `SpeedZoom` by the speed the player will have at the loop's bottom. Only the center ray is checked for obstruction.
    - **modeData.** `prepare` returns `{ control: "free", basis }`, where the basis is always the live camera-behind view, including while returning from a loop. With the `loopControls` addon, in an active loop or on a slope, it returns `{ control: "loopLock", axis, view, coastGravityScale: Loops.CoastGravity, basis }` instead. The axis is the loop axis, or the slope's fall line.
  - **placedCam.** The base of the modes the level places. It eases the point it watches, applies `blockerZoom` by pulling the view toward the target, and steers `"free"` by **held keys**: the basis is taken from the view when the movement keys change and kept while the same keys stay held, so a turning camera never turns the player. Look input is ignored.
  - **fixedCam.** Locked framing from `distance`, `heightOffset` and `modeOptions.angle`, following the target and steering by the live view.
    - **Follow.** Sideways and depth follow the target directly. Up and down follow only once the target is within `Modes.Fixed.EdgeMargin` of the top or bottom of the screen, and never toward a clamped top or bottom.
    - **`modeOptions.lockAxes`** holds each listed player axis at its authored value, or at the target's value when the mode started (`limits.axes`).
    - **autoScroll addon.** Moves the view along `direction` at `speed`, with `follow` and a per-edge `clamp`. A clamped edge goes out in `limits.edges` as `{ id, point, normal }` (`leftEdge`, `rightEdge`, `topEdge`, `bottomEdge`). With locked axes it pushes straight along the screen's right or up minus those axes; without, along the tilted frustum side. Leaving through an open edge sends `PLAYER_STATE { type: "display", label: "leftView", objectType, id, position, edge }` when `customEvents.State` includes `"display"`.
  - **staticCam.** Stands at `modeOptions.position` and turns to watch the target. The `teleporting` addon adds `nodes`: the closest one wins, switching only once it is under 0.9× the current one's distance, and the camera slides between them at `Modes.Static.NodeSpeed`.
  - **trackCam.** Runs along `modeOptions.points`, with corners rounded by `smoothing`, looking at the target or along the authored aims (`aim: "target" | "authored"`). Its place on the track eases toward the target's closest spot. With the `cutscene` addon, `keytimesMs` times it from the mode's start instead, and it holds at the end.
  - **manualCam** (mode name `"manual"`). Shows the position and target the game set through `CameraAPI`, starting from the current view for whichever isn't set yet. Steers `"free"` by the live view.
  - **freeCam.** Debug flight, with its view persisted per level/stage key. Pitch is unlimited: right comes from yaw alone, so the view passes over the poles. Yaw input inverts while upside down, and Space/Shift move along the camera's up. Each wheel notch up raises its top speed by `modeOptions.speedStep`, within the `speed` range. Returns `{ control: "carried", basis, yaw }`.
  - **Blockers.** `checkCameraObstruction` shares one `BroadphaseCollectCandidates` call across a center ray plus four rays offset by the camera's radius (`armRays`). `surfaceHit` tests void-wall candidates with `RayDetailedBoundsIntersect` once the ray reaches their box, since the ray can start inside it, and discards hits flagged `inside` and host surface carved away by a void (`IsCutByVoid` against `HostVoids`). For `blockerZoom`, a hit pulls the arm in by `Body.Radius`, but never closer than the camera radius plus the target body's extent along the arm. For `blockerFade`, `DetectBlockers` collects every default-mode host hit, an obstacle's whole group, and the linings of their voids (indexed by `ResetCameraModes`).
- `Sets.js` — `ResolveCameraSet(cameraConfig)`. Starts from the built-in set, an empty one for `"custom"`, or one that runs `manual` throughout for `"manual"`, and layers the level's `situations` over it. A level mode object's non-null `addons` replaces the set's list for that mode.
- `sets.json` — Engine-authored catalogue: `modes`, `situations`, per-mode available `addons`, and built-in `sets`. `core/validate.js` and `core/normalize.js` import it to check `level.camera` (the approved static-JSON exception).

  | Mode | Available addons |
  |---|---|
  | orbitCam | blockerZoom, blockerFade |
  | chaseCam | noLoopRoll, noSlopeRoll, noRampRoll, blockerZoom, blockerFade |
  | sideCam | chaseCam's, plus loopControls, loopCam |
  | fixedCam | autoScroll, blockerZoom, blockerFade |
  | staticCam | teleporting, blockerZoom, blockerFade |
  | trackCam | cutscene, blockerZoom, blockerFade |
  | freeCam, manual | none |

  `carlCamSet` maps every situation to chaseCam except `smallLoop` → sideCam, with orbitCam `blockerZoom`, chaseCam `noRampRoll, blockerZoom` and sideCam `loopControls, loopCam, blockerZoom`. Addon lists are arrays of `{ id, ...options }`.

## Boundaries
**Called by:**
- `handlers/game/Level.js`: `InitializeCameraState`; `PrepareCamera` → `UpdatePlayer` → physics → … → `UpdateCamera`.
- `handlers/game/Simulator.js`: `PrepareCamera`/`UpdateCamera` with `simulating = true` and its follow target, plus `FrameCamera`.
- `handlers/Controls.js`: `HandleCameraInput`.
- `core/ini.js`: `CameraAPI`.
- `core/validate.js`/`normalize.js`: `sets.json` only.

**Calls into:** `core/` (config, meta, and `ValidateRuntime` for `Switch`); `physics/Collision.js` (`BroadphaseCollectCandidates`, `IsCutByVoid`, `HostVoids`); `physics/Correction.js` (`PoseAnchor`); `player/Master.js` (`PlayerHeight`, `GetPlayerInput`); `math/`.
**Does not:** Import `handlers/`; write player velocity or position (axis locks and screen edges go out as `modeData.limits` for physics to apply); read the Simulator's state (the Simulator passes `simulating` in).

## Invariants
- **Movement input runs through `cameraState.modeData`.** Its `control` is `"carried"`, `"free"` or `"loopLock"`, and it's rewritten every `PrepareCamera`. The camera never reads movement output to decide this frame's control.
- **`modeData.limits` is always present.** Physics reads it for the player every frame.
- **While simulating, the camera always runs plain orbitCam** with no situation detection, triggers, switch easing or blocker handling, and nothing it produces reaches Movement.
- **A forced mode holds until something releases it**: another camera trigger or `Camera.Switch`, whatever the situation.
- **Blocker handling is opt-in.** Without `blockerZoom` or `blockerFade` listed, a mode ignores walls between it and the target.
- **`aimPoint` and `modelFlip` read `target.display.animationRuntime.modelPose`, so the player's animation runtime must exist before camera init.** `handlers/game/Level.js` builds it with `EnsureAnimationRuntime` right after `InitializePlayer`, and teleports snap the pose rather than dropping the runtime.
- **Tuning lives in `CAMERA_TUNING` (core/config.js).** Easing base rates and functional guards are module constants, scaled by the `*Strength` multipliers. Framing is level payload, set per mode (`level.camera.<mode>`), not tuning.
