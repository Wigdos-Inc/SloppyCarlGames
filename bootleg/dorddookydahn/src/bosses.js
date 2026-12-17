// Boss controllers. Each boss is one entity the game moves itself (JB-1); attacks use the combat pools.
// Weak moments glow yellow, wind-ups glow red (JB-4); limbs animate from the boss's state (JB-5).
import * as Jail from "./jailbreak.js";
import { Lob, Take, Give, DefeatBoss, SetBoss } from "./combat.js";
import { Burst, Glow, FlashFoe, Shake } from "./fx.js";
import { SetClip, KnockHat } from "./animate.js";
import { Sfx, PlayMusic } from "./sound.js";
import { T } from "./text.js";
import { Dist, FlatDist, YawTo, Clamp } from "./util.js";

// Creates a boss controller for a zone, resuming mid-fight after a tag swap rebuild: the phase it had
// reached comes back without replaying that phase's dialogue or summons.
export function SpawnBoss(ctx, Kind, id, maxHp, arena, minions) {
	const boss = new Kind(ctx, id, arena, minions);
	SetBoss(boss, Math.round(maxHp * ctx.tuning.hp), ctx.runtime);
	if (ctx.Flag("bossStarted")) {
		boss.state = boss.firstState;
		while (boss.phase < 3 && boss.hp / boss.max < boss.phaseAt[boss.phase - 1]) boss.phase += 1;
		boss.Resume();
		boss.Bar();
	}
	return boss;
}

class BossBase {
	// arena: { center: [x, y, z], radius }, floor height is center[1].
	constructor(ctx, id, nameKey, radius, height, arena) {
		this.ctx = ctx;
		this.id = id;
		this.name = T(nameKey);
		this.radius = radius;
		this.height = height;
		this.arena = arena;
		this.floor = arena.center[1];
		this.pos = Jail.Pos(id);
		this.state = "idle";
		this.timer = 0;
		this.phase = 1;
		this.contactTimer = 0;
		this.yaw = Math.PI;
		this.stunned = 0;
		this.look = { clip: null, glow: null };
	}

	get active() {
		return this.state !== "idle";
	}

	// Re-applies what a reached phase changes on the model (after a rebuild).
	Resume() {}

	// Sets the animation clip and glow, touching the engine only when they change.
	Look(clip, glow) {
		if (clip !== this.look.clip) SetClip(this.id, clip);
		if (glow !== this.look.glow) Glow(this.id, glow);
		this.look = { clip, glow };
	}

	// Flush Quake and similar: the boss reels for `seconds` and can be hit freely.
	Stagger(seconds) {
		if (this.state === "idle" || this.state === "dead") return;
		this.stunned = Math.max(this.stunned, seconds);
	}

	// Counts down a stagger; returns true while the boss is reeling.
	Reeling(dt) {
		if (this.stunned <= 0) return false;
		this.stunned -= dt;
		this.Look("idle", "weak");
		if (Math.random() < dt * 4) Burst("dddStars", { x: this.pos.x, y: this.pos.y + this.height + 0.5, z: this.pos.z }, 4);
		return true;
	}

	Center() {
		return { x: this.pos.x, y: this.pos.y + this.height * 0.45, z: this.pos.z };
	}

	Move(position) {
		this.pos = position;
		Jail.Place(this.id, position);
	}

	Face(target) {
		this.yaw = YawTo(this.pos, target);
		Jail.Turn(this.id, this.yaw);
	}

	// Walks toward a point on the arena floor, staying inside the arena.
	Step(target, speed, dt) {
		const dx = target.x - this.pos.x;
		const dz = target.z - this.pos.z;
		const length = Math.hypot(dx, dz);
		if (length < 0.05) return;
		const step = Math.min(length, speed * dt);
		this.Move(this.Clamp({ x: this.pos.x + (dx / length) * step, y: this.floor, z: this.pos.z + (dz / length) * step }));
	}

	Clamp(position) {
		const [cx, , cz] = this.arena.center;
		const dx = position.x - cx;
		const dz = position.z - cz;
		const length = Math.hypot(dx, dz);
		const limit = this.arena.radius - this.radius;
		if (length <= limit) return position;
		return { x: cx + (dx / length) * limit, y: position.y, z: cz + (dz / length) * limit };
	}

