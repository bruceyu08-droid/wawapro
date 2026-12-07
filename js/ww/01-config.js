// 《给我哇哇跳》 prototype v2 — tuned to measurements of the original WeChat 跳一跳 (see README "Measurements")
// All distances are logical px on a 750x1334 portrait canvas (W = 750).
window.WW = window.WW || {};
WW.CONFIG = {
  W: 750, H: 1334,
  // platforms (original: block top face 29–42% of screen width, typical ~35%)
  PAD_DIAM_MIN: 215, PAD_DIAM_MAX: 300, PAD_DIAM_REF: 255,
  GAP_SCALE: 1.15,                 // Bruce: gaps ~15% larger than the original (all gap/jump numbers below already include it)
  GAP_MIN: 281, GAP_MAX: 605, START_GAP: 420,   // v7 (Bruce): v6 312–672 × 0.9, from the 3rd platform on (v5 390–840, v4 260–560)
  EARLY_GAP_MIN: 260, EARLY_GAP_MAX: 560, EARLY_GAPS: 1,   // gap 1 = START_GAP 420, gap 2 = v4 range; afterwards WW.DIFFICULTY (v9; GAP_MIN/MAX = the score-60 row)
  GAP_CLEAR: 18,                   // min edge-to-edge clearance
  DIR_ANGLE: 30,                   // isometric axes: up-left / up-right at 30° above horizontal
  // jump (original: distance ≈ 0.75 W per second of hold, linear from ~0; airtime ≈ 0.37 s constant)
  JUMP_PX_PER_S: 698, JUMP_MIN: 9, CHARGE_MAX_TIME: 1.2,   // v7: 775 × 0.9 (v6 775, v5 969, v4 646); max hold unchanged → max reach 838 px
  AIR_TIME: 0.37, AIR_TIME_PER_PX: 0.00008,   // airtime = 0.37 + 0.00008·d → 0.392 s @ 281, 0.418 s @ 605
  ARC_H_BASE: 115, ARC_H_PER_PX: 0.17,   // v7: v6 base 128 × 0.9; per-px term already proportional     // apex ≈ 0.07 H + 0.096 H per W of distance
  CENTER_RADIUS: 0.22,             // normalised pad radius counted as a centre hit
  EDGE_TIP: 0.22,                  // beyond the rim by < this (×r) → tip over the edge, then fall
  // frog
  FROG_W_RATIO: 0.33,              // frog body width / reference pad diameter
  FROG_ART_BBOX_W: 1008, FROG_FRAME_PX: 2048,
  CHARGE_SQUASH_PER_S: 0.12, CHARGE_SQUASH_MAX: 0.16,   // code squash on top of charge_1/2 art (original pawn: ~14% at 0.8 s)
  PAD_SINK_PER_S: 30, PAD_SINK_MAX: 36,                 // px the pad top sinks while charging (original ≈ 2% H at 0.8 s)
  RIPPLE_TIME: 1.0, RIPPLE_SPREAD: 0.75, LAND_SINK_V: 230,   // water rings from the pad rim; landing sink impulse (px/s, damped spring)
  LAND_TIME: 0.18, LAND_SQUASH: 0.20,
  TURN_TIME: 0.25, TURN_HOP: 18, TURN_SQUASH: 0.14,
  // camera (original: midpoint of current & next platform is centred; pan starts ~0.05 s after landing, ease-out-quad 0.8 s)
  CAM_SX: 375, CAM_SY: 667,
  // adaptive zoom: fit current + next platform (sprite extents + frog) with margin; never zoom in past ZMAX
  CAM_ZMAX: 1.0, CAM_ZMIN: 0.72, CAM_MARGIN_X: 50, CAM_MARGIN_TOP: 250, CAM_MARGIN_BOTTOM: 170,
  CAM_DELAY: 0.05, CAM_PAN_TIME: 0.8,
  // water / fail
  SPLASH_SCALE: 1.05, GAMEOVER_DELAY: 0.9,   // v15.3 room for the head-pop gag
  TIP_TIME: 0.28,
  // fx
  WATER_TILE_SCALE: 1.25, CAUSTIC_ALPHA: 0.16,
  HINT: '长按蓄力，松手跳跃',
  SCORE_X: 44, SCORE_Y: 140, SCORE_SIZE: 58,  // original: number top-left, ~3.5–4% H tall, at ~0.1 H
};
// New platforms RISE FROM UNDER THE WATER (seconds from spawn). ease-out throughout.
WW.RISE = {
  START_DELAY: 0.3,   // wait until the camera pan has brought the spot on screen (pan starts 0.05 s after landing)
  TOTAL: 0.9,
  SIL_END: 0.2,      // 0–0.2 s: faint dark blurred silhouette under water, alpha 0→SIL_ALPHA, scale SIL_SCALE, teal tint
  SIL_ALPHA: 0.4, SIL_SCALE: 0.8, DEPTH: 16,      // DEPTH: px the submerged pad sits lower on screen
  SURFACE: 0.5,      // 0.2–0.5 s: rises, sharpens, tint fades, scale → 1.0; at 0.5 s breaks the surface
  SPLASH_RING: 0.35, SPLASH_RIPPLE: 0.55, DROPS: 7,  // surface break: quick white ring (s), rim ripple strength, droplet count
  BOB_AMP: 9, BOB_PERIOD: 0.16, BOB_DECAY: 7, WOBBLE: 0.035,  // 0.5–0.9 s: damped bob, ~2.5 bounces + slight scale wobble
  IDLE_AMP: 1.6, IDLE_HZ: 0.35,                   // afterwards: gentle idle bob (px, Hz)
};
// Pond decorations (world space, procedurally placed in cells, never on/near the jump path).
// Colour treatment (desaturate / darken / teal tint) is baked into assets/deco/*.png; alpha here.
WW.DECO = {
  CELL: 240, VIEW_MARGIN: 320, PATH_CLEAR_UNDER: 18, PATH_CLEAR_SURF: 45,
  // [name, longest edge px @750, alpha]
  UNDER: { waterweed_1: [225, 0.40], waterweed_2: [175, 0.38], waterweed_3: [150, 0.42], stone_1: [63, 0.42], stone_2: [88, 0.42],
           crab: [45, 0.48], lobster: [66, 0.48], shrimp: [45, 0.45], tadpole: [25, 0.5] },
  SURF: { duckweed_cluster: [113, 0.80], lotus_flower: [88, 0.85], small_lily_leaf: [70, 0.85] },
  KOI: [['carp_up', 118, 0.5]],   // v14.3: plain 普通鲤鱼 only (koi removed in v14.2)
  KOI_COUNT: 3, KOI_SPEED: [62, 88], KOI_GLIDE: 1.4, KOI_GLIDE_MUL: 0.55,   // v12: livelier cruise (was 16–28)
  KOI_TURN: 1.1, KOI_BURST_EVERY: [5, 11], KOI_BURST_MUL: 1.9, KOI_FLEE_MUL: 3.6, KOI_TAIL_HZ_MAX: 6.5,
  // procedural body bend: sprite cut into STRIPS along its length, x-offset = AMP·w·s²·sin(phase − WAVE·s), s = 0 head … 1 tail
  KOI_STRIPS: 14, KOI_TAIL_AMP: 0.2, KOI_WAVE: 2.6, KOI_HZ_PER_SPEED: 0.11,   // tail frequency (Hz) = 0.11 × speed (px/s) → 1.8–3.1 Hz
  // bottom crawlers
  CRAB_SCUTTLE: [0.7, 1.8], CRAB_STEP: 28, CRAB_FLEE: 95,   // v12: quicker scuttles; flee distance        // pause range (s) between sideways scuttles, scuttle distance (px)
  LOBSTER_SPEED: 14, LOBSTER_ESCAPE: 330, LOBSTER_RANGE: 45, LOBSTER_FLICK: [5, 9],   // crawl px/s, max distance from home, seconds between tail flicks
  SCARE_LAND: 1.75, SCARE_CENTER: 1.3, SCARE_TAKEOFF: 1.0,   // scare radius = pad radius × these (centre / bonus multiply)
  BUBBLE_RATE: 0.8, BUBBLE_SIZE: 30, BUBBLE_TIME: 1.5, BUBBLE_ALPHA: 0.6,
  SURF_RING_ALPHA: 0.16,
};
// Platform ("载具") types. Top-face geometry is in fractions of the sprite: cx, cy = landing-centre, rx = top half-width / sprite width,
// ry_k = top-face vertical/horizontal ratio, ar = sprite h/w. shape: 'circle' (ellipse test) or 'diamond' (square aligned with the iso axes).
// diam = [min, max] top-face width in px; w0/w1 = spawn weight at score 0 / score >= 60; label = swappable brand decal (see README).
// v8 pool (8 types): stone/barrel removed from spawn+build (files kept in assets), crate replaced by the express box.
WW.PAD_ART = {
  lily:   { img: 'pad_lily',   cx: 0.49, cy: 0.445, rx: 0.49, ry_k: 0.67, ar: 0.823, shape: 'circle',  w0: 6, w1: 2 },
  wood:   { img: 'pad_wood',   cx: 0.50, cy: 0.43,  rx: 0.44, ry_k: 0.64, ar: 0.906, shape: 'circle',  w0: 1.8, w1: 1.3 },
  cap:    { img: 'cap_wawa',   cx: 0.50, cy: 0.36,  rx: 0.47, ry_k: 0.58, ar: 0.797, shape: 'circle',  w0: 1.2, w1: 1.5, label: { img: 'label_cap_wawa', size: 0.80 } },
  tin:    { img: 'tin_paopao', cx: 0.50, cy: 0.42,  rx: 0.50, ry_k: 0.68, ar: 0.815, shape: 'circle',  w0: 1.2, w1: 1.5, label: { img: 'label_tin_paopao', size: 0.62 } },
  box:    { img: 'expressbox', cx: 0.50, cy: 0.38,  rx: 0.48, ry_k: 0.68, ar: 0.891, shape: 'diamond', w0: 1.0, w1: 1.5, label: { img: 'label_expressbox_wawakuaidi', size: 1.4 } },   // v8: 快递盒子 replaces the crate
  raft:   { img: 'raft',       cx: 0.50, cy: 0.43,  rx: 0.50, ry_k: 0.66, ar: 0.768, shape: 'diamond', w0: 0.7, w1: 1.2, label: { img: 'label_raft_hetanghao', size: 1.12 } },
  soap:   { img: 'soap',       cx: 0.50, cy: 0.36,  rx: 0.48, ry_k: 0.62, ar: 0.857, shape: 'diamond', w0: 0.6, w1: 1.2, label: { img: 'label_soap_paopao', size: 1.0 } },
  milk:   { img: 'milk_hetang',cx: 0.50, cy: 0.33,  rx: 0.50, ry_k: 0.61, ar: 0.922, shape: 'diamond', w0: 0.6, w1: 1.2, label: { img: 'label_milk_hetang', size: 1.05 } },
};
WW.ASSET_SRC = {
  water: 'assets/water_tile.webp', caustic: 'assets/caustic.png', shadow: 'assets/shadow.png',
  pad_lily: 'assets/pad_lily.png', pad_wood: 'assets/pad_wood.png', pad_lily_sil: 'assets/pad_lily_sil.png', pad_wood_sil: 'assets/pad_wood_sil.png',
  expressbox: 'assets/plat/expressbox.png', expressbox_sil: 'assets/plat/expressbox_sil.png',
  soap: 'assets/plat/soap.png', soap_sil: 'assets/plat/soap_sil.png',
  raft: 'assets/plat/raft.png', raft_sil: 'assets/plat/raft_sil.png',
  cap_wawa: 'assets/plat/cap_wawa.png', cap_wawa_sil: 'assets/plat/cap_wawa_sil.png',
  tin_paopao: 'assets/plat/tin_paopao.png', tin_paopao_sil: 'assets/plat/tin_paopao_sil.png',
  milk_hetang: 'assets/plat/milk_hetang.png', milk_hetang_sil: 'assets/plat/milk_hetang_sil.png',
  label_expressbox_wawakuaidi: 'assets/plat/label_expressbox_wawakuaidi.png',
  label_raft_hetanghao: 'assets/plat/label_raft_hetanghao.png', label_soap_paopao: 'assets/plat/label_soap_paopao.png',
  label_cap_wawa: 'assets/plat/label_cap_wawa.png',
  label_tin_paopao: 'assets/plat/label_tin_paopao.png',
  label_milk_hetang: 'assets/plat/label_milk_hetang.png',
  frog_front: 'assets/ui/frog_front.png', carp_up: 'assets/deco/carp_up.png', crab: 'assets/deco/crab.png', lobster: 'assets/deco/lobster.png', shrimp: 'assets/deco/shrimp.png',
  coin_hud: 'assets/ui/coin_hud.png', coin_fly: 'assets/ui/coin_fly.png', revive_icon: 'assets/ui/revive.png',

  tadpole: 'assets/deco/tadpole.png', waterweed_1: 'assets/deco/waterweed_1.png', waterweed_2: 'assets/deco/waterweed_2.png', waterweed_3: 'assets/deco/waterweed_3.png',
  stone_1: 'assets/deco/stone_1.png', stone_2: 'assets/deco/stone_2.png', duckweed_cluster: 'assets/deco/duckweed_cluster.png',
  lotus_flower: 'assets/deco/lotus_flower.png', small_lily_leaf: 'assets/deco/small_lily_leaf.png', bubbles: 'assets/deco/bubbles.png',
  idle: 'assets/frames/idle.png', charge_1: 'assets/frames/charge_1.png', charge_2: 'assets/frames/charge_2.png',
  takeoff: 'assets/frames/takeoff.png', rise: 'assets/frames/rise.png', fly: 'assets/frames/fly.png',
  fall: 'assets/frames/fall.png', land: 'assets/frames/land.png',
  water_1: 'assets/frames/water_1.png', water_2: 'assets/frames/water_2.png',
  water_3: 'assets/frames/water_3.png', water_4: 'assets/frames/water_4.png',
};
WW.PIVOT = { ground: [0.5, 1900 / 2048], water: [0.5, 1640 / 2048] };
WW.WATER_SEQ = [['water_1', 0.10], ['water_2', 0.14], ['water_3', 0.16], ['water_4', 0.50]];

