// Renderer and displayer of all visual elements.

// End of any visual pipeline to display contents to Game (document.body)
// Used by handlers/game/Level.js to draw the level each frame.
// Used by handlers/UI.js, handlers/Cutscene.js, handlers/menu/Splash.js and Bootup.js to show and style elements.
// Used by handlers/game/Simulator.js for decal math when exporting models.
// Uses builder/NewUI.js to build elements.
// Uses handlers/utilities/Shaders.js for the shaders.
// Uses builder/NewTexture.js to tell see-through textures apart.

/* === IMPORTS === */
// UI element builder.

import { UIElement } from "../builder/NewUI.js";
import { IsTextureTransparent } from "../builder/NewTexture.js";
import { CONFIG, CAMERA_TUNING, DEBUG_COLORS, FILTER_TUNING, PERFORMANCE_SCALING, SKY_STOP_LIMIT } from "../core/config.js";
import { AssignFields, Capitalize, Log } from "../core/meta.js";
import { CreateIdentityMatrix, CreateRenderMatrix, FrustumPlanes, MultiplyMatrix4, TransformPointByMatrix } from "../math/Matrix.js";
import { AabbOutsideFrustum } from "../math/Collision.js";
import { TriangleArea } from "../math/Geometry.js";
import { 
	AddVector3, 
	AngleBetweenVector3, 
	ArrayToVector3, 
	CloneVector3, 
	CompareVector3, 
	CrossVector3, 
	DivideVector3, 
	DotVector3, 
	MaxVector3, 
	MinVector3, 
	ResolveVector3Axis, 
	ScaleVector3, 
	SubtractVector3, 
	ToVector3, 
	Vector3Length, 
	Vector3Sq, 
	Vector3SqDistanceToAabb, 
	Vector3ToArray 
} from "../math/Vector3.js";
import { Clamp, Clamp01, CNUtoWorldUnit, Lerp, SmoothStep } from "../math/Utilities.js";
import CreateShader from "./utilities/Shaders.js";

/* === INTERNALS === */
// DOM helpers for rendering payloads.

function ensureRoot(rootId, rootStyles) {
	let root = document.getElementById(rootId);
	if (!root) {
		root = document.createElement("div");
		root.id = rootId;
		root.style.userSelect = "none";
		root.style.webkitUserSelect = "none";
		root.style.msUserSelect = "none";
		document.body.appendChild(root);
	}

	// Apply the root's styles
	Object.assign(root.style, rootStyles);

	return root;
}

// Set or clear a root's stylesheet
function ApplyRootStylesheet(rootId, stylesheet) {
	const tagId = `engine-ui-style-${rootId}`;
	let tag = document.getElementById(tagId);

	if (stylesheet === null) {
		if (tag) tag.parentNode.removeChild(tag);
		return;
	}

	if (!tag) {
		tag = document.createElement("style");
		tag.id = tagId;
		document.head.appendChild(tag);
	}

	tag.textContent = stylesheet;
}


/* === PAYLOADS === */
// Renders payloads built by the UI builder.

// Add the built elements
function RenderPayload(payload) {
	const root = ensureRoot(payload.rootId, payload.rootStyles);
	if (payload.replace !== false) root.innerHTML = "";
	root.appendChild(payload.elements);
}

/* === LEVEL === */
// WebGL level renderer for fully constructed 3D scene graphs.

const levelRendererCache = new Map();
const identityRenderMatrix = new Float32Array(CreateIdentityMatrix());

function createPerspectiveMatrix(fovDegrees, aspect, near, far) {
	const f = 1 / Math.tan(((fovDegrees * Math.PI) / 180) * 0.5), nf = 1 / (near - far);
	return [
		f / aspect, 0, 0, 0,
		0, f, 0, 0,
		0, 0, (far + near) * nf, -1,
		0, 0, (2 * far * near) * nf, 0,
	];
}

function createLookAtMatrix(eye, target, up) {
	const zAxis = ResolveVector3Axis(SubtractVector3(eye, target));
	const xAxis = ResolveVector3Axis(CrossVector3(up, zAxis));
	const yAxis = CrossVector3(zAxis, xAxis);
	return [
		xAxis.x, yAxis.x, zAxis.x, 0,
		xAxis.y, yAxis.y, zAxis.y, 0,
		xAxis.z, yAxis.z, zAxis.z, 0,
		-DotVector3(xAxis, eye), -DotVector3(yAxis, eye), -DotVector3(zAxis, eye), 1,
	];
}

// Note: Keep in sync with decalSurfaceUvGLSL in Shaders.js and builder/NewPrimitive.js.
const DECAL_SHAPE_CODES = {
	Flat    : 0,                                      // Any shape without curves
	Sphere  : 1,                                      // buildSphere
	Cylinder: 2,                                      // buildCylinder
	Capsule : 3,                                      // buildCapsule
};

// Pick a decal's shape code. A cylinder's caps count as flat.
function ResolveDecalShapeCode(shape, side) {
	const key = Capitalize(shape), codes = DECAL_SHAPE_CODES;
	return key === "Cylinder"
		? side === "top" || side === "bottom" ? codes.Flat : codes.Cylinder
		: typeof codes[key] === "number" ? codes[key] : codes.Flat
}

/* === DECAL GEOMETRY === */

// The rounded share of a capsule. Other shapes use 0.
const DecalRounding = (shape, primitiveOptions) => shape === "capsule" ? primitiveOptions.rounding : 0;

// Split a capsule into its straight middle and round caps.
function CapsuleBand(halfExtents, rounding, pointY) {
	const capRadius = halfExtents.y * rounding, cylinderHalf = halfExtents.y - capRadius;
	return { 
		capRadius, cylinderHalf, 
		originY: Math.abs(pointY) <= cylinderHalf ? pointY : Math.sign(pointY) * cylinderHalf 
	};
}

// Get the decal's right and up directions along the surface.
function decalSurfaceFrame(centerDir, u, v) {
	const right = ResolveVector3Axis(SubtractVector3(u, ScaleVector3(centerDir, DotVector3(u, centerDir))));
	const up    = CrossVector3(centerDir, right);
	return { right, up: DotVector3(up, v) < 0 ? ScaleVector3(up, -1) : up };
}

// Get a point's angle around the vertical axis.
const decalAxisAngle = (z, x, fallback) => (x === 0 && z === 0 ? fallback : Math.atan2(z, x));

// Measure a point's height along the surface, over the cap's curve.
function decalMeridianArc(point, capRadius, cylinderHalf, shapeCode) {
	if (shapeCode === DECAL_SHAPE_CODES.Cylinder || Math.abs(point.y) <= cylinderHalf) return point.y;
	const normal = ResolveVector3Axis(SubtractVector3(point, { x: 0, y: Math.sign(point.y) * cylinderHalf, z: 0 }));
	return Math.sign(point.y) * cylinderHalf + capRadius * Math.asin(Clamp(normal.y, -1, 1));
}

// Map a surface point to its spot on the decal.
// Note: Keep in sync with decalSurfaceUvGLSL in Shaders.js.
function DecalSurfaceUv(point, placement, shapeCode, halfExtents, rounding, referenceArc) {

	const center = ArrayToVector3(placement, 12);
	const width  = Math.max(Vector3Length(ArrayToVector3(placement, 0)), 1e-6);
	const height = Math.max(Vector3Length(ArrayToVector3(placement, 4)), 1e-6);
	const u = DivideVector3(ArrayToVector3(placement, 0), ToVector3(width));
	const v = DivideVector3(ArrayToVector3(placement, 4), ToVector3(height));

	if (shapeCode === DECAL_SHAPE_CODES.Flat) {
		const offset = SubtractVector3(point, center);
		const along  = DotVector3(offset, u);
		return { u: along / width, v: DotVector3(offset, v) / height, arc: along };
	}

	const band  = CapsuleBand(halfExtents, rounding, center.y);
	const onCap = shapeCode === DECAL_SHAPE_CODES.Capsule && Math.abs(center.y) > band.cylinderHalf;

	// Unroll round surfaces outward from the decal's center.
	if (shapeCode === DECAL_SHAPE_CODES.Sphere || onCap) {
		const origin    = { x: 0, y: onCap ? band.originY : 0, z: 0 };
		const radius    = onCap ? band.capRadius : Vector3Length(center);
		const centerDir = ResolveVector3Axis(SubtractVector3(center, origin));
		const normal    = ResolveVector3Axis(SubtractVector3(point, origin));
		const frame     = decalSurfaceFrame(centerDir, u, v);
		const bearingU  = DotVector3(normal, frame.right), bearingV = DotVector3(normal, frame.up);
		const bearing   = Math.hypot(bearingU, bearingV);
		const geodesic  = radius * AngleBetweenVector3(normal, centerDir);
		const arc  = bearing > 1e-12 ? geodesic * bearingU / bearing : 0;
		const turn = 2 * Math.PI * radius;

		return { 
			u: arc / Math.min(width, turn), 
			v: (bearing > 1e-12 ? geodesic * bearingV / bearing : 0) / Math.min(height, turn), 
			arc 
		};
	}

	// Unroll a tube's side flat.
	const centerDir   = ResolveVector3Axis(SubtractVector3(center, { x: 0, y: center.y, z: 0 }));
	const meridian    = ResolveVector3Axis(SubtractVector3({ x: 0, y: 1, z: 0 }, ScaleVector3(centerDir, centerDir.y)));
	const azimuth     = CrossVector3(centerDir, meridian);
	const frame       = decalSurfaceFrame(centerDir, u, v);
	const rho         = Math.max(Math.hypot(center.x, center.z), 1e-6);
	const centerAngle = decalAxisAngle(center.z, center.x, 0);
	let dTheta = decalAxisAngle(point.z, point.x, centerAngle) - centerAngle;
	if (dTheta >  Math.PI) dTheta -= 2 * Math.PI;
	if (dTheta < -Math.PI) dTheta += 2 * Math.PI;
	
	// Keep points behind the tube from jumping across the seam.
	const piArc = Math.PI * rho;
	let arc = rho * dTheta;
	while (arc - referenceArc >  piArc) arc -= 2 * piArc;
	while (arc - referenceArc < -piArc) arc += 2 * piArc;
	const rise = decalMeridianArc(point, band.capRadius, band.cylinderHalf, shapeCode) - decalMeridianArc(center, band.capRadius, band.cylinderHalf, shapeCode);
	
	return {
		u: (arc * DotVector3(frame.right, azimuth) + rise * DotVector3(frame.right, meridian)) / Math.min(width, 2 * piArc),
		v: (arc * DotVector3(frame.up, azimuth)    + rise * DotVector3(frame.up, meridian))    / height,
		arc,
	};
}

// The square a flat decal is drawn on.
const flatDecalCorners = [
	{ x: -0.5, y: -0.5, z: 0 }, 
	{ x: -0.5, y: 0.5,  z: 0 }, 
	{ x: 0.5,  y: -0.5, z: 0 }, 
	{ x: 0.5,  y: 0.5,  z: 0 }
];
const flatDecalOrder   = [0, 2, 1, 1, 2, 3];

function flatDecalFacets(placement, margin) {
	const positions = new Float32Array(flatDecalOrder.length * 3);
	const uvs       = new Float32Array(flatDecalOrder.length * 2);
	flatDecalOrder.forEach((cornerIndex, slot) => {
		const corner = ScaleVector3(flatDecalCorners[cornerIndex], margin);
		const point  = TransformPointByMatrix(corner, placement);
		positions[slot * 3] = point.x; positions[slot * 3 + 1] = point.y; positions[slot * 3 + 2] = point.z;
		uvs[slot * 2]     = corner.x;
		uvs[slot * 2 + 1] = corner.y;
	});
	return { positions, uvs };
}

// Pick the triangles a decal covers
function SelectDecalFacets(geometry, placement, shapeCode, halfExtents, rounding, margin) {
	if (shapeCode === DECAL_SHAPE_CODES.Flat) return flatDecalFacets(placement, margin);

	const half = 0.5 * margin;
	const { positions, indices } = geometry;
	const vertexCount = positions.length / 3;
	const points  = new Array(vertexCount), baseUvs = new Array(vertexCount);
	const pointAt = (index) => points[index] || (points[index] = ArrayToVector3(positions, index, true));
	
	// Cache the first vertices to map each only once
	const baseUvAt = (index) => baseUvs[index] || (baseUvs[index] = DecalSurfaceUv(pointAt(index), placement, shapeCode, halfExtents, rounding, 0));

	const keptPoints = [], keptUvs = [];
	const tri = [null, null, null], us = [0, 0, 0], vs = [0, 0, 0];
	for (let offset = 0; offset < indices.length; offset += 3) {
		tri[0] = pointAt(indices[offset]);
		tri[1] = pointAt(indices[offset + 1]);
		tri[2] = pointAt(indices[offset + 2]);
		
		// Skip empty triangles at a capsule's poles
		if (TriangleArea(tri[0], tri[1], tri[2]) < 5e-15) continue;

		// Keep the triangle's corners on the same side of the seam.
		const base = baseUvAt(indices[offset]);
		us[0] = base.u; 
		vs[0] = base.v;
		for (let corner = 1; corner < 3; corner++) {
			const mapped = DecalSurfaceUv(tri[corner], placement, shapeCode, halfExtents, rounding, base.arc);
			us[corner] = mapped.u; vs[corner] = mapped.v;
		}

		const minU = Math.min(us[0], us[1], us[2]), maxU = Math.max(us[0], us[1], us[2]);
		const minV = Math.min(vs[0], vs[1], vs[2]), maxV = Math.max(vs[0], vs[1], vs[2]);
		const extentU = maxU - minU, extentV = maxV - minV;
		if (minU > half + extentU || maxU < -half - extentU) continue;
		if (minV > half + extentV || maxV < -half - extentV) continue;

		for (let corner = 0; corner < 3; corner++) {
			keptPoints.push(tri[corner].x, tri[corner].y, tri[corner].z);
			keptUvs.push(us[corner], vs[corner]);
		}
	}
	return { positions: new Float32Array(keptPoints), uvs: new Float32Array(keptUvs) };
}

