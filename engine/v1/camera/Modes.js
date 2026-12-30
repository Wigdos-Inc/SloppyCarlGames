// Runs the different camera modes

// Used by camera/Master.js to run the camera modes.
// Uses player/Master.js to read the player's height and input.
// Uses physics/Correction.js to find the shown model's pivot.
// Uses physics/Collision.js and math/Collision.js to find and raycast camera blockers.
// Uses math/Geometry.js to measure the target's bounds.

import { CONFIG, CAMERA_TUNING } from "../core/config.js";
import { AssignFields, EPSILON, Log, Pointer, SendEvent } from "../core/meta.js";
import {
	AbsoluteVector3,
	AddVector3,
	AngleBetweenVector3,
	SubtractVector3,
	CrossVector3,
	CloneVector3,
	DotVector3,
	ResolveVector3Axis,
	RotateByEuler,
	RotateTowardVector3,
	ScaleVector3,
	Vector3Distance,
	Vector3Length,
	Vector3Sq,
	ToVector3,
	WORLD_NORMALS,
	LerpVector3,
	MultiplyVector3,
	ProjectOntoPlane,
	ClampVelocity,
} from "../math/Vector3.js";
import { AabbCenter, AabbPlaneSpan } from "../math/Geometry.js";
import { ComputeDeceleration } from "../math/Forces.js";
import { RayAABBIntersect, RayAABBDetailedBoundsIntersect, RayDetailedBoundsIntersect } from "../math/Collision.js";
import { PoseAnchor } from "../physics/Correction.js";
import { BroadphaseCollectCandidates, IsCutByVoid, HostVoids } from "../physics/Collision.js";
import { BestMatchOf, Clamp, Clamp01, DegreesToRadians, Lerp, RadiansToDegrees, SmoothStep, Unit, UnitVector3 } from "../math/Utilities.js";
import { GetPlayerInput, PlayerHeight } from "../player/Master.js";

// Data the modes keep past a switch.
const persisted = {
	rigCam: {                                                    // The rig modes' arm
		direction        : CloneVector3(WORLD_NORMALS.Forward),  // From the pivot to the camera
		up               : CloneVector3(WORLD_NORMALS.Up),       // The screen's top
		pivot            : new UnitVector3(0, 0, 0, "cnu"),      // Point the arm swings around
		setup            : null,                                 // Last loaded setup
		distance         : null,                                 // Arm length
		obstructionLogged: false,
		obstructionClear : 0,                                    // Seconds clear of walls
		...AssignFields(null, "distanceRange", "pitchLimit", "heightOffset", "currentDistance", "targetDistance"),
	},
	freeCam: {
		views   : new Map(),                                     // Keyed by level and stage
		settings: null,                                          // Flight options
		maxSpeed: null,
	},
	manualCam: {                                                 // The game's view
		position: new UnitVector3(0, 0, 0, "cnu"),
		target  : new UnitVector3(0, 0, 0, "cnu"),
		waiting : { position: false, target: false },            // Points the game has set
	},
};

// Look input shared by every mode.
const lookInput = {
	lookDeltaX    : 0,
	lookDeltaY    : 0,
	wheelNotches  : 0,                                           // Wheel notches this frame. Forward is positive.
	arrowKeyState : AssignFields(false, "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown")
};

// Void linings and the surfaces they line.
const linings = { walls: new Map(), hosts: new Map() };

// The rig modes' aimed arm.
const rigFrame = { runtime: persisted.rigCam, holdArm: false, ...AssignFields(null, "aim", "center", "tangent") };

const noLimits = Object.freeze({ axes: Object.freeze([]), edges: Object.freeze([]) });
const screenSides = ["left", "right", "top", "bottom"];

/* === SHARED === */

function resetLookInput() {
	lookInput.lookDeltaX   = 0;
	lookInput.lookDeltaY   = 0;
	lookInput.wheelNotches = 0;
	Object.keys(lookInput.arrowKeyState).forEach(key => lookInput.arrowKeyState[key] = false);
}

// Turn mouse sensitivity into degrees per pixel moved.
const mouseStep = () => CONFIG.Camera.Sensitivity.Mouse * 0.0024;

// Turn keyboard sensitivity into degrees for this frame.
const arrowStep = (deltaSeconds) => CONFIG.Camera.Sensitivity.Keyboard * 2 * deltaSeconds;

function handleLookInput(eventLike, keyState) {
	switch (eventLike.type) {
		case "pointerdown": return Pointer.IsLocked() ? false : Pointer.RequestLock();
		case "keydown":
			if (eventLike.code === "Escape") {
				Pointer.ReleaseLock();
				return true;
			}
			if (!(eventLike.code in keyState)) return false;

			keyState[eventLike.code] = true;
			return true;
		case "keyup":
			if (!(eventLike.code in keyState)) return false;

			keyState[eventLike.code] = false;
			return true;
		case "mousemove":
			if (!Pointer.IsLocked()) return false;

			lookInput.lookDeltaX += eventLike.movementX;
			lookInput.lookDeltaY += eventLike.movementY;
			return true;
		case "wheel": 
			lookInput.wheelNotches -= Math.sign(eventLike.deltaY); 
			return true;
		default: return false;
	}
}

function getShownRotation(target) {
	return CONFIG.Performance.Animations === "Disabled" ? target.transform.rotation : target.display.animationRuntime.modelPose.rotation;
}

// Build the arm's rays and the surfaces near them.
function armRays(origin, end, sceneGraph, radius) {
	const ray    = SubtractVector3(end, origin), length = Vector3Length(ray);
	if (length < 0.01) return { length, dir: null, origins: [], candidates: [] };

	// Surround the center ray with four offset rays.
	const dir     = ResolveVector3Axis(ray);
	const side    = ResolveVector3Axis(CrossVector3(dir, Math.abs(dir.y) < 0.9 ? WORLD_NORMALS.Up : WORLD_NORMALS.Right));
	const origins = [origin];
	if (radius > 0) [side, CrossVector3(side, dir)].forEach((axis) => {
		origins.push(AddVector3(origin, ScaleVector3(axis, radius)), AddVector3(origin, ScaleVector3(axis, -radius)));
	});

	const boomAabb = {
		min: origin.clone().min(end).subtract(ToVector3(radius)),
		max: origin.clone().max(end).add(ToVector3(radius)),
	};
	return { length, dir, origins, candidates: BroadphaseCollectCandidates(sceneGraph, boomAabb, false, false) };
}

// Measure how far a ray gets before hitting a surface.
function surfaceHit(rayOrigin, dir, candidate, maxT, sceneGraph) {
	let hit;
	if (candidate.type === "voidWall") {
		// Check if the ray's start reaches the box
		if (!RayAABBIntersect(rayOrigin, dir, candidate.aabb).hit) return Infinity;
		hit = RayDetailedBoundsIntersect(candidate.detailedBounds, rayOrigin, dir, maxT);
	}
	else {
		hit = RayAABBDetailedBoundsIntersect(rayOrigin, dir, candidate.aabb, candidate.detailedBounds, maxT);
	}

	if (!hit.hit || hit.inside || hit.t <= 0 || hit.t >= maxT) return Infinity;

	// Skip hits that intersect with voids
	if (candidate.type !== "voidWall") {
		if (IsCutByVoid(AddVector3(rayOrigin, ScaleVector3(dir, hit.t)), candidate.id, HostVoids(sceneGraph, candidate.type === "terrain"))) {
			return Infinity;
		}
	}
	return hit.t;
}

