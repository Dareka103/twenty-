(() => {
'use strict';
const $ = s => document.querySelector(s), stage = $('#stage'), cv = $('#world'), cx = cv.getContext('2d');
const C = { K: '#3b0b2e', K2: '#5b1a48', G: '#ff4d9d', M: '#ffb81c', L: '#ffc4e1', S: '#9adcf5', W: '#fffdfb' };
const Q = new URLSearchParams(location.search), PREVIEW = Q.has('preview');
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const play = n => { try { globalThis.Sound?.play?.(n) } catch {} };
const muffle = b => { try { globalThis.Sound?.muffle?.(b) } catch {} };
const mood = n => { try { globalThis.Sound?.mood?.(n) } catch {} };
const wake = () => { try { globalThis.Sound?.start?.() } catch {} };
const read = (k, d) => { try { return JSON.parse(Gift.store.get(k)) ?? d } catch { return d } };
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ================================================================ the world
   One canvas that never resets. Seven liquid bodies, a pair of numerals with a
   face, and pours of colour. Cards only hand it new targets to spring towards. */
const PATH = {
  1: new Path2D('M320 -2Q271 -2 244 28Q217 58 217 102V460H197Q190 437 167 419Q144 401 109 401Q71 401 42 426Q14 452 14 498Q14 533 30 557Q46 581 71 604L144 669Q182 703 215 718Q248 734 291 734Q326 734 356 719Q386 704 404 672Q423 641 423 590V102Q423 58 397 28Q371 -2 320 -2Z'),
  9: new Path2D('M420 343Q401 335 365 325Q329 315 262 315Q216 315 173 322Q130 330 96 350Q61 371 40 409Q20 447 20 508Q20 589 57 639Q94 689 154 712Q215 734 283 734Q366 734 422 708Q477 681 510 632Q542 584 556 518Q570 453 570 375Q570 194 489 97Q408 0 268 0Q145 0 90 32Q36 65 36 134Q36 178 64 211Q92 244 137 244Q178 244 211 238Q244 231 278 231Q355 231 388 264Q420 297 420 343ZM150 470Q150 452 160 442Q170 432 197 428Q224 424 274 424Q348 424 376 434Q405 443 405 470Q405 496 376 506Q348 517 274 517Q224 517 197 512Q170 508 160 498Q150 488 150 470Z'),
  2: new Path2D('M195 0Q150 0 112 10Q73 20 49 48Q25 76 25 131Q25 177 46 208Q67 239 98 261Q129 283 158 301L313 398Q351 422 363 438Q375 454 375 473Q375 490 364 502Q354 514 316 514Q279 514 238 506Q197 498 159 498Q104 498 70 524Q35 551 35 603Q35 653 71 682Q107 710 168 722Q230 734 306 734Q429 734 496 688Q564 642 564 545Q564 478 526 431Q487 384 419 339L234 217H463Q519 217 552 190Q584 162 584 108Q584 54 552 27Q519 0 463 0Z'),
  0: new Path2D('M310 -3Q210 -3 147 42Q84 87 54 170Q25 253 25 365Q25 477 56 560Q88 642 151 688Q214 734 310 734Q406 734 470 688Q533 642 564 560Q596 477 596 365Q596 253 566 170Q537 87 474 42Q411 -3 310 -3ZM137 379Q137 348 150 320Q164 293 202 276Q239 260 310 260Q382 260 420 276Q457 293 470 320Q484 348 484 379Q484 411 470 436Q457 462 420 478Q382 493 310 493Q239 493 202 478Q164 462 150 436Q137 411 137 379Z')
};
const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
const css = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
let W = 0, H = 0, P = true, U = 0, dpr = 1;
class Sp { constructor(v, k = 90, z = .72) { this.v = this.t = v; this.s = 0; this.k = k; this.c = 2 * z * Math.sqrt(k) }
  step(d) { this.s += ((this.t - this.v) * this.k - this.s * this.c) * d; this.v += this.s * d } snap() { this.v = this.t; this.s = 0 } }

const N = 44, blobs = [...Array(7)].map((_, i) => ({
  p: Object.fromEntries(['x', 'y', 'rx', 'ry', 'n', 'rot', 'wob', 'beat'].map(k => [k, new Sp(k === 'n' ? 2 : 0, /[xy]/.test(k) ? 62 - i * 5 : 46, k === 'x' || k === 'y' ? .78 : .62)])),
  col: hex(C.K2), to: hex(C.K2), seed: i * 1.7 + .4
}));
const num = { x: new Sp(0, 85, .66), y: new Sp(0, 85, .6), h: new Sp(100, 70, .62), sx: new Sp(1, 120, .45), sy: new Sp(1, 120, .45), rot: new Sp(0, 60, .55),
  lid: new Sp(1, 160, .8), lx: new Sp(0, 90, .8), ly: new Sp(0, 90, .8), hat: new Sp(0, 90, .5), phones: new Sp(0, 90, .5), blush: new Sp(0, 60, 1), face: new Sp(0, 60, 1),
  roll9: 0, roll1: 0, col: hex(C.G), to: hex(C.G), beat: 0, look: null };
let base = hex(C.K), pours = [], bits = [], drag = new Sp(0, 200, .7), blink = 3, ptr = null, ptrAt = -9, T = 0;

// spec: {bg, b:[[x,y,rx,ry,colour,{n,rot,wob,beat}]...], num:{x,y,h,c,rot,lid,look:[x,y],hat,phones,blush,beat}}
function world(spec, how = 1) {
  const s = spec(W, H, P, U);
  const target = pours.length ? pours[pours.length - 1].col : base;
  const bg = hex(s.bg);
  if (how !== 'still' && css(bg) !== css(target)) {
    if (calm.matches) { base = bg; pours = [] } else { pours.push({ col: bg, t: 0, how, seed: Math.random() * 9 }); if (pours.length > 5) { base = pours.shift().col } }
  } else if (how === 'still') { base = bg; pours = [] }
  blobs.forEach((b, i) => {
    const q = s.b[i], o = q?.[5] || {}, p = b.p;
    if (q) { [p.x.t, p.y.t, p.rx.t, p.ry.t] = q; b.to = hex(q[4]) } else { p.rx.t = p.ry.t = 0 }
    p.n.t = o.n || 2; p.rot.t = o.rot || 0; p.wob.t = o.wob ?? 1; p.beat.t = o.beat || 0;
    if (how === 'still' || calm.matches) { for (const k in p) p[k].snap(); b.col = [...b.to] }
    else if (q && p.rx.v < 2) { p.x.v = p.x.t; p.y.v = p.y.t + H * .3 }
  });
  const m = s.num;
  num.x.t = m.x; num.y.t = m.y; num.h.t = m.h; num.to = hex(m.c); num.rot.t = m.rot || 0; num.lid.t = m.lid ?? 1; num.look = m.look || [0, 0];
  num.hat.t = m.hat || 0; num.phones.t = m.phones || 0; num.blush.t = m.blush || 0; num.beat = m.beat || 0; num.face.t = s.face ? 1 : 0;
  num.sx.t = m.sx || 1; num.sy.t = m.sy || 1;
  if (how === 'still' || calm.matches) { for (const k in num) if (num[k] instanceof Sp) num[k].snap(); num.col = [...num.to] }
  else if (m.hop !== 0) { num.y.s -= Math.min(H, 900) * (m.hop ?? .9); num.sy.s += 5; num.sx.s -= 4 }
}
function burst(n, x, y, pw = 1) {
  if (calm.matches) return;
  const cs = [C.G, C.M, C.L, C.W, C.K];
  for (let i = 0; i < n; i++) { const a = rnd(-Math.PI * .95, -Math.PI * .05), v = rnd(.35, 1.25) * Math.min(H, 1000) * pw;
    bits.push({ x, y, vx: Math.cos(a) * v * .8, vy: Math.sin(a) * v, r: rnd(0, 6), vr: rnd(-7, 7), w: rnd(6, 15), h: rnd(6, 24), c: cs[i % 5], k: i % 3, l: rnd(2.6, 4.4), f: rnd(4, 9) }) }
}
function blobPath(b, beatOn) {
  const p = b.p, rx = Math.max(0, p.rx.v), ry0 = Math.max(0, p.ry.v); if (rx < 1.5) return false;
  const bt = p.beat.v, ry = ry0 * (1 + bt * (.5 + .5 * Math.sin(T * 5.6 + b.seed * 2.6) * Math.cos(T * 2.3 + b.seed)));
  const sp = Math.hypot(p.x.s, p.y.s), ux = sp ? p.x.s / sp : 1, uy = sp ? p.y.s / sp : 0;
  const st = Math.min(.34, sp / 5200), n = Math.max(1.6, p.n.v), wob = p.wob.v * (.035 + st * .35);
  const cr = Math.cos(p.rot.v), sr = Math.sin(p.rot.v), X = [], Y = [], dd = drag.v * (.12 + b.seed * .035);
  const oy = bt ? ry0 - ry : 0; // beating columns stay rooted at the foot
  for (let i = 0; i < N; i++) {
    const a = i / N * 6.28318, c = Math.cos(a), s = Math.sin(a);
    const r = 1 / Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), 1 / n);
    const w = 1 + wob * (Math.sin(a * 3 + T * 1.1 + b.seed) + .8 * Math.sin(a * 2 - T * .83 + b.seed * 3) + .35 * Math.sin(a * 5 + T * 1.7));
    const lx = c * r * rx * w, ly = s * r * ry * w;
    let x = lx * cr - ly * sr, y = lx * sr + ly * cr;
    const al = x * ux + y * uy, k = al * st * (al < 0 ? 1.9 : .5), q = -st * .42; // stretch along travel, tail behind
    const px = x - al * ux, py = y - al * uy; x += k * ux + px * q; y += k * uy + py * q;
    X.push(p.x.v + x + dd); Y.push(p.y.v + y + oy);
  }
  cx.beginPath(); cx.moveTo((X[N - 1] + X[0]) / 2, (Y[N - 1] + Y[0]) / 2);
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; cx.quadraticCurveTo(X[i], Y[i], (X[i] + X[j]) / 2, (Y[i] + Y[j]) / 2) }
  return true;
}
function digit(a, b, r, w, face) { // one odometer wheel; the face rides on it
  const one = (d, m) => { cx.fillStyle = css(num.col); cx.fill(PATH[d], 'evenodd'); face?.(m) };
  if (r <= .001) return one(a, 283); if (r >= .999) return one(b, 310);
  cx.save(); cx.beginPath(); cx.rect(-30, -22, w + 60, 778); cx.clip();
  cx.save(); cx.translate(0, r * 830); one(a, 283); cx.restore();
  cx.save(); cx.translate(0, (r - 1) * 830); one(b, 310); cx.restore(); cx.restore();
}
function eye(x, y, r, open, lx, ly, pc) {
  if (open < .12) { cx.strokeStyle = pc; cx.lineWidth = r * .36; cx.lineCap = 'round'; cx.beginPath(); cx.arc(x, y + r * .3, r * .74, Math.PI * 1.12, Math.PI * 1.88); cx.stroke(); return }
  cx.save(); cx.beginPath(); cx.ellipse(x, y, r, r * open, 0, 0, 7); cx.fillStyle = C.W; cx.fill(); cx.clip();
  cx.beginPath(); cx.arc(x + lx * r * .42, y + ly * r * .42, r * .55, 0, 7); cx.fillStyle = C.K; cx.fill();
  cx.beginPath(); cx.arc(x + lx * r * .42 + r * .17, y + ly * r * .42 + r * .2, r * .16, 0, 7); cx.fillStyle = C.W; cx.fill(); cx.restore();
}
function drawNum() {
  const sp = Math.hypot(num.x.s, num.y.s), st = calm.matches ? 0 : Math.min(.28, sp / 4800), dy = Math.abs(num.y.s) / (sp || 1);
  const bob = calm.matches ? 0 : Math.sin(T * 1.5) * .008, bt = num.beat && !calm.matches ? Math.abs(Math.sin(T * 5.6 / 2)) * num.beat : 0;
  const s = Math.max(.001, num.h.v) / 734, sx = num.sx.v * (1 + st * (1 - 2 * dy) - bob - bt * .05), sy = num.sy.v * (1 - st * (1 - 2 * dy) + bob * 1.4 + bt * .06);
  const r1 = num.roll1, r9 = num.roll9, off9 = 440 + 150 * r1, wide = 1010 + 190 * r1;
  cx.save(); cx.translate(num.x.v + drag.v * .4, num.y.v - bt * num.h.v * .1); cx.rotate(num.rot.v + (calm.matches ? 0 : Math.sin(T * .9) * .014) - clamp(num.x.s / 9000, -.16, .16));
  cx.scale(s * sx, -s * sy); cx.translate(-wide / 2, -367);
  cx.fillStyle = css(num.col); digit(1, 2, r1, 470 + 120 * r1);
  cx.translate(off9, 0); const cxm = 283 + 27 * r9;
  digit(9, 0, r9, 590, cxm => {
  if (num.blush.v > .02) { cx.globalAlpha = clamp(num.blush.v, 0, 1); cx.fillStyle = C.G; cx.beginPath(); cx.ellipse(cxm - 170, 545, 52, 32, 0, 0, 7); cx.ellipse(cxm + 190, 545, 52, 32, 0, 0, 7); cx.fill(); cx.globalAlpha = 1 }
  const lid = clamp(num.lid.v, 0, 1.15) * (blink < .14 ? Math.abs(blink - .07) / .07 : 1);
  eye(cxm - 78, 604, 60, lid, num.lx.v, -num.ly.v, C.K); eye(cxm + 78, 604, 60, lid, num.lx.v, -num.ly.v, C.K);
  });
  if (num.hat.v > .02) { cx.save(); cx.translate(cxm + 40, 716); cx.rotate(-.24); const h = num.hat.v; cx.scale(h, h); cx.fillStyle = C.L; cx.beginPath(); cx.moveTo(-125, 0); cx.quadraticCurveTo(0, -42, 125, 0); cx.lineTo(14, 275); cx.quadraticCurveTo(0, 292, -14, 275); cx.closePath(); cx.fill();
    cx.save(); cx.clip(); cx.strokeStyle = C.K; cx.lineWidth = 26; for (const y of [55, 135, 215]) { cx.beginPath(); cx.moveTo(-140, y - 20); cx.lineTo(140, y + 28); cx.stroke() } cx.restore();
    cx.fillStyle = C.W; cx.beginPath(); cx.arc(0, 285, 38, 0, 7); cx.fill(); cx.restore() }
  if (num.phones.v > .02) { cx.save(); cx.globalAlpha = clamp(num.phones.v * 1.4, 0, 1); cx.translate(0, (1 - num.phones.v) * 300); cx.strokeStyle = C.W; cx.lineWidth = 44; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(8, 520); cx.bezierCurveTo(8, 890, 575, 890, 578, 520); cx.stroke();
    cx.fillStyle = C.W; for (const x of [-4, 588]) { cx.beginPath(); cx.ellipse(x, 480, 58, 100, 0, 0, 7); cx.fill() } cx.restore() }
  cx.restore();
}
function drawFace() { // calm features for the portrait card, painted on the head blob
  const f = clamp(num.face.v, 0, 1); if (f < .02) return; const h = blobs[3].p, x = h.x.v + drag.v * .2, y = h.y.v, r = h.rx.v; if (!(r > 4)) return;
  cx.save(); cx.globalAlpha = f; cx.translate(x, y); cx.strokeStyle = C.K; cx.lineCap = 'round'; cx.lineWidth = r * .07;
  const o = blink < .14 ? .1 : 1;
  for (const s of [-1, 1]) { cx.save(); cx.translate(s * r * .42, r * .1); cx.scale(r / 100, -r / 100); eye(0, 0, 17, o, num.lx.v, -num.ly.v, C.K); cx.restore();
    cx.beginPath(); cx.moveTo(s * r * .26, -r * .2); cx.quadraticCurveTo(s * r * .44, -r * .31, s * r * .62, -r * .2); cx.stroke() }
  cx.beginPath(); cx.moveTo(-r * .2, r * .6); cx.quadraticCurveTo(r * .03, r * .8, r * .27, r * .54); cx.stroke();
  cx.beginPath(); cx.moveTo(0, r * .2); cx.quadraticCurveTo(r * .1, r * .38, -r * .03, r * .4); cx.stroke();
  // jhumkas
  for (const s of [-1, 1]) { cx.save(); cx.translate(s * r * .98, r * .5); cx.rotate(num.rot.v * .8); cx.fillStyle = C.G; cx.beginPath(); cx.arc(0, 0, r * .1, 0, 6.3); cx.fill(); cx.fillStyle = C.M; cx.beginPath(); cx.moveTo(-r * .22, r * .44); cx.quadraticCurveTo(-r * .2, r * .1, 0, r * .1); cx.quadraticCurveTo(r * .2, r * .1, r * .22, r * .44); cx.closePath(); cx.fill(); for (const d of [-.16, 0, .16]) { cx.fillStyle = C.W; cx.beginPath(); cx.arc(d * r, r * .51, r * .055, 0, 6.3); cx.fill() } cx.restore() }
  // her glasses
  cx.strokeStyle = C.K; cx.lineWidth = r * .075; for (const s of [-1, 1]) { cx.beginPath(); cx.roundRect ? cx.roundRect(s * r * .43 - r * .29, -r * .13, r * .58, r * .5, r * .2) : cx.arc(s * r * .43, r * .1, r * .28, 0, 6.3); cx.stroke(); cx.beginPath(); cx.moveTo(s * r * .72, 0); cx.lineTo(s * r * .96, -r * .06); cx.stroke() }
  cx.beginPath(); cx.moveTo(-r * .14, r * .06); cx.quadraticCurveTo(0, -r * .02, r * .14, r * .06); cx.stroke();
  cx.restore();
}
function drawPour(p) {
  const e = p.t < 1 ? 1 - Math.pow(1 - p.t, 2.6) : 1, amp = U * .11 * Math.sin(Math.PI * Math.min(1, e * .9 + .1)) + 8;
  cx.fillStyle = css(p.col); cx.beginPath();
  const wv = i => Math.sin(i * 5.2 + p.seed + p.t * 5) * amp + Math.sin(i * 11 + p.seed * 2 - p.t * 4) * amp * .45;
  if (p.how === 'burst') { const R = Math.hypot(W, H) * .62 * e; for (let i = 0; i <= 160; i++) { const a = i / 160 * 6.28318, r = R * (1 + .09 * Math.sin(a * 5 + p.seed) + .05 * Math.sin(a * 9 + p.t * 6)); cx.lineTo(W / 2 + Math.cos(a) * r * 1.15, num.y.v + Math.sin(a) * r * 1.5) } }
  else if (p.how === 'up' || p.how === 'down') { const u = p.how === 'up', y0 = u ? H + amp * 2 - e * (H + amp * 4) : -amp * 2 + e * (H + amp * 4), end = u ? H + 60 : -60;
    cx.moveTo(-10, end); for (let i = 0; i <= 56; i++) cx.lineTo(i / 56 * (W + 20) - 10, y0 + wv(i / 56)); cx.lineTo(W + 10, end) }
  else { const f = p.how >= 0, x0 = f ? W + amp * 2 - e * (W + amp * 4) : -amp * 2 + e * (W + amp * 4), end = f ? W + 60 : -60;
    cx.moveTo(end, -10); for (let i = 0; i <= 56; i++) cx.lineTo(x0 + wv(i / 56) + (f ? 1 : -1) * (i / 56 - .5) * -W * .3 * (1 - e), i / 56 * (H + 20) - 10); cx.lineTo(end, H + 10) }
  cx.closePath(); cx.fill();
}
let last = 0, slow = 0, frames = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const raw = Math.min(.2, (t - last) / 1000 || .016), dt = Math.min(.034, raw); last = t; T += calm.matches ? 0 : dt; frames++;
  if (raw < .19 && raw > .024) slow++; else if (slow > 0) slow -= .5;
  if (slow > 45 && dpr > 1) { dpr = Math.max(1, dpr - .5); slow = 0; sizeCanvas() }
  const n = Math.ceil(dt / .009), d = dt / n, f = 1 - Math.exp(-dt * 7);
  for (let i = 0; i < n; i++) { for (const b of blobs) for (const k in b.p) b.p[k].step(d); for (const k in num) if (num[k] instanceof Sp) num[k].step(d); drag.step(d) }
  for (const b of blobs) b.col = b.col.map((v, i) => v + (b.to[i] - v) * f); num.col = num.col.map((v, i) => v + (num.to[i] - v) * f);
  if (!calm.matches) { blink -= dt; if (blink < 0) blink = rnd(2.2, 5.5) } else blink = 3;
  let l = num.look || [0, 0]; if (ptr && T - ptrAt < 1.6) { const a = ptr[0] - num.x.v, b = ptr[1] - num.y.v, m = Math.hypot(a, b) || 1; l = [a / m, b / m] } num.lx.t = l[0]; num.ly.t = l[1];
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.fillStyle = css(base); cx.fillRect(0, 0, W, H);
  for (const p of pours) { p.t += dt / (p.how === 'burst' ? 1.25 : 1.0); drawPour(p) }
  while (pours.length && pours[0].t >= 1) base = pours.shift().col;
  for (let i = 0; i < 5; i++) if (blobPath(blobs[i])) { cx.fillStyle = css(blobs[i].col); cx.fill() }
  if (num.h.v > 3) drawNum();
  drawFace();
  for (let i = 5; i < 7; i++) if (blobPath(blobs[i])) { cx.fillStyle = css(blobs[i].col); cx.fill() }
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.l -= dt; if (b.l < 0 || b.y > H + 60) { bits.splice(i, 1); continue }
    b.vy += 900 * dt; b.vx *= 1 - 1.1 * dt; b.vy *= 1 - 1.7 * dt; b.x += b.vx * dt + Math.sin(b.l * 5) * .7; b.y += b.vy * dt; b.r += b.vr * dt;
    cx.save(); cx.translate(b.x, b.y); cx.rotate(b.r); cx.scale(1, Math.abs(Math.cos(b.l * b.f)) * .8 + .2); cx.fillStyle = b.c; cx.beginPath();
    if (b.k === 0) cx.arc(0, 0, b.w * .55, 0, 7); else if (b.k === 1) cx.roundRect ? cx.roundRect(-b.w / 2, -b.h / 2, b.w, b.h, b.w / 2) : cx.rect(-b.w / 2, -b.h / 2, b.w, b.h); else { cx.moveTo(0, -b.h * .7); cx.quadraticCurveTo(b.w, b.h * .4, 0, b.h * .5); cx.quadraticCurveTo(-b.w, b.h * .4, 0, -b.h * .7) } cx.fill(); cx.restore() }
}
function sizeCanvas() { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr) }
function resize() { const w = innerWidth, h = innerHeight; if (w === W && h === H) return; W = w; H = h; P = w < h; U = Math.min(w, h); sizeCanvas(); if (cur) { world(cur.world, 'still'); fit(cur) } }
dpr = Math.min(devicePixelRatio || 1, 2);

