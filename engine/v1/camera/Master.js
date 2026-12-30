// Picks the active camera mode and places the camera.

// Used by handlers/game/Level.js and Simulator.js to run the camera.
// Used by handlers/Controls.js for camera input.
// Used by core/ini.js to give the game camera control.
// Uses core/validate.js to check the game's camera switches.
// Uses camera/Sets.js to resolve the level's set.
// Uses camera/Modes.js for the modes.
// Uses player/Master.js to measure loops against the player's height.

import { CONFIG, CAMERA_TUNING } from "../core/config.js";
import { AssignFields, EPSILON, Log, SendEvent } from "../core/meta.js";
import { ValidateRuntime } from "../core/validate.js";
import {
	AddVector3,
	AngleBetweenVector3,
	AzimuthTurnVector3,
	CloneVector3,
	CrossVector3,
	DotVector3,
	LerpVector3,
	ResolveVector3Axis,
	RotateByEuler,
	RotateTowardVector3,
	ScaleVector3,
	SubtractVector3,
	ToVector3,
	TransportVector3,
	Vector3Distance,
	Vector3Length,
	ProjectOntoPlane,
	WORLD_NORMALS,
	Vector3Sq,
} from "../math/Vector3.js";
import { Clamp, DegreesToRadians, Lerp, SmoothStep, Unit, UnitVector3 } from "../math/Utilities.js";
import { PlayerHeight } from "../player/Master.js";
import { ResolveCameraSet } from "./Sets.js";
import { CAMERA_MODES, DetectBlockers, ResetCameraModes, SetManualView } from "./Modes.js";

// FreeCam takes over while debug mode allows it.
const freeCamOverride = () => CONFIG.Debug.All === true && CONFIG.Debug.Levels.FreeCam === true;

// Shapes the camera treats as ramps.
const rampShapes = new Set(["ramp-simple", "ramp-complex"]);

// Mode-shared loop progress tracking.
const loop = {
	running     : false,                                // Whether the player is tilting around a loop
	active      : false,                                // Whether the player counts as looping
	turned      : new Unit(0, "radians"),               // How far the player has tilted around the loop
	startUpY    : 1,                                    // How upright the player started (1 = flat ground)
	arc         : new Unit(0, "cnu"),                   // Distance travelled around the loop
	arcTurn     : new Unit(0, "radians"),               // How far the player tilted over the arc
	radius      : new Unit(0, "cnu"),                   // Estimated loop radius
	axis        : ToVector3(0),                         // Line the loop curves around, like a wheel's axle
	center      : new UnitVector3(0, 0, 0, "cnu"),      // Estimated loop center
	lastUp      : CloneVector3(WORLD_NORMALS.Up),       // The player's tilt last frame
	lastPosition: new UnitVector3(0, 0, 0, "cnu"),      // Last position that counted as loop travel
};

// The forced mode and the state of the camera triggers.
const triggers = {
	...AssignFields(null, "forced", "addons", "setup"),
	inside : new Set(),
	entered: new Set(),
	fired  : new Set(),
};

// Cached ramp check for the current ground surface.
const ground = { surfaceId: null, onRamp: false };

// Live context for the camera
const frame = {
	...AssignFields(null, "cameraState", "target", "sceneGraph", "set", "addons", "payloadMeta", "lastMode"),
	simulating  : false,                               // Whether the Simulator runs the camera
	setup       : null,                                // The active mode's setup. Null in manual mode
	mode        : null,                                // The running mode
	framing     : null,                                // The Simulator's initial
	loop,
	leftLoop    : false,                               // Whether a loop ended this frame
	speedShare  : 0,                                   // Surface speed as a share of top speed (0 to 1)
	onRamp      : false,
	onSmallLoop : false,                               // Whether the player stands on a small loop
	deltaSeconds: 0,
	follow      : 0,                                   // How far the camera catches up this frame (0 to 1)
	aimHeight   : 0,                                   // The active setup's look height, in character heights
	aimShare    : 0,                                   // The current look height, eased
};

// The set's mode for the current situation.
let setMode = null;

