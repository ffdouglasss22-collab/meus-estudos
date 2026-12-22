/* Raio-X do vídeo modelo: descobre cortes, transições, movimento, cor, textos, barras e batida.
   Tudo roda no aparelho, olhando os pixels e o som do vídeo pronto. */
const CEL = 24; // grade de comparação CEL x CEL

function reduzir(d, w, h) { // média de cor por célula (luz, azul, vermelho)
  const o = new Float32Array(CEL * CEL * 3);
  for (let cy = 0; cy < CEL; cy++) for (let cx = 0; cx < CEL; cx++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = Math.floor(cy * h / CEL); y < Math.floor((cy + 1) * h / CEL); y += 2) for (let x = Math.floor(cx * w / CEL); x < Math.floor((cx + 1) * w / CEL); x++) { const i = (y * w + x) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    n ||= 1; r /= n; g /= n; b /= n; const Y = .299 * r + .587 * g + .114 * b, k = (cy * CEL + cx) * 3; o[k] = Y; o[k + 1] = (b - Y) * .564; o[k + 2] = (r - Y) * .713;
  }
  return o;
}
const difer = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / (a.length / 3); };
function cinzaMeio(d, w, h) { const W = w >> 1, H = h >> 1, o = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * 2 * w + x * 2) * 4, j = i + 4, k = i + w * 4; o[y * W + x] = (d[i + 1] * 2 + d[i] + d[j + 1] * 2 + d[j] + d[k + 1] * 2) >> 3; } return { d: o, w: W, h: H }; }

