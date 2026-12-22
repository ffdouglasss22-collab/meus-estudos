/* Desenha um quadro do projeto em um canvas. A prévia e a exportação usam o mesmo código. */
const FONTES = [['Anton', 'Anton', 400], ['Montserrat', 'Montserrat', 800], ['Poppins', 'Poppins', 700], ['Bebas Neue', 'Bebas Neue', 400], ['Archivo Black', 'Archivo Black', 400], ['Bangers', 'Bangers', 400], ['Playfair Display', 'Playfair', 700], ['Pacifico', 'Pacifico', 400], ['Permanent Marker', 'Marcador', 400], ['Caveat', 'Caveat', 700], ['Arial', 'Arial', 700]];
const pesoFonte = f => (FONTES.find(x => x[0] === f) || [0, 0, 700])[2];
const TRANS = { corte: 'Corte seco', fade: 'Dissolver', preto: 'Passar pelo preto', flash: 'Flash branco', esq: 'Deslizar para a esquerda', dir: 'Deslizar para a direita', cima: 'Deslizar para cima', baixo: 'Deslizar para baixo', zoom: 'Zoom', chicote: 'Chicote (rápido)', giro: 'Giro', glitch: 'Glitch' };
const ANIMS = { nada: 'Sem animação', fade: 'Aparecer', pop: 'Pop', sobe: 'Subir', digita: 'Digitar', palavras: 'Palavra por palavra', karaoke: 'Destacar palavra falada', pulsa: 'Pulsar' };
const FILTROS = {
  Original: {}, Cinema: { br: -.03, co: .15, sa: -.1, te: .08, ti: -.05, vi: .35 }, Quente: { te: .3, sa: .1, br: .02 }, Frio: { te: -.3, co: .05 }, Vivo: { sa: .4, co: .12, ni: .3 },
  Suave: { co: -.15, br: .07, sa: -.08 }, 'P&B': { sa: -1, co: .15 }, Vintage: { sa: -.25, te: .25, co: -.12, br: .04, vi: .3, gr: .35 }, Noite: { br: -.12, te: -.22, co: .15, vi: .4 }, Produto: { br: .06, co: .1, sa: .12, ni: .4 },
};
const durClip = c => (c.out - c.in) / (c.speed || 1);
const durTotal = p => Math.max(0, p.main.reduce((s, c) => s + durClip(c), 0), ...p.main.length ? [0] : [...p.over.map(c => c.start + durClip(c)), ...p.text.map(t => t.end), ...p.audio.map(a => a.start + durClip(a))]);
function inicios(p) { let t = 0; return p.main.map(c => { const s = t; t += durClip(c); return s; }); }
const suave = u => u < .5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
const saida = u => 1 - (1 - u) ** 3;