function checkCameraObstruction(origin, desiredCamPos, sceneGraph, radius, bodyAabb) {
	const { length, dir, origins, candidates } = armRays(origin, desiredCamPos, sceneGraph, radius);

	let closestT = length, obstructed = false;
	for (const rayOrigin of origins) for (const candidate of candidates) {
		const t = surfaceHit(rayOrigin, dir, candidate, closestT, sceneGraph);
		if (t === Infinity) continue;
		closestT = t;
		obstructed = true;
	}

	if (obstructed) {
		// Pull the camera in front of the hit, but outside the target's body
		const cameraRadius = CAMERA_TUNING.Body.Radius.value;
		const bodyReach = DotVector3(AbsoluteVector3(dir), SubtractVector3(bodyAabb.max, bodyAabb.min)) * 0.5;
		closestT = Math.max(cameraRadius + bodyReach, closestT - cameraRadius);
	}

	return { obstructed, clippedDistance: closestT };
}

function DetectBlockers(ctx) {
	const { cameraState, sceneGraph } = ctx;
	const blockers = cameraState.blockers, wasBlocked = blockers.size > 0;
	blockers.clear();

	const { length, dir, origins, candidates } = armRays(cameraState.target, cameraState.position, sceneGraph, CAMERA_TUNING.Body.Radius.value);
	const blocks = (candidate) => origins.some((rayOrigin) => surfaceHit(rayOrigin, dir, candidate, length, sceneGraph) !== Infinity);

	for (const candidate of candidates) {
		// Only fade visible surfaces that block the view.
		const host = candidate.type === "voidWall" ? linings.hosts.get(candidate.ref) : candidate.ref;
		if (host.meta.mode !== "default" || blockers.has(host) || !blocks(candidate)) continue;

		// Fade surfaces with their linings, and obstacles whole.
		const obstacle = (candidate.type === "voidWall" ? candidate.sourceType : candidate.type) === "obstacle";
		for (const part of obstacle ? sceneGraph.obstacles.groups[host.meta.group].parts : [host]) {
			if (part.meta.mode !== "default") continue;
			blockers.add(part);
			const walls = linings.walls.get(part);
			if (walls !== undefined) for (const wall of walls) blockers.add(wall);
		}
	}

	if (!wasBlocked && blockers.size > 0) Log("ENGINE", `Camera fading ${blockers.size} surfaces that hide the target`, "log", "Level");
}

// Detect which side of the loop a direction points tos
const loopSide = (direction, loop) => ScaleVector3(loop.axis, Math.sign(DotVector3(direction, loop.axis)) || 1);

// Keep the arm from swinging into the loop's walls.
function insideLoopCone(direction, loop, scaledDistance) {
	return RotateTowardVector3(
		loopSide(direction, loop), direction,
		Math.asin(Clamp((loop.radius.value - CAMERA_TUNING.Body.Radius.value) / scaledDistance, 0, 1))
	);
}

// Position and angle the camera based on the free view
function updateOrientationVectors(cameraState, view) {
	const yaw = view.yaw.toRadians(), pitch = view.pitch.toRadians();
	cameraState.forward = ResolveVector3Axis({ x: Math.cos(pitch) * Math.cos(yaw), y: Math.sin(pitch), z: Math.cos(pitch) * Math.sin(yaw) });

	// Find the screen's right border
	// Note: The tilt is ignored, letting the view look past straight up
	cameraState.right = ResolveVector3Axis({ x: -Math.sin(yaw), y: 0, z: Math.cos(yaw) });
	cameraState.up    = ResolveVector3Axis(CrossVector3(cameraState.right, cameraState.forward));
	cameraState.position.set(view.position);
	cameraState.target.set(AddVector3(view.position, cameraState.forward));
}

// Build the arm direction
function armAt(heading, yaw, pitch, up) {
	const yawRad = yaw.toRadians(), pitchRad = pitch.toRadians();
	const turned = AddVector3(ScaleVector3(heading, Math.cos(yawRad)), ScaleVector3(CrossVector3(up, heading), Math.sin(yawRad)));
	return AddVector3(ScaleVector3(turned, Math.cos(pitchRad)), ScaleVector3(up, Math.sin(pitchRad)));
}

// Slow looking around near the limit.
function stiffen(delta, offset, limit, share) {
	const look = delta.toRadians(), away = offset.toRadians();
	const resist = Math.sign(look) === Math.sign(away)
		? share * Math.pow(Math.min(1, Math.abs(away) / limit.toRadians()), CAMERA_TUNING.Modes.Chase.LookResistance)
		: 0;
	return delta.clone().math((value) => value * (1 - resist));
}

// Measure how far the arm is off its follow position.
function gapToTrail(heading, facing, up, side) {
	const trail = armAt(ScaleVector3(ResolveVector3Axis(facing), -1), side, new Unit(0, "radians"), up);
	return new Unit(Math.atan2(DotVector3(CrossVector3(heading, trail), up), DotVector3(heading, trail)), "radians");
}

function aimView(cameraState, position, target) {
	cameraState.position.set(position);
	cameraState.target.set(target);
	cameraState.forward = ResolveVector3Axis(SubtractVector3(target, position));

	// Reuse the last right side when looking straight up or down.
	const side = CrossVector3(cameraState.forward, WORLD_NORMALS.Up);
	cameraState.right = ResolveVector3Axis(Vector3Length(side) > EPSILON ? side : ProjectOntoPlane(cameraState.right, cameraState.forward));
	cameraState.up    = ResolveVector3Axis(CrossVector3(cameraState.right, cameraState.forward));
}

// Turn a yaw and pitch into a view direction (Yaw 0 = -z; negative pitch = down)
function viewDirection({ yaw, pitch }) {
	const yawRad = yaw.toRadians(), pitchRad = pitch.toRadians();
	return { x: -Math.cos(pitchRad) * Math.sin(yawRad), y: Math.sin(pitchRad), z: -Math.cos(pitchRad) * Math.cos(yawRad) };
}

// Get the inward direction of a screen edge.
function viewEdge({ forward, right, up }, aspect, side) {
	const tall   = DegreesToRadians(CONFIG.Camera.Fov) * 0.5;
	const sides  = side === "left" || side === "right";
	const angle  = sides ? Math.atan(Math.tan(tall) * aspect) : tall;
	const sign   = side === "left" || side === "bottom" ? 1 : -1;
	return ResolveVector3Axis(AddVector3(ScaleVector3(forward, Math.sin(angle)), ScaleVector3(sides ? right : up, sign * Math.cos(angle))));
}

// Find the teleporting node closest to the target.
function closestNode(nodes, target) {
	const from = target.transform.position;
	return BestMatchOf(nodes, (node, best) => Vector3Distance(node, from) < Vector3Distance(best, from), nodes[0]);
}

// Build the track, rounding its corners.
function buildTrack(points, smoothing) {
	// Samples per rounded corner.
	const steps = 8;

	const cut   = smoothing * 0.5;
	const last  = points.length - 1;
	const along = (index, share) => LerpVector3(points[index].position, points[index + 1].position, share);
	const path  = [{ position: CloneVector3(points[0].position), progress: 0 }];

	// Round each corner, skipping repeated spots.
	for (let i = 1; i < last; i++) {
		const start = along(i - 1, 1 - cut), corner = points[i].position, end = along(i, cut);
		for (let step = 0; step <= steps; step++) {
			const t        = step / steps;
			const position = LerpVector3(LerpVector3(start, corner, t), LerpVector3(corner, end, t), t);
			if (Vector3Distance(position, path[path.length - 1].position) > EPSILON) path.push({ position, progress: i - cut + 2 * cut * t });
		}
	}

	path.push({ position: CloneVector3(points[last].position), progress: last });

	// Keep each piece's span and squared length
	for (let i = 0; i < path.length - 1; i++) {
		path[i].piece = SubtractVector3(path[i + 1].position, path[i].position);
		path[i].size  = Vector3Sq(path[i].piece);
	}
	return path;
}