/* Faixas horizontais que parecem texto sobreposto: muitas bordas fortes com a mesma cor viva */
function faixasTexto(d, w, h) {
  const lin = new Uint16Array(h), hits = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w - 3; x++) {
    const i = (y * w + x) * 4, j = i + 12, a = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2], b = .3 * d[j] + .59 * d[j + 1] + .11 * d[j + 2];
    if (Math.abs(a - b) > 95) { lin[y]++; const k = a > b ? i : j; hits.push(y, x, (d[k] >> 6) << 4 | (d[k + 1] >> 6) << 2 | d[k + 2] >> 6, k); x += 2; }
  }
  const min = Math.max(4, w * .022), gap = h * .014, fx = []; let a = -1, u = -1;
  for (let y = 0; y < h; y++) if (lin[y] >= min) { if (a < 0) a = y; else if (y - u > gap) { fx.push([a, u]); a = y; } u = y; } if (a >= 0) fx.push([a, u]);
  const r = [];
  for (const [y0, y1] of fx) {
    const alt = (y1 - y0 + 1) / h; if (alt < .012 || alt > .2) continue;
    const cont = {}, col = new Uint8Array(32); let n = 0, xa = w, xb = 0; const cor = {};
    for (let q = 0; q < hits.length; q += 4) if (hits[q] >= y0 && hits[q] <= y1) { n++; const c = hits[q + 2], k = hits[q + 3]; cont[c] = (cont[c] || 0) + 1; const s = cor[c] ||= [0, 0, 0]; s[0] += d[k]; s[1] += d[k + 1]; s[2] += d[k + 2]; }
    const [c, m] = Object.entries(cont).sort((p, q) => q[1] - p[1])[0]; if (m / n < .5) continue;
    for (let q = 0; q < hits.length; q += 4) if (hits[q] >= y0 && hits[q] <= y1 && hits[q + 2] == c) { const x = hits[q + 1]; xa = Math.min(xa, x); xb = Math.max(xb, x); }
    const lw = Math.max(1, xb - xa); if (lw < w * .06) continue;
    const mapa = new Float32Array(48 * 3); for (let q = 0; q < hits.length; q += 4) if (hits[q] >= y0 && hits[q] <= y1) mapa[Math.floor((hits[q] - y0) / (y1 - y0 + 1) * 3) * 48 + Math.floor(hits[q + 1] / w * 48)]++;
    r.push({ y0: y0 / h, y1: (y1 + 1) / h, xa: xa / w, xb: xb / w, cor: cor[c].map(v => v / m), mapa, forca: m / n });
  }
  // linhas próximas e da mesma cor formam um único texto
  const j = []; for (const f of r) { const u = j.at(-1); if (u && f.y0 - u.y1 < Math.max(f.y1 - f.y0, .02) * .8 && Math.abs(f.cor[0] - u.cor[0]) + Math.abs(f.cor[1] - u.cor[1]) + Math.abs(f.cor[2] - u.cor[2]) < 120) { u.lin++; u.y1 = f.y1; u.xa = Math.min(u.xa, f.xa); u.xb = Math.max(u.xb, f.xb); for (let i = 0; i < u.mapa.length; i++) u.mapa[i] += f.mapa[i]; } else j.push({ ...f, lin: 1, alt: f.y1 - f.y0 }); }
  return j;
}
const cosseno = (a, b) => { let s = 0, p = 0, q = 0; for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; p += a[i] * a[i]; q += b[i] * b[i]; } return s / (Math.sqrt(p * q) || 1); };
function juntarTextos(am, cortes, dur) { // am: [{t, fx}]
  const abertos = [], fim = [];
  for (const { t, fx } of am) {
    for (const f of fx) {
      const a = abertos.find(o => !o.usado && Math.abs(o.y0 - f.y0) < .025 && Math.abs(o.y1 - f.y1) < .025 && cosseno(o.mapa, f.mapa) > .8);
      if (a) { a.fim = t; a.n++; a.usado = true; a.mapa = f.mapa; a.cores.push(f.cor); } else abertos.push({ ...f, ini: t, fim: t, n: 1, usado: true, cores: [f.cor] });
    }
    for (let i = abertos.length - 1; i >= 0; i--) { const o = abertos[i]; if (!o.usado && t - o.fim > .3) { fim.push(o); abertos.splice(i, 1); } o.usado = false; }
  }
  const passo = am.length > 1 ? am[1].t - am[0].t : .2;
  let r = fim.concat(abertos).filter(o => o.n >= 3 && o.fim - o.ini > .3);
  return r.sort((a, b) => a.ini - b.ini).slice(0, 80).map(o => ({ start: +Math.max(0, o.ini - passo / 2).toFixed(2), end: +Math.min(dur, o.fim + passo / 2).toFixed(2), y: (o.y0 + o.y1) / 2 - .5, x: clamp((o.xa + o.xb) / 2 - .5, -.4, .4), alt: o.alt, lin: o.lin, larg: o.xb - o.xa, color: rgbHex([0, 1, 2].map(c => mediana(o.cores.map(k => k[c])))), text: '' }));
}

