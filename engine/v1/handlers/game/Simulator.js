// Runs the Simulator, a scene for previewing models

// Used by core/ini.js for the game-facing Simulator calls
// Used by handlers/Controls.js for simulator input
// Uses handlers/game/Level.js to build the scene and spawn the loaded object into it
// Uses core/validate.js to check the game's simulator payloads
// Uses player/Model.js to build players
// Uses builder/NewObject.js, NewEntity.js and subProcesses/Chunks.js to place the loaded object on the platform
// Uses builder/NewParticles.js for the loaded object's generators
// Uses builder/templates/ for the platform and the engine's templates
// Uses camera/Master.js to run the orbit camera
// Uses handlers/game/Animation.js to animate the loaded entity
// Uses handlers/UI.js to show the HUD
// Uses handlers/Render.js to bake decals into the downloaded model

import { Build, Clear as ClearLevel, GetScene, StopLevelLoop, SpawnIntoScene, AddEntityToScene, DespawnFromScene, SpawnParticleRequests } from "./Level.js";
import { BuildPlayerModel } from "../../player/Model.js";
import CharacterData from "../../player/characters.json" with { type: "json" };
import { ParticleGeneratorRequests, PARTICLE_OVERRIDE_KEYS } from "../../builder/NewParticles.js";
import { PrepareCamera, UpdateCamera, FrameCamera } from "../../camera/Master.js";
import { ResolveEntityAnimation } from "./Animation.js";
import { Cache, Log, SendEvent, ENTITY_TYPES, EngineInitialized, AssignFields } from "../../core/meta.js";
import { CreateUI, Clear as ClearUI, ApplyScreen } from "../UI.js";
import { SetElementText, RemoveRoot, DECAL_SHAPE_CODES, DECAL_FACE_ROTATIONS, ResolveDecalShapeCode, SelectDecalFacets, DecalSurfaceUv, BuildDecalPlacementMatrix, CapsuleBand, DecalRounding } from "../Render.js";
import { ValidateSimulatorPayload, ValidateSimulatorBulkPayload } from "../../core/validate.js";
import { AddChunk, RemoveChunkMember } from "../../builder/subProcesses/Chunks.js";
import { UpdateAabb } from "../../builder/NewObject.js";
import { UpdateEntityModel, ClearPartGeometry } from "../../builder/NewEntity.js";
import { UnitVector3 } from "../../math/Utilities.js";
import simulatorTemplates from "../../builder/templates/levels.json" with { type: "json" };
import terrainTemplates from "../../builder/templates/terrain.json" with { type: "json" };
import obstacleTemplates from "../../builder/templates/obstacles.json" with { type: "json" };
import characterTemplates from "../../builder/templates/characters.json" with { type: "json" };
import enemyTemplates from "../../builder/templates/enemies.json" with { type: "json" };
import projectileTemplates from "../../builder/templates/projectiles.json" with { type: "json" };
import { 
	ArrayToVector3,
	CloneTransform,
	SubtractVector3,
	AddVector3, 
	ScaleVector3, 
	ResolveVector3Axis, 
	WORLD_NORMALS, 
	ToVector3, 
	DivideVector3, 
	MultiplyVector3, 
	Vector3Sq 
} from "../../math/Vector3.js";
import { CreateModelMatrix } from "../../math/Matrix.js";
import { PointsAabb, TriangleNormal } from "../../math/Geometry.js";

const templatePlatform = simulatorTemplates.simulatorLevel.terrain.objects[0];
const templateCamera   = simulatorTemplates.simulatorLevel.camera.orbitCam;

const simulatorRuntime = {
	...AssignFields(false, "active", "hadLevel", "isHolding", "uiCleared"),
	...AssignFields(null, "entity", "followTarget", "builtObject", "platformMesh", "objectType", "loadedId"),
	animSetKeys  : [],
	currentSetIdx: 0,
	holdTimer    : 0,
	hudRootId    : "engine-simulator-hud",
	lastAction   : undefined,
};

const simulatorCache = new Map();

// Engine templates any game can preview
const objectTemplates   = { terrain: terrainTemplates, obstacle: obstacleTemplates };
const entityTemplates   = { character: characterTemplates, enemy: enemyTemplates, projectile: projectileTemplates };
let engineEntriesCached = false;