/* === GEOMETRY REGISTRY === */
// Share one set of GPU buffers between identical shapes.

function ensureSharedGeometry(renderer, sceneGraph, primitiveKey) {
	if (renderer.geometryRegistry.has(primitiveKey)) return renderer.geometryRegistry.get(primitiveKey);

	const gl = renderer.gl;
	const geometry = sceneGraph.visualResources.primitiveGeometry[primitiveKey];

	const positionBuffer = gl.createBuffer(), uvBuffer = gl.createBuffer(), indexBuffer = gl.createBuffer();
	if (!positionBuffer || !uvBuffer || !indexBuffer) return null;

	gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geometry.positions), gl.STATIC_DRAW);

	gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geometry.uvs), gl.STATIC_DRAW);

	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
	gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(geometry.indices), gl.STATIC_DRAW);

	const entry = { positionBuffer, uvBuffer, indexBuffer, indexCount: geometry.indices.length };

	renderer.geometryRegistry.set(primitiveKey, entry);
	return entry;
}

/* === SCATTER INSTANCE BUFFERS === */
// Build each scatter batch's vertex arrays and instance buffers.

// Build a vertex array for drawing many copies of one shape.
function buildInstancedVao(gl, positionBuffer, uvBuffer, indexBuffer, instanceBuffer, instanceOffset = 0) {
	const vao = gl.createVertexArray();
	gl.bindVertexArray(vao);

	gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

	// Skip the uvs and indices for decals
	if (uvBuffer !== null) {
		gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
		gl.enableVertexAttribArray(1);
		gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
	}
	if (indexBuffer !== null) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);

	gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
	for (let row = 0; row < 4; row++) {
		const location = 2 + row;
		gl.enableVertexAttribArray(location);
		gl.vertexAttribPointer(location, 4, gl.FLOAT, false, 64, instanceOffset + row * 16);
		gl.vertexAttribDivisor(location, 1);
	}

	gl.bindVertexArray(null);
	return vao;
}

// Group instances by ground square and host to cull them together
function groupInstancesIntoCells(instances, hosts, instanceReach) {
	const bySquare = new Map();

	const cellSize = PERFORMANCE_SCALING.Culling.ScatterCellSize.value;
	for (let i = 0; i < instances.length; i++) {
		const matrix = instances[i], host = hosts[i];
		const key    = `${Math.floor(matrix[12] / cellSize)}|${Math.floor(matrix[14] / cellSize)}`;
		if (!bySquare.has(key)) bySquare.set(key, new Map());

		// Split squares by host to fade scatter along with it.
		const byHost = bySquare.get(key);
		if (!byHost.has(host)) byHost.set(host, []);
		byHost.get(host).push(matrix);
	}

	const sorted = new Float32Array(instances.length * 16), cells = [];
	let written  = 0;
	for (const byHost of bySquare.values()) for (const [host, matrices] of byHost) {
		let min = ToVector3(Infinity), max = ToVector3(-Infinity);
		for (const matrix of matrices) {
			sorted.set(matrix, written * 16);

			// Find how far the scaled instance reaches.
			const rows  = [matrix[0], matrix[1], matrix[2], matrix[4], matrix[5], matrix[6], matrix[8], matrix[9], matrix[10]];
			const reach = instanceReach * Math.hypot(...rows);
			min = MinVector3(min, SubtractVector3(ArrayToVector3(matrix, 12), ToVector3(reach)));
			max = MaxVector3(max, AddVector3(ArrayToVector3(matrix, 12), ToVector3(reach)));
			written++;
		}
		cells.push({ host, start: written - matrices.length, count: matrices.length, aabb: { min, max }, performance: { occluded: false } });
	}

	return { sorted, cells, squares: bySquare.size };
}

function buildScatterInstanceBuffers(renderer, sceneGraph) {
	if (sceneGraph.scatter.batches.size === 0) {
		renderer.scatterInstances      = [];
		renderer.scatterDecalBatches   = [];
		renderer.scatterByHost         = new Map();
		renderer.scatterInstancesBuilt = true;
		return;
	}

	const gl = renderer.gl;
	const results = [], scatterByHost = new Map();
	let totalInstances = 0, totalCells = 0, totalSquares = 0;

	sceneGraph.scatter.batches.forEach((batch, batchKey) => {
		if (batch.instanceCount === 0) return;

		const geo = ensureSharedGeometry(renderer, sceneGraph, batch.primitiveKey);
		if (!geo) return;

		const instanceCount = batch.instanceCount;
		const primitiveGeometry = sceneGraph.visualResources.primitiveGeometry[batch.primitiveKey];

		// Find how far the unscaled shape reaches
		let instanceReach = 0;
		for (let i = 0; i < primitiveGeometry.positions.length / 3; i++) {
			instanceReach = Math.max(instanceReach, Vector3Length(ArrayToVector3(primitiveGeometry.positions, i, true)));
		}
		const { sorted, cells, squares } = groupInstancesIntoCells(batch.instances, batch.hosts, instanceReach);

		const instanceBuffer = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
		gl.bufferData(gl.ARRAY_BUFFER, sorted, gl.STATIC_DRAW);

		// Give each cell its own vertex array.
		const { positionBuffer, uvBuffer, indexBuffer } = geo
		for (const cell of cells) {
			cell.vao = buildInstancedVao(gl, positionBuffer, uvBuffer, indexBuffer, instanceBuffer, cell.start * 64);
		}

		// Build the decals once for all instances
		const { dimensions, primitive, primitiveOptions, texture, textureID } = batch;
		const rounding   = DecalRounding(primitive, primitiveOptions);
		const decalDraws = texture.custom.map((decalEntry) => {
			const shapeCode = ResolveDecalShapeCode(primitive, decalEntry.side);
			const placement = BuildDecalPlacementMatrix(dimensions, decalEntry.displayTransform, decalEntry.side);
			const facets    = SelectDecalFacets(primitiveGeometry, placement, shapeCode, ScaleVector3(dimensions, 0.5), rounding, 1);

			const positionBuffer = gl.createBuffer();
			gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
			gl.bufferData(gl.ARRAY_BUFFER, facets.positions, gl.STATIC_DRAW);

			return {
				shapeCode,
				placement  : new Float32Array(placement),
				cellVaos   : cells.map((cell) => buildInstancedVao(gl, positionBuffer, null, null, instanceBuffer, cell.start * 64)),
				vertexCount: facets.positions.length / 3,
				textureKey : decalEntry.textureKey,
			};
		});

		totalInstances += instanceCount;
		totalCells     += cells.length;
		totalSquares   += squares;
		const built = {
			key: batchKey, cells, indexCount: geo.indexCount, instanceCount, textureID, decalDraws, primitive, dimensions, rounding,
			halfExtents: Vector3ToArray(ScaleVector3(dimensions, 0.5)),
		};
		results.push(built);

		// List each host's cells to fade them together
		cells.forEach((cell, index) => {
			if (!scatterByHost.has(cell.host)) scatterByHost.set(cell.host, []);
			scatterByHost.get(cell.host).push({ batch: built, cell, index });
		});
	});

	renderer.scatterInstances      = results;
	renderer.scatterDecalBatches   = results.filter((batch) => batch.decalDraws.length > 0);
	renderer.scatterByHost         = scatterByHost;
	renderer.scatterInstancesBuilt = true;
	Log(
		"ENGINE",
		`
			Scatter instancing ready:
			- ${results.length} batch(es),
			- ${totalInstances} total instance(s),
			- ${totalCells} cell(s) split by host from ${totalSquares} square(s) of ${PERFORMANCE_SCALING.Culling.ScatterCellSize.value} cnu
		`,
		"log",
		"Level"
	);
}

const isBoundingBoxDebugEnabled = (type) => !!(CONFIG.Debug.All && CONFIG.Debug.Levels.BoundingBox[type]);

function bindDebugLinePass(renderer, gl, projection, view) {
	gl.useProgram(renderer.debugLineShader.program);
	gl.uniformMatrix4fv(renderer.debugLineShader.uniforms.projection, false, projection);
	gl.uniformMatrix4fv(renderer.debugLineShader.uniforms.view, false, view);
	gl.uniformMatrix4fv(renderer.debugLineShader.uniforms.model, false, identityRenderMatrix);
	gl.bindBuffer(gl.ARRAY_BUFFER, renderer.debugLineBuffer);
	gl.enableVertexAttribArray(renderer.debugLineShader.attributes.position);
	gl.vertexAttribPointer(renderer.debugLineShader.attributes.position, 3, gl.FLOAT, false, 0, 0);
}

function buildBoxWireframe(p000, p001, p010, p011, p100, p101, p110, p111) {
	return new Float32Array([
		...p000, ...p001, ...p001, ...p011, ...p011, ...p010, ...p010, ...p000,
		...p100, ...p101, ...p101, ...p111, ...p111, ...p110, ...p110, ...p100,
		...p000, ...p100, ...p001, ...p101, ...p010, ...p110, ...p011, ...p111,
	]);
}

function createMinMaxBoxLineVertices(bounds) {
	const min = bounds.min.toWorldUnit(), max = bounds.max.toWorldUnit();
	return buildBoxWireframe(
		[min.x, min.y, min.z], [min.x, min.y, max.z],
		[min.x, max.y, min.z], [min.x, max.y, max.z],
		[max.x, min.y, min.z], [max.x, min.y, max.z],
		[max.x, max.y, min.z], [max.x, max.y, max.z]
	);
}

function createGridLineVertices(bounds, step) {
	const min = Vector3ToArray(bounds.min.toWorldUnit()), max = Vector3ToArray(bounds.max.toWorldUnit());
	const a = [0, 0, 0], b = [0, 0, 0];
	const lines = [];

	// Draw evenly spaced lines across each side of the box, in both directions.
	for (let stepAxis = 0; stepAxis < 3; stepAxis++) {
		for (let faceAxis = 0; faceAxis < 3; faceAxis++) {
			if (faceAxis === stepAxis) continue;

			const lineAxis = 3 - stepAxis - faceAxis;
			a[lineAxis] = min[lineAxis];
			b[lineAxis] = max[lineAxis];

			for (const side of [min[faceAxis], max[faceAxis]]) {
				a[faceAxis] = b[faceAxis] = side;
				for (let v = min[stepAxis]; v <= max[stepAxis] + step * 0.001; v += step) {
					a[stepAxis] = b[stepAxis] = v;
					lines.push(a[0], a[1], a[2], b[0], b[1], b[2]);
				}
			}
		}
	}

	return lines.length === 0 ? null : new Float32Array(lines);
}

function drawBoundingBoxes(renderer, sceneGraph, projection, view) {
	if (sceneGraph.debug.boundingBoxes.length === 0) return;

	const gl = renderer.gl;
	if (!renderer.debugLineShader) return renderer.debugLineShader = CreateShader.LineProgram(gl);
	if (!renderer.debugLineBuffer) return renderer.debugLineBuffer = gl.createBuffer();

	// Skip the pass while every box type is off.
	if (!CONFIG.Debug.All || !Object.values(CONFIG.Debug.Levels.BoundingBox).some((enabled) => enabled === true)) return;

	bindDebugLinePass(renderer, gl, projection, view);

	sceneGraph.debug.boundingBoxes.forEach((record) => {
		if (!isBoundingBoxDebugEnabled(record.type)) return;

		const vertices = createMinMaxBoxLineVertices(record);
		if (!vertices) return;

		const color = DEBUG_COLORS.BoundingBoxes[record.type];
		gl.uniform4f(renderer.debugLineShader.uniforms.color, color.r, color.g, color.b, color.a);
		gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
		gl.drawArrays(gl.LINES, 0, vertices.length / 3);
	});
}

