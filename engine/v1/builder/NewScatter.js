// Generates scatter instances on objects and batches them for instanced drawing.

// Used by NewLevel.js to build scatter batches and their visual resources.
// Uses NewObject.js and NewPrimitive.js to build scatter geometry
// Uses NewTexture.js to key scatter's textures.

import { CONFIG } from "../core/config.js";
import { Log } from "../core/meta.js";
import { CreateRenderMatrix } from "../math/Matrix.js";
import { PointsAabb, TriangleAabb } from "../math/Geometry.js";
import { GenerateUVs } from "./NewObject.js";
import { BuildGeometry } from "./NewPrimitive.js";
import { ComputeGeneratedTextureID, ComputeCustomTextureSignature, InitializeDecalDisplay } from "./NewTexture.js";
import { RotateByEuler, MultiplyVector3, ScaleVector3, CloneVector3, WORLD_NORMALS, DotVector3, AbsoluteVector3, AddVector3 } from "../math/Vector3.js";
import scatterTemplates from "./templates/scatter.json" with { type: "json" };

function isPointInDetailedBoundsXZ(worldX, worldZ, detailedBounds) {
	const { type, min, max, axes, halfExtents, center } = detailedBounds;
	switch (type) {
		case "aabb": return (worldX >= min.x && worldX <= max.x && worldZ >= min.z && worldZ <= max.z);
		case "obb" : 
			const dx = worldX - center.x, dz = worldZ - center.z;
			return (
				Math.abs(dx * axes[0].x + dz * axes[0].z) <= halfExtents.x &&
			    Math.abs(dx * axes[1].x + dz * axes[1].z) <= halfExtents.y &&
			    Math.abs(dx * axes[2].x + dz * axes[2].z) <= halfExtents.z
			);
		default: return true;
	}
}

function hashNoise(x, z, seed) {
	const value = Math.sin(x * 12.9898 + z * 78.233 + seed * 37.719) * 43758.5453;
	return value - Math.floor(value);
}

function logScatterBounds(objectMesh) {
	Log(
		"ENGINE",
		`
			Scatter batch bounds:
			- Source: ${objectMesh.id}
			- MinX: ${objectMesh.display.aabb.min.x.toFixed(2)}
			- MaxX: ${objectMesh.display.aabb.max.x.toFixed(2)}
			- MinZ: ${objectMesh.display.aabb.min.z.toFixed(2)}
			- MaxZ: ${objectMesh.display.aabb.max.z.toFixed(2)}
		`,
		"log",
		"Level"
	);
}

// Measure half a rotated part's height.
function getPartHalfHeight(part, uniformScale) {
	// How much each rotated axis points up.
	const col = {
		x: RotateByEuler(WORLD_NORMALS.Right, part.localRotation).y,
		y: RotateByEuler(WORLD_NORMALS.Up, part.localRotation).y,
		z: RotateByEuler(WORLD_NORMALS.Forward, part.localRotation).y
	}
	return Math.max(0, DotVector3(AbsoluteVector3(col), ScaleVector3(MultiplyVector3(part.dimensions, part.localScale), uniformScale * 0.5)));
}

function resolveRootPart(parts, uniformScale) {
	const roots = parts.filter((part) => part.level === 0);
	if (roots.length === 0) return null;

	let selected = roots[0];
	roots.forEach(candidate => {
		if (candidate.stackY < selected.stackY) selected = candidate;
		else if (candidate.stackY === selected.stackY) {
			if (getPartHalfHeight(candidate, uniformScale) > getPartHalfHeight(selected, uniformScale)) selected = candidate;
		}
	});

	return selected;
}

// Compute stack positions from part levels. localPosition is added afterwards as a per-part offset.
function applyHierarchicalOffsets(parts, uniformScale) {
	if (parts.length === 0) return parts;

	// Build level-wise stacks so higher levels sit on lower levels deterministically.
	const partsByLevel = new Map();
	parts.forEach((part) => {
		if (!partsByLevel.has(part.level)) partsByLevel.set(part.level, []);
		partsByLevel.get(part.level).push(part);
	});

	const levels = [...partsByLevel.keys()].sort((a, b) => a - b);
	const adjustedByLevel = new Map();
	let cumulativeTop     = null;

	levels.forEach((level) => {
		const adjustedParts = partsByLevel.get(level).map((part) => {
			let stackY = getPartHalfHeight(part, uniformScale);
			if (level > 0 && cumulativeTop !== null) stackY += cumulativeTop;
			return { ...part, stackY };
		});

		adjustedByLevel.set(level, adjustedParts);

		let levelTop = null;
		adjustedParts.forEach((part) => {
			const partTop = part.stackY + getPartHalfHeight(part, uniformScale);
			levelTop = levelTop === null ? partTop : Math.max(levelTop, partTop);
		});

		if (levelTop !== null) cumulativeTop = cumulativeTop === null ? levelTop : Math.max(cumulativeTop, levelTop);
	});

	return levels.flatMap((level) => adjustedByLevel.get(level));
}

