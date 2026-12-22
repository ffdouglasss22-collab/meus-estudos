/* Projeto aberto, histórico (desfazer/refazer), salvamento e operações de edição. */
const FORMATOS = { '9:16': [1080, 1920], '4:5': [1080, 1350], '1:1': [1080, 1080], '16:9': [1920, 1080] };
const novoProjeto = () => ({ id: uid(), nome: 'Meu vídeo', formato: '9:16', bg: '#000000', main: [], over: [], text: [], audio: [], midias: [], bars: null });
let P = novoProjeto(), sel = null, tempo = 0; // sel = {tr, id}
const Hist = { pilha: [], pos: -1 };
const TRILHAS = ['main', 'over', 'text', 'audio'];
/* Seleção múltipla: sel é o item principal, mult guarda os ids de todos */
const mult = new Set();
function selUnica(s) { sel = s; mult.clear(); if (s) mult.add(s.id); }
function selecionados() { const r = []; for (const tr of ['main', 'over', 'text', 'audio']) for (const c of P[tr]) if (mult.has(c.id) || sel?.id === c.id) r.push({ tr, c }); return r; }
const COPIAVEIS = ['vol', 'speed', 'fit', 'scale', 'x', 'y', 'rot', 'op', 'flip', 'grade', 'match', 'kb', 'trans', 'key', 'radius', 'fadeIn', 'fadeOut', 'duck', 'anim', 'limpar', 'font', 'size', 'color', 'stroke', 'strokeColor', 'shadow', 'bg', 'bgColor', 'bgOp', 'upper', 'hi', 'hiWords', 'align', 'width'];
function propagar() { // com vários itens marcados, o ajuste feito em um vale para todos do mesmo tipo
  if (!sel || mult.size < 2) return; const c = achar(sel), a = JSON.parse(Hist.pilha[Hist.pos])[sel.tr].find(k => k.id === sel.id); if (!c || !a) return; const ks = COPIAVEIS.filter(k => JSON.stringify(c[k]) !== JSON.stringify(a[k])); if (!ks.length) return;
  const f = () => { for (const o of P[sel.tr]) if (o !== c && mult.has(o.id)) for (const k of ks) { if (k === 'limpar' && !midias.get(o.mid)?.limpo) continue; if (c[k] === undefined) delete o[k]; else o[k] = copia(c[k]); } }; ks.includes('speed') && sel.tr === 'main' ? comAncora(f) : f();
}
/* ---- pontos de animação ---- */
function tempoPonto(s = sel) { const c = achar(s); if (!c) return 0; if (s.tr === 'text') return clamp(tempo - c.start, 0, c.end - c.start); const st = s.tr === 'main' ? inicios(P)[P.main.indexOf(c)] : c.start; return clamp(c.in + (tempo - st) * c.speed, c.in, c.out); }
const baseKF = (tr, c, t) => { const v = emPonto(c, t), k = { t, x: v.x || 0, y: v.y || 0, rot: v.rot || 0, op: v.op ?? 1 }; if (tr === 'text') k.size = v.size; else k.scale = v.scale ?? 1; return k; };
function porPonto() { const c = achar(sel); if (!c) return; const t = tempoPonto(); c.kf ||= []; if (!c.kf.some(k => Math.abs(k.t - t) < .04)) { c.kf.push(baseKF(sel.tr, c, t)); c.kf.sort((a, b) => a.t - b.t); } guardar(); }
function tirarPonto() { const c = achar(sel), t = tempoPonto(); if (!c?.kf) return; const i = c.kf.findIndex(k => Math.abs(k.t - t) < .04); if (i < 0) return aviso('O cursor não está em cima de um ponto.'); if (c.kf.length === 1) { const { t: _, ...v } = c.kf[0]; Object.assign(c, v); delete c.kf; } else c.kf.splice(i, 1); guardar(); }
function porProp(c, tr, n, v) { if (!c.kf?.length) { c[n] = v; return; } const t = tempoPonto({ tr, id: c.id }); let k = c.kf.find(q => Math.abs(q.t - t) < .04); if (!k) { k = baseKF(tr, c, t); c.kf.push(k); c.kf.sort((a, b) => a.t - b.t); } k[n] = v; }
const moverKF = (c, d) => { if (c.kf) c.kf.forEach(k => k.t += d); if (c.pt) c.pt = c.pt.map(([a, b]) => [a + d, b + d]); };
const achar = s => s && P[s.tr].find(c => c.id === s.id);
const tamanho = () => FORMATOS[P.formato] || FORMATOS['9:16'];
let _salvarT, _hot;
function salvarJa() { clearTimeout(_salvarT); P.quando = Date.now(); try { localStorage.setItem('editor-video:ultimo', P.id); } catch { } return DB.por('projetos', copia(P)).catch(e => console.warn('não salvou', e)); }
function guardar() { // registra no histórico; chame depois de cada mudança concluída
  propagar(); if (P.main.length) for (const c of P.over) if (c.logo) { c.start = 0; c.in = 0; c.speed = 1; c.out = durTotal(P); }
  const s = JSON.stringify(P); if (Hist.pilha[Hist.pos] === s) return; Hist.pilha.length = Hist.pos + 1; Hist.pilha.push(s); if (Hist.pilha.length > 120) Hist.pilha.shift(); Hist.pos = Hist.pilha.length - 1; clearTimeout(_salvarT); _salvarT = setTimeout(salvarJa, 700); UI.tudo();
}
function andarHist(d) { const n = Hist.pos + d; if (n < 0 || n >= Hist.pilha.length) return; Hist.pos = n; const mid = P.midias; P = JSON.parse(Hist.pilha[n]); P.midias = [...new Set([...mid, ...P.midias])]; if (!achar(sel)) selUnica(null); Previa.renovar(); salvarJa(); UI.tudo(); }
function trocarProjeto(p) { Previa.pausar(); Previa.limpar(); P = { ...novoProjeto(), ...p }; selUnica(null); tempo = 0; Hist.pilha = [JSON.stringify(P)]; Hist.pos = 0; UI.tudo(); }
async function abrirProjeto(id) { const p = await DB.pegar('projetos', id).catch(() => null); if (!p) return false; const falta = []; for (const k of p.midias) if (!await carregarMidia(k)) falta.push(k); if (falta.length) { const f = new Set(falta); p.midias = p.midias.filter(k => !f.has(k)); for (const t of ['main', 'over', 'audio']) p[t] = p[t].filter(c => !f.has(c.mid)); aviso('Alguns arquivos deste projeto não estão mais neste navegador.', 'erro'); } trocarProjeto(p); return true; }