// Blend the angle between two points, the short way around.
function angleAt(points, progress) {
	const index = Math.min(Math.floor(progress), points.length - 2);
	const share = progress - index;
	const start = points[index].angle, end = points[index + 1].angle;
	const turn  = (((end.yaw.toDegrees() - start.yaw.toDegrees()) % 360) + 540) % 360 - 180;
	return {
		yaw  : start.yaw.clone().math((yaw) => yaw + turn * share),
		pitch: start.pitch.clone().math(Lerp, end.pitch.value, share),
	};
}

/* === BASE MODE === */

class cameraMode {
	static rig = false;

	constructor(frame) {
		this.frame    = frame;
		this.addonIds = new Set(frame.addons.map((addon) => addon.id));
	}

	// Get an active addon
	addonOf(id) {
		return this.frame.addons.find((addon) => addon.id === id);
	}

	hasAddon(id) {
		return this.addonIds.has(id);
	}

	// Aim at the setup's height, instantly at level start.
	takeAim() {
		this.frame.aimHeight = this.frame.setup.aimHeight;
		if (this.frame.lastMode === null) this.frame.aimShare = this.frame.aimHeight;
	}

	// Measure how upright the shown model is (1 = upright, -1 = upside down).
	modelFlip() {
		return this.frame.onRamp ? 1 : DotVector3(RotateByEuler(WORLD_NORMALS.Up, getShownRotation(this.frame.target)), persisted.rigCam.up);
	}

	// Find the spot on the body the camera looks at.
	aimPoint() {
		const target = this.frame.target;

		// Aim straight at the Simulator target
		if (this.frame.simulating) return target.transform.position.clone();

		const { transform, physics: { collision } } = target;
		const anchor = PoseAnchor(target);

		// Measure the body's center from its pivot.
		const center = SubtractVector3(MultiplyVector3(AabbCenter(collision.rest.aabb), transform.scale), anchor);
		return transform.position.clone().add(AddVector3(
			AddVector3(RotateByEuler(anchor, transform.rotation), RotateByEuler(center, getShownRotation(target))),
			ScaleVector3(persisted.rigCam.up, PlayerHeight(target).value * (this.frame.aimShare - 0.5) * this.modelFlip())
		));
	}

	// Ease an arm's length to max
	settleArm(arm, center, direction, scaledDistance, radius) {
		const { simulating, sceneGraph, target, deltaSeconds } = this.frame;
		const walls = CAMERA_TUNING.Walls;

		// Check for obstructions if the addon is present (and the simulator isn't active)
		let obstructed = false, clippedDistance = scaledDistance;
		if (this.hasAddon("blockerZoom") && !simulating) {
			const desired = AddVector3(center, ScaleVector3(direction, scaledDistance));
			({ obstructed, clippedDistance } = checkCameraObstruction(center, desired, sceneGraph, radius, target.physics.collision.aabb));
		}

		if (obstructed) {
			arm.obstructionClear     = 0;
			arm.targetDistance.value = clippedDistance;

			if (!arm.obstructionLogged) {
				Log("ENGINE", `Camera obstruction detected at t=${clippedDistance.toFixed(2)}`, "log", "Level");
				arm.obstructionLogged = true;
			}
		}
		else {
			// Wait a moment before zooming back out.
			arm.obstructionClear += deltaSeconds;
			arm.targetDistance.value = arm.obstructionClear >= walls.ReturnDelayMs / 1000
				? scaledDistance
				: Math.min(arm.currentDistance.value, scaledDistance);
			arm.obstructionLogged = false;
		}

		// Smooth distance interpolation.
		const rate = obstructed ? 100 * walls.ZoomStrength : 4 * walls.ReturnStrength;
		arm.currentDistance.math(Lerp, arm.targetDistance.value, Math.min(1, rate * deltaSeconds));
	}

	handleInput() {
		return false;
	}
}

/* === FREE CAM === */

// Fly the camera freely with the keys, mouse and wheel.
class freeCam extends cameraMode {
	// Start/resume the level's free cam
	constructor(frame) {
		super(frame);
		this.keyState = AssignFields(false,
			"KeyW", "KeyA", "KeyS", "KeyD",
			"ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight",
			"Space", "ShiftLeft", "ShiftRight"
		);

		const free = persisted.freeCam;
		lookInput.lookDeltaX   = 0;
		lookInput.lookDeltaY   = 0;
		lookInput.wheelNotches = 0;

		// Reset the top speed only when the setup changes.
		if (free.settings !== frame.setup.modeOptions) {
			free.settings = frame.setup.modeOptions;
			free.maxSpeed = frame.setup.modeOptions.speed.default.clone();
		}

		// Save views per level and stage.
		const levelKey = frame.payloadMeta.stageId ? `${frame.payloadMeta.levelId}:${frame.payloadMeta.stageId}` : frame.payloadMeta.levelId;

		// Start a new view on a mode change or a first visit.
		if (frame.lastMode !== null || !free.views.has(levelKey)) {
			const forward = frame.cameraState.forward;
			free.views.set(levelKey, {
				position: frame.cameraState.position.clone(),
				yaw     : new Unit(RadiansToDegrees(Math.atan2(forward.z, forward.x)), "degrees"),
				pitch   : new Unit(RadiansToDegrees(Math.asin(Clamp(forward.y, -1, 1))), "degrees"),
				velocity: new UnitVector3(0, 0, 0, "cnu"),    // Per second
			});
		}
		this.view = free.views.get(levelKey);
		updateOrientationVectors(frame.cameraState, this.view);
	}

	handleInput(eventLike) {
		return handleLookInput(eventLike, this.keyState);
	}

	moveDirection() {
		const cameraState = this.frame.cameraState;
		let direction = ToVector3(0);
		if (this.keyState.KeyW)  direction = AddVector3(direction, cameraState.forward);
		if (this.keyState.KeyS)  direction = AddVector3(direction, ScaleVector3(cameraState.forward, -1));
		if (this.keyState.KeyD)  direction = AddVector3(direction, cameraState.right);
		if (this.keyState.KeyA)  direction = AddVector3(direction, ScaleVector3(cameraState.right, -1));
		if (this.keyState.Space) direction = AddVector3(direction, cameraState.up);
		if (this.keyState.ShiftLeft || this.keyState.ShiftRight) direction = AddVector3(direction, ScaleVector3(cameraState.up, -1));

		return Vector3Length(direction) <= EPSILON ? ToVector3(0) : ResolveVector3Axis(direction);
	}

	// Steer the player by the way the camera faces.
	prepare() {
		const forward = this.frame.cameraState.forward;
		return { 
			control: "carried", 
			basis: { forward }, 
			yaw: new Unit(Math.atan2(forward.x, forward.z), "radians"), 
			limits: noLimits 
		};
	}

	update() {
		const { cameraState, deltaSeconds } = this.frame;
		const free = persisted.freeCam, view = this.view, settings = free.settings;

		// Look around without limits.
		const turn = Math.cos(view.pitch.toRadians()) < 0 ? -1 : 1;
		view.yaw.value   += turn * lookInput.lookDeltaX * mouseStep();
		view.pitch.value -= lookInput.lookDeltaY * mouseStep();

		const arrowSpeed = arrowStep(deltaSeconds);
		if (this.keyState.ArrowLeft)  view.yaw.value   += turn * arrowSpeed;
		if (this.keyState.ArrowRight) view.yaw.value   -= turn * arrowSpeed;
		if (this.keyState.ArrowUp)    view.pitch.value += arrowSpeed;
		if (this.keyState.ArrowDown)  view.pitch.value -= arrowSpeed;

		// Change the top speed with the wheel.
		if (lookInput.wheelNotches !== 0) {
			free.maxSpeed.value = Clamp(
				free.maxSpeed.value + lookInput.wheelNotches * settings.speedStep.value,
				settings.speed.min.value, settings.speed.max.value
			);
			Log("ENGINE", `FreeCam top speed: ${free.maxSpeed.value.toFixed(1)}`, "log", "Level");
		}

		updateOrientationVectors(cameraState, view);

		// Speed up / slow down depending on which keys are (not) held
		const inputDirection = this.moveDirection();
		Vector3Length(inputDirection) > EPSILON
			? view.velocity.add(ScaleVector3(inputDirection, settings.acceleration.value * deltaSeconds))
			: view.velocity.set(ComputeDeceleration(view.velocity, settings.acceleration.value, deltaSeconds));

		if (Vector3Length(view.velocity) > free.maxSpeed.value) {
			view.velocity.set(ClampVelocity(view.velocity, free.maxSpeed.value));
		}

		view.position.add(ScaleVector3(view.velocity, deltaSeconds));
		updateOrientationVectors(cameraState, view);

		lookInput.lookDeltaX   = 0;
		lookInput.lookDeltaY   = 0;
		lookInput.wheelNotches = 0;
	}
}