function buildSimulatorHud() {
	const panelStyles = {
		position     : "absolute", top: "12px", left: "12px", background: "rgba(0,0,0,0.55)", color: "#e8eaf0",
		padding      : "10px 14px", borderRadius: "6px", fontSize: "13px", lineHeight: "1.7", fontFamily: "monospace",
		pointerEvents: "none",
	};
	const controlBarStyles = {
		position: "absolute", bottom: "12px", left: "50%", transform: "translateX(-50%)", background: "rgba(0,0,0,0.55)",
		color   : "#e8eaf0", padding: "8px 18px", borderRadius: "6px", fontSize: "12px", whiteSpace: "nowrap", pointerEvents: "none",
	};
	const row = (id, text) => ({ type: "div", id, text, attributes: {}, styles: {}, events: {}, on: {}, children: [] });

	CreateUI({
		screenId  : "SimulatorHUD",
		rootId    : simulatorRuntime.hudRootId,
		stylesheet: null,
		rootStyles: {
			position: "fixed", top: "0", left: "0",
			width   : "100%", height: "100%",
			zIndex  : "10", pointerEvents: "none", fontFamily: "monospace",
		},
		elements: [
			{
				type: "div", id: "sim-hud-panel",
				attributes: {}, styles: panelStyles, events: {}, on: {},
				children: [
					row("sim-hud-id",          "ID: —"),
					row("sim-hud-type",        "Type: —"),
					row("sim-hud-entity-type", "Entity Type: —"),
					row("sim-hud-parts",       "Parts: —"),
					row("sim-hud-anim-set",    "Anim Set: —"),
					row("sim-hud-anim-frame",  "Frame: —"),
					row("sim-hud-export",      "Export: —"),
				],
			},
			{
				type      : "div", id: "sim-hud-controls",
				attributes: {}, styles: controlBarStyles, events: {}, on: {},
				text      : "[W] Next Anim   [S] Prev Anim   [E] Export GLB   [Mouse/Arrows] Camera Orbit   [Esc x2] Exit",
				children  : [],
			},
		],
	});
}

function updateHudTarget(definition, objectType, entity) {
	const parts = entity !== null ? entity.model.parts.length > 10 ? entity.model.parts.length : entity.model.parts.map(p => p.id).join(", ") : "—";
	SetElementText("sim-hud-id",          `ID: ${definition.id}`);
	SetElementText("sim-hud-type",        `Type: ${objectType}`);
	SetElementText("sim-hud-entity-type", `Entity Type: ${entity !== null ? entity.type : "—"}`);
	SetElementText("sim-hud-parts",       `Parts: ${parts}`);
}

function clearHudTarget() {
	SetElementText("sim-hud-id",          "ID: —");
	SetElementText("sim-hud-type",        "Type: —");
	SetElementText("sim-hud-entity-type", "Entity Type: —");
	SetElementText("sim-hud-parts",       "Parts: —");
	SetElementText("sim-hud-anim-set",    "Anim Set: —");
	SetElementText("sim-hud-anim-frame",  "Frame: —");
	SetElementText("sim-hud-export",      "Export: —");
}

function updateSimulatorHud() {
	const animRuntime = simulatorRuntime.entity.display.animationRuntime;
	const setName     = simulatorRuntime.isHolding ? null : animRuntime.currentSetName;
	SetElementText("sim-hud-anim-set",   `Anim Set: ${setName ?? "none"}`);
	SetElementText("sim-hud-anim-frame", `Frame: ${setName !== null ? Math.floor(animRuntime.elapsed * 60) : "0"}`);
}

function initSimulatorTarget(entity, objectType, definition) {
	if (entity !== null) {
		simulatorRuntime.lastAction  = entity.action;
		simulatorRuntime.animSetKeys = Object.keys(entity.animations);
		entity.action                = simulatorRuntime.animSetKeys.length > 0 ? simulatorRuntime.animSetKeys[0] : "idle";
	}
	else simulatorRuntime.animSetKeys = [];

	simulatorRuntime.entity        = entity;
	simulatorRuntime.currentSetIdx = 0;
	simulatorRuntime.isHolding     = false;
	simulatorRuntime.holdTimer     = 0;
	updateHudTarget(definition, objectType, entity);
}

function clearTargetState() {
	if (simulatorRuntime.entity !== null) simulatorRuntime.entity.action = simulatorRuntime.lastAction;
	simulatorRuntime.entity        = null;
	simulatorRuntime.builtObject   = null;
	simulatorRuntime.objectType    = null;
	simulatorRuntime.loadedId      = null;
	simulatorRuntime.animSetKeys   = [];
	simulatorRuntime.currentSetIdx = 0;
	simulatorRuntime.holdTimer     = 0;
	simulatorRuntime.isHolding     = false;
	simulatorRuntime.lastAction    = undefined;
}

function clearEnvironmentState() {
	if (simulatorRuntime.active) RemoveRoot(simulatorRuntime.hudRootId);
	clearTargetState();
	simulatorRuntime.followTarget = null;
	simulatorRuntime.platformMesh = null;
	simulatorRuntime.active       = false;
	simulatorRuntime.hadLevel     = false;
	simulatorRuntime.uiCleared    = false;
}

async function Start() {
	if (!EngineInitialized)      return Log("ENGINE", "Simulator.Start: engine not yet initialized.", "error", "Simulator");
	if (simulatorRuntime.active) return Log("ENGINE", "Simulator.Start: already active.", "warn", "Simulator");

	simulatorRuntime.hadLevel = GetScene() !== null;
	simulatorRuntime.hadLevel ? ClearLevel(false) : StopLevelLoop();

	// Cache engine templates
	if (!engineEntriesCached) await cacheEngineEntries();

	if (!simulatorRuntime.uiCleared && Cache.UI.lastPayload && document.getElementById(Cache.UI.lastPayload.rootId)) {
		ClearUI(Cache.UI.lastPayload.rootId, false);
		simulatorRuntime.uiCleared = true;
	}

	const baseEnvPayload = {
		...simulatorTemplates.simulatorLevel,
		obstacles       : [],
		entities        : [],
		entityBlueprints: { enemies: [], npcs: [], collectibles: [], projectiles: [], entities: [] },
		animations      : {},
		meta            : { levelId: "simulator", stageId: "simulator-level" },
	};

	await Build(baseEnvPayload, { renderOptions: { rootId: "engine-level-root" } }, true);
	simulatorRuntime.platformMesh = [GetScene().terrain.entries[0]];
	simulatorRuntime.followTarget = GetScene().terrain.entries[0];
	buildSimulatorHud();
	simulatorRuntime.active = true;
	Log("ENGINE", "Simulator environment ready", "log", "Simulator");
}