/* Textos e sobreposições acompanham o trecho do vídeo principal em que estão */
function comAncora(fn) {
  const ini = inicios(P), anc = []; for (const tr of ['over', 'text', 'audio']) for (const o of P[tr]) { if (o.logo || tr === 'audio' && !o.sfx) continue; for (let i = 0; i < P.main.length; i++) { const c = P.main[i], tl = o.start - ini[i]; if (tl >= -1e-6 && tl < durClip(c)) { anc.push({ o, tr, c: { ...c }, src: c.in + tl * c.speed, img: midias.get(c.mid)?.kind === 'image', tl }); break; } } }
  fn(); if (P.solto) return; const n = inicios(P);
  for (const a of anc) { let k = P.main.findIndex(c => c.id === a.c.id && (a.img || a.src >= c.in - 1e-3 && a.src < c.out)); if (k < 0) k = P.main.findIndex(c => c.mid === a.c.mid && !a.img && a.src >= c.in - 1e-3 && a.src < c.out); if (k < 0) k = P.main.findIndex(c => c.id === a.c.id); if (k < 0) continue; const c = P.main[k], s = n[k] + (a.img ? Math.min(a.tl, durClip(c) * .99) : clamp((a.src - c.in) / c.speed, 0, durClip(c))), d = s - a.o.start; a.o.start = s; if (a.tr === 'text') a.o.end += d; }
}
function clipEm(t) { const ini = inicios(P); for (let i = P.main.length - 1; i >= 0; i--) if (t >= ini[i] - 1e-6) return { c: P.main[i], i, tl: t - ini[i], ini: ini[i] }; return null; }
function dividir() {
  const s = achar(sel); if (s && sel.tr !== 'main') { const t = tempo - s.start, d = sel.tr === 'text' ? s.end - s.start : durClip(s); if (t > .05 && t < d - .05) { const n = { ...copia(s), id: uid(), start: tempo }; if (sel.tr === 'text') { s.end = tempo; moverKF(n, -t); delete n.pt; delete s.pt; } else { const q = s.in + t * s.speed; s.out = q; n.in = q; if (sel.tr === 'audio') { s.fadeOut = 0; n.fadeIn = 0; } } if (sel.tr === 'over' && midias.get(s.mid)?.kind === 'image') { n.out -= n.in; moverKF(n, -n.in); n.in = 0; } P[sel.tr].push(n); selUnica({ tr: sel.tr, id: n.id }); return guardar(); } }
  const k = clipEm(tempo); if (!k || k.tl < .05 || k.tl > durClip(k.c) - .05) return aviso('Coloque o cursor no meio de um clipe para dividir.');
  const { c, i, tl } = k, n = copia(c), q = c.in + tl * c.speed; n.id = uid(); if (c.kb) { const u = suave(tl / durClip(c)), a = c.kb, v = {}; for (const e of ['s', 'x', 'y']) v[e] = lerp(a[e + '0'] ?? (e === 's' ? 1 : 0), a[e + '1'] ?? (e === 's' ? 1 : 0), u); n.kb = { ...a, s0: v.s, x0: v.x, y0: v.y }; c.kb = { ...a, s1: v.s, x1: v.x, y1: v.y }; }
  if (midias.get(c.mid)?.kind === 'image') { n.in = 0; n.out = c.out - q; moverKF(n, -q); } else n.in = q; c.out = q; n.trans = { type: 'corte', dur: .4 }; P.main.splice(i + 1, 0, n); selUnica({ tr: 'main', id: n.id }); guardar();
}
function tirarTextos(soVazios) { P.text = soVazios ? P.text.filter(t => !t.vazio) : []; selUnica(null); guardar(); aviso('Textos apagados. Se mudar de ideia, toque em desfazer.'); }
function zerar() { for (const tr of TRILHAS) P[tr] = []; P.bars = null; selUnica(null); tempo = 0; Previa.pausar(); Previa.renovar(); guardar(); aviso('Projeto zerado. Seus vídeos continuam na aba Mídia.'); }
function escolherApagar() {
  const v = P.text.filter(t => t.vazio).length; if (!TRILHAS.some(t => P[t].length)) return aviso('A linha do tempo já está vazia.'); const b = (n, fn) => el('button', { onclick: () => { d.close(); fn(); } }, n);
  const d = janela('O que você quer apagar?', el('div.col', {}, v ? b(`Só os textos com “Escreva aqui” (${v})`, () => tirarTextos(true)) : null, P.text.length > v ? b(`Todos os textos (${P.text.length})`, () => tirarTextos()) : null, b('Zerar tudo e começar de novo', zerar), el('p.fino', {}, 'Para apagar só um item, toque nele na linha do tempo e depois na lixeira. Seus vídeos continuam na aba Mídia, e dá para desfazer.')));
}
function apagar() { if (!achar(sel)) return escolherApagar(); const ids = new Set(selecionados().map(s => s.c.id)); comAncora(() => { for (const tr of TRILHAS) P[tr] = P[tr].filter(c => !ids.has(c.id)); }); selUnica(null); Previa.renovar(); guardar(); }
function duplicar() { if (mult.size > 1) { const it = selecionados(), nv = [], lote = it.filter(s => s.tr !== 'main'), a = Math.min(...lote.map(s => s.c.start)), b = Math.max(...lote.map(s => s.tr === 'text' ? s.c.end : s.c.start + durClip(s.c))); comAncora(() => { const mm = it.filter(s => s.tr === 'main'); if (mm.length) { const c = mm.map(s => ({ ...copia(s.c), id: uid() })); P.main.splice(P.main.indexOf(mm.at(-1).c) + 1, 0, ...c); nv.push(...c); } }); for (const s of lote) { const c = { ...copia(s.c), id: uid() }; c.start += b - a; if (s.tr === 'text') c.end += b - a; P[s.tr].push(c); nv.push(c); } mult.clear(); nv.forEach(c => mult.add(c.id)); const tr = TRILHAS.find(t => P[t].includes(nv.at(-1))); sel = { tr, id: nv.at(-1).id }; return guardar(); }
  const c = achar(sel); if (!c) return aviso('Selecione um item para duplicar.'); const n = { ...copia(c), id: uid() }; if (sel.tr === 'main') comAncora(() => P.main.splice(P.main.indexOf(c) + 1, 0, n)); else { const d = sel.tr === 'text' ? c.end - c.start : durClip(c); n.start += d; if (sel.tr === 'text') n.end += d; P[sel.tr].push(n); } selUnica({ tr: sel.tr, id: n.id }); guardar(); }