/* === RIG MODES === */

// Run the modes that swing an arm around the target.
class rigCam extends cameraMode {
	static rig = true;

	constructor(frame) {
		super(frame);
		this.takeAim();

		// Load a new setup
		const rig = persisted.rigCam, setup = frame.setup;
		if (rig.setup !== setup) {
			const { min, max } = setup.distance;
			const base = setup.distance.default;

			// Read the zoom before the old length is replaced
			const zoom = rig.setup === null ? 1 : rig.distance.value / rig.distanceRange.default.value;

			rig.distanceRange  = { min: min.clone(), default: base.clone(), max: max.clone() };
			rig.distance       = base.clone();
			rig.distance.value = Clamp(base.value * zoom, min.value, max.value);
			rig.pitchLimit     = setup.pitchLimit;
			rig.heightOffset   = setup.heightOffset.clone();

			// Start the arm at full length.
			if (rig.setup === null) {
				rig.currentDistance = base.clone();
				rig.targetDistance  = base.clone();
			}
			rig.setup = setup;
		}
	}

	handleInput(eventLike) {
		return handleLookInput(eventLike, lookInput.arrowKeyState);
	}

	// Set up the arm when a rig mode starts
	takeOverRig(seed) {
		const rig = persisted.rigCam;

		// Seed the arm at level start
		if (this.frame.lastMode === null) {
			if (this.frame.target === null) return;

			rig.up = CloneVector3(WORLD_NORMALS.Up);
			rig.direction = seed();
			rig.pivot.set(this.aimPoint());

			// Put the camera on the arm.
			aimView(this.frame.cameraState, AddVector3(rig.pivot, ScaleVector3(rig.direction, rig.currentDistance.value)), rig.pivot);
			return;
		}

		if (CAMERA_MODES[this.frame.lastMode].rig) return;

		// Start the arm at the camera's current spot.
		rig.up = CloneVector3(WORLD_NORMALS.Up);
		rig.pivot.set(this.aimPoint());
		const arm = SubtractVector3(this.frame.cameraState.position, rig.pivot);
		rig.direction             = ResolveVector3Axis(arm);
		rig.currentDistance.value = Vector3Length(arm);
	}

	// Ease the camera's roll to match the ground
	rollToward(target) {
		const rig = persisted.rigCam;
		rig.up = RotateTowardVector3(rig.up, target,
			AngleBetweenVector3(rig.up, target) * (1 - Math.exp(-4 * CAMERA_TUNING.Body.RollStrength * this.frame.deltaSeconds))
		);
	}

	// Get the arm's flat direction.
	armHeading(up) {
		const projected = ProjectOntoPlane(persisted.rigCam.direction, up);
		return ResolveVector3Axis(Vector3Length(projected) > EPSILON ? projected : CrossVector3(this.frame.cameraState.right, up));
	}

	armPitch(up) {
		return new Unit(Math.asin(Clamp(DotVector3(persisted.rigCam.direction, up), -1, 1)), "radians");
	}

	// Get the view from straight behind the player.
	armBasis(side) {
		const up      = persisted.rigCam.up;
		const forward = ScaleVector3(armAt(this.armHeading(up), side.clone().math((angle) => -angle), this.armPitch(up), up), -1);
		return { forward, up: ResolveVector3Axis(ProjectOntoPlane(up, forward)) };
	}

	// Get the arm's resting tilt.
	settlePitch(scale) {
		const rig = persisted.rigCam;
		return new Unit(Math.asin(Clamp((rig.heightOffset.value * scale) / rig.distanceRange.default.value, -1, 1)), "radians");
	}

	// Limit how far the camera can tilt.
	pitchWindow(settle) {
		const pitchLimit = persisted.rigCam.pitchLimit;
		const reach  = (limit) => limit.toDegrees() > 90 ? new Unit(Infinity, "degrees") : limit;
		const top    = reach(pitchLimit.top);
		const bottom = reach(pitchLimit.bottom);

		// Let the view tilt all the way over without limits.
		const wrap = top.value === Infinity && bottom.value === Infinity;
		const center = settle.toDegrees();
		return {
			top, bottom, wrap,
			min: new Unit(Math.max(center - bottom.toDegrees(), wrap ? -Infinity : -180), "degrees"),
			max: new Unit(Math.min(center + top.toDegrees(), wrap ? Infinity : 180), "degrees"),
		};
	}

	// Apply zoom and look input to a view.
	consumeLookInput(view, minPitch, maxPitch) {
		const rig = persisted.rigCam, low = minPitch.toDegrees(), high = maxPitch.toDegrees();

		// Zoom with the wheel.
		if (lookInput.wheelNotches !== 0) {
			const { min, max } = rig.distanceRange;
			rig.distance.value = Clamp(rig.distance.value - lookInput.wheelNotches * CONFIG.Camera.ZoomStep, min.value, max.value);
			lookInput.wheelNotches = 0;
		}

		// Apply mouse movement
		const { yaw, pitch } = view;
		const mouse = lookInput.lookDeltaX !== 0 || lookInput.lookDeltaY !== 0;
		if (mouse) {
			yaw.value -= lookInput.lookDeltaX * mouseStep();
			pitch.value = Clamp(pitch.value + lookInput.lookDeltaY * mouseStep(), low, high);
			lookInput.lookDeltaX = 0;
			lookInput.lookDeltaY = 0;
		}

		// Arrow-key rotation
		const { ArrowLeft, ArrowRight, ArrowUp, ArrowDown } = lookInput.arrowKeyState;
		const arrowSpeed = arrowStep(this.frame.deltaSeconds);
		if (ArrowLeft)  yaw.value += arrowSpeed;
		if (ArrowRight) yaw.value -= arrowSpeed;
		if (ArrowUp)    pitch.value = Clamp(pitch.value - arrowSpeed, low, high);
		if (ArrowDown)  pitch.value = Clamp(pitch.value + arrowSpeed, low, high);

		return mouse || ArrowLeft || ArrowRight || ArrowUp || ArrowDown;
	}

	// Aim the arm and settle its length
	aimedRig(scaledDistance, center, radius, holdArm, tangent) {
		const aim = this.aimPoint();

		rigFrame.aim     = aim;
		rigFrame.center  = center ?? aim;
		rigFrame.holdArm = holdArm;
		rigFrame.tangent = tangent;
		this.settleArm(persisted.rigCam, rigFrame.center, persisted.rigCam.direction, scaledDistance, radius);
		return rigFrame;
	}
}

/* === ORBIT CAM (Third-Person Follow) === */

