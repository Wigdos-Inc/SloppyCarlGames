// Every approved jailbreak (JB-1 to JB-6, logged in ENGINE_OBSTACLES.md). This module is the ONLY place that
// reaches into engine runtime state the ENGINE API doesn't expose. Positions are CNU; rotations are radians.

// ─── JAILBREAK JB-1 (approved by the author 2026-12-16) ───
// The engine exposes no way to move, hide or restore entities at runtime. Everything here goes away once
// the engine ships an entity API (move / velocity / despawn / respawn).

let byId = new Map();

// Indexes the freshly built scene's entities by id. Call after every Level.Build.
export function Bind() {
	byId = new Map(ENGINE.Level.GetScene().entities.map((entity) => [entity.id, entity]));
}

export function Pos(id) {
	const p = byId.get(id).transform.position;
	return { x: p.x, y: p.y, z: p.z };
}

export function Place(id, position) {
	byId.get(id).transform.position.set(position);
}

export function Turn(id, yaw) {
	byId.get(id).transform.rotation.set({ x: 0, y: yaw, z: 0 });
}

export function Spin(id, rotation) {
	byId.get(id).transform.rotation.set(rotation);
}

// Entity scale is a plain {x, y, z} object (position/rotation are engine vectors with .set).
export function Size(id, scale) {
	Object.assign(byId.get(id).transform.scale, scale);
}

export function Velocity(id) {
	const v = byId.get(id).velocity;
	return { x: v.x, y: v.y, z: v.z };
}

export function Push(id, velocity) {
	byId.get(id).velocity.set(velocity);
}

export function Hide(id) {
	const entities = ENGINE.Level.GetScene().entities;
	const index = entities.indexOf(byId.get(id));
	if (index >= 0) entities.splice(index, 1);
}

export function Show(id) {
	const entities = ENGINE.Level.GetScene().entities;
	const entity = byId.get(id);
	if (!entities.includes(entity)) entities.push(entity);
}

function PlayerState() {
	return ENGINE.Level.Player.GetState();
}

// ─── JAILBREAK JB-2 (approved by the author via EXPANSIONS.md, 2026-12-16) ───
// Player impulses: knockback, double jump, launch pads, ground pound, bomb jump. Replaced by a future
// `Player.Launch(velocity)`. Velocities are CNU/s.

// Sets the player's velocity the way the engine's own knockback does: `launched` lets it rise past the jump logic.
export function Launch(velocity) {
	const state = PlayerState();
	state.velocity.set(velocity);
	state.physics.launched = true;
}

// Sets the player's velocity without the launched flag (a dive straight down).
export function Drive(velocity) {
	PlayerState().velocity.set(velocity);
}

export function PlayerVelocity() {
	const v = PlayerState().velocity;
	return { x: v.x, y: v.y, z: v.z };
}

// True while the engine still allows a normal ground jump after walking off a ledge.
export function InCoyote() {
	return PlayerState().movement.jump.window.coyote > 0;
}

// After a mid-air jump: drop any buffered jump (or landing fires another) and replay the jump pose.
export function AirJumpPose() {
	const state = PlayerState();
	state.movement.jump.window.buffer = 0;
	state.action = "Jumping";
	state.movement.jump.startY.value = state.transform.position.y;
}

// ─── JAILBREAK JB-3 (approved by the author via EXPANSIONS.md, 2026-12-16) ───
// Live movement stats. The Unit fields are shared with the engine's character template, so each build
// swaps in private clones first. Replaced by a future `Player.SetMeta`.

const UNIT_STATS = ["maxSpeed", "acceleration", "deceleration", "jumpHeight"];
let statBase = null;

// Call after every Level.Build: takes private copies of the stats and remembers their built values.
export function OwnStats() {
	const meta = PlayerState().character.meta;
	statBase = { airControl: meta.airControl };
	for (const name of UNIT_STATS) {
		meta[name] = meta[name].clone();
		statBase[name] = meta[name].value;
	}
}

// Sets a stat to its built value times `factor`.
export function ScaleStat(name, factor) {
	const meta = PlayerState().character.meta;
	if (name === "airControl") meta.airControl = statBase.airControl * factor;
	else meta[name].value = statBase[name] * factor;
}

// ─── JAILBREAK JB-4 (approved by the author via EXPANSIONS.md, 2026-12-16) ───
// Colour multipliers on model parts ({r,g,b,a}, values above 1 brighten; null restores). Keep a = 1.

export function Tint(id, color) {
	for (const part of byId.get(id).model.parts) part.mesh.display.color = color;
}

export function TintPlayer(color) {
	for (const part of PlayerState().model.parts) part.mesh.display.color = color;
}

// ─── JAILBREAK JB-5 (approved by the author via EXPANSIONS.md, 2026-12-16) ───
// Poses the parts of non-player entities (the engine animates only the player). Part transforms are
// relative to the parent part: position in CNU, rotation in radians. Replaced by `Entities.Animate`.

// The part's built rest transform, as plain numbers.
export function PartRest(id, partId) {
	const rest = byId.get(id).model.defaultPose.parts.find((part) => part.id === partId).localTransform;
	return {
		position: { x: rest.position.x, y: rest.position.y, z: rest.position.z },
		rotation: { x: rest.rotation.x, y: rest.rotation.y, z: rest.rotation.z },
		scale: { ...rest.scale },
	};
}

export function PosePart(id, partId, position, rotation) {
	const local = byId.get(id).model.index[partId].localTransform;
	local.position.set(position);
	local.rotation.set(rotation);
}

export function ScalePart(id, partId, scale) {
	byId.get(id).model.index[partId].localTransform.scale = { ...scale };
}

// The engine re-poses an entity only when its rotation or scale changed since the last pose, so nudge the
// recorded rotation by a hair after editing parts.
export function Repose(id) {
	byId.get(id).model.posedTransform.rotation.y += 1e-6;
}

// ─── JAILBREAK JB-6 (approved by the author via EXPANSIONS.md, 2026-12-16) ───
// Plays an authored player animation set on demand (attack poses). Replaced by `Player.Animate`.

// Starts the set with the engine's usual blend from the current pose. A non-looping set holds its last frame.
export function PlayPose(name) {
	const runtime = PlayerState().display.animationRuntime;
	runtime.snapshots = new Map(runtime.displayedOffsets);
	runtime.colorSnapshots = new Map(runtime.colorDisplayed);
	runtime.correctionN = 6;
	runtime.correctionCounter = 6;
	runtime.elapsed = 0;
	runtime.currentSetName = name;
}

// Hands the pose back to the engine, which re-resolves it from the player's action and blends.
export function EndPose() {
	PlayerState().display.animationRuntime.lastAction = null;
}