function adicionar(m, tr) {
  if (!P.midias.includes(m.id)) P.midias.push(m.id); tr ||= m.kind === 'audio' ? 'audio' : 'main'; let c;
  if (tr === 'main') { c = novoClip(m, { fit: 'cover' }); const k = clipEm(tempo), i = !k ? 0 : k.tl > durClip(k.c) / 2 ? k.i + 1 : k.i; comAncora(() => P.main.splice(P.main.length && tempo >= durTotal(P) - .1 ? P.main.length : i, 0, c)); }
  else if (tr === 'over') { c = novoClip(m, { start: tempo, fit: 'contain', scale: .45, y: -.2, vol: 0 }); P.over.push(c); }
  else { c = { id: uid(), mid: m.id, start: P.main.length ? Math.min(tempo, durTotal(P) - .1) : 0, in: 0, out: m.dur, speed: 1, vol: P.main.some(c => c.vol) ? .4 : 1, fadeIn: 0, fadeOut: .5, duck: true }; const t = durTotal(P); if (P.main.length && c.start + m.dur > t) c.out = Math.max(.2, t - c.start); P.audio.push(c); }
  selUnica({ tr, id: c.id }); guardar();
}
function tirarSilencios(ids) {
  let antes = durTotal(P), n = 0; comAncora(() => { P.main = P.main.flatMap(c => { const m = midias.get(c.mid); if (!ids.includes(c.id) || !m?.picos) return [c]; const f = trechosFala(m, c.in, c.out); if (!f.length || f.length === 1 && f[0][1] - f[0][0] > c.out - c.in - .3) return [c]; n++; return f.map(([a, b], i) => ({ ...copia(c), id: i ? uid() : c.id, in: a, out: b, trans: i ? { type: 'corte', dur: .4 } : c.trans })); }); });
  if (!n) return aviso('Não encontrei pausas longas para cortar.'); guardar(); aviso(`Pausas removidas: o vídeo ficou ${fmtSeg(antes - durTotal(P))} mais curto.`);
}
function separarAudio() { const c = achar(sel), m = c && midias.get(c.mid); if (!m?.picos || sel.tr === 'audio' || sel.tr === 'text') return aviso('Selecione um clipe de vídeo com som.'); const st = sel.tr === 'main' ? inicios(P)[P.main.indexOf(c)] : c.start; const a = { id: uid(), mid: m.id, start: st, in: c.in, out: c.out, speed: c.speed, vol: c.vol || 1, fadeIn: 0, fadeOut: 0, duck: false }; c.vol = 0; if (c.limpar) a.limpar = true; P.audio.push(a); selUnica({ tr: 'audio', id: a.id }); guardar(); }