// ---- v10: difficulty curve — monotonic & continuous in the GAP INDEX g (gap g is crossed on jump g; gap 1 = START_GAP, gap 2 = EARLY range).
// Rows [g, gapMin, gapMax, padDiamMin, padDiamMax, centreRadius], linearly interpolated between rows, clamped after the last.
// Indexed by platform index (not score), so the 7-ahead path generation has no lag and a revive never resets difficulty.
WW.DIFFICULTY = {
  CURVE: [
    [  3, 260, 460, 230, 300, 0.22],   // easy start (avg gap ≈ 360)
    [ 10, 266, 490, 227, 297, 0.22],
    [ 30, 281, 605, 215, 288, 0.21],   // ≈ v8 range by jump 30 (≈ score 60 for casual play)
    [ 60, 296, 640, 205, 278, 0.20],
    [100, 310, 670, 197, 268, 0.19],
    [150, 320, 690, 190, 260, 0.18],
    [250, 335, 720, 190, 250, 0.17],   // ceiling (clamped after): max hold reach is 838 px, so always reachable
  ],
  TIERS: [10, 20, 30, 45, 60, 80, 100, 125, 150],   // '难度提升啦！' toast when the frog reaches these jump counts
};
// ---- v9: progression (等级系统). XP per run = score + CENTER_BONUS × centre hits + PB_BONUS on a new personal best.
WW.XP = { CENTER_BONUS: 1, PB_BONUS: 20, STORE_KEY: 'ww_prog_v1' };
// [level, total XP needed, title]  — curve: 50·(L−1)^1.9 rounded to 10 (≈45 XP per casual run → Lv2 after 1–2 runs, Lv10 after ~70 runs ≈ 1 week)
WW.LEVELS = [
  [ 1,     0, '小蝌蚪'],
  [ 2,    50, '长尾蝌蚪'],
  [ 3,   190, '长腿蝌蚪'],
  [ 4,   400, '小青蛙'],
  [ 5,   700, '跳跳蛙'],
  [ 6,  1060, '荷叶新手'],
  [ 7,  1500, '荷叶常客'],
  [ 8,  2020, '水花小将'],
  [ 9,  2600, '涟漪达人'],
  [10,  3250, '池塘跑者'],
  [11,  3970, '莲叶飞侠'],
  [12,  4760, '露珠骑士'],
  [13,  5620, '蜻蜓猎手'],
  [14,  6540, '月光跳客'],
  [15,  7530, '浮萍旅人'],
  [16,  8580, '荷塘达人'],
  [17,  9700, '水草探险家'],
  [18, 10880, '鲤鱼之友'],
  [19, 12130, '金莲跳将'],
  [20, 13450, '池塘勇士'],
  [21, 14820, '雨荷大师'],
  [22, 16260, '风之跳客'],
  [23, 17770, '虹桥蛙侠'],
  [24, 19330, '星夜蛙仙'],
  [25, 20960, '池塘守护者'],
  [26, 22650, '荷塘蛙长'],
  [27, 24400, '荷塘元老'],
  [28, 26220, '传说之蛙'],
  [29, 28090, '蛙中之王'],
  [30, 30030, '荷塘蛙王']
];
// Unlocks by level. pads: platform types entering the spawn pool. deco: pond life / decorations added to the world.
// skins: colour-tint variants of the canonical frog (hue shift on the green body only; hue° target, sat ×, light ×).
WW.UNLOCKS = {
  pads: { lily: 1, wood: 1, cap: 2, tin: 3, milk: 5, soap: 7, box: 9, raft: 12 },
  deco: { lobster: 4, lotus: 5, shrimp: 8, lotus_bloom: 17, bubbles_more: 22 },
  skins: [
    { id: 'classic', name: '原色',   lv: 1,  hue: null, sat: 1,    light: 1 },
    { id: 'lime',    name: '青柠',   lv: 3,  hue: 105,  sat: 1.25, light: 1.10 },
    { id: 'gold',    name: '金蛙',   lv: 6,  hue: 50,   sat: 1.6,  light: 1.38 },
    { id: 'sakura',  name: '樱粉',   lv: 10, hue: 348,  sat: 0.62, light: 1.40 },
    { id: 'ice',     name: '冰蓝',   lv: 15, hue: 195,  sat: 0.95, light: 1.10 },
    { id: 'violet',  name: '紫霞',   lv: 20, hue: 272,  sat: 0.80, light: 1.02 },
    { id: 'ember',   name: '赤金蛙王', lv: 30, hue: 14,   sat: 1.30, light: 1.08 },
    // v13: non-level skins (by: coins | checkin | limited) — lv 1 so they never appear as level rewards
    { id: 'mint',    name: '薄荷',   lv: 1, by: 'coins',   cost: 80000, tier: 'rare', hue: 165, sat: 0.85, light: 1.22 },
    { id: 'lotus',   name: '荷花仙', lv: 1, by: 'checkin', day: 7,    hue: 320, sat: 0.75, light: 1.30 },
    { id: 'codex',   name: '图鉴大师', lv: 1, by: 'codex', hue: 40, sat: 1.4, light: 1.25 },
    { id: 'cream',   name: '奶黄蛙', lv: 1, by: 'coins', tier: 'common', hue: 52,  sat: 0.75, light: 1.45 },
    { id: 'pinky',   name: '蜜桃蛙', lv: 1, by: 'coins', tier: 'common', hue: 340, sat: 0.7,  light: 1.38 },
    { id: 'sky',     name: '天蓝蛙', lv: 1, by: 'coins', tier: 'common', hue: 200, sat: 0.85, light: 1.30 },
    { id: 'amber',   name: '琥珀蛙', lv: 1, by: 'coins', tier: 'rare',   hue: 32,  sat: 1.35, light: 1.12, fx: 'sheen' },
    { id: 'jade',    name: '翡翠蛙', lv: 1, by: 'coins', tier: 'epic',   hue: 150, sat: 1.2,  light: 1.05, fx: 'glow', jfx: 'leaf' },
    { id: 'king',    name: '金冠蛙王', lv: 1, by: 'coins', tier: 'legendary', hue: 46, sat: 1.7, light: 1.35, fx: 'crown' },
    { id: 'rainbow', name: '彩虹蛙', lv: 1, by: 'coins', tier: 'legendary', hue: 285, sat: 0.9, light: 1.25, fx: 'rainbow' },
    { id: 'starry',  name: '星夜', fx: 'glow', jfx: 'stars',  lv: 1, by: 'limited', cost: 200000, tier: 'epic', until: '2026-11-30', hue: 228, sat: 0.9, light: 0.85 },
  ],
};
WW.UNLOCK_NAMES = { lily: '荷叶', wood: '圆木台', cap: '蛙蛙汽水瓶盖', tin: '泡泡糖罐', milk: '荷塘牛奶盒', soap: '泡泡香皂', box: '蛙蛙快递盒', raft: '荷塘号竹筏',
  lobster: '小龙虾', lotus: '荷花', shrimp: '小虾', koi_gold: '金色锦鲤', koi_white_red: '红白锦鲤', koi_school: '更多锦鲤', lotus_bloom: '荷花满塘', bubbles_more: '泡泡池' };
