// What makes a fight feel like one: the three skills and Heaven Splash, the momentum gauge that
// pays for it, streaks, the short freeze when something bursts, and the bleach that spiders and
// the later Kings throw at the drop.
//   Q  Ink Dragon     flies in a line from the drop, painting a broad stroke through everything
//   E  Thunder Blot   a bolt of ink at the pointer: a big blot, heavy on bookworms, cracks shells
//   R  Ink Rain       for a few seconds ink falls on blank paper and on bookworms all over the painting
//   Space  Heaven Splash   a ring of ink bursts out of the drop (needs a full momentum gauge)
// The numbers are MR.SKILLS in config.js; levels are bought in the studio (meta.js).
window.MR = window.MR || {};

(function () {
  const F = MR.FIELD, W = MR.W, E = MR.ent, Ink = MR.Ink;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const KEYED = ['dragon', 'thunder', 'rain'];
  const live = (w) => w.state !== 'flee' && w.state !== 'warn';

  // At the start of every painting.
  function reset(G) {
    const lv = {}, at = {};
    for (const id in MR.SKILLS) { lv[id] = MR.meta.skillLevel(id); at[id] = lv[id] ? MR.SKILLS[id].at(lv[id]) : null; }
    G.sk = { lv, at, cd: { dragon: 0, thunder: 0, rain: 0 }, nudge: {}, fx: [] };
    G.shots = [];
    G.streak = { n: 0, t: 0, pop: 0 };
    G.callout = null; G.flash = 0; G.hitstop = 0; G.slowmo = 0; G.momentumPop = 0;
  }

  function momentum(G, n) {
    if (!G.sk || !G.sk.lv.storm || G.mode !== 'play') return;
    const was = G.momentum;
    G.momentum = Math.min(100, G.momentum + n * G.stats.momentum);
    if (was < 100 && G.momentum >= 100) {
      G.momentumPop = 1; MR.audio.play('ready');
      E.floatText(G.player.x, G.player.y - 72, MR.t('stormReady'), '#a62c22', 24);
    }
  }

  // A bookworm was driven off by the player: the streak grows, momentum and ink jade come in.
  function onKill(G, w) {
    const S = G.streak, M = MR.MOMENTUM;
    S.n++; S.t = MR.STREAK.window; S.pop = 1;
    G.bestStreak = Math.max(G.bestStreak || 0, S.n);
    momentum(G, M.kill * (w.elite ? 2 : 1) + M.streak * Math.min(S.n, 10));
    const bonus = Math.min(MR.JADE.streakMax, Math.floor(S.n / MR.JADE.streakEvery));
    G.gain((w.def.jade || 1) * (w.elite ? MR.ELITE.jade : 1) * (w.young ? 0.5 : 1) + bonus, w.x, w.y);
    G.hitstop = Math.max(G.hitstop, w.elite || w.def.burst > 100 ? 0.07 : 0.03);
    for (const [n, key] of MR.STREAK.words) if (S.n === n) { G.callout = { text: MR.t(key), t: 0, small: true }; MR.audio.play('streak', { n }); }
    MR.meta.judge(G, 'kill');
  }
  function onCrack(G) {
    momentum(G, MR.MOMENTUM.crack);
    G.hitstop = Math.max(G.hitstop, 0.05);
    MR.meta.judge(G, 'crack');
  }

  // A glob of bleach thrown from (x, y) that lands at (tx, ty) after `time` seconds.
  function shoot(G, x, y, tx, ty, r, time) {
    if (!G.shots || G.mode !== 'play') return;
    G.shots.push({ sx: x, sy: y, x, y, tx: clamp(tx, 20, F.w - 20), ty: clamp(ty, 20, F.h - 20), r, t: 0, dur: time * (G.diff.calm ? 1.3 : 1) });
    MR.audio.play('spit');
  }

  // A skill touches a bookworm: shells crack, the rest is plain damage with its number shown.
  function strike(G, w, dmg, fromX, fromY, knock) {
    if (w.shell) E.crackShell(G, w, fromX, fromY);
    dmg *= G.stats.skillPower;
    E.floatText(w.x, w.y - w.r - 10, '-' + Math.round(dmg), '#c4392c', 22);
    return E.hitWorm(G, w, dmg, fromX, fromY, knock);
  }

  // ------------------------------------------------------------------ casting
  function refuse(G, id, why) {
    G.sk.nudge[id] = 0.3;
    MR.audio.play('dashNotReady');
    if (why && !(G.sk.sayT > 0)) { G.sk.sayT = 1.6; E.floatText(G.player.x, G.player.y - 60, MR.t(why), '#5a4e44'); }
  }
  function tryCast(G, id) {
    const sk = G.sk, p = G.player;
    if (!sk.lv[id]) return refuse(G, id, 'skillLocked');
    if (id === 'storm') { if (G.momentum < 100) return refuse(G, id, 'stormNotReady'); return castStorm(G); }
    if (sk.cd[id] > 0) return refuse(G, id);
    const a = sk.at[id];
    sk.cd[id] = a.cd;
    if (id === 'dragon') {
      const aim = p.aim, far = Math.hypot(aim.mx - p.x, aim.my - p.y) > 12;
      let dx = far ? aim.dx : p.lastDir.x, dy = far ? aim.dy : p.lastDir.y;
      const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
      sk.fx.push({ kind: 'dragon', x: p.x, y: p.y, dx, dy, left: a.len, r: a.r, acc: 0, t: 0, hit: new Set(), n: 0, king: false, trail: [{ x: p.x, y: p.y }] });
      E.ring(p.x, p.y, 70, 0.4); G.shake = Math.max(G.shake, 7);
      MR.audio.play('dragon');
    } else if (id === 'thunder') {
      const m = MR.input.mouse;
      sk.fx.push({ kind: 'thunder', x: clamp(m.x - F.x, 10, F.w - 10), y: clamp(m.y - F.y, 10, F.h - 10), t: 0, r: a.r, boom: false });
      MR.audio.play('thunderCast');
    } else if (id === 'rain') {
      sk.fx.push({ kind: 'rain', t: 0, dur: a.dur, acc: 0, drops: [] });
      MR.audio.play('rain');
    }
  }
  function castStorm(G) {
    const a = G.sk.at.storm, p = G.player;
    G.momentum = 0;
    G.sk.fx.push({ kind: 'storm', x: p.x, y: p.y, t: 0, R: a.r, rings: 0, hit: new Set(), kills: 0, king: false });
    G.paint(p.x, p.y, 84, { dark: 0.5, time: 0.5 });
    G.slowmo = 0.28; p.invuln = Math.max(p.invuln, 1.3);
    G.shake = 16; G.flash = 0.55;
    G.callout = { text: MR.t('skill_storm'), t: 0 };
    MR.meta.stat.storms++;
    MR.audio.play('storm');
  }

  // ------------------------------------------------------------------ per frame
  const DELAY = 0.36, GLOW = 0.42; // a thunder blot: how long the mark shows before the bolt, and how long the bolt lingers
  const SPREAD = 0.5;              // seconds Heaven Splash takes to reach its full size
  const RAIN_RATE = 8;            // drops of Ink Rain per second

  function updateFx(G, f, dt) {
    const sk = G.sk, power = G.stats.skillPower;
    f.t += dt;
    if (f.kind === 'dragon') {
      const a = sk.at.dragon, step = 1150 * dt;
      f.x += f.dx * step; f.y += f.dy * step; f.left -= step; f.acc += step;
      const last = f.trail[f.trail.length - 1];
      if (Math.hypot(f.x - last.x, f.y - last.y) > 20) { f.trail.push({ x: f.x, y: f.y }); if (f.trail.length > 16) f.trail.shift(); }
      const inside = f.x > -f.r && f.x < F.w + f.r && f.y > -f.r && f.y < F.h + f.r;
      const pr = f.r * 0.5; // the stroke it paints is narrower than what it hits
      if (f.acc >= pr * 0.9 && inside) {
        f.acc = 0;
        G.paint(clamp(f.x, 0, F.w), clamp(f.y, 0, F.h), pr * rand(0.9, 1.1), { dark: 0.55, time: 0.5 });
        G.touchWash(f.x, f.y, f.x - f.dx * f.r, f.y - f.dy * f.r);
        E.puff(f.x, f.y, 3, { v0: 60, v1: 220, size: 1.2 });
      }
      for (const w of G.worms) {
        if (!live(w) || f.hit.has(w) || Math.hypot(w.x - f.x, w.y - f.y) > f.r + w.r) continue;
        f.hit.add(w); f.n++;
        strike(G, w, a.dmg, f.x - f.dx * 40, f.y - f.dy * 40, 30);
        G.shake = Math.max(G.shake, 5);
      }
      if (G.king && !f.king && MR.king.skillHit(G, f.x, f.y, f.r, a.king * power)) f.king = true;
      if (f.left <= 0 || !inside) { f.dead = true; E.puff(f.x, f.y, 12, { v0: 80, v1: 300, size: 1.3 }); MR.meta.judge(G, 'dragon', f.n); }
    } else if (f.kind === 'thunder') {
      const a = sk.at.thunder;
      if (!f.boom && f.t >= DELAY) {
        f.boom = true;
        G.paint(f.x, f.y, f.r * 0.8, { time: 0.7, dark: 0.5 }); // it hits wider than it paints
        const off = rand(0, 6.283);
        for (let i = 0; i < 6; i++) { const b = off + i / 6 * 6.283; G.paint(clamp(f.x + Math.cos(b) * f.r * 0.66, 0, F.w), clamp(f.y + Math.sin(b) * f.r * 0.66, 0, F.h), f.r * 0.3, { dark: 0.4 }); }
        G.touchWash(f.x, f.y);
        for (const w of G.worms) {
          if (!live(w) || Math.hypot(w.x - f.x, w.y - f.y) > f.r + w.r) continue;
          strike(G, w, a.dmg, f.x, f.y, 40);
          w.slow = Math.max(w.slow, a.stun);
        }
        if (G.king) MR.king.skillHit(G, f.x, f.y, f.r * 0.9, a.king * power);
        for (const s of G.shots) if (Math.hypot(s.tx - f.x, s.ty - f.y) < f.r + s.r) { s.done = true; E.puff(s.x, s.y, 5, { kind: 'bleach' }); }
        E.puff(f.x, f.y, 28, { v0: 100, v1: 420, size: 1.5 }); E.ring(f.x, f.y, f.r * 1.25, 0.5);
        G.shake = Math.max(G.shake, 13); G.flash = Math.max(G.flash, 0.4); G.hitstop = Math.max(G.hitstop, 0.06);
        MR.audio.play('thunder');
      }
      if (f.t > DELAY + GLOW) f.dead = true;
    } else if (f.kind === 'rain') {
      const a = sk.at.rain;
      if (f.t < f.dur) {
        f.acc += dt * RAIN_RATE;
        while (f.acc >= 1) {
          f.acc -= 1;
          let x = 0, y = 0;
          const marks = G.worms.filter((w) => live(w) && !w.shell);
          if (marks.length && Math.random() < 0.4) { const w = marks[(Math.random() * marks.length) | 0]; x = w.x + rand(-14, 14); y = w.y + rand(-14, 14); }
          else for (let i = 0; i < 8; i++) { x = rand(20, F.w - 20); y = rand(20, F.h - 20); if (!Ink.covered(x, y)) break; } // blank paper first
          f.drops.push({ x: clamp(x, 4, F.w - 4), y: clamp(y, 4, F.h - 4), t: 0, dur: 0.2 });
        }
      }
      for (const d of f.drops) {
        d.t += dt;
        if (d.t < d.dur) continue;
        d.done = true;
        G.paint(d.x, d.y, a.r * rand(0.85, 1.2), { dark: 0.45 });
        G.touchWash(d.x, d.y);
        E.puff(d.x, d.y, 2, { v0: 20, v1: 90, size: 0.8 });
        MR.audio.play('blot');
        for (const w of G.worms) if (live(w) && !w.shell && Math.hypot(w.x - d.x, w.y - d.y) < w.r + a.r * 0.8) E.hitWorm(G, w, a.dmg * power, d.x, d.y - 30, 2);
        if (G.king) MR.king.inkHit(G, MR.king.partAt(G, d.x, d.y, a.r * 0.5), a.king * power);
      }
      f.drops = f.drops.filter((d) => !d.done);
      if (f.t >= f.dur && !f.drops.length) f.dead = true;
    } else if (f.kind === 'storm') {
      const a = sk.at.storm, k = Math.min(1, f.t / SPREAD), rad = f.rad = f.R * (1 - (1 - k) * (1 - k));
      while ((f.rings + 1) * 58 <= rad) { // the ring lays a circle of blots every 58 pixels as it passes
        f.rings++;
        const rr = f.rings * 58, n = Math.max(6, Math.round(6.283 * rr / 88)), off = rand(0, 6.283);
        for (let i = 0; i < n; i++) {
          const b = off + i / n * 6.283, x = f.x + Math.cos(b) * rr, y = f.y + Math.sin(b) * rr;
          if (x < -30 || x > F.w + 30 || y < -30 || y > F.h + 30) continue;
          G.paint(clamp(x, 0, F.w), clamp(y, 0, F.h), 60 * rand(0.9, 1.15), { dark: 0.3, time: 0.5 });
        }
      }
      for (const w of G.worms) {
        if (!live(w) || f.hit.has(w) || Math.hypot(w.x - f.x, w.y - f.y) > rad + w.r) continue;
        f.hit.add(w);
        if (strike(G, w, a.dmg, f.x, f.y, 70)) f.kills++;
      }
      if (G.king && !f.king && MR.king.skillHit(G, f.x, f.y, rad, a.king * power)) f.king = true;
      for (const s of G.shots) if (Math.hypot(s.tx - f.x, s.ty - f.y) < rad) { s.done = true; E.puff(s.x, s.y, 5, { kind: 'bleach' }); }
      const wash = G.finishWash && G.finishWash.target;
      if (wash && Math.hypot(wash.x - f.x, wash.y - f.y) < rad) G.touchWash(wash.x, wash.y);
      if (f.t > SPREAD + 0.25) { f.dead = true; MR.meta.judge(G, 'storm', f.kills); }
    }
  }

  function update(G, dt) {
    const S = G.streak, sk = G.sk, p = G.player;
    if (S.n > 0 && (S.t -= dt) <= 0) S.n = 0;
    S.pop = Math.max(0, S.pop - dt * 4);
    sk.sayT = Math.max(0, (sk.sayT || 0) - dt);
    for (const id of KEYED) sk.cd[id] = Math.max(0, sk.cd[id] - dt);
    if (G.canAct && p.stun <= 0) {
      for (const id of KEYED) if (MR.input.tapped(MR.SKILLS[id].code)) tryCast(G, id);
      if (MR.input.tapped(MR.SKILLS.storm.code)) tryCast(G, 'storm');
    }
    for (const f of sk.fx) updateFx(G, f, dt);
    sk.fx = sk.fx.filter((f) => !f.dead);
    // bleach in the air: where it lands the paint is gone, and the drop is bitten if it stands there
    for (const s of G.shots) {
      if (s.done) continue;
      s.t += dt;
      const k = Math.min(1, s.t / s.dur);
      s.x = s.sx + (s.tx - s.sx) * k; s.y = s.sy + (s.ty - s.sy) * k;
      if (k < 1) continue;
      s.done = true;
      const cells = Ink.erase(s.tx, s.ty, s.r);
      G.eatenCells += cells; G.lostCells += cells;
      E.puff(s.tx, s.ty, 10, { kind: 'bleach', v0: 40, v1: 220 }); E.ring(s.tx, s.ty, s.r, 0.35, '#7a5a1e');
      MR.audio.play('splat');
      if (p.invuln <= 0 && p.dashT <= 0 && G.canAct && Math.hypot(p.x - s.tx, p.y - s.ty) < s.r * 0.8 + 10) G.bite({ x: s.tx, y: s.ty });
    }
    G.shots = G.shots.filter((s) => !s.done);
  }
  // Runs on the real clock (not slowed by a freeze): the things that only fade.
  function tick(G, dt) {
    G.flash = Math.max(0, (G.flash || 0) - dt * 2.4);
    G.momentumPop = Math.max(0, (G.momentumPop || 0) - dt * 1.6);
    G.jadePop = Math.max(0, (G.jadePop || 0) - dt * 4);
    if (G.callout && (G.callout.t += dt) > 1.4) G.callout = null;
    if (G.sk) for (const id in G.sk.nudge) G.sk.nudge[id] = Math.max(0, G.sk.nudge[id] - dt);
  }

  // ------------------------------------------------------------------ drawing (field coordinates)
  function stamp(ctx, i, x, y, r, a) {
    const s = (r * 2) / 128 / 0.78;
    ctx.globalAlpha = a;
    ctx.drawImage(Ink.stamp(i), x - 64 * s, y - 64 * s, 128 * s, 128 * s);
  }

  // Under the bookworms: where things are about to land.
  function drawUnder(ctx, G) {
    if (!G.sk) return;
    const c = MR.ui.clock();
    for (const s of G.shots) {
      const k = s.t / s.dur;
      ctx.fillStyle = 'rgba(166,44,34,' + (0.08 + 0.18 * k) + ')';
      ctx.beginPath(); ctx.arc(s.tx, s.ty, s.r, 0, 6.3); ctx.fill();
      ctx.strokeStyle = 'rgba(166,44,34,0.8)'; ctx.lineWidth = 2.5; ctx.setLineDash([8, 7]); ctx.lineDashOffset = -c * 40;
      ctx.beginPath(); ctx.arc(s.tx, s.ty, s.r, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(166,44,34,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s.tx, s.ty, Math.max(2, s.r * (1 - k)), 0, 6.3); ctx.stroke();
    }
    for (const f of G.sk.fx) {
      if (f.kind !== 'thunder' || f.boom) continue;
      const k = f.t / DELAY;
      ctx.strokeStyle = 'rgba(27,23,20,0.75)'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.lineDashOffset = c * 80;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.3); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(166,44,34,0.85)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1.7 - 0.7 * k), 0, 6.3); ctx.stroke();
      ctx.fillStyle = 'rgba(27,23,20,' + 0.12 * k + ')'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.3); ctx.fill();
    }
  }

  function drawDragon(ctx, f) {
    const pts = f.trail.concat([{ x: f.x, y: f.y }]), n = pts.length, nx = -f.dy, ny = f.dx;
    ctx.save();
    for (let i = 0; i < n - 1; i++) { // the body: blots that grow toward the head and sway
      const k = i / Math.max(1, n - 1), wave = Math.sin(i * 0.9 - f.t * 26) * f.r * 0.34 * (1 - k * 0.4);
      stamp(ctx, i, pts[i].x + nx * wave, pts[i].y + ny * wave, f.r * (0.3 + 0.6 * k), 0.9);
    }
    stamp(ctx, 2, f.x, f.y, f.r * 1.05, 0.96);
    ctx.globalAlpha = 1;
    ctx.translate(f.x, f.y); ctx.rotate(Math.atan2(f.dy, f.dx));
    const r = f.r;
    ctx.strokeStyle = '#1b1714'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(3, r * 0.1);
    for (const sgn of [-1, 1]) { // horns and whiskers
      ctx.beginPath(); ctx.moveTo(-r * 0.1, sgn * r * 0.5); ctx.quadraticCurveTo(-r * 0.7, sgn * r * 1.0, -r * 1.25, sgn * r * 0.75); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.7, sgn * r * 0.3); ctx.quadraticCurveTo(r * 0.9, sgn * r * 1.2, -r * 0.2 + Math.sin(f.t * 30) * 6, sgn * r * 1.5); ctx.stroke();
    }
    for (const sgn of [-1, 1]) { // eyes
      ctx.fillStyle = '#fbf6e8'; ctx.beginPath(); ctx.ellipse(r * 0.3, sgn * r * 0.36, r * 0.2, r * 0.14, sgn * 0.5, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#a62c22'; ctx.beginPath(); ctx.arc(r * 0.36, sgn * r * 0.36, r * 0.08, 0, 6.3); ctx.fill();
    }
    ctx.restore();
  }

  // Over the bookworms and the drop: what is in the air.
  function drawOver(ctx, G) {
    if (!G.sk) return;
    for (const s of G.shots) { // a glob of bleach, pale against the ink
      const k = s.t / s.dur, lift = Math.sin(k * Math.PI) * 70;
      ctx.fillStyle = 'rgba(20,16,12,0.2)'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 6, 9, 4, 0, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#f6f0dc'; ctx.strokeStyle = '#7a5a1e'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(s.x, s.y - lift, 10, 0, 6.3); ctx.fill(); ctx.stroke();
    }
    for (const f of G.sk.fx) {
      if (f.kind === 'dragon') drawDragon(ctx, f);
      else if (f.kind === 'thunder' && f.boom) {
        const q = clamp((f.t - DELAY) / GLOW, 0, 1);
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const bolt = () => { // a jagged stroke from above the painting down to the mark
          ctx.beginPath(); ctx.moveTo(f.x + 60, -30);
          for (let i = 1; i < 8; i++) ctx.lineTo(f.x + 60 * (1 - i / 8) + rand(-26, 26), -30 + (f.y + 30) * i / 8);
          ctx.lineTo(f.x, f.y);
        };
        bolt();
        ctx.strokeStyle = 'rgba(250,244,226,' + 0.85 * (1 - q) + ')'; ctx.lineWidth = 20 * (1 - q) + 2; ctx.stroke();
        ctx.strokeStyle = 'rgba(27,23,20,' + (1 - q) + ')'; ctx.lineWidth = 8 * (1 - q) + 1; ctx.stroke();
        ctx.strokeStyle = 'rgba(27,23,20,' + 0.7 * (1 - q) + ')'; ctx.lineWidth = 10 * (1 - q) + 1;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.6 + 0.6 * q), 0, 6.3); ctx.stroke();
        ctx.restore();
      } else if (f.kind === 'rain') {
        const a = Math.min(1, f.t / 0.3) * clamp((f.dur + 0.3 - f.t) / 0.3, 0, 1);
        const g = ctx.createLinearGradient(0, 0, 0, 120); // a bank of cloud along the top of the painting
        g.addColorStop(0, 'rgba(27,23,20,' + 0.42 * a + ')'); g.addColorStop(1, 'rgba(27,23,20,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, F.w, 120);
        ctx.strokeStyle = 'rgba(27,23,20,0.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (const d of f.drops) {
          const k = 1 - d.t / d.dur, hx = d.x + 34 * k, hy = d.y - 280 * k;
          ctx.beginPath(); ctx.moveTo(hx + 6, hy - 46); ctx.lineTo(hx, hy); ctx.stroke();
        }
      } else if (f.kind === 'storm') {
        const k = Math.min(1, f.t / SPREAD), fade = clamp(1 - (f.t - SPREAD) / 0.25, 0, 1), rad = f.rad || 0;
        ctx.save(); ctx.translate(f.x, f.y);
        ctx.strokeStyle = 'rgba(250,244,226,' + 0.7 * fade + ')'; ctx.lineWidth = 46 * (1 - k) + 10;
        ctx.beginPath(); ctx.arc(0, 0, rad + 8, 0, 6.3); ctx.stroke();
        ctx.strokeStyle = 'rgba(27,23,20,' + 0.95 * fade + ')'; ctx.lineWidth = 30 * (1 - k) + 6;
        ctx.beginPath(); ctx.arc(0, 0, rad, 0, 6.3); ctx.stroke();
        ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(27,23,20,' + 0.8 * fade + ')';
        for (let i = 0; i < 18; i++) { // flecks thrown ahead of the ring
          const b = i / 18 * 6.283 + f.t * 2;
          ctx.beginPath(); ctx.moveTo(Math.cos(b) * (rad + 14), Math.sin(b) * (rad + 14)); ctx.lineTo(Math.cos(b) * (rad + 34 + (i % 3) * 14), Math.sin(b) * (rad + 34 + (i % 3) * 14)); ctx.stroke();
        }
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ drawing (screen coordinates)
  const PAPER = '#f1e8d2', INK = '#1b1714', RED = '#a62c22', RED_HI = '#c4392c', GOLD = '#b08a4a';

  // One skill tile: a character on a paper square, greyed while it recovers, locked until bought.
  function tile(ctx, x, y, s, glyph, state, k, shakeX) {
    const UI = MR.ui;
    x += shakeX || 0;
    ctx.save();
    UI.roundRect(ctx, x, y, s, s, 7);
    ctx.fillStyle = state === 'ready' ? PAPER : state === 'locked' ? 'rgba(241,232,210,0.08)' : 'rgba(241,232,210,0.3)';
    ctx.fill();
    ctx.strokeStyle = state === 'ready' ? GOLD : 'rgba(241,232,210,0.3)'; ctx.lineWidth = state === 'ready' ? 2.5 : 1.5; ctx.stroke();
    UI.text(ctx, glyph, x + s / 2, y + s / 2 + 2, Math.round(s * 0.7), { brush: true, color: state === 'ready' ? INK : state === 'locked' ? 'rgba(241,232,210,0.28)' : 'rgba(241,232,210,0.75)' });
    if (state === 'wait') { // the share still to wait, as a shade that drains downward
      UI.roundRect(ctx, x, y, s, s, 7); ctx.clip();
      ctx.fillStyle = 'rgba(14,12,10,0.6)'; ctx.fillRect(x, y + s * (1 - k), s, s * k);
    }
    ctx.restore();
  }

  function drawHud(ctx, G) {
    if (!G.sk) return;
    const UI = MR.ui, sk = G.sk, c = UI.clock(), s = 38, lx = 2;
    KEYED.forEach((id, i) => {
      const y = F.y + 150 + i * 66, lv = sk.lv[id], cd = sk.cd[id], nud = sk.nudge[id] > 0 ? Math.sin(c * 60) * 3 : 0;
      tile(ctx, lx, y, s, MR.t('glyph_' + id), !lv ? 'locked' : cd > 0 ? 'wait' : 'ready', lv && cd > 0 ? cd / sk.at[id].cd : 0, nud);
      if (lv && cd > 0) UI.text(ctx, String(Math.ceil(cd)), lx + s / 2, y + s / 2 + 1, 17, { weight: 700, color: PAPER, halo: 'rgba(14,12,10,0.8)', haloW: 4 });
      UI.text(ctx, MR.SKILLS[id].cap, lx + s / 2, y + s + 10, 12, { weight: 700, color: lv ? 'rgba(241,232,210,0.85)' : 'rgba(241,232,210,0.35)' });
    });
    // the momentum gauge fills the right margin from the bottom; full, it is Heaven Splash
    const k = clamp(G.momentum / 100, 0, 1), full = k >= 1, rx = F.x + F.w + 8, bx = rx + 11, bw = 16, by = F.y + 58, bh = 352;
    UI.text(ctx, MR.t('glyph_momentum'), bx + bw / 2, F.y + 30, 26, { brush: true, color: full ? '#ff9a80' : PAPER });
    ctx.fillStyle = 'rgba(241,232,210,0.16)'; UI.roundRect(ctx, bx, by, bw, bh, 8); ctx.fill();
    if (k > 0) {
      ctx.save(); UI.roundRect(ctx, bx, by, bw, bh, 8); ctx.clip();
      ctx.fillStyle = full ? (Math.sin(c * 10) > 0 ? RED_HI : '#e86a4a') : '#e9dfc6';
      ctx.fillRect(bx, by + bh * (1 - k), bw, bh * k);
      ctx.restore();
    }
    if (G.momentumPop > 0 || full) {
      const q = full ? (c * 1.2) % 1 : 1 - G.momentumPop;
      ctx.strokeStyle = 'rgba(232,106,74,' + (1 - q) * 0.8 + ')'; ctx.lineWidth = 3;
      UI.roundRect(ctx, rx - q * 6, by + bh + 14 - q * 6, s + q * 12, s + q * 12, 7 + q * 5); ctx.stroke();
    }
    tile(ctx, rx, by + bh + 14, s, MR.t('glyph_storm'), !sk.lv.storm ? 'locked' : full ? 'ready' : 'wait', 1 - k, sk.nudge.storm > 0 ? Math.sin(c * 60) * 3 : 0);
    UI.text(ctx, MR.t('keySpace'), rx + s / 2, by + bh + 14 + s + 10, 11, { weight: 700, color: full ? '#ff9a80' : 'rgba(241,232,210,0.85)' });

    // the streak, top right of the painting
    const S = G.streak;
    if (S.n >= 2 && G.mode === 'play') {
      const x = F.x + F.w - 26, y = F.y + 50, pop = 1 + S.pop * 0.35;
      ctx.save(); ctx.translate(x, y); ctx.scale(pop, pop);
      UI.text(ctx, '×' + S.n, 0, 0, 58, { align: 'right', brush: true, color: S.n >= 10 ? RED : INK, halo: 'rgba(244,236,214,0.92)', haloW: 9 });
      ctx.restore();
      UI.text(ctx, MR.t('streak'), x, y + 38, 16, { align: 'right', weight: 700, color: '#3a322c', halo: 'rgba(244,236,214,0.92)', haloW: 5 });
      const tk = clamp(S.t / MR.STREAK.window, 0, 1);
      ctx.fillStyle = 'rgba(244,236,214,0.85)'; UI.roundRect(ctx, x - 92, y + 52, 92, 6, 3); ctx.fill();
      ctx.fillStyle = RED; UI.roundRect(ctx, x - 92 * tk, y + 52, Math.max(4, 92 * tk), 6, 3); ctx.fill();
    }
    // a word across the painting: Heaven Splash, a streak worth naming, the King's rage
    const C = G.callout;
    if (C) {
      const zh = MR.lang === 'zh', size = (C.small ? 74 : 132) * (zh ? 1 : 0.62), sc = 1 + Math.max(0, 0.22 - C.t) * 3.2, a = C.t < 0.9 ? 1 : Math.max(0, 1 - (C.t - 0.9) / 0.5);
      ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, F.y + (C.small ? 120 : 170)); ctx.scale(sc, sc); ctx.rotate(-0.04);
      UI.text(ctx, C.text, 0, 0, Math.round(size), { brush: true, color: C.color || RED, halo: 'rgba(244,236,214,0.95)', haloW: 14 });
      ctx.restore();
    }
  }

  MR.skills = { reset, update, tick, momentum, onKill, onCrack, shoot, drawUnder, drawOver, drawHud, DELAY };
})();