	// Body contact hurts the player on a cooldown.
	Contact(player, damage, dt) {
		this.contactTimer = Math.max(0, this.contactTimer - dt);
		if (this.contactTimer > 0) return;
		if (FlatDist(this.pos, player.pos) < this.radius + 0.7 && player.pos.y < this.pos.y + this.height) {
			this.contactTimer = 1;
			this.ctx.HurtPlayer(damage, this.pos);
		}
	}

	Bar() {
		this.ctx.Boss(this.name, this.hp / this.max);
	}

	Damage(amount) {
		this.hp -= amount;
		Sfx("sfx.enemyHit");
		FlashFoe(this.id);
		Burst("dddFire", this.Center(), 16);
		this.Bar();
		const fraction = this.hp / this.max;
		if (this.hp <= 0) this.Die();
		else if (this.phase === 1 && fraction < this.phaseAt[0]) this.EnterPhase(2);
		else if (this.phase === 2 && fraction < this.phaseAt[1]) this.EnterPhase(3);
	}

	async Begin(intro, music) {
		this.Face(this.ctx.Player().pos);
		const c = this.Center();
		const p = this.ctx.Player().pos;
		this.ctx.LookAt(c, { x: (c.x + p.x) / 2 + 2, y: c.y + 3, z: (c.z + p.z) / 2 });
		await this.ctx.Talk(intro);
		this.ctx.ReleaseCamera();
		PlayMusic(music);
		Sfx("sfx.bossLaugh");
		this.Bar();
		this.state = this.firstState;
		this.timer = 1;
	}

	async Die() {
		this.state = "dead";
		const at = { ...this.pos };
		this.Look(null, null);
		DefeatBoss();
		this.ctx.Boss(null);
		this.ctx.SetFlag("bossDown");
		this.ctx.Victory();
		this.ctx.Jingle("jgl.victory");
		await this.OnDefeat(at);
		this.ctx.RestoreMusic();
	}
}

// ── The Unstoppable Shitty Plunger: only hurtable while stuck after a slam ─

export class PlungerBoss extends BossBase {
	constructor(ctx, id, arena, minions) {
		super(ctx, id, "boss.plunger", 1.9, 7, arena);
		this.minions = minions;
		this.phaseAt = [0.6, 0.3];
		this.firstState = "stalk";
		this.leapsLeft = 1;
		this.deflectTimer = 0;
		this.ring = null;
	}

	TakeHit(amount) {
		if (this.state === "dead" || this.state === "idle") return;
		if (this.state !== "stuck") {
			Burst("spark", this.Center(), 8);
			Sfx("sfx.denied");
			if (this.deflectTimer <= 0) {
				this.ctx.Toast(T("toast.deflect"));
				this.deflectTimer = 2.5;
			}
			return;
		}
		this.Damage(amount);
	}

	EnterPhase(phase) {
		this.phase = phase;
		this.ctx.Talk(phase === 2 ? "boss.plunger.phase2" : "boss.plunger.phase3");
	}

	// A Flush Quake pins the Plunger in place: stuck, and hurtable.
	Stagger(seconds) {
		if (this.state !== "stalk" && this.state !== "stuck") return;
		this.state = "stuck";
		this.timer = Math.max(this.timer, seconds);
	}

	Summon() {
		if (this.phase < 2) return;
		const sleeping = this.minions.filter((id) => !this.ctx.Gone(id) && !this.ctx.runtime.revealed.has(id));
		const awake = this.ctx.Alive(this.minions.filter((id) => this.ctx.runtime.revealed.has(id)));
		for (const id of sleeping.slice(0, Math.max(0, 3 - awake))) {
			const angle = Math.random() * Math.PI * 2;
			const [cx, cy, cz] = this.arena.center;
			this.ctx.RevealAt(id, { x: cx + Math.cos(angle) * 12, y: cy + 0.5, z: cz + Math.sin(angle) * 12 });
		}
	}