/* Movimento de câmera entre dois quadros: escala + deslocamento, por casamento de blocos */
function movimento(A, B) {
  const { w, h } = A, a = A.d, b = B.d, pts = [], N = 12, R = 5;
  for (let y = R + 2; y + N + R < h; y += 14) for (let x = R + 2; x + N + R < w; x += 14) {
    let g = 0; for (let j = 0; j < N; j += 2) for (let i = 0; i < N; i += 2) { const k = (y + j) * w + x + i; g += Math.abs(a[k] - a[k + 1]) + Math.abs(a[k] - a[k + w]); } if (g < 220) continue;
    const sad = (dx, dy) => { let s = 0; for (let j = 0; j < N; j += 2) for (let i = 0; i < N; i++) s += Math.abs(a[(y + j) * w + x + i] - b[(y + j + dy) * w + x + i + dx]); return s; };
    let bs = 1e9, bx = 0, by = 0; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const s = sad(dx, dy) + (Math.abs(dx) + Math.abs(dy)) * .5; if (s < bs) { bs = s; bx = dx; by = dy; } }
    if (Math.abs(bx) === R || Math.abs(by) === R || bs > N * N / 2 * 22) continue;
    const c = sad(bx, by), l = sad(bx - 1, by), r = sad(bx + 1, by), u = sad(bx, by - 1), d = sad(bx, by + 1), sub = (m, p) => { const q = m + p - 2 * c; return q > 0 ? clamp((m - p) / (2 * q), -.5, .5) : 0; };
    pts.push([x + N / 2 - w / 2, y + N / 2 - h / 2, bx + sub(l, r), by + sub(u, d)]);
  }
  if (pts.length < 10) return null; let sel = pts, s = 0, tx = 0, ty = 0;
  for (let k = 0; k < 4; k++) {
    const n = sel.length, mx = media_(sel.map(p => p[0])), my = media_(sel.map(p => p[1])), mu = media_(sel.map(p => p[2])), mv = media_(sel.map(p => p[3])); let nu = 0, de = 0;
    for (const p of sel) { nu += (p[0] - mx) * (p[2] - mu) + (p[1] - my) * (p[3] - mv); de += (p[0] - mx) ** 2 + (p[1] - my) ** 2; } s = nu / (de || 1); tx = mu - s * mx; ty = mv - s * my;
    const er = pts.map(p => Math.hypot(p[2] - s * p[0] - tx, p[3] - s * p[1] - ty)), lim = Math.max(.6, mediana(er) * 1.8); const nv = pts.filter((_, i) => er[i] <= lim); if (nv.length < 6 || nv.length === n && k) break; sel = nv;
  }
  return sel.length < pts.length * .35 ? null : { s: 1 + s, tx: tx / w, ty: ty / h };
}
function mesmaCena(a, b) { const m = f => [0, 1, 2].map(c => { let s = 0; for (let i = c; i < f.length; i += 3) s += f[i]; return s / (f.length / 3); }), p = m(a), q = m(b); return Math.abs(p[0] - q[0]) < 22 && Math.abs(p[1] - q[1]) < 6 && Math.abs(p[2] - q[2]) < 6; }
/* Mesmo enquadramento com zoom diferente antes e depois do corte ("punch-in")? */
function puxadaZoom(A, B) {
  const N = 40, am = (I, s, dx, dy) => { const o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = Math.round(I.w * (.5 + ((x + .5) / N - .5) * .62 * s + dx)), v = Math.round(I.h * (.5 + ((y + .5) / N - .5) * .62 * s + dy)); o[y * N + x] = u < 0 || v < 0 || u >= I.w || v >= I.h ? 0 : I.d[v * I.w + u]; } const m = media_(o); let q = 0; for (let i = 0; i < o.length; i++) { o[i] -= m; q += o[i] * o[i]; } q = Math.sqrt(q) || 1; for (let i = 0; i < o.length; i++) o[i] /= q; return o; };
  const ref = am(A, 1, 0, 0); let best = [0, 1], um = 0;
  for (let s = .7; s <= 1.45; s += .05) for (let dx = -.09; dx <= .091; dx += .03) for (let dy = -.09; dy <= .091; dy += .03) { const b = am(B, s, dx, dy); let c = 0; for (let i = 0; i < b.length; i++) c += ref[i] * b[i]; if (c > best[0]) best = [c, s]; if (Math.abs(s - 1) < .01 && c > um) um = c; }
  return best[0] > .84 || best[0] > .58 && best[0] - um > .1 ? { z: best[0] - um > .03 ? best[1] : 1, c: best[0] } : null;
}

