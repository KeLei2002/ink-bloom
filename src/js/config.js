// All tuning and content tables: the game is these tables plus the rules that read them.
// Add a painting to a volume in MR.VOLUMES, a bookworm to MR.WORMS, a technique to MR.BRUSHES,
// a studio row to MR.UPGRADES, a skill to MR.SKILLS, a seal to MR.SEALS.
window.MR = window.MR || {};

// Screen layout in game pixels. The canvas is always 1280 x 720 and scaled to the window by CSS.
MR.W = 1280;
MR.H = 720;
MR.FIELD = { x: 48, y: 82, w: 1184, h: 592 }; // where the painting sits
// Finishing a scroll still takes a stroke. A marked patch spreads the player's ink across nearby gaps.
MR.FINISH_WASH = { threshold: 0.60, hitRadius: 52, bloomRadius: 158, nextDelay: 0.85, biteScale: 0.68 };

// What the ink drop can do before any technique is chosen.
MR.BASE_STATS = {
  speed: 265,          // pixels per second
  trailR: 24,          // radius of the trail the drop leaves just by moving
  range: 270,          // how far ink can be thrown. The painting is 1184 wide, so standing still
                       // reaches well under half of it: the drop has to travel.
  sprayRate: 24,       // blots per second while the left button is held
  sprayDamage: 1,      // what one blot does to a bookworm
  blotR: 31,           // radius of one blot
  spread: 1,           // scatter of the spray
  bleed: 1,            // how much a blot grows after landing (1 = not at all)
  bleedTime: 0.6,      // seconds a blot takes to settle
  dashDist: 240,
  dashTime: 0.17,
  dashR: 44,           // half-width of the stroke a dash paints
  dashCooldown: 1.4,
  dashDamage: 4,
  burstMul: 1,         // size of the ink burst when a bookworm is driven off
  burstDamage: 0,      // what that burst does to other bookworms it touches
  incenseMul: 1,       // length of the incense stick
  critChance: 0.05,    // share of blots that land as a heavy blot
  critMul: 2,          // what a heavy blot does compared with an ordinary one
  chain: 0,            // share of a blot's damage that jumps on to a second bookworm
  dashRefund: 0,       // 1 = a dash that cracks a shell or drives a bookworm off is ready again at once
  frenzy: 0,           // extra spray rate (as a share) while a streak of three or more is running
  momentum: 1,         // how fast the momentum gauge fills
  jade: 1,             // multiplies the ink jade earned
  skillPower: 1,       // multiplies what the skills do to bookworms
};

// THE STUDIO: what ink jade buys, for good. Each row is one base number that can be trained.
//   max   highest level        cost, grow   price of the first level and how much dearer each next one is
//   pct   shown on the card: the change per level in percent
MR.UPGRADES = [
  { id: 'power', max: 10, cost: 30, grow: 1.36, pct: 12, apply(s, n) { s.sprayDamage *= 1 + 0.12 * n; s.dashDamage *= 1 + 0.12 * n; s.skillPower *= 1 + 0.08 * n; } },
  { id: 'volume', max: 8, cost: 30, grow: 1.38, pct: 5, apply(s, n) { s.blotR *= 1 + 0.05 * n; s.trailR *= 1 + 0.05 * n; } },
  { id: 'crit', max: 8, cost: 40, grow: 1.38, pct: 4, apply(s, n) { s.critChance += 0.04 * n; } },
  { id: 'speed', max: 6, cost: 40, grow: 1.42, pct: 4, apply(s, n) { s.speed *= 1 + 0.04 * n; } },
  { id: 'reach', max: 6, cost: 40, grow: 1.42, pct: 6, apply(s, n) { s.range *= 1 + 0.06 * n; } },
  { id: 'dash', max: 6, cost: 40, grow: 1.42, pct: -7, apply(s, n) { s.dashCooldown *= 1 - 0.07 * n; } },
  { id: 'incense', max: 5, cost: 50, grow: 1.5, pct: 5, apply(s, n) { s.incenseMul *= 1 + 0.05 * n; } },
  { id: 'momentum', max: 5, cost: 50, grow: 1.5, pct: 12, apply(s, n) { s.momentum *= 1 + 0.12 * n; } },
  { id: 'jade', max: 5, cost: 60, grow: 1.5, pct: 10, apply(s, n) { s.jade *= 1 + 0.1 * n; } },
];