/* ================================================================ dom helpers */
function el(tag, cls, text, kids) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; for (const k of kids || []) e.append(k); return e }
const HEART = 'M12 20.6C6.2 16.6 2.6 13.2 2.6 8.9c0-3 2.2-5.1 4.9-5.1 1.9 0 3.6 1 4.5 2.8.9-1.8 2.6-2.8 4.5-2.8 2.7 0 4.9 2.1 4.9 5.1 0 4.3-3.6 7.7-9.4 11.7Z';
function svg(box, html, label) { const h = document.createElement('div'); h.innerHTML = `<svg viewBox="${box}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${html}</svg>`; return h.firstChild } // only ever called with our own drawings
const say = t => t == null ? '' : String(t);

/* A scene: {id, group, ink, el, world, enter, leave, seq}. */
function scene(id, group, ink, cls, kids, w, more = {}) {
  const inn = el('div', 'in'); kids.filter(Boolean).forEach((k, i) => { if (!k.dataset.plain) { k.classList.add('s'); k.style.setProperty('--n', i) } inn.append(k) });
  const c = el('section', 'card ' + cls, null, [inn]); c.dataset.ink = ink; c.dataset.state = 'pre'; c.tabIndex = -1; c.inert = true; stage.append(c);
  if (more.mh) c.style.setProperty('--mh', more.mh); if (more.wide) c.style.setProperty('--wide', more.wide);
  return { id, group, ink, el: c, inn, world: w, ...more };
}
function fit(s) { // turn the type down until long words and long notes are at home
  if (s.nofit) return; const c = s.el, i = s.inn; c.classList.add('measure'); c.classList.remove('anywhere');
  const over = () => i.scrollHeight > i.clientHeight + 2 || i.scrollWidth > i.clientWidth + 2 || [...i.querySelectorAll('.s,.t,b,li')].some(e => e.scrollWidth > e.clientWidth + 3 && e.clientWidth);
  let k = 1; c.style.setProperty('--k', k); while (k > .44 && over()) c.style.setProperty('--k', (k -= .06).toFixed(2));
  if (over()) { c.classList.add('anywhere'); i.style.overflowY = i.scrollHeight > i.clientHeight + 2 && s.group ? 'auto' : '' } else i.style.overflowY = '';
  void c.offsetWidth; c.classList.remove('measure');
}
/* staged reveals: run on their own clock, or all at once when she taps */
let show = null;
function stagedReveal(steps) {
  const o = { left: steps.slice(), timers: [], done: false };
  o.finish = () => { if (o.done) return; o.done = true; o.timers.forEach(clearTimeout); o.left.splice(0).forEach(s => s[1](true)) };
  o.stop = () => { o.done = true; o.timers.forEach(clearTimeout) };
  steps.forEach(s => o.timers.push(setTimeout(() => { o.left.splice(o.left.indexOf(s), 1); s[1](false); if (!o.left.length) o.done = true }, calm.matches ? 0 : s[0])));
  return o;
}