// ---- v10: 蛙蛙币 economy + revive (economy.js / revive.js)
WW.ECON = {
  STORE_KEY: 'ww_eco_v1',
  COIN_LAND: 100, COIN_CENTER: 200, COMBO_BONUS: 100,   // v11: all coin amounts are multiples of 100            // per successful landing
  COMBO_BONUS_EVERY: 3,                    // + floor(combo / 3) extra on centre-hit combos (×3 → +1, ×6 → +2 …)
  EXCHANGE_COINS: 50000, COIN_VER: 2, COIN_UNIT: 100, REVIVE_MAX_HOLD: 5, // 兑换: 100 蛙蛙币 = 1 复活币, hold at most 5
  AD_REVIVES_PER_RUN: 3,   // v15.20: independent limits — ads 3/run, 复活币 as many as held (hold cap REVIVE_MAX_HOLD), share 1/run; no total cap
  REVIVE_COUNTDOWN: 5, AD_SECONDS: 3,
  FLY_TIME: 0.6, FLY_STAGGER: 0.09,        // coin fly-to-HUD
};
// ---- v10: feedback (feedback.js)
// !!! PLACEHOLDER DATA !!! — percentile toasts use this made-up log-normal score distribution until the server supplies real stats.
WW.PERCENTILE = { PLACEHOLDER: true, MEDIAN: 25, SIGMA: 0.9, MILESTONES: [10, 20, 30, 50, 80, 100, 150, 200, 300, 500] };
WW.FEEDBACK = {
  TOAST_Y: 300, SUMMARY_TIME: 1.0, TOAST_TIME: 1.5, TOAST_IN: 0.25, TOAST_OUT: 0.3, TOAST_GAP: 0.12,
  PB_NEAR: 5,                              // '还差 N 分破纪录' when within this many points
  COMBO: [null, null, ['不错', '#bff3ff'], ['漂亮！', '#c8ff9a'], ['太棒了！', '#ffe27a']],   // index = combo; ≥5 → '完美连击 ×N'
  COMBO_MAX_COLOR: '#ffb15c', PUNCH: 0.035, PUNCH_TIME: 0.28,
  LEVELUP_TIME: 2.4,
};