// SKILLS. Three on keys, bought and trained in the studio, and Heaven Splash on the space bar,
// which every drop has from the start and which is paid for with a full momentum gauge.
//   unlock   price of level 1 (0 = owned from the start)     cost, grow   price of the following levels
//   at(n)    the numbers of the skill at level n:
//     cd seconds between uses    r radius    len how far the dragon flies    dur seconds of rain
//     dmg  what it does to a bookworm          king  what it does to the Bookworm King's weak part
MR.SKILLS = {
  dragon: { code: 'KeyQ', cap: 'Q', unlock: 60, max: 5, cost: 80, grow: 1.55,
    at: (n) => ({ cd: 9.4 - 0.4 * n, len: 620 + 70 * n, r: 48 + 6 * n, dmg: 8 + 4 * n, king: 40 + 14 * n }) },
  thunder: { code: 'KeyE', cap: 'E', unlock: 140, max: 5, cost: 100, grow: 1.55,
    at: (n) => ({ cd: 8.4 - 0.4 * n, r: 96 + 12 * n, dmg: 12 + 5 * n, king: 55 + 18 * n, stun: 1.2 + 0.2 * n }) },
  rain: { code: 'KeyR', cap: 'R', unlock: 240, max: 5, cost: 120, grow: 1.55,
    at: (n) => ({ cd: 20 - n, dur: 3.6 + 0.4 * n, r: 24 + 1.5 * n, dmg: 2.5 + n, king: 6 + 2 * n }) },
  storm: { code: 'Space', cap: '␣', unlock: 0, max: 5, cost: 120, grow: 1.55,
    at: (n) => ({ r: 200 + 18 * n, dmg: 22 + 8 * n, king: 100 + 30 * n }) },
};
// The skills paint as well as hit, but less than a brush that keeps moving: they are for breaking up
// a crowd and for the far corner, not a replacement for painting.
// Momentum: the gauge that pays for Heaven Splash. Full at 100.
//   kill, crack, king  per bookworm driven off / shell cracked / segment of the King
//   streak  extra per kill for each step of the running streak (up to 10)     percent  per 1% restored
MR.MOMENTUM = { kill: 9, streak: 1, percent: 0.7, crit: 0.35, crack: 5, king: 14 };
// A streak lasts this many seconds after the last bookworm driven off.
MR.STREAK = { window: 4.5, words: [[5, 'streak5'], [10, 'streak10'], [20, 'streak20']] };
// Ink jade paid outside the bookworm table: per painting cleared, for the King, per grade.
//   streakEvery, streakMax   a running streak adds 1 to each bookworm's jade per so many in the streak, up to the max
//   diff   what each difficulty row pays, as a share
MR.JADE = { clear: 30, king: 80, grade: { gradeS: 90, gradeA: 50, gradeB: 20 }, streakEvery: 4, streakMax: 3, diff: [1, 0.7, 0.4] };