// The ease from one mode's view to the next.
const blend = {
	elapsed: Infinity,                                 // Seconds since the switch
	look   : null,                                     // Aim direction at the switch
	reach  : 0,                                        // Distance to the aim at the switch
	last   : { position: new UnitVector3(0, 0, 0, "cnu"), target: new UnitVector3(0, 0, 0, "cnu"), forward: null, right: null, up: null },
	own    : { position: new UnitVector3(0, 0, 0, "cnu"), target: new UnitVector3(0, 0, 0, "cnu"), forward: null, right: null, up: null },
};

// Tell the game when a loop engages or releases.
function sendLoopEvent(playerState, label, detail) {
	if (!playerState.customEvents.State.includes("loop")) return;
	SendEvent("PLAYER_STATE", {
		type      : "loop",
		label,
		objectType: playerState.type,
		id        : playerState.id,
		position  : CloneVector3(playerState.transform.position),
		velocity  : CloneVector3(playerState.velocity),
		...detail,
	});
}

// End the loop run.
function releaseLoop(playerState, reason) {
	if (loop.active) sendLoopEvent(playerState, "released", { reason });
	resetLoop();
}

// Clear the loop run's measurements.
function resetLoop() {
	loop.running       = false;
	loop.active        = false;
	loop.turned.value  = 0;
	loop.arc.value     = 0;
	loop.arcTurn.value = 0;
	loop.radius.value  = 0;
}

// Check whether the movement goes around the axis instead of along it
function travelsAround(velocity, axis, lean) {
	const along = DotVector3(velocity, axis);
	return Math.abs(along) < Vector3Length(SubtractVector3(velocity, ScaleVector3(axis, along))) * Math.tan(lean.toRadians());
}

// Check whether a tube runs along the axis (non-tubes always pass).
function alongTube(sceneGraph, surfaceId, position, axis) {
	const lines = sceneGraph.surfaces.tubes.get(surfaceId);
	if (lines === undefined) return true;

	// Find which way the tube runs near the player
	let closest = Infinity, tangent = null;
	for (const line of lines) for (let i = 0; i < line.length; i++) {
		const distance = Vector3Length(SubtractVector3(line[i], position));
		if (distance >= closest) continue;

		closest = distance;
		tangent = SubtractVector3(line[Math.min(i + 1, line.length - 1)], line[Math.max(i - 1, 0)]);
	}

	// Within 45° counts.
	return Math.abs(DotVector3(ResolveVector3Axis(tangent), axis)) >= Math.SQRT1_2;
}

