// The rooms outside the fight, each drawn over whatever was on screen when it was opened:
//   studio    spend ink jade: train the base numbers (MR.UPGRADES) and the skills (MR.SKILLS)
//   gallery   every painting there is to collect, volume by volume; click one to see it whole
//   view      one painting, full size
//   seals     the seal book (MR.SEALS)
// and the notes that slide in when a seal is earned. What is owned is asked of MR.meta.
window.MR = window.MR || {};

(function () {
  const F = MR.FIELD, W = MR.W, UI = MR.ui;
  const INK = '#1b1714', PAPER = '#f1e8d2', RED = '#a62c22', GOLD = '#b08a4a', JADE = '#1f7a5c', DIM = '#5a4e44';
  const t = (k, v) => MR.t(k, v);

  // The dark bar across the top: the room's name, a note, the purse, and the way back.
  function top(ctx, title, note, purse) {
    const g = ctx.createLinearGradient(0, 0, 0, 78);
    g.addColorStop(0, 'rgba(22,26,30,0.98)'); g.addColorStop(1, 'rgba(34,40,46,0.96)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 74);
    ctx.fillStyle = GOLD; ctx.fillRect(0, 73, W, 1.5);
    const tw = UI.text(ctx, title, 48, 38, MR.lang === 'zh' ? 36 : 30, { align: 'left', brush: true, color: PAPER });
    if (note) UI.text(ctx, note, 48 + tw + 22, 41, 15, { align: 'left', color: 'rgba(241,232,210,0.72)' });
    if (purse) UI.jade(ctx, 1070, 37, MR.meta.jade, { size: 19, color: '#bfe8d4', align: 'right' });
    if (UI.button(ctx, 'back', 1092, 18, 140, 38, '←  ' + t('back'), { kind: 'hud', font: 16 })) MR.game.closeScreen();
  }

  // A price to press. Returns true when it was pressed and can be paid; `null` means there is nothing left to buy.
  function priceButton(ctx, id, x, y, w, h, price) {
    if (price === null) { UI.text(ctx, t('maxed'), x + w / 2, y + h / 2 + 1, 17, { weight: 700, color: RED }); return false; }
    if (price > MR.meta.jade) { // out of reach: shown flat, and says no when pressed
      const hit = UI.hot(id, x, y, w, h);
      ctx.fillStyle = 'rgba(27,23,20,0.1)'; UI.roundRect(ctx, x, y, w, h, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(27,23,20,0.3)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.globalAlpha = 0.55; UI.jade(ctx, x + w / 2, y + h / 2, price, { size: 17, align: 'center' }); ctx.globalAlpha = 1;
      if (hit.clicked) MR.audio.play('dashNotReady');
      return false;
    }
    const hit = UI.button(ctx, id, x, y, w, h, '', { kind: 'primary' });
    UI.jade(ctx, x + w / 2, y + h / 2, price, { size: 17, color: '#fff3df', align: 'center' });
    return hit;
  }
  function bought(G) { MR.audio.play('buy'); MR.meta.judge(G, 'buy'); }

  // ------------------------------------------------------------------ the studio
  const SHOWN = { dragon: ['cd', 'dmg', 'len'], thunder: ['cd', 'dmg', 'r'], rain: ['cd', 'dur', 'dmg'], storm: ['dmg', 'r'] };
  // the numbers of a skill at its level, and what the next level would make of them
  function statLine(id, n) {
    const k = MR.SKILLS[id], a = k.at(Math.max(1, n)), b = n > 0 && n < k.max ? k.at(n + 1) : null;
    const f = (v) => String(Math.round(v * 10) / 10);
    return SHOWN[id].map((s) => t('stat_' + s) + ' ' + f(a[s]) + (b && b[s] !== a[s] ? '→' + f(b[s]) : '')).join('    ');
  }

  function studio(ctx, G) {
    const M = MR.meta, zh = MR.lang === 'zh';
    UI.dim(ctx, 0.8);
    top(ctx, t('studio'), t('studioNote'), true);
    // left: the base numbers
    const lx = 40, ly = 88, lw = 612, lh = 616;
    UI.panel(ctx, lx, ly, lw, lh);
    UI.text(ctx, t('studioBase'), lx + 28, ly + 36, zh ? 30 : 26, { align: 'left', brush: true });
    MR.UPGRADES.forEach((u, i) => {
      const y = ly + 62 + i * 60, n = M.upLevel(u.id), price = M.upPrice(u.id);
      ctx.strokeStyle = 'rgba(176,138,74,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(lx + 24, y); ctx.lineTo(lx + lw - 24, y); ctx.stroke();
      // the name, what the row gives now and what one more level would; under it what it is for; the pips on the right
      const pct = (k) => (u.pct > 0 ? '+' : '') + u.pct * k + '%';
      const nw = UI.text(ctx, t('up_' + u.id), lx + 28, y + 21, 20, { align: 'left', weight: 700 });
      const vw = UI.text(ctx, pct(n), lx + 42 + nw, y + 22, 15, { align: 'left', weight: 700, color: n ? RED : 'rgba(27,23,20,0.4)' });
      if (price !== null) UI.text(ctx, '→ ' + pct(n + 1), lx + 50 + nw + vw, y + 22, 15, { align: 'left', color: JADE, weight: 700 });
      UI.text(ctx, t('up_' + u.id + 'Desc'), lx + 28, y + 44, 13, { align: 'left', color: DIM });
      for (let p = 0; p < u.max; p++) { // one pip per level
        ctx.fillStyle = p < n ? RED : 'rgba(27,23,20,0.14)';
        UI.roundRect(ctx, lx + lw - 152 - (u.max - p) * 16, y + 15, 12, 12, 3); ctx.fill();
      }
      if (priceButton(ctx, 'up-' + u.id, lx + lw - 136, y + 10, 108, 40, price) && M.buyUp(u.id)) bought(G);
    });
    // right: the skills
    const rx = 664, rw = 576;
    UI.panel(ctx, rx, ly, rw, lh);
    UI.text(ctx, t('studioSkills'), rx + 28, ly + 36, zh ? 30 : 26, { align: 'left', brush: true });
    UI.text(ctx, t('studioSkillsNote'), rx + rw - 28, ly + 38, 13, { align: 'right', color: DIM });
    Object.keys(MR.SKILLS).forEach((id, i) => {
      const k = MR.SKILLS[id], n = M.skillLevel(id), price = M.skillPrice(id), x = rx + 18, y = ly + 62 + i * 136, w = rw - 36, h = 128;
      ctx.fillStyle = n ? 'rgba(255,250,240,0.75)' : 'rgba(27,23,20,0.07)'; UI.roundRect(ctx, x, y, w, h, 10); ctx.fill();
      ctx.strokeStyle = n ? GOLD : 'rgba(27,23,20,0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
      // the character that stands for it, and the key under it
      ctx.fillStyle = n ? PAPER : 'rgba(27,23,20,0.08)'; UI.roundRect(ctx, x + 14, y + 14, 64, 64, 9); ctx.fill();
      ctx.strokeStyle = n ? INK : 'rgba(27,23,20,0.3)'; ctx.lineWidth = 2; ctx.stroke();
      UI.text(ctx, t('glyph_' + id), x + 46, y + 49, 46, { brush: true, color: n ? INK : 'rgba(27,23,20,0.35)' });
      if (id === 'storm') UI.text(ctx, t('keySpace'), x + 46, y + 102, 14, { weight: 700, color: DIM });
      else UI.keycap(ctx, x + 33, y + 88, 26, k.cap, false, true);
      const nw = UI.text(ctx, t('skill_' + id), x + 96, y + 28, zh ? 32 : 26, { align: 'left', brush: true });
      UI.text(ctx, n ? t('skillLv', { n, max: k.max }) : t('locked'), x + 108 + nw, y + 31, 14, { align: 'left', weight: 700, color: n ? RED : DIM });
      UI.wrap(ctx, t('skill_' + id + 'Desc'), x + 96, y + 58, w - 96 - 146, zh ? 14 : 13, zh ? 19 : 17, '#3a322c', 'left');
      UI.text(ctx, statLine(id, n), x + 96, y + 110, 13, { align: 'left', weight: 700, color: JADE });
      if (price !== null) UI.text(ctx, t(n ? 'train' : 'learn'), x + w - 72, y + 30, 14, { weight: 700, color: DIM });
      if (priceButton(ctx, 'skill-' + id, x + w - 128, y + (price === null ? 42 : 46), 112, 44, price) && M.buySkill(id)) bought(G);
    });
  }

  // ------------------------------------------------------------------ the gallery
  function frameArt(ctx, x, y, w, h, piece, have, hover) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 3, y, w + 12, h + 12);
    ctx.fillStyle = piece.treasure ? '#7a2a22' : '#39424a'; ctx.fillRect(x - 7, y - 7, w + 14, h + 14);
    ctx.fillStyle = GOLD; ctx.fillRect(x - 7, y - 9, w + 14, 3); ctx.fillRect(x - 7, y + h + 6, w + 14, 3);
    if (have) ctx.drawImage(MR.img[piece.key], x, y, w, h);
    else {
      ctx.fillStyle = '#cfc5ad'; ctx.fillRect(x, y, w, h);
      UI.text(ctx, '？', x + w / 2, y + h / 2 + 2, 50, { brush: true, color: 'rgba(27,23,20,0.3)' });
    }
    ctx.strokeStyle = hover ? '#ffe9c8' : INK; ctx.lineWidth = hover ? 3 : 1.5; ctx.strokeRect(x, y, w, h);
  }

  function gallery(ctx, G) {
    const M = MR.meta, all = M.pieces(), own = all.filter((p) => M.hasArt(p.key)).length, zh = MR.lang === 'zh';
    UI.dim(ctx, 0.84);
    top(ctx, t('gallery'), t('galleryCount', { n: own, total: all.length }) + (own ? '    ' + t('galleryHint') : ''), false);
    const tw = 216, th = 108, gap = 20, x0 = (W - (5 * tw + 4 * gap)) / 2;
    MR.VOLUMES.forEach((v, vi) => {
      const y = 84 + vi * 208, open = vi <= M.volOpen, row = all.filter((p) => p.vol === vi);
      const lw = UI.text(ctx, t(v.name) + ' · ' + t(v.sub), x0, y + 22, zh ? 28 : 20, { align: 'left', brush: zh, weight: 700, color: open ? PAPER : 'rgba(241,232,210,0.45)' });
      if (!open) UI.text(ctx, t('volLocked'), x0 + lw + 18, y + 24, 14, { align: 'left', color: 'rgba(241,232,210,0.55)' });
      row.forEach((p, i) => {
        const x = x0 + i * (tw + gap), ty = y + 50, have = M.hasArt(p.key);
        const hit = have ? UI.hot('art-' + p.key, x, ty, tw, th) : null, hover = !!(hit && hit.hover), lift = hover ? -4 : 0;
        frameArt(ctx, x, ty + lift, tw, th, p, have, hover);
        if (have && M.isNew(p.key)) UI.seal(ctx, x + tw - 10, ty + 8 + lift, 36, t('newMark'), 1);
        const label = have ? (p.treasure ? t('treasure') + ' · ' : '') + t(p.name) : p.treasure ? t('treasureHint') : t('artLocked');
        UI.text(ctx, label, x + tw / 2, ty + th + 28, have ? 15 : 13, { weight: have ? 700 : 500, color: !have ? 'rgba(241,232,210,0.5)' : p.treasure ? '#ffb39e' : PAPER });
        if (hit && hit.clicked) MR.game.viewArt(p.key);
      });
    });
  }

  // One painting, as large as the game shows anything: where the painting being restored usually is.
  function view(ctx, G) {
    const M = MR.meta, all = M.pieces(), own = all.filter((p) => M.hasArt(p.key)), i = Math.max(0, own.findIndex((p) => p.key === G.view)), p = own[i];
    if (!p) return MR.game.closeScreen();
    // a clean wall and mount: nothing of the screen underneath shows around the painting
    ctx.fillStyle = '#20262c'; ctx.fillRect(0, 74, W, MR.H - 74);
    ctx.fillStyle = GOLD; ctx.fillRect(F.x - 7, F.y - 7, F.w + 14, F.h + 14);
    ctx.fillStyle = INK; ctx.fillRect(F.x - 3, F.y - 3, F.w + 6, F.h + 6);
    const k = Math.min(1, (G.screenT || 0) / 0.35);
    ctx.drawImage(MR.img.paper, F.x, F.y, F.w, F.h);
    ctx.globalAlpha = k; ctx.drawImage(MR.img[p.key], F.x, F.y, F.w, F.h); ctx.globalAlpha = 1;
    const v = MR.VOLUMES[p.vol];
    top(ctx, '《' + t(p.name) + '》', t(v.name) + ' · ' + t(v.sub) + (p.treasure ? '  ·  ' + t('treasure') : ''), false);
    if (own.length > 1) {
      const go = (d) => MR.game.viewArt(own[(i + d + own.length) % own.length].key);
      if (UI.button(ctx, 'viewPrev', 900, 18, 48, 38, '◀', { kind: 'hud', font: 15 })) go(-1);
      UI.text(ctx, (i + 1) + ' / ' + own.length, 994, 38, 16, { weight: 700, color: PAPER });
      if (UI.button(ctx, 'viewNext', 1040, 18, 48, 38, '▶', { kind: 'hud', font: 15 })) go(1);
    }
  }

  // ------------------------------------------------------------------ the seal book
  // A square seal with up to four characters, two by two, read right to left like a real one.
  function stamp(ctx, x, y, s, chars, on) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.05);
    if (on) { ctx.fillStyle = RED; UI.roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.12); ctx.fill(); }
    ctx.strokeStyle = on ? '#f3e3c6' : 'rgba(27,23,20,0.3)'; ctx.lineWidth = on ? s * 0.035 : 2;
    if (!on) ctx.setLineDash([6, 5]);
    UI.roundRect(ctx, -s / 2 + s * 0.07, -s / 2 + s * 0.07, s * 0.86, s * 0.86, s * 0.07); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = on ? '#f7ead2' : 'rgba(27,23,20,0.28)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (chars.length === 1) { ctx.font = Math.round(s * 0.62) + 'px ' + MR.FONT_BRUSH; ctx.fillText(chars[0], 0, 2); }
    else {
      ctx.font = Math.round(s * 0.36) + 'px ' + MR.FONT_BRUSH;
      [[0.22, -0.2], [0.22, 0.22], [-0.22, -0.2], [-0.22, 0.22]].forEach(([dx, dy], i) => { if (chars[i]) ctx.fillText(chars[i], dx * s, dy * s + 1); });
    }
    ctx.restore();
  }

  function seals(ctx, G) {
    const M = MR.meta;
    UI.dim(ctx, 0.8);
    top(ctx, t('seals'), t('sealsCount', { n: M.sealCount(), total: MR.SEALS.length }), true);
    const cols = 4, cw = 290, ch = 142, gx = 8, gy = 10, x0 = (W - (cols * cw + (cols - 1) * gx)) / 2, y0 = 90;
    MR.SEALS.forEach((s, i) => {
      const x = x0 + (i % cols) * (cw + gx), y = y0 + Math.floor(i / cols) * (ch + gy), on = M.hasSeal(s.id);
      UI.panel(ctx, x, y, cw, ch, { fill: on ? 'rgba(249,243,226,0.98)' : 'rgba(222,214,196,0.9)' });
      // the seal face is always the four-character Chinese name: that is what a seal looks like
      stamp(ctx, x + 56, y + 62, 76, [...MR.STR.zh['seal_' + s.id]], on);
      UI.text(ctx, t('seal_' + s.id), x + 106, y + 32, MR.lang === 'zh' ? 20 : 17, { align: 'left', weight: 700, color: on ? INK : DIM });
      UI.wrap(ctx, t('seal_' + s.id + 'Desc'), x + 106, y + 60, cw - 122, 13, 18, on ? '#3a322c' : DIM, 'left');
      ctx.globalAlpha = on ? 0.5 : 1;
      UI.jade(ctx, x + 114, y + ch - 24, '+' + s.jade, { size: 15, color: JADE });
      ctx.globalAlpha = 1;
      if (on) UI.text(ctx, t('sealDone'), x + cw - 20, y + ch - 23, 13, { align: 'right', weight: 700, color: RED });
    });
  }

  // ------------------------------------------------------------------ notes
  // A seal was earned: a slip at the top left of the painting says which, and what it paid.
  function toasts(ctx) {
    MR.meta.toasts.forEach((o, i) => {
      const a = Math.min(1, o.t / 0.25) * Math.max(0, Math.min(1, (4.2 - o.t) / 0.4)), w = 340, h = 60;
      const x = F.x + 14 - (1 - a) * 40, y = F.y + 14 + i * (h + 8);
      ctx.save(); ctx.globalAlpha = a;
      UI.panel(ctx, x, y, w, h);
      stamp(ctx, x + 32, y + 30, 38, ['印'], true);
      UI.text(ctx, o.title, x + 62, y + 21, 16, { align: 'left', weight: 700 });
      UI.jade(ctx, x + 70, y + 42, o.text, { size: 14, color: JADE });
      ctx.restore();
    });
  }

  const ROOMS = { studio, gallery, view, seals };
  MR.screens = { draw(ctx, G) { ROOMS[G.mode](ctx, G); }, toasts };
})();