// Brush techniques: each one changes a few numbers in the stats above.
// After each painting three that the player does not have yet are offered.
MR.BRUSHES = {
  splash: { name: 'brushSplash', desc: 'brushSplashDesc',
    apply(s) { s.blotR *= 1.35; s.spread *= 1.4; s.sprayRate *= 1.1; } },
  flying: { name: 'brushFlying', desc: 'brushFlyingDesc',
    apply(s) { s.dashDist *= 1.5; s.dashR *= 1.4; s.dashCooldown *= 0.55; s.dashDamage += 3; } },
  wash: { name: 'brushWash', desc: 'brushWashDesc',
    apply(s) { s.bleed = 1.6; s.bleedTime = 2.2; s.trailR *= 1.3; } },
  reach: { name: 'brushReach', desc: 'brushReachDesc',
    apply(s) { s.range *= 1.4; } },
  scorch: { name: 'brushScorch', desc: 'brushScorchDesc',
    apply(s) { s.sprayDamage *= 1.5; } },
  burst: { name: 'brushBurst', desc: 'brushBurstDesc',
    apply(s) { s.burstMul *= 1.5; s.burstDamage += 4; } },
  incense: { name: 'brushIncense', desc: 'brushIncenseDesc',
    apply(s) { s.incenseMul *= 1.25; } },
  chain: { name: 'brushChain', desc: 'brushChainDesc',
    apply(s) { s.chain = 0.6; } },
  rebound: { name: 'brushRebound', desc: 'brushReboundDesc',
    apply(s) { s.dashRefund = 1; s.dashDamage += 2; } },
  frenzy: { name: 'brushFrenzy', desc: 'brushFrenzyDesc',
    apply(s) { s.frenzy = 0.5; } },
  heavy: { name: 'brushHeavy', desc: 'brushHeavyDesc',
    apply(s) { s.critChance += 0.15; s.critMul += 1; } },
};

// Bookworm types. Sizes are on-screen pixels.
//   shell   spray does nothing until a dash cracks it
//   flies   crosses the painting in a straight lane, dusting it blank; a dash cannot reach it
//   hunt    goes for the drop instead of the paint
//   spit    throws bleach at the drop: { every seconds, range, r radius of the splash, time in the air }
//   split   bursts into smaller bookworms when it is driven off: { type, n }
//   nest    does not move; hatches bookworms until it is driven off: { every, first, max alive, type }
//   jade    ink jade for driving it off        sheet   sprite sheet, when it is not sprites.png
MR.WORMS = {
  silverfish: { sprite: 'silverfish', len: 86, radius: 17, speed: 78, eatSpeed: 44, bite: 15, hp: 5, burst: 60, turn: 2.6, appetite: 60, jade: 2 },
  grub: { sprite: 'grub', len: 118, radius: 34, speed: 40, eatSpeed: 26, bite: 32, hp: 9, burst: 112, turn: 1.4, appetite: 160, shell: true, jade: 6 },
  moth: { sprite: 'moth', len: 74, radius: 30, speed: 150, bite: 36, hp: 4, burst: 80, flies: true, jade: 4 },
  darter: { sheet: 'sprites2', sprite: 'darter', len: 80, radius: 15, speed: 150, eatSpeed: 60, bite: 12, hp: 3, burst: 46, turn: 3.6, appetite: 40, hunt: true, jade: 2 },
  spider: { sheet: 'sprites2', sprite: 'spider', len: 92, radius: 30, speed: 62, eatSpeed: 36, bite: 20, hp: 10, burst: 92, turn: 2.2, appetite: 120, jade: 6,
    spit: { every: 3.4, range: 440, r: 48, time: 1.1 } },
  brood: { sheet: 'sprites2', sprite: 'brood', len: 124, radius: 36, speed: 44, eatSpeed: 30, bite: 34, hp: 16, burst: 120, turn: 1.5, appetite: 200, jade: 8,
    split: { type: 'darter', n: 3 } },
  cocoon: { sheet: 'sprites2', sprite: 'cocoon', len: 104, radius: 36, speed: 0, eatSpeed: 0, bite: 40, hp: 22, burst: 130, turn: 0, jade: 10,
    nest: { every: 5.5, first: 2.6, max: 3, type: 'silverfish' } },
};
// A bookworm now and then arrives as an elite (how often is set per volume): bigger, tougher, worth more.
MR.ELITE = { hp: 2.6, size: 1.28, speed: 1.12, jade: 3 };