// Fit a flat box around a root part's footprint, turned with the model.
function rootPartFootprintAabbXZ(part, worldX, worldZ, uniformScale, modelYaw) {
	const yaw    = part.localRotation.y + modelYaw;
	const offset = RotateByEuler(part.localPosition, { x: 0, y: modelYaw, z: 0 });
	const cosYaw = Math.abs(Math.cos(yaw));
	const sinYaw = Math.abs(Math.sin(yaw));
	
	const scaled = part.dimensions.clone().multiply(part.localScale).scale(uniformScale);
	const halfWidth   = (scaled.x * cosYaw + scaled.z * sinYaw) * 0.5;
	const halfDepth   = (scaled.x * sinYaw + scaled.z * cosYaw) * 0.5;

	const centerX = worldX + offset.x, centerZ = worldZ + offset.z;
	return {
		minX: centerX - halfWidth, maxX: centerX + halfWidth,
		minZ: centerZ - halfDepth, maxZ: centerZ + halfDepth,
	};
}

// Reject a model unless every root part stands on the parent.
function fitsParent(parts, worldX, worldZ, uniformScale, seed, minX, maxX, minZ, maxZ, detailedBounds) {
	if (parts.length === 0) return true;

	const modelYaw = hashNoise(worldX, worldZ, seed) * Math.PI * 2;
	for (let partIndex = 0; partIndex < parts.length; partIndex++) {
		const part = parts[partIndex];
		if (part.level !== 0) continue;

		const fp = rootPartFootprintAabbXZ(part, worldX, worldZ, uniformScale, modelYaw);

		if (fp.minX < minX || fp.maxX > maxX || fp.minZ < minZ || fp.maxZ > maxZ) return false;
		if (!detailedBounds) continue;

		// Check whether each footprint corner falls within the parent's detailedBounds.
		const partYaw   = { x: 0, y: part.localRotation.y + modelYaw, z: 0 };
		const offset    = RotateByEuler(part.localPosition, { x: 0, y: modelYaw, z: 0 });
		const half      = part.dimensions.clone().multiply(part.localScale).scale(uniformScale * 0.5);
		for (const [signX, signZ] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
			const corner = RotateByEuler({ x: signX * half.x, y: 0, z: signZ * half.z }, partYaw);
			if (!isPointInDetailedBoundsXZ(worldX + offset.x + corner.x, worldZ + offset.z + corner.z, detailedBounds)) return false;
		}
	}

	return true;
}

// Reject scatter samples that intersect an opening.
function isFootprintOverOpening(parts, worldX, worldZ, uniformScale, seed, openingAabbsXZ) {
	if (openingAabbsXZ.length === 0) return false;

	const modelYaw = hashNoise(worldX, worldZ, seed) * Math.PI * 2;
	for (let partIndex = 0; partIndex < parts.length; partIndex++) {
		const part = parts[partIndex];
		if (part.level !== 0) continue;

		const fp = rootPartFootprintAabbXZ(part, worldX, worldZ, uniformScale, modelYaw);

		for (const o of openingAabbsXZ) {
			if (fp.minX <= o.maxX && fp.maxX >= o.minX && fp.minZ <= o.maxZ && fp.maxZ >= o.minZ) return true;
		}
	}

	return false;
}