// ---- v12: juice & variety (juice.js)
WW.JUICE = {
  SLOWMO_TIME: 0.1, SLOWMO_SCALE: 0.3,              // real seconds of slow-mo after a centre hit, time scale
  REWARD_EVERY: [15, 20], REWARD_LEN: 2, REWARD_SIZE: 1.08, REWARD_COINS: 300,   // 'reward moment': 2 slightly larger platforms, +3 coins each
  FLY_EVERY: [7, 13], FLY_FIRST: 5, FLY_LIFE: 7, FLY_SWAY: 95, FLY_CATCH_R: 58, FLY_COINS: 5000,   // dragonfly (night: firefly) on the jump arc
  NEAR_MISS: 0.6,                                    // '差一点点！' when the landing missed the rim by < 0.6 × r
  YAWN_AFTER: 5, YAWN_EVERY: 6,
  GRADE: { DUSK: [25, 45], NIGHT: [55, 80], DUSK_RGB: [255, 206, 160], DUSK_A: 0.32, NIGHT_RGB: [96, 120, 190], NIGHT_A: 0.42 },   // by jump count
  FIREFLIES: 12,
  GOALS: [   // per-run mini-goal pool (type, n, reward coins); pad goals only when that platform is unlocked
    { type: 'pad', pad: 'cap', n: 3, reward: 6000, text: '本局跳上 3 个瓶盖', chip: '瓶盖' },
    { type: 'pad', pad: 'tin', n: 3, reward: 6000, text: '本局跳上 3 个糖果罐', chip: '糖果罐' },
    { type: 'pad', pad: 'box', n: 2, reward: 6000, text: '本局跳上 2 个快递盒', chip: '快递盒' },
    { type: 'streak', n: 3, reward: 8000, text: '连续 3 次跳中心', chip: '连续中心' },
    { type: 'centers', n: 5, reward: 6000, text: '本局跳中心 5 次', chip: '中心' },
    { type: 'score', n: 40, reward: 6000, text: '本局得分达到 40', chip: '得分' },
    { type: 'jumps', n: 20, reward: 5000, text: '本局跳 20 次', chip: '跳跃' },
    { type: 'variety', n: 4, reward: 7000, text: '跳上 4 种不同的载具', chip: '载具种类' },
    { type: 'catch', n: 1, reward: 5000, text: '抓到 1 只蜻蜓', chip: '蜻蜓' },
  ],
};

