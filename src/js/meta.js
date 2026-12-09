// What is kept between runs: ink jade and what it has bought in the studio, which volumes are
// open, the gallery of restored paintings, the seal book, the best result of each volume.
// One JSON object in localStorage; everything else in the game asks MR.meta.
window.MR = window.MR || {};

(function () {
  const KEY = 'moran.save.v2';
  const q = new URLSearchParams(location.search);
  const fresh = () => ({
    jade: 0, earned: 0,
    up: {},                 // studio rows: id -> level
    skills: { storm: 1 },   // skills: id -> level (0 or missing = not bought)
    vol: 0, lastVol: 0,     // highest volume open, and the one last chosen on the title screen
    art: {}, seen: {},      // paintings in the gallery, and which of them have been looked at
    seals: {},
    rec: {},                // per volume: { grade: index into MR.GRADES, time: seconds }
    stat: { drove: 0, cracks: 0, streak: 0, storms: 0 },
  });
  let S = fresh(), dirty = false, saveIn = 0;
  const toasts = [];

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw), f = fresh();
        S = Object.assign(f, d);
        S.skills = Object.assign({ storm: 1 }, d.skills);
        S.stat = Object.assign(fresh().stat, d.stat);
      } else {
        // a record from before there were volumes belongs to the first one
        const g = localStorage.getItem('moran.full.grade'), b = Number(localStorage.getItem('moran.full.best')) || 0;
        if (g !== null || b) S.rec.v1 = { grade: g === null ? null : Number(g), time: b };
      }
    } catch (e) { S = fresh(); /* storage may be blocked or the save damaged: start clean */ }
    // for testing: ?jade=500 sets the purse, ?open opens every volume
    if (q.has('jade')) S.jade = Math.max(0, Number(q.get('jade')) || 0);
    if (q.has('open')) S.vol = MR.VOLUMES.length - 1;
    S.vol = Math.max(0, Math.min(MR.VOLUMES.length - 1, S.vol | 0));
    S.lastVol = Math.max(0, Math.min(S.vol, S.lastVol | 0));
  }
  function save() {
    dirty = false; saveIn = 0;
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage may be blocked */ }
  }
  const touch = () => { dirty = true; };

  // The price of the next level of a studio row or a skill; null when there is none.
  const round5 = (v) => Math.max(5, Math.round(v / 5) * 5);
  function upPrice(id) {
    const u = MR.UPGRADES.find((x) => x.id === id), n = S.up[id] || 0;
    return n >= u.max ? null : round5(u.cost * Math.pow(u.grow, n));
  }
  function skillPrice(id) {
    const k = MR.SKILLS[id], n = S.skills[id] || 0;
    if (n >= k.max) return null;
    return n === 0 ? k.unlock : round5(k.cost * Math.pow(k.grow, n - 1));
  }
  function pay(price) {
    if (price === null || S.jade < price) return false;
    S.jade -= price;
    return true;
  }

  // Every painting there is to collect, in gallery order: four per volume, then that volume's treasure.
  function pieces() {
    const out = [];
    MR.VOLUMES.forEach((v, vi) => {
      v.levels.forEach((L, li) => out.push({ key: L.painting, name: L.art || L.name, vol: vi, level: li }));
      if (v.treasure) out.push({ key: v.treasure.painting, name: v.treasure.name, vol: vi, treasure: true });
    });
    return out;
  }

  function toast(title, text, kind) {
    toasts.push({ title, text, kind: kind || 'seal', t: 0 });
    if (toasts.length > 4) toasts.shift();
  }

  // Stamp a seal, once. It pays its ink jade and says so.
  function seal(id) {
    if (S.seals[id]) return false;
    const def = MR.SEALS.find((x) => x.id === id);
    if (!def) return false;
    S.seals[id] = 1; S.jade += def.jade; S.earned += def.jade; touch();
    toast(MR.t('sealGot') + '：' + MR.t('seal_' + id), '+' + def.jade + ' ' + MR.t('jade'));
    MR.audio.play('stamp');
    return true;
  }

  // The game reports what happened; this decides which seals that earns.
  function judge(G, what, n) {
    const st = S.stat;
    if (what === 'kill') {
      st.drove++; touch();
      if (G.streak.n > st.streak) st.streak = G.streak.n;
      if (st.drove >= 100) seal('drove100');
      if (st.drove >= 500) seal('drove500');
      if (G.streak.n >= 10) seal('streak10');
      if (G.streak.n >= 25) seal('streak25');
    } else if (what === 'crack') {
      st.cracks++; touch();
      if (st.cracks >= 20) seal('crack20');
    } else if (what === 'storm') {
      if (n >= 5) seal('storm5');
    } else if (what === 'dragon') {
      if (n >= 4) seal('dragon4');
    } else if (what === 'clear') {
      seal('first');
      const I = G.incense;
      if (I && !G.diff.endless && !G.bites) seal('unbitten');
      if (G.level.boss && I && G.diffIndex === 0 && I.left / I.total >= 0.5) seal('kingFast');
    } else if (what === 'end') {
      seal('vol' + (G.volIndex + 1));
      if (G.grade === 'gradeS') seal('gradeS');
    } else if (what === 'buy') {
      if (Object.keys(MR.SKILLS).some((id) => (S.skills[id] || 0) >= MR.SKILLS[id].max)) seal('master');
    }
    if (pieces().every((p) => S.art[p.key])) seal('collector');
  }

  MR.meta = {
    load, save, toast, toasts, seal, judge, pieces, upPrice, skillPrice,
    // called every frame: writes the save a moment after something changed, and ages the toasts
    tick(dt) {
      if (dirty && (saveIn += dt) > 2) save();
      for (const t of toasts) t.t += dt;
      while (toasts.length && toasts[0].t > 4.2) toasts.shift();
    },
    get jade() { return S.jade; },
    get stat() { return S.stat; },
    earn(n) { n = Math.round(n); if (n <= 0) return 0; S.jade += n; S.earned += n; touch(); return n; },
    upLevel: (id) => S.up[id] || 0,
    buyUp(id) {
      if (!pay(upPrice(id))) return false;
      S.up[id] = (S.up[id] || 0) + 1; save();
      return true;
    },
    skillLevel: (id) => S.skills[id] || 0,
    buySkill(id) {
      if (!pay(skillPrice(id))) return false;
      S.skills[id] = (S.skills[id] || 0) + 1; save();
      return true;
    },
    // is there anything in the studio the purse can pay for right now?
    canBuy() {
      return MR.UPGRADES.some((u) => { const p = upPrice(u.id); return p !== null && p <= S.jade; })
        || Object.keys(MR.SKILLS).some((id) => { const p = skillPrice(id); return p !== null && p <= S.jade; });
    },
    // the trained base numbers, laid over MR.BASE_STATS before the run's brush techniques
    applyStats(s) { for (const u of MR.UPGRADES) { const n = S.up[u.id] || 0; if (n) u.apply(s, n); } },
    get volOpen() { return S.vol; },
    get lastVol() { return S.lastVol; },
    set lastVol(i) { S.lastVol = Math.max(0, Math.min(S.vol, i)); touch(); },
    openVol(i) { if (i <= S.vol || i >= MR.VOLUMES.length) return false; S.vol = i; touch(); return true; },
    hasArt: (key) => !!S.art[key],
    addArt(key) { if (S.art[key]) return false; S.art[key] = 1; touch(); return true; },
    isNew: (key) => !!S.art[key] && !S.seen[key],
    see(key) { if (S.art[key] && !S.seen[key]) { S.seen[key] = 1; touch(); } },
    unseen: () => Object.keys(S.art).filter((k) => !S.seen[k]).length,
    hasSeal: (id) => !!S.seals[id],
    sealCount: () => Object.keys(S.seals).length,
    record: (volId) => S.rec[volId] || null,
    // keeps the better grade and the faster time (time only counts when `timed`)
    setRecord(volId, gradeIndex, time, timed) {
      const r = S.rec[volId] || { grade: null, time: 0 };
      if (r.grade === null || r.grade === undefined || gradeIndex < r.grade) r.grade = gradeIndex;
      const faster = timed && (!r.time || time < r.time), hadTime = r.time > 0;
      if (faster) r.time = time;
      S.rec[volId] = r; touch();
      return { best: r.time, newBest: faster && hadTime };
    },
    wipe() { S = fresh(); save(); },
  };
})();