/* ================================================================ moving between cards */
let cur = null, cameAt = -999, list = [], at = -1, busy = false, rolled = false, D = null;
function enter(s, dir = 1, how) {
  if (cur === s) return; const old = cur; show?.stop(); show = null; cur = s;
  if (old) { old.leave?.(); old.el.inert = true; old.el.style.setProperty('--d', dir || 1); old.el.dataset.state = 'out' }
  s.el.style.setProperty('--d', dir || 1); s.el.dataset.state = 'pre'; s.before?.(dir); fit(s); void s.el.offsetWidth;
  cameAt = performance.now(); document.body.dataset.ink = s.ink; s.el.inert = false; s.el.dataset.state = 'in';
  $('meta[name=theme-color]').content = s.world(W, H, P, U).bg;
  const sameGroup = old && s.group && old.group === s.group;
  world(s.world, how ?? (old ? (sameGroup ? (dir > 0 ? 'up' : 'down') : dir) : 'still'));
  show = s.enter?.(dir) || null; s.el.focus({ preventScroll: true }); chrome();
}
function go(i, dir) {
  if (i < 0 || i >= list.length) return;
  at = i; enter(list[i], dir); play('whoosh');
}
function next() { if (busy || performance.now() - cameAt < 350) return; if (show && !show.done) return show.finish(); if (at < 0) return; if (cur.gate) return cur.gate(); if (at < list.length - 1) go(at + 1, 1) }
function prev() { if (busy || at < 1) return; let i = at - 1; if (list[i].id === 'turn' && rolled) { rolled = false; num.roll1 = num.roll9 = 0; mood('turn') } go(i, -1) }
function chrome() {
  const on = at >= 0 && cur === list[at], segs = $('#segs'); segs.hidden = !on; $('#next').hidden = !on || at === list.length - 1 || !!cur.gate; $('#prev').hidden = !on || at < 1;
  if (!on) return; const groups = [...new Set(list.map(s => s.group))];
  if (segs.childElementCount !== groups.length) segs.replaceChildren(...groups.map(() => el('i')));
  const gi = groups.indexOf(cur.group);
  groups.forEach((g, i) => { const m = list.filter(s => s.group === g); segs.children[i].style.setProperty('--f', i < gi ? 1 : i > gi ? 0 : (m.indexOf(cur) + 1) / m.length) });
  segs.setAttribute('aria-valuemin', 1); segs.setAttribute('aria-valuemax', list.length); segs.setAttribute('aria-valuenow', at + 1);
}
{ let d = null; const held = e => e.target.closest?.('button,a,input,[data-hold]');
  addEventListener('pointermove', e => { ptr = [e.clientX, e.clientY]; ptrAt = T; if (d && d.id === e.pointerId && at >= 0) { const x = e.clientX - d.x; if (Math.abs(x) > 8) { stage.classList.add('dragging'); drag.t = clamp(x, -160, 160); cur.inn.style.setProperty('--drag', x * .22 + 'px') } } });
  stage.addEventListener('pointerdown', e => { if (e.button) return; ptr = [e.clientX, e.clientY]; ptrAt = T; d = { id: e.pointerId, x: e.clientX, y: e.clientY, held: held(e), t: performance.now() }; if (d.held && !e.target.closest('.wish,.letter')) d = null });
  const end = () => { drag.t = 0; stage.classList.remove('dragging'); cur?.inn.style.setProperty('--drag', '0px') };
  addEventListener('pointerup', e => { if (!d || d.id !== e.pointerId) return; const x = e.clientX - d.x, y = e.clientY - d.y, h = d.held; d = null; end(); if (at < 0) return;
    if (Math.abs(x) > 44 && Math.abs(x) > Math.abs(y) * 1.3) { swiped = performance.now(); return x < 0 ? next() : prev() }
    if (!h && Math.hypot(x, y) < 12) e.clientX < W / 3 ? prev() : next() });
  addEventListener('pointercancel', () => { d = null; end() }); }
let swiped = -999;
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || at < 0 || e.target.matches?.('input')) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); next() } else if (e.key === 'ArrowLeft') { e.preventDefault(); prev() }
  else if (e.key === ' ' && !e.target.closest?.('button,a')) { e.preventDefault(); next() } });
$('#next').onclick = next; $('#prev').onclick = prev;
const setMute = m => { try { globalThis.Sound?.mute?.(m) } catch {} $('#mute').setAttribute('aria-pressed', m); $('#mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off') };
$('#mute').onclick = () => setMute($('#mute').getAttribute('aria-pressed') !== 'true');
try { if (globalThis.Sound?.muted) setMute(true) } catch {}