// Place each scatter instance and hand its per-part placements to handler, one call per instance.
function iterateScatterInstances(params, handler) {
	const { objectMesh, scatterMultiplier, world, indexSeed, explicitRequests, openFaces } = params;
	if (scatterMultiplier <= 0) return { totalParts: 0, typeCounts: 0, modelCounts: 0 };

	// Choose explicit requests if provided, otherwise use the canonicalized scatter list
	const scatterRequests = explicitRequests.length > 0 ? explicitRequests : objectMesh.detail.scatter;
	if (scatterRequests.length === 0) return { totalParts: 0, typeCounts: 0, modelCounts: 0 };

	const { min, max } = objectMesh.display.aabb;
	const width        = Math.max(1, max.x - min.x);
	const depth        = Math.max(1, max.z - min.z);

	// Fit a flat box around each open face that reaches the parent's top, to keep scatter off openings.
	const openingEpsilon = 0.5, openingAabbsXZ = [];
	for (const face of openFaces) {
		if (Math.max(face.a.y, face.b.y, face.c.y) < max.y - openingEpsilon || Math.min(face.a.y, face.b.y, face.c.y) > max.y + openingEpsilon) {
			continue;
		}

		const { min: faceMin, max: faceMax } = TriangleAabb(face);
		openingAabbsXZ.push({ minX: faceMin.x, minZ: faceMin.z, maxX: faceMax.x, maxZ: faceMax.z });
	}

	let totalParts = 0, globalTypeCount = 0, globalModelCount = 0;
	scatterRequests.forEach((request, scatterTypeIndex) => {
		const scatterType = scatterTemplates[request.typeID];
		if (CONFIG.Performance.Scatter.Quality === "Low" && scatterType.skipLow) return;

		const canonicalParts = scatterType.parts.map((part) => {
			const canonical = {
				...part,
				dimensions   : part.dimensions.clone(),
				localPosition: part.localPosition.clone(),
				localRotation: part.localRotation.clone(),
			};

			// Low quality draws crossed-planes, which only display front and back decals.
			if (CONFIG.Performance.Scatter.Quality !== "Low" || part.shape === "plane" && part.primitiveOptions.crossed) return canonical;

			const { x, y, z } = part.dimensions;
			canonical.shape = "plane";

			// Lay a flat part down as one sheet at its top face. Its top decals go on the front.
			if (y <= Math.min(x, z) * 0.1) {
				canonical.primitiveOptions = { crossed: false, sprite: null };
				canonical.dimensions.set({ x, y: z, z: 0 });
				canonical.localRotation.x -= Math.PI / 2;
				canonical.localPosition.y += y;

				canonical.texture = { 
					...part.texture, 
					custom: part.texture.custom.filter((decal) => decal.side === "top").map((decal) => {
						const sheetPosition = decal.localTransform.clone(); sheetPosition.y *= -1;
						return { ...decal, side: "front", localTransform: { ...decal.localTransform, position: sheetPosition } };
					}) 
				};
				return canonical;
			}

			// Stand any other part as a crossed pair. Front and back decals sit on both sheets.
			canonical.primitiveOptions = { crossed: true, sprite: null };
			canonical.dimensions.z     = 0;
			canonical.texture = { ...part.texture, custom: part.texture.custom.filter((decal) => decal.side === "front" || decal.side === "back") };
			return canonical;
		});

		const maxCount = Math.max(0, Math.floor(((width * depth) / 18) * request.density * scatterMultiplier));
		let typeCount = 0, modelCount = 0;

		for (let instanceIndex = 0; instanceIndex < maxCount; instanceIndex++) {
			const seed = indexSeed * 97 + scatterTypeIndex * 59 + instanceIndex * 17;
			const nx = hashNoise(instanceIndex + 1, seed + 2, seed + 11);
			const nz = hashNoise(seed + 3, instanceIndex + 5, seed + 13);

			// Cluster sampling to create natural clumping
			if (hashNoise(nx * 64, nz * 64, seed + 7) < scatterType.clusterThreshold) continue;

			const worldX = min.x + nx * width;
			const worldZ = min.z + nz * depth;
			const worldY = max.y;

			// Bounds and height checks keep instances inside the parent and within allowed heights
			if (worldX < min.x || worldX > max.x || worldZ < min.z || worldZ > max.z) continue;
			if (worldY < scatterType.heightMin || worldY > scatterType.heightMax) continue;
			if (objectMesh.physics.collision.detailedBounds && !isPointInDetailedBoundsXZ(worldX, worldZ, objectMesh.physics.collision.detailedBounds)) continue;

			// Simple slope estimate filter based on noise to avoid steep placements
			if (Math.abs(Math.sin((worldX + worldZ) * scatterType.noiseScale)) * 0.25 > scatterType.slopeMax) continue;

			const scaleNoise = hashNoise(worldX * 0.5, worldZ * 0.5, seed + 19);
			const scaleRangeDiff = scatterType.scaleRange.max - scatterType.scaleRange.min;
			const uniformScale   = (scatterType.scaleRange.min + scaleRangeDiff * scaleNoise) * Math.max(0.05, world.scatterScale);

			// Compute per-part offsets for stacking / levels and validate spatial fit
			const offsetParts = applyHierarchicalOffsets(canonicalParts, uniformScale);
			if (!fitsParent(offsetParts, worldX, worldZ, uniformScale, seed, min.x, max.x, min.z, max.z, objectMesh.physics.collision.detailedBounds)) {
				continue;
			}
			if (isFootprintOverOpening(offsetParts, worldX, worldZ, uniformScale, seed, openingAabbsXZ)) continue;

			const rootPart = resolveRootPart(offsetParts, uniformScale);
			const modelRootY = rootPart ? worldY + getPartHalfHeight(rootPart, uniformScale) - rootPart.stackY : worldY;

			const partContexts = [];

			// Spin the whole model to keep its parts at their authored angles to each other.
			const modelYaw = hashNoise(worldX, worldZ, seed) * Math.PI * 2;

			offsetParts.forEach((part) => {
				typeCount++;

				// Calculate world position and rotation.
				const position = part.localPosition.clone().set(AddVector3(
					RotateByEuler(part.localPosition, { x: 0, y: modelYaw, z: 0 }),
					{ x: worldX, y: modelRootY + part.stackY, z: worldZ }
				));
				const rotation = part.localRotation.clone(); 
				rotation.y += modelYaw;

				partContexts.push({ part, position, rotation, scale: ScaleVector3(part.localScale, uniformScale) });
			});

			if (partContexts.length === 0) continue;

			handler({ scatterType, instanceIndex, partContexts });

			modelCount++;
			totalParts += partContexts.length;
		}

		globalTypeCount  += typeCount;
		globalModelCount += modelCount;
	});

	return { totalParts, typeCounts: globalTypeCount, modelCounts: globalModelCount };
}