// Orbit the target as the player looks around.
class orbitCam extends rigCam {
	constructor(frame) {
		super(frame);
		this.yaw   = new Unit(0, "degrees");
		this.pitch = this.settlePitch(1).toDegrees(true);

		// Apply the framing set during freeCam
		if (frame.framing !== null) {
			this.setFraming(frame.framing);
			frame.framing = null;
		}

		const rig = persisted.rigCam;

		// Start behind the player.
		this.takeOverRig(() => {
			this.yaw.value = RadiansToDegrees(Math.atan2(-frame.target.facing.x, -frame.target.facing.z));
			return this.orbitDirection();
		});

		// Keep the arm's angles on a mode change.
		if (frame.lastMode !== null) {
			this.yaw.value   = RadiansToDegrees(Math.atan2(rig.direction.x, rig.direction.z));
			this.pitch.value = RadiansToDegrees(Math.asin(Clamp(rig.direction.y, -1, 1)));
		}

		Log(
			"ENGINE",
			`
				OrbitCam initialized:
				- Distance    : ${rig.distance.value}
				- HeightOffset: ${rig.heightOffset.value}
				- Yaw         : ${this.yaw.value.toFixed(0)}
				- Sensitivity : ${mouseStep()}
			`,
			"log",
			"Level"
		);
	}

	orbitDirection() {
		const yawRad = this.yaw.toRadians(), pitchRad = this.pitch.toRadians();
		return { x: Math.cos(pitchRad) * Math.sin(yawRad), y: Math.sin(pitchRad), z: Math.cos(pitchRad) * Math.cos(yawRad) };
	}

	// Get the direction the camera moves when it swings upward.
	orbitTangent() {
		const yawRad   = this.yaw.toRadians(), pitchRad = this.pitch.toRadians();
		return AddVector3(
			ScaleVector3(persisted.rigCam.up, Math.cos(pitchRad)),
			ScaleVector3({ x: Math.sin(yawRad), y: 0, z: Math.cos(yawRad) }, -Math.sin(pitchRad))
		);
	}

	// Set the Simulator's framing
	setFraming({ distance, heightOffset }) {
		const rig   = persisted.rigCam;
		const scale = distance / rig.distanceRange.default.value;
		rig.distanceRange.min.value    *= scale;
		rig.distanceRange.max.value    *= scale;
		rig.distanceRange.default.value = distance;
		rig.distance.value              = distance;
		rig.heightOffset.value          = heightOffset;
		rig.currentDistance.value       = distance;
		rig.targetDistance.value        = distance;
		this.pitch.value                = this.settlePitch(1).toDegrees();
	}

	// Let the player look around.
	prepare() {
		const { min, max, wrap } = this.pitchWindow(this.settlePitch(1));
		this.consumeLookInput(this, min, max);

		// Keep the pitch between -180° and 180°.
		if (wrap) this.pitch.value -= 360 * Math.round(this.pitch.value / 360);

		// Steer by the way the camera faces.
		return {
			control: "carried",
			basis  : { forward: this.frame.cameraState.forward },
			yaw    : this.yaw.clone().math((yaw) => yaw + 180),
			limits : noLimits,
		};
	}

	// Ease the arm onto its orbit.
	update() {
		const rig = persisted.rigCam;
		rig.direction       = ResolveVector3Axis(
			LerpVector3(ResolveVector3Axis(SubtractVector3(this.frame.cameraState.position, rig.pivot)), this.orbitDirection(), this.frame.follow)
		);
		this.rollToward(WORLD_NORMALS.Up);

		return this.aimedRig(rig.distance.value, null, CAMERA_TUNING.Body.Radius.value, false, this.orbitTangent());
	}
}

/* === CHASE CAM & SIDE CAM (Follow behind or beside the player) === */

// Follow behind the player on the arm
class chaseCam extends rigCam {
	constructor(frame) {
		super(frame);
		this.sinceInput = Infinity;                                                        // Seconds since the last look input
		this.sinceChase = 0;                                                               // Seconds of unbroken following
		this.returning  = false;                                                           // Whether the arm is swinging back after a loop
		this.exitFacing = null;                                                            // The player's facing when leaving a loop
		this.side       = new Unit(0, "radians");                                          // The camera's angle off the player's back. 0 for chaseCam
		this.sideRepick = false;
		this.settle     = this.settlePitch(1);                                             // Resting arm tilt
		this.flipped    = false;                                                           // Whether the arm has swung over or under the player
		this.look       = { yaw: new Unit(0, "degrees"), pitch: new Unit(0, "degrees") };  // This frame's look input, before resistance

		const rig = persisted.rigCam;

		// Start upright level start
		this.takeOverRig(() => {
			const up = WORLD_NORMALS.Up;
			const facing = ProjectOntoPlane(frame.target.facing, up);
			this.pickSide(this.armHeading(up), facing, up);
			return armAt(ScaleVector3(ResolveVector3Axis(facing), -1), this.side, this.settle, up);
		});

		// Pick a side on a mode change.
		if (frame.lastMode !== null) this.pickSide(this.armHeading(rig.up), ProjectOntoPlane(frame.target.facing, rig.up), rig.up);

		Log(
			"ENGINE",
			`
				${this.constructor.name} initialized: 
				- Distance    : ${rig.distance.value}
				- HeightOffset: ${rig.heightOffset.value}
				- Side        : ${this.side.toDegrees().toFixed(0)}
				- Sensitivity : ${mouseStep()}
			`,
			"log",
			"Level"
		);
	}

	// Pick which side of the player the camera sits on
	// Note: overriden since chaseCam always picks straight behind.
	pickSide() {
		this.sideRepick = false;
		this.side.value = 0;
	}

	// Narrow the camera's limits at higher speeds
	chaseFreedom(s) {
		return {
			...this.pitchWindow(this.settle),
			yaw: CAMERA_TUNING.Modes.Chase.MaxNarrowedYaw.clone().math((yaw) => Lerp(180, yaw, s)),
		};
	}

	chasePitch(up) {
		const pitch = this.armPitch(up);
		if (this.flipped) pitch.value = (Math.sign(pitch.value) || 1) * Math.PI - pitch.value;
		return pitch;
	}

	// Detect which way the arm points
	chaseHeading(up) {
		const heading = this.armHeading(up);
		return this.flipped ? ScaleVector3(heading, -1) : heading;
	}

	// Let the player look around.
	prepare() {
		const rig = persisted.rigCam, frame = this.frame, target = frame.target;

		// Swing back behind the player after a loop.
		if (frame.leftLoop) {
			this.returning = true;
			this.exitFacing = CloneVector3(target.facing);
		}

		const loop = frame.loop;

		// Let the player look freely during loopCam.
		const share   = loop.active && this.hasAddon("loopCam") ? 0 : frame.speedShare;
		const freedom = this.chaseFreedom(share), startPitch = this.chasePitch(rig.up), view = this.look;

		view.yaw.value   = 0;
		view.pitch.value = startPitch.toDegrees();

		// Widen the limits to the current tilt to prevent snapping.
		const low  = freedom.min.clone().math(Math.min, view.pitch.value);
		const high = freedom.max.clone().math(Math.max, view.pitch.value);
		if (this.consumeLookInput(view, low, high)) {
			this.sinceInput = 0;
			this.sideRepick = true;

			// Cancel the swing back when the player looks.
			this.returning = false;
			const heading  = this.chaseHeading(rig.up);
			const facing   = ProjectOntoPlane(target.facing, rig.up);
			let yaw        = view.yaw.toRadians();

			// Apply horizontal resistance near the limits
			const reach = freedom.yaw.toRadians();
			if (reach < Math.PI && Vector3Length(facing) > EPSILON) {
				const trailGap = gapToTrail(heading, facing, rig.up, this.side);
				const gap      = trailGap.toRadians();
				yaw = stiffen(view.yaw, trailGap.math((angle) => -angle), freedom.yaw, 1).toRadians();

				const allowed = Math.max(reach, Math.abs(gap));
				yaw = gap - Clamp(gap - yaw, -allowed, allowed);
			}

			// Apply vertical resistance near the limits, strength depending on speed.
			const offset    = startPitch.clone().math((value) => value - this.settle.toRadians());
			const lookPitch = view.pitch.clone().math((value) => value - startPitch.toDegrees());
			let pitch = startPitch.toRadians() + stiffen(lookPitch, offset, offset.value > 0 ? freedom.top : freedom.bottom, share).toRadians();

			if (freedom.wrap) pitch -= 2 * Math.PI * Math.round(pitch / (2 * Math.PI));
			this.flipped  = Math.abs(pitch) > Math.PI * 0.5;
			rig.direction = armAt(heading, new Unit(yaw, "radians"), new Unit(pitch, "radians"), rig.up);
		}
		else this.sinceInput += frame.deltaSeconds;

		// Steer sideCam as if it's behind the player.
		const basis = this.armBasis(this.side);
		if (!this.hasAddon("loopControls") || !(loop.active || frame.cameraState.situation === "slope")) {
			return { control: "free", basis, limits: noLimits };
		}

		// Lock controls to the loop or slope.
		return {
			control          : "loopLock",
			axis             : loop.active ? loop.axis : ResolveVector3Axis(ProjectOntoPlane(WORLD_NORMALS.Down, target.physics.correction.alignedUp)),
			view             : frame.cameraState.forward,
			coastGravityScale: CAMERA_TUNING.Loops.CoastGravity,
			limits           : noLimits,
			basis,
		};
	}