// Build the platform at the given size
function spawnPlatform(sceneGraph, footprintXZ) {
	const { texture, detail, primitiveOptions, dimensions } = templatePlatform;
	const platform = {
		...templatePlatform, 
		...CloneTransform(templatePlatform),
		dimensions: dimensions.clone().set({ x: footprintXZ, y: dimensions.y, z: footprintXZ }),
		...structuredClone({ texture, detail, primitiveOptions }),
	};
	return SpawnIntoScene(platform, "terrain", sceneGraph);
}

// Merge the loaded object's mesh boxes into one.
function mergeAabb(boxes) {
	const { min, max } = PointsAabb(boxes.flatMap((box) => [box.min, box.max]));
	return { min: boxes[0].min.clone().set(min), max: boxes[0].max.clone().set(max) };
}

// Fit the camera to the loaded object's size
function frameLoadedObject(aabb) {
	const ext = SubtractVector3(aabb.max, aabb.min);
	FrameCamera({
		distance    : Math.max(templateCamera.distance.default, 1.8 * Math.max(ext.x, ext.z, ext.y)), 
		heightOffset: Math.max(templateCamera.heightOffset, ext.y * 0.5)
	});

	const position = aabb.max.clone().add(aabb.min).scale(0.5); 
	position.y = aabb.min.y + ext.y * templateCamera.aimHeight;
	simulatorRuntime.followTarget = { transform: { position } };
	return ext;
}

// Despawn every particle group
const clearParticles = (sceneGraph) => DespawnFromScene(sceneGraph.entities.filter((entity) => entity.particle !== null), "entity", sceneGraph);

async function Load(payload) {
	if (!simulatorRuntime.active) return Log("ENGINE", "Simulator.Load: simulator not active.", "error", "Simulator");

	const validated = await ValidateSimulatorPayload(payload);
	if (validated === null) return Log("ENGINE", "Simulator.Load: payload rejected by validation.", "error", "Simulator");

	let definition, objectType;
	if (validated.payloadType === "cached") {
		const cached = simulatorCache.get(validated.id);
		if (!cached) return Log("ENGINE", `Simulator.Load: no cached entry for id '${validated.id}'.`, "error", "Simulator");
		definition = cached.definition;
		objectType = cached.objectType;
	} 
	else {
		definition = validated.definition;
		objectType = validated.objectType;
	}

	const sceneGraph = GetScene();
	if (simulatorRuntime.builtObject !== null) {
		DespawnFromScene(simulatorRuntime.builtObject, simulatorRuntime.objectType, sceneGraph);
	}
	clearParticles(sceneGraph);
	clearTargetState();

	// Clear old geometry in case the model was edited.
	ClearPartGeometry();

	let built, aabb;
	if (objectType === "terrain") {
		// Let loaded terrain replace the platform.
		if (simulatorRuntime.platformMesh !== null) DespawnFromScene(simulatorRuntime.platformMesh, "terrain", sceneGraph);
		simulatorRuntime.platformMesh = null;
		built = SpawnIntoScene(definition, objectType, sceneGraph);
		aabb  = mergeAabb(built.map((mesh) => mesh.display.aabb));
	}
	else {
		// Spawn the platform if it hasn't been built yet
		if (simulatorRuntime.platformMesh === null) simulatorRuntime.platformMesh = spawnPlatform(sceneGraph, templatePlatform.dimensions.x);
		
		const platformMesh = simulatorRuntime.platformMesh[0];
		const platformTopY = platformMesh.transform.position.y + (platformMesh.dimensions.y * platformMesh.transform.scale.y * 0.5);

		if (objectType === "player") {
			const rootTransform = {
				position: new UnitVector3(0, platformTopY, 0, "cnu"),
				rotation: new UnitVector3(0, 0, 0, "radians"),
				scale   : ToVector3(1),
				pivot   : new UnitVector3(0, 0, 0, "cnu"),
			};
			const playerData = { rootTransform, spawnSurfaceId: null, animations: {}, customEvents: { Lifetime: [], Physics: [], State: [], Combat: [] } };
			built            = AddEntityToScene(BuildPlayerModel(definition, playerData, sceneGraph.surfaces.spawn), sceneGraph);
			objectType       = "entity";
		}
		else built = SpawnIntoScene(definition, objectType, sceneGraph);

		if (objectType === "obstacle") {
			const { min, max } = mergeAabb(built.parts.map((part) => part.display.aabb));
			const delta = platformMesh.transform.position.clone().subtract(ScaleVector3(AddVector3(min, max), 0.5));
			delta.y = platformTopY - min.y;

			// Move each part along with its bounds and chunk
			built.parts.forEach((part) => {
				part.transform.position.add(delta);
				UpdateAabb(part, false);
				RemoveChunkMember(sceneGraph, part);
				AddChunk(sceneGraph, part, "obstacle");
			});
			aabb = mergeAabb(built.parts.map((part) => part.display.aabb));
		}
		else {
			// Center the entity on the platform
			built.transform.position.x = platformMesh.transform.position.x;
			built.transform.position.z = platformMesh.transform.position.z;
			UpdateEntityModel(built);
			aabb = built.fullAabb;
		}
	}

	simulatorRuntime.builtObject = built;
	simulatorRuntime.objectType  = objectType;
	simulatorRuntime.loadedId    = definition.id;

	const ext = frameLoadedObject(aabb);

	// Resize the platform to fit the object.
	if (objectType !== "terrain") {
		DespawnFromScene(simulatorRuntime.platformMesh, "terrain", sceneGraph);
		const footprint = Math.max(templatePlatform.dimensions.x, Math.max(ext.x, ext.z) * 1.6);
		simulatorRuntime.platformMesh = spawnPlatform(sceneGraph, footprint);
	}

	initSimulatorTarget(ENTITY_TYPES.includes(objectType) ? built : null, objectType, definition);

	// Get the loaded object's particle generators
	const carriers = objectType === "terrain" ? built : objectType === "obstacle" ? built.parts : [built];
	const requests = carriers.flatMap(
		(carrier) => ParticleGeneratorRequests(carrier, ENTITY_TYPES.includes(objectType) ? "entity" : objectType)
	);

	// Disable particle physics
	requests.forEach((request) => {
		const overrides = {};
		PARTICLE_OVERRIDE_KEYS.forEach((key) => overrides[key] = request.overrides === null ? null : request.overrides[key]);
		request.overrides = { ...overrides, physics: "none" };
	});
	SpawnParticleRequests(requests, sceneGraph);

	Log("ENGINE", `Simulator loaded: id=${definition.id}, type=${objectType}`, "log", "Simulator");
}