function drawGridOverlay(renderer, sceneGraph, projection, view) {
	if (!(CONFIG.Debug.All && CONFIG.Debug.Levels.BoundingBox.Grid.Visible)) return;
	if (sceneGraph.debug.boundingBoxes.length === 0) return;

	const gl = renderer.gl;
	if (!renderer.debugLineShader || !renderer.debugLineBuffer) return;

	bindDebugLinePass(renderer, gl, projection, view);
	gl.uniform4f(renderer.debugLineShader.uniforms.color, 0.5, 0.5, 0.5, 0.6);

	sceneGraph.debug.boundingBoxes.forEach((record) => {
		if (!isBoundingBoxDebugEnabled(record.type)) return;

		const vertices = createGridLineVertices(record, CNUtoWorldUnit(CONFIG.Debug.Levels.BoundingBox.Grid.Size));
		if (!vertices) return;

		gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
		gl.drawArrays(gl.LINES, 0, vertices.length / 3);
	});
}

function createObbLineVertices(bounds) {
	const c = bounds.center.toWorldUnit(), half = bounds.halfExtents.toWorldUnit();
	const s = { x: ScaleVector3(bounds.axes[0], half.x), y: ScaleVector3(bounds.axes[1], half.y), z: ScaleVector3(bounds.axes[2], half.z) };

	const sign = (v, on) => on ? v : ScaleVector3(v, -1);

	// Bits of i pick each axis side: 4 = x, 2 = y, 1 = z.
	const corners = [];
	for (let i = 0; i < 8; i++) {
		corners.push(Vector3ToArray(AddVector3(AddVector3(AddVector3(c, sign(s.x, i & 4)), sign(s.y, i & 2)), sign(s.z, i & 1))));
	}
	return buildBoxWireframe(...corners);
}

function createCapsuleLineVertices(bounds, longitudinalSegments = 8) {
	const start = bounds.segmentStart.toWorldUnit(), end = bounds.segmentEnd.toWorldUnit(), radius = bounds.radius.toWorldUnit();

	const lines      = [];
	const ringOffset = radius * Math.SQRT1_2, ringRadius = radius * Math.SQRT1_2;
	const bottomPole = [start.x, start.y - radius, start.z];
	const topPole    = [end.x, end.y + radius, end.z];

	for (let i = 0; i < longitudinalSegments; i++) {
		const t0 = (i / longitudinalSegments) * Math.PI * 2;
		const t1 = ((i + 1) / longitudinalSegments) * Math.PI * 2;
		const c0 = Math.cos(t0), c1 = Math.cos(t1);
		const s0 = Math.sin(t0), s1 = Math.sin(t1);
		const bottomBase = [start.x + c0 * radius, start.y, start.z + s0 * radius];
		const topBase    = [end.x + c0 * radius, end.y, end.z + s0 * radius];
		const bottomMid  = [start.x + c0 * ringRadius, start.y - ringOffset, start.z + s0 * ringRadius];
		const topMid     = [end.x + c0 * ringRadius, end.y + ringOffset, end.z + s0 * ringRadius];

		lines.push(...bottomBase, ...topBase);
		lines.push(...bottomBase, start.x + c1 * radius, start.y, start.z + s1 * radius);
		lines.push(...topBase, end.x + c1 * radius, end.y, end.z + s1 * radius);
		lines.push(...bottomBase, ...bottomMid);
		lines.push(...bottomMid, ...bottomPole);
		lines.push(...topBase, ...topMid);
		lines.push(...topMid, ...topPole);
		lines.push(...bottomMid, ...[start.x + c1 * ringRadius, start.y - ringOffset, start.z + s1 * ringRadius]);
		lines.push(...topMid, ...[end.x + c1 * ringRadius, end.y + ringOffset, end.z + s1 * ringRadius]);
	}

	return new Float32Array(lines);
}

function createSphereLineVertices(bounds, radialSegments = 16) {
	const center = bounds.center.toWorldUnit(), r = bounds.radius.toWorldUnit();
	const lines  = [];

	// Build three rings, one around each axis.
	for (let i = 0; i < radialSegments; i++) {
		const t0 = (i / radialSegments) * Math.PI * 2;
		const t1 = ((i + 1) / radialSegments) * Math.PI * 2;
		const c0 = Math.cos(t0), s0 = Math.sin(t0);
		const c1 = Math.cos(t1), s1 = Math.sin(t1);

		// XZ ring (horizontal)
		lines.push(center.x + c0 * r, center.y, center.z + s0 * r, center.x + c1 * r, center.y, center.z + s1 * r);

		// XY ring (front)
		lines.push(center.x + c0 * r, center.y + s0 * r, center.z, center.x + c1 * r, center.y + s1 * r, center.z);

		// YZ ring (side)
		lines.push(center.x, center.y + c0 * r, center.z + s0 * r, center.x, center.y + c1 * r, center.z + s1 * r);
	}

	return new Float32Array(lines);
}

function createTriangleSoupLineVertices(bounds) {
	const lines = [];
	bounds.triangles.forEach((triangle) => {
		const [ a, b, c ] = ["a", "b", "c"].map((e) => Vector3ToArray(triangle[e].toWorldUnit()));
		lines.push(...a, ...b, ...b, ...c, ...c, ...a);
	});
	return new Float32Array(lines);
}

function drawDetailedBoundsShape(gl, shader, bounds) {
	let vertices = null;
	switch(bounds.type) {
		case "capsule"        : vertices = createCapsuleLineVertices(bounds);      break;
		case "obb"            : vertices = createObbLineVertices(bounds);          break;
		case "sphere"         : vertices = createSphereLineVertices(bounds);       break;
		case "aabb"           : vertices = createMinMaxBoxLineVertices(bounds);    break;
		case "triangle-soup"  :
		case "voidWall"       : vertices = createTriangleSoupLineVertices(bounds); break;
		case "compound"       : bounds.parts.forEach((part) => drawDetailedBoundsShape(gl, shader, part));       return;
		case "compound-sphere": bounds.spheres.forEach((sphere) => drawDetailedBoundsShape(gl, shader, sphere)); return;
		default: return;
	}

	gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
	gl.drawArrays(gl.LINES, 0, vertices.length / 3);
}

function drawDetailedBounds(renderer, sceneGraph, projection, view) {
	if (sceneGraph.debug.detailedBounds.length === 0) return;

	const gl = renderer.gl;
	if (!renderer.debugLineShader) return renderer.debugLineShader = CreateShader.LineProgram(gl);
	if (!renderer.debugLineBuffer) return renderer.debugLineBuffer = gl.createBuffer();

	// Skip the pass while every detailed-bounds type is off.
	if (!CONFIG.Debug.All || !Object.values(CONFIG.Debug.Levels.DetailedBounds).some(Boolean)) return;

	bindDebugLinePass(renderer, gl, projection, view);

	sceneGraph.debug.detailedBounds.forEach((record) => {
		if (!(CONFIG.Debug.All && CONFIG.Debug.Levels.DetailedBounds[record.toggle])) return;

		const color = DEBUG_COLORS.DetailedBounds[record.type];
		gl.uniform4f(renderer.debugLineShader.uniforms.color, color.r, color.g, color.b, color.a);
		drawDetailedBoundsShape(gl, renderer.debugLineShader, record.bounds);
	});
}

function drawVelocityTrails(renderer, sceneGraph, projection, view) {
	if (!CONFIG.Debug.All)                                        return;
	if (!Object.values(CONFIG.Debug.Levels.Trails).some(Boolean)) return;
	if (sceneGraph.entities.length === 0)                         return;

	const gl = renderer.gl;
	if (!renderer.debugLineShader || !renderer.debugLineBuffer) return;

	bindDebugLinePass(renderer, gl, projection, view);
	const trailScale = 0.15;

	sceneGraph.entities.forEach(entity => {
		const { velocity, transform } = entity;
		const trailType = ["player", "boss", "collectible", "projectile", "particle"].includes(entity.type) ? Capitalize(entity.type) : "Enemies";

		if (!(CONFIG.Debug.All && CONFIG.Debug.Levels.Trails[trailType])) return;
		if (Vector3Sq(velocity) < 0.01) return;


		// Convert CNU positions to world units for rendering.
		const position = transform.position.toWorldUnit();
		const end      = AddVector3(position, ScaleVector3(velocity, trailScale));
		const color    = DEBUG_COLORS.Trails[trailType];

		gl.uniform4f(renderer.debugLineShader.uniforms.color, color.r, color.g, color.b, color.a);
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([...Vector3ToArray(position), ...Vector3ToArray(end)]), gl.DYNAMIC_DRAW);
		gl.drawArrays(gl.LINES, 0, 2);
	});
}

// Draw the camera's track or nodes.
function drawCameraGuides(renderer, sceneGraph, projection, view) {
	const guides = sceneGraph.cameraConfig.state.guides;
	if (!(CONFIG.Debug.All && CONFIG.Debug.Levels.CameraGuides) || guides.length === 0) return;

	const gl = renderer.gl;
	renderer.debugLineShader ??= CreateShader.LineProgram(gl);
	renderer.debugLineBuffer ??= gl.createBuffer();
	bindDebugLinePass(renderer, gl, projection, view);

	// Convert the CNU pieces to world units for rendering.
	const scale = CNUtoWorldUnit(1), color = DEBUG_COLORS.CameraGuides;
	const vertices = guides.flatMap(([start, end]) => [...Vector3ToArray(ScaleVector3(start, scale)), ...Vector3ToArray(ScaleVector3(end, scale))]);
	gl.uniform4f(renderer.debugLineShader.uniforms.color, color.r, color.g, color.b, color.a);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.DYNAMIC_DRAW);
	gl.drawArrays(gl.LINES, 0, guides.length * 2);
}

function createMeshBuffers(gl, mesh, shader) {
	const positionBuffer = gl.createBuffer(), uvBuffer = gl.createBuffer(), indexBuffer = gl.createBuffer();
	if (!positionBuffer || !uvBuffer || !indexBuffer) {
		Log("ENGINE", "WebGL buffer creation failed", "error", "Render");
		return null;
	}

	const vao = gl.createVertexArray();
	gl.bindVertexArray(vao);

	gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.geometry.positions), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(shader.attributes.position);
	gl.vertexAttribPointer(shader.attributes.position, 3, gl.FLOAT, false, 0, 0);

	gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.geometry.uvs), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(shader.attributes.uv);
	gl.vertexAttribPointer(shader.attributes.uv, 2, gl.FLOAT, false, 0, 0);

	// Use 32-bit indices. Carved meshes can pass the 16-bit limit.
	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
	gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mesh.geometry.indices), gl.STATIC_DRAW);

	gl.bindVertexArray(null);

	return {
		position: positionBuffer,
		uv: uvBuffer,
		index: indexBuffer,
		indexCount: mesh.geometry.indices.length,
		vao,
	};
}

// Reuse a mesh's matrix until its transform changes.
// Note: Compare every field CreateRenderMatrix reads.
function renderMatrixFor(mesh) {
	const cache = mesh.performance.renderMatrixCache, transform = mesh.display.transform;
	if (CompareVector3(cache.position, transform.position) &&
		CompareVector3(cache.pivot,    transform.pivot)    &&
		CompareVector3(cache.rotation, transform.rotation) &&
		CompareVector3(cache.scale,    transform.scale)
	) {
		return cache.matrix;
	}

	cache.matrix.set(CreateRenderMatrix(transform));
	cache.position.set(transform.position);
	cache.pivot.set(transform.pivot);
	cache.rotation.set(transform.rotation);
	cache.scale = CloneVector3(transform.scale);
	return cache.matrix;
}

function createFallbackTexture(gl) {
	const texture = gl.createTexture();
	if (!texture) return null;

	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
	return texture;
}

// Upload a texture's image, with premultiplied alpha for decals.
function uploadTextureImage(gl, textureID, source, reallocate) {
	const isDecal = textureID.includes("::customTexture::");
	if (isDecal) gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

	if (reallocate) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
	else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);

	if (isDecal) gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
}

function ensureSceneTexture(renderer, sceneGraph, textureID) {
	const gl = renderer.gl;
	renderer.drawnTextures.add(textureID);
	if (renderer.textures.has(textureID)) return renderer.textures.get(textureID);

	const texture = gl.createTexture();
	if (!texture) return renderer.fallbackTexture;

	const entry = sceneGraph.visualResources.textureRegistry[textureID];

	// Stop face textures, decals and sprites from repeating at their edges.
	const wrapMode =(textureID.includes("::face=") || textureID.includes("::customTexture::") || textureID.startsWith("sprite::"))
		? gl.CLAMP_TO_EDGE
		: gl.REPEAT;
	gl.bindTexture(gl.TEXTURE_2D, texture);
	uploadTextureImage(gl, textureID, entry.source, true);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapMode);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapMode);

	// Mipmap static textures to stop distant shimmer. Animated ones change too often.
	const animated = entry.definition !== null && entry.definition.animation.able === true;
	if (!animated) gl.generateMipmap(gl.TEXTURE_2D);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, animated ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

	renderer.textures.set(textureID, texture);
	return texture;
}

