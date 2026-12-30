// Assembles the player as an entity.

// Used by player/Master.js to build the player for a level.
// Used by handlers/game/Simulator.js to build players for preview.
// Uses builder/NewEntity.js to build the entity.

import { BuildEntity } from "../builder/NewEntity.js";
import { Unit, UnitVector3 } from "../math/Utilities.js";
import { Log } from "../core/meta.js";

/* === SPAWN SURFACE === */

// Surface a player without one spawns on, keeping its coordinates absolute.
const playerSurfaceId = "player-origin";

const playerSurfaceMap = {
	[playerSurfaceId]: {
		position: new UnitVector3(0, 0, 0, "cnu"),
		topY    : 0,
	},
};

/* === DEFINITION SYNTHESIS === */

// Build the entity definition the player is assembled from.
function synthesizeDefinition(character, playerData) {
	return {
		id               : "player",
		type             : "player",
		blueprintId      : character.id,
		meta             : { hp: 3 },
		attacks          : [],
		collisionOverride: character.collisionOverride,
		customEvents     : playerData.customEvents,
		animations       : playerData.animations,
		velocity         : new UnitVector3(0, 0, 0, "cnu"),          // Per second
		movement: {
			speed  : new Unit(0, "cnu"),                             // Per second. Zero'd for input controls
			start  : playerData.rootTransform.position.clone(),
			end    : playerData.rootTransform.position.clone(),
			physics: { ...character.physics },
		},

		model: {
			spawnSurfaceId: playerData.spawnSurfaceId ?? playerSurfaceId,
			rootTransform : playerData.rootTransform,
			parts         : character.model.parts,
		},
	};
}

/* === PUBLIC API === */

// Assemble the player entity from a character template.
function BuildPlayerModel(character, playerData, surfaceMap) {
	const entity = BuildEntity(synthesizeDefinition(character, playerData), { ...surfaceMap, ...playerSurfaceMap }, null, null);

	Log(
		"ENGINE",
		`
			Player model built: 
			- Parts   : ${entity.model.parts.length}
			- Collider: ${entity.physics.collision.physics.shape}.
		`,
		"log",
		"Level"
	);

	return entity;
}

/* === EXPORTS === */

export { BuildPlayerModel };