async function CacheEntries(bulkPayload) {
	Log("ENGINE", "Simulator cache request received.", "log", "Simulator");
	const validated = await ValidateSimulatorBulkPayload(bulkPayload);
	for (const entry of validated) simulatorCache.set(
		entry.definition.id, 
		{ definition: entry.definition, objectType: entry.objectType }
	);
	Log("ENGINE", `Simulator caching complete: ${validated.length} entries.\n${validated.map(e => `- ${e.definition.id} (${e.objectType})`).join("\n")}`, "log", "Simulator");
}

async function cacheEngineEntries() {
	for (const id in CharacterData) {
		simulatorCache.set(`player.${id}`, { definition: { ...CharacterData[id], id: `player.${id}` }, objectType: "player" });
	}

	const refs = [];
	for (const objectType in objectTemplates) for (const template in objectTemplates[objectType]) {
		refs.push({ objectType, definition: { id: `template.${template}`, shape: "template", template, position: ToVector3(0) } });
	}
	for (const type in entityTemplates) for (const template in entityTemplates[type]) {
		refs.push({ objectType: entityTemplates[type][template].type, definition: { id: `template.${template}`, shape: "template", template, type } });
	}

	await CacheEntries(refs);
	engineEntriesCached = true;
}

function Clear() {
	if (!simulatorRuntime.active) return Log("ENGINE", "Simulator.Clear: simulator not active.", "error", "Simulator");
	if (simulatorRuntime.builtObject !== null) DespawnFromScene(simulatorRuntime.builtObject, simulatorRuntime.objectType, GetScene());
	clearParticles(GetScene());
	clearTargetState();
	clearHudTarget();
	Log("ENGINE", "simulator target cleared", "log", "Simulator");
}

async function Exit() {
	if (!simulatorRuntime.active) return Log("ENGINE", "Simulator.Exit: simulator not active.", "error", "Simulator");

	const hadLevel = simulatorRuntime.hadLevel;

	clearEnvironmentState();
	ClearLevel(false);

	if (hadLevel) await Build(Cache.Level.lastPayload, { renderOptions: { rootId: "engine-level-root" } }, true);
	if (Cache.UI.lastPayload) await ApplyScreen.Menu(Cache.UI.lastPayload);

	SendEvent("SIMULATOR_EXITED");
	Log("ENGINE", "simulator exited", "log", "Simulator");
}

/* === GLB EXPORT === */

const glbMagic        = 0x46546C67;
const glbJsonChunk    = 0x4E4F534A;
const glbBinChunk     = 0x004E4942;
const gltfFloat       = 5126;
const gltfArrayBuffer = 34962;
const gltfLinear      = 9729;
const gltfRepeat      = 10497;
const gltfClampToEdge = 33071;

const decalSurfaceOffset  = 0.001;
const decalLayerStep      = 0.0004;
const decalMaxSubdivision = 16;

// Largest UV error allowed (in decal widths)
const decalUvTolerance = 0.05;

const alignTo4 = (value) => (value + 3) & ~3;

