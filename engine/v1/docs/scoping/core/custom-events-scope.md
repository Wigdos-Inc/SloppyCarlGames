# Custom Event Rework (0.36, stage 1)

Temporary scoping document, started 2026-11-27. The design is settled. Labels marked *draft* still need the author's review.

The current flags have one entry per action (`Spawn`, `Despawn`, `GroundedChange`, `DamageReceived`…), and several events send with no gate at all. The rework replaces the per-action flags with categories, gives events one standard shape, and gates every object event.

---

## 1. Config

- `CONFIG.CustomEvents[target][category]` holds one boolean per category.
- **The config holds no types.**
- Targets:
  - `Entities`, which includes the player and particles. Particles are entities.
  - `Obstacles`
  - `Terrain`
  - `Triggers`
- The `Particles` target goes away, along with every per-action flag.

## 2. Type catalogue

A new file, `core/customEvents.json`, lists each target's categories and their types. The engine authors it, the same way `camera/sets.json` lists camera modes. Normalize checks payloads against it.

| Target | Lifetime | Physics | State | Combat |
|---|---|---|---|---|
| Entities | spawn, despawn | collision, correction, medium | loop, movement, ability, teleport, display | damage, attack |
| Obstacles | spawn, despawn | collision | | damage, attack |
| Terrain | spawn, despawn | collision | movement | |
| Triggers | spawn, despawn | | trigger | |

**Stubs.** These sit in the catalogue and the config, and nothing sends them yet:
- Entities: `medium`, `ability`, `teleport`, `attack`
- every Obstacle, Terrain and Trigger event

## 3. Opt-in on objects

- An object's payload lists the types it wants, per category: `customEvents: { Physics: ["collision"], State: ["loop", "movement"] }`.
- The keys match the CONFIG category names.
- A game never needs to learn a path tree. It names a category, then the types in it.
- This replaces every boolean `customEvents` schema in `core/canonSchemas.json`:
  - `levelEntityBlueprint` (also used by `levelEntityOverride` and `entityTemplate`)
  - `levelPlayer`
  - `particleGenerator` (also used by `particleRequest`)
- `normalize.js` checks each category and type against the catalogue for the object's target. It warns about invalid entries and drops them.
- Particle groups built in `builder/NewParticles.js` (`synthesizeGroupDefinition`) take the new shape. A particle request's own `customEvents` gates its group-end event.

**The rule:** an event sends only when the CONFIG category is on and the object listed the type.

## 4. Event shape

- Events are named `TARGET_CATEGORY`: `ENTITY_LIFETIME`, `OBSTACLE_PHYSICS`, `TERRAIN_STATE`, `TRIGGER_STATE`, and so on.
- **The player is separate:** it sends `PLAYER_*` events, because the player is special. It is gated by the `Entities` target.
- Every payload carries `{ type, label, objectType, id, ...detail }`:
  - `type`: the catalogued type. This is the deepest level of specification.
  - `label`: the specific case within that type, for example `type: "despawn", label: "death"`.
  - `objectType`: the object's own type (`"player"`, `"enemy"`…). This takes over the old payload `type` field.
  - `id`: the object's id.

## 5. Mapping today's events