function ensureFullscreenQuad(renderer, cacheKey, shader, label) {
	if (renderer[cacheKey]) return renderer[cacheKey];

	const gl = renderer.gl;
	const positionBuffer = gl.createBuffer(), indexBuffer = gl.createBuffer();
	if (!positionBuffer || !indexBuffer) {
		Log("ENGINE", `${label} quad buffer creation failed`, "error", "Render");
		return null;
	}

	const vao = gl.createVertexArray();
	gl.bindVertexArray(vao);

	gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(shader.attributes.position);
	gl.vertexAttribPointer(shader.attributes.position, 2, gl.FLOAT, false, 0, 0);

	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
	gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 2, 1, 3]), gl.STATIC_DRAW);

	gl.bindVertexArray(null);

	renderer[cacheKey] = { vao, position: positionBuffer, index: indexBuffer, indexCount: 6 };
	return renderer[cacheKey];
}

const ensureBlendQuad  = (renderer) => ensureFullscreenQuad(renderer, "blendQuad",  renderer.blendShader,  "Blend");
const ensureSkyQuad    = (renderer) => ensureFullscreenQuad(renderer, "skyQuad",    renderer.skyShader,    "Sky");
const ensureFilterQuad = (renderer) => ensureFullscreenQuad(renderer, "filterQuad", renderer.filterShader, "Filter");
const ensureInkQuad    = (renderer) => ensureFullscreenQuad(renderer, "inkQuad",    renderer.inkShader,    "Ink");

// Create a texture with no smoothing for the filters.
function createTargetTexture(gl) {
	const texture = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
	return texture;
}

// Get the off-screen scene the filters read, sized to the canvas.
function ensureSceneTarget(renderer) {
	const { gl, canvas } = renderer;
	if (renderer.sceneTarget === null) {
		renderer.sceneTarget = {
			framebuffer       : gl.createFramebuffer(),
			resolveFramebuffer: gl.createFramebuffer(),
			edgeFramebuffer   : gl.createFramebuffer(),
			colorSamples      : gl.createRenderbuffer(),
			depthSamples      : gl.createRenderbuffer(),
			color             : createTargetTexture(gl),
			depth             : createTargetTexture(gl),
			edgeDepth         : createTargetTexture(gl),
			width: 0, height: 0,
		};
	}

	const target = renderer.sceneTarget;
	if (target.width === canvas.width && target.height === canvas.height) return target;

	target.width  = canvas.width;
	target.height = canvas.height;
	const samples = renderer.msaa ? FILTER_TUNING.Samples : 0;
	gl.bindRenderbuffer(gl.RENDERBUFFER, target.colorSamples);
	gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, target.width, target.height);
	gl.bindRenderbuffer(gl.RENDERBUFFER, target.depthSamples);
	gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, target.width, target.height);
	gl.bindRenderbuffer(gl.RENDERBUFFER, null);

	gl.bindTexture(gl.TEXTURE_2D, target.color);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, target.width, target.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
	for (const depth of [target.depth, target.edgeDepth]) {
		gl.bindTexture(gl.TEXTURE_2D, depth);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, target.width, target.height, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
	}
	gl.bindTexture(gl.TEXTURE_2D, null);

	gl.bindFramebuffer(gl.FRAMEBUFFER, target.edgeFramebuffer);
	gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, target.edgeDepth, 0);
	gl.bindFramebuffer(gl.FRAMEBUFFER, target.resolveFramebuffer);
	gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.color, 0);
	gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, target.depth, 0);
	gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
	gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, target.colorSamples);
	gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, target.depthSamples);
	return target;
}

// Copy the antialiased scene into a framebuffer the filters can read.
function resolveSceneTarget(gl, target, drawFramebuffer, mask) {
	gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target.framebuffer);
	gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, drawFramebuffer);
	gl.blitFramebuffer(0, 0, target.width, target.height, 0, 0, target.width, target.height, mask, gl.NEAREST);
}

// Write the sky's color stops for the shader.
function fillSkyStops(renderer, stops) {
	const data = renderer.skyStopData;
	for (let index = 0; index < stops.length; index++) {
		const stop = stops[index];
		const offset = index * 4;
		data[offset]     = stop.r;
		data[offset + 1] = stop.g;
		data[offset + 2] = stop.b;
		data[offset + 3] = stop.a;
	}
	return data;
}

// Upload both images an animated texture blends between.
function ensureAnimatedSources(renderer, textureID, stateEntry) {
	const existing = renderer.animatedSources.get(textureID);
	if (existing !== undefined) return existing;

	const gl = renderer.gl;
	const createFrom = (source) => {
		const texture = gl.createTexture();
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, texture);
		uploadTextureImage(gl, textureID, source, true);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		return texture;
	};

	const sources = { from: createFrom(stateEntry.fromSurface), to: createFrom(stateEntry.toSurface) };

	// Clear the queued image, which is uploaded already.
	stateEntry.pendingSurface = null;
	renderer.animatedSources.set(textureID, sources);
	return sources;
}

function blendAnimatedTextures(renderer, sceneGraph) {
	const gl   = renderer.gl;
	const quad = ensureBlendQuad(renderer);
	if (!quad) return;

	gl.disable(gl.DEPTH_TEST);
	gl.disable(gl.BLEND);
	gl.bindFramebuffer(gl.FRAMEBUFFER, renderer.blendFramebuffer);
	gl.useProgram(renderer.blendShader.program);
	gl.uniform1i(renderer.blendShader.uniforms.from, 0);
	gl.uniform1i(renderer.blendShader.uniforms.to, 1);
	gl.bindVertexArray(quad.vao);

	for (const textureID in sceneGraph.visualResources.textureAnimation.byTextureID) {
		// Skip textures that were never drawn.
		const target = renderer.textures.get(textureID);
		if (target === undefined) continue;

		// Skip textures that weren't on screen last frame.
		if (!renderer.drawnTextures.has(textureID)) continue;

		const stateEntry = sceneGraph.visualResources.textureAnimation.byTextureID[textureID];
		if (stateEntry.toSurface === null) continue;

		const sources = ensureAnimatedSources(renderer, textureID, stateEntry);

		// Reuse the old "from" texture for the new image.
		if (stateEntry.pendingSurface !== null) {
			const recycled = sources.from;
			sources.from = sources.to;
			sources.to = recycled;
			gl.activeTexture(gl.TEXTURE0);
			gl.bindTexture(gl.TEXTURE_2D, sources.to);
			uploadTextureImage(gl, textureID, stateEntry.pendingSurface, false);
			stateEntry.pendingSurface = null;
		}

		if (stateEntry.phase !== "blend") continue;

		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
		gl.viewport(0, 0, stateEntry.toSurface.width, stateEntry.toSurface.height);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, sources.from);
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D, sources.to);
		gl.uniform1f(renderer.blendShader.uniforms.ratio, stateEntry.blendRatio);
		gl.drawElements(gl.TRIANGLES, quad.indexCount, gl.UNSIGNED_SHORT, 0);
	}

	gl.bindVertexArray(null);
	gl.bindFramebuffer(gl.FRAMEBUFFER, null);
	gl.activeTexture(gl.TEXTURE0);
}

function ensureLevelRenderer(rootId, rootStyles) {
	const existing = levelRendererCache.get(rootId);
	if (existing) return existing;

	const root = ensureRoot(rootId, {
		position: "fixed",
		inset: "0",
		zIndex: "0",
		...rootStyles,
	});

	const canvas = document.createElement("canvas");
	canvas.id            = `${rootId}-canvas`;
	canvas.style.width   = "100%";
	canvas.style.height  = "100%";
	canvas.style.display = "block";
	root.innerHTML       = "";
	root.appendChild(canvas);

	// Turn canvas alpha off to stop the white page showing through.
	const msaa        = !(CONFIG.Debug.All && CONFIG.Debug.Levels.Performance.NoMSAA);
	const flatShading = CONFIG.Debug.All && CONFIG.Debug.Levels.Performance.FlatShading;
	const gl          = canvas.getContext("webgl2", { alpha: false, antialias: msaa });
	if (!gl) {
		Log("ENGINE", "WebGL2 is not supported by this browser.", "error", "Render");
		return null;
	}

	const shader = CreateShader.Program(gl);
	if (!shader) return null;

	const scatterShader = CreateShader.ScatterProgram(gl);
	if (!scatterShader) {
		Log("ENGINE", "Failed to create instanced scatter shader.", "error", "Render");
		return null;
	}

	const decalShader = CreateShader.DecalProgram(gl);
	if (!decalShader) {
		Log("ENGINE", "Failed to create decal shader.", "error", "Render");
		return null;
	}

	const scatterDecalShader = CreateShader.ScatterDecalProgram(gl);
	if (!scatterDecalShader) {
		Log("ENGINE", "Failed to create scatter decal shader.", "error", "Render");
		return null;
	}

	const entityTriplanarShader = CreateShader.EntityTriplanarProgram(gl);
	if (!entityTriplanarShader) {
		Log("ENGINE", "Failed to create entity triplanar shader.", "error", "Render");
		return null;
	}

	const spriteShader = CreateShader.SpriteProgram(gl);
	if (!spriteShader) {
		Log("ENGINE", "Failed to create sprite shader.", "error", "Render");
		return null;
	}

	const skyShader = CreateShader.SkyProgram(gl);
	if (!skyShader) {
		Log("ENGINE", "Failed to create sky shader.", "error", "Render");
		return null;
	}

	const blendShader = CreateShader.BlendProgram(gl);
	if (!blendShader) {
		Log("ENGINE", "Failed to create texture blend shader.", "error", "Render");
		return null;
	}

	const blendFramebuffer = gl.createFramebuffer();
	if (!blendFramebuffer) {
		Log("ENGINE", "Failed to create texture blend framebuffer.", "error", "Render");
		return null;
	}

	const filterShader = CreateShader.FilterProgram(gl);
	if (!filterShader) {
		Log("ENGINE", "Failed to create filter shader.", "error", "Render");
		return null;
	}

	const inkShader = CreateShader.InkProgram(gl);
	if (!inkShader) {
		Log("ENGINE", "Failed to create ink shader.", "error", "Render");
		return null;
	}

	const renderer = {
		rootId, root, canvas, gl, msaa, flatShading, shader, scatterShader, decalShader, scatterDecalShader, entityTriplanarShader,
		spriteShader, skyShader, blendShader, blendFramebuffer, filterShader, inkShader,
		...AssignFields(null, "blendQuad", "skyQuad", "filterQuad", "inkQuad", "sceneTarget"),
		skyStopData            : new Float32Array(SKY_STOP_LIMIT * 4),
		animatedSources        : new Map(),
		drawnTextures          : new Set(),
		meshBuffers            : new Map(),
		textures               : new Map(),
		geometryRegistry       : new Map(),
		...AssignFields(null, "scatterInstances", "scatterDecalBatches", "scatterByHost", "voidWallMeshes", "voidWallUvMeshes", "voidWallTriplanarMeshes"), 
		scatterInstancesBuilt  : false,
		voidWallMeshesBuilt    : false,
		occlusion              : {
			hidden      : new Set(),                // Objects hidden this run
			lastHidden  : new Set(),                // Objects hidden last run
			useful      : new Set(),                // Blocker pieces that hid something this run
			lastUseful  : new Set(),                // Blocker pieces that hid something last run
			flagged     : [],                       // Scatter squares and void walls hidden this run
			scratch     : {                         // World corners, screen corners and screen rectangle
				wx: new Float64Array(8), wy: new Float64Array(8), wz: new Float64Array(8),
				sx: new Float64Array(8), sy: new Float64Array(8), rect: new Float64Array(4),
			},
			idleWindow  : 1,                        // Frames the next idle pause lasts
			pauseFrames : 0,                        // Frames left in the current idle pause
			idleSince   : 0,                        // When the current idle pause began
			lastPosition: ToVector3(Infinity),      // Camera position at the last run
			lastForward : ToVector3(0),             // Camera direction at the last run
			lastMode    : null,                     // Camera mode at the last run
		},
		fallbackTexture        : createFallbackTexture(gl),
		loggedScatterSubmission: false,
		debugLineShader        : null,
		debugLineBuffer        : null,
		decalGeometry          : new WeakMap(),
	};

	levelRendererCache.set(rootId, renderer);
	return renderer;
}

// Resize the canvas only when its scaled size changes.
function syncCanvasSize(renderer) {
	const scale = CONFIG.Performance.Resolution / 100;
	const width = Math.round(renderer.canvas.clientWidth  * scale), height = Math.round(renderer.canvas.clientHeight * scale);

	if (renderer.canvas.width === width && renderer.canvas.height === height) return;
	renderer.canvas.width  = width;
	renderer.canvas.height = height;
}

// Read a plane's sprite options.
const spriteOf = (mesh) => mesh.primitive === "plane" ? mesh.detail.primitiveOptions.sprite : null;

// Check whether a mesh draws in the translucent pass.
function isTranslucentMesh(mesh) {
	// Draw sprites translucent for their soft edges.
	if (spriteOf(mesh) !== null) return true;

	// Use the display color's alpha when set, else the texture's.
	return mesh.display.color !== null ? mesh.display.color.a < 1 : IsTextureTransparent(mesh.detail.texture.base);
}