// The Bookworm King (last level of a volume). Only its tail end takes ink; the body in front blocks it.
// A level can override any of these under `king: { ... }`, and switch on the later volumes' moves:
//   volley   between charges it spits a fan of bleach at the drop
//   enrage   with this many segments or fewer left it speeds up and charges twice in a row
//   nova     losing a segment throws a ring of bleach around it
//   summon   what it calls to its side when it loses a segment: { type, n }
MR.KING = {
  segments: 5, gap: 60, segR: 36, headR: 44,
  segHp: 190, headHp: 280, dashHit: 16, hp: 1,
  speed: 96, speedPerLoss: 13, turn: 1.7, bite: 46,
  attackEvery: 7, windup: 1.15, chargeSpeed: 640, chargeTime: 0.8, dazed: 2.6,
  burst: 150, chargeCost: 12, stun: 1.2, gloat: 1.8,
  volley: 0, volleyWindup: 0.8, enrage: 0, nova: 0, summon: { type: 'silverfish', n: 1 },
  jade: 12, // per segment
};

// Paintings, in order.
//   goal      restored share that clears the painting
//   incense   seconds on the incense stick; when it burns out the painting is lost and started again.
//             The first painting has none: it teaches the controls and cannot be lost.
//   worms     pressure, not a script:
//     startAt   restored share at which the first bookworm appears     max    how many at once
//     every     seconds between arrivals                               types  drawn at random
//     specials  one-off arrivals at a given restored share
//     moths     { at: share for the first one, every: seconds between the following ones }
//     packs     { at, every, type, n }: a pack of n arrives together, again every so many seconds
//     easeAfter / stopAfter   (first painting only) seconds after which the pressure drops / ends
//   king      (boss levels) overrides for MR.KING
//   name      i18n key of the level's title      art   i18n key of the painting's own name, when it differs
//
// VOLUMES. A run is one volume: four paintings, the last one guarded by the Bookworm King.
// Clearing a volume opens the next. The painting restored in a level is kept in the gallery.
//   hp, pace   multiply every bookworm's toughness and speed     jade   multiplies the ink jade earned
//   elite      chance that an arriving bookworm is an elite
//   treasure   an extra painting for the gallery, given for finishing the volume with the second
//              grade or better (so on the standard difficulty)
// TO USE YOUR OWN PICTURES: replace the 1184 x 592 files in src/assets/img/ (same names), or add a
// file, list it in MR.ASSETS (assets.js) and name it here under `painting`.
MR.VOLUMES = [
  {
    id: 'v1', name: 'vol1', sub: 'vol1Sub', hp: 1, pace: 1, jade: 1, elite: 0,
    treasure: { name: 'lotusgirl', painting: 'paintingLotusgirl' },
    levels: [
      {
        id: 'lotus', name: 'lotus', painting: 'paintingLotus', goal: 0.8, tutorial: true,
        worms: { startAt: 0.26, max: 2, every: 7, types: ['silverfish'], specials: [], easeAfter: 80, stopAfter: 130 },
      },
      {
        id: 'mountain', name: 'mountain', painting: 'paintingMountain', goal: 0.8, incense: 100, intro: 'introIncense', intro2: 'introIncense2',
        worms: { startAt: 0.05, max: 3, every: 6, hunger: 1.4, types: ['silverfish'],
          specials: [{ at: 0.22, type: 'grub', hint: 'tutGrub' }, { at: 0.5, type: 'grub' }] },
      },
      {
        id: 'plum', name: 'plum', painting: 'paintingPlum', goal: 0.8, incense: 90, intro: 'introMoth',
        worms: { startAt: 0.05, max: 5, every: 4, hunger: 1.6, types: ['silverfish', 'silverfish', 'grub'],
          specials: [{ at: 0.4, type: 'grub' }], moths: { at: 0.18, every: 8 },
          packs: { at: 0.55, every: 22, type: 'darter', n: 3, hint: 'tutDarter' } },
      },
      {
        id: 'boss', name: 'boss', art: 'scroll', painting: 'paintingScroll', boss: true, incense: 150, intro: 'introKing', intro2: 'introKing2',
        worms: { startAt: 2, max: 0, every: 9, types: ['silverfish'], specials: [] },
      },
    ],
  },
  {
    id: 'v2', name: 'vol2', sub: 'vol2Sub', hp: 1.6, pace: 1.08, jade: 1.3, elite: 0.1,
    treasure: { name: 'flowers', painting: 'paintingFlowers' },
    levels: [
      {
        id: 'guqin', name: 'guqin', painting: 'paintingGuqin', goal: 0.8, incense: 105, intro: 'introVol2',
        worms: { startAt: 0.04, max: 5, every: 3.8, hunger: 1.5, types: ['silverfish', 'silverfish', 'darter'],
          specials: [{ at: 0.18, type: 'spider', hint: 'tutSpider' }, { at: 0.5, type: 'grub' }],
          packs: { at: 0.35, every: 17, type: 'darter', n: 3, hint: 'tutDarter' } },
      },
      {
        id: 'butterfly', name: 'butterfly', painting: 'paintingButterfly', goal: 0.8, incense: 100, intro: 'introCocoon',
        worms: { startAt: 0.04, max: 6, every: 3.4, hunger: 1.6, types: ['silverfish', 'darter', 'grub'],
          specials: [{ at: 0.14, type: 'cocoon', hint: 'tutCocoon' }, { at: 0.42, type: 'spider' }, { at: 0.6, type: 'cocoon' }],
          moths: { at: 0.25, every: 9 } },
      },
      {
        id: 'mirror', name: 'mirror', painting: 'paintingMirror', goal: 0.8, incense: 100, intro: 'introBrood',
        worms: { startAt: 0.04, max: 7, every: 3.0, hunger: 1.6, types: ['silverfish', 'darter', 'spider', 'grub'],
          specials: [{ at: 0.2, type: 'brood', hint: 'tutBrood' }, { at: 0.45, type: 'cocoon' }, { at: 0.62, type: 'brood' }],
          moths: { at: 0.3, every: 8 }, packs: { at: 0.4, every: 15, type: 'darter', n: 3 } },
      },
      {
        id: 'boss2', name: 'boss2', art: 'banquet', painting: 'paintingBanquet', boss: true, incense: 170, intro: 'introKingV2', intro2: 'introKing2',
        worms: { startAt: 2, max: 0, every: 9, types: ['silverfish'], specials: [] },
        king: { segments: 6, hp: 1.5, volley: 5, enrage: 2, summon: { type: 'darter', n: 2 } },
      },
    ],
  },
  {
    id: 'v3', name: 'vol3', sub: 'vol3Sub', hp: 2.5, pace: 1.16, jade: 1.6, elite: 0.2,
    treasure: { name: 'dance', painting: 'paintingDance' },
    levels: [
      {
        id: 'repose', name: 'repose', painting: 'paintingRepose', goal: 0.8, incense: 92, intro: 'introVol3',
        worms: { startAt: 0.04, max: 9, every: 2.3, hunger: 1.7, types: ['silverfish', 'darter', 'darter', 'spider', 'grub'],
          specials: [{ at: 0.15, type: 'cocoon' }, { at: 0.35, type: 'brood' }, { at: 0.55, type: 'cocoon' }],
          moths: { at: 0.3, every: 8 }, packs: { at: 0.25, every: 11, type: 'darter', n: 4 } },
      },
      {
        id: 'bath', name: 'bath', painting: 'paintingBath', goal: 0.8, incense: 92,
        worms: { startAt: 0.04, max: 10, every: 2.1, hunger: 1.7, types: ['darter', 'spider', 'grub', 'brood', 'silverfish'],
          specials: [{ at: 0.12, type: 'cocoon' }, { at: 0.4, type: 'cocoon' }, { at: 0.6, type: 'brood' }],
          moths: { at: 0.25, every: 7 }, packs: { at: 0.3, every: 10, type: 'darter', n: 5 } },
      },
      {
        id: 'moon', name: 'moon', painting: 'paintingMoon', goal: 0.8, incense: 95,
        worms: { startAt: 0.04, max: 12, every: 1.8, hunger: 1.8, types: ['darter', 'spider', 'grub', 'brood', 'silverfish', 'spider'],
          specials: [{ at: 0.1, type: 'cocoon' }, { at: 0.3, type: 'brood' }, { at: 0.5, type: 'cocoon' }, { at: 0.65, type: 'brood' }],
          moths: { at: 0.2, every: 6.5 }, packs: { at: 0.25, every: 9, type: 'darter', n: 6 } },
      },
      {
        id: 'boss3', name: 'boss3', art: 'apsara', painting: 'paintingApsara', boss: true, incense: 190, intro: 'introKingV3', intro2: 'introKing2',
        worms: { startAt: 2, max: 0, every: 9, types: ['silverfish'], specials: [] },
        king: { segments: 7, hp: 2.8, volley: 7, enrage: 3, nova: 8, summon: { type: 'darter', n: 3 } },
      },
    ],
  },
];
// every level of every volume, in order (the checks and the gallery walk this)
MR.LEVELS = MR.VOLUMES.flatMap((v) => v.levels);