	Update(dt, player) {
		if (this.state === "idle" || this.state === "dead") return;
		this.timer -= dt;
		this.deflectTimer -= dt;
		if (this.ring) this.UpdateRing(dt, player);
		this.Look(this.state === "stalk" ? "walk" : this.state, { stuck: "weak", leap: "danger" }[this.state] ?? null);
		if (this.state === "stalk") {
			this.Face(player.pos);
			this.Step(player.pos, 2.6 + this.phase * 0.8, dt);
			this.Contact(player, 20, dt);
			if (this.timer <= 0) this.StartLeap(player);
		} else if (this.state === "leap") {
			const t = Clamp(1 - this.timer / this.leapTime, 0, 1);
			const x = this.from.x + (this.to.x - this.from.x) * t;
			const z = this.from.z + (this.to.z - this.from.z) * t;
			this.Move({ x, y: this.floor + Math.sin(t * Math.PI) * 6, z });
			if (this.timer <= 0) this.Land(player);
		} else if (this.state === "stuck") {
			Jail.Spin(this.id, { x: Math.sin(this.timer * 20) * 0.05, y: this.yaw, z: Math.cos(this.timer * 17) * 0.05 });
			if (this.timer <= 0) {
				Jail.Turn(this.id, this.yaw);
				this.state = "stalk";
				this.timer = 3 - this.phase * 0.5;
			}
		}
	}

	StartLeap(player) {
		this.state = "leap";
		this.leapTime = 1.0;
		this.timer = this.leapTime;
		this.from = { ...this.pos };
		this.to = this.Clamp({ x: player.pos.x, y: this.floor, z: player.pos.z });
		Sfx("sfx.jump");
	}

	Land(player) {
		this.Move({ x: this.to.x, y: this.floor, z: this.to.z });
		Sfx("sfx.plungerSlam");
		Shake(0.7);
		Burst("dddSplat", { x: this.pos.x, y: this.floor + 0.3, z: this.pos.z }, 40);
		Burst("pebbles", { x: this.pos.x, y: this.floor + 4, z: this.pos.z }, 20);
		if (FlatDist(this.pos, player.pos) < 3.2 && player.pos.y < this.floor + 2) this.ctx.HurtPlayer(26, this.pos);
		this.StartRing();
		this.leapsLeft -= 1;
		if (this.phase === 3 && this.leapsLeft > 0) {
			this.state = "stalk";
			this.timer = 0.4;
			return;
		}
		this.leapsLeft = this.phase === 3 ? 2 : 1;
		this.state = "stuck";
		this.timer = this.phase === 3 ? 2.1 : 2.7;
		this.Summon();
	}

	StartRing() {
		if (this.ring) Give("ring", this.ring.id);
		const id = Take("ring");
		Jail.Place(id, { x: this.pos.x, y: this.floor + 0.15, z: this.pos.z });
		this.ring = { id, radius: 1, hit: false };
	}

	UpdateRing(dt, player) {
		const ring = this.ring;
		ring.radius += dt * 11;
		Jail.Size(ring.id, { x: ring.radius, y: 1, z: ring.radius });
		const distance = FlatDist(player.pos, Jail.Pos(ring.id));
		if (!ring.hit && Math.abs(distance - ring.radius) < 0.9 && player.pos.y < this.floor + 0.9) {
			ring.hit = true;
			this.ctx.HurtPlayer(16, Jail.Pos(ring.id));
		}
		if (ring.radius > 15) {
			Give("ring", ring.id);
			this.ring = null;
		}
	}

	async OnDefeat(at) {
		if (this.ring) Give("ring", this.ring.id);
		this.ring = null;
		this.ctx.progress.bosses.plunger = true;
		await this.ctx.Talk("boss.plunger.defeat");
		this.ctx.RevealAt("drainKey", { x: at.x, y: this.floor, z: at.z });
		this.ctx.Save();
	}
}

// ── Scarry EarWax: wax volleys, a Q-tip swipe, and waxling summons ───────

export class EarwaxBoss extends BossBase {
	constructor(ctx, id, arena, minions) {
		super(ctx, id, "boss.earwax", 1.8, 4, arena);
		this.minions = minions;
		this.phaseAt = [0.5, 0.2];
		this.firstState = "approach";
		this.volleyTimer = 2;
		this.swipeCooldown = 2;
	}

	TakeHit(amount) {
		if (this.state === "dead" || this.state === "idle") return;
		this.Damage(amount);
	}

	EnterPhase(phase) {
		this.phase = phase;
		if (phase === 2) this.ctx.Talk("boss.earwax.phase2");
		const [cx, cy, cz] = this.arena.center;
		const batch = this.minions.filter((id) => !this.ctx.runtime.revealed.has(id)).slice(0, 3);
		batch.forEach((id, i) => {
			const angle = (i / 3) * Math.PI * 2;
			this.ctx.RevealAt(id, { x: cx + Math.cos(angle) * 9, y: cy + 0.5, z: cz + Math.sin(angle) * 9 });
		});
	}