// Check whether a mesh is fading out of the camera's way
const isFaded = (mesh) => mesh.display.color !== null && mesh.display.color.a < 1;

// Triplanar only when the mesh is flagged. Unflagged meshes use UVs.
const meshUsesTriplanar = (mesh) => mesh.geometry.triplanar === true;

// Pick the shader a mesh draws with.
const meshProgram = (mesh) => spriteOf(mesh) !== null ? "sprite" : meshUsesTriplanar(mesh) ? "triplanar" : "uv";

// Check a mesh is a sprite that shows through walls.
function showsThroughWalls(mesh) {
	const sprite = spriteOf(mesh);
	return sprite !== null && sprite.occludedRange !== null;
}

// Hide anything off screen until the next distance check.
function hideOffscreen(sceneGraph, frustum) {
	const hide = (target, aabb, padding = 0) => {
		if (target.performance.rendering && AabbOutsideFrustum(frustum, aabb, padding)) target.performance.rendering = false;
	};

	sceneGraph.terrain.entries.forEach((mesh)   => hide(mesh, mesh.display.aabb));
	sceneGraph.obstacles.entries.forEach((mesh) => hide(mesh, mesh.display.aabb));
	sceneGraph.entities.forEach((entity) => hide(entity, entity.fullAabb, PERFORMANCE_SCALING.Culling.EntityPadding.value));
}

function collectRenderableMeshes(sceneGraph) {
	const hosts = [];
	const entitiesUv = [], entitiesTriplanar = [], translucent = [];

	const collectEntityPart = (mesh) => {
		if (isTranslucentMesh(mesh)) {
			translucent.push(mesh);
			return;
		}
		(meshUsesTriplanar(mesh) ? entitiesTriplanar : entitiesUv).push(mesh);
	};

	// Skip scatter and triggers. Sprites and faded meshes join the translucent list.
	const collectHost = (mesh) => {
		if (mesh.meta.mode !== "default" || !mesh.performance.rendering) return;
		(spriteOf(mesh) === null && !isFaded(mesh) ? hosts : translucent).push(mesh);
	};

	// Note: Collect terrain first to draw it before obstacles.
	sceneGraph.terrain.entries.forEach(collectHost);
	sceneGraph.obstacles.entries.forEach(collectHost);
	sceneGraph.entities.forEach((entity) => {
		if (entity.performance.rendering) entity.model.parts.forEach((part) => collectEntityPart(part.mesh));
	});

	return { hosts, entitiesUv, entitiesTriplanar, translucent };
}

// Sort meshes from far to near.
function sortBackToFront(meshes, cameraPosition) {
	const distancesSq = new Map();
	for (const mesh of meshes) distancesSq.set(mesh, Vector3Sq(SubtractVector3(mesh.display.transform.position, cameraPosition)));
	meshes.sort((a, b) => distancesSq.get(b) - distancesSq.get(a));
}

function applySkyUniforms(gl, shader, passState) {
	gl.uniform4fv(shader.uniforms.skyStops, passState.skyStops);
	gl.uniform1i(shader.uniforms.skyStopCount, passState.skyStopCount);
	gl.uniform3f(shader.uniforms.waterTint, passState.waterTint.r, passState.waterTint.g, passState.waterTint.b);
	gl.uniform1f(shader.uniforms.underwater, passState.underwaterValue);
}

function configureTexturedMeshPass(gl, shader, passState) {
	gl.useProgram(shader.program);
	gl.uniformMatrix4fv(shader.uniforms.projection, false, passState.projection);
	gl.uniformMatrix4fv(shader.uniforms.view, false, passState.view);
	gl.uniform1f(shader.uniforms.fogFull, passState.fogFull);
	gl.uniform3f(shader.uniforms.colorShift, passState.colorShift.r, passState.colorShift.g, passState.colorShift.b);
	gl.uniform1f(shader.uniforms.comic, passState.comic);
	applySkyUniforms(gl, shader, passState);
}

// Draw the sky with depth testing off.
function drawSkyPass(renderer, passState) {
	const gl = renderer.gl;
	const quad = ensureSkyQuad(renderer);
	if (!quad) return;

	const shader = renderer.skyShader;
	gl.disable(gl.DEPTH_TEST);
	gl.useProgram(shader.program);
	gl.uniformMatrix4fv(shader.uniforms.view, false, passState.view);
	gl.uniform2f(shader.uniforms.rayScale, 1 / passState.projection[0], 1 / passState.projection[5]);
	applySkyUniforms(gl, shader, passState);
	gl.bindVertexArray(quad.vao);
	gl.drawElements(gl.TRIANGLES, quad.indexCount, gl.UNSIGNED_SHORT, 0);
	gl.bindVertexArray(null);
	gl.enable(gl.DEPTH_TEST);
}

function ensureMeshBuffer(renderer, mesh, shader) {
	const { id, primitive, dimensions, geometry } = mesh;
	const meshBufferKey = `${id}|${primitive}|${dimensions.x}|${dimensions.y}|${dimensions.z}|${geometry.indices.length}`;
	let meshBuffer = renderer.meshBuffers.get(meshBufferKey);
	if (!meshBuffer) {
		meshBuffer = createMeshBuffers(renderer.gl, mesh, shader);
		if (!meshBuffer) return null;
		renderer.meshBuffers.set(meshBufferKey, meshBuffer);
	}

	return meshBuffer;
}

// Cull back faces when asked and the settings allow it.
const setFaceCulling = (gl, cull) => cull && CONFIG.Performance.BackfaceCulling ? gl.enable(gl.CULL_FACE) : gl.disable(gl.CULL_FACE);

const keepWholeMesh = { level: 0, side: 0 };

// Shader codes for each way a sprite can follow the camera.
const spriteFollowCodes = { none: 0, horizontal: 1, vertical: 2, full: 3 };

// Set up the shader for one sprite.
function applySpriteUniforms(gl, uniforms, mesh, throughWalls) {
	const { follow, distanceScaling, range, occludedRange, image } = mesh.detail.primitiveOptions.sprite;
	const fadeRange = throughWalls ? occludedRange : range;
	gl.uniform1f(uniforms.follow, spriteFollowCodes[follow]);
	gl.uniform1f(uniforms.distanceScaling, distanceScaling ? 1 : 0);
	gl.uniform1f(uniforms.fadeRange, fadeRange === null ? -1 : fadeRange.toWorldUnit());
	gl.uniform1f(uniforms.premultiplied, image === null ? 0 : 1);
}

function drawMeshList(renderer, sceneGraph, meshes, passState, options = {}) {
	if (meshes.length === 0) return;

	const gl = renderer.gl;
	const program = options.program === undefined ? "uv" : options.program;
	const shader = program === "sprite" ? renderer.spriteShader : program === "triplanar" ? renderer.entityTriplanarShader : renderer.shader;

	configureTexturedMeshPass(gl, shader, passState);
	if (options.depthMask === false) gl.depthMask(false);
	if (program === "uv") {
		const waterClip = options.waterClip === undefined ? keepWholeMesh : options.waterClip;
		gl.uniform2f(shader.uniforms.waterClip, waterClip.level, waterClip.side);
	}

	// Set up the camera position and blending for sprites.
	if (program === "sprite") {
		const camera = passState.cameraPosition.toWorldUnit();
		gl.uniform3f(shader.uniforms.cameraPosition, camera.x, camera.y, camera.z);
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	}

	for (const mesh of meshes) {
		const meshBuffer = ensureMeshBuffer(renderer, mesh, shader);
		if (!meshBuffer) continue;

		// Draw both sides of a faded mesh when it lines a void, or the camera is inside it.
		const twoSided = isFaded(mesh) && (mesh.primitive === "void" || Vector3SqDistanceToAabb(passState.cameraPosition, mesh.display.aabb) === 0);
		setFaceCulling(gl, options.cull !== false && mesh.primitive !== "plane" && !twoSided);
		gl.bindVertexArray(meshBuffer.vao);
		gl.uniform1i(shader.uniforms.texture, 0);
		gl.uniformMatrix4fv(shader.uniforms.model, false, renderMatrixFor(mesh));

		// Tint white unless a display color is set.
		const tint = mesh.display.color;
		if (tint === null) gl.uniform4f(shader.uniforms.tint, 1, 1, 1, 1);
		else               gl.uniform4f(shader.uniforms.tint, tint.r, tint.g, tint.b, tint.a);
		if (program === "triplanar") gl.uniform1f(shader.uniforms.texScale, mesh.display.textureScale);
		if (program === "sprite")    applySpriteUniforms(gl, shader.uniforms, mesh, options.throughWalls === true);

		const { registryID, faceNoiseGroups } = mesh.detail.texture.base;
		if (faceNoiseGroups !== null) {
			for (const group of faceNoiseGroups) {
				const faceTex = ensureSceneTexture(renderer, sceneGraph, group.textureID);
				gl.activeTexture(gl.TEXTURE0);
				gl.bindTexture(gl.TEXTURE_2D, faceTex);
				gl.drawElements(gl.TRIANGLES, group.indexCount, gl.UNSIGNED_INT, group.indexStart * 4);
			}
			gl.bindVertexArray(null);
			continue;
		}

		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, ensureSceneTexture(renderer, sceneGraph, registryID));
		gl.drawElements(gl.TRIANGLES, meshBuffer.indexCount, gl.UNSIGNED_INT, 0);
		gl.bindVertexArray(null);
	}

	if (options.depthMask === false) gl.depthMask(true);

	// Restore the blend mode the frame started with.
	if (program === "sprite") gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
}

// Draw both sides of the water. The camera can be inside it.
function drawWaterPass(renderer, sceneGraph, passState) {
	if (renderer.flatShading) return;
	const meshes = sceneGraph.world.water.topY === null ? [] : [sceneGraph.world.water.body, sceneGraph.world.water.top];
	drawMeshList(renderer, sceneGraph, meshes, passState, { depthMask: false, cull: false });
}

// Draw sorted meshes in groups that share a shader.
function drawSortedRuns(renderer, sceneGraph, meshes, passState) {
	let start = 0;
	while (start < meshes.length) {
		const program = meshProgram(meshes[start]);
		let end = start + 1;
		while (end < meshes.length && meshProgram(meshes[end]) === program) end++;
		const run = start === 0 && end === meshes.length ? meshes : meshes.slice(start, end);

		// Let sprites write depth to make crossed sprites hide each other correctly
		drawMeshList(renderer, sceneGraph, run, passState, { depthMask: program === "sprite", program });
		drawFadedDecals(renderer, sceneGraph, run, passState);
		drawFadedScatter(renderer, sceneGraph, run, passState);
		start = end;
	}
}

// Draw the trigger volumes as a color filter over the level
function drawTriggerOverlay(renderer, sceneGraph, passState, waterClip = keepWholeMesh) {
	if (!sceneGraph.debug.showTriggerVolumes) return;
	drawMeshList(renderer, sceneGraph, sceneGraph.triggers, passState, { depthMask: false, cull: false, waterClip });
}

// Draw translucent meshes and the water from back to front
function drawTranslucentPass(renderer, sceneGraph, meshes, passState, cameraPosition, waterLevelCnu, underwater) {
	sortBackToFront(meshes, cameraPosition);

	// Draw faded blockers last. They're in front of everything else.
	const blockers = fades.size === 0 ? null : meshes.filter(isFaded);
	const rest     = blockers === null ? meshes : meshes.filter((mesh) => !isFaded(mesh));

	if (waterLevelCnu === null) {
		drawTriggerOverlay(renderer, sceneGraph, passState);
		drawSortedRuns(renderer, sceneGraph, rest, passState);
	}
	else {
		const above = [], below = [];
		for (const mesh of rest) (mesh.display.transform.position.y > waterLevelCnu ? above : below).push(mesh);

		// Split the triggers at the water's surface to stop them from flickering.
		const { level, side } = passState.nearWaterClip;
		drawSortedRuns(renderer, sceneGraph, underwater ? above : below, passState);
		drawTriggerOverlay(renderer, sceneGraph, passState, { level, side: -side });
		drawWaterPass(renderer, sceneGraph, passState);
		drawTriggerOverlay(renderer, sceneGraph, passState, passState.nearWaterClip);
		drawSortedRuns(renderer, sceneGraph, underwater ? below : above, passState);
	}

	if (blockers === null) return;

	// Draw void linings first to keep a hole's walls visible behind its faded surface.
	drawSortedRuns(renderer, sceneGraph, blockers.filter((mesh) => mesh.primitive === "void"), passState);
	const surfaces = blockers.filter((mesh) => mesh.primitive !== "void");

	// Mark the nearest faces to hide the ones behind them.
	const gl = renderer.gl;
	gl.colorMask(false, false, false, false);
	for (const program of ["uv", "triplanar", "sprite"]) {
		drawMeshList(renderer, sceneGraph, surfaces.filter((mesh) => meshProgram(mesh) === program), passState, { program });
	}
	gl.colorMask(true, true, true, true);

	// Then draw only the nearest faces.
	gl.depthFunc(gl.LEQUAL);
	drawSortedRuns(renderer, sceneGraph, surfaces, passState);
	gl.depthFunc(gl.LESS);
}