// List the meshes to export. Invisibles and voids are skipped
function exportMeshList() {
	switch (simulatorRuntime.objectType) {
		case "terrain" : return simulatorRuntime.builtObject.filter((mesh) => mesh.meta.mode === "default");
		case "obstacle": return simulatorRuntime.builtObject.parts.filter((part) => part.meta.mode === "default");
		default        : return simulatorRuntime.builtObject.model.parts.map((part) => part.mesh);
	}
}

// Split a mesh by texture.
function meshPrimitiveSpans(mesh) {
	const { registryID, faceNoiseGroups } = mesh.detail.texture.base;
	if (faceNoiseGroups !== null) return faceNoiseGroups;
	return [{ indexStart: 0, indexCount: mesh.geometry.indices.length, textureID: registryID }];
}

function triangleNormal(pa, pb, pc) {
	const normal = TriangleNormal(pa, pb, pc);
	return normal.x === 0 && normal.y === 0 && normal.z === 0 ? WORLD_NORMALS.Up : normal;
}

// Project UVs along the triangle's main axis
// Note: Slanted triangles look different from the shader's blend
function triplanarTriangleUvs(pa, pb, pc, normal, textureScale) {
	const ax = Math.abs(normal.x), ay = Math.abs(normal.y), az = Math.abs(normal.z);
	if (ax >= ay && ax >= az) return [pa.z, pa.y, pb.z, pb.y, pc.z, pc.y].map((v) => v * textureScale);
	if (ay >= az)             return [pa.x, pa.z, pb.x, pb.z, pc.x, pc.z].map((v) => v * textureScale);
	return [pa.x, pa.y, pb.x, pb.y, pc.x, pc.y].map((v) => v * textureScale);
}

function createVertexData(triangleCount) {
	return {
		position: new Float32Array(triangleCount * 9),
		normal  : new Float32Array(triangleCount * 9),
		uv      : new Float32Array(triangleCount * 6),
		min     : [Infinity, Infinity, Infinity],
		max     : [-Infinity, -Infinity, -Infinity],
		count   : 0,
	};
}

function pushVertex(data, point, normal, u, v) {
	const at3 = data.count * 3, at2 = data.count * 2;
	data.position[at3] = point.x;  data.position[at3 + 1] = point.y;  data.position[at3 + 2] = point.z;
	data.normal[at3]   = normal.x; data.normal[at3 + 1]   = normal.y; data.normal[at3 + 2]   = normal.z;
	data.uv[at2]       = u;        data.uv[at2 + 1]       = v;
	data.min[0] = Math.min(data.min[0], point.x); data.max[0] = Math.max(data.max[0], point.x);
	data.min[1] = Math.min(data.min[1], point.y); data.max[1] = Math.max(data.max[1], point.y);
	data.min[2] = Math.min(data.min[2], point.z); data.max[2] = Math.max(data.max[2], point.z);
	data.count++;
}

// Build a mesh's vertices (flatly shaded).
function buildMeshVertices(mesh, span) {
	const { positions, indices, uvs } = mesh.geometry;
	const triplanar = mesh.geometry.triplanar === true;
	const data      = createVertexData(span.indexCount / 3);

	for (let offset = 0; offset < span.indexCount; offset += 3) {
		const { x: ia, y: ib, z: ic } = ArrayToVector3(indices, span.indexStart + offset);
		const pa = ArrayToVector3(positions, ia, true), pb = ArrayToVector3(positions, ib, true), pc = ArrayToVector3(positions, ic, true);
		const normal = triangleNormal(pa, pb, pc);
		const uv     = triplanar
			? triplanarTriangleUvs(pa, pb, pc, normal, mesh.display.textureScale)
			: [uvs[ia * 2], uvs[ia * 2 + 1], uvs[ib * 2], uvs[ib * 2 + 1], uvs[ic * 2], uvs[ic * 2 + 1]];
		pushVertex(data, pa, normal, uv[0], uv[1]);
		pushVertex(data, pb, normal, uv[2], uv[3]);
		pushVertex(data, pc, normal, uv[4], uv[5]);
	}
	return data;
}

// Get which way the surface under a decal faces
function decalSurfaceNormal(shapeCode, point, halfExtents, rounding, faceAxis) {
	switch (shapeCode) {
		case DECAL_SHAPE_CODES.Flat    : return faceAxis;
		case DECAL_SHAPE_CODES.Cylinder: 
			return ResolveVector3Axis({ x: point.x / (halfExtents.x ** 2), y: 0, z: point.z / (halfExtents.z ** 2) });
		case DECAL_SHAPE_CODES.Capsule :
			const band = CapsuleBand(halfExtents, rounding, point.y);
			return ResolveVector3Axis({ 
				x: point.x / (halfExtents.x ** 2), 
				y: (point.y - band.originY) / (band.capRadius ** 2), 
				z: point.z / (halfExtents.z ** 2) 
			});
		default: return ResolveVector3Axis(DivideVector3(point, MultiplyVector3(halfExtents, halfExtents)));
	}
}