	Update(dt, player) {
		if (this.state === "idle" || this.state === "dead") return;
		this.timer -= dt;
		this.volleyTimer -= dt;
		this.swipeCooldown -= dt;
		if (this.Reeling(dt)) return;
		this.Look(this.state === "windup" ? "windup" : "walk", this.state === "windup" ? "danger" : null);
		this.Contact(player, 18, dt);
		if (this.state === "approach") {
			this.Face(player.pos);
			if (FlatDist(this.pos, player.pos) > 4) this.Step(player.pos, 1.6, dt);
			if (this.volleyTimer <= 0) this.Volley(player);
			if (this.swipeCooldown <= 0 && FlatDist(this.pos, player.pos) < 5.5) {
				this.state = "windup";
				this.timer = 0.8;
				Sfx("sfx.bossLaugh");
			}
		} else if (this.state === "windup") {
			const swell = 1 + (0.8 - this.timer) * 0.2;
			Jail.Size(this.id, { x: swell, y: swell, z: swell });
			if (this.timer <= 0) {
				Jail.Size(this.id, { x: 1, y: 1, z: 1 });
				Sfx("sfx.dordPound");
				Shake(0.5);
				Burst("dddWax", { x: this.pos.x, y: this.floor + 0.4, z: this.pos.z }, 40);
				if (FlatDist(this.pos, player.pos) < 5.5) this.ctx.HurtPlayer(22, this.pos);
				this.state = "approach";
				this.swipeCooldown = 3;
			}
		}
	}

	Volley(player) {
		this.volleyTimer = this.phase >= 2 ? 1.8 : 2.4;
		const count = this.phase >= 2 ? 5 : 3;
		const from = { x: this.pos.x, y: this.floor + 3.5, z: this.pos.z };
		for (let i = 0; i < count; i++) {
			const offset = (i - (count - 1) / 2) * 2.2;
			const to = { x: player.pos.x + offset * Math.cos(this.yaw), y: player.pos.y, z: player.pos.z - offset * Math.sin(this.yaw) };
			Lob("waxBall", from, to, 1.1 + i * 0.05, 14, 1.4);
		}
		Sfx("sfx.splat");
	}

	async OnDefeat(at) {
		this.ctx.progress.bosses.earwax = true;
		await this.ctx.Talk("boss.earwax.defeat");
		this.ctx.RevealAt("waxSeal", { x: at.x, y: this.floor, z: at.z });
		this.ctx.Save();
	}
}

// ── Mr Shitty: circling lobs, a top-hat charge, then poop rain ───────────

export class ShittyBoss extends BossBase {
	constructor(ctx, id, arena, minions) {
		super(ctx, id, "boss.shitty", 2.4, 7.5, arena);
		this.minions = minions;
		this.phaseAt = [0.66, 0.33];
		this.firstState = "circle";
		this.angle = Math.PI / 2;
		this.lobTimer = 2;
		this.chargeTimer = 5;
		this.rainTimer = 3;
		this.rain = [];
	}

	TakeHit(amount) {
		if (this.state === "dead" || this.state === "idle") return;
		this.Damage(amount);
	}

	// Phase 3: he swells up and his top hat flies off.
	Resume() {
		if (this.phase < 3) return;
		Jail.Size(this.id, { x: 1.3, y: 1.3, z: 1.3 });
		this.radius = 3.1;
		this.height = 9.5;
		KnockHat(this.id);
	}

	EnterPhase(phase) {
		this.phase = phase;
		this.ctx.Talk(phase === 2 ? "boss.shitty.phase2" : "boss.shitty.phase3");
		Sfx("sfx.bossLaugh");
		if (phase === 2) {
			const [cx, cy, cz] = this.arena.center;
			this.minions.slice(0, 3).forEach((id, i) => {
				const angle = (i / 3) * Math.PI * 2 + 0.5;
				this.ctx.RevealAt(id, { x: cx + Math.cos(angle) * 8, y: cy + 0.5, z: cz + Math.sin(angle) * 8 });
			});
		} else {
			this.Resume();
			Burst("dddConfetti", { x: this.pos.x, y: this.floor + this.height, z: this.pos.z }, 30);
			const [cx, cy, cz] = this.arena.center;
			this.minions.slice(3, 6).forEach((id, i) => {
				const angle = (i / 3) * Math.PI * 2;
				this.ctx.RevealAt(id, { x: cx + Math.cos(angle) * 8, y: cy + 0.5, z: cz + Math.sin(angle) * 8 });
			});
		}
	}