/* ================================================================ before the story: lock, word, begin */
const asleep = { x: .5, lid: 0 };
function lockScene() {
  const units = ['hours', 'minutes', 'seconds'].map(u => { const b = el('b', '', '00'); return [b, el('div', '', null, [b, el('span', '', u)])] });
  const h = el('h1', 'md', 'It’s asleep until midnight'), p = el('p', 'say', 'Leave this open and it will wake up by itself.');
  let iv; const opens = Date.parse(PUBLIC.opensAt);
  const s = scene('lock', '', 'white', 'bot', [el('div', 'clock', null, units.map(u => u[1])), h, p], (W, H, P, U) => ({ bg: C.K,
    b: P ? [[W * .5, H * .3, U * .5, U * .46, C.K2], [W * .1, H * .08, U * .12, U * .12, C.M], [W * .02, H * .52, U * .16, U * .12, C.G], [W * .8, H * .5, U * .06, U * .06, C.L]]
      : [[W * .74, H * .5, U * .5, U * .46, C.K2], [W * .55, H * .14, U * .09, U * .09, C.M], [W * .5, H * .9, U * .12, U * .09, C.G], [W * .92, H * .84, U * .05, U * .05, C.L]],
    num: { x: P ? W * .5 : W * .74, y: P ? H * .3 : H * .52, h: P ? U * .5 : U * .48, c: C.G, lid: 0, rot: -.16, hop: 0 } }),
    { enter() { const tick = () => { const l = Math.max(0, Math.ceil((opens - Date.now()) / 1000)); [l / 3600, l / 60 % 60, l % 60].forEach((v, i) => units[i][0].textContent = String(v | 0).padStart(2, '0')); if (l <= 0) { clearInterval(iv); wakeUp() } }; iv = setInterval(tick, 250); tick() }, leave() { clearInterval(iv) } });
  function wakeUp() { h.textContent = 'It’s awake'; p.textContent = 'Good timing.'; num.lid.t = 1; num.rot.t = 0; num.y.s = -H * 1.6; num.sy.s = 9; num.h.t *= 1.15; burst(110, num.x.v, num.y.v + 40, 1.1); play('confetti'); setTimeout(() => fetch('index.html', { method: 'HEAD', cache: 'no-store' }).then(() => location.reload(), gate), calm.matches ? 900 : 2300) }
  return s;
}
function wordScene() {
  const hint = say(PUBLIC.hint), inp = el('input'); inp.type = 'text'; inp.name = 'word'; inp.autocomplete = 'off'; inp.autocapitalize = 'none'; inp.spellcheck = false; inp.enterKeyHint = 'go'; inp.id = 'word'; inp.setAttribute('aria-describedby', 'reply');
  const btn = el('button', 'btn', 'Open it'); btn.type = 'submit'; btn.style.setProperty('--b', C.K); btn.style.setProperty('--bi', C.W);
  const rep = el('p', 'reply'); rep.id = 'reply'; rep.setAttribute('role', 'status'); const lab = el('label', 'lg', hint); lab.htmlFor = 'word'; lab.style.display = 'block';
  const form = el('form', '', null, [inp, btn, rep]); let n = 0;
  const no = ['Not that one. Have another go.', 'Not quite. There’s no limit, keep guessing.', 'Still no. Think smaller and sillier.', 'Nope. Spelling counts, capitals and spaces don’t.'];
  form.onsubmit = async e => { e.preventDefault(); if (btn.disabled) return; if (!inp.value.trim()) { rep.textContent = 'Type the word first.'; inp.focus(); return }
    wake(); mood('nineteen'); play('tap'); btn.disabled = true; btn.textContent = 'Checking'; btn.classList.add('busy'); rep.textContent = ''; num.look = [0, -.4];
    let r, bad; await new Promise(f => setTimeout(f, 60)); try { r = await Gift.unlock(inp.value) } catch { bad = true }
    btn.disabled = false; btn.classList.remove('busy'); btn.textContent = bad ? 'Try again' : 'Open it';
    if (bad) { rep.textContent = navigator.onLine === false ? 'You’re offline. Get back on the internet and try again.' : 'That didn’t load. Check the internet and try again.'; return }
    if (!r) { rep.textContent = Gift.linkSay() || no[n++ % no.length]; play('oops'); inp.classList.remove('wob'); void inp.offsetWidth; inp.classList.add('wob'); num.rot.s = 7; num.x.s = -500; inp.select(); return }
    inp.blur(); play('unlock'); begin(r) };
  return scene('word', '', 'plum', 'top', [lab, form], (W, H, P, U) => ({ bg: C.L,
    b: P ? [[W * .1, H * .96, U * .42, U * .3, C.G], [W * 1.02, H * .66, U * .2, U * .22, C.M], 0, 0, 0, [W * .74, H * 1.04, U * .5, U * .22, C.K]] : [[W * .95, H * .1, U * .3, U * .28, C.G], [W * .56, H * .95, U * .24, U * .2, C.M], 0, 0, 0, [W * .78, H * 1.02, U * .52, U * .26, C.K]],
    num: { x: P ? W * .56 : W * .76, y: P ? H * .82 : H * .6, h: P ? U * .56 : Math.min(U * .52, W * .3), c: C.W, look: P ? [-.2, -1] : [-1, -.1], rot: .06 } }), { enter() { if (matchMedia('(hover:hover)').matches) setTimeout(() => cur?.id === 'word' && inp.focus({ preventScroll: true }), 500) } });
}
const hello = (W, H, P, U) => ({ bg: C.L, b: P ? [[W * .5, H * .72, U * .62, U * .5, C.M], [W * .02, H * .5, U * .14, U * .14, C.G], 0, 0, 0, [W * .9, H * .98, U * .36, U * .2, C.G]] : [[W * .76, H * .56, U * .52, U * .46, C.M], [W * .55, H * .1, U * .12, U * .12, C.G], 0, 0, 0, [W * .95, H * .98, U * .4, U * .2, C.G]],
  num: { x: P ? W * .5 : W * .76, y: P ? H * .72 : H * .56, h: P ? U * .55 : U * .56, c: C.K, look: [0, -.7] } });
function readyScene() { const b = el('button', 'btn', 'Tap to begin'); b.style.setProperty('--b', C.K); b.style.setProperty('--bi', C.W); b.style.marginTop = '26px';
  b.onclick = () => { wake(); mood('nineteen'); play('unlock'); begin(D) };
  return scene('ready', '', 'plum', '', [el('h1', 'xl', 'Sound on?'), el('p', 'say', 'It’s better with music.'), b], hello, { mh: '48%' }) }
function againScene() {
  const a = el('a', 'btn', 'Go to your year'); a.href = 'app/index.html?from=story'; a.style.setProperty('--b', C.K); a.style.setProperty('--bi', C.W);
  const b = el('button', 'btn', 'Watch it again'); b.onclick = () => { wake(); mood('nineteen'); play('unlock'); num.roll1 = num.roll9 = 0; begin(D) }; const row = el('div', 'row', null, [a, b]);
  return scene('again', '', 'plum', '', [el('h1', 'xl', 'You’re back'), row], (W, H, P, U) => { const s = hello(W, H, P, U); s.bg = C.S; s.num.c = C.G; s.b[1][4] = C.W; s.b.at(-1)[4] = C.W; return s }, { mh: '48%', before() { num.roll1 = num.roll9 = 1 } }) }
async function gate() {
  let r = null; try { r = await Gift.resume() } catch {}
  if (!r) return enter(wordScene(), 1);
  D = r; enter(Gift.store.get('twenty.done') ? againScene() : readyScene(), 1);
}
// a paragraph under a cover: tap to read, tap again to hide it
function secretBit(p) { const b = el('button', 'btn secret', say(p.label)), t = el('p', '', say(p.hidden)); b.type = 'button'; t.hidden = true; b.setAttribute('aria-expanded', 'false');
  b.onclick = () => { t.hidden = !t.hidden; b.setAttribute('aria-expanded', !t.hidden); b.textContent = t.hidden ? say(p.label) : 'Hide it, someone’s coming'; play(t.hidden ? 'tap' : 'oops') }; return el('div', '', null, [b, t]) }
function begin(content) { D = content; try { globalThis.Sound?.custom?.(D.music?.cuts, D.music?.key) } catch {} if (!list.length) build(); rolled = false; let i = 0; if (PREVIEW && Q.get('at')) { i = Math.max(0, list.findIndex(s => s.id === Q.get('at'))); if (list.findIndex(s => s.id === 'turn') < i) { rolled = true; num.roll1 = num.roll9 = 1 } } at = i; enter(list[i], 1) }