// Cut a decal to its square
function clipToSquare(polygon) {
	for (const [axis, sign] of [["u", 1], ["u", -1], ["v", 1], ["v", -1]]) {
		const kept = [];
		polygon.forEach((a, index) => {
			const b  = polygon[(index + 1) % polygon.length];
			const da = 0.5 - sign * a[axis], db = 0.5 - sign * b[axis];
			if (da >= 0) kept.push(a);
			if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
				const t = da / (da - db);
				kept.push({ 
					point: AddVector3(a.point, ScaleVector3(SubtractVector3(b.point, a.point), t)), 
					u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t 
				});
			}
		});
		if (kept.length < 3) return [];
		polygon = kept;
	}
	return polygon;
}

// Build a decal's vertices along the mesh's surface.
function buildDecalVertices(mesh, decalEntry, lift) {
	const halfExtents = mesh.dimensions.clone().scale(0.5);
	const rounding    = DecalRounding(mesh.primitive, mesh.detail.primitiveOptions);
	const shapeCode   = ResolveDecalShapeCode(mesh.primitive, decalEntry.side);
	const placement   = BuildDecalPlacementMatrix(mesh.dimensions, decalEntry.localTransform, decalEntry.side);
	const { positions, uvs } = SelectDecalFacets(mesh.geometry, placement, shapeCode, halfExtents, rounding, 1);
	
	const corner    = (index) => ({ point: ArrayToVector3(positions, index, true), u: uvs[index * 2], v: uvs[index * 2 + 1] });
	const windingOf = (first) => Math.sign((uvs[first * 2 + 2] - uvs[first * 2]) * (uvs[first * 2 + 5] - uvs[first * 2 + 1]) - (uvs[first * 2 + 4] - uvs[first * 2]) * (uvs[first * 2 + 3] - uvs[first * 2 + 1]));

	// Check which way the decal faces at its center. 
	// Note: A sphere's far side is mirrored.
	let winding = 0, nearest = Infinity;
	const centerDistanceSq = (index) => Vector3Sq(SubtractVector3(
		ArrayToVector3(positions, index, true),
		ArrayToVector3(placement, 12)
	));
	for (let first = 0; first < positions.length / 3; first += 3) {
		const distance = centerDistanceSq(first) + centerDistanceSq(first + 1) + centerDistanceSq(first + 2);
		if (distance < nearest && windingOf(first) !== 0) {
			nearest = distance;
			winding = windingOf(first);
		}
	}

	const corners = [];
	const emit = (p, q, r) => {
		const polygon = clipToSquare([p, q, r]);
		for (let fan = 1; fan + 1 < polygon.length; fan++) corners.push(polygon[0], polygon[fan], polygon[fan + 1]);
	};
	for (let first = 0; first < positions.length / 3; first += 3) {
		if (windingOf(first) !== winding) continue;
		const a       = corner(first), b = corner(first + 1), c = corner(first + 2);
		const baseArc = DecalSurfaceUv(a.point, placement, shapeCode, halfExtents, rounding, 0).arc;
		const at = (i, j, n) => {
			const point = AddVector3(a.point, AddVector3(ScaleVector3(SubtractVector3(b.point, a.point), i / n), ScaleVector3(SubtractVector3(c.point, a.point), j / n)));
			const uv    = DecalSurfaceUv(point, placement, shapeCode, halfExtents, rounding, baseArc);
			return { point, u: uv.u, v: uv.v };
		};
		const deviation = (i, j, n) => {
			const exact = at(i, j, n);
			return Math.hypot(exact.u - (a.u + (b.u - a.u) * i / n + (c.u - a.u) * j / n), exact.v - (a.v + (b.v - a.v) * i / n + (c.v - a.v) * j / n));
		};

		// Split the triangle enough for the decal to follow curves.
		const error = Math.max(deviation(1, 0, 2), deviation(0, 1, 2), deviation(1, 1, 2), deviation(1, 1, 3));
		const n     = Math.min(decalMaxSubdivision, Math.max(1, Math.ceil(Math.sqrt(error / decalUvTolerance))));
		const grid  = [];
		for (let i = 0; i <= n; i++) {
			grid.push([]);
			for (let j = 0; i + j <= n; j++) grid[i].push(at(i, j, n));
		}
		for (let i = 0; i < n; i++) {
			for (let j = 0; i + j < n; j++) {
				emit(grid[i][j], grid[i + 1][j], grid[i][j + 1]);
				if (i + j < n - 1) emit(grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]);
			}
		}
	}

	const faceAxis = ArrayToVector3(DECAL_FACE_ROTATIONS[decalEntry.side], 8);
	const data     = createVertexData(corners.length / 3);
	corners.forEach(({ point, u, v }) => {
		const normal = decalSurfaceNormal(shapeCode, point, halfExtents, rounding, faceAxis);
		pushVertex(data, AddVector3(point, ScaleVector3(normal, lift)), normal, u + 0.5, 0.5 - v);
	});
	return data;
}

// Encode a texture as PNG and find its alpha mode.
// Note: Don't undo premultiplied alpha. toBlob already does.
async function encodeTextureImage(source) {
	const canvas  = document.createElement("canvas");
	canvas.width  = source.width;
	canvas.height = source.height;
	
	const context = canvas.getContext("2d");
	context.drawImage(source, 0, 0);

	const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
	let partial = false, zero = false;
	for (let i = 3; i < pixels.length; i += 4) {
		if (pixels[i] === 0) zero = true;
		else if (pixels[i] !== 255) { 
			partial = true; 
			break; 
		}
	}

	const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
	return { bytes: new Uint8Array(await blob.arrayBuffer()), alphaMode: partial ? "BLEND" : zero ? "MASK" : "OPAQUE" };
}