// ---- v13: daily tasks, 7-day check-in, skin centre (meta.js / metaui.js) ----
WW.META = {
  STORE_KEY: 'ww_meta_v1',
  TASKS_PER_DAY: 3,
  TASKS: [   // stat: summed per run, or max'd when max: true
    { id: 'runs',    text: '完成 2 局游戏',      n: 2,  stat: 'runs',    coins: 3000, xp: 20 },
    { id: 'score',   text: '单局得分达到 30',    n: 30, stat: 'score',   max: true, coins: 4000, xp: 30 },
    { id: 'centers', text: '累计跳中心 8 次',    n: 8,  stat: 'centers', coins: 4000, xp: 30 },
    { id: 'jumps',   text: '累计跳跃 40 次',     n: 40, stat: 'jumps',   coins: 3000, xp: 25 },
    { id: 'fly',     text: '抓到 1 只蜻蜓',      n: 1,  stat: 'catch',   coins: 5000, xp: 30 },
    { id: 'goal',    text: '完成 1 个本局目标',  n: 1,  stat: 'goals',   coins: 4000, xp: 30 },
    { id: 'coins',   text: '赚取 80 蛙蛙币',     n: 80, stat: 'coins',   coins: 3000, xp: 20 },
    { id: 'combo',   text: '单局连击达到 4',     n: 4,  stat: 'combo',   max: true, coins: 5000, xp: 35 },
  ],
  CHECKIN: [2000, 3000, 4000, 5000, 6000, 8000, 10000],   // coins per day; day 7 also gives the 荷花仙 skin (200 coins instead once owned)
  CHECKIN_SKIN: 'lotus', CHECKIN_SKIN_DUP: 20000,
};

