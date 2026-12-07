// Crafted toy meshes for the pond. Unit forms, Y up, XZ radius about 1, Y from 0 to 1
// unless a mesh is noted otherwise. Vertex color is albedo; the skin tint multiplies it.
// One shared sun in the world shader lights every mesh. No fingerprints, no outlines.
WW.Toy = (function () {
  function B() { this.P = []; this.N = []; this.C = []; this.I = []; }
  B.prototype.add = function (x, y, z, cr, cg, cb) {
    const i = this.P.length / 3;
    this.P.push(x, y, z); this.N.push(0, 1, 0); this.C.push(cr, cg, cb);
    return i;
  };
  B.prototype.tri = function (a, b, c) { this.I.push(a, b, c); };
  B.prototype.quad = function (a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); };
  B.prototype.finish = function (flat) {
    const n = new Float32Array(this.P.length);
    const acc = flat ? null : new Float32Array(this.P.length / 3);
    for (let i = 0; i < this.I.length; i += 3) {
      const ia = this.I[i] * 3, ib = this.I[i + 1] * 3, ic = this.I[i + 2] * 3;
      const ax = this.P[ib] - this.P[ia], ay = this.P[ib + 1] - this.P[ia + 1], az = this.P[ib + 2] - this.P[ia + 2];
      const bx = this.P[ic] - this.P[ia], by = this.P[ic + 1] - this.P[ia + 1], bz = this.P[ic + 2] - this.P[ia + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      if (flat) {
        this.N[ia] = nx; this.N[ia + 1] = ny; this.N[ia + 2] = nz;
        this.N[ib] = nx; this.N[ib + 1] = ny; this.N[ib + 2] = nz;
        this.N[ic] = nx; this.N[ic + 1] = ny; this.N[ic + 2] = nz;
      } else {
        n[ia] += nx; n[ia + 1] += ny; n[ia + 2] += nz;
        n[ib] += nx; n[ib + 1] += ny; n[ib + 2] += nz;
        n[ic] += nx; n[ic + 1] += ny; n[ic + 2] += nz;
        acc[this.I[i]]++; acc[this.I[i + 1]]++; acc[this.I[i + 2]]++;
      }
    }
    if (!flat) {
      for (let i = 0; i < n.length; i += 3) {
        n[i + 1] += 0.35;
        const L = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
        this.N[i] = n[i] / L; this.N[i + 1] = n[i + 1] / L; this.N[i + 2] = n[i + 2] / L;
      }
    }
    return { pos: this.P, nrm: this.N, col: this.C, idx: this.I };
  };
  function box(b, x0, y0, z0, x1, y1, z1, cols) {
    const c = cols || [[0.9, 0.9, 0.9], [0.7, 0.7, 0.7], [1, 1, 1]];
    const s = c[0], t = c[2] || c[0], u = c[1];
    function face(p, col) {
      const i = p.map(function (q) { return b.add(q[0], q[1], q[2], col[0], col[1], col[2]); });
      b.quad(i[0], i[1], i[2], i[3]);
    }
    face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], s);
    face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], s);
    face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], u);
    face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], u);
    face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], t);
    face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], u);
  }
  function disc(b, y, r, seg, col, up) {
    const c = b.add(0, y, 0, col[0], col[1], col[2]);
    const ring = [];
    for (let s = 0; s <= seg; s++) {
      const a = s / seg * Math.PI * 2;
      ring.push(b.add(Math.cos(a) * r, y, Math.sin(a) * r, col[0], col[1], col[2]));
    }
    for (let s = 0; s < seg; s++) up ? b.tri(c, ring[s], ring[s + 1]) : b.tri(c, ring[s + 1], ring[s]);
    return ring;
  }
  function tube(b, rings, seg) {
    const rows = rings.map(function (rg) {
      const row = [];
      for (let s = 0; s <= seg; s++) {
        const a = s / seg * Math.PI * 2, cx = Math.cos(a), sz = Math.sin(a);
        row.push(b.add(rg.x + cx * rg.rx, rg.y + sz * rg.ry, rg.z, rg.c[0], rg.c[1], rg.c[2]));
      }
      return row;
    });
    for (let i = 0; i < rows.length - 1; i++) {
      for (let s = 0; s < seg; s++) b.quad(rows[i][s], rows[i + 1][s], rows[i + 1][s + 1], rows[i][s + 1]);
    }
  }
  // Stacked rings in the ground plane. Y is up, so a can, a coin and a frog read from above.
  function lathe(b, rings, seg) {
    const rows = rings.map(function (rg) {
      const row = [];
      const rz = rg.rz == null ? rg.rx : rg.rz;
      for (let s = 0; s <= seg; s++) {
        const a = s / seg * Math.PI * 2;
        row.push(b.add((rg.ox || 0) + Math.cos(a) * rg.rx, rg.y, (rg.oz || 0) + Math.sin(a) * rz, rg.c[0], rg.c[1], rg.c[2]));
      }
      return row;
    });
    for (let i = 0; i < rows.length - 1; i++) {
      for (let s = 0; s < seg; s++) b.quad(rows[i][s], rows[i][s + 1], rows[i + 1][s + 1], rows[i][s + 1]);
    }
    const top = rings[rings.length - 1], bot = rings[0];
    const ct = b.add(top.ox || 0, top.y, top.oz || 0, top.c[0], top.c[1], top.c[2]);
    const cb = b.add(bot.ox || 0, bot.y, bot.oz || 0, bot.c[0], bot.c[1], bot.c[2]);
    const topRow = rows[rows.length - 1], botRow = rows[0];
    for (let s = 0; s < seg; s++) {
      b.tri(ct, topRow[s], topRow[s + 1]);
      b.tri(cb, botRow[s + 1], botRow[s]);
    }
    return rows;
  }

  function lily() {
    const b = new B(), N = 24, a0 = 0.58, a1 = Math.PI * 2 - 0.58;
    const rim = [0.28, 0.66, 0.22], leaf = [0.62, 0.9, 0.34], heart = [0.98, 0.94, 0.4], under = [0.16, 0.42, 0.18], vein = [0.32, 0.7, 0.24];
    function ring(rf, y, col) {
      const row = [];
      for (let i = 0; i <= N; i++) {
        const a = a0 + (a1 - a0) * (i / N);
        const wob = 1 + 0.028 * Math.sin(a * 5);
        row.push(b.add(Math.cos(a) * rf * wob, y, Math.sin(a) * rf * wob, col[0], col[1], col[2]));
      }
      return row;
    }
    const heartR = ring(0.34, 0.8, heart);
    const leafIn = ring(0.62, 0.74, leaf);
    const leafOut = ring(0.9, 0.7, leaf);
    const lip = ring(1.05, 0.98, rim);
    const wall = ring(1.0, 0.18, under);
    const sole = ring(0.92, 0.04, under);
    const hub = b.add(0, 0.84, 0.02, heart[0], heart[1], heart[2]);
    const soleC = b.add(0, 0.03, 0, under[0], under[1], under[2]);
    for (let i = 0; i < N; i++) {
      b.tri(hub, heartR[i], heartR[i + 1]);
      b.quad(heartR[i], heartR[i + 1], leafIn[i + 1], leafIn[i]);
      b.quad(leafIn[i], leafIn[i + 1], leafOut[i + 1], leafOut[i]);
      b.quad(leafOut[i], leafOut[i + 1], lip[i + 1], lip[i]);
      b.quad(wall[i], lip[i], lip[i + 1], wall[i + 1]);
      b.quad(sole[i], wall[i], wall[i + 1], sole[i + 1]);
      b.tri(soleC, sole[i + 1], sole[i]);
    }
    const n0 = [Math.cos(a0), Math.sin(a0)], n1 = [Math.cos(a1), Math.sin(a1)];
    function cut(nx, nz) {
      const A = b.add(0, 0.05, 0, under[0], under[1], under[2]);
      const B0 = b.add(nx, 0.08, nz, under[0], under[1], under[2]);
      const C0 = b.add(nx * 1.05, 0.98, nz * 1.05, rim[0], rim[1], rim[2]);
      const D0 = b.add(0, 0.84, 0, heart[0], heart[1], heart[2]);
      b.quad(A, B0, C0, D0);
    }
    cut(n0[0], n0[1]); cut(n1[0], n1[1]);
    for (let v = 0; v < 6; v++) {
      const a = a0 + (a1 - a0) * ((v + 0.5) / 6);
      const s = 0.03;
      const p0 = b.add(Math.cos(a) * 0.28, 0.9, Math.sin(a) * 0.28, vein[0], vein[1], vein[2]);
      const p1 = b.add(Math.cos(a) * 0.92, 0.96, Math.sin(a) * 0.92, vein[0], vein[1], vein[2]);
      const q0 = b.add(Math.cos(a) * 0.28 + Math.cos(a + 1.57) * s, 0.9, Math.sin(a) * 0.28 + Math.sin(a + 1.57) * s, vein[0], vein[1], vein[2]);
      const q1 = b.add(Math.cos(a) * 0.92 + Math.cos(a + 1.57) * s, 0.96, Math.sin(a) * 0.92 + Math.sin(a + 1.57) * s, vein[0], vein[1], vein[2]);
      b.quad(p0, q0, q1, p1);
    }
    return b.finish(false);
  }
  function wood() {
    const b = new B(), seg = 20;
    const bark = [0.55, 0.34, 0.16], ringA = [0.78, 0.55, 0.28], ringB = [0.62, 0.4, 0.18], end = [0.86, 0.66, 0.36];
    const rows = [];
    for (let k = 0; k < 4; k++) {
      const y = k / 3, r = k === 0 || k === 3 ? 0.96 : 1;
      const col = k === 1 || k === 2 ? bark : end;
      const row = [];
      for (let s = 0; s <= seg; s++) {
        const a = s / seg * Math.PI * 2;
        const rr = r * (1 + 0.03 * Math.sin(a * 3 + k));
        row.push(b.add(Math.cos(a) * rr, y, Math.sin(a) * rr, col[0], col[1], col[2]));
      }
      rows.push(row);
    }
    for (let k = 0; k < 3; k++) for (let s = 0; s < seg; s++) b.quad(rows[k][s], rows[k + 1][s], rows[k + 1][s + 1], rows[k][s + 1]);
    for (let band = 3; band >= 1; band--) {
      const r0 = band / 4, r1 = (band - 1) / 4, col = band % 2 ? ringA : ringB;
      const outer = [], inner = [];
      for (let s = 0; s <= seg; s++) {
        const a = s / seg * Math.PI * 2;
        outer.push(b.add(Math.cos(a) * r0, 1.02, Math.sin(a) * r0, col[0], col[1], col[2]));
        inner.push(b.add(Math.cos(a) * r1, 1.02, Math.sin(a) * r1, col[0], col[1], col[2]));
      }
      for (let s = 0; s < seg; s++) b.quad(inner[s], outer[s], outer[s + 1], inner[s + 1]);
    }
    const hub = b.add(0, 1.04, 0, 0.45, 0.28, 0.12);
    const hring = [];
    for (let s = 0; s <= seg; s++) {
      const a = s / seg * Math.PI * 2;
      hring.push(b.add(Math.cos(a) * 0.12, 1.04, Math.sin(a) * 0.12, 0.45, 0.28, 0.12));
    }
    for (let s = 0; s < seg; s++) b.tri(hub, hring[s], hring[s + 1]);
    return b.finish(false);
  }
  function crate() {
    const b = new B();
    box(b, -0.82, 0, -0.82, 0.82, 1, 0.82, [[0.72, 0.48, 0.22], [0.55, 0.34, 0.16], [0.84, 0.62, 0.32]]);
    box(b, -0.18, 1, -0.7, 0.18, 1.08, 0.7, [[0.93, 0.78, 0.42], [0.8, 0.62, 0.28], [0.96, 0.86, 0.55]]);
    return b.finish(true);
  }
  function tin() {
    const b = new B(), seg = 18;
    const silver = [0.82, 0.86, 0.9], band = [0.28, 0.62, 0.78], lip = [0.95, 0.96, 0.98];
    lathe(b, [
      { y: 0.02, rx: 0.78, c: silver },
      { y: 0.1, rx: 0.9, c: silver },
      { y: 0.36, rx: 0.94, c: silver },
      { y: 0.42, rx: 0.94, c: band },
      { y: 0.68, rx: 0.94, c: band },
      { y: 0.76, rx: 0.9, c: silver },
      { y: 0.9, rx: 1, c: lip },
      { y: 1, rx: 0.86, c: lip },
    ], seg);
    disc(b, 1.01, 0.86, seg, [0.9, 0.93, 0.96], true);
    return b.finish(false);
  }
  function bottleCap() {
    const b = new B(), seg = 16;
    const row = [];
    for (let s = 0; s <= seg; s++) {
      const a = s / seg * Math.PI * 2, fl = 0.86 + 0.1 * Math.sin(a * 8);
      row.push([
        b.add(Math.cos(a) * fl, 0.15, Math.sin(a) * fl, 0.92, 0.93, 0.95),
        b.add(Math.cos(a) * fl, 0.85, Math.sin(a) * fl, 0.95, 0.95, 0.97),
      ]);
    }
    for (let s = 0; s < seg; s++) b.quad(row[s][0], row[s + 1][0], row[s + 1][1], row[s][1]);
    disc(b, 1, 0.78, seg, [0.86, 0.16, 0.18], true);
    disc(b, 0.15, 0.8, seg, [0.75, 0.76, 0.78], false);
    return b.finish(false);
  }
  function milk() {
    const b = new B();
    box(b, -0.72, 0, -0.72, 0.72, 0.68, 0.72, [[0.96, 0.96, 0.93], [0.82, 0.84, 0.8], [0.98, 0.98, 0.96]]);
    box(b, -0.72, 0.38, -0.74, 0.72, 0.58, -0.7, [[0.25, 0.48, 0.82], [0.18, 0.36, 0.68], [0.35, 0.58, 0.9]]);
    const roof = [0.94, 0.94, 0.9];
    const a = b.add(-0.72, 0.68, -0.72, roof[0], roof[1], roof[2]);
    const c = b.add(0.72, 0.68, -0.72, roof[0], roof[1], roof[2]);
    const d = b.add(0.72, 0.68, 0.72, roof[0], roof[1], roof[2]);
    const e = b.add(-0.72, 0.68, 0.72, roof[0], roof[1], roof[2]);
    const r0 = b.add(0, 1, -0.72, roof[0], roof[1], roof[2]);
    const r1 = b.add(0, 1, 0.72, roof[0], roof[1], roof[2]);
    b.quad(a, c, r0, r0); b.tri(a, r0, e); b.tri(e, r0, r1); b.tri(c, d, r0); b.tri(d, r1, r0);
    b.quad(a, e, r1, r0);
    return b.finish(true);
  }
  function raft() {
    const b = new B();
    const cols = [[0.62, 0.48, 0.24], [0.74, 0.56, 0.28], [0.5, 0.36, 0.16]];
    for (let i = 0; i < 3; i++) {
      const z0 = -0.78 + i * 0.52, z1 = z0 + 0.4;
      box(b, -0.9, 0.15, z0, 0.9, 0.85, z1, [cols[i], [cols[i][0] * 0.7, cols[i][1] * 0.7, cols[i][2] * 0.7], [cols[i][0] * 1.15, cols[i][1] * 1.1, cols[i][2] * 1.05]]);
    }
    box(b, -0.7, 0, -0.9, -0.5, 0.3, 0.9, [[0.4, 0.26, 0.12], [0.32, 0.2, 0.1], [0.5, 0.34, 0.16]]);
    box(b, 0.5, 0, -0.9, 0.7, 0.3, 0.9, [[0.4, 0.26, 0.12], [0.32, 0.2, 0.1], [0.5, 0.34, 0.16]]);
    return b.finish(true);
  }
  function soap() {
    const b = new B();
    box(b, -0.9, 0.12, -0.62, 0.9, 0.88, 0.62, [[0.98, 0.72, 0.8], [0.9, 0.55, 0.68], [1, 0.86, 0.9]]);
    box(b, -0.55, 0.88, -0.18, 0.55, 1, 0.18, [[1, 0.96, 0.98], [0.95, 0.8, 0.88], [1, 1, 1]]);
    return b.finish(true);
  }
  function fish() {
    const b = new B(), seg = 12;
    const slices = [
      [-1, 0.08, 0.1], [-0.62, 0.28, 0.32], [-0.15, 0.46, 0.55], [0.28, 0.4, 0.46], [0.7, 0.22, 0.24], [1, 0.06, 0.07],
    ];
    const rows = slices.map(function (sl, si) {
      const row = [];
      for (let s = 0; s <= seg; s++) {
        const a = s / seg * Math.PI * 2;
        const white = Math.sin(a) < -0.2;
        const patch = (si === 1 || si === 2 || si === 3) && Math.cos(a) > 0.15 && Math.sin(a) > -0.05;
        const col = patch ? [0.98, 0.96, 0.9] : white ? [0.98, 0.9, 0.72] : [0.95, 0.5, 0.14];
        row.push(b.add(Math.cos(a) * sl[1], Math.sin(a) * sl[2], sl[0], col[0], col[1], col[2]));
      }
      return row;
    });
    for (let i = 0; i < rows.length - 1; i++) for (let s = 0; s < seg; s++) b.quad(rows[i][s], rows[i][s + 1], rows[i + 1][s + 1], rows[i + 1][s]);
    const nose = b.add(0, 0, 1.08, 0.98, 0.62, 0.2);
    for (let s = 0; s < seg; s++) b.tri(nose, rows[rows.length - 1][s + 1], rows[rows.length - 1][s]);
    return b.finish(false);
  }
  function tail() {
    const b = new B();
    const col = [0.98, 0.58, 0.2], edge = [0.92, 0.32, 0.12];
    const a = b.add(0, 0, 0, col[0], col[1], col[2]);
    const b1 = b.add(-0.15, 0.85, -0.15, edge[0], edge[1], edge[2]);
    const c = b.add(0.15, 0.85, -0.15, edge[0], edge[1], edge[2]);
    const d = b.add(-0.15, -0.85, -0.15, edge[0], edge[1], edge[2]);
    const e = b.add(0.15, -0.85, -0.15, edge[0], edge[1], edge[2]);
    const f = b.add(0, 0.15, -0.95, col[0], col[1], col[2]);
    const g = b.add(0, -0.15, -0.95, col[0], col[1], col[2]);
    b.quad(a, b1, c, f); b.quad(a, d, e, g); b.tri(b1, f, c); b.tri(d, g, e);
    return b.finish(false);
  }
  function fin() {
    const b = new B();
    const col = [0.98, 0.62, 0.28];
    const a = b.add(0, 0, 0.2, col[0], col[1], col[2]);
    const c = b.add(0.05, 0.9, -0.2, col[0], col[1], col[2]);
    const d = b.add(0.05, 0.15, -0.85, col[0], col[1], col[2]);
    b.tri(a, c, d);
    b.tri(a, d, c);
    return b.finish(false);
  }
  function crab() {
    const b = new B(), seg = 16;
    const shell = [0.9, 0.32, 0.16], rim = [0.72, 0.2, 0.1], belly = [0.96, 0.72, 0.55];
    const rows = [];
    for (let k = 0; k < 4; k++) {
      const y = [0, 0.28, 0.62, 0.92][k];
      const rad = [1, 1.02, 0.9, 0.62][k];
      const col = k === 0 ? belly : k === 3 ? [0.98, 0.45, 0.22] : shell;
      const row = [];
      for (let s = 0; s <= seg; s++) {
        const a = s / seg * Math.PI * 2;
        const scallop = 1 + (k < 3 ? 0.16 * Math.cos(a * 5) : 0);
        row.push(b.add(Math.cos(a) * rad * scallop * 1.15, y, Math.sin(a) * rad * scallop * 0.82, col[0], col[1], col[2]));
      }
      rows.push(row);
    }
    for (let k = 0; k < 3; k++) for (let s = 0; s < seg; s++) b.quad(rows[k][s], rows[k + 1][s], rows[k + 1][s + 1], rows[k][s + 1]);
    disc(b, 0.94, 0.58, seg, [0.98, 0.5, 0.26], true);
    disc(b, 0.01, 0.9, seg, rim, false);
    return b.finish(false);
  }
  function claw() {
    const b = new B();
    const col = [0.95, 0.42, 0.2], tip = [0.98, 0.7, 0.5];
    box(b, -0.28, 0, -0.2, 0.28, 0.45, 0.85, [col, [0.75, 0.28, 0.12], [1, 0.55, 0.3]]);
    box(b, -0.22, 0.35, 0.45, 0.22, 0.7, 1.05, [tip, col, tip]);
    box(b, -0.18, 0.02, 0.55, 0.18, 0.28, 1.15, [tip, col, [1, 0.8, 0.62]]);
    return b.finish(true);
  }
  function lobster() {
    const b = new B(), seg = 10;
    const col = [0.86, 0.24, 0.16], band = [0.62, 0.14, 0.1];
    const slices = [[-1, 0.22], [-0.55, 0.38], [-0.05, 0.42], [0.4, 0.34], [0.85, 0.2]];
    const rows = slices.map(function (sl, i) {
      const row = [];
      const c = i % 2 ? band : col;
      for (let s = 0; s <= seg; s++) {
        const a = s / seg * Math.PI * 2;
        row.push(b.add(Math.cos(a) * sl[1], Math.sin(a) * sl[1] * 0.72, sl[0], c[0], c[1], c[2]));
      }
      return row;
    });
    for (let i = 0; i < rows.length - 1; i++) for (let s = 0; s < seg; s++) b.quad(rows[i][s], rows[i][s + 1], rows[i + 1][s + 1], rows[i + 1][s]);
    return b.finish(false);
  }
  function fantail() {
    const b = new B();
    const col = [0.92, 0.32, 0.18];
    const root = b.add(0, 0, 0.2, col[0], col[1], col[2]);
    for (let i = -2; i <= 2; i++) {
      const a = b.add(i * 0.28, 0.02, -0.15, col[0], col[1], col[2]);
      const c = b.add(i * 0.42, 0.02, -1, col[0] * 1.05, col[1] * 1.1, col[2]);
      const d = b.add((i + 0.8) * 0.42, 0.02, -0.85, col[0], col[1], col[2]);
      b.tri(root, a, c); b.tri(root, c, d);
    }
    return b.finish(false);
  }
  function shrimp() {
    const b = new B(), seg = 8;
    const col = [1, 0.72, 0.58], tailc = [0.95, 0.45, 0.4];
    const rings = [];
    for (let i = 0; i < 8; i++) {
      const t = i / 7, ang = -0.4 + t * 2.5;
      rings.push({
        y: 0.28 + Math.sin(t * Math.PI) * 0.22,
        rx: 0.26 - t * 0.14,
        rz: 0.2 - t * 0.1,
        ox: Math.sin(ang) * 0.42,
        oz: -0.15 + t * 1.15,
        c: i > 5 ? tailc : col,
      });
    }
    lathe(b, rings, seg);
    return b.finish(false);
  }
  function tadpole() {
    const b = new B(), seg = 12;
    const body = [0.22, 0.18, 0.14], belly = [0.45, 0.38, 0.28];
    tube(b, [
      { x: 0, y: 0.35, z: -0.2, rx: 0.35, ry: 0.3, c: body },
      { x: 0, y: 0.5, z: 0.15, rx: 0.62, ry: 0.55, c: body },
      { x: 0, y: 0.48, z: 0.55, rx: 0.48, ry: 0.4, c: belly },
      { x: 0, y: 0.4, z: 0.9, rx: 0.18, ry: 0.16, c: body },
    ], seg);
    return b.finish(false);
  }
  function ribbon(b, curve, w0, w1, c0, c1) {
    const L = curve.length, left = [], right = [];
    for (let i = 0; i < L; i++) {
      const t = i / (L - 1), w = w0 + (w1 - w0) * t;
      const col = [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t];
      const p = curve[i];
      left.push(b.add(p[0] - w, p[1], p[2], col[0], col[1], col[2]));
      right.push(b.add(p[0] + w, p[1], p[2], col[0], col[1], col[2]));
    }
    for (let i = 0; i < L - 1; i++) b.quad(left[i], right[i], right[i + 1], left[i + 1]);
  }
  function blades(n, tall) {
    const b = new B();
    const root = tall ? [0.16, 0.42, 0.2] : [0.14, 0.4, 0.18];
    const tip = tall ? [0.55, 0.82, 0.32] : [0.4, 0.75, 0.28];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      const lean = 0.15 + (i % 3) * 0.08;
      const h = (tall ? 1 : 0.85) * (0.75 + (i % 3) * 0.12);
      const x = Math.cos(a) * 0.18, z = Math.sin(a) * 0.14;
      ribbon(b, [
        [x * 0.3, 0, z * 0.3],
        [x + Math.cos(a) * lean * 0.4, h * 0.45, z + Math.sin(a) * lean * 0.3],
        [x + Math.cos(a) * lean, h, z + Math.sin(a) * lean * 0.6],
      ], tall ? 0.09 : 0.07, 0.015, root, tip);
    }
    return b.finish(false);
  }
  function petal() {
    const b = new B();
    const pink = [0.98, 0.55, 0.68], edge = [0.92, 0.32, 0.52], pale = [1, 0.82, 0.86];
    const a = b.add(0, 0, 0.05, pale[0], pale[1], pale[2]);
    const c = b.add(-0.45, 0.15, -0.35, pink[0], pink[1], pink[2]);
    const d = b.add(0.45, 0.15, -0.35, pink[0], pink[1], pink[2]);
    const e = b.add(0, 0.55, -1, edge[0], edge[1], edge[2]);
    b.quad(a, c, e, d);
    b.quad(a, d, e, c);
    return b.finish(false);
  }
  function pod() {
    const b = new B(), seg = 10;
    disc(b, 0.35, 0.7, seg, [0.98, 0.78, 0.22], true);
    disc(b, 0.02, 0.55, seg, [0.72, 0.5, 0.12], false);
    for (let s = 0; s < 7; s++) {
      const a = s / 7 * Math.PI * 2;
      const x = Math.cos(a) * 0.32, z = Math.sin(a) * 0.32;
      box(b, x - 0.08, 0.35, z - 0.08, x + 0.08, 0.62, z + 0.08, [[0.55, 0.32, 0.08], [0.4, 0.22, 0.06], [0.7, 0.45, 0.12]]);
    }
    return b.finish(false);
  }
  function stone() {
    const b = new B();
    const top = [0.9, 0.88, 0.82], side = [0.62, 0.6, 0.56], moss = [0.5, 0.66, 0.42];
    const N = 6;
    const crown = [];
    for (let s = 0; s < N; s++) {
      const a0 = s / N * Math.PI * 2, a1 = (s + 1) / N * Math.PI * 2;
      const jag = 0.92 + 0.16 * Math.sin(s * 1.7);
      const c = s % 3 === 0 ? moss : side;
      function v(a, r, y, col) { return b.add(Math.cos(a) * r, y, Math.sin(a) * r * 0.82, col[0], col[1], col[2]); }
      const p0 = v(a0, 0.48, 0.02, c), p1 = v(a1, 0.48, 0.02, c);
      const p2 = v(a1, 0.9 * jag, 0.42, c), p3 = v(a0, 0.9 * jag, 0.42, c);
      b.quad(p0, p1, p2, p3);
      const q0 = v(a0, 0.72 * jag, 1, top), q1 = v(a1, 0.72 * jag, 1, top);
      b.quad(p3, p2, q1, q0);
      crown.push(q0, q1);
    }
    const c0 = b.add(0, 1.05, 0, top[0], top[1], top[2]);
    for (let s = 0; s < N; s++) b.tri(c0, crown[s * 2], crown[s * 2 + 1]);
    return b.finish(true);
  }
  function coin() {
    const b = new B(), seg = 14;
    const gold = [0.98, 0.78, 0.22], rim = [0.82, 0.58, 0.12], face = [1, 0.9, 0.45];
    lathe(b, [
      { y: 0.08, rx: 0.72, c: rim },
      { y: 0.2, rx: 0.96, c: rim },
      { y: 0.8, rx: 1, c: gold },
      { y: 0.96, rx: 0.78, c: face },
    ], seg);
    disc(b, 0.98, 0.7, seg, face, true);
    return b.finish(false);
  }
  function limb() {
    const b = new B(), seg = 8;
    const rows = [0, 0.35, 0.7, 1].map(function (y, i) {
      const r = [1, 0.78, 0.62, 0.48][i];
      const row = [];
      for (let s = 0; s <= seg; s++) {
        const a = s / seg * Math.PI * 2;
        row.push(b.add(Math.cos(a) * r, y, Math.sin(a) * r, 1, 1, 1));
      }
      return row;
    });
    for (let i = 0; i < 3; i++) for (let s = 0; s < seg; s++) b.quad(rows[i][s], rows[i + 1][s], rows[i + 1][s + 1], rows[i][s + 1]);
    const top = b.add(0, 1, 0, 1, 1, 1), bot = b.add(0, 0, 0, 0.9, 0.95, 0.85);
    for (let s = 0; s < seg; s++) { b.tri(top, rows[3][s], rows[3][s + 1]); b.tri(bot, rows[0][s + 1], rows[0][s]); }
    return b.finish(false);
  }
  function web() {
    const b = new B();
    const col = [1, 1, 1];
    for (let i = -1; i <= 1; i++) {
      const a = b.add(i * 0.12, 0.15, 0.05, col[0], col[1], col[2]);
      const c = b.add(i * 0.38, 0.08, -0.95, 0.9, 0.95, 0.85);
      const d = b.add(i * 0.12, 0.2, -0.7, col[0], col[1], col[2]);
      b.tri(a, d, c);
    }
    const palm = b.add(0, 0.2, 0.1, 1, 1, 1);
    const l = b.add(-0.45, 0.12, -0.2, 0.95, 1, 0.9);
    const r = b.add(0.45, 0.12, -0.2, 0.95, 1, 0.9);
    b.tri(palm, l, r);
    return b.finish(false);
  }
  function crownMesh() {
    const b = new B(), seg = 12;
    const gold = [0.98, 0.78, 0.22], jewel = [0.85, 0.2, 0.25];
    lathe(b, [
      { y: 0.08, rx: 0.7, c: gold },
      { y: 0.22, rx: 0.82, c: gold },
      { y: 0.48, rx: 0.7, c: [0.92, 0.66, 0.16] },
    ], seg);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      const x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62;
      const p0 = b.add(x, 0.45, z, gold[0], gold[1], gold[2]);
      const p1 = b.add(Math.cos(a) * 0.28, 1, Math.sin(a) * 0.28, 1, 0.92, 0.45);
      const p2 = b.add(Math.cos(a + 0.35) * 0.5, 0.45, Math.sin(a + 0.35) * 0.5, gold[0], gold[1], gold[2]);
      b.tri(p0, p1, p2);
    }
    box(b, -0.08, 0.28, -0.78, 0.08, 0.48, -0.62, [jewel, jewel, [1, 0.4, 0.45]]);
    return b.finish(false);
  }
  function frogBody() {
    const b = new B(), seg = 22;
    const skin = [1, 1, 0.92], shade = [0.78, 0.9, 0.72];
    // Wide at the top so the back we look down on is one smooth vinyl surface.
    lathe(b, [
      { y: 0.02, rx: 0.48, rz: 0.38, c: shade },
      { y: 0.35, rx: 0.82, rz: 0.66, c: skin },
      { y: 0.72, rx: 1.02, rz: 0.84, c: skin },
      { y: 1, rx: 0.96, rz: 0.78, c: [1, 1, 0.94] },
    ], seg);
    return b.finish(false);
  }
  function frogHead() {
    const b = new B(), seg = 22;
    const skin = [1, 1, 0.94], shade = [0.86, 0.96, 0.8];
    lathe(b, [
      { y: 0.04, rx: 0.7, rz: 0.55, c: shade },
      { y: 0.4, rx: 1.02, rz: 0.82, c: skin },
      { y: 0.75, rx: 1.05, rz: 0.86, c: skin },
      { y: 1, rx: 0.9, rz: 0.72, c: [1, 1, 0.94] },
    ], seg);
    return b.finish(false);
  }
  function leaf() {
    const b = new B();
    const a = b.add(0, 0.05, 0.15, 0.95, 0.55, 0.18);
    const c = b.add(-0.55, 0.12, -0.15, 0.85, 0.4, 0.12);
    const d = b.add(0.55, 0.12, -0.15, 0.72, 0.48, 0.16);
    const e = b.add(0, 0.2, -1, 0.55, 0.28, 0.1);
    b.quad(a, c, e, d);
    const mid = [0.45, 0.25, 0.08];
    const m0 = b.add(0, 0.16, 0.05, mid[0], mid[1], mid[2]);
    const m1 = b.add(0, 0.22, -0.85, mid[0], mid[1], mid[2]);
    b.tri(m0, c, m1); b.tri(m0, m1, d);
    return b.finish(false);
  }
  function drop() {
    const b = new B(), seg = 8;
    const c = [0.82, 0.94, 1];
    lathe(b, [
      { y: 0, rx: 0.08, c: c },
      { y: 0.22, rx: 0.42, c: c },
      { y: 0.55, rx: 0.62, c: [0.92, 0.98, 1] },
      { y: 0.82, rx: 0.28, c: [1, 1, 1] },
      { y: 1, rx: 0.04, c: [1, 1, 1] },
    ], seg);
    return b.finish(false);
  }
  function arcBand() {
    const b = new B(), N = 14;
    const inner = [], outer = [];
    for (let i = 0; i <= N; i++) {
      const a = Math.PI * (0.12 + 0.76 * i / N);
      const x = Math.cos(Math.PI - a), y = Math.sin(a);
      inner.push(b.add(x * 0.86, y * 0.86, 0, 1, 1, 1));
      outer.push(b.add(x, y, 0, 1, 1, 1));
    }
    for (let i = 0; i < N; i++) b.quad(inner[i], outer[i], outer[i + 1], inner[i + 1]);
    return b.finish(false);
  }
  function spark() {
    const b = new B();
    const col = [1, 0.95, 0.6];
    const c = b.add(0, 0.5, 0, col[0], col[1], col[2]);
    const pts = [[0.15, 0, 0], [-0.15, 0, 0], [0, 0, 0.15], [0, 0, -0.15], [0, 1, 0], [0, 0, 0]];
    // 4-point star in XZ, thin in Y
    const up = b.add(0, 0.15, 0, 1, 1, 0.7);
    const e = [0, 1.2, 0.85, -1.2].map(function (x, i) {
      const z = [1.2, 0, -1.2, 0][i];
      return b.add(x, 0.12, z, col[0], col[1], col[2]);
    });
    for (let i = 0; i < 4; i++) b.tri(up, e[i], e[(i + 1) % 4]);
    return b.finish(false);
  }
  function duck() {
    const b = new B(), N = 14, a0 = 0.5, a1 = Math.PI * 2 - 0.5;
    const row = [];
    for (let i = 0; i <= N; i++) {
      const a = a0 + (a1 - a0) * i / N;
      row.push(b.add(Math.cos(a), 0.7, Math.sin(a) * 0.72, 0.4, 0.75, 0.28));
    }
    const c = b.add(0, 0.85, 0, 0.62, 0.88, 0.32);
    for (let i = 0; i < N; i++) b.tri(c, row[i], row[i + 1]);
    const under = [0.16, 0.4, 0.16];
    for (let i = 0; i <= N; i++) {
      const a = a0 + (a1 - a0) * i / N;
      row.push(b.add(Math.cos(a), 0.05, Math.sin(a) * 0.72, under[0], under[1], under[2]));
    }
    return b.finish(false);
  }

  function build() {
    return {
      lily: lily(), wood: wood(), crate: crate(), tin: tin(), cap: bottleCap(), milk: milk(), raft: raft(), soap: soap(),
      fish: fish(), tail: tail(), fin: fin(), crab: crab(), claw: claw(), lobster: lobster(), fantail: fantail(), shrimp: shrimp(),
      tadpole: tadpole(), weed: blades(5, false), grass: blades(6, true), petal: petal(), pod: pod(), stone: stone(),
      coin: coin(), limb: limb(), web: web(), crown: crownMesh(), frogBody: frogBody(), frogHead: frogHead(),
      leaf: leaf(), drop: drop(), arc: arcBand(), spark: spark(), duck: duck(),
    };
  }
  return { build: build };
})();