function collectTextureIds(meshes) {
	const ids  = [];
	const seen = new Set();
	const add = (id) => {
		if (seen.has(id)) return;
		seen.add(id);
		ids.push(id);
	};
	meshes.forEach((mesh) => {
		meshPrimitiveSpans(mesh).forEach((span) => add(span.textureID));
		mesh.detail.texture.custom.forEach((decalEntry) => add(decalEntry.textureKey));
	});
	return ids;
}

// Add data to the file's binary part, padded to 4 bytes.
function pushBinaryView(writer, bytes, target) {
	const byteOffset = writer.binaryLength;
	const view       = { buffer: 0, byteOffset, byteLength: bytes.byteLength };
	
	if (target !== null) view.target = target;
	writer.binaryParts.push({ bytes, byteOffset });
	writer.binaryLength = alignTo4(byteOffset + bytes.byteLength);
	writer.bufferViews.push(view);
	return writer.bufferViews.length - 1;
}

function pushFloatAccessor(writer, values, type, count, min, max) {
	const accessor = {
		bufferView   : pushBinaryView(writer, new Uint8Array(values.buffer, values.byteOffset, values.byteLength), gltfArrayBuffer),
		componentType: gltfFloat,
		count, type,
	};
	if (min !== null) {
		accessor.min = min;
		accessor.max = max;
	}
	writer.accessors.push(accessor);
	return writer.accessors.length - 1;
}

// Add a texture. Faces, decals and sprites don't repeat.
function pushTexture(writer, textureID, image) {
	writer.images.push({ bufferView: pushBinaryView(writer, image.bytes, null), mimeType: "image/png" });
	writer.textures.push({
		sampler: textureID.includes("::face=") || textureID.includes("::customTexture::") || textureID.startsWith("sprite::") ? 1 : 0,
		source : writer.images.length - 1,
	});
	return writer.textures.length - 1;
}

function pushMaterial(writer, textureIndex, alphaMode, baseColorFactor) {
	const pbr = { baseColorTexture: { index: textureIndex }, metallicFactor: 0, roughnessFactor: 1 };
	if (baseColorFactor !== null) pbr.baseColorFactor = baseColorFactor;

	const material = { pbrMetallicRoughness: pbr, doubleSided: true };
	if (alphaMode === "MASK") {
		material.alphaMode = "MASK";
		material.alphaCutoff = 0.5;
	}
	if (alphaMode === "BLEND") material.alphaMode = "BLEND";
	writer.materials.push(material);
	return writer.materials.length - 1;
}

function pushVertexPrimitive(writer, data, materialIndex) {
	return {
		attributes: {
			POSITION  : pushFloatAccessor(writer, data.position, "VEC3", data.count, data.min, data.max),
			NORMAL    : pushFloatAccessor(writer, data.normal,   "VEC3", data.count, null, null),
			TEXCOORD_0: pushFloatAccessor(writer, data.uv,       "VEC2", data.count, null, null),
		},
		material: materialIndex,
	};
}

// Put the export together as a GLB file.
function writeGlbBinary(writer) {
	const { nodes, meshes, materials, textures, samplers, images, accessors, bufferViews, binaryLength } = writer;
	const json = JSON.stringify({
		asset   : { version: "2.0", generator: "CarlNet Engine v1 - Sloppy Carl Games" },
		scene   : 0,
		scenes  : [{ nodes: nodes.map((_, index) => index) }],
		nodes, meshes, materials, textures, samplers, images, accessors, bufferViews,
		buffers : [{ byteLength: binaryLength }],
	});

	const jsonBytes  = new TextEncoder().encode(json);
	const jsonPadded = alignTo4(jsonBytes.length);
	const binHeader  = 20 + jsonPadded;
	const total      = binHeader + 8 + binaryLength;

	const buffer = new ArrayBuffer(total);
	const view   = new DataView(buffer);
	const bytes  = new Uint8Array(buffer);

	view.setUint32(0, glbMagic, true);
	view.setUint32(4, 2, true);
	view.setUint32(8, total, true);
	view.setUint32(12, jsonPadded, true);
	view.setUint32(16, glbJsonChunk, true);

	// Pad the JSON with spaces (glTF requires it)
	bytes.fill(0x20, 20, binHeader);

	bytes.set(jsonBytes, 20);
	view.setUint32(binHeader, binaryLength, true);
	view.setUint32(binHeader + 4, glbBinChunk, true);
	writer.binaryParts.forEach((part) => bytes.set(part.bytes, binHeader + 8 + part.byteOffset));

	return buffer;
}

function triggerFileDownload(buffer, fileName) {
	const url  = URL.createObjectURL(new Blob([buffer], { type: "model/gltf-binary" }));
	const link = document.createElement("a");
	link.href     = url;
	link.download = fileName;
	link.click();

	// Free the URL once the download has started.
	setTimeout(() => URL.revokeObjectURL(url), 0);
}