// ---- v11: bonus platforms (landing doubles that jump's score + coins; stacks with a centre hit) ----
WW.BONUS_PADS = { cap: { mul: 2, name: '蛙蛙汽水' } };

// ---- v14: 池塘图鉴 (codex.js). Entries unlock the first time they are seen (creatures within SEE_R of a landing / dragonfly appears) or landed on (platforms).
WW.CODEX = {
  SEE_R: 520,
  // v14.3 rarity: 0 普通 / 1 稀有 / 2 史诗 / 3 传说 — reward per new entry, frame colours, set bonus for collecting a whole tier
  TIERS: [
    { name: '普通', col: '#8fd17a', col2: '#4f9a5a', reward: 500,  set: 3000 },
    { name: '稀有', col: '#5ab0ff', col2: '#2f6fd0', reward: 1000, set: 6000 },
    { name: '史诗', col: '#c48bff', col2: '#7a45d8', reward: 2000, set: 12000 },
    { name: '传说', col: '#ffd35a', col2: '#e0892a', reward: 5000, set: 20000 },
  ],
  ALL_SKIN: 'codex',   // collecting all entries gives the 图鉴大师 skin
  ENTRIES: [   // [id, cat, name, img key (null = drawn), description, tier, hint while locked]
    ['lily', 'pad', '荷叶', 'pad_lily', '池塘里最软的床，蛙蛙的老家', 0, '出发的地方就有'],
    ['wood', 'pad', '圆木台', 'pad_wood', '年轮一圈圈，站着特别稳', 0, '跳几下就能遇到'],
    ['cap', 'pad', '瓶盖', 'cap_wawa', '蛙蛙汽水的盖子，跳上去奖励翻倍！', 1, 'Lv2 后漂进池塘'],
    ['tin', 'pad', '糖果罐', 'tin_paopao', '泡泡糖罐，闻起来甜甜的', 1, 'Lv3 后出现'],
    ['box', 'pad', '快递盒', 'expressbox', '蛙蛙快递，使命必达，呱！', 1, 'Lv9 后送达池塘'],
    ['raft', 'pad', '木筏', 'raft', '荷塘号出航，船长是你', 2, 'Lv12 后起航'],
    ['soap', 'pad', '香皂', 'soap', '滑溜溜，跳之前先站稳', 2, 'Lv7 后偶尔出现'],
    ['milk', 'pad', '牛奶盒', 'milk_hetang', '荷塘牛奶，喝了跳得更高', 3, 'Lv5 后跳远处常见'],
    ['carp', 'pond', '鲤鱼', 'carp_up', '游得飞快的老住户，一吓就跑', 0, '在水里游来游去'],
    ['tadpole', 'pond', '小蝌蚪', 'tadpole', '在找妈妈，妈妈就是你！', 0, '水草边成群出没'],
    ['lotus_flower', 'pond', '荷花', 'lotus_flower', '出淤泥而不染，香香的', 0, 'Lv5 后在水面开放'],
    ['shrimp', 'pond', '小虾', 'shrimp', '一弹一弹地倒着游', 1, 'Lv8 后在浅水跳动'],
    ['crab', 'pond', '小螃蟹', 'crab', '只会横着走，跑得可快了', 2, '躲在石头旁边'],
    ['dragonfly', 'pond', '蜻蜓', null, '抓到它有大把蛙蛙币', 2, '跳几次后会飞过来'],
    ['lobster', 'pond', '小龙虾', 'lobster', '举着大钳子，其实很胆小', 3, 'Lv4 后在深水区出没'],
  ],
};
// ---- v14: late-game variety (late.js), layered on WW.DIFFICULTY (gaps untouched). g = platform/gap index (jump count).
// [from, to] ramps are linear in g and clamped. MIN_LV gates each mechanic by player level (like WW.UNLOCKS.pads).
WW.LATE = {
  DRIFT:  { FROM: 40, MIN_LV: 3, CHANCE: [0.25, 0.5], RAMP: [40, 140], AMP: [26, 44], PERIOD: [4.6, 3.6] },   // px half-amplitude along x, seconds per cycle; stops once landed on
  SHRINK: { FROM: 70, MIN_LV: 5, CHANCE: [0.15, 0.3], RAMP: [70, 170], DELAY: 0.7, TIME: 1.6, TO: 0.8 },     // after landing: wait, then shrink to TO × size (frog slides inward with it)
  RAIN:   { FROM: 50, MIN_LV: 2, EVERY: [25, 40], LEN: [10, 16], STREAKS: 150, ALPHA: 0.5, RIPPLES_PER_S: 22, PAD_SPLASH_PER_S: 9, FADE: 2.5, TINT: 'rgba(28,52,88,0.3)', SLANT: 0.2, THUNDER: [18, 30], DIM: 0.3 },   // v15.16 richer rain
  FOG:    { FROM: 90, MIN_LV: 4, EVERY: [35, 50], LEN: [10, 14], ALPHA: 0.42, CLEAR_R: 0.38, FADE: 2.0 },      // vignette: clear inner radius (× screen height)
  MSG: { drift: '小心！载具开始漂了', shrink: '载具会缩小，落地快跳！', rain: '风雨无阻！金币 +20%', fog: '起雾了，看仔细哦',
    wind: '迎风而上！金币 +20%', sun: '阳光正好！', leaves: '落叶飘飘～', firefly: '萤火虫出来啦', rainbow: '彩虹出现！跳中心奖励×2' },
};
WW.META.TASKS.push({ id: 'codex', text: '图鉴新收录 1 种', n: 1, stat: 'codex', coins: 3000, xp: 20 });