/* ---------- Correção de cor (WebGL) ---------- */
const Cor = {
  init() {
    if (this.gl !== undefined) return this.gl;
    const c = this.c = document.createElement('canvas'), gl = this.gl = c.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 u;uniform sampler2D t;uniform vec2 px;uniform float br,co,sa,te,ti,ni,k,ks,kon;uniform vec3 ms,mt,mr,kc;
vec3 yc(vec3 c){float y=dot(c,vec3(.299,.587,.114));return vec3(y,(c.b-y)*.564,(c.r-y)*.713);}
vec3 rg(vec3 v){float r=v.x+v.z/.713,b=v.x+v.y/.564;return vec3(r,(v.x-.299*r-.114*b)/.587,b);}
void main(){vec4 s=texture2D(t,u);vec3 c=s.rgb;float a=s.a;
if(ni>0.){vec3 m=(texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb)*.25;c+=(c-m)*ni*1.6;}
if(kon>.5){vec3 q=yc(s.rgb),z=yc(kc);float d=distance(q.yz,z.yz);a*=smoothstep(ks,ks+.08,d);if(kc.g>kc.r&&kc.g>kc.b)c.g=min(c.g,max(c.r,c.b)*1.05);else if(kc.b>kc.r)c.b=min(c.b,max(c.r,c.g)*1.05);}
if(k>0.){vec3 v=yc(c);c=mix(c,rg((v-ms)*mr+mt),k);}
c+=br;c=(c-.5)*(1.+co)+.5;c.r+=te*.18;c.b-=te*.18;c.g+=ti*.12;c.r-=ti*.05;c.b-=ti*.05;
float y=dot(c,vec3(.299,.587,.114));c=mix(vec3(y),c,1.+sa);gl_FragColor=vec4(clamp(c,0.,1.),a);}`));
    gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'p'), 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    this.u = {}; for (const n of ['px', 'br', 'co', 'sa', 'te', 'ti', 'ni', 'k', 'ks', 'kon', 'ms', 'mt', 'mr', 'kc']) this.u[n] = gl.getUniformLocation(p, n);
    return gl;
  },
  precisa: c => { const g = c.grade || {}; return !!(g.br || g.co || g.sa || g.te || g.ti || g.ni || c.match?.k || c.key?.on); },
  /* devolve uma fonte desenhável já com a cor corrigida */
  aplicar(src, sw, sh, c, max, cor) {
    if (!this.precisa(c) || !this.init()) return src;
    const gl = this.gl, u = this.u, g = c.grade || {}, e = Math.min(1, max / Math.max(sw, sh)), w = Math.max(2, Math.round(sw * e)), h = Math.max(2, Math.round(sh * e));
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); } catch { return src; }
    gl.uniform2f(u.px, 1 / w, 1 / h); for (const n of ['br', 'co', 'sa', 'te', 'ti', 'ni']) gl.uniform1f(u[n], (g[n] || 0) * (n === 'br' || n === 'co' ? .6 : 1));
    const m = c.match?.k && cor ? c.match : null; gl.uniform1f(u.k, m ? m.k : 0);
    if (m) { gl.uniform3fv(u.ms, cor.mean); gl.uniform3fv(u.mt, m.mean); gl.uniform3fv(u.mr, m.std.map((s, i) => clamp(s / cor.std[i], .65, i ? 1.7 : 1.5))); }
    gl.uniform1f(u.kon, c.key?.on ? 1 : 0); if (c.key?.on) { gl.uniform1f(u.ks, c.key.sim ?? .12); gl.uniform3fv(u.kc, hexRgb(c.key.cor || '#00ff00')); }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return this.c;
  },
};
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const rgbHex = a => '#' + a.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');

/* ---------- Quais imagens são necessárias no instante t ---------- */
function camadas(p, t) {
  const r = { ant: null, cur: null, u: 1, tr: null, over: [] }, ini = inicios(p); let i = -1;
  for (let k = 0; k < p.main.length; k++) if (t >= ini[k] - 1e-6) i = k;
  if (i >= 0 && t < ini[i] + durClip(p.main[i]) + 1e-3) {
    const c = p.main[i], tl = t - ini[i]; r.cur = { c, t: Math.min(c.in + tl * c.speed, c.out - .001), p: clamp(tl / durClip(c), 0, 1) };
    const tr = c.trans; if (tr && tr.type !== 'corte' && tl < tr.dur) {
      r.tr = tr.type; r.u = clamp(tl / tr.dur, 0, 1);
      if (i > 0) { const a = p.main[i - 1], m = midias.get(a.mid); r.ant = { c: a, t: Math.min(a.out + tl * a.speed, (m?.kind === 'image' ? 1e9 : m?.dur ?? a.out) - .05), p: 1 }; }
    }
  }
  for (const c of p.over) { const tl = t - c.start, d = durClip(c); if (tl >= 0 && tl < d) r.over.push({ c, t: c.in + tl * c.speed, p: tl / d, tl, d }); }
  return r;
}
/* ---------- Desenho ---------- */
let _ruido;
function ruido() {
  if (_ruido) return _ruido; const c = _ruido = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), d = x.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); return c;
}
/* Pontos de animação: t é o tempo na fonte (clipes) ou desde o início (textos) */
const PROPS_KF = ['x', 'y', 'scale', 'size', 'rot', 'op'];
function emPonto(c, t) { const k = c.kf; if (!k?.length) return c; let i = 0; while (i < k.length && k[i].t <= t) i++; const a = k[Math.max(0, i - 1)], b = k[Math.min(k.length - 1, i)], u = a === b ? 0 : suave(clamp((t - a.t) / (b.t - a.t), 0, 1)), r = { ...c }; for (const n of PROPS_KF) if (a[n] != null && b[n] != null) r[n] = lerp(a[n], b[n], u); return r; }
let _peq;
function desenharClip(x, L, img, W, H, over) {
  if (!img) return; const c = emPonto(L.c, L.t), g = c.grade || {}; let { src, w, h } = img; if (!w || !h) return;
  src = Cor.aplicar(src, w, h, c, Math.max(W, H) * 1.5, midias.get(c.mid)?.cor);
  const u = suave(clamp(L.p, 0, 1)), kb = c.kb || {}, z = (c.scale ?? 1) * lerp(kb.s0 ?? 1, kb.s1 ?? 1, u);
  let base = c.fit === 'cover' ? Math.max(W / w, H / h) : Math.min(W / w, H / h); base *= z;
  const px = (c.x || 0) + lerp(kb.x0 || 0, kb.x1 || 0, u), py = (c.y || 0) + lerp(kb.y0 || 0, kb.y1 || 0, u);
  x.save(); x.globalAlpha *= c.op ?? 1;
  if (over) { const f = Math.min(c.fadeIn || 0, L.d), o = Math.min(c.fadeOut || 0, L.d); if (f && L.tl < f) x.globalAlpha *= L.tl / f; if (o && L.d - L.tl < o) x.globalAlpha *= (L.d - L.tl) / o; }
  if (c.fit === 'blur' && !over) {
    _peq ||= document.createElement('canvas'); const s = 24; _peq.width = W > H ? s * 2 : s; _peq.height = W > H ? s : s * 2; const q = _peq.getContext('2d'), e = Math.max(_peq.width / w, _peq.height / h) * 1.15;
    q.imageSmoothingQuality = 'high'; q.drawImage(src, (_peq.width - w * e) / 2, (_peq.height - h * e) / 2, w * e, h * e); q.fillStyle = 'rgba(0,0,0,.25)'; q.fillRect(0, 0, 99, 99);
    x.imageSmoothingQuality = 'high'; x.drawImage(_peq, 0, 0, W, H);
  }
  let af = 1; if (over && c.anim && c.anim !== 'nada') { const t = L.tl, v = clamp(t / .35, 0, 1) - 1; if (c.anim === 'pop') af = v < 0 ? Math.max(.01, 1 + 2.7 * v ** 3 + 1.7 * v * v) : 1; if (c.anim === 'sobe') { x.globalAlpha *= clamp(t / .3, 0, 1); x.translate(0, (1 - saida(v + 1)) * H * .12); } if (c.anim === 'pulsa') af = 1 + .08 * Math.sin(t * 7); if (c.anim === 'quica') x.translate(0, -Math.abs(Math.sin(t * 4.5)) * H * .025); }
  x.translate(W / 2 + px * W, H / 2 + py * H); if (over && c.anim === 'balanca') x.rotate(Math.sin(L.tl * 6) * .16); if (over && c.anim === 'gira') x.rotate(L.tl * 2.4); if (af !== 1) x.scale(af, af); if (c.rot) x.rotate(c.rot * Math.PI / 180); if (c.flip) x.scale(-1, 1);
  const dw = w * base, dh = h * base;
  if (c.radius) { x.beginPath(); x.roundRect(-dw / 2, -dh / 2, dw, dh, Math.min(dw, dh) * c.radius / 2); x.clip(); }
  x.imageSmoothingQuality = 'high'; x.drawImage(src, -dw / 2, -dh / 2, dw, dh); x.restore();
  if (!over) {
    if (g.vi) { const r = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.hypot(W, H) * .56); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, `rgba(0,0,0,${g.vi * .85})`); x.fillStyle = r; x.fillRect(0, 0, W, H); }
    if (g.gr) { x.save(); x.globalAlpha *= g.gr * .3; x.globalCompositeOperation = 'overlay'; const o = Math.floor(L.t * 24) * 97 % 256, e = Math.max(1, H / 900); x.scale(e, e); x.translate(-o, -(o * 7 % 256)); x.fillStyle = x.createPattern(ruido(), 'repeat'); x.fillRect(0, 0, W / e + 256, H / e + 256); x.restore(); }
  }
}
function desenharQuadro(x, W, H, p, t, pegar, L = camadas(p, t)) {
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = p.bg || '#000'; x.fillRect(0, 0, W, H);
  const A = () => L.ant && desenharClip(x, L.ant, pegar(L.ant), W, H), B = () => L.cur && desenharClip(x, L.cur, pegar(L.cur), W, H), u = L.u, e = suave(u);
  const com = (f, fn) => { x.save(); f(); fn(); x.restore(); }, veu = (cor, a) => { x.save(); x.globalAlpha = clamp(a, 0, 1); x.fillStyle = cor; x.fillRect(0, 0, W, H); x.restore(); };
  const esc = s => { x.translate(W / 2, H / 2); x.scale(s, s); x.translate(-W / 2, -H / 2); };
  switch (L.tr) {
    case null: B(); break;
    case 'fade': A(); com(() => x.globalAlpha = u, B); break;
    case 'preto': if (u < .5 && L.ant) { A(); veu('#000', u * 2); } else { B(); veu('#000', L.ant ? 2 - 2 * u : 1 - u); } break;
    case 'flash': B(); veu('#fff', (1 - u) ** 1.5); break;
    case 'zoom': com(() => esc(1 + e * .8), A); com(() => { x.globalAlpha = e; esc(1.35 - .35 * saida(u)); }, B); break;
    case 'giro': com(() => { esc(1 + e * .6); x.translate(W / 2, H / 2); x.rotate(e * 1.2); x.translate(-W / 2, -H / 2); }, A); com(() => { x.globalAlpha = e; esc(1.6 - .6 * e); x.translate(W / 2, H / 2); x.rotate((e - 1) * 1.2); x.translate(-W / 2, -H / 2); }, B); break;
    case 'glitch': (u < .45 && L.ant ? A : B)(); { const k = Math.floor(u * 9), am = 1 - Math.abs(u * 2 - 1); for (let i = 0; i < 9; i++) { const r = Math.sin((k + 1) * (i + 3) * 78.233) * 43758.5453, f = r - Math.floor(r), y = f * H, h = H * .05 * (1 + f), d = (f - .5) * W * .3 * am; x.drawImage(x.canvas, 0, y, W, h, d, y, W, h); } veu(k % 2 ? '#00e5ff' : '#ff2d6f', .13 * am); } break;
    default: {
      const v = { esq: [-1, 0], dir: [1, 0], cima: [0, -1], baixo: [0, 1], chicote: [-1, 0] }[L.tr] || [0, 0], n = L.tr === 'chicote' ? 5 : 1;
      for (let i = 0; i < n; i++) { const q = suave(clamp(u + (n > 1 ? (i - n + 1) * .045 : 0), 0, 1)), a = n > 1 ? 1 / (i + 1) : 1; com(() => { x.globalAlpha = a; x.translate(v[0] * q * W, v[1] * q * H); }, A); com(() => { x.globalAlpha = a; x.translate(v[0] * (q - 1) * W, v[1] * (q - 1) * H); }, B); }
    }
  }
  for (const o of L.over) desenharClip(x, o, pegar(o), W, H, true);
  const b = p.bars; if (b) { x.fillStyle = b.cor || '#000'; if (b.v) { x.fillRect(0, 0, W, H * b.v); x.fillRect(0, H * (1 - b.v), W, H * b.v + 1); } if (b.h) { x.fillRect(0, 0, W * b.h, H); x.fillRect(W * (1 - b.h), 0, W * b.h + 1, H); } }
  for (const k of p.text) if (t >= k.start && t < k.end) desenharTexto(x, W, H, k, t);
}
function medirTexto(x, W, H, k) {
  const tam = k.size * H * .01 * Math.min(1, W / H * 1.6), txt = k.upper ? k.text.toLocaleUpperCase('pt-BR') : k.text;
  x.font = `${pesoFonte(k.font)} ${tam}px "${k.font}", Arial, sans-serif`; x.textBaseline = 'middle';
  const max = (k.width ?? .86) * W, linhas = []; let n = 0; const esp = x.measureText(' ').width;
  for (const par of txt.split('\n')) {
    let l = { p: [], w: 0 };
    for (const s of par.split(/\s+/).filter(Boolean)) { const w = x.measureText(s).width; if (l.p.length && l.w + esp + w > max) { linhas.push(l); l = { p: [], w: 0 }; } l.p.push({ s, w, x: l.p.length ? l.w + esp : 0, i: n++ }); l.w = l.p.at(-1).x + w; }
    linhas.push(l);
  }
  const lh = tam * 1.18; return { tam, linhas, lh, n, w: Math.max(...linhas.map(l => l.w)), h: lh * linhas.length };
}
function desenharTexto(x, W, H, k, t) {
  k = emPonto(k, t - k.start);
  x.save(); const M = medirTexto(x, W, H, k), { tam, linhas, lh, n } = M, tl = t - k.start, d = k.end - k.start, ent = Math.min(k.adur || .3, d / 2), u = clamp(tl / ent, 0, 1), fim = clamp((k.end - t) / Math.min(.2, d / 3), 0, 1);
  let cx = W / 2 + (k.x || 0) * W, cy = H / 2 + (k.y || 0) * H, al = k.op ?? 1, s = 1;
  if (k.anim === 'fade') al *= Math.min(u, fim); if (k.anim === 'sobe') { al *= Math.min(u, fim); cy += (1 - saida(u)) * tam * 1.3; }
  if (k.anim === 'pop') { const v = u - 1; s = u < 1 ? Math.max(.01, 1 + 2.7 * v ** 3 + 1.7 * v * v) : 1; al *= Math.min(1, u * 3); } if (k.anim === 'pulsa') s = 1 + .05 * Math.sin(tl * 7);
  x.globalAlpha = al; x.translate(cx, cy); if (k.rot) x.rotate(k.rot * Math.PI / 180); x.scale(s, s);
  // tempo de cada palavra proporcional ao tamanho dela
  const pal = linhas.flatMap(l => l.p), tot = pal.reduce((a, p) => a + p.s.length + 2, 0) || 1; let ac = 0; pal.forEach(p => { p.t0 = ac / tot; ac += p.s.length + 2; p.t1 = ac / tot; });
  const v = k.anim === 'palavras' ? clamp(tl / (d * .8), 0, 1) : clamp(tl / d, 0, 1), letras = k.anim === 'digita' ? Math.floor(clamp(tl / Math.min(d * .7, tot * .06), 0, 1) * tot) : 1e9;
  const y0 = -M.h / 2 + lh / 2, xl = l => k.align === 'left' ? -M.w / 2 : k.align === 'right' ? M.w / 2 - l.w : -l.w / 2;
  if (k.bg) { const px = tam * .32, py = tam * .1; x.fillStyle = k.bgColor || '#000'; x.save(); x.globalAlpha *= k.bgOp ?? 1; linhas.forEach((l, i) => { if (!l.p.length) return; x.beginPath(); x.roundRect(xl(l) - px, y0 + i * lh - lh / 2 - py, l.w + px * 2, lh + py * 2, tam * (k.bgR ?? .2)); x.fill(); }); x.restore(); }
  x.lineJoin = 'round'; let cont = 0; const reais = k.pt?.length === n ? k.pt : null; // tempo real de cada palavra, quando veio da legenda automática
  linhas.forEach((l, i) => l.p.forEach(p => {
    if (k.anim === 'palavras' && (reais ? tl < reais[p.i][0] - .03 : p.t0 > v)) return; let txt = p.s; const falta = letras - cont; cont += p.s.length + 2; if (falta <= 0) return; if (falta < txt.length) txt = txt.slice(0, falta);
    const X = xl(l) + p.x, Y = y0 + i * lh, on = k.anim === 'karaoke' && (reais ? tl >= reais[p.i][0] - .03 && (tl < (reais[p.i + 1]?.[0] ?? 1e9) - .03) : v >= p.t0 && v < p.t1);
    if (k.shadow) { x.shadowColor = `rgba(0,0,0,${.75 * k.shadow})`; x.shadowBlur = tam * .18; x.shadowOffsetY = tam * .05; }
    if (k.stroke) { x.strokeStyle = k.strokeColor || '#000'; x.lineWidth = tam * k.stroke * .3; x.strokeText(txt, X, Y); x.shadowColor = 'transparent'; }
    x.fillStyle = on || (k.hiWords || '').toLowerCase().split(/[ ,]+/).includes(p.s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')) && k.hiWords ? k.hi || '#ffe600' : k.color || '#fff'; x.fillText(txt, X, Y); x.shadowColor = 'transparent';
  }));
  x.restore();
}
/* ---------- Volume no tempo (usado na prévia e na exportação) ---------- */
function volumeEm(p, a, tl) { const d = durClip(a); let v = a.vol ?? 1; if (a.fadeIn && tl < a.fadeIn) v *= tl / a.fadeIn; if (a.fadeOut && d - tl < a.fadeOut) v *= Math.max(0, d - tl) / a.fadeOut; return v; }
function falaEm(p, t, ini) { // há voz no vídeo principal neste momento?
  for (let i = 0; i < p.main.length; i++) { const c = p.main[i], tl = t - ini[i]; if (tl >= 0 && tl < durClip(c)) { const m = midias.get(c.mid); if (!m?.picos || !(c.vol > 0)) return 0; m._lim ??= percentil(Array.from(m.picos), .9) * .22; const k = Math.floor((c.in + tl * c.speed) * PICOS); let v = 0; for (let j = k - 12; j < k + 8; j++) v = Math.max(v, m.picos[j] || 0); return v > m._lim && v > .008 ? 1 : 0; } } return 0;
}