// Draw nearby sprites through walls.
// Note: drawTranslucentPass must sort the meshes first.
function drawSpriteThroughWalls(renderer, sceneGraph, translucent, passState) {
	const sprites = [];
	for (const mesh of translucent) {
		if (!showsThroughWalls(mesh)) continue;

		const pos = mesh.display.transform.position, range = mesh.detail.primitiveOptions.sprite.occludedRange.value;
		if (Vector3Sq(SubtractVector3(pos, passState.cameraPosition)) <= range ** 2) sprites.push(mesh);
	}
	if (sprites.length === 0) return;

	// Draw only the hidden parts.
	const gl = renderer.gl;
	gl.depthFunc(gl.GREATER);
	drawMeshList(renderer, sceneGraph, sprites, passState, { depthMask: false, program: "sprite", throughWalls: true });
	gl.depthFunc(gl.LESS);
}

// Find how far an animated decal grows past its resting size.
function decalAnimationMargin(entity, partId, decalEntry) {
	if (entity === null) return 1;

	let scale = 1, offset = 0, spins = false;
	for (const setName in entity.animations) {
		const partTrack = entity.animations[setName].parts[partId];
		if (partTrack === undefined) continue;

		const target = partTrack.decals[decalEntry.id];
		if (target === undefined || target.transform === undefined) continue;

		for (const keyframe of target.transform.keyframes) {
			const value = keyframe.value;
			if (value.scale    !== undefined) scale  = Math.max(scale, Math.abs(value.scale.x), Math.abs(value.scale.y));
			if (value.position !== undefined) offset = Math.max(offset, Vector3Length(value.position));
			if (value.rotation !== undefined && value.rotation.value !== 0) spins = true;
		}
	}
	if (scale === 1 && offset === 0 && !spins) return 1;

	// Leave room for the corners of spinning decals.
	const rest = decalEntry.localTransform.scale;
	return (scale * (spins ? Math.SQRT2 : 1) + offset / (Math.min(Math.abs(rest.x), Math.abs(rest.y)) * 0.5)) * 1.15;
}

// Get a decal's geometry, built once per mesh.
function ensureDecalGeometry(renderer, mesh, decalEntry, index, entity, partId) {
	let meshDecals = renderer.decalGeometry.get(mesh);
	if (meshDecals === undefined) {
		meshDecals = [];
		renderer.decalGeometry.set(mesh, meshDecals);
	}
	if (meshDecals[index] !== undefined) return meshDecals[index];

	const gl = renderer.gl;
	const positionBuffer = gl.createBuffer();
	if (!positionBuffer) {
		Log("ENGINE", "Decal geometry buffer creation failed", "error", "Render");
		return null;
	}

	const facets = SelectDecalFacets(
		mesh.geometry,
		BuildDecalPlacementMatrix(mesh.dimensions, decalEntry.localTransform, decalEntry.side),
		ResolveDecalShapeCode(mesh.primitive, decalEntry.side),
		mesh.dimensions.clone().scale(0.5),
		DecalRounding(mesh.primitive, mesh.detail.primitiveOptions),
		decalAnimationMargin(entity, partId, decalEntry)
	);

	const vao = gl.createVertexArray();
	gl.bindVertexArray(vao);
	gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
	gl.bufferData(gl.ARRAY_BUFFER, facets.positions, gl.STATIC_DRAW);
	gl.enableVertexAttribArray(renderer.decalShader.attributes.position);
	gl.vertexAttribPointer(renderer.decalShader.attributes.position, 3, gl.FLOAT, false, 0, 0);
	gl.bindVertexArray(null);

	meshDecals[index] = { vao, position: positionBuffer, vertexCount: facets.positions.length / 3 };
	return meshDecals[index];
}

// Rotations that turn a decal to face each side of a part.
const DECAL_FACE_ROTATIONS = {
	front:  [1, 0,  0, 0,  0, 1,  0, 0,  0,  0, 1, 0,  0, 0, 0, 1], // identity
	back:   [-1, 0, 0, 0,  0, 1,  0, 0,  0,  0,-1, 0,  0, 0, 0, 1], // 180° Y
	top:    [1, 0,  0, 0,  0, 0, -1, 0,  0,  1, 0, 0,  0, 0, 0, 1], // −90° X
	bottom: [1, 0,  0, 0,  0, 0,  1, 0,  0, -1, 0, 0,  0, 0, 0, 1], // +90° X
	right:  [0, 0, -1, 0,  0, 1,  0, 0,  1,  0, 0, 0,  0, 0, 0, 1], // +90° Y
	left:   [0, 0,  1, 0,  0, 1,  0, 0, -1,  0, 0, 0,  0, 0, 0, 1], // −90° Y
};

// Pull decals toward the camera to keep them from flickering.
function beginDecalState(gl, shader, passState) {
	configureTexturedMeshPass(gl, shader, passState);
	gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	gl.enable(gl.POLYGON_OFFSET_FILL);
	gl.polygonOffset(-1, -1);
	gl.depthMask(false);
}

function endDecalState(gl) {
	gl.depthMask(true);
	gl.disable(gl.POLYGON_OFFSET_FILL);
	
	// Restore the blend mode the frame started with.
	gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
}

// Build the matrix that places a decal on its part.
export function BuildDecalPlacementMatrix(dim, transform, side) {
	const pos = transform.position, sc  = transform.scale;

	// Where the decal sits on each side of the part.
	const faceTranslations = {
		front:  [pos.x,               pos.y,               pos.z + dim.z * 0.5],
		back:   [pos.x,               pos.y,               pos.z - dim.z * 0.5],
		top:    [pos.x,               pos.y + dim.y * 0.5, pos.z              ],
		bottom: [pos.x,               pos.y - dim.y * 0.5, pos.z              ],
		right:  [pos.x + dim.x * 0.5, pos.y,               pos.z              ],
		left:   [pos.x - dim.x * 0.5, pos.y,               pos.z              ],
	};


	// Combine the decal's scale, spin, side and position.
	const [tx, ty, tz] = faceTranslations[side];
	const c = Math.cos(transform.rotation.value), s = Math.sin(transform.rotation.value);
	
	return MultiplyMatrix4(
		[1, 0, 0, 0,  0, 1, 0, 0,  0, 0, 1, 0,  tx, ty, tz, 1], 
		MultiplyMatrix4(DECAL_FACE_ROTATIONS[side], 
			MultiplyMatrix4(
				[c, s, 0, 0,  -s, c, 0, 0,  0, 0, 1, 0,  0, 0, 0, 1], 
				[sc.x, 0, 0, 0,  0, sc.y, 0, 0,  0, 0, 1, 0,  0, 0, 0, 1]
			)
		)
	);
}

// Draw one mesh's decals, faded by alpha.
function drawMeshDecals(renderer, sceneGraph, mesh, entity, partId, alpha) {
	const decals = mesh.detail.texture.custom;
	if (decals.length === 0) return;

	const gl = renderer.gl;
	const uniforms = renderer.decalShader.uniforms;
	setFaceCulling(gl, mesh.primitive !== "plane");

	// Set the values all decals on this mesh share.
	const dim = mesh.dimensions;
	gl.uniformMatrix4fv(uniforms.partWorld, false, renderMatrixFor(mesh));
	gl.uniform3f(uniforms.halfExtents, ...Vector3ToArray(dim.clone().scale(0.5)));
	gl.uniform1f(uniforms.rounding, DecalRounding(mesh.primitive, mesh.detail.primitiveOptions));
	gl.uniform1i(uniforms.texture, 0);

	decals.forEach((decalEntry, index) => {
		const geometry = ensureDecalGeometry(renderer, mesh, decalEntry, index, entity, partId);
		gl.bindVertexArray(geometry.vao);
		gl.uniform1i(uniforms.shape, ResolveDecalShapeCode(mesh.primitive, decalEntry.side));
		gl.uniformMatrix4fv(
			uniforms.placement, false,
			new Float32Array(BuildDecalPlacementMatrix(dim, decalEntry.displayTransform, decalEntry.side))
		);
		if (decalEntry.mutable === true && decalEntry.activeSourceKey === null) {
			const tint = decalEntry.displayColor !== null ? decalEntry.displayColor : decalEntry.texture.primary;
			gl.uniform4f(uniforms.tint, tint.r, tint.g, tint.b, tint.a * alpha);
		}
		else gl.uniform4f(uniforms.tint, 1, 1, 1, alpha);

		const textureKey = decalEntry.activeSourceKey !== null ? `${decalEntry.textureKey}::${decalEntry.activeSourceKey}` : decalEntry.textureKey;
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, ensureSceneTexture(renderer, sceneGraph, textureKey));
		gl.drawArrays(gl.TRIANGLES, 0, geometry.vertexCount);
	});
}

function drawDecalPass(renderer, sceneGraph, passState) {
	const gl = renderer.gl;
	const drawHostDecals = (mesh) => {
		if (mesh.meta.mode === "default" && mesh.performance.rendering && !isFaded(mesh)) drawMeshDecals(renderer, sceneGraph, mesh, null, null, 1);
	};

	beginDecalState(gl, renderer.decalShader, passState);

	sceneGraph.entities.forEach((entity) => {
		if (!entity.performance.rendering) return;
		entity.model.parts.forEach((part) => drawMeshDecals(renderer, sceneGraph, part.mesh, entity, part.id, 1));
	});
	sceneGraph.obstacles.entries.forEach(drawHostDecals);
	sceneGraph.terrain.entries.forEach(drawHostDecals);

	gl.bindVertexArray(null);
	endDecalState(gl);
}

// Draw the decals of faded terrain and obstacles over them
function drawFadedDecals(renderer, sceneGraph, meshes, passState) {
	const gl = renderer.gl;
	let begun = false;
	for (const mesh of meshes) {
		if (mesh.role === "entity-part" || !isFaded(mesh) || mesh.detail.texture.custom.length === 0) continue;
		if (!begun) beginDecalState(gl, renderer.decalShader, passState);
		begun = true;
		drawMeshDecals(renderer, sceneGraph, mesh, null, null, mesh.display.color.a);
	}
	if (!begun) return;

	gl.bindVertexArray(null);
	endDecalState(gl);
}

// Check whether a scatter square is in range and on screen
function scatterCellVisible(cell, passState) {
	return (
		Vector3SqDistanceToAabb(passState.cameraPosition, cell.aabb) <= passState.cullRadius * passState.cullRadius && 
		!AabbOutsideFrustum(passState.frustum, cell.aabb)
	);
}

// Check whether a scatter square draws with its faded host.
const drawsFaded = (cell) => fades.size > 0 && fades.has(cell.host) && cell.host.performance.rendering;

function drawScatterDecalPass(renderer, sceneGraph, passState) {
	if (renderer.scatterDecalBatches.length === 0) return;

	const gl = renderer.gl;
	const uniforms = renderer.scatterDecalShader.uniforms;

	beginDecalState(gl, renderer.scatterDecalShader, passState);
	gl.uniform1f(uniforms.cullRadius, passState.cullRadius);
	gl.uniform1i(uniforms.texture, 0);
	gl.uniform4f(uniforms.tint, 1, 1, 1, 1);
	gl.activeTexture(gl.TEXTURE0);

	renderer.scatterDecalBatches.forEach((batch) => {
		setFaceCulling(gl, batch.primitive !== "plane");
		gl.uniform3f(uniforms.halfExtents, ...batch.halfExtents);
		gl.uniform1f(uniforms.rounding, batch.rounding);

		batch.decalDraws.forEach((draw) => {
			gl.uniform1i(uniforms.shape, draw.shapeCode);
			gl.uniformMatrix4fv(uniforms.placement, false, draw.placement);
			gl.bindTexture(gl.TEXTURE_2D, ensureSceneTexture(renderer, sceneGraph, draw.textureKey));
			batch.cells.forEach((cell, index) => {
				if (drawsFaded(cell) || !scatterCellVisible(cell, passState) || cell.performance.occluded) return;
				gl.bindVertexArray(draw.cellVaos[index]);
				gl.drawArraysInstanced(gl.TRIANGLES, 0, draw.vertexCount, cell.count);
			});
		});
	});

	gl.bindVertexArray(null);
	endDecalState(gl);
}