// ---- v14.4 weather scheduler (late.js): one spell at a time, by jump count. heavy = rain/fog never back-to-back.
WW.WEATHER = {
  FIRST: [15, 20], RAIN_FIRST: [15, 20], RAIN_FIRST_LEN: [8, 11], RAIN_LEN: [8, 11], /* v15.19: first spell of every run = rain at jumps 15–20 */ GAP: [4, 8], LEN: [6, 9], FADE: 2.0,   // jumps until first spell, jumps between spells, spell length; cross-fade seconds
  POOL: { rain: { w: 5, from: 15, heavy: true }, fog: { w: 1.5, from: 50, heavy: true }, wind: { w: 2.5, from: 15 }, sun: { w: 2, from: 15 },
          leaves: { w: 2, from: 15 }, firefly: { w: 4, from: 15, night: true } },   // firefly only while night grade > 0.5
  RAIN_COIN_MUL: 1.2, RAINBOW_LEN: 4, WIND_COIN_MUL: 1.2, WIND_DRIFT: 18, WIND_BOB: 5, RAINBOW_CENTER_MUL: 2,   // right after rain; centre-hit coins ×2
  WIND_SWAY: 3.5, WIND_STREAKS: 10, PETALS: 8, SUN_GLINTS: 22, SUN_TINT: 'rgba(255,224,150,0.07)', LEAVES: 7, FIREFLIES: 16,
};