// Track the player's progress around a loop each frame.
function trackLoop(playerState, sceneGraph) {
	const { Player, ExitLeanGrace } = CAMERA_TUNING.Loops;
	const { transform, physics: { medium, grounded, lastFrame, correction: { alignedUp, contactGrace } }, velocity, character } = playerState;

	// Separate the player's turning from their tilting.
	const bend = AzimuthTurnVector3(loop.lastUp, alignedUp);
	const bent = RotateByEuler(loop.lastUp, bend);
	if (loop.running) loop.axis = RotateByEuler(loop.axis, bend);

	const turn = AngleBetweenVector3(bent, alignedUp);
	const moved = SubtractVector3(transform.position, loop.lastPosition);

	// Ignore movement along the loop's axis
	const around = loop.running ? SubtractVector3(moved, ScaleVector3(loop.axis, DotVector3(moved, loop.axis))) : moved;
	const onLoop = grounded && sceneGraph.surfaces.loops[medium].has(lastFrame.groundSurfaceId);

	// Pick a reason to release the loop, or null to keep it.
	const release = !grounded && contactGrace <= EPSILON ? "lost ground" : grounded && !onLoop 
		? "left loop surface"
		: Vector3Length(ProjectOntoPlane(velocity, alignedUp)) < 0.5 * CONFIG.Physics.Correction.MinGripSpeed[medium] * character.meta.maxSpeed.value
			? "too slow to grip" 
			: loop.radius.value > 0 && Vector3Length(moved) > ExitLeanGrace * loop.radius.value ? "ran straight" : null;

	// Track whether this frame made loop progress
	let progressed = false;
	if (release) releaseLoop(playerState, release);
	else if (onLoop && turn > EPSILON) {
		const frameAxis = ResolveVector3Axis(CrossVector3(bent, alignedUp));
		if (!loop.running) {
			loop.running  = true;
			loop.axis     = frameAxis;
			loop.startUpY = loop.lastUp.y;
		}

		const along = DotVector3(SubtractVector3(alignedUp, bent), around) > 0 ? -turn : turn * DotVector3(frameAxis, loop.axis);

		// Estimate the loop's radius.
		if (along > 0 && loop.turned.value > 0) {
			loop.arc.value += Vector3Length(around);
			loop.arcTurn.value += along;
			loop.radius.value = loop.arc.value / loop.arcTurn.value;
		}

		// Move the loop's center along with the player.
		if (loop.active && along > 0) {
			const offset = SubtractVector3(AddVector3(transform.position, ScaleVector3(alignedUp, loop.radius.value)), loop.center);
			const axial  = ScaleVector3(loop.axis, DotVector3(offset, loop.axis));
			loop.center.set(AddVector3(loop.center, AddVector3(axial, ScaleVector3(SubtractVector3(offset, axial), Math.min(1, along / Math.PI)))));
		}

		// Ease the axis toward this frame's turn.
		if (along > 0) {
			loop.axis = ResolveVector3Axis(AddVector3(ScaleVector3(loop.axis, Math.min(loop.turned.value, Math.PI)), ScaleVector3(frameAxis, along)));
		}
		loop.turned.value += along;
		progressed = along > 0 && travelsAround(playerState.velocity, loop.axis, loop.active ? Player.ExitLean : Player.EnterLean);

		if (loop.turned.value <= 0) releaseLoop(playerState, "curved back or crested");
		else if (
			!loop.active &&
			loop.turned.value >= Player.EnterCurve.toRadians()
			&& Math.abs(loop.axis.y) < Math.SQRT1_2 && alignedUp.y < loop.startUpY
			&& travelsAround(playerState.velocity, loop.axis, Player.EnterLean)
			&& alongTube(sceneGraph, lastFrame.groundSurfaceId, transform.position, loop.axis)
		) {
			// Engage once the player has turned far enough around a loop.
			loop.center.set(AddVector3(transform.position, ScaleVector3(alignedUp, loop.radius.value)));
			loop.active = true;
			sendLoopEvent(playerState, "engaged", { axis: CloneVector3(loop.axis), center: CloneVector3(loop.center), radius: loop.radius.value });
		}
	}
	else if (loop.active) {
		loop.center.set(AddVector3(loop.center, ScaleVector3(loop.axis, DotVector3(SubtractVector3(transform.position, loop.center), loop.axis))));
	}

	loop.lastUp = CloneVector3(alignedUp);
	if (progressed || !loop.running) loop.lastPosition.set(transform.position);
}

function forceMode(mode, addons, setup) {
	triggers.forced = mode === "release" ? null : mode;
	triggers.addons = addons;
	triggers.setup  = setup;
}

const addonNames = (addons) => addons === null ? "" : ` [${addons.map((addon) => addon.id).join(", ")}]`;

// Pick a mode's addons and setup, a forced mode's own first.
function modeParts(mode) {
	const forced     = mode === triggers.forced, setAddons = frame.set.addons[mode];
	const levelSetup = mode === "manual" ? null : frame.sceneGraph.cameraConfig[mode];
	return {
		addons: forced ? triggers.addons ?? setAddons  : setAddons,
		setup : forced ? triggers.setup  ?? levelSetup : levelSetup,
	};
}

// Apply camera triggers when the player enters them.
function readCameraTriggers(playerState) {
	triggers.entered.clear();
	for (const item of playerState.activeTriggers) {
		if (item.trigger.type !== "camera") continue;

		const id = item.target.id;

		triggers.entered.add(id);
		if (triggers.inside.has(id) || triggers.fired.has(id)) continue;
		if (item.trigger.activateOnce) triggers.fired.add(id);

		const { mode, addons, setup } = item.trigger.payload;
		forceMode(mode, addons, setup);
		Log("ENGINE", `Camera trigger ${id}: ${mode}${addonNames(addons)}${setup === null ? "" : " with its own setup"}`, "log", "Level");
	}

	// Remember which triggers the player is inside.
	[triggers.inside, triggers.entered] = [triggers.entered, triggers.inside];
}

// Check whether a surface is a ramp.
function isRampSurface(sceneGraph, surfaceId) {
	const mesh = sceneGraph.terrain.entries.find((entry) => entry.id === surfaceId);
	if (mesh !== undefined) return rampShapes.has(mesh.primitive);

	// An obstacle counts when all its parts are ramps.
	const part = sceneGraph.obstacles.entries.find((entry) => entry.id === surfaceId);
	return part !== undefined && sceneGraph.obstacles.groups[part.meta.group].parts.every((other) => rampShapes.has(other.primitive));
}