// Fade scatter along with its host
function drawFadedScatter(renderer, sceneGraph, meshes, passState) {
	if (fades.size === 0) return;

	const faded = meshes.filter((mesh) => fades.has(mesh) && renderer.scatterByHost.has(mesh));
	if (faded.length === 0) return;

	const gl = renderer.gl;
	const shader = renderer.scatterShader, decalShader = renderer.scatterDecalShader;
	const visible = (cell) => scatterCellVisible(cell, passState) && !cell.performance.occluded;

	// Skip depth writes to keep what's behind visible
	configureTexturedMeshPass(gl, shader, passState);
	gl.uniform1f(shader.uniforms.cullRadius, passState.cullRadius);
	gl.uniform1i(shader.uniforms.texture, 0);
	gl.activeTexture(gl.TEXTURE0);
	gl.depthMask(false);
	for (const mesh of faded) {
		gl.uniform1f(shader.uniforms.alpha, mesh.display.color.a);
		for (const { batch, cell } of renderer.scatterByHost.get(mesh)) {
			if (!visible(cell)) continue;
			setFaceCulling(gl, batch.primitive !== "plane");
			gl.bindTexture(gl.TEXTURE_2D, ensureSceneTexture(renderer, sceneGraph, batch.textureID));
			gl.bindVertexArray(cell.vao);
			gl.drawElementsInstanced(gl.TRIANGLES, batch.indexCount, gl.UNSIGNED_SHORT, 0, cell.count);
		}
	}
	gl.bindVertexArray(null);
	gl.depthMask(true);

	// Fade each square's decals with it.
	const uniforms = decalShader.uniforms;
	beginDecalState(gl, decalShader, passState);
	gl.uniform1f(uniforms.cullRadius, passState.cullRadius);
	gl.uniform1i(uniforms.texture, 0);
	for (const mesh of faded) {
		gl.uniform4f(uniforms.tint, 1, 1, 1, mesh.display.color.a);
		for (const { batch, cell, index } of renderer.scatterByHost.get(mesh)) {
			if (batch.decalDraws.length === 0 || !visible(cell)) continue;
			setFaceCulling(gl, batch.primitive !== "plane");
			gl.uniform3f(uniforms.halfExtents, ...batch.halfExtents);
			gl.uniform1f(uniforms.rounding, batch.rounding);
			for (const draw of batch.decalDraws) {
				gl.uniform1i(uniforms.shape, draw.shapeCode);
				gl.uniformMatrix4fv(uniforms.placement, false, draw.placement);
				gl.bindTexture(gl.TEXTURE_2D, ensureSceneTexture(renderer, sceneGraph, draw.textureKey));
				gl.bindVertexArray(draw.cellVaos[index]);
				gl.drawArraysInstanced(gl.TRIANGLES, 0, draw.vertexCount, cell.count);
			}
		}
	}
	gl.bindVertexArray(null);
	endDecalState(gl);
}

// Gather all void walls into one list.
function gatherVoidWallMeshes(entries) {
	const meshes = [];
	for (const entry of entries) {
		for (const id in entry.relations) meshes.push(...entry.relations[id].voidWallMeshes);
	}
	return meshes;
}

// Sort the void walls by shader, once per level.
function ensureVoidWallMeshes(renderer, sceneGraph) {
	if (renderer.voidWallMeshesBuilt) return;
	const meshes = gatherVoidWallMeshes(sceneGraph.voids.terrain);
	meshes.push(...gatherVoidWallMeshes(sceneGraph.voids.obstacles));
	renderer.voidWallMeshes          = meshes;
	renderer.voidWallUvMeshes        = meshes.filter((mesh) => !meshUsesTriplanar(mesh));
	renderer.voidWallTriplanarMeshes = meshes.filter(meshUsesTriplanar);
	renderer.voidWallMeshesBuilt     = true;
}

function drawVoidWalls(renderer, sceneGraph, passState, translucent) {
	const onScreen = (mesh) => !AabbOutsideFrustum(passState.frustum, mesh.display.aabb) && !mesh.performance.occluded;
	const solid    = (mesh) => !isFaded(mesh) && onScreen(mesh);
	drawMeshList(renderer, sceneGraph, renderer.voidWallUvMeshes.filter(solid),        passState);
	drawMeshList(renderer, sceneGraph, renderer.voidWallTriplanarMeshes.filter(solid), passState, { program: "triplanar" });
	for (const mesh of renderer.voidWallMeshes) if (isFaded(mesh) && onScreen(mesh)) translucent.push(mesh);
}

/* === BLOCKER FADE === */
// Fade surfaces that hide the camera's target.

// The fade progress and original color of each fading mesh.
const fades = new Map();

// Fade blockers out and everything else back in.
function FadeBlockers(sceneGraph, deltaSeconds) {
	const { FadeAlpha, FadeMs } = CAMERA_TUNING.Walls;
	const blockers = sceneGraph.cameraConfig.state.blockers;
	const step     = deltaSeconds / (FadeMs / 1000);

	// Start new blockers at their original color, or white without one.
	for (const mesh of blockers) {
		if (fades.has(mesh)) continue;
		const original = mesh.display.color;
		fades.set(mesh, { original, share: 0, color: original === null ? { r: 1, g: 1, b: 1, a: 1 } : { ...original } });
	}

	fades.forEach((fade, mesh) => {
		fade.share = Clamp01(fade.share + (blockers.has(mesh) ? step : -step));

		// Give a fully restored mesh its original color back.
		if (fade.share === 0) {
			mesh.display.color = fade.original;
			fades.delete(mesh);
			return;
		}

		const alpha = fade.original === null ? 1 : fade.original.a;
		fade.color.a = Lerp(alpha, Math.min(alpha, FadeAlpha), SmoothStep(0, 1, fade.share));
		mesh.display.color = fade.color;
	});
}

/* === OCCLUSION === */
// Hide what sits fully behind solid terrain.

// Check whether the distance and view checks left a target on. 
const stillOn = (target, lastHidden) => target.performance.rendering || lastHidden.has(target);

// Find where a box sits on screen
function projectBoxCorners(viewProjection, near, scratch) {
	const m = viewProjection, { wx, wy, wz, sx, sy, rect } = scratch;
	rect.fill(Infinity, 0, 2);
	rect.fill(-Infinity, 2);
	for (let k = 0; k < 8; k++) {
		const w = m[3] * wx[k] + m[7] * wy[k] + m[11] * wz[k] + m[15];

		// Skip boxes that are too close to the camera
		if (w <= near) return false;
		
		sx[k] = (m[0] * wx[k] + m[4] * wy[k] + m[8] * wz[k] + m[12]) / w;
		sy[k] = (m[1] * wx[k] + m[5] * wy[k] + m[9] * wz[k] + m[13]) / w;
		rect[0] = Math.min(rect[0], sx[k]);
		rect[1] = Math.min(rect[1], sy[k]);
		rect[2] = Math.max(rect[2], sx[k]);
		rect[3] = Math.max(rect[3], sy[k]);
	}
	return true;
}

// Trace a counter-clockwise outline around 8 screen points.
function convexHull2D(xs, ys) {
	const sorted = Array.from({ length: 8 }, (_, k) => ({ x: xs[k], y: ys[k] })).sort((a, b) => a.x - b.x || a.y - b.y);
	const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
	function half(list) {
		return list.reduce((chain, p) => {
			while (chain.length >= 2 && cross(chain[chain.length - 2], chain[chain.length - 1], p) <= 0) chain.pop();
			chain.push(p);
			return chain;
		}, []);
	}
	return half(sorted).slice(0, -1).concat(half([...sorted].reverse()).slice(0, -1));
}

// Check whether all 8 points sit inside an outline.
function cornersInsideHull(hull, xs, ys) {
	for (let i = 0; i < hull.length; i++) {
		const a = hull[i], b = hull[(i + 1) % hull.length];
		for (let k = 0; k < 8; k++) if ((b.x - a.x) * (ys[k] - a.y) - (b.y - a.y) * (xs[k] - a.x) < 0) return false;
	}
	return true;
}

// Check whether all 8 points are behind the box's visible sides
function beyondFrontFaces(min, max, inverse, cameraLocal, wx, wy, wz) {
	const m = inverse, c = cameraLocal;
	for (let k = 0; k < 8; k++) {
		const x = m[0] * wx[k] + m[4] * wy[k] + m[8] * wz[k] + m[12];
		const y = m[1] * wx[k] + m[5] * wy[k] + m[9] * wz[k] + m[13];
		const z = m[2] * wx[k] + m[6] * wy[k] + m[10] * wz[k] + m[14];
		if (
			(c.x < min.x && x <= min.x) || (c.x > max.x && x >= max.x) ||
			(c.y < min.y && y <= min.y) || (c.y > max.y && y >= max.y) ||
			(c.z < min.z && z <= min.z) || (c.z > max.z && z >= max.z)
		) {
			return false;
		}
	}
	return true;
}

// Pick the terrain pieces most likely to hide things
function chooseBlockers(sceneGraph, passState, near, occlusion) {
	const { frustum, viewProjection, cameraPosition: camera } = passState;
	const { scratch, lastUseful, lastHidden } = occlusion;

	// Score each piece by size and distance. Faded terrain hides nothing.
	const candidates = [];
	for (const mesh of sceneGraph.terrain.entries) {
		if (mesh.meta.mode !== "default" || isFaded(mesh) || !stillOn(mesh, lastHidden)) continue;
		
		const occluder = mesh.performance.occluder;
		for (const piece of occluder.pieces) {
			if (AabbOutsideFrustum(frustum, piece.worldAabb)) continue;
			const score = lastUseful.has(piece) ? Infinity : piece.face / Math.max(Vector3SqDistanceToAabb(camera, piece.worldAabb), 1e-6);
			candidates.push({ piece, occluder, score });
		}
	}
	candidates.sort((a, b) => b.score - a.score);

	// Keep only the best few.
	const blockers = [];
	for (const { piece, occluder } of candidates) {
		if (blockers.length >= PERFORMANCE_SCALING.Culling.BlockerBudget) break;
		for (let k = 0; k < 8; k++) {
			scratch.wx[k] = piece.corners[k].x;
			scratch.wy[k] = piece.corners[k].y;
			scratch.wz[k] = piece.corners[k].z;
		}
		if (!projectBoxCorners(viewProjection, near, scratch)) continue;

		const hull = convexHull2D(scratch.sx, scratch.sy);
		if (hull.length < 3) continue;
		blockers.push({
			piece, hull,
			inverse    : occluder.inverse,
			cameraLocal: TransformPointByMatrix(camera, occluder.inverse),
			rect       : scratch.rect.slice(),
		});
	}
	return blockers;
}

// Hide objects that sit fully behind terrain.
function hideOccluded(renderer, sceneGraph, passState, cameraState) {
	const occlusion = renderer.occlusion;

	// Show the surfaces hidden last run again.
	for (const surface of occlusion.flagged) surface.performance.occluded = false;
	occlusion.flagged.length = 0;

	// Keep the last run's results and clear this run's.
	[occlusion.hidden, occlusion.lastHidden] = [occlusion.lastHidden, occlusion.hidden];
	[occlusion.useful, occlusion.lastUseful] = [occlusion.lastUseful, occlusion.useful];
	occlusion.hidden.clear();
	occlusion.useful.clear();

	if (!CONFIG.Performance.OcclusionCulling) return;

	// Start fresh after a big camera move, turn or mode change.
	const { ResumeDistance, ResumeTurn, IdleBackoffMs, EntityPadding } = PERFORMANCE_SCALING.Culling;
	const forward = ResolveVector3Axis(SubtractVector3(cameraState.target, cameraState.position));
	if (
		Vector3Sq(SubtractVector3(cameraState.position, occlusion.lastPosition)) > ResumeDistance.value ** 2 || 
		AngleBetweenVector3(forward, occlusion.lastForward) > ResumeTurn.toRadians() || 
		cameraState.activeMode !== occlusion.lastMode
	) {
		occlusion.pauseFrames = 0;
		occlusion.lastUseful.clear();
	}

	// Hide nothing while paused.
	if (occlusion.pauseFrames > 0 && performance.now() - occlusion.idleSince < IdleBackoffMs) {
		occlusion.pauseFrames--;
		return;
	}
	occlusion.lastPosition = CloneVector3(cameraState.position);
	occlusion.lastForward  = forward;
	occlusion.lastMode     = cameraState.activeMode;

	const lastHidden = occlusion.lastHidden, near = cameraState.near.value;
	const blockers   = chooseBlockers(sceneGraph, passState, near, occlusion);
	const { viewProjection, frustum, cameraPosition: camera } = passState;
	const { wx, wy, wz, sx, sy, rect } = occlusion.scratch;

	// Check whether a blocker hides a box, with some margin.
	function behindBlocker(aabb, pad) {
		const d = Math.sqrt(Vector3Sq(MaxVector3(SubtractVector3(aabb.min, camera), ToVector3(0), SubtractVector3(camera, aabb.max))));
		const grow = pad + 0.05 + d * 0.002;
		for (let k = 0; k < 8; k++) {
			wx[k] = k & 1 ? aabb.max.x + grow : aabb.min.x - grow;
			wy[k] = k & 2 ? aabb.max.y + grow : aabb.min.y - grow;
			wz[k] = k & 4 ? aabb.max.z + grow : aabb.min.z - grow;
		}
		if (!projectBoxCorners(viewProjection, near, occlusion.scratch)) return false;

		for (const blocker of blockers) {
			const outer = blocker.rect;
			if (rect[0] < outer[0] || rect[1] < outer[1] || rect[2] > outer[2] || rect[3] > outer[3]) continue;
			if (!cornersInsideHull(blocker.hull, sx, sy)) continue;
			if (!beyondFrontFaces(blocker.piece.min, blocker.piece.max, blocker.inverse, blocker.cameraLocal, wx, wy, wz)) continue;
			occlusion.useful.add(blocker.piece);
			return true;
		}
		return false;
	}

	// Hide objects until the next distance check, and surfaces until the next run
	function hideTarget(target) {
		target.performance.rendering = false;
		occlusion.hidden.add(target);
	}
	function flagSurface(surface) {
		surface.performance.occluded = true;
		occlusion.flagged.push(surface);
	}

	// Skip terrain, obstacles and entities that show sprites through walls.
	// Note: the player never gets hidden
	if (blockers.length > 0) {
		for (const entries of [sceneGraph.terrain.entries, sceneGraph.obstacles.entries]) for (const mesh of entries) {
			if (mesh.meta.mode !== "default" || showsThroughWalls(mesh) || !stillOn(mesh, lastHidden)) continue;
			if (behindBlocker(mesh.display.aabb, 0)) hideTarget(mesh);
		}
		for (const entity of sceneGraph.entities) {
			if (entity.type === "player" || entity.display.showsThroughWalls || !stillOn(entity, lastHidden)) continue;
			if (behindBlocker(entity.fullAabb, EntityPadding.value)) hideTarget(entity);
		}
		for (const mesh of renderer.voidWallMeshes) {
			if (!AabbOutsideFrustum(frustum, mesh.display.aabb) && behindBlocker(mesh.display.aabb, 0)) flagSurface(mesh);
		}
		for (const batch of renderer.scatterInstances) {
			for (const cell of batch.cells) if (scatterCellVisible(cell, passState) && behindBlocker(cell.aabb, 0)) flagSurface(cell);
		}
	}

	// Always check if something is hidden
	if (occlusion.hidden.size > 0 || occlusion.flagged.length > 0) {
		occlusion.idleWindow  = 1;
		occlusion.pauseFrames = 0;
		return;
	}

	// Progressively decrease checking frequency when nothing is hidden
	occlusion.pauseFrames = occlusion.idleWindow;
	occlusion.idleWindow *= 2;
	occlusion.idleSince   = performance.now();
}