	Update(dt, player) {
		if (this.state === "idle" || this.state === "dead") return;
		this.timer -= dt;
		this.lobTimer -= dt;
		this.chargeTimer -= dt;
		this.rainTimer -= dt;
		this.UpdateRain(dt, player);
		if (this.Reeling(dt)) return;
		this.Look(this.state === "circle" ? "walk" : this.state, this.state === "circle" ? null : "danger");
		if (this.state === "circle") {
			const [cx, , cz] = this.arena.center;
			this.angle += dt * (0.25 + this.phase * 0.08);
			const r = this.arena.radius * 0.62;
			this.Step({ x: cx + Math.cos(this.angle) * r, z: cz + Math.sin(this.angle) * r }, 5, dt);
			this.Face(player.pos);
			this.Contact(player, 18, dt);
			if (this.lobTimer <= 0) this.Throw(player);
			if (this.phase >= 2 && this.chargeTimer <= 0) {
				this.state = "windup";
				this.timer = 0.9;
				Sfx("sfx.bossLaugh");
			}
			if (this.phase === 3 && this.rainTimer <= 0) this.StartRain(player);
		} else if (this.state === "windup") {
			Jail.Turn(this.id, this.yaw + (0.9 - this.timer) * 20);
			if (this.timer <= 0) {
				this.state = "charge";
				this.timer = 1.1;
				const dx = player.pos.x - this.pos.x;
				const dz = player.pos.z - this.pos.z;
				const length = Math.hypot(dx, dz) || 1;
				this.dash = { x: dx / length, z: dz / length };
				this.Face(player.pos);
				Shake(0.3);
			}
		} else if (this.state === "charge") {
			const speed = 17;
			const next = this.Clamp({ x: this.pos.x + this.dash.x * speed * dt, y: this.floor, z: this.pos.z + this.dash.z * speed * dt });
			const blocked = Dist(next, this.pos) < speed * dt * 0.5;
			this.Move(next);
			Burst("dddSplat", { x: this.pos.x, y: this.floor + 0.3, z: this.pos.z }, 4);
			this.Contact(player, 26, dt);
			if (this.timer <= 0 || blocked) {
				this.state = "circle";
				this.chargeTimer = this.phase === 3 ? 4 : 5.5;
				this.angle = Math.atan2(this.pos.z - this.arena.center[2], this.pos.x - this.arena.center[0]);
			}
		}
	}

	Throw(player) {
		this.lobTimer = this.phase === 1 ? 2 : 1.6;
		const from = { x: this.pos.x, y: this.floor + this.height * 0.8, z: this.pos.z };
		const spread = this.phase === 1 ? [0] : [-2.5, 0, 2.5];
		for (const offset of spread) {
			Lob("poopBall", from, { x: player.pos.x + offset, y: player.pos.y, z: player.pos.z + offset * 0.5 }, 1.1, 16, 1.6);
		}
		Sfx("sfx.splat");
	}

	StartRain(player) {
		this.rainTimer = 2.2;
		for (let i = 0; i < 4; i++) {
			const marker = Take("marker");
			if (!marker) return;
			const angle = Math.random() * Math.PI * 2;
			const distance = i === 0 ? 0 : 2 + Math.random() * 4;
			const spot = this.Clamp({ x: player.pos.x + Math.cos(angle) * distance, y: this.floor, z: player.pos.z + Math.sin(angle) * distance });
			Jail.Place(marker, { x: spot.x, y: this.floor + 0.02, z: spot.z });
			this.rain.push({ marker, spot, timer: 1.1 });
		}
	}

	UpdateRain(dt, player) {
		for (const drop of [...this.rain]) {
			drop.timer -= dt;
			if (drop.timer > 0) continue;
			Give("marker", drop.marker);
			Lob("poopBall", { x: drop.spot.x, y: this.floor + 9, z: drop.spot.z }, { x: drop.spot.x, y: this.floor, z: drop.spot.z }, 0.45, 18, 1.7);
			this.rain.splice(this.rain.indexOf(drop), 1);
		}
	}

	async OnDefeat() {
		for (const drop of this.rain) Give("marker", drop.marker);
		this.rain = [];
		this.ctx.progress.bosses.shitty = true;
		this.ctx.Save();
		await this.ctx.Talk("boss.shitty.defeat");
		this.ctx.Finish();
	}
}