// ---- v14.5 HUD lanes (750×1334 logical; the canvas is letterboxed, so every phone shape keeps this layout)
// row 1 (y 86–196): left coins (x 26 … ≤236) + revive count, centre score (between the blocks, font shrinks to fit), right XP badge (x 486–724)
// lane 2: mini-goal chip y 214–254, centred, max 300 wide.  lane 3: toasts / level-up ribbon centred on TOAST_Y 300.  codex reveal card below (cy 520).
WW.HUD = { ROW_Y: 80, ROW_H: 80, R: 24, BW: 210, XL: 24, XC: 270, XR: 516, FILL: 'rgba(16,72,70,0.55)',   // v15.1 three equal blocks, symmetric margins 24, gaps 36
  COIN_MAX_W: 210, SCORE_L: 270, SCORE_R: 480, GOAL_Y: 214, GOAL_W: 300, TOAST_Y: 300, REVEAL_Y: 520 };

// ---- v15 social (social.js / platform.js / socialui.js) — all mocked in the web prototype
WW.SOCIAL = {
  SHARE_REWARD: 500, SHARE_REVIVES_PER_RUN: 1,   // first share of the day; share-revive cap per run (independent)
  REPLIES: ['加油', '来比一比', '厉害'],          // preset replies only (no free text → no UGC moderation in WeChat)
  NAMES: ['荷叶小跳', '蝌蚪阿呆', '泡泡糖蛙', '睡莲公主', '跳跳虎皮蛙', '小绿豆', '池塘第一跳', '呱呱队长', '青青草蛙', '月光蛙仙',
          '露珠宝宝', '水花大王', '浮萍旅人', '蜻蜓猎手', '胖胖蛙', '蹦蹦糖', '雨荷小姐', '小锦哥', '荷塘夜跑', '蛙蛙不睡觉'],
};
WW.META.TASKS.push({ id: 'share', text: '分享 1 次游戏', n: 1, stat: 'share', coins: 2000, xp: 15 });

// v15.2 long-term prices (coin skins by tier; level / check-in / codex skins stay free once earned). Typical 30-jump run ≈ 9–11k coins.
WW.SKIN_PRICES = { common: 200000, rare: 800000, epic: 1000000, legendary: 5000000 };
WW.UNLOCKS.skins.forEach(s => { if (s.tier && WW.SKIN_PRICES[s.tier]) s.cost = WW.SKIN_PRICES[s.tier]; });

// ---- v15.3 cheerful fall lines (picked in juice.js on splash; never the same twice in a row). {n} = points to PB.
WW.FAIL_LINES = {
  any: ['扑通！蛙蛙去洗澡啦～', '呱！脚滑了一下', '这水有点凉…再来！', '顺便游个泳吧', '鲤鱼：你怎么下来了？', '不是掉水，是潜水训练！',
        '螃蟹：欢迎光临水底！', '呱呱，水花打几分？', '蛙蛙表示：我是故意的', '凉快！夏天就该这样', '喝了一口荷塘水，甜的！',
        '水底探险模式开启～', '小蝌蚪们在鼓掌！', '刚才那下很帅，真的', '泡泡：咕噜咕噜～', '换个姿势再跳一次！',
        '荷叶：下次等等我嘛', '扑通一声，满分水花！', '休息一下，马上回来', '呱～风有点大哦'],
  short: ['差一点点就到了！', '腿再长一点就好啦', '就差一小步！', '下次多蓄一秒力～'],
  over:  ['跳太猛飞过头啦！', '力气太大，收着点～', '飞过头了，蛙蛙太强了', '这一跳差点上天！'],
  pb:    ['就差 {n} 分破纪录，这水不甘心！', '离新纪录只差 {n} 分！再来！'],
  PB_NEAR: 5, POP_DELAY: 0.45, POP_TIME: 0.9,
};
WW.SKIN_TIERS = { common: ['普通', '#8fd17a', '#4f9a5a'], rare: ['稀有', '#5ab0ff', '#2f6fd0'], epic: ['史诗', '#c48bff', '#7a45d8'], legendary: ['传说', '#ffd35a', '#e0892a'] };