	// Follow the player, or frame the loop with loopCam.
	update() {
		const { Gravity, Correction } = CONFIG.Physics, { Look, Loops, Modes, Body } = CAMERA_TUNING;

		const frame = this.frame, rig    = persisted.rigCam;
		const loop  = frame.loop, target = frame.target, up = rig.up;
		const { grounded, correction, medium, slopes, buoyancyForce } = target.physics;
		const settled = this.sinceInput >= Look.ReturnDelayMs / 1000;

		// Frame the whole loop from the side.
		if (loop.active && this.hasAddon("loopCam")) {
			this.sinceChase = 0;
			this.sideRepick = true;
			this.flipped    = false;
			this.rollToward(WORLD_NORMALS.Up);

			// Zoom out with the player's speed at the loop's bottom.
			const { waterFloatiness, airFloatiness, maxSpeed } = target.character.meta;

			const floatiness  = medium === "Water" ? waterFloatiness : airFloatiness;
			const fall        = (Gravity.Strength * slopes.gravityScale - buoyancyForce) / floatiness;
			const height      = target.transform.position.y - (loop.center.y - loop.radius.value);
			const bottomSpeed = Math.sqrt(Math.max(0, Vector3Length(ProjectOntoPlane(target.velocity, correction.alignedUp)) ** 2 + 2 * fall * height));

			const ceilingGrip    = Correction.MinGripSpeed[medium];
			const fitDistance    = (Loops.TightFraming * loop.radius.value) / Math.sin(DegreesToRadians(CONFIG.Camera.Fov) * 0.5);
			const speedZoom      = 1 + (Loops.SpeedZoom - 1) * Clamp01((bottomSpeed / maxSpeed.value - ceilingGrip) / (1 - ceilingGrip));
			const scaledDistance = fitDistance * speedZoom;

			// Ease back when player input halts.
			const aim = settled ? loopSide(rig.direction, loop) : insideLoopCone(rig.direction, loop, scaledDistance);
			rig.direction = ResolveVector3Axis(LerpVector3(rig.direction, aim, frame.follow));

			// Check only the center ray for obstructions
			return this.aimedRig(scaledDistance, loop.center, 0, false, rig.up);
		}

		// Roll with loops and slopes.
		const inclined = grounded && AngleBetweenVector3(correction.alignedUp, WORLD_NORMALS.Up) > DegreesToRadians(Correction.FlatSnapDegrees);
		const rolls    = frame.cameraState.looping
			? !this.hasAddon("noLoopRoll")
			: inclined && !frame.onSmallLoop && !this.hasAddon("noSlopeRoll") && !(frame.onRamp && this.hasAddon("noRampRoll"));
		this.rollToward(rolls ? correction.alignedUp : WORLD_NORMALS.Up);

		// Lower the camera as it rolls.
		const lowered = frame.cameraState.looping ? 1 : Math.max(0, Math.cos(AngleBetweenVector3(up, WORLD_NORMALS.Up)));
		if (settled) this.settle = this.settlePitch(lowered * this.modelFlip());

		// Follow shortly after the player stops looking.
		const facing      = ProjectOntoPlane(this.returning ? this.exitFacing : target.facing, up);
		const facingKnown = Vector3Length(facing) > EPSILON;
		const following   = facingKnown && (frame.speedShare > EPSILON || this.returning) && settled;
		this.sinceChase = following ? this.sinceChase + frame.deltaSeconds : 0;

		if (facingKnown) {
			const heading = this.chaseHeading(up);
			if (this.sideRepick && settled) this.pickSide(heading, facing, up);

			const trail = 1 - Math.exp(-frame.deltaSeconds * Modes.Chase.TrailStrength / (250 / 1000));

			// Follow harder at speed.
			const strength = this.returning ? 1 : Math.pow(frame.speedShare, 0.5);
			const step     = following ? trail * SmoothStep(0, Modes.Chase.FollowRampMs / 1000, this.sinceChase) * strength : 0;

			// Swing the arm around the player, not over the top.
			const gap       = gapToTrail(heading, facing, up, this.side).toRadians();
			const lastPitch = this.chasePitch(up).toRadians();
			let turn        = gap * step;
			let pitch       = lastPitch + (this.settle.toRadians() - lastPitch) * step;

			// Ease the arm back
			const freedom = this.chaseFreedom(frame.speedShare);
			const reach   = freedom.yaw.toRadians();
			const left    = gap - turn;

			if (Math.abs(left) > reach) turn += Math.sign(left) * (Math.abs(left) - reach) * trail;
			pitch += (Clamp(pitch, freedom.min.toRadians(), freedom.max.toRadians()) - pitch) * trail;
			this.flipped = Math.abs(pitch) > Math.PI * 0.5;
			rig.direction = armAt(heading, new Unit(turn, "radians"), new Unit(pitch, "radians"), up);
			if (this.returning && Math.abs(gap - turn) < DegreesToRadians(5)) this.returning = false;
		}

		// Zoom out in large loops.
		return this.aimedRig(
			rig.distance.value * (frame.cameraState.situation === "largeLoop" ? Loops.LargeLoopZoom : 1),
			null, Body.Radius.value,
			true, armAt(this.chaseHeading(up), new Unit(0, "radians"), this.chasePitch(up).math((pitch) => pitch + Math.PI * 0.5), up)
		);
	}
}

// Follow beside the player.
class sideCam extends chaseCam {
	// Pick the side closest to the arm.
	pickSide(heading, facing, up) {
		this.sideRepick = false;
		this.side.value = -(Math.sign(gapToTrail(heading, facing, up, new Unit(0, "radians")).value) || 1) * DegreesToRadians(90);
	}
}

/* === PLACED MODES (The camera sits where the mode puts it) === */

// Run the modes that place the camera themselves.
class placedCam extends cameraMode {
	// Start already watching the target.
	constructor(frame) {
		super(frame);

		this.look              = new UnitVector3(0, 0, 0, "cnu");  // Point the camera watches
		this.pulled            = new Unit(0, "cnu");               // Distance pulled in from the camera's spot
		this.currentDistance   = new Unit(0, "cnu");               // Arm length after blockerZoom
		this.targetDistance    = new Unit(0, "cnu");
		this.obstructionLogged = false;
		this.obstructionClear  = 0;                                // Seconds since the last obstruction
		this.keys              = null;                             // Movement keys held when basis was taken
		this.basis             = null;                             // The view the controls steer by

		resetLookInput();
		this.takeAim();

		// Lift the watched point straight up.
		persisted.rigCam.up = CloneVector3(WORLD_NORMALS.Up);
		this.look.set(this.aimPoint());
	}

