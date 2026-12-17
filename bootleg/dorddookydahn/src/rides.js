// Ride cutscenes in the hub (D6): a scenic loop on the Ferris wheel and a coaster fly-by over the park,
// flown on the engine's manual camera. The team waits at the ride; nobody travels.

// Smooth path through points (Catmull-Rom), t in 0..1 over the whole path.
function Spline(points, t) {
	const span = points.length - 1;
	const at = Math.min(span - 1e-6, Math.max(0, t * span));
	const i = Math.floor(at);
	const u = at - i;
	const p0 = points[Math.max(0, i - 1)];
	const p1 = points[i];
	const p2 = points[i + 1];
	const p3 = points[Math.min(span, i + 2)];
	const axis = (k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u * u * u);
	return { x: axis(0), y: axis(1), z: axis(2) };
}

const COASTER = [
	[138, 11, 116], [138, 11.5, 140], [138, 12, 160], [124, 17, 184], [96, 24, 186], [66, 22, 172], [42, 16, 152],
	[30, 12, 120], [40, 10, 90], [62, 8, 62], [80, 7, 44], [80, 6, 34],
];

export const RIDES = {
	rideWheel: {
		seconds: 13,
		// One turn on the wheel (centre 135, 14.3, 55), looking out over the plaza.
		Camera(t) {
			const angle = -Math.PI / 2 + t * Math.PI * 2;
			const position = { x: 135 + Math.cos(angle) * 9, y: 14.3 + Math.sin(angle) * 9, z: 53.5 };
			return { position, target: { x: 80 + Math.sin(t * Math.PI * 2) * 25, y: 6, z: 110 } };
		},
	},
	rideCoaster: {
		seconds: 12,
		Camera(t) {
			const position = Spline(COASTER, t);
			const ahead = Spline(COASTER, Math.min(1, t + 0.05));
			return { position, target: { x: ahead.x, y: ahead.y - 1.2, z: ahead.z } };
		},
	},
};

let ride = null;

export function StartRide(kind) {
	ride = { def: RIDES[kind], time: 0 };
	ENGINE.Level.Camera.Switch("manual", {});
	RideUpdate(0);
}

// Moves the camera along the ride; returns true when the ride is over.
export function RideUpdate(dt) {
	ride.time += dt;
	const t = Math.min(1, ride.time / ride.def.seconds);
	const view = ride.def.Camera(t);
	ENGINE.Level.Camera.SetPosition(view.position);
	ENGINE.Level.Camera.SetTarget(view.target);
	if (t < 1) return false;
	ENGINE.Level.Camera.Switch("release", {});
	ride = null;
	return true;
}