async function Download() {
	if (!simulatorRuntime.active)              return Log("ENGINE", "Simulator.Download: simulator not active.", "error", "Simulator");
	if (simulatorRuntime.builtObject === null) return Log("ENGINE", "Simulator.Download: no object loaded.", "error", "Simulator");

	SetElementText("sim-hud-export", "Export: baking…");

	const meshes   = exportMeshList();
	const registry = GetScene().visualResources.textureRegistry;
	const ids      = collectTextureIds(meshes);
	const encoded  = await Promise.all(ids.map((id) => encodeTextureImage(registry[id].source)));

	const writer = {
		bufferViews : [],
		accessors   : [],
		images      : [],
		samplers    : [
			{ magFilter: gltfLinear, minFilter: gltfLinear, wrapS: gltfRepeat,      wrapT: gltfRepeat      },
			{ magFilter: gltfLinear, minFilter: gltfLinear, wrapS: gltfClampToEdge, wrapT: gltfClampToEdge },
		],
		textures    : [],
		materials   : [],
		meshes      : [],
		nodes       : [],
		binaryParts : [],
		binaryLength: 0,
	};

	const textures      = new Map();
	const baseMaterials = new Map();
	ids.forEach((id, index) => textures.set(id, { index: pushTexture(writer, id, encoded[index]), alphaMode: encoded[index].alphaMode }));

	const baseMaterialFor = (id) => {
		if (!baseMaterials.has(id)) baseMaterials.set(id, pushMaterial(writer, textures.get(id).index, textures.get(id).alphaMode, null));
		return baseMaterials.get(id);
	};

	// Blend decals for soft edges. Mutable ones need their color added.
	const decalMaterialFor = (id, decalEntry) => {
		const tint = decalEntry.mutable === true ? decalEntry.texture.primary : null;
		return pushMaterial(writer, textures.get(id).index, "BLEND", tint === null ? null : [tint.r, tint.g, tint.b, tint.a]);
	};

	meshes.forEach((mesh) => {
		const primitives = meshPrimitiveSpans(mesh).map((span) => pushVertexPrimitive(writer, buildMeshVertices(mesh, span), baseMaterialFor(span.textureID)));
		mesh.detail.texture.custom.forEach((decalEntry, index) => primitives.push(pushVertexPrimitive(
			writer,
			buildDecalVertices(mesh, decalEntry, decalSurfaceOffset + index * decalLayerStep),
			decalMaterialFor(decalEntry.textureKey, decalEntry)
		)));
		writer.meshes.push({ name: mesh.id, primitives });
		writer.nodes.push({ name: mesh.id, mesh: writer.meshes.length - 1, matrix: CreateModelMatrix(mesh.transform) });
	});

	const fileName = `${simulatorRuntime.loadedId}.glb`;
	triggerFileDownload(writeGlbBinary(writer), fileName);
	SetElementText("sim-hud-export", `Export: ${fileName}`);
	Log("ENGINE", `simulator exported ${fileName}: ${writer.nodes.length} nodes, ${writer.materials.length} materials`, "log", "Simulator");
}

const IsSimulatorActive  = () => simulatorRuntime.active;
const GetModelState      = () => simulatorRuntime.builtObject;
const GetFullState       = () => simulatorRuntime;

function HandleSimulatorInput(event) {
	if (event.type !== "keydown") return false;
	switch (event.code) {
		case "Escape": Exit()    ; return true;
		case "KeyE"  : Download(); return true;
	}

	if (simulatorRuntime.entity === null || simulatorRuntime.animSetKeys.length === 0) return false;

	if ((event.code === "KeyW" || event.code === "KeyS") && !simulatorRuntime.isHolding) {
		const len = simulatorRuntime.animSetKeys.length;
		simulatorRuntime.currentSetIdx = event.code === "KeyW"
			? (simulatorRuntime.currentSetIdx + 1) % len
			: (simulatorRuntime.currentSetIdx - 1 + len) % len;
		simulatorRuntime.entity.action = "__sim-hold__";
		simulatorRuntime.isHolding     = true;
		simulatorRuntime.holdTimer     = 0.2;
		return true;
	}

	return false;
}

function UpdateSimulator(deltaSeconds, sceneGraph) {
	if (simulatorRuntime.isHolding) {
		simulatorRuntime.holdTimer -= deltaSeconds;
		if (simulatorRuntime.holdTimer <= 0) {
			simulatorRuntime.isHolding     = false;
			simulatorRuntime.holdTimer     = 0;
			simulatorRuntime.entity.action = simulatorRuntime.animSetKeys[simulatorRuntime.currentSetIdx];
		}
	}

	PrepareCamera(sceneGraph, deltaSeconds, simulatorRuntime.followTarget, true);
	UpdateCamera(sceneGraph, deltaSeconds, simulatorRuntime.followTarget, true);

	if (simulatorRuntime.entity !== null) {
		if (!simulatorRuntime.isHolding) ResolveEntityAnimation(simulatorRuntime.entity, deltaSeconds);
		updateSimulatorHud();
	}
}

export { 
	Start, 
	Load, 
	CacheEntries as Cache, 
	Clear, 
	Exit, 
	Download, 
	IsSimulatorActive, 
	HandleSimulatorInput, 
	UpdateSimulator, 
	GetModelState, 
	GetFullState 
};