	// Keep the camera in front of walls with blockerZoom.
	pullIn(position) {
		if (!this.hasAddon("blockerZoom")) return position;

		const reach     = Vector3Distance(position, this.look);
		const direction = ResolveVector3Axis(SubtractVector3(position, this.look));

		// Keep the same pull as the target moves.
		this.currentDistance.value = Math.max(0, reach - this.pulled.value);
		this.settleArm(this, this.look, direction, reach, CAMERA_TUNING.Body.Radius.value);
		this.pulled.value = reach - this.currentDistance.value;
		return AddVector3(this.look, ScaleVector3(direction, this.currentDistance.value));
	}

	// Ease the watched point after the target.
	watchTarget() {
		this.look.set(LerpVector3(this.look, this.aimPoint(), this.frame.follow));
	}

	// Keep the controls steady while the player holds the same keys.
	prepare() {
		const cameraState = this.frame.cameraState, input = GetPlayerInput();
		const keys  = `${input.forward},${input.right}`;
		if (keys !== this.keys) this.basis = { forward: cameraState.forward, up: cameraState.up };
		this.keys = keys;
		return { control: "free", basis: this.basis, limits: noLimits };
	}
}

/* === FIXED CAM (Locked framing that follows the target) === */

// Follow the target with a locked framing.
class fixedCam extends placedCam {
	constructor(frame) {
		super(frame);
		const { angle, lockAxes } = frame.setup.modeOptions;
		const yaw = angle.yaw.toRadians();
		this.arm      = ScaleVector3(viewDirection(angle), -1);         // Direction from the watched point to the camera
		this.right    = { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };  // Direction of the screen's right side
		this.scroll   = this.addonOf("autoScroll") ?? null;
		this.origin   = this.look.clone();                              // Location when the mode started
		this.scrolled = new Unit(0, "cnu");                             // Distance scrolled since the mode started
		this.limits   = { axes: [], edges: [] };                        // Locked player axes and clamped screen edges
		this.outside  = false;                                          // Whether the target is out of view

		// Lock each axis at its authored value or the target's.
		this.limits.axes = lockAxes.map(({ axis, value }) => ({ axis, value: value === null ? frame.target.transform.position[axis] : value.value }));
		this.placeFixed();

		const locks = this.limits.axes.map(({ axis, value }) => `${axis}=${value.toFixed(2)}`).join(", ");
		Log("ENGINE", `fixedCam initialized: locks [${locks}]${this.scroll === null ? "" : ", scrolling"}`, "log", "Level");
	}

	// Build the locked view.
	fixedView() {
		const setup    = this.frame.setup;
		const lift     = ScaleVector3(WORLD_NORMALS.Up, setup.heightOffset.value);
		const position = AddVector3(AddVector3(this.look, ScaleVector3(this.arm, setup.distance.value)), lift);
		const forward  = ResolveVector3Axis(SubtractVector3(this.look, position));
		return { position, forward, right: this.right, up: CrossVector3(this.right, forward) };
	}

	// Show the locked view.
	placeFixed() {
		const cameraState = this.frame.cameraState, view = this.fixedView();
		cameraState.position.set(this.pullIn(view.position));
		cameraState.target.set(this.look);
		cameraState.forward = view.forward;
		cameraState.right   = view.right;
		cameraState.up      = view.up;
		return view;
	}

	// Move the watched point along the scroll.
	holdScroll() {
		const direction = this.scroll.direction;
		this.look.add(ScaleVector3(direction, this.scrolled.value - DotVector3(SubtractVector3(this.look, this.origin), direction)));
	}

	// Tell the game when the target leaves the view.
	watchEdges(view) {
		const { target, cameraState } = this.frame;
		const edge = screenSides.find((side) => (
			!this.scroll.clamp[side] && AabbPlaneSpan(target.physics.collision.aabb, view.position, viewEdge(view, cameraState.aspect, side)).max < 0
		));
		const outside = edge !== undefined;

		if (outside && !this.outside) {
			Log("ENGINE", `Player left the view through the ${edge} edge`, "log", "Level");
			if (target.customEvents.State.includes("display")) {
				SendEvent("PLAYER_STATE", {
					type      : "display",
					label     : "leftView",
					objectType: target.type,
					id        : target.id,
					position  : CloneVector3(target.transform.position),
					edge,
				});
			}
		}
		this.outside = outside;
	}

	// Build a screen edge that holds the player in
	clampedEdge(view, side) {
		const id     = `${side}Edge`;
		const normal = viewEdge(view, this.frame.cameraState.aspect, side);
		const axes   = this.limits.axes;
		if (axes.length === 0) return { id, point: view.position, normal };

		// Push straight when axes are locked
		const flat = CloneVector3(side === "left" || side === "right" ? view.right : view.up);
		for (const { axis } of axes) flat[axis] = 0;
		const straight = ScaleVector3(ResolveVector3Axis(flat), side === "left" || side === "bottom" ? 1 : -1);

		// Line it up with the screen's edge
		const from  = this.frame.target.transform.position;
		const reach = -DotVector3(SubtractVector3(from, view.position), normal) / DotVector3(straight, normal);
		return { id, point: AddVector3(from, ScaleVector3(straight, reach)), normal: straight };
	}

	// Scroll the view and its edges.
	prepare() {
		if (this.scroll !== null) {
			this.scrolled.value += this.scroll.speed.value * this.frame.deltaSeconds;
			this.holdScroll();

			const view = this.fixedView();
			this.limits.edges = screenSides.filter((side) => this.scroll.clamp[side]).map((side) => this.clampedEdge(view, side));
		}

		const { forward, up } = this.frame.cameraState;
		return { control: "free", basis: { forward, up }, limits: this.limits };
	}

	// Follow the target, with some slack up and down.
	followFixed() {
		const aim   = this.aimPoint();
		const half  = Vector3Distance(this.look, this.frame.cameraState.position) * Math.tan(DegreesToRadians(CONFIG.Camera.Fov) * 0.5);
		const room  = half * (1 - CAMERA_TUNING.Modes.Fixed.EdgeMargin);
		const rise  = aim.y - this.look.y;
		const clamp = this.scroll === null ? null : this.scroll.clamp;
		const held  = Math.abs(rise) <= room || (clamp !== null && (rise > 0 ? clamp.top : clamp.bottom));
		this.look.set(LerpVector3(this.look, { x: aim.x, y: held ? this.look.y : aim.y - Math.sign(rise) * room, z: aim.z }, this.frame.follow));
	}

	// Move the view with the target and the scroll.
	update() {
		if (this.scroll === null) {
			this.followFixed();
			this.placeFixed();
		}
		else {
			if (this.scroll.follow) this.followFixed();
			this.holdScroll();
			this.watchEdges(this.placeFixed());
		}
	}
}

/* === STATIC CAM (Watch the target from one spot) === */

// Watch the target from a fixed spot.
class staticCam extends placedCam {
	constructor(frame) {
		super(frame);
		
		const teleporting = this.addonOf("teleporting");
		this.nodes    = teleporting === undefined ? null : teleporting.nodes;
		this.position = new UnitVector3(0, 0, 0, "cnu");  // The camera's spot

		// Start at the closest node or the authored spot
		this.node = this.nodes === null ? null : closestNode(this.nodes, frame.target);
		this.position.set(this.node ?? frame.setup.modeOptions.position);

		// Mark the nodes in the debug overlay.
		const arms = [{ x: 0.5, y: 0, z: 0 }, { x: 0, y: 0.5, z: 0 }, { x: 0, y: 0, z: 0.5 }];
		for (const node of this.nodes ?? []) for (const arm of arms) frame.cameraState.guides.push([SubtractVector3(node, arm), AddVector3(node, arm)]);
		this.placeStatic();
		Log("ENGINE", `staticCam initialized: ${this.nodes === null ? "one spot" : `${this.nodes.length} nodes`}`, "log", "Level");
	}