// Measure speed along the surface as a share of top speed.
function surfaceSpeedShare(playerState) {
	const surfaceSpeed = Vector3Length(ProjectOntoPlane(playerState.velocity, playerState.physics.correction.alignedUp));
	return Clamp(surfaceSpeed / playerState.character.meta.maxSpeed.value, 0, 1);
}

// Pick the camera situation.
function detectSituation(playerState, sceneGraph) {
	const surfaceId = playerState.physics.lastFrame.groundSurfaceId;
	if (surfaceId !== ground.surfaceId) {
		ground.surfaceId = surfaceId;
		ground.onRamp = isRampSurface(sceneGraph, surfaceId);
	}
	frame.onRamp = ground.onRamp;

	trackLoop(playerState, sceneGraph);
	const largeLoopRadius = CAMERA_TUNING.Modes.Triggers.LargeLoopScale * PlayerHeight(playerState).value;

	// Check for a small loop, ignoring bent tubes.
	const tilt = ResolveVector3Axis(CrossVector3(WORLD_NORMALS.Up, playerState.physics.correction.alignedUp));
	const surfaceLoopRadius = sceneGraph.surfaces.loops[playerState.physics.medium].get(surfaceId);
	frame.onSmallLoop = (
		surfaceLoopRadius !== undefined && 
		surfaceLoopRadius.value < largeLoopRadius &&
		alongTube(sceneGraph, surfaceId, playerState.transform.position, tilt)
	);

	// Treat a small loop as large once the player strays from it.
	if (loop.active) {
		return (
			loop.radius.value > 0 &&
			loop.radius.value < largeLoopRadius &&
			Vector3Length(SubtractVector3(playerState.transform.position, loop.center)) <= 2 * loop.radius.value
		) ? "smallLoop" : "largeLoop";
	}

	// Pick slope on steep ground, otherwise pick by speed.
	const maxDelta = DegreesToRadians(CONFIG.Physics.Correction.MaxAngleDelta[playerState.physics.medium].Ground);
	return playerState.physics.grounded && AngleBetweenVector3(playerState.physics.correction.alignedUp, WORLD_NORMALS.Up) > maxDelta
		? "slope"
		: frame.speedShare >= CAMERA_TUNING.Modes.Triggers.FastSpeedFraction ? "fastMovement" : "slowMovement";
}

function copyView(into, view) {
	into.position.set(view.position);
	into.target.set(view.target);
	into.forward = view.forward;
	into.right   = view.right;
	into.up      = view.up;
}

// Check whether the camera is still easing into the active mode
const easing = () => blend.elapsed < CAMERA_TUNING.Modes.SwitchMs / 1000;

// Show the camera partway between the old view and the new.
function showBlend() {
	const { last, own } = blend, cameraState = frame.cameraState;
	copyView(own, cameraState);

	const share = SmoothStep(0, CAMERA_TUNING.Modes.SwitchMs / 1000, blend.elapsed);
	const turn  = (start, end) => RotateTowardVector3(start, end, AngleBetweenVector3(start, end) * share);

	// Ease the position and the aim.
	const modeLook = ResolveVector3Axis(SubtractVector3(own.target, own.position));
	const look     = turn(blend.look, modeLook);
	const reach    = Lerp(blend.reach, Vector3Distance(own.target, own.position), share);
	cameraState.position.set(LerpVector3(last.position, own.position, share));
	cameraState.target.set(AddVector3(cameraState.position, ScaleVector3(look, reach)));

	// Ease the screen's top along with the aim.
	const lastUp = TransportVector3(last.up, blend.look, look), modeUp = TransportVector3(own.up, modeLook, look);
	cameraState.up      = ResolveVector3Axis(ProjectOntoPlane(turn(lastUp, modeUp), look));
	cameraState.forward = turn(last.forward, own.forward);
	cameraState.right   = ResolveVector3Axis(CrossVector3(cameraState.forward, cameraState.up));
}