/* ---------- Batida da música ---------- */
async function analisarBatida(m) {
  const fim = Math.min(m.dur, 240), b = await audioTrecho(m, 0, fim); if (!b) return null;
  const d = b.getChannelData(0), sr = b.sampleRate, hop = Math.round(sr / 100), n = Math.floor(d.length / hop), env = new Float32Array(n); let lp = 0, ea = 0, eb = 0; const k = 1 - Math.exp(-2 * Math.PI * 160 / sr);
  for (let i = 0; i < n; i++) { let g = 0, f = 0, ant = 0; for (let j = i * hop; j < (i + 1) * hop; j++) { lp += k * (d[j] - lp); g += lp * lp; const h = d[j] - ant; ant = d[j]; f += h * h; } g = Math.log(1e-7 + g / hop); f = Math.log(1e-7 + f / hop); env[i] = i ? Math.max(0, g - ea) + Math.max(0, f - eb) * .7 : 0; ea = lerp(ea, g, .6); eb = lerp(eb, f, .6); }
  const md = media_(env); for (let i = 0; i < n; i++) env[i] = Math.max(0, env[i] - md); let best = 0, lag = 0, tot = 0; for (let i = 0; i < n; i++) tot += env[i] ** 2; if (n < 300 || !tot) return null;
  for (let l = 33; l <= 100; l += .25) { let s = 0; for (const [mul, ps] of [[1, 1], [2, .6], [4, .4]]) { const L = l * mul; for (let i = 0; i + L + 1 < n; i++) { const q = i + L, f = q | 0; s += ps * env[i] * Math.max(env[f], env[f + 1]); } } s *= Math.exp(-.5 * (Math.log2(l / 50) / .9) ** 2); if (s > best) { best = s; lag = l; } }
  const conf = best / tot; let fa = 0, bs = -1; for (let o = 0; o < lag; o++) { let s = 0; for (let t = o; t < n; t += lag) s += env[Math.round(t)] || 0; if (s > bs) { bs = s; fa = o; } }
  const beats = []; for (let t = fa; t < n; t += lag) { let p = Math.round(t), v = -1; for (let j = p - 4; j <= p + 4; j++) if ((env[j] || 0) > v && env[j] > 0) { v = env[j]; p = j; } beats.push(p / 100); if (v > 0) t = lerp(t, p, .35); }
  return { bpm: Math.round(beats.length > 4 ? 60 * (beats.length - 1) / (beats.at(-1) - beats[0]) : 6000 / lag), beats, conf };
}

