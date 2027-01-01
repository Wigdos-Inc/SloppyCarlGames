// Every jailbreak in the game: direct reads and writes of live engine state that ENGINE has no API for.
// Positions are CNU, rotations radians.

export const Scene = () => ENGINE.Level.GetScene();
export const Player = () => ENGINE.Level.Player.GetState();

/* === ENTITIES (no spawn, move, tint or despawn API) === */

export const FindEntity = (id) => Scene().entities.find((entity) => entity.id === id);

// Ghosts and trash are all built with the level, then taken out of the scene and put back.
export function Hide(entity) {
	const entities = Scene().entities;
	entities.splice(entities.indexOf(entity), 1);
}

export function Show(entity) {
	Scene().entities.push(entity);
}

export function SetPos(entity, x, y, z) {
	entity.transform.position.set({ x, y, z });
}

export function SetYaw(entity, radians) {
	entity.transform.rotation.set({ x: 0, y: radians, z: 0 });
}

export function SetScale(entity, width, height = width) {
	Object.assign(entity.transform.scale, { x: width, y: height, z: width });
}

// Multiplies the authored color of every part. Values above 1 brighten, null restores.
export function Tint(entity, color) {
	entity.model.parts.forEach((part) => { part.mesh.display.color = color; });
}

export function TintPart(entity, partId, color) {
	entity.model.parts.find((part) => part.id === partId).mesh.display.color = color;
}

/* === PLAYER (no speed, facing or knockback API) === */

// CNU per second.
export function SetPlayerSpeed(speed) {
	Player().character.meta.maxSpeed.value = speed;
}

export function FacePlayer(direction) {
	const player = Player();
	Object.assign(player.facing, { x: direction.x, y: 0, z: direction.z });
	// The engine skips a player who stands still, and a new facing alone doesn't wake them.
	player.physics.lastFrame.resting = false;
}

// `launched` keeps ground contact from cancelling the launch.
export function LaunchPlayer(velocity) {
	const player = Player();
	player.velocity.set(velocity);
	player.physics.launched = true;
}

export const Dist3D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