// Switch modes, starting the new one from the current camera.
function activateMode(mode) {
	frame.lastMode = frame.cameraState.activeMode;

	// Ease out of the current view.
	if (frame.lastMode !== null && !frame.simulating) {
		copyView(blend.last, frame.cameraState);
		blend.look    = ResolveVector3Axis(SubtractVector3(blend.last.target, blend.last.position));
		blend.reach   = Vector3Distance(blend.last.target, blend.last.position);
		blend.elapsed = 0;
	}

	// Keep the last mode's guides visible in freeCam.
	if (mode !== "freeCam") frame.cameraState.guides = [];
	frame.mode = new CAMERA_MODES[mode](frame);
	frame.cameraState.activeMode = mode;
	Log("ENGINE", `Camera mode activated: ${mode} (${frame.cameraState.situation})`, "log", "Level");
}

// Aim the opening camera at the world's center.
function resolveDefaultLevelCamera(sceneGraph) {
	const dim      = sceneGraph.world.dimensions;
	const target   = dim.clone().scale(0.5);
	const position = sceneGraph.cameraConfig.levelOpening.startPosition.clone();
	const forward  = ResolveVector3Axis(SubtractVector3(target, position));
	const right    = ResolveVector3Axis(CrossVector3(forward, WORLD_NORMALS.Up));
	const up       = ResolveVector3Axis(CrossVector3(right, forward));

	return {
		position, target, forward, right, up,
		near: new Unit(0.1, "cnu"),
		far : new Unit(dim.x + dim.y + dim.z, "cnu"),
	};
}

function placeOnRig({ runtime, aim, center, holdArm, tangent }) {
	const { cameraState, follow } = frame, { direction, up } = runtime;

	// Let the pivot lag behind the target.
	runtime.pivot.set(LerpVector3(runtime.pivot, center, follow));

	// Keep held arms from stretching with vertical lag.
	let reach = runtime.currentDistance.value;
	if (holdArm) {
		const lag       = SubtractVector3(center, runtime.pivot);
		const level     = ProjectOntoPlane(lag, up);
		const flatLag   = Vector3Length(level) > EPSILON ? ScaleVector3(ResolveVector3Axis(level), Vector3Length(lag)) : level;
		const flatReach = Vector3Length(SubtractVector3(ScaleVector3(direction, reach), flatLag));
		const along     = DotVector3(lag, direction);
		reach = along + Math.sqrt(Math.max(0, flatReach ** 2 - Vector3Sq(lag) + along ** 2));
	}
	cameraState.position.set(AddVector3(runtime.pivot, ScaleVector3(direction, reach)));

	// Build the view, upside down past the top of the arc.
	const look          = ResolveVector3Axis(SubtractVector3(aim, cameraState.position));
	const viewUp        = DotVector3(ProjectOntoPlane(up, look), tangent) < 0 ? ScaleVector3(up, -1) : up;
	cameraState.forward = ScaleVector3(direction, -1);
	cameraState.right   = ResolveVector3Axis(CrossVector3(cameraState.forward, viewUp));
	cameraState.up      = ResolveVector3Axis(ProjectOntoPlane(viewUp, look));
	cameraState.target.set(aim);
}

// Build the level's camera state
function InitializeCameraState(sceneGraph, payloadMeta, target, simulating) {
	resetLoop();

	loop.lastUp     = CloneVector3(target === null ? WORLD_NORMALS.Up : target.physics.correction.alignedUp);
	triggers.forced = null;
	triggers.addons = null;
	triggers.setup  = null;

	triggers.inside.clear();
	triggers.fired.clear();

	ground.surfaceId = null;
	ground.onRamp    = false;
	blend.elapsed    = Infinity;

	const levelBase   = resolveDefaultLevelCamera(sceneGraph);
	const cameraState = {
		...levelBase, 
		...AssignFields(null, "activeSet", "activeMode", "looping", "modeData"),
		situation: "slowMovement",
		blockers : new Set(),
		aspect   : window.innerWidth / window.innerHeight,
		guides   : [],                                                                     // Debug lines of the active mode's track or nodes
	};
	frame.set             = ResolveCameraSet(sceneGraph.cameraConfig);
	frame.payloadMeta     = payloadMeta;
	frame.cameraState     = cameraState;
	frame.target          = target;
	frame.sceneGraph      = sceneGraph;
	frame.simulating      = simulating;
	frame.framing         = null;
	frame.leftLoop        = false;
	frame.speedShare      = 0;
	frame.onRamp          = false;
	cameraState.activeSet = frame.set.name;
	setMode               = frame.set.situations.slowMovement;

	ResetCameraModes(sceneGraph, levelBase);
	const mode   = freeCamOverride() ? "freeCam" : simulating ? "orbitCam" : setMode;
	const parts  = modeParts(mode);
	frame.addons = parts.addons;
	frame.setup  = parts.setup;
	activateMode(mode);

	return cameraState;
}