| Today | Becomes |
|---|---|
| `PLAYER_SPAWN` / `ENTITY_SPAWN` ([Level.js](engine/v1/handlers/game/Level.js#L388)) | `*_LIFETIME { type: "spawn", label: "spawn" }` *(draft label)* |
| `ENTITY_DESPAWN` ([Enemy.js](engine/v1/handlers/game/Enemy.js#L69)), plus `ENEMY_DESTROYED` folded in | `ENTITY_LIFETIME { type: "despawn", label: "destroyed" }` |
| `ENTITY_DESPAWN` ([Collectible.js](engine/v1/handlers/game/Collectible.js#L27)), plus `COLLECTIBLE_PICKED_UP` folded in | `ENTITY_LIFETIME { type: "despawn", label: "collect" }`. `total` is dropped, since counting isn't defined as anyone's job yet. |
| `PLAYER_DEATH` ([player/Master.js](engine/v1/player/Master.js#L210)) | `PLAYER_LIFETIME { type: "despawn", label: "death" }` |
| `PARTICLES_ENDED` ([Level.js](engine/v1/handlers/game/Level.js#L411)) | `ENTITY_LIFETIME { type: "despawn", label: "ended" }` *(draft label)*, gated per request |
| `*_COLLISION` ([physics/Master.js](engine/v1/physics/Master.js#L127), [Enemy.js](engine/v1/handlers/game/Enemy.js#L25)) | `*_PHYSICS { type: "collision", label: "contact" }` *(draft label)* |
| `PLAYER_GROUNDED_CHANGE` ([physics/Master.js](engine/v1/physics/Master.js#L294)) | `PLAYER_PHYSICS { type: "correction", label: "grounded" / "airborne" }` *(draft labels)* |
| `PLAYER_LOOP_ENGAGED` / `RELEASED` ([sendLoopEvent](engine/v1/camera/Master.js#L95)) | `PLAYER_STATE { type: "loop", label: "engaged" / "released" }` |
| `PLAYER_ACTION_CHANGE` ([player/Master.js](engine/v1/player/Master.js#L162)) | `PLAYER_STATE { type: "movement", label: <action> }`, now with the player's current velocity |
| `PLAYER_JUMP_START` / `END` ([player/Movement.js](engine/v1/player/Movement.js#L426)) | `PLAYER_STATE { type: "movement", label: "jumpStart" / "jumpEnd" }` *(draft labels)* |
| `*_DAMAGE_RECEIVED` / `INFLICTED` ([Enemy.js](engine/v1/handlers/game/Enemy.js)) | `*_COMBAT { type: "damage", label: "received" / "inflicted" }` |
| new: squeeze (§6) | `*_PHYSICS { type: "collision", label: "squeeze" }` |
| new: auto-scroll open edge ([camera-modes-scope.md](../camera/camera-modes-scope.md)) | `PLAYER_STATE { type: "display", label: "leftView" }` |

## 6. Squeeze

A general physics feature: it detects an entity pressed between opposing solids that leave it no way out.

**Why a final-overlap check alone fails.** [slideAlongContacts](engine/v1/physics/Collision.js#L550) adds each contact's push in turn. With two opposing walls, the entity flickers between them: on some frames only one wall overlaps at the end.

**Detection,** in [runPhysicsLoop](engine/v1/physics/Master.js#L103):
- Collect the push normals from every pass of the 3-pass overlap loop.
- The entity is squeezed when all three hold:
  1. all 3 passes ran;
  2. `finalOverlaps` still holds solids;
  3. two of the collected normals are within `CONFIG.Physics.Collision.SqueezeThreshold` of opposite.
- `SqueezeThreshold` is in degrees: the largest angle difference between two pushers that still counts. It's added to API_CONFIG at the author's request.
- **Wall and steep ramp:** not a squeeze. The ramp resolves the overlap by moving the entity up, so condition 2 fails.
- **Floor and a lowering ceiling:** a squeeze.

**Event.** `*_PHYSICS { type: "collision", label: "squeeze", normals, ids }`, where `ids` are the two pushers. It fires **once**, and has no start/end pair.

**Re-arming.** A new runtime field, `physics.lastFrame.squeezed`, sits beside `collisionKey` in [NewEntity.js](engine/v1/builder/NewEntity.js#L546). `collisionKey` already does the same job for new contacts. The event re-arms once the entity is free.

**Screen edges.** The auto-scroll addon's clamped screen edges count as walls.

## 7. Exempt from gating

Events that follow from something the game itself chose to do bypass gating:
- `LEVEL_*`
- `UI_REQUEST`: both when the game invokes the engine and on authored menu switches
- `UI_RENDERED`, `USER_INPUT`, `SPLASH_REQUEST`, `INTRO_CINEMATIC_REQUEST`, `SIMULATOR_EXITED`

**Every object event is gated.**

## 8. Open

- Review the *draft* labels in §5.
