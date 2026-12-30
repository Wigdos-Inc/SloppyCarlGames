// Handles enemy AI and state

// Receives enemy data from Level.js when enemy is within AI distance.
// Uses builder/NewEntity.js to build enemy projectile attacks.

import { Log, SendEvent } from "../../core/meta.js";
import { SubtractVector3, ResolveVector3Axis, CloneVector3 } from "../../math/Vector3.js";
import { DetectCombatOverlaps } from "../../physics/Collision.js";
import { TriggerPlayerDeath, SetPlayerAction } from "../../player/Master.js";

const knockbackForce = 12;

// Send a player/enemy event
function emitEvent(source, category, type, label, detail) {
	if (!source.customEvents[category].includes(type)) return;

	SendEvent(`${source.type === "player" ? "PLAYER" : "ENTITY"}_${category.toUpperCase()}`, {
		type, label,
		objectType: source.type,
		id        : source.id,
		position  : CloneVector3(source.transform.position),
		velocity  : CloneVector3(source.velocity),
		...detail,
	});
}

// Deal damage between the player and enemies
function HandleEnemyCollisions(playerState, sceneGraph) {
	if (playerState.action === "Dead") return;

	// Use three-layer combat detection.
	const combatResults = DetectCombatOverlaps(playerState, sceneGraph.entities);

	for (let i = combatResults.count - 1; i >= 0; i--) {
		const result = combatResults.items[i];

		emitEvent(playerState, "Physics", "collision", "contact", {
			contactType: "combat",
			otherId    : (result.type === "player-attacks" ? result.target : result.attacker).id,
		});

		if (result.type === "player-attacks") {
			// === ENEMY TAKES DAMAGE ===
			const entity = result.target;
			if (entity.type !== "enemy") continue;

			entity.combat.hp--;
			Log("ENGINE", `Enemy "${entity.id}" hit by player. HP: ${entity.combat.hp}`, "log", "Level");

			emitEvent(entity, "Combat", "damage", "received", { amount: 1, sourceId: playerState.id });
			emitEvent(playerState, "Combat", "damage", "inflicted", { amount: 1, targetId: entity.id });

			if (entity.combat.hp <= 0) {
				const idx = sceneGraph.entities.indexOf(entity);
				if (idx !== -1) {
					emitEvent(entity, "Lifetime", "despawn", "destroyed");
					sceneGraph.entities.splice(idx, 1);
				}
				Log("ENGINE", `Enemy "${entity.id}" destroyed.`, "log", "Level");
			}
		}
		else if (result.type === "entity-attacks" && !playerState.combat.invulnerable.active) {
			// === PLAYER TAKES DAMAGE ===
			const entity = result.attacker;
			if (entity.type !== "enemy") continue;

			emitEvent(entity, "Combat", "damage", "inflicted", { amount: 1, targetId: playerState.id });

			applyPlayerDamage(playerState, entity.transform.position);
			break;
		}
	}
}

function applyPlayerDamage(playerState, damageSourcePosition) {
	// Drop ALL primary collectibles on damage.
	const dropCount = Math.max(0, playerState.collectibles);
	playerState.collectibles = 0;

	Log("ENGINE", `Player damaged! Lost ${dropCount} collectibles. Remaining: ${playerState.collectibles}`, "log", "Level");

	if (dropCount > 0) Log("ENGINE", `[Placeholder] Would spawn ${dropCount} collectible entities.`, "log", "Level");

	// Check for death when no collectibles were available at hit time
	if (dropCount <= 0) {
		TriggerPlayerDeath();
		return;
	}

	// Apply knockback impulse (direction away from damage source).
	const knockDir = ResolveVector3Axis(SubtractVector3(playerState.transform.position, damageSourcePosition));
	playerState.velocity.set({
		x: knockDir.x * knockbackForce,
		y: Math.max(knockDir.y * knockbackForce, knockbackForce * 0.5),
		z: knockDir.z * knockbackForce,
	});
	playerState.physics.launched = true;

	// Start invulnerability.
	playerState.combat.invulnerable.active     = true;
	playerState.combat.invulnerable.timer      = 2;
	playerState.combat.invulnerable.flashTimer = 0;

	// Transition to stunned action.
	SetPlayerAction("Stunned");

	emitEvent(playerState, "Combat", "damage", "received", { collectibles: playerState.collectibles, dropped: dropCount, amount: 1 });
}

/* === EXPORTS === */

export { HandleEnemyCollisions };
