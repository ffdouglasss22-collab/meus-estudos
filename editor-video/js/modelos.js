/* Aplica o que foi encontrado no modelo aos vídeos brutos da pessoa. */
const S1 = (d, o = {}) => ({ d, trans: { type: o.t || 'corte', dur: o.t ? o.td || .3 : 0 }, s0: o.s0 || 1, s1: o.s1 || 1, px: 0, py: 0, base: o.b || 1 });
const MODELOS_PRONTOS = [
  { id: 'p-rapido', nome: 'Cortes rápidos', w: 9, h: 16, shots: [1.2, .6, .6, .9, .6, .6, .9, .5, .5, 1.6].map((d, i) => S1(d, { t: { 3: 'zoom', 6: 'flash', 9: 'chicote' }[i], td: .25, s1: i % 2 ? 1.08 : 1 })), textos: [{ start: .1, end: 1.7, y: -.24, x: 0, alt: .05, lin: 1, color: '#ffffff', text: 'Seu gancho aqui', font: 'Anton', anim: 'pop' }] },
  { id: 'p-fala', nome: 'Fala com zoom', w: 9, h: 16, modo: 'fala', shots: [3, 2.2, 2.8, 2, 3.2, 2.4].map((d, i) => S1(d, { b: [1, 1.18, 1, 1.28, 1.08, 1.2][i], s1: i % 3 === 0 ? 1.06 : 1 })), textos: [] },
  { id: 'p-produto', nome: 'Produto elegante', w: 9, h: 16, filtro: 'Produto', shots: [2.4, 2, 2, 2.4, 2, 2.8].map((d, i) => S1(d, { t: i ? 'fade' : 'preto', td: .5, s1: i % 2 ? 1 : 1.12, s0: i % 2 ? 1.12 : 1 })), textos: [{ start: .6, end: 3.8, y: .27, x: 0, alt: .038, lin: 1, color: '#ffffff', text: 'Nome do produto', font: 'Playfair Display', anim: 'fade' }] },
  { id: 'p-vlog', nome: 'Vlog de cinema', w: 16, h: 9, filtro: 'Cinema', bars: { v: .1, h: 0 }, shots: [3.5, 3, 2.5, 3.5, 3, 4].map((d, i) => S1(d, { t: i ? i % 2 ? 'fade' : 'preto' : 'preto', td: .7, s1: 1.07 })), textos: [] },
].map(m => ({ ...m, pronto: true, dur: +m.shots.reduce((s, x) => s + x.d, 0).toFixed(2), bpm: 0 }));

const novoClip = (m, o = {}) => ({ id: uid(), mid: m.id, in: 0, out: m.kind === 'image' ? 3 : m.dur, speed: 1, vol: 1, fit: 'cover', scale: 1, x: 0, y: 0, rot: 0, op: 1, grade: {}, trans: { type: 'corte', dur: .4 }, ...o });
const novoTexto = (o = {}) => ({ id: uid(), start: 0, end: 3, text: 'Seu texto', font: 'Montserrat', size: 5, color: '#ffffff', stroke: .5, strokeColor: '#000000', shadow: .5, bg: false, bgColor: '#000000', x: 0, y: .22, align: 'center', anim: 'pop', upper: false, hi: '#ffe600', width: .86, ...o });

/* Nota de cada trecho do bruto (nitidez, movimento moderado, boa luz) */
async function notasDoBruto(m) {
  if (m.notas) return m.notas; const passo = Math.max(.5, m.dur / 240), ts = []; for (let t = passo / 2; t < m.dur; t += passo) ts.push(t);
  const w = 160, h = Math.max(16, Math.round(160 * m.h / m.w)), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }), r = []; let ant = null;
  for await (const q of quadros(m, ts, w, h)) { if (!q) { r.push([0, 0, 0]); continue; } x.drawImage(q, 0, 0); const d = x.getImageData(0, 0, w, h).data; let s = 0, l = 0, mv = 0; const g = new Uint8Array(w * h); for (let i = 0; i < g.length; i++) { g[i] = d[i * 4 + 1]; l += g[i]; } for (let i = w + 1; i < g.length - w - 1; i++) { const v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]; s += v * v; if (ant) mv += Math.abs(g[i] - ant[i]); } r.push([Math.sqrt(s / g.length), l / g.length, ant ? mv / g.length : 0]); ant = g; }
  const mn = percentil(r.map(v => v[0]), .9) || 1, mm = percentil(r.map(v => v[2]), .9) || 1;
  m.notas = { passo, v: r.map(([s, l, k]) => Math.min(1, s / mn) + .35 * Math.min(1, k / mm) - (k > mm * 1.5 ? .5 : 0) - (l < 35 || l > 225 ? .8 : 0)) }; salvarMidia(m); return m.notas;
}
function melhorJanela(n, a, b, d) { let best = a, v = -1e9; for (let t = a; t <= Math.max(a, b - d) + 1e-6; t += n.passo / 2) { let s = 0, k = 0; for (let q = t; q < t + d; q += n.passo) { s += n.v[Math.floor(q / n.passo)] ?? 0; k++; } s /= k || 1; if (s > v + 1e-4) { v = s; best = t; } } return Math.min(best, Math.max(a, b - d)); }