	// Watch the target from the camera's spot.
	placeStatic() {
		aimView(this.frame.cameraState, this.pullIn(this.position), this.look);
	}

	// Move to the closest node and watch the target.
	update() {
		if (this.nodes !== null) {
			// Switch only when clearly closer to prevent flickering.
			const from = this.frame.target.transform.position, closest = closestNode(this.nodes, this.frame.target);
			if (Vector3Distance(closest, from) < Vector3Distance(this.node, from) * 0.9) this.node = closest;

			// Slide to the node instead of cutting to it.
			const gap  = SubtractVector3(this.node, this.position);
			const step = CAMERA_TUNING.Modes.Static.NodeSpeed.value * this.frame.deltaSeconds;
			this.position.add(Vector3Length(gap) <= step ? gap : ScaleVector3(ResolveVector3Axis(gap), step));
		}

		this.watchTarget();
		this.placeStatic();
	}
}

/* === TRACK CAM (The camera rides an authored track) === */

// Ride the camera along an authored track.
class trackCam extends placedCam {
	constructor(frame) {
		super(frame);

		const { points, smoothing } = frame.setup.modeOptions;
		const cutscene = this.addonOf("cutscene");
		this.timing   = cutscene === undefined ? null : cutscene.keytimesMs;  // The cutscene addon's keytimes
		this.segment  = 0;                                                    // Piece of the path closest to the target
		this.progress = 0;                                                    // The camera's spot along the track
		this.elapsed  = 0;                                                    // Seconds since the mode started

		// The smoothed track. Progress counts in points (1.5 = halfway from point 1 to 2).
		this.path = buildTrack(points, smoothing);

		// Draw the track in the debug overlay.
		for (let i = 0; i < this.path.length - 1; i++) frame.cameraState.guides.push([this.path[i].position, this.path[i + 1].position]);

		// Start on the piece closest to the target.
		const from = frame.target.transform.position;
		for (let index = 1; index < this.path.length - 1; index++) {
			if (this.spotOn(index, from).distance < this.spotOn(this.segment, from).distance) this.segment = index;
		}
		this.progress = this.spotOn(this.segment, from).progress;
		this.placeTrack();
		Log("ENGINE", `trackCam initialized: ${points.length} points${this.timing === null ? "" : ", timed"}`, "log", "Level");
	}

	// Find the closest spot on one piece of the track.
	spotOn(index, point) {
		const start = this.path[index], end = this.path[index + 1];

		// Use the start of a piece without length.
		const share    = start.size > EPSILON ? Clamp01(DotVector3(SubtractVector3(point, start.position), start.piece) / start.size) : 0;
		const position = LerpVector3(start.position, end.position, share);
		return { position, progress: Lerp(start.progress, end.progress, share), distance: Vector3Distance(point, position) };
	}

	// Find the closest spot on the track.
	followTrack(point) {
		let best = this.spotOn(this.segment, point);

		// Search outward from the last piece, for tracks that double back.
		for (const step of [1, -1]) for (let index = this.segment + step; index >= 0 && index < this.path.length - 1; index += step) {
			const spot = this.spotOn(index, point);
			if (spot.distance >= best.distance) break;
			best = spot;
			this.segment = index;
		}
		return best;
	}

	// Turn the elapsed time into progress along the track.
	timedProgress(times, last) {
		const ms = this.elapsed * 1000;
		let index = 0;
		while (index < times.length - 1 && times[index + 1] <= ms) index++;

		return Math.min(index + (index === times.length - 1 ? 0 : Clamp01((ms - times[index]) / (times[index + 1] - times[index]))), last);
	}

	// Find the spot on the track based on the progress
	spotAt(progress) {
		let index = 0;
		while (index < this.path.length - 2 && this.path[index + 1].progress <= progress) index++;

		const start = this.path[index], end = this.path[index + 1];
		return { position: LerpVector3(start.position, end.position, Clamp01((progress - start.progress) / (end.progress - start.progress))), progress };
	}

	// Place the camera on the track and aim it
	placeTrack() {
		const frame = this.frame;
		const { points, aim } = frame.setup.modeOptions;

		// Glide toward the target to smooth out the corners.
		if (this.timing === null) this.progress = Lerp(this.progress, this.followTrack(frame.target.transform.position).progress, frame.follow);
		const spot = this.spotAt(this.timing === null ? this.progress : this.timedProgress(this.timing, points.length - 1));

		const position = this.pullIn(spot.position);
		const sight    = aim === "target" ? this.look : AddVector3(position, viewDirection(angleAt(points, spot.progress)));
		aimView(frame.cameraState, position, sight);
	}

	// Move the camera along the track
	update() {
		this.elapsed += this.frame.deltaSeconds;
		this.watchTarget();
		this.placeTrack();
	}
}

/* === MANUAL CAM (The game places the camera) === */

// Show the view the game sets.
class manualCam extends cameraMode {
	// Start from the current view, except for points the game already set.
	constructor(frame) {
		super(frame);
		resetLookInput();

		const { position, target, waiting } = persisted.manualCam;
		if (!waiting.position) position.set(frame.cameraState.position);
		if (!waiting.target)   target.set(frame.cameraState.target);
		waiting.position = false;
		waiting.target   = false;
		this.update();
	}

	// Show the game's view and steer by it
	prepare() {
		this.update();
		const { forward, up } = this.frame.cameraState;
		return { control: "free", basis: { forward, up }, limits: noLimits };
	}

	// Show the game's view
	update() {
		aimView(this.frame.cameraState, persisted.manualCam.position, persisted.manualCam.target);
	}
}

// Set a point of the manual-mode view.
function SetManualView(key, point, activeMode) {
	persisted.manualCam[key].set(point);
	persisted.manualCam.waiting[key] = activeMode !== "manual";
}

/* === MODES === */

// Each mode's class. prepare runs before movement, update after physics.
const CAMERA_MODES = { orbitCam, freeCam, chaseCam, sideCam, fixedCam, staticCam, trackCam, manual: manualCam };

// Reset every mode for a new level.
function ResetCameraModes(sceneGraph, levelBase) {
	const rig = persisted.rigCam;
	resetLookInput();
	rig.obstructionLogged = false;
	rig.obstructionClear  = 0;
	rig.up                = CloneVector3(WORLD_NORMALS.Up);
	rig.pivot.set(levelBase.target);
	rig.direction = ResolveVector3Axis(SubtractVector3(levelBase.position, levelBase.target));

	// Forget the last level's setups.
	rig.setup                            = null;
	persisted.freeCam.settings           = null;
	persisted.manualCam.waiting.position = false;
	persisted.manualCam.waiting.target   = false;

	// Link the level's void linings to their surfaces.
	linings.walls.clear();
	linings.hosts.clear();
	const { voids, terrain, obstacles } = sceneGraph;
	for (const [entries, surfaces] of [[voids.terrain, terrain.entries], [voids.obstacles, obstacles.entries]]) {
		const byId = new Map(surfaces.map((mesh) => [mesh.id, mesh]));
		for (const entry of entries) for (const id in entry.relations) {
			const host = byId.get(id);
			if (!linings.walls.has(host)) linings.walls.set(host, []);
			for (const wall of entry.relations[id].voidWallMeshes) {
				linings.walls.get(host).push(wall);
				linings.hosts.set(wall, host);
			}
		}
	}
}

/* === EXPORTS === */

export { CAMERA_MODES, DetectBlockers, ResetCameraModes, SetManualView };