/**
 * Pick the camera mode and read look input before movement.
 * @param {object} target — the player state, or the Simulator's follow target while simulating.
 */
function PrepareCamera(sceneGraph, deltaSeconds, target, simulating) {
	const cameraState = frame.cameraState, wasLooping = cameraState.looping;
	frame.target       = target;
	frame.sceneGraph   = sceneGraph;
	frame.simulating   = simulating;
	frame.deltaSeconds = deltaSeconds;
	if (!simulating) {
		readCameraTriggers(target);
		frame.speedShare      = surfaceSpeedShare(target);
		cameraState.situation = detectSituation(target, sceneGraph);
		cameraState.looping   = cameraState.situation === "smallLoop" || cameraState.situation === "largeLoop";
	}
	frame.leftLoop = wasLooping && !cameraState.looping;

	// Keep the running mode when the set skips this situation.
	if (cameraState.situation in frame.set.situations) setMode = frame.set.situations[cameraState.situation];
	const mode = freeCamOverride() ? "freeCam" : simulating ? "orbitCam" : triggers.forced ?? setMode;

	// Check whether the mode, its addons or its setup changed.
	const { addons, setup } = modeParts(mode);
	const changed = mode !== cameraState.activeMode || addons !== frame.addons || setup !== frame.setup;
	frame.addons  = addons;
	frame.setup   = setup;

	// Restart the mode on any change, or give an easing mode its own view back.
	if (changed)       activateMode(mode);
	else if (easing()) copyView(cameraState, blend.own);
	cameraState.modeData = frame.mode.prepare();
}

function UpdateCamera(sceneGraph, deltaSeconds, target, simulating) {
	frame.target       = target;
	frame.sceneGraph   = sceneGraph;
	frame.simulating   = simulating;
	frame.deltaSeconds = deltaSeconds;
	frame.follow       = Math.min(1, 15 * CAMERA_TUNING.Body.LagStrength * deltaSeconds);
	if (!simulating) frame.speedShare = surfaceSpeedShare(target);

	frame.aimShare = Lerp(frame.aimShare, frame.cameraState.looping ? 0.5 : frame.aimHeight, frame.follow);

	// Run the mode and place the camera on a rig mode's arm
	frame.mode.constructor.rig ? placeOnRig(frame.mode.update()) : frame.mode.update();

	// Show the eased view during a switch.
	blend.elapsed += deltaSeconds;
	if (easing()) showBlend();

	// Find what hides the target with blockerFade
	frame.addons.some((addon) => addon.id === "blockerFade") && !simulating ? DetectBlockers(frame) : frame.cameraState.blockers.clear();
}

// Pass camera input to the active mode.
const HandleCameraInput = (event) => frame.mode.handleInput(event);

// Fit the orbit camera to the Simulator's loaded object.
function FrameCamera(framing) {
	if (frame.cameraState.activeMode === "orbitCam") frame.mode.setFraming(framing);
	else frame.framing = framing;
}

/* === ENGINE API === */

// Force or release a mode from the game.
function switchCamera(mode, options = {}) {
	const payload = ValidateRuntime.Camera({ ...options, mode }, frame.sceneGraph.cameraConfig);
	if (payload === null) return;

	const { addons, setup } = payload;
	forceMode(mode, addons, setup);
	Log("ENGINE", `Camera switch from the game: ${mode}${addonNames(addons)}${setup === null ? "" : " with its own setup"}`, "log", "Level");
}

// The game's camera controls. Points are plain CNU vectors.
const CameraAPI = {
	Switch      : switchCamera,
	SetPosition : (point) => SetManualView("position", point, frame.cameraState.activeMode),
	SetTarget   : (point) => SetManualView("target", point, frame.cameraState.activeMode),    // Where manual mode looks
	GetPosition : () => CloneVector3(frame.cameraState.position),
	GetDirection: () => CloneVector3(frame.cameraState.forward),
};

export { InitializeCameraState, PrepareCamera, UpdateCamera, HandleCameraInput, FrameCamera, CameraAPI };