// SEALS: things worth a stamp in the seal book, each paid once in ink jade.
// What earns each one is decided in meta.js (MR.meta.judge).
MR.SEALS = [
  { id: 'first', jade: 20 }, { id: 'vol1', jade: 100 }, { id: 'vol2', jade: 200 }, { id: 'vol3', jade: 400 },
  { id: 'streak10', jade: 50 }, { id: 'streak25', jade: 120 }, { id: 'drove100', jade: 60 }, { id: 'drove500', jade: 200 },
  { id: 'unbitten', jade: 80 }, { id: 'storm5', jade: 80 }, { id: 'dragon4', jade: 60 }, { id: 'crack20', jade: 50 },
  { id: 'gradeS', jade: 150 }, { id: 'kingFast', jade: 120 }, { id: 'master', jade: 100 }, { id: 'collector', jade: 300 },
];

// Difficulty. The game starts on the first row. After losing the same painting the lose card offers
// the next row down; the menu can switch at any time. The second row only stretches time and slows the
// bookworms. The third is the way out for anyone who just wants to see the ending: it cannot be lost.
//   incense  multiplies the incense stick     pace   bookworm speed     spawn  arrival rate
//   bite     seconds of incense a bite costs  help   extra blot size and reach
//   king     multiplies the King's toughness  endless  the incense never burns out: this row cannot be lost
//   soft     ink counts anywhere on the King, not only on its tail
MR.DIFFICULTY = [
  { id: 'standard', name: 'diffStandard', incense: 1, pace: 1, spawn: 1, bite: 4, help: 0, king: 1 },
  { id: 'easy', name: 'diffEasy', incense: 1.5, pace: 0.85, spawn: 0.85, bite: 3, help: 0, king: 0.8, calm: true },
  { id: 'gentle', name: 'diffGentle', incense: 1, pace: 0.6, spawn: 0.5, bite: 0, help: 0.5, king: 0.55, endless: true, soft: true, calm: true },
];

// Final grade. spare = average share of incense left over the timed paintings, minus 0.08 per lost painting.
// Only the standard difficulty can earn the two upper grades.
MR.GRADES = [
  { id: 'gradeS', spare: 0.36, standardOnly: true },
  { id: 'gradeA', spare: 0.18, standardOnly: true },
  { id: 'gradeB', spare: -9 },
];

// AUDIO FILES. Everything is synthesised by audio.js unless a path is given here.
// To replace a sound, put a file in src/assets/audio/ and write its path, e.g.
//   music: { calm: 'assets/audio/music-calm.mp3' }      sfx: { pop: 'assets/audio/pop.ogg' }
// Music moods: calm (title, first painting), flow (second and third), boss, ending.
// Sound names are the keys of SFX in audio.js (blot, dash, hit, pop, clear, fail ...).
MR.AUDIO_FILES = {
  music: { calm: '', flow: '', boss: '', ending: '' },
  sfx: {},
};