function estiloDoPlano(s, tpl, op, m) {
  const o = {}; if (op.zoom) { const b = s.base || 1; let folga = Math.max(Math.abs(s.px), Math.abs(s.py)) * 2; if (folga && (b * Math.min(s.s0, s.s1)) < 1 + folga) o.scale = 1 + folga; else o.scale = 1; o.scale *= b; o.kb = { s0: s.s0, s1: s.s1, x0: -s.px / 2, x1: s.px / 2, y0: -s.py / 2, y1: s.py / 2 }; }
  if (op.trans && s.trans.type !== 'corte') o.trans = { ...s.trans }; if (op.cor) { if (tpl.cor) o.match = { ...copia(tpl.cor), k: op.forca ?? .65 }; if (tpl.filtro) o.grade = { ...FILTROS[tpl.filtro] }; }
  return o;
}
/* Textos do modelo que valem um lugar para escrever. Os que já têm palavras ficam sempre. Entre os só detectados, saem os que parecem
   interface ou marca d'água (parados quase o vídeo todo, nas bordas ou miúdos), os relâmpagos e os que se sobrepõem: fica o maior. */
function textosUteis(tpl) {
  const l = tpl.textos || [], cheio = l.filter(t => t.text), r = []; const cand = l.filter(t => !t.text && t.end - t.start >= .5 && Math.abs(t.y) < .42 && t.alt >= .016 && !(tpl.dur > 5 && t.end - t.start > tpl.dur * .7 && (t.alt < .04 || Math.abs(t.y) > .33))).sort((a, b) => b.alt * b.alt * Math.min(3, b.end - b.start) - a.alt * a.alt * Math.min(3, a.end - a.start));
  for (const t of cand) if (r.length < 8 && ![...cheio, ...r].some(o => t.start < o.end - .1 && t.end > o.start + .1)) r.push(t); return [...cheio, ...r].sort((a, b) => a.start - b.start);
}
/* op: {ritmo,trans,zoom,cor,textos,musica,formato,barras, modo:'montagem'|'fala', ordem:'seguida'|'intercalada', sil:bool, somBruto:bool, mus:id|null, forca} */
async function montarComModelo(p, tpl, brutos, op, prog) {
  p = copia(p); const main = []; if (op.formato) { const r = tpl.w / tpl.h, f = Object.entries(FORMATOS).sort((a, b) => Math.abs(Math.log(a[1][0] / a[1][1] / r)) - Math.abs(Math.log(b[1][0] / b[1][1] / r)))[0]; p.formato = f[0]; }
  let shots = copia(op.ritmo ? tpl.shots : [S1(2.5)]).filter(s => s.d > .05); if (!shots.length) shots = [S1(2.5)];
  const mus = op.mus ? midias.get(op.mus) : null;
  if (op.modo === 'fala') {
    const partes = []; for (const m of brutos) for (const [a, b] of op.sil ? trechosFala(m) : [[0, m.kind === 'image' ? 3 : m.dur]]) partes.push({ m, a, b });
    let k = 0, falta = shots[0].d; for (const { m, a, b } of partes) { let t = a; while (b - t > .05) { let d = Math.min(falta, b - t); if (b - t - d < .35) d = b - t; const s = shots[k % shots.length], e = estiloDoPlano(s, tpl, op, m); if (!main.length || s._u === k) { if (main.length) delete e.trans; } s._u = k; main.push(novoClip(m, { in: t, out: t + d, vol: op.somBruto ? 1 : 0, ...e })); t += d; falta -= d; if (falta < .06) { k++; falta = shots[k % shots.length].d; } } }
  } else {
    if (mus && mus.id !== tpl.mid) { const b = await analisarBatida(mus).catch(() => null); if (b && b.conf > .1) { let t = 0, ant = 0; shots.forEach(s => { t += s.d; const q = b.beats.reduce((x, y) => Math.abs(y - t) < Math.abs(x - t) ? y : x, 1e9), f = Math.abs(q - t) < .35 && q > ant + .15 ? q : Math.max(t, ant + .15); s.d = f - ant; ant = f; }); } }
    const n = shots.length, R = brutos.length, qual = Array.from({ length: n }, (_, i) => op.ordem === 'intercalada' ? i % R : Math.min(R - 1, Math.floor(i * R / n))), cont = brutos.map((_, r) => qual.filter(q => q === r).length), usado = brutos.map(() => 0);
    for (let i = 0; i < n; i++) {
      if (prog?.cancelado) throw new Cancelado(); prog?.passo(i / n, `Escolhendo os melhores momentos… ${i + 1} de ${n}`);
      const s = shots[i], r = qual[i], m = brutos[r], e = estiloDoPlano(s, tpl, op, m), c = novoClip(m, { vol: op.somBruto ? 1 : 0, ...e });
      if (m.kind === 'image') { c.in = 0; c.out = s.d; } else {
        const nt = await notasDoBruto(m), borda = m.dur > 4 ? .3 : 0, util = m.dur - borda * 2, j = usado[r]++, a = borda + util * j / cont[r], b = borda + util * (j + 1) / cont[r];
        if (s.d <= b - a) { c.in = melhorJanela(nt, a, b, s.d); c.out = c.in + s.d; } else if (s.d <= m.dur) { c.in = clamp((a + b) / 2 - s.d / 2, 0, m.dur - s.d); c.out = c.in + s.d; } else { c.in = 0; c.out = m.dur; c.speed = Math.max(.4, m.dur / s.d); }
      }
      main.push(c);
    }
  }
  p.main = main; const tot = main.reduce((s, c) => s + durClip(c), 0);
  p.bars = op.barras && tpl.bars ? { ...tpl.bars } : null;
  p.text = p.text.filter(t => !t.doModelo); if (op.textos) for (const t of textosUteis(tpl)) { if (t.start > tot - .2) continue; p.text.push(novoTexto({ start: t.start, end: Math.min(t.end, tot), text: t.text || 'Escreva aqui', x: t.x, y: t.y, color: t.color, size: clamp(t.alt * 100 * 1.12 / Math.min(1, (tpl.w / tpl.h) * 1.6), 2, 16), font: t.font || 'Montserrat', anim: t.anim || 'pop', upper: !!t.upper, bg: !!t.bg, bgColor: t.bg || '#000000', stroke: t.bg ? 0 : .5, doModelo: true, vazio: !t.text })); }
  p.audio = p.audio.filter(a => !a.doModelo); if (mus) p.audio.push({ id: uid(), mid: mus.id, start: 0, in: 0, out: Math.min(mus.dur, tot), speed: 1, vol: op.somBruto ? .35 : 1, fadeIn: 0, fadeOut: tot < mus.dur ? .6 : .2, duck: !!op.somBruto, doModelo: true });
  return p;
}