const shapeGeometryKey = (prim, dim, primOptions) => `${prim}_${dim.x}_${dim.y}_${dim.z}_${JSON.stringify(primOptions)}`;

// Copy a decal's transform field by field. 
// Note: Its rotation is a single angle, not a vector.
function cloneScatterDecal(decal) {
	const { position, rotation, scale } = decal.localTransform;
	return { ...decal, localTransform: { position: position.clone(), rotation: rotation.clone(), scale: CloneVector3(scale) } };
}

function generateObjectScatterBatches(objectMesh, scatterMultiplier, world, indexSeed, explicitRequests, batchMap, debugBboxAccumulator, openFaces) {
	logScatterBounds(objectMesh);

	let totalParts = 0;

	const stats = iterateScatterInstances(
		{ objectMesh, scatterMultiplier, world, indexSeed, explicitRequests, openFaces },
		(ctx) => {
			// Add each part to its batch and box it.
			const boxes = ctx.partContexts.map(({ part, position, rotation, scale }) => {
				const { shape, dimensions, primitiveOptions, texture } = part;
				const textureID = ComputeGeneratedTextureID(part.texture.base);
				const primitiveKey = shapeGeometryKey(shape, dimensions, primitiveOptions);
				const batchKey = `${primitiveKey}_${textureID}_${ComputeCustomTextureSignature(texture.custom)}`;

				if (!batchMap.has(batchKey)) {
					const custom = texture.custom.map(cloneScatterDecal);
					InitializeDecalDisplay(custom, dimensions);

					batchMap.set(batchKey, {
						primitive: shape,
						dimensions: dimensions.clone(),
						primitiveOptions, primitiveKey, textureID,
						texture: { base: texture.base, custom },
						instances: [],
						hosts: [],
						instanceCount: 0,
					});
				}

				// Store each instance's model matrix
				const batch = batchMap.get(batchKey);
				batch.instances.push(CreateRenderMatrix({ position, rotation, scale, pivot: objectMesh.transform.pivot }));
				batch.hosts.push(objectMesh);
				batch.instanceCount += 1;
				totalParts++;

				const half = part.dimensions.clone().multiply(scale).scale(0.5);
				return {
					min: position.clone().subtract(half),
					max: position.clone().add(half),
				};
			});

			// Merge all parts' boxes into the model's debug box.
			const { min, max } = PointsAabb(boxes.flatMap((box) => [box.min, box.max]));
			debugBboxAccumulator.push({
				type: "Scatter",
				id  : `${objectMesh.id}-scatter-${ctx.scatterType.id}-${ctx.instanceIndex}`,
				min : boxes[0].min.clone().set(min),
				max : boxes[0].max.clone().set(max),
			});
		}
	);

	Log(
		"ENGINE",
		`
			Scatter batch diagnostics: 
			- Source        : ${objectMesh.id}
			- RequestedParts: ${stats.typeCounts}
			- CreatedParts  : ${totalParts}`,
		"log",
		"Level"
	);

	return totalParts;
}

function BuildScatterVisualResources(scatterBatches) {
	const primitiveGeometry = {};

	scatterBatches.forEach((batch) => {
		if (!primitiveGeometry[batch.primitiveKey]) {
			const geometry = BuildGeometry(batch.primitive, batch.dimensions, batch.primitiveOptions);
			primitiveGeometry[batch.primitiveKey] = {
				positions: geometry.positions,
				indices: geometry.indices,
				uvs: GenerateUVs(geometry.positions, geometry),
			};
		}
	});

	return primitiveGeometry;
}

const BuildScatterBatches = (p) => generateObjectScatterBatches(p.objectMesh, p.scatterMultiplier, p.world, p.indexSeed, p.explicitScatter, p.batchMap, p.debugBboxAccumulator, p.openFaces);

export { BuildScatterBatches, BuildScatterVisualResources };