/* ================================================================ the story */
const arr = x => Array.isArray(x) ? x : [];
const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const inWords = n => { const w = words[n] || String(n); return w[0].toUpperCase() + w.slice(1) };
function build() {
  const add = s => (list.push(s), s);
  /* 1 */
  add(scene('birthday', 'birthday', 'plum', '', [el('h1', 'xl', `Happy birthday, ${say(D.names?.birthday || D.nickname || D.name)}`), el('p', 'say', `You just finished a whole year of being nineteen. Here’s how it went, from ${say(D.from)}.`), el('p', 'say', 'Tap to go on. Take as long as you like.')],
    (W, H, P, U) => ({ bg: C.G, b: P ? [[W * .5, H * .98, U * .78, U * .42, C.M], [W * .02, H * .6, U * .15, U * .15, C.L], [W * 1.02, H * .58, U * .13, U * .2, C.M], 0, 0, [W * .06, H * 1.02, U * .3, U * .15, C.L]] : [[W * .78, H * 1.0, U * .72, U * .42, C.M], [W * .56, H * .14, U * .13, U * .13, C.L], [W * .98, H * .2, U * .16, U * .2, C.M], 0, 0, [W * .56, H * 1.02, U * .28, U * .15, C.L]],
      num: { x: P ? W * .5 : W * .76, y: P ? H * .75 : H * .56, h: P ? U * .6 : Math.min(U * .54, W * .3), c: C.K, look: P ? [0, -1] : [-1, -.2], hat: 1 } }), { mh: '50%', enter() { mood('nineteen'); play('reveal'); burst(70, P ? W * .5 : W * .76, H * .6, .95); return null } }));

  /* 2: one number at a time */
  const SB = [[C.M, C.G, C.L], [C.L, C.M, C.G], [C.G, C.L, C.M]];
  arr(D.stats).forEach((s, i) => {
    const raw = s.value, isN = typeof raw === 'number' || /^\d+(\.\d+)?$/.test(say(raw)), v = +raw, dec = isN ? (say(raw).split('.')[1] || '').length : 0, full = isN ? v.toLocaleString('en-IN', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : say(raw);
    const n = el('div', 'num', full), len = Math.max(isN ? 1.6 : 2.1, [...full].reduce((a, c) => a + (/[.,]/.test(c) ? .45 : 1), 0)), [bg, c1, c2] = SB[i % 3];
    n.style.setProperty('--len', len.toFixed(2));
    add(scene('stat' + (i || ''), 'stats', 'plum', 'stat', [i ? null : el('p', 'rank', 'Nineteen in numbers'), n, el('h2', 'md', say(s.label)), s.note ? el('p', 'say', say(s.note)) : null],
      (W, H, P, U) => ({ bg, b: P ? [[W * (i % 2 ? .22 : .8), H * .25, U * .52, U * .5, c1], [W * (i % 2 ? .95 : .08), H * .92, U * .4, U * .34, c2], [W * (i % 2 ? .92 : .96), H * .62, U * .1, U * .1, c2]] : [[W * (i % 2 ? .2 : .34), H * .4, U * .62, U * .52, c1], [W * .82, H * .95, U * .5, U * .4, c2], [W * .62, H * .12, U * .1, U * .1, c2]],
        num: { x: P ? W * (i % 2 ? .42 : .36) : W * .78, y: P ? H * .81 : H * .62, h: P ? Math.min(U * .46, H * .2) : Math.min(U * .44, W * .26), c: C.K, look: P ? [.1, -1] : [-1, -.5], rot: i % 2 ? .08 : -.08 } }),
      { mh: P ? '64%' : '100%', enter() { if (s.sound) setTimeout(() => { if (cur?.el.contains(n)) play(s.sound) }, isN ? 1650 : 420); if (!isN) { n.textContent = full; play('pop'); return null }
        n.textContent = (0).toFixed(dec); let raf, t0 = 0, lastTick = 0; const D2 = 1300, o = { done: calm.matches };
        const put = q => { n.textContent = (v * q).toLocaleString('en-IN', { minimumFractionDigits: dec, maximumFractionDigits: dec }) };
        o.finish = () => { o.done = true; cancelAnimationFrame(raf); n.textContent = full; play('pop'); num.y.s -= 700; num.sy.s += 5 }; o.stop = () => { o.done = true; cancelAnimationFrame(raf); n.textContent = full };
        if (o.done) { n.textContent = full; return o }
        const step = t => { t0 ||= t + 260; const q = clamp((t - t0) / D2, 0, 1), e = 1 - Math.pow(1 - q, 3); put(e); if (q > 0 && t - lastTick > 85) { lastTick = t; play('count') } if (q >= 1) return o.finish(); raf = requestAnimationFrame(step) }; raf = requestAnimationFrame(step); return o } }));
  });

  /* 3: the numerals climb a column for each milestone */
  const ms = arr(D.milestones), M = ms.length;
  ms.forEach((m, i) => {
    const top = i === M - 1, rank = M - i, cols = Math.min(M, 5), cc = [C.M, C.G, C.M, C.G, C.K];
    const r = el('p', 'rank', top ? 'And number 1' : i ? `Number ${rank}` : `Her top ${M}, starting at number ${rank}`); if (!top && !i) r.textContent = `Your top ${M} of the year. Number ${rank}`;
    const t = el('h2', top ? 'xl' : 'lg', say(m.title)), p = m.note ? el('p', 'say', say(m.note)) : null;
    const w = (W, H, P, U) => { const x0 = P ? 0 : W * .54, cw = (P ? W : W * .46) / cols, b = []; const foot = H + 40, step = i - (M - cols);
      for (let c = 0; c < cols; c++) { const h = (P ? H * .4 : H * .62) * (.3 + .7 * (c + 1) / cols) * (c <= step || top ? 1 : .42); b.push([x0 + cw * (c + .5), foot - h / 2, cw * .47, h / 2 + 20, c === step ? (top ? C.W : C.K) : top ? (c % 2 ? C.G : C.L) : cc[c % 2], { n: 5, wob: .22 }]) }
      const c = Math.max(0, step), h = (P ? H * .4 : H * .62) * (.3 + .7 * (c + 1) / cols), nh = Math.min(H * (P ? .15 : 1), U * (top ? (P ? .33 : .34) : P ? .28 : .25));
      return { bg: top ? C.M : C.L, b, num: { x: clamp(x0 + cw * (c + .5), nh * .72, W - nh * .72), y: foot - h - 20 - nh * .47, h: nh, c: top ? C.G : C.W, look: P ? [-.3, -1] : [-1, -.3], hop: 1.25 } } };
    add(scene('milestone' + (i || ''), 'milestones', 'plum', '', [r, t, p], w, { mh: P ? '45%' : '100%', wide: P ? '' : '41vw', enter() {
      if (!top) { play('pop'); return null }
      play('drum'); [t, p].forEach(e => e?.classList.add('held')); num.h.t *= .75;
      return stagedReveal([[1500, () => { t.classList.remove('held'); play('reveal'); setTimeout(() => play('claps'), 180); num.h.t /= .75; num.y.s -= 900; burst(90, num.x.v, num.y.v, .9) }], [1950, () => p?.classList.remove('held')]]) } }));
  });

  /* 4 */
  if (arr(D.songs).length) { const li = arr(D.songs).map((s, i) => { let a = ''; if (/^https?:\/\//i.test(say(s.url))) { a = el('a'); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.setAttribute('aria-label', `Play ${say(s.title)}, opens in a new tab`); a.append(svg('0 0 24 24', '<path d="M8 5.2v13.6L19 12z" fill="currentColor" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>')); a.firstChild.style.width = '24px' }
      return el('li', 's', null, [el('span', 'r', i + 1), el('div', '', null, [el('b', '', say(s.title)), el('small', '', say(s.artist))]), a].filter(Boolean)) });
    li.forEach((l, i) => l.style.setProperty('--n', li.length - i)); const ol = el('ol', 'songs', null, li); ol.dataset.plain = 1;
    add(scene('songs', 'songs', 'white', '', [el('h2', 'lg', 'The songs that got you through it'), ol], (W, H, P, U) => ({ bg: C.K,
      b: [...Array(7)].map((_, i) => { const x0 = P ? 0 : W * .56, cw = (P ? W : W * .44) / 7, h = (P ? H * .13 : H * .34) * [.7, 1, .8, 1.15, .75, 1.05, .85][i]; return [x0 + cw * (i + .5), H + 30 - h / 2, cw * .4, h / 2 + 15, [C.G, C.M, C.L][i % 3], { n: 4.5, wob: .2, beat: .55 }] }),
      num: { x: P ? W * .3 : W * .78, y: P ? H * .8 : H * .42, h: P ? U * .22 : U * .4, c: C.G, phones: 1, beat: 1, look: P ? [.2, -.8] : [-.8, .1] } }), { mh: P ? (H < 700 ? '78%' : '72%') : '100%', enter() { play('pop') } })) }

  /* 5 */
  if (arr(D.quirks).length) { const q = arr(D.quirks), sz = [33, 41, 30, 45, 36, 31, 42], li = q.map((t, i) => { const l = el('li', '', null, [el('span', 'r', i + 1), el('span', '', say(t))]); const L = say(t).length; l.style.setProperty('--fs', sz[i % 7] * (L > 60 ? .62 : L > 34 ? .76 : 1)); l.style.setProperty('--rot', [-1.6, 1.2, -.6, 1.8, -1.2][i % 5] + 'deg'); return l });
    const ol = el('ol', 'quirks', null, li); ol.dataset.plain = 1;
    add(scene('quirks', 'quirks', 'plum', '', [el('h2', 'lg', 'Things only you do'), ol], (W, H, P, U) => ({ bg: C.G,
      b: P ? [[W * .95, H * .24, U * .3, U * .28, C.M], [W * .02, H * .62, U * .2, U * .3, C.M], [W * .7, H * 1.0, U * .5, U * .22, C.L]] : [[W * .82, H * .5, U * .5, U * .48, C.M], [W * .55, H * .95, U * .24, U * .2, C.L], [W * .6, H * .05, U * .16, U * .14, C.L]],
      num: { x: P ? W * .42 : W * .8, y: P ? H * .93 : H * .48, h: P ? U * .28 : Math.min(U * .5, W * .28), c: C.K, rot: Math.PI, look: [.3, .9], hop: 1.4 } }), { mh: P ? '80%' : '100%', enter() { li.forEach(l => l.classList.add('held', 's')); return stagedReveal(li.map((l, i) => [350 + i * 420, () => { l.classList.remove('held'); play('pop'); num.rot.s += 1.6 }])) } })) }

  /* 6 */
  if (arr(D.embarrassing).length) { let open = 0; const br = [['46% 54% 58% 42%/60% 48% 52% 40%', '56% 44% 46% 54%/46% 58% 42% 54%'], ['58% 42% 44% 56%/48% 56% 44% 52%', '44% 56% 58% 42%/58% 44% 56% 42%'], ['50% 50% 40% 60%/54% 42% 58% 46%', '42% 58% 54% 46%/44% 58% 44% 56%']], E = arr(D.embarrassing);
    const kids = E.map((x, i) => { const c = el('div', 'cover'), t = el('p', 't hid', say(x.title)), n = el('p', 'n hid', say(x.note)), b = el('button', 'lid', `Exhibit ${String.fromCharCode(65 + i)}`); b.setAttribute('aria-expanded', 'false'); b.style.cssText = `--br:${br[i % 3][0]};--br2:${br[i % 3][1]};--ad:${-i * 1.3}s;--gx:${[-12, 14, -6][i % 3]}vw;--gr:${[-24, 30, -16][i % 3]}deg`;
      b.onclick = () => { b.setAttribute('aria-expanded', 'true'); b.classList.add('gone'); c.classList.add('open'); c.tabIndex = -1; c.focus({ preventScroll: true }); c.style.outline = 'none'; b.disabled = true; setTimeout(() => b.remove(), 800); play(x.sound || (x.src ? 'shutter' : 'oops')); open++; if (open === E.length) setTimeout(() => muffle(false), 900); num.blush.t = open / E.length; num.lid.t = open === E.length ? 0 : 1; num.y.s += 700; num.rot.s += 2 * (open % 2 ? 1 : -1) }; if (x.src) { c.classList.add('pic'); const im = el('img'); im.src = x.src; im.alt = ''; const th = el('button', 'thumb hid', null, [im]); th.type = 'button'; th.setAttribute('aria-label', 'See the photo bigger');
        th.onclick = () => { const bi = el('img'); bi.src = x.src; bi.alt = say(x.title); const d = el('button', 'big', null, [bi]); d.type = 'button'; d.setAttribute('aria-label', 'Close the photo'); const close = () => { d.remove(); removeEventListener('keydown', key, true); th.focus({ preventScroll: true }) }, key = e => { e.stopPropagation(); if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close() } }; d.onclick = close; for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend']) d.addEventListener(ev, e => e.stopPropagation()); addEventListener('keydown', key, true); document.body.append(d); d.focus(); play('pop') };
        c.append(th) }
      c.append(t, n, b); return c });
    add(scene('oops', 'oops', 'plum', '', [el('h2', 'lg', 'We need to talk about this'), el('p', 'say', 'Tap each one. It’s all said with love.'), el('div', 'covers', null, kids)], (W, H, P, U) => ({ bg: C.M,
      b: P ? [[W * .96, H * .2, U * .24, U * .24, C.L], [W * .02, H * .86, U * .24, U * .3, C.L], 0, 0, 0, [W * .5, H * 1.04, U * .56, U * .24, C.G]] : [[W * .92, H * .16, U * .3, U * .28, C.L], [W * .56, H * .92, U * .2, U * .2, C.L], 0, 0, 0, [W * .78, H * .98, U * .5, U * .36, C.G]],
      num: { x: P ? W * .42 : W * .77, y: P ? H * .92 : H * .6, h: P ? U * .32 : Math.min(U * .54, W * .3), c: C.W, look: [P ? 0 : -.8, P ? -1 : -.3], rot: -.05 } }), { mh: P ? '81%' : '100%', leave() { muffle(false) }, enter() { play('scratch'); muffle(open < E.length) } })) }

  /* 7 */
  if (arr(D.photos).length) { const strip = el('div', 'strip'); strip.dataset.hold = 1; strip.tabIndex = 0; strip.setAttribute('aria-label', 'Photos, scroll sideways'); strip.setAttribute('role', 'group');
    arr(D.photos).forEach((p, i) => { let im; if (p.src) { im = el('img'); im.src = p.src; im.alt = say(p.caption); im.draggable = false; im.onload = () => { const r = clamp(im.naturalWidth / im.naturalHeight, .75, 1.35), h = r < 1 ? 340 : 240; im.parentElement.style.setProperty('--h', h + 'px'); im.parentElement.style.setProperty('--w', `calc(${r}*min(${h}px,max(170px,100dvh - 400px)) + 20px)`) } } else im = blankPhoto(i);
      const f = el('figure', 'ph', null, [im, el('figcaption', '', say(p.caption))]); f.style.cssText = `--w:${[300, 260, 320, 270, 310][i % 5]}px;--h:${[340, 290, 260, 330, 300][i % 5]}px;--rot:${[-3, 2.4, -1.4, 3.4, -2.2][i % 5]}deg;--y:${[-4, 12, -10, 8, 0][i % 5]}px`; strip.append(f) });
    let g = null, seen = 0; strip.onpointerdown = e => { if (e.pointerType === 'mouse') { g = [e.clientX, strip.scrollLeft]; strip.classList.add('grab') } }; addEventListener('pointermove', e => { if (g) strip.scrollLeft = g[1] - (e.clientX - g[0]) }); addEventListener('pointerup', () => { g = null; strip.classList.remove('grab') });
    strip.onscroll = () => { const c = strip.scrollLeft + strip.clientWidth / 2, k = [...strip.children].findIndex(f => f.offsetLeft + f.offsetWidth > c); if (k >= 0 && k !== seen) { seen = k; play('shutter') } drag.t = -((strip.scrollLeft) % 1) ; blobs[0].p.x.t = (P ? W * .3 : W * .4) - strip.scrollLeft * .12; num.lx.s += .2 };
    add(scene('photos', 'photos', 'plum', 'full', [el('h2', 'lg', 'Nineteen looked good on you'), strip], (W, H, P, U) => ({ bg: C.L, b: P ? [[W * .3, H * .5, U * .7, U * .56, C.G], [W * 1.0, H * .84, U * .34, U * .3, C.M], 0, 0, 0, [W * .1, H * 1.02, U * .34, U * .16, C.M]] : [[W * .4, H * .62, U * .8, U * .42, C.G], [W * .95, H * .18, U * .3, U * .26, C.M], 0, 0, 0, [W * .16, H * 1.04, U * .4, U * .14, C.M]],
      num: { x: P ? W * .26 : W * .2, y: P ? H * .93 : H * .93, h: P ? U * .26 : U * .24, c: C.K, look: [.5, -1] } }), { nofit: true, wide: '88vw', enter() { play('shutter'); strip.scrollLeft = 0 } })) }

  /* 8: the liquid settles into a portrait */
  if (D.persona) add(scene('persona', 'persona', 'plum', 'bot clear', [el('p', 'rank', 'What kind of nineteen were you?'), el('h2', 'xl', say(D.persona.title)), el('p', 'say', say(D.persona.line))], (W, H, P, U) => { const X = P ? W * .5 : W * .76, Y = P ? H * .25 : H * .38, r = P ? Math.min(U * .2, H * .093) : U * .2;
    return { bg: C.L, face: 1, b: [[X, Y + r * .5, r * 1.6, r * 2.15, C.K, { n: 2.6, wob: .7 }], [X, Y + r * 2.75, r * 2.1, r * 1.05, C.G, { n: 2.7, wob: .4 }], [X, Y + r * 1.25, r * .42, r * .8, C.M, { n: 3, wob: .2 }], [X, Y + r * .1, r, r * 1.12, C.M, { n: 2.2, wob: .35 }], [X - r * .42, Y - r * .92, r * 1.02, r * .52, C.K, { rot: -.34, wob: .6 }], [X - r * .66, Y + r * .56, r * .17, r * .12, C.G, { wob: .2 }], [X + r * .7, Y + r * .52, r * .17, r * .12, C.G, { wob: .2 }]],
      num: { x: X + r * .95, y: Y + r * 2.35, h: r * .62, c: C.W, look: [-.6, -.8], rot: .14, hop: .5 } } }, { mh: P ? '44%' : '100%', enter() { play('reveal') } }));

  /* 9 */
  const yes = el('button', 'btn', 'I’m ready'); yes.style.marginTop = '28px';
  const turn = add(scene('turn', 'turn', 'white', 'bot', [el('h2', 'xl', 'Ready to enter your 20s?'), yes], (W, H, P, U) => ({ bg: C.K, b: [[P ? W * .5 : W * .75, H * (P ? .34 : .5), U * .44, U * .42, C.K2, { wob: .5 }], [W * .5, H * 1.5, W * .5, H * .1, C.G]], num: { x: P ? W * .5 : W * .75, y: H * (P ? .34 : .5), h: P ? U * .52 : U * .5, c: C.W, look: P ? [0, .9] : [-1, 0], hop: .3 } }), { mh: '54%', gate() { yes.classList.remove('nudge'); void yes.offsetWidth; yes.classList.add('nudge'); yes.focus({ preventScroll: true }) }, before() { yes.classList.remove('nudge') }, enter() { mood('turn') } }));
  yes.onclick = () => theMoment();
  const hi = add(scene('twenty', 'turn', 'plum', 'late', [el('h2', 'xl', `Welcome to your twenties, ${say(D.names?.twenty || D.nickname || D.name)}`), el('p', 'say', 'Look at all that sky.')], morning, { mh: '42%' }));

  /* 10 */
  if (arr(D.vision).length) { const V = arr(D.vision), per = P ? 2 : Math.ceil(V.length / (V.length > 5 ? 2 : 1)), shape = ['999px 999px 18px 18px', '20px', '46% 54% 50% 50%/52% 46% 54% 48%', '14px 90px 14px 14px', '26px 26px 90px 26px', '20px', '999px', '18px 18px 18px 80px'], fr = [1.05, 1.15, .95, 1.1], fc = P ? [[5, 6.4], [6.6, 5], [4.8, 6], [6, 5.2]] : [[5, 7, 5.4, 6.4], [6.8, 5, 6.6, 5.2]], wall = el('div', 'wall'), pins = [];
    for (let i = 0; i < V.length; i += per) { const row = el('div'); row.style.setProperty('--fr', fr[i / per % 4]); V.slice(i, i + per).forEach((v, j) => { const k = i + j, f = el('figure', 'pin'), pic = el('div', 'pic'); pic.append(drawing(v.kind)); f.append(pic, el('figcaption', '', say(v.word)));
        f.style.cssText = `--fc:${fc[(i / per) % fc.length][j] || 5};--shape:${shape[k % 8]};--rot:${[-2.2, 1.8, 1.4, -2, -1.2, 2.4, 2, -1.6][k % 8]}deg;--lr:${[2, -3, -2, 2.5, 3, -2.5, -3, 2][k % 8]}deg;--y:${[0, 6, 3, -4, 5, -2, 0, 4][k % 8]}px;--px:${[46, 30, 58, 24, 40, 62, 48, 30][k % 8]}%;--lx:${[3, 12, 8, 2, 14, 5, 10, 6][k % 8]}%;--pc:var(--${['guava', 'marigold', 'plum', 'guava'][k % 4]})`; pins.push(f); row.append(f) }); wall.append(row) }
    wall.dataset.plain = 1; wall.classList.add('s'); const s = scene('vision', 'vision', 'plum', 'full', [el('h2', 'md', 'What twenty could look like'), wall], (W, H, P, U) => ({ bg: C.S, b: [[W * .95, H * .08, U * .3, U * .28, C.M], [W * .05, H * .55, U * .34, U * .24, C.W], [W * .8, H * .98, U * .6, U * .2, C.W], [W * .2, H * 1.03, U * .4, U * .16, C.W]], num: { x: W * (P ? .84 : .9), y: H + U * .5, h: U * .2, c: C.G, hop: 0 } }),
      { nofit: true, wide: '88vw', enter(d) { pins.forEach(p => p.classList.add('up')); return stagedReveal(pins.map((p, i) => [450 + i * 300, () => { p.classList.remove('up'); play('pop') }])) } });
    s.inn.style.height = '100%'; s.inn.style.paddingBottom = 'calc(env(safe-area-inset-bottom) + 44px)'; add(s) }

  /* 11 */
  if (arr(D.goals).length) { const G = arr(D.goals), hearts = new Set(arr(read('twenty.hearts', []))), tally = el('p', 'tally'), count = () => { const n = G.filter(g => hearts.has(g.id)).length; tally.textContent = n ? `${inWords(n)} hearted. ${n === 1 ? 'It' : 'They'}’ll be waiting for you at the end.` : 'The ones you heart will be waiting for you at the end.' };
    tally.setAttribute('role', 'status'); const ul = el('ul', 'wish', null, G.map(g => { const h = svg('0 0 24 24', `<path d="${HEART}"/>`), b = el('button', '', null, [h, el('span', '', say(g.text))]); b.type = 'button'; b.setAttribute('aria-pressed', hearts.has(g.id));
      b.onclick = () => { if (performance.now() - swiped < 400) return; const on = !hearts.has(g.id); on ? hearts.add(g.id) : hearts.delete(g.id); b.setAttribute('aria-pressed', on); b.classList.remove('beat'); if (on) { void b.offsetWidth; b.classList.add('beat'); num.y.s -= 420; num.sy.s += 3 } play(on ? 'heart' : 'tap'); Gift.store.set('twenty.hearts', JSON.stringify([...hearts])); count() }; return el('li', '', null, [b]) })); ul.dataset.hold = 1; count();
    const s = scene('goals', 'goals', 'plum', 'full', [el('h2', 'md', `${inWords(G.length)} things for twenty`), el('p', 'say', 'Heart the ones you want. All of them, two of them, none of them.'), ul, tally], (W, H, P, U) => ({ bg: C.W, b: [[W * 1.0, H * .06, U * .3, U * .26, C.S], [W * .02, H * 1.0, U * .62, U * (P ? .27 : .2), C.S]], num: { x: W * (P ? .84 : .88), y: H * (P ? .1 : .14), h: U * (P ? .13 : .15), c: C.G, look: [-.7, .7], rot: .1 } }), { nofit: true, wide: '88vw' }); s.inn.style.height = '100%'; s.inn.querySelector('h2').style.maxWidth = P ? '8.2em' : ''; add(s) }

  /* 12 */
  { const L = el('div', 'letter', null, [...arr(D.message).map(p => p.hidden ? secretBit(p) : el('p', '', say(p))), el('p', 'sign', say(D.from))]); L.dataset.hold = 1; L.tabIndex = 0; L.setAttribute('role', 'group'); L.setAttribute('aria-label', 'A letter');
    const s = scene('letter', 'letter', 'plum', 'full mid clear', [L], (W, H, P, U) => ({ bg: C.W, b: [[W * 1.1, -H * .12, U * .3, U * .2, C.S, { wob: .4 }], [-W * .1, H * 1.12, U * .4, U * .2, C.S, { wob: .4 }]], num: { x: W * .5, y: H + U * .5, h: U * .2, c: C.G, hop: 0, lid: 0 } }), { nofit: true, wide: '100%', enter() { mood('letter'); L.scrollTop = 0 }, leave() { mood('twenty') } }); add(s) }

  /* 13 */
  const o = el('a', 'btn', 'Open it'); o.href = 'app/index.html?from=story'; o.style.cssText = '--b:var(--plum);--bi:var(--white);margin-top:28px';
  o.onclick = e => { e.preventDefault(); if (busy) return; busy = true; play('unlock'); const r = o.getBoundingClientRect(), c = el('div'); c.id = 'cover'; c.style.left = r.left + r.width / 2 + 'px'; c.style.top = r.top + r.height / 2 + 'px'; document.body.append(c); num.x.t = r.left + r.width / 2; num.y.t = r.top + r.height / 2; num.h.t = 0; void c.offsetWidth; c.style.transform = `scale(${Math.hypot(W, H) / 18})`; setTimeout(() => { location.href = o.href }, calm.matches ? 60 : 820) };
  add(scene('last', 'last', 'plum', '', [el('h2', 'lg', 'One last thing'), el('p', 'say', say(D.companionLine || 'Something for the whole year.')), o], (W, H, P, U) => ({ bg: C.M, b: P ? [[W * .5, H * .8, U * .6, U * .42, C.S], [W * .02, H * .58, U * .14, U * .14, C.W], 0, 0, 0, [W * .24, H * 1.02, U * .5, U * .2, C.W], [W * .95, H * 1.03, U * .34, U * .24, C.W]] : [[W * .76, H * .54, U * .5, U * .46, C.S], [W * .56, H * .1, U * .12, U * .1, C.W], 0, 0, 0, [W * .62, H * 1.02, U * .4, U * .2, C.W], [W * .94, H * 1.02, U * .42, U * .26, C.W]],
    num: { x: P ? W * .5 : W * .76, y: P ? H * .77 : H * .55, h: P ? U * .48 : Math.min(U * .46, W * .26), c: C.G, look: P ? [-.3, -1] : [-1, -.1] } }), { mh: '54%', enter() { Gift.store.set('twenty.done', '1') } }));
}
function morning(W, H, P, U) { return { bg: C.S, b: P ? [[W * .5, H * .66, U * .46, U * .46, C.M, { wob: .3 }], [W * .06, H * .52, U * .2, U * .07, C.W, { n: 2.4 }], [W * .98, H * .47, U * .17, U * .06, C.W, { n: 2.4 }], [W * .5, H * 1.04, U * .8, U * .24, C.W], 0, [W * .1, H * .98, U * .42, U * .22, C.W], [W * .92, H * 1.0, U * .4, U * .26, C.W]]
  : [[W * .75, H * .52, U * .42, U * .42, C.M, { wob: .3 }], [W * .5, H * .16, U * .2, U * .07, C.W, { n: 2.4 }], [W * .97, H * .28, U * .2, U * .08, C.W, { n: 2.4 }], [W * .5, H * 1.08, W * .6, U * .2, C.W], 0, [W * .52, H * 1.02, U * .44, U * .2, C.W], [W * .93, H * .98, U * .46, U * .26, C.W]],
  num: { x: P ? W * .5 : W * .75, y: P ? H * .72 : H * .58, h: P ? U * .55 : Math.min(U * .5, W * .27), c: C.G, look: P ? [0, -1] : [-.7, -.6], hop: 1 } } }

/* the odometer turns: strain, strain, then nine tips over and takes the one with it */
function theMoment() {
  if (busy) return; busy = true; play('tap'); const s = cur, i = list.findIndex(x => x.id === 'twenty');
  const land = () => { num.roll1 = num.roll9 = 1; rolled = true; mood('twenty'); play('boom'); at = i; enter(list[i], 1, 'burst'); busy = false };
  if (calm.matches) return land();
  s.el.style.setProperty('--d', 1); s.el.dataset.state = 'out'; s.el.inert = true; $('#prev').hidden = $('#segs').hidden = true;
  num.x.t = W / 2; num.y.t = H * .47; num.h.t = Math.min(W * .56, H * .6); num.look = [0, -1]; blobs[0].p.x.t = W / 2; blobs[0].p.y.t = H * .47; blobs[0].p.rx.t = blobs[0].p.ry.t = U * .62;
  const dawn = blobs[1], glow = (y, c) => { dawn.p.x.t = W / 2; dawn.p.y.t = H * y; dawn.p.rx.t = W * .8; dawn.p.ry.t = H * .3; dawn.to = hex(c) };
  const tw = (from, to, ms, e, put, done) => { const t0 = performance.now(), f = t => { const q = clamp((t - t0) / ms, 0, 1); put(from + (to - from) * e(q)); q < 1 ? requestAnimationFrame(f) : done?.() }; requestAnimationFrame(f) };
  const out = q => 1 - Math.pow(1 - q, 3), inn = q => q * q * q, io = q => q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2, r9 = v => num.roll9 = v, r1 = v => num.roll1 = v;
  const strain = (a, sh) => { play('tick'); num.sx.s = 3 * sh; num.sy.s = -4 * sh; tw(0, a, 260, out, r9, () => { num.x.s = 420 * sh; tw(a, 0, 240, inn, r9, () => { num.y.s = 420 * sh; num.sy.s = -4 }) }) };
  setTimeout(() => { strain(.14, 1); glow(1.24, C.G) }, 750);
  setTimeout(() => play('riser'), 1780); setTimeout(() => mood(null), 2300);
  setTimeout(() => { strain(.3, 1.5); glow(1.12, C.G); blobs[0].to = hex('#a3285a') }, 1550);
  setTimeout(() => { play('drum'); num.sy.t = .86; num.sx.t = 1.08; glow(1.02, C.M); blobs[0].to = hex(C.G) }, 2250);
  setTimeout(() => { num.sy.t = num.sx.t = 1; num.sy.s = 6; tw(0, 1, 620, io, r9); setTimeout(() => tw(0, 1, 560, io, r1, () => { play('reveal'); num.y.s = 900; num.sy.s = -9; num.sx.s = 7;
    setTimeout(() => { const y = num.y.v; land(); play('confetti'); burst(130, W / 2, y, 1.25); setTimeout(() => burst(60, W * .1, H * .8, 1.1), 260); setTimeout(() => burst(60, W * .9, H * .8, 1.1), 420) }, 160) }), 330) }, 2750);
}

/* ================================================================ drawings */
function blankPhoto(i) { const a = [[C.L, C.M, C.G, C.K], [C.M, C.G, C.K, C.L], [C.G, C.L, C.M, C.K], [C.K, C.M, C.L, C.G]][i % 4];
  return svg('0 0 200 200', `<path fill="${a[0]}" d="M0 0h200v200H0z"/><circle cx="${[146, 52, 100, 138][i % 4]}" cy="62" r="28" fill="${a[1]}"/><path fill="${a[2]}" d="M-10 150c40-50 70-50 110-10s70 20 120-20v90H-10z"/><path fill="${a[3]}" d="M-10 178c50-30 90-24 130-6s60 4 90-10v50H-10z"/><g stroke="${C.K}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path fill="${C.W}" d="M64 92h18l8-13h24l8 13h16a8 8 0 0 1 8 8v40a8 8 0 0 1-8 8H64a8 8 0 0 1-8-8v-40a8 8 0 0 1 8-8z"/><circle cx="102" cy="119" r="16" fill="${a[1]}"/></g>`) }
function drawing(kind) { const { K, K2, G, M, L, S, W } = C, bg = c => `<path fill="${c}" d="M-60-60h320v280H-60z"/>`, note = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0v-34l26-7v34" fill="none" stroke="${c}" stroke-width="6" stroke-linejoin="round"/><ellipse cx="-7" cy="1" rx="9" ry="7" fill="${c}"/><ellipse cx="19" cy="-6" rx="9" ry="7" fill="${c}"/></g>`;
  const A = {
    mountains: bg(L) + `<circle cx="142" cy="46" r="22" fill="${M}"/><path fill="${K2}" d="m-40 170 72-104q8-10 16 0l70 104z"/><path fill="${K}" d="m50 170 62-88q7-9 14 0l84 88z"/><path fill="${W}" d="m22 80 10-14q8-10 16 0l11 17-11 8-9-8-9 9zM103 95l9-13q7-9 14 0l13 14-12 6-8-7-8 8z"/><path fill="${G}" d="M-60 140q70-34 140-10t180-14v110H-60z"/><path d="M66 172q20-18 8-28t18-14" fill="none" stroke="${W}" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 11"/>`,
    room: bg(M) + `<path fill="${G}" d="M-60 124h320v100H-60z"/><rect x="26" y="26" width="58" height="62" rx="29" fill="${S}"/><path d="M55 26v62M26 58h58" stroke="${W}" stroke-width="5"/><path d="M124-20v50" stroke="${K}" stroke-width="4"/><path fill="${K}" d="M104 50q4-22 20-22t20 22z"/><circle cx="124" cy="53" r="7" fill="${W}"/><path fill="${K}" d="M92 140V96q0-8 8-8t8 8v18h70q10 0 10 10v16z"/><path fill="${L}" d="M108 118q0-14 14-14h56q10 0 10 12v14h-80z"/><rect x="112" y="98" width="30" height="16" rx="8" fill="${W}"/><path fill="${W}" d="M36 116h26l-4 26H40z"/><path d="M49 116c-2-18-14-20-18-22 0 14 8 20 18 22zm0 0c0-20 8-28 16-32 4 16-4 28-16 32z" fill="${K}"/>`,
    letter: bg(G) + `<rect x="52" y="18" width="96" height="90" rx="6" fill="${W}"/><path d="M68 40h36M68 56h64M68 72h54" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path fill="${M}" d="M36 66v66q0 10 10 10h108q10 0 10-10V66l-64 44z"/><path fill="none" stroke="${K}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" d="m36 66 58 40q6 4 12 0l58-40M40 138l36-34M160 138l-36-34"/><circle cx="142" cy="30" r="15" fill="${L}"/><path d="m135 30 5 6 9-11" fill="none" stroke="${K}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`,
    sun: bg(L) + `<g stroke="${M}" stroke-width="13" stroke-linecap="round">${[...Array(12)].map((_, i) => { const a = i / 12 * 6.283; return `<path d="M${100 + 57 * Math.cos(a)} ${74 + 57 * Math.sin(a)}L${100 + 70 * Math.cos(a)} ${74 + 70 * Math.sin(a)}"/>` }).join('')}</g><circle cx="100" cy="74" r="42" fill="${M}"/><path d="M78 72q8 8 16 0M106 72q8 8 16 0M90 90q10 9 20 0" fill="none" stroke="${K}" stroke-width="4.5" stroke-linecap="round"/><path fill="${W}" d="M-60 128q30-16 60-6 22-16 46-2 26-18 54 0 26-16 50 0 20-12 40 0 30-8 70 6v100H-60z"/>`,
    music: bg(K) + `<circle cx="36" cy="38" r="14" fill="${M}"/>${note(86, 44, .8, G)}${note(150, 40, .62, L)}<path fill="${G}" d="M18 122q-2-24 22-28l18-4 20-24q6-6 14-6h38q10 0 16 8l16 24 14 4q12 4 12 16v12z"/><path fill="${S}" d="M70 90l15-18q3-4 8-4h12v22zM112 68h16q6 0 9 5l11 17h-36z"/><path fill="${M}" d="M176 104h12v8h-12z"/><g fill="${W}"><circle cx="56" cy="122" r="17"/><circle cx="150" cy="122" r="17"/></g><g fill="${K}"><circle cx="56" cy="122" r="8"/><circle cx="150" cy="122" r="8"/></g><path d="M-60 141h320" stroke="${K2}" stroke-width="6"/>`,
    table: bg(K2) + `<ellipse cx="100" cy="78" rx="74" ry="54" fill="${M}"/>${[[56, 62], [100, 42], [144, 62], [130, 104], [72, 104]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="16" fill="${W}"/><circle cx="${x}" cy="${y}" r="9" fill="${[G, L, G, L, G][i]}"/>`).join('')}<circle cx="100" cy="75" r="13" fill="${G}"/><circle cx="96" cy="72" r="3" fill="${W}"/><circle cx="104" cy="77" r="3" fill="${W}"/>${[[8, 70], [100, 8], [192, 70], [154, 146], [46, 146]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="22" ry="17" fill="${[L, G, L, G, L][i]}"/><circle cx="${x}" cy="${y}" r="12" fill="${K}"/>`).join('')}`,
    sea: bg(K) + `<circle cx="132" cy="44" r="24" fill="${M}"/><circle cx="142" cy="37" r="20" fill="${K}"/><g fill="${W}"><circle cx="40" cy="30" r="3"/><circle cx="76" cy="50" r="2.4"/><circle cx="98" cy="22" r="3"/><circle cx="176" cy="70" r="2.6"/></g><path fill="${L}" d="M-60 96q20-14 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0v120H-60z"/><path fill="${S}" d="M-50 116q20-14 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0v110H-60z"/><path fill="${G}" d="M58 104h54q-6 20-20 20H76q-14 0-18-20z"/><path fill="${W}" d="M84 100V62q22 14 24 38zM80 100V70q-14 12-16 30z"/><path fill="${W}" d="M-60 138q20-12 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0v80H-60z"/>`,
    door: bg(L) + `<path fill="${K}" d="M-60 138h320v90H-60z"/><path fill="${W}" d="M56 138V52q0-38 44-38t44 38v86z"/><path fill="${G}" d="M65 138V54q0-31 35-31t35 31v84z"/><circle cx="124" cy="92" r="6" fill="${M}"/><path d="m84 68 16-18 16 18" fill="none" stroke="${K}" stroke-width="3.5"/><circle cx="100" cy="49" r="4" fill="${K}"/><rect x="76" y="66" width="48" height="25" rx="6" fill="${M}"/><path d="M86 80q6 5 12 0M104 80q6 5 12 0" fill="none" stroke="${K}" stroke-width="3.5" stroke-linecap="round"/><path fill="${M}" d="M62 138h76l8 14H54z"/>`,
    lake: bg(S) + `<circle cx="150" cy="36" r="20" fill="${M}"/><path fill="${G}" d="M-60 84q50-44 90-16 40-40 84-4 46-30 126 20v30H-60z"/><path fill="${K2}" d="M-60 96h320v130H-60z"/><g fill="none" stroke="${L}" stroke-width="4" stroke-linecap="round"><path d="M18 118h30M140 112h34M34 146h20M150 142h26"/></g><path fill="${W}" d="M66 112h68q-4 26-22 26H88q-18 0-22-26z"/><path d="M76 112V88h48v24" fill="none" stroke="${W}" stroke-width="5"/><path fill="${M}" d="M68 90q32-26 64 0z"/><circle cx="91" cy="103" r="7" fill="${G}"/><circle cx="109" cy="103" r="7" fill="${L}"/>`,
    beach: bg(S) + `<circle cx="150" cy="40" r="22" fill="${M}"/><path fill="${K2}" d="M-60 74q20-12 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0v40H-60z"/><path fill="${M}" d="M-60 110q90-24 160-8t160-6v130H-60z"/><path d="m92 128-16-74" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path fill="${G}" d="M24 76q6-44 48-50 40-2 58 32z"/><path fill="${W}" d="M42 70q8-34 30-44 4 18 2 38zM92 60q0-24-20-34 30 0 42 30z"/><path fill="${L}" d="m108 124 58-10 10 14-60 12z"/>`,
    trampoline: bg(M) + `<path fill="${G}" d="M-60 134h320v90H-60z"/><g stroke="${K}" stroke-width="6" stroke-linecap="round"><path d="M42 112v30M158 112v30M100 122v26"/></g><ellipse cx="100" cy="112" rx="72" ry="16" fill="${K}"/><ellipse cx="100" cy="110" rx="58" ry="10" fill="${L}"/><g stroke="${K}" stroke-width="8" stroke-linecap="round" fill="none"><path d="m100 58-28-20M100 58l28-20M94 78 74 92M106 78l22 12"/></g><path fill="${G}" d="M86 46h28l8 36H78z"/><circle cx="100" cy="30" r="14" fill="${W}"/><path fill="${K}" d="M85 32q-3-20 15-20t15 20q-6-10-15-10t-15 10z"/><path d="M50 60v24M150 58v24" stroke="${W}" stroke-width="5" stroke-linecap="round"/>`,
    lock: bg(K) + `<path fill="${G}" d="M-60 132h320v90H-60z"/><path d="M72 66V48q0-28 28-28t28 28v18" fill="none" stroke="${L}" stroke-width="13"/><rect x="54" y="62" width="92" height="72" rx="16" fill="${M}"/><circle cx="100" cy="92" r="11" fill="${K}"/><path fill="${K}" d="M95 96h10l5 24H90z"/><g fill="none" stroke="${W}" stroke-width="6" stroke-linecap="round"><circle cx="168" cy="44" r="11"/><path d="M168 55v34M168 76h10M168 88h8"/></g>`,
    other: bg(G) + `<path d="M100 104q-14 22 2 34t-4 34" fill="none" stroke="${K}" stroke-width="4" stroke-linecap="round"/><path fill="${M}" d="M100 14c30 0 44 20 44 42 0 26-24 44-44 50-20-6-44-24-44-50 0-22 14-42 44-42z"/><path fill="${K}" d="m91 116 9-12 9 12z"/><path d="M76 50q2-16 16-20" fill="none" stroke="${W}" stroke-width="7" stroke-linecap="round"/><ellipse cx="24" cy="120" rx="34" ry="13" fill="${W}"/><ellipse cx="176" cy="96" rx="34" ry="13" fill="${W}"/>`
  }; return svg('0 0 200 160', A[kind] || A.other) }

/* ================================================================ go */
resize(); addEventListener('resize', resize); requestAnimationFrame(frame);
document.fonts?.ready.then(() => cur && fit(cur));
Gift.preload().catch(() => {}); try { globalThis.Sound?.preload?.() } catch {}
if (!PREVIEW && Date.now() < Date.parse(PUBLIC.opensAt)) enter(lockScene(), 1);
else { world(hello, 'still'); num.h.v = 0; gate() }
if (PREVIEW) globalThis.__story = { get id() { return cur?.id }, get at() { return at }, list, next, prev, go, get show() { return show }, get busy() { return busy }, get fps() { return frames } };
})();