/* Legendas: distribui as palavras sobre os trechos em que há fala */
function falasDaLinha(p) { const ini = inicios(p), r = []; p.main.forEach((c, i) => { const m = midias.get(c.mid); if (!m?.picos || !(c.vol > 0)) return; for (const [a, b] of trechosFala(m, c.in, c.out, { folga: .04, minSil: .3 })) r.push([ini[i] + (a - c.in) / c.speed, ini[i] + (b - c.in) / c.speed]); }); const j = []; for (const f of r) { const u = j.at(-1); if (u && f[0] - u[1] < .1) u[1] = f[1]; else j.push([...f]); } return j; }
function legendasDoTexto(p, texto, porTela, estilo) {
  const pal = texto.split(/\s+/).filter(Boolean); if (!pal.length) return []; let fs = falasDaLinha(p); if (!fs.length) fs = [[0, durTotal(p)]];
  const peso = w => w.length + 2 + (/[.!?…]$/.test(w) ? 5 : /[,;:]$/.test(w) ? 2 : 0), tot = pal.reduce((s, w) => s + peso(w), 0), falado = fs.reduce((s, f) => s + f[1] - f[0], 0);
  const em = v => { let r = v * falado; for (const f of fs) { if (r <= f[1] - f[0] + 1e-6) return f[0] + r; r -= f[1] - f[0]; } return fs.at(-1)[1]; };
  const g = []; let at = []; for (const w of pal) { at.push(w); if (at.length >= porTela || /[.!?…]$/.test(w)) { g.push(at); at = []; } } if (at.length) g.push(at);
  let ac = 0; return g.map(l => { const a = em(ac / tot + 1e-7); ac += l.reduce((s, w) => s + peso(w), 0); return novoTexto({ ...estilo, start: a, end: Math.max(a + .15, em(ac / tot)), text: l.join(' '), legenda: true }); });
}
function lerSRT(s) { const n = t => { const m = t.match(/(?:(\d+):)?(\d+):(\d+)[.,](\d+)/); return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] + +('0.' + m[4]) : 0; }; return s.replace(/\r/g, '').split(/\n\s*\n/).map(b => { const l = b.split('\n'), i = l.findIndex(x => x.includes('-->')); if (i < 0) return null; const [a, f] = l[i].split('-->'), t = l.slice(i + 1).join('\n').replace(/<[^>]+>/g, '').trim(); return t ? { start: n(a), end: n(f), text: t } : null; }).filter(Boolean); }
