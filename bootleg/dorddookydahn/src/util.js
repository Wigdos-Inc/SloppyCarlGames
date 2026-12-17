// Small shared helpers for colours, vectors and timing.

export function Rgb(hex, a = 1) {
	const n = parseInt(hex.slice(1), 16);
	return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255, a };
}

export function V(x, y, z) {
	return { x, y, z };
}

export function Dist(a, b) {
	return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

export function FlatDist(a, b) {
	return Math.hypot(a.x - b.x, a.z - b.z);
}

export function Clamp(value, min, max) {
	return Math.max(min, Math.min(max, value));
}

// Yaw in radians that faces from `from` toward `to` (models face +Z).
export function YawTo(from, to) {
	return Math.atan2(to.x - from.x, to.z - from.z);
}

export function Wait(ms) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export function Pick(list) {
	return list[Math.floor(Math.random() * list.length)];
}
