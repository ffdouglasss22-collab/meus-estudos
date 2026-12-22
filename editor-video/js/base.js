/* Utilidades gerais: DOM, tempo, avisos, banco local (IndexedDB) e mídia. */
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, u) => a + (b - a) * u;
const uid = () => Math.random().toString(36).slice(2, 10);
const copia = o => JSON.parse(JSON.stringify(o));
const pausa = (ms = 0) => new Promise(r => setTimeout(r, ms));
const media_ = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const mediana = a => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
const percentil = (a, p) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[clamp(Math.floor(p * b.length), 0, b.length - 1)]; };

/* Cria elementos sem innerHTML: el('div.classe', {onclick}, filhos...) */
function el(tag, props, ...filhos) {
  const [nome, ...cls] = tag.split('.');
  const e = document.createElement(nome || 'div');
  if (cls.length) e.className = cls.join(' ');
  for (const k in props || {}) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v);
  }
  for (const f of filhos.flat(Infinity)) if (f != null && f !== false) e.append(f);
  return e;
}
const ICONES = {
  play: 'M7 4l13 8-13 8z', pausa: 'M6 4h4v16H6zM14 4h4v16h-4z', desfazer: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  refazer: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3', cortar: 'M12 3v18M8 7l-4 5 4 5M16 7l4 5-4 5', lixo: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  duplicar: 'M8 8h12v12H8zM16 8V4H4v12h4', mais: 'M12 5v14M5 12h14', menos: 'M5 12h14', som: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 010 6M18.500 6a8 8 0 010 12',
  mudo: 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6', midia: 'M3 5h18v14H3zM10 9l5 3-5 3z', texto: 'M5 6V4h14v2M12 4v16M9 20h6',
  modelo: 'M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z', ajuste: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', fechar: 'M6 6l12 12M18 6L6 18',
  brilho: 'M12 3l2 6 6 3-6 3-2 6-2-6-6-3 6-3zM19 3v4M17 5h4', marca: 'M12 3l8 4v5c0 5-3.500 8-8 9-4.500-1-8-4-8-9V7zM9 12l2 2 4-4', mic: 'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3', varios: 'M4 4h10v10H4zM18 8v10H8M6.500 9l2 2 3.500-4',
  exportar: 'M12 15V3M8 7l4-4 4 4M4 14v6h16v-6', projeto: 'M3 6h7l2 3h9v11H3z', foto: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5', inicio: 'M6 5v14M19 5l-10 7 10 7z', ima: 'M6 4v8a6 6 0 0012 0V4h-4v8a2 2 0 01-4 0V4z',
};
function icone(nome) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ic');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONES[nome] || ''); s.append(p);
  if (nome === 'play' || nome === 'pausa') s.classList.add('cheio');
  return s;
}
function fmtTempo(t, dec = 1) {
  t = Math.max(0, t || 0); const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(dec).padStart(dec ? 3 + dec : 2, '0')}`;
}
const fmtSeg = s => `${(s || 0).toFixed(1).replace('.', ',')} s`;

let _avisoT;
function aviso(msg, tipo) {
  const a = $('#aviso'); a.textContent = msg; a.className = 'on ' + (tipo || '');
  clearTimeout(_avisoT); _avisoT = setTimeout(() => a.className = '', tipo === 'erro' ? 7000 : 3800);
}
/* Janela de progresso com cancelar. Devolve {passo(frac,txt), cancelado, fim()} */
function progresso(titulo) {
  const barra = el('i'), txt = el('p', {}, 'Preparando…');
  const ctl = { cancelado: false, passo(f, t) { barra.style.width = clamp(f * 100, 0, 100) + '%'; if (t) txt.textContent = t; }, fim() { d.close(); d.remove(); } };
  const bt = el('button', { onclick() { ctl.cancelado = true; bt.disabled = true; bt.textContent = 'Cancelando…'; } }, 'Cancelar');
  const d = el('dialog.janela.prog', { oncancel: e => e.preventDefault() }, el('h2', {}, titulo), el('div.barra', {}, barra), txt, el('footer', {}, bt));
  document.body.append(d); d.showModal(); return ctl;
}
class Cancelado extends Error { }
function janela(titulo, corpo, botoes = []) {
  const d = el('dialog.janela', { onclose: () => d.remove() },
    el('header', {}, el('h2', {}, titulo), el('button.nu', { title: 'Fechar', ariaLabel: 'Fechar', onclick: () => d.close() }, icone('fechar'))),
    el('div.corpo', {}, corpo),
    botoes.length ? el('footer', {}, botoes.map(b => el('button' + (b.forte ? '.forte' : ''), { onclick: async () => { if (await b.fn?.() !== false) d.close(); } }, b.txt))) : null);
  document.body.append(d); d.showModal(); return d;
}
const perguntar = (titulo, texto, sim = 'Sim') => new Promise(r => {
  let ok = false;
  janela(titulo, el('p', {}, texto), [{ txt: 'Cancelar' }, { txt: sim, forte: true, fn() { ok = true; } }]).addEventListener('close', () => r(ok));
});

/* ---------- Banco local: tudo fica no aparelho da pessoa ---------- */
const DB = {
  _p: null,
  abrir() {
    return this._p ||= new Promise((ok, erro) => {
      const r = indexedDB.open('editor-video', 2);
      r.onupgradeneeded = () => ['midias', 'projetos', 'modelos', 'extras'].forEach(n => r.result.objectStoreNames.contains(n) || r.result.createObjectStore(n, { keyPath: 'id' }));
      r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
    });
  },
  async op(loja, modo, f) {
    const db = await this.abrir();
    return new Promise((ok, erro) => { const t = db.transaction(loja, modo), r = f(t.objectStore(loja)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => erro(t.error); });
  },
  por(loja, v) { return this.op(loja, 'readwrite', s => s.put(v)); },
  pegar(loja, id) { return this.op(loja, 'readonly', s => s.get(id)); },
  todos(loja) { return this.op(loja, 'readonly', s => s.getAll()); },
  apagar(loja, id) { return this.op(loja, 'readwrite', s => s.delete(id)); },
};

/* ---------- Mídia ---------- */
const midias = new Map();
const MB = () => window.Mediabunny;
async function abrirMidia(m) {
  if (m._aberta) return m._aberta;
  return m._aberta = (async () => {
    const r = { v: null, a: null, t0: 0 };
    try {
      const inp = r.input = new (MB().Input)({ formats: MB().ALL_FORMATS, source: new (MB().BlobSource)(m.blob) });
      const v = await inp.getPrimaryVideoTrack(), a = await inp.getPrimaryAudioTrack();
      r.temAudio = !!a;
      if (v && await v.canDecode()) { r.v = v; r.t0 = await v.getFirstTimestamp(); }
      if (a && await a.canDecode()) r.a = a;
    } catch (e) { console.warn('Leitura direta indisponível para', m.name, e); }
    return r;
  })();
}
function esperaEvento(alvo, ok, ms = 15000) {
  return new Promise((r, j) => {
    const t = setTimeout(() => fim(j, new Error('tempo esgotado')), ms), bom = () => fim(r), ruim = () => fim(j, new Error('arquivo não suportado'));
    const fim = (f, v) => { clearTimeout(t); alvo.removeEventListener(ok, bom); alvo.removeEventListener('error', ruim); f(v); };
    alvo.addEventListener(ok, bom); alvo.addEventListener('error', ruim);
  });
}
async function elementoVideo(m) {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = m.url;
  if (v.readyState < 2) await esperaEvento(v, 'loadeddata'); return v;
}
/* Quadros em tempos crescentes. Usa decodificação direta; se não der, avança um <video>. */
async function* quadros(m, tempos, larg, alt) {
  const a = await abrirMidia(m);
  if (a.v) {
    const s = new (MB().CanvasSink)(a.v, { width: larg, height: alt, fit: 'fill', poolSize: 3 });
    let ult = null;
    for await (const q of s.canvasesAtTimestamps(tempos.map(t => Math.max(a.t0, t)))) { if (q) ult = q.canvas; yield ult; }
    return;
  }
  const v = await elementoVideo(m), c = document.createElement('canvas'); c.width = larg; c.height = alt; const x = c.getContext('2d');
  try {
    for (const t of tempos) {
      const alvo = clamp(t, 0, Math.max(0, v.duration - .03));
      if (Math.abs(v.currentTime - alvo) > .001) { v.currentTime = alvo; await esperaEvento(v, 'seeked'); }
      x.drawImage(v, 0, 0, larg, alt); yield c;
    }
  } finally { v.removeAttribute('src'); v.load(); }
}
const _ctxDec = () => window._acDec ||= new OfflineAudioContext(2, 1, 48000);
/* Áudio decodificado de um trecho, em 48 kHz estéreo */
async function audioTrecho(m, ini, fim) {
  const a = await abrirMidia(m); ini = Math.max(0, ini);
  const n = Math.max(1, Math.ceil((fim - ini) * 48000));
  if (a.a) {
    const partes = [];
    for await (const b of new (MB().AudioBufferSink)(a.a).buffers(ini, fim)) partes.push(b);
    if (!partes.length) return null;
    const sr = partes[0].buffer.sampleRate, out = new AudioBuffer({ length: Math.max(1, Math.ceil((fim - ini) * sr)), numberOfChannels: 2, sampleRate: sr });
    for (let c = 0; c < 2; c++) {
      const d = out.getChannelData(c);
      for (const { buffer, timestamp } of partes) {
        const s = buffer.getChannelData(Math.min(c, buffer.numberOfChannels - 1)); let o = Math.round((timestamp - ini) * sr), i = 0;
        if (o < 0) { i = -o; o = 0; }
        if (i < s.length && o < d.length) d.set(s.subarray(i, i + d.length - o), o);
      }
    }
    return out;
  }
  if (a.temAudio === false) return null;
  try { m._buf ||= await _ctxDec().decodeAudioData(await m.blob.arrayBuffer()); } catch { return null; }
  const o = Math.floor(ini * 48000), out = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: 48000 });
  for (let c = 0; c < 2; c++) out.getChannelData(c).set(m._buf.getChannelData(Math.min(c, m._buf.numberOfChannels - 1)).subarray(o, o + n));
  return out;
}
const PICOS = 50; // amostras de volume por segundo
async function calcularPicos(m) {
  const tot = Math.ceil(m.dur * PICOS), p = new Float32Array(tot); let teve = false;
  for (let t = 0; t < m.dur; t += 60) {
    const b = await audioTrecho(m, t, Math.min(m.dur, t + 60)); if (!b) continue; teve = true;
    const d = b.getChannelData(0), passo = b.sampleRate / PICOS, o = Math.round(t * PICOS);
    for (let i = 0; i * passo < d.length && o + i < tot; i++) { let s = 0, k = 0; for (let j = Math.floor(i * passo); j < (i + 1) * passo && j < d.length; j += 3) { s += d[j] * d[j]; k++; } p[o + i] = Math.sqrt(s / (k || 1)); }
  }
  return teve ? p : null;
}
/* Média e variação de cor (luz, azul, vermelho) — base para copiar o visual de um vídeo */
function corDe(data, w, h, area) {
  const s = [0, 0, 0], q = [0, 0, 0]; let n = 0; const [x0, y0, x1, y1] = area || [0, 0, w, h];
  for (let y = y0 | 0; y < y1; y++) for (let x = x0 | 0; x < x1; x++) {
    const i = (y * w + x) * 4, r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255, Y = .299 * r + .587 * g + .114 * b, v = [Y, (b - Y) * .564, (r - Y) * .713];
    for (let c = 0; c < 3; c++) { s[c] += v[c]; q[c] += v[c] * v[c]; } n++;
  }
  return { mean: s.map(v => v / n), std: s.map((v, c) => Math.sqrt(Math.max(1e-6, q[c] / n - (v / n) ** 2))) };
}
function juntarCor(l) { return { mean: [0, 1, 2].map(c => media_(l.map(a => a.mean[c]))), std: [0, 1, 2].map(c => media_(l.map(a => a.std[c]))) }; }

const TW = 72, TN = 40; // miniaturas
async function importarArquivo(arquivo, extra) {
  const nome = arquivo.name || 'arquivo', ext = nome.split('.').pop().toLowerCase(), tp = arquivo.type;
  const kind = tp.startsWith('image/') || /^(png|jpe?g|webp|gif|heic)$/.test(ext) ? 'image' : tp.startsWith('audio/') || /^(mp3|wav|m4a|aac|ogg|flac|opus)$/.test(ext) ? 'audio' : 'video';
  const m = { id: uid(), name: nome, kind, blob: arquivo, url: URL.createObjectURL(arquivo), dur: 5, w: 0, h: 0, ...extra };
  try {
    if (kind === 'image') {
      const im = new Image(); im.src = m.url; await im.decode(); m.w = im.naturalWidth; m.h = im.naturalHeight; m._img = im;
      const c = document.createElement('canvas'); c.width = TW; c.height = Math.max(8, Math.round(TW * m.h / m.w)); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, c.width, c.height);
      m.cor = corDe(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height); m.th = { n: 1, w: c.width, h: c.height, url: c.toDataURL('image/jpeg', .7) };
    } else {
      const v = document.createElement(kind); v.preload = 'metadata'; v.src = m.url;
      await esperaEvento(v, 'loadedmetadata'); m.dur = v.duration;
      if (!isFinite(m.dur)) { const a = await abrirMidia(m); m.dur = await a.input.computeDuration(); }
      if (kind === 'video') {
        m.w = v.videoWidth; m.h = v.videoHeight;
        if (!m.w) { if ((await abrirMidia(m)).temAudio && !(await abrirMidia(m)).v) throw new Error('este aparelho não consegue abrir o vídeo desse arquivo'); }
        const n = clamp(Math.ceil(m.dur), 1, TN), th = Math.max(8, Math.round(TW * m.h / m.w)), c = document.createElement('canvas'); c.width = TW * n; c.height = th;
        const x = c.getContext('2d', { willReadFrequently: true }), cores = []; let i = 0;
        for await (const q of quadros(m, Array.from({ length: n }, (_, k) => (k + .5) * m.dur / n), TW, th)) { if (q) { x.drawImage(q, i * TW, 0); cores.push(corDe(x.getImageData(i * TW, 0, TW, th).data, TW, th)); } i++; }
        m.cor = juntarCor(cores); m.th = { n, w: TW, h: th, url: c.toDataURL('image/jpeg', .7) };
      }
      m.picos = await calcularPicos(m); if (kind === 'audio' && !m.picos) throw new Error('não consegui ler o áudio');
    }
  } catch (e) { URL.revokeObjectURL(m.url); throw new Error(`${nome}: ${e.message || 'arquivo não suportado'}`); }
  midias.set(m.id, m); salvarMidia(m); return m;
}
let _avisouEspaco = false;
function salvarMidia(m) {
  const g = {}; for (const k in m) if (k[0] !== '_' && k !== 'url') g[k] = m[k];
  return DB.por('midias', g).catch(e => { if (!_avisouEspaco) { _avisouEspaco = true; aviso('Sem espaço para guardar os vídeos neste navegador. Exporte antes de fechar a página.', 'erro'); } console.warn(e); });
}
async function carregarMidia(id) {
  if (midias.has(id)) return midias.get(id);
  const m = await DB.pegar('midias', id).catch(() => null); if (!m) return null;
  m.url = URL.createObjectURL(m.blob); midias.set(id, m);
  if (m.kind === 'image') { m._img = new Image(); m._img.src = m.url; await m._img.decode().catch(() => { }); }
  if (m.limpo) await carregarMidia(m.limpo);
  return m;
}
/* Trechos com fala, a partir do volume */
function trechosFala(m, ini = 0, fim = m.dur, { minSil = .45, folga = .12, sens = .16 } = {}) {
  if (!m.picos) return [[ini, fim]];
  const p = Array.from(m.picos.slice(Math.floor(ini * PICOS), Math.ceil(fim * PICOS))), base = percentil(p, .12), topo = percentil(p, .95);
  if (topo < .004) return []; const lim = base + (topo - base) * sens, r = []; let a = -1, u = -1;
  if (topo - base < topo * .25) return [[ini, fim]]; // som contínuo: não há silêncio
  p.forEach((v, i) => { if (v > lim) { if (a < 0) a = i; else if (i - u > minSil * PICOS) { r.push([a, u]); a = i; } u = i; } });
  if (a >= 0) r.push([a, u]);
  return r.filter(([x, y]) => y - x > 3).map(([x, y]) => [Math.max(ini, ini + x / PICOS - folga), Math.min(fim, ini + (y + 1) / PICOS + folga)]);
}