/* ---------- Raio-X completo ---------- */
async function analisarModelo(m, prog) {
  const ab = await abrirMidia(m), dur = Math.min(m.dur, 300), e = Math.sqrt(90000 / (m.w * m.h)), w = Math.max(48, Math.round(m.w * e)), h = Math.max(48, Math.round(m.h * e));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
  const T = [], F = [], Y = [], MX = [], cz = [], txt = [], cores = []; let ultC = -1, ultT = -1, linMax = new Float32Array(h), colMax = new Float32Array(w);
  const ver = (img, t) => {
    if (T.length && t - T.at(-1) < 1 / 35) return; x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, f = reduzir(d, w, h); let s = 0, mx = 0; for (let i = 0; i < f.length; i += 3) { s += f[i]; mx = Math.max(mx, f[i]); } T.push(t); F.push(f); Y.push(s / (CEL * CEL)); MX.push(mx);
    if (t - ultC >= .19) { ultC = t; cz.push({ t, i: T.length - 1, g: cinzaMeio(d, w, h) }); for (let y = 0; y < h; y++) { let v = 0; for (let q = 0; q < w; q += 4) v += d[(y * w + q) * 4 + 1]; linMax[y] = Math.max(linMax[y], v / (w / 4)); } for (let q = 0; q < w; q++) { let v = 0; for (let y = 0; y < h; y += 4) v += d[(y * w + q) * 4 + 1]; colMax[q] = Math.max(colMax[q], v / (h / 4)); } }
    if (t - ultT >= .15) { ultT = t; txt.push({ t, fx: faixasTexto(d, w, h) }); if (txt.length % 3 === 1 && Y.at(-1) > 12 && Y.at(-1) < 235) cores.push(corDe(d, w, h, [w * .04, h * .1, w * .96, h * .9])); }
  };
  let ultP = 0; const passo = async t => { if (prog.cancelado) throw new Cancelado(); if (performance.now() - ultP > 120) { ultP = performance.now(); prog.passo(t / dur * .8, `Assistindo ao modelo… ${fmtTempo(t, 0)} de ${fmtTempo(dur, 0)}`); await pausa(); } };
  if (ab.v) for await (const q of new (MB().CanvasSink)(ab.v, { width: w, height: h, fit: 'fill', poolSize: 2 }).canvases(0, dur)) { ver(q.canvas, Math.max(0, q.timestamp - ab.t0)); await passo(q.timestamp); }
  else { const ts = []; for (let t = 0; t < dur; t += 1 / 15) ts.push(t); let i = 0; for await (const q of quadros(m, ts, w, h)) { if (q) ver(q, ts[i]); await passo(ts[i++]); } }
  const n = T.length; if (n < 5) throw new Error('não consegui ler os quadros desse vídeo'); const fps = (n - 1) / (T[n - 1] - T[0]);
  prog.passo(.82, 'Encontrando cortes e transições…'); await pausa(20);

  /* cortes e transições */
  const D = new Float32Array(n); for (let i = 1; i < n; i++) D[i] = difer(F[i], F[i - 1]);
  const loc = i => { const a = []; for (let j = Math.max(1, i - 14); j <= Math.min(n - 1, i + 14); j++) if (Math.abs(j - i) > 1 && D[j] > .15) a.push(D[j]); return mediana(a); };
  const ev = [], ocup = new Uint8Array(n), marcar = (a, b) => { for (let i = Math.max(0, a); i <= Math.min(n - 1, b); i++) ocup[i] = 1; }, med = (a, b) => mediana(Y.slice(clamp(a, 0, n), clamp(b, 0, n)));
  let ini = null, fimPreto = 0; const J = Math.round(fps * .5);
  for (let i = 0; i < n; i++) { // preto
    if (Y[i] > 9 || MX[i] > 34) continue; let j = i; while (j + 1 < n && Y[j + 1] <= 9 && MX[j + 1] <= 34) j++;
    let a = i, b = j; while (a > 0 && i - a < fps && Y[a - 1] > Y[a] + .4) a--; while (b < n - 1 && b - j < fps && Y[b + 1] > Y[b] + .4) b++;
    if (i === 0) { if (b > j + 2) ini = { type: 'preto', dur: T[b] - T[0] }; } else if (j === n - 1) fimPreto = T[n - 1] - T[a]; else if (Math.max(Y[a], Y[b]) > 18) ev.push({ t: T[a], type: 'preto', dur: Math.max(.2, T[b] - T[a]) });
    marcar(a - 1, b + 2); i = b;
  }
  for (let i = 1; i < n - 1; i++) { // flash
    if (ocup[i] || Y[i] < 165) continue; const antes = med(i - J, i - 2), dep = med(i + Math.round(fps * .35), i + Math.round(fps * .35) + J); if (Y[i] - Math.max(antes || 0, dep || 0) < 38) continue;
    let p = i; while (p + 1 < n && Y[p + 1] > Y[p]) p++; let a = p, b = p; while (a > 0 && p - a < fps * .4 && Y[a - 1] < Y[a] - 1.5) a--; while (b < n - 1 && b - p < fps && Y[b + 1] < Y[b] - 1.2) b++;
    ev.push({ t: T[p - a > 2 ? Math.round((a + p) / 2) : a + 1 > p ? p : a + 1], type: 'flash', dur: clamp(T[b] - T[a], .12, .8) }); marcar(a - 1, b + 2); i = b + 1;
  }
  const alto = i => D[i] > Math.max(5, loc(i) * 3 + 2.5);
  for (let i = 1; i < n; i++) { // cortes secos e transições rápidas
    if (ocup[i] || !alto(i)) continue; let j = i, falha = 0; while (j + 1 < n && !ocup[j + 1] && falha < 2) { if (alto(j + 1) || D[j + 1] > Math.max(4.5, D[i] * .3)) falha = 0; else falha++; j++; } j -= falha;
    let pi = i; for (let k = i; k <= j; k++) if (D[k] > D[pi]) pi = k; let resto = 0; for (let k = i; k <= j; k++) if (k !== pi) resto = Math.max(resto, D[k]);
    if (j - i < 2 || D[pi] > resto * 2.3) { if (D[pi] > Math.max(8, loc(pi) * 3.5 + 4)) { ev.push({ t: T[pi], type: 'corte', dur: 0, i: pi }); marcar(pi - 1, pi + 1); } i = Math.max(pi, i); continue; }
    const A = F[Math.max(0, i - 1)], B = F[Math.min(n - 1, j)], dif = difer(A, B); const media = media_(Array.from(D.slice(i, j + 1))), forte = media > 18; // cenas parecidas também podem deslizar
    if (dif < 9 && !forte || T[j] - T[i] > 1.2) { i = j; continue; }
    // deslizar: o quadro do meio é A empurrado por B
    let bom = [1e9, null], k = (i + j) >> 1; for (const [tp, dx, dy] of [['esq', -1, 0], ['dir', 1, 0], ['cima', 0, -1], ['baixo', 0, 1]]) for (let q = 2; q < CEL - 1; q++) { let s = 0; for (let y = 0; y < CEL; y++) for (let X = 0; X < CEL; X++) { let ox = X - dx * q, oy = y - dy * q, G = A; if (ox < 0 || oy < 0 || ox >= CEL || oy >= CEL) { ox += dx * CEL; oy += dy * CEL; G = B; } const u = (y * CEL + X) * 3, v = (oy * CEL + ox) * 3; s += Math.abs(F[k][u] - G[v]) + Math.abs(F[k][u + 1] - G[v + 1]) + Math.abs(F[k][u + 2] - G[v + 2]); } s /= CEL * CEL; if (s < bom[0]) bom = [s, tp]; }
    let R = 0; for (let q = 0; q < A.length; q++) R += Math.abs(F[k][q] - (A[q] + B[q]) / 2); R /= A.length / 3;
    const type = bom[0] < Math.max(dif, forte ? media : 0) * .33 && (bom[0] < R || dif < 9) ? bom[1] : R < dif * .28 ? 'fade' : D[pi] > 25 ? 'chicote' : 'zoom'; ev.push({ t: T[Math.max(0, i - 1)], type, dur: clamp(T[j] - T[i - 1], .15, 1) }); marcar(i - 2, j + 2); i = j;
  }
  { // dissolver: quadro do meio ≈ média das pontas
    const cand = []; for (const seg of [.13, .25, .45]) { const q = Math.max(2, Math.round(seg * fps)); for (let i = q; i + q < n; i++) { let oc = 0; for (let k = i - q; k <= i + q; k++) oc |= ocup[k]; if (oc) continue; const A = F[i - q], B = F[i + q], E = difer(A, B); if (E < 13) continue; let R = 0; for (let k = 0; k < A.length; k++) R += Math.abs(F[i][k] - (A[k] + B[k]) / 2); R /= A.length / 3; const an = i - 2 * q >= 0 ? difer(F[i - 2 * q], A) : 0, dp = i + 2 * q < n ? difer(B, F[i + 2 * q]) : 0; if (R / E < .2) cand.push({ i, q, E, v: E * (1 - R / E) - (an + dp) * .6 }); } }
    cand.sort((a, b) => b.v - a.v); for (const k of cand) { if (k.v < 6 || ev.some(e => Math.abs(e.t + e.dur / 2 - T[k.i]) < .5)) continue; const pico = Math.max(D[k.i], D[k.i - 1], D[k.i + 1]); let a = k.i, b = k.i; while (a > 1 && k.i - a < fps * .9 && D[a] > pico * .4) a--; while (b < n - 1 && b - k.i < fps * .9 && D[b] > pico * .4) b++; ev.push({ t: T[a], type: 'fade', dur: clamp(T[b] - T[a], .2, 1.5) }); }
  }
  ev.sort((a, b) => a.t - b.t); const E = []; for (const v of ev) { const u = E.at(-1); if (v.t < .12 || v.t > dur - .12) continue; if (u && v.t < u.t + Math.max(.12, u.dur * .7)) { if (u.type === 'corte' && v.type !== 'corte') E[E.length - 1] = v; continue; } E.push(v); }

  prog.passo(.88, 'Medindo zoom e movimento…'); await pausa(20);
  const shots = []; let t0 = 0; for (let k = 0; k <= E.length; k++) { const t1 = k < E.length ? E[k].t : dur; shots.push({ t: t0, d: +(t1 - t0).toFixed(3), trans: k ? { type: E[k - 1].type, dur: +E[k - 1].dur.toFixed(2) } : ini || { type: 'corte', dur: 0 }, s0: 1, s1: 1, px: 0, py: 0, base: 1 }); t0 = t1; }
  let zAcum = 1;
  for (let k = 0; k < shots.length; k++) {
    const s = shots[k], a = s.t + s.trans.dur + .04, b = s.t + s.d - .06, q = cz.filter(c => c.t >= a && c.t <= b); let z = 1, tx = 0, ty = 0, ok = 0; const lz = []; for (let i = 1; i < q.length; i++) { const v = movimento(q[i - 1].g, q[i].g); if (v) { lz.push(Math.log(v.s)); tx += v.tx; ty += v.ty; ok++; } }
    if (lz.length) { lz.sort((x, y) => x - y); const c = lz.length > 4 ? Math.round(lz.length * .2) : 0, r = lz.slice(c, lz.length - c); z = Math.exp(media_(r) * lz.length); if (r.filter(v => v * Math.sign(z - 1) > .0015).length < r.length * .6) z = 1; } // zoom de edição é constante; gente andando não
    if (ok > 0 && ok >= (q.length - 1) * .5 && q.length > 1) { const ext = clamp(s.d / Math.max(.2, q.at(-1).t - q[0].t), 1, 1.8); z = clamp(z ** ext, .7, 1.45); if (Math.abs(z - 1) > .03) { if (z > 1) s.s1 = +z.toFixed(3); else s.s0 = +(1 / z).toFixed(3); } if (Math.hypot(tx, ty) > .07) { s.px = clamp(tx * ext, -.25, .25); s.py = clamp(ty * ext, -.2, .2); } }
    if (k && s.trans.type === 'corte') { const A = cz.filter(c => c.t < s.t - .01).at(-1), B = cz.find(c => c.t >= s.t + .01), v = A && B && B.t - A.t < .6 && mesmaCena(F[A.i], F[B.i]) ? puxadaZoom(A.g, B.g) : null; if (v) { s.continua = true; zAcum = zAcum * shots[k - 1].s1 * v.z / s.s0; } else zAcum = 1; } else zAcum = 1; s.base = +clamp(zAcum, .6, 1.8).toFixed(2);
  }
  for (let i = 0; i < shots.length;) { let j = i + 1; while (j < shots.length && shots[j].continua) j++; const mn = Math.min(...shots.slice(i, j).map(s => s.base)); for (let k = i; k < j; k++) { shots[k].base = +clamp(shots[k].base / mn, 1, 1.6).toFixed(2); if (shots[k].base < 1.06) shots[k].base = 1; } i = j; }

  prog.passo(.93, 'Procurando textos, cores e batida…'); await pausa(20);
  const barra = a => { let i = 0; while (i < a.length * .4 && a[i] < 14) i++; let j = 0; while (j < a.length * .4 && a[a.length - 1 - j] < 14) j++; const v = Math.min(i, j) / a.length; return v > .03 ? +v.toFixed(3) : 0; };
  const bars = { v: barra(linMax), h: barra(colMax) }; let textos = juntarTextos(txt, E, dur); if (bars.v) textos = textos.filter(t => Math.abs(Math.abs(t.y) - (.5 - bars.v)) > .02);
  const bat = await analisarBatida(m).catch(() => null); let noRitmo = 0; const co = shots.slice(1).map(s => s.t); if (bat && co.length > 2) { const pr = 60 / bat.bpm, per = co.filter(t => bat.beats.some(b => Math.abs(b - t) < .09)).length / co.length; noRitmo = per > Math.min(.95, .18 / pr + .3) ? per : 0; }
  prog.passo(1);
  return { id: uid(), nome: m.name.replace(/\.\w+$/, ''), mid: m.id, w: m.w, h: m.h, dur: +dur.toFixed(2), cortado: m.dur > 300, shots, cor: cores.length ? juntarCor(cores) : m.cor, bars: bars.v || bars.h ? bars : null, textos, bpm: bat && bat.conf > .12 ? bat.bpm : 0, noRitmo, fimPreto: +fimPreto.toFixed(2), temAudio: !!m.picos, quando: Date.now() };
}