function drawInkPass(renderer, passState, cameraState) {
	const gl = renderer.gl, quad = ensureInkQuad(renderer);
	if (!quad) return;

	const uniforms = renderer.inkShader.uniforms;
	const target   = renderer.sceneTarget;

	// Copy the depth the lines are found in
	resolveSceneTarget(gl, target, target.edgeFramebuffer, gl.DEPTH_BUFFER_BIT);
	gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);

	gl.disable(gl.DEPTH_TEST);
	gl.useProgram(renderer.inkShader.program);
	gl.activeTexture(gl.TEXTURE0);
	gl.bindTexture(gl.TEXTURE_2D, target.edgeDepth);
	gl.uniform1i(uniforms.depth, 0);
	gl.uniformMatrix4fv(uniforms.view, false, passState.view);
	gl.uniform2f(uniforms.rayScale, 1 / passState.projection[0], 1 / passState.projection[5]);
	gl.uniform1f(uniforms.near, cameraState.near.value);
	gl.uniform1f(uniforms.far, cameraState.far.value);
	gl.uniform1f(uniforms.fogFull, passState.fogFull);
	gl.uniform1f(uniforms.cameraY, cameraState.position.y);
	gl.uniform2f(uniforms.waterClip, passState.nearWaterClip.level, passState.nearWaterClip.side);
	gl.bindVertexArray(quad.vao);
	gl.drawElements(gl.TRIANGLES, quad.indexCount, gl.UNSIGNED_SHORT, 0);
	gl.bindVertexArray(null);
	gl.enable(gl.DEPTH_TEST);
}

// Draw the filtered scene on screen
function drawFilterPass(renderer, passState) {
	const gl   = renderer.gl;
	const quad = ensureFilterQuad(renderer);
	if (!quad) return;

	const target = renderer.sceneTarget;
	resolveSceneTarget(gl, target, target.resolveFramebuffer, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
	gl.bindFramebuffer(gl.FRAMEBUFFER, null);
	gl.disable(gl.BLEND);
	gl.depthFunc(gl.ALWAYS);
	gl.useProgram(renderer.filterShader.program);
	gl.activeTexture(gl.TEXTURE0);
	gl.bindTexture(gl.TEXTURE_2D, renderer.sceneTarget.color);
	gl.activeTexture(gl.TEXTURE1);
	gl.bindTexture(gl.TEXTURE_2D, renderer.sceneTarget.depth);
	gl.uniform1i(renderer.filterShader.uniforms.color, 0);
	gl.uniform1i(renderer.filterShader.uniforms.depth, 1);
	gl.uniform1f(renderer.filterShader.uniforms.comic, passState.comic);
	gl.bindVertexArray(quad.vao);
	gl.drawElements(gl.TRIANGLES, quad.indexCount, gl.UNSIGNED_SHORT, 0);
	gl.bindVertexArray(null);
	gl.activeTexture(gl.TEXTURE0);

	gl.depthFunc(gl.LESS);
	gl.enable(gl.BLEND);
}

function drawScene(renderer, sceneGraph) {
	const gl       = renderer.gl;
	const filters  = CONFIG.Rendering.Filters;
	const filtered = filters.ToonLines || filters.Comic;

	syncCanvasSize(renderer);

	// Blend animated textures before the frame's settings, which it changes.
	blendAnimatedTextures(renderer, sceneGraph);

	// Clear after the blend, which checks what was drawn last frame.
	renderer.drawnTextures.clear();

	// Draw off-screen first when a filter is on.
	gl.bindFramebuffer(gl.FRAMEBUFFER, filtered ? ensureSceneTarget(renderer).framebuffer : null);
	gl.viewport(0, 0, renderer.canvas.width, renderer.canvas.height);
	gl.enable(gl.DEPTH_TEST);
	gl.enable(gl.BLEND);
	gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
	setFaceCulling(gl, true);
	gl.clearColor(0.04, 0.05, 0.08, 1);
	gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

	const cameraState = sceneGraph.cameraConfig.state;

	// Update the camera's screen shape.
	cameraState.aspect = renderer.canvas.width / renderer.canvas.height;

	const projection = new Float32Array(createPerspectiveMatrix(
		CONFIG.Camera.Fov, cameraState.aspect, cameraState.near.value, cameraState.far.value
	));
	const view           = new Float32Array(createLookAtMatrix(cameraState.position, cameraState.target, cameraState.up));
	const viewProjection = MultiplyMatrix4(projection, view);
	const frustum        = FrustumPlanes(viewProjection);

	const waterLevelCnu   = sceneGraph.world.water.topY === null ? null : sceneGraph.world.water.topY.value;
	const underwater      = waterLevelCnu !== null && cameraState.position.y < waterLevelCnu;
	const simDistance     = PERFORMANCE_SCALING.SimDistance.Tiers[CONFIG.Performance.SimDistance].toWorldUnit();
	const worldInstances  = PERFORMANCE_SCALING.SimDistance.Fractions.WorldInstances;
	const skyStops        = sceneGraph.world.skybox.stops;

	// Keep only the camera's side of the water.
	const nearWaterClip = waterLevelCnu === null
		? keepWholeMesh
		: { level: sceneGraph.world.water.topY.toWorldUnit(), side: underwater ? -1 : 1 };

	const passState = {
		projection, view, viewProjection, frustum, 
		fogFull        : simDistance * worldInstances.Cull * worldInstances.Fog * ((underwater ? CONFIG.Rendering.Fog.Water : CONFIG.Rendering.Fog.Air) / 100), 
		colorShift     : underwater ? { r: -0.06, g: 0.02, b: 0.08 } : { r: 0, g: 0, b: 0 },
		underwaterValue: underwater ? 1 : 0, 
		cullRadius     : simDistance * PERFORMANCE_SCALING.SimDistance.Fractions.Scatter.Cull, 
		nearWaterClip,
		cameraPosition : cameraState.position,
		comic          : filters.Comic ? 1 : 0,
		skyStops       : fillSkyStops(renderer, skyStops),
		skyStopCount   : skyStops.length,
		waterTint      : sceneGraph.world.water.tint,
	};

	drawSkyPass(renderer, passState);

	if (underwater && sceneGraph.effects.underwater && typeof sceneGraph.effects.underwater.particleHook === "function") {
		sceneGraph.effects.underwater.particleHook(cameraState, sceneGraph);
	}

	hideOffscreen(sceneGraph, frustum);

	// Build the scatter and void walls before the occlusion step tests them.
	if (!renderer.scatterInstancesBuilt) buildScatterInstanceBuffers(renderer, sceneGraph);
	ensureVoidWallMeshes(renderer, sceneGraph);
	hideOccluded(renderer, sceneGraph, passState, cameraState);
	const { hosts, entitiesUv, entitiesTriplanar, translucent } = collectRenderableMeshes(sceneGraph);

	// PASS 2.5: Void walls
	drawVoidWalls(renderer, sceneGraph, passState, translucent);

	// PASS A: Terrain, obstacles and entities
	drawMeshList(renderer, sceneGraph, hosts,             passState);
	drawMeshList(renderer, sceneGraph, entitiesUv,        passState);
	drawMeshList(renderer, sceneGraph, entitiesTriplanar, passState, { program: "triplanar" });

	// PASS E: Decals
	drawDecalPass(renderer, sceneGraph, passState);

	// PASS E2: Toon lines, under scatter and translucents
	if (filters.ToonLines) drawInkPass(renderer, passState, cameraState);

	// PASS B: Scatter
	if (renderer.scatterInstances.length > 0) {
		configureTexturedMeshPass(gl, renderer.scatterShader, passState);
		gl.uniform1f(renderer.scatterShader.uniforms.cullRadius, passState.cullRadius);
		gl.uniform1f(renderer.scatterShader.uniforms.alpha, 1);

		renderer.scatterInstances.forEach(batch => {
			setFaceCulling(gl, batch.primitive !== "plane");
			gl.activeTexture(gl.TEXTURE0);
			gl.bindTexture(gl.TEXTURE_2D, ensureSceneTexture(renderer, sceneGraph, batch.textureID));
			gl.uniform1i(renderer.scatterShader.uniforms.texture, 0);
			for (const cell of batch.cells) {
				if (drawsFaded(cell) || !scatterCellVisible(cell, passState) || cell.performance.occluded) continue;
				gl.bindVertexArray(cell.vao);
				gl.drawElementsInstanced(gl.TRIANGLES, batch.indexCount, gl.UNSIGNED_SHORT, 0, cell.count);
			}
			gl.bindVertexArray(null);
		});
	}

	// PASS B2: Scatter decals
	drawScatterDecalPass(renderer, sceneGraph, passState);

	// PASS D: Translucent meshes, triggers and water
	drawTranslucentPass(renderer, sceneGraph, translucent, passState, cameraState.position, waterLevelCnu, underwater);

	// PASS D2: Sprites seen through walls, after everything they can hide behind
	drawSpriteThroughWalls(renderer, sceneGraph, translucent, passState);

	// PASS F: Comic color, onto the canvas
	if (filtered) drawFilterPass(renderer, passState);

	drawBoundingBoxes(renderer, sceneGraph, projection, view);
	drawGridOverlay(renderer, sceneGraph, projection, view);
	drawDetailedBounds(renderer, sceneGraph, projection, view);
	drawVelocityTrails(renderer, sceneGraph, projection, view);
	drawCameraGuides(renderer, sceneGraph, projection, view);
}

function RenderLevel(sceneGraph, options) {
	const renderer = ensureLevelRenderer(options.rootId, options.rootStyles);
	if (!renderer) return;
	drawScene(renderer, sceneGraph);
}

// Drop a level's renderer and reset its faded meshes.
function ClearLevelRenderer(rootId) {
	levelRendererCache.delete(rootId);
	fades.forEach((fade, mesh) => { mesh.display.color = fade.original; });
	fades.clear();
}

/* === ELEMENTS === */
// Utility helpers for updating rendered elements.

const SetElementText     = (elementId, text)                           => UIElement.get(elementId).setText(text, true);
const SetElementSource   = (elementId, src)                            => UIElement.get(elementId).setSource(src, true);
const SetElementStyle    = (elementId, styles)                         => UIElement.get(elementId).setStyle(styles, true);
const FadeElement        = (elementId, targetOpacity, durationSeconds) => UIElement.get(elementId).fadeTo(targetOpacity, durationSeconds);
const RemoveRoot         = (rootId)                                    => UIElement.removeRoot(rootId);

/* === EXPORTS === */
// Public render helpers for engine modules.

export {
	RenderPayload,
	ApplyRootStylesheet,
	RenderLevel,
	FadeBlockers,
	SetElementText,
	SetElementSource,
	SetElementStyle,
	FadeElement,
	RemoveRoot,
	ClearLevelRenderer,
	DECAL_SHAPE_CODES,
	DECAL_FACE_ROTATIONS,
	ResolveDecalShapeCode,
	DecalSurfaceUv,
	SelectDecalFacets,
	CapsuleBand,
	DecalRounding
};