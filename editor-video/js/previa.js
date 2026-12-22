/* Prévia em tempo real: um elemento de mídia por clipe ativo, desenhado no canvas. */
const Previa = {
  tocando: false, els: new Map(), ac: null, sujo: true,
  init() { this.cv = $('#tela'); this.x = this.cv.getContext('2d'); this.redim(); const q = () => { this.quadro(); requestAnimationFrame(q); }; requestAnimationFrame(q); },
  redim() { const [w, h] = tamanho(), e = 960 / Math.max(w, h); if (this.cv.width !== Math.round(w * e) || this.cv.height !== Math.round(h * e)) { this.cv.width = Math.round(w * e); this.cv.height = Math.round(h * e); } this.sujo = true; },
  audioCtx() { if (!this.ac) { this.ac = new (window.AudioContext || window.webkitAudioContext)(); this.saida = this.ac.createDynamicsCompressor(); this.saida.threshold.value = -3; this.saida.ratio.value = 12; this.saida.connect(this.ac.destination); } if (this.ac.state === 'suspended') this.ac.resume(); return this.ac; },
  el(c) {
    let o = this.els.get(c.id); const m = midias.get(c.mid); if (!m) return null; if (o && o.mid === c.mid) { o.uso = performance.now(); return o; } if (o) this.soltar(c.id);
    const v = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; v.src = m.url; v.preservesPitch = true; v.addEventListener('seeked', () => this.sujo = true); v.addEventListener('loadeddata', () => this.sujo = true);
    o = { v, mid: c.mid, uso: performance.now() }; this.els.set(c.id, o); return o;
  },
  ligarSom(o) { if (o.g || !this.ac) return; try { const s = this.ac.createMediaElementSource(o.v); o.g = this.ac.createGain(); o.g.gain.value = 0; s.connect(o.g); o.g.connect(this.saida); } catch (e) { console.warn(e); } },
  soltar(id) { const o = this.els.get(id); if (!o) return; o.v.pause(); o.g?.disconnect(); o.v.removeAttribute('src'); o.v.load(); this.els.delete(id); },
  limpar() { [...this.els.keys()].forEach(k => this.soltar(k)); }, renovar() { this.sujo = true; },
  tocar() { if (!P.main.length && !durTotal(P)) return aviso('Adicione um vídeo primeiro.'); if (tempo >= durTotal(P) - .05) tempo = 0; this.audioCtx(); this.tocando = true; this.rel = performance.now(); this.trava = 0; UI.play(); },
  pausar() { this.tocando = false; for (const o of this.els.values()) o.v.pause(); this.sujo = true; UI.play?.(); },
  irPara(t) { tempo = clamp(t, 0, Math.max(durTotal(P), 0)); this.sujo = true; this.pulou = true; UI.cursor(); },
  /* tudo que precisa de elemento agora: [clip, tempoNaFonte, volume, visível] */
  ativos(t) {
    const L = camadas(P, t), r = [], ini = inicios(P); if (L.ant) r.push([L.ant.c, L.ant.t, 0]); if (L.cur) { const i = P.main.indexOf(L.cur.c); r.push([L.cur.c, L.cur.t, volumeEm(P, L.cur.c, t - ini[i])]); }
    for (const o of L.over) r.push([o.c, o.t, volumeEm(P, o.c, o.tl)]); const fala = falaEm(P, t, ini); this.duck = lerp(this.duck ?? 1, fala ? .25 : 1, fala ? .2 : .06);
    for (const a of P.audio) { const tl = t - a.start; if (tl >= 0 && tl < durClip(a)) r.push([a, a.in + tl * a.speed, volumeEm(P, a, tl) * (a.duck ? this.duck : 1)]); }
    for (let i = r.length - 1; i >= 0; i--) { const [c, t, v] = r[i], m = midias.get(c.mid); if (c.limpar && m?.limpo && midias.get(m.limpo) && v > 0) { r[i] = [c, t, 0]; r.push([{ id: c.id + '~', mid: m.limpo, speed: c.speed, vol: c.vol }, t, v]); } }
    if (this.mudo) r.forEach(k => k[2] = 0); return { L, r: r.filter(([c]) => { const k = midias.get(c.mid)?.kind; return k && k !== 'image'; }) };
  },
  quadro() {
    const agora = performance.now(); if (this.exportando) return; if (!this.tocando && !this.sujo) return;
    if (this.tocando) { const d = (agora - this.rel) / 1000; this.rel = agora; if (!this.trava) tempo += Math.min(d, .25); const T = durTotal(P); if (tempo >= T) { tempo = T; this.pausar(); UI.cursor(); return; } }
    const { L, r } = this.ativos(tempo), vivos = new Set(); let esperando = false;
    for (const [c, t, vol] of r) {
      const o = this.el(c); if (!o) continue; vivos.add(c.id); const v = o.v, sp = clamp(c.speed || 1, .25, 4); if (this.ac) this.ligarSom(o); if (o.g) o.g.gain.setTargetAtTime(vol, this.ac.currentTime, .015); v.muted = !(vol > 0);
      if (v.playbackRate !== sp) v.playbackRate = sp; const er = v.currentTime - t;
      if (this.tocando) { if (v.readyState < 2 && L.cur?.c === c) esperando = true; if (v.ended) continue; if (Math.abs(er) > (v.paused ? .04 : .22) && !v.seeking) v.currentTime = t; if (v.paused) v.play().catch(() => { }); } else { if (!v.paused) v.pause(); if (Math.abs(er) > .012 && !v.seeking && v.readyState > 0) v.currentTime = t; else if (v.seeking || Math.abs(er) > .012) this.refazer = true; }
    }
    this.trava = esperando && (this.trava || agora) ; if (this.trava && agora - this.trava > 2500) this.trava = 0;
    if (this.tocando) { const k = clipEm(tempo), px = k && P.main[k.i + 1]; if (px && midias.get(px.mid)?.kind === 'video' && k.ini + durClip(k.c) - tempo < 1.6) { const o = this.el(px); vivos.add(px.id); if (o.v.paused && o.v.readyState > 0 && Math.abs(o.v.currentTime - px.in) > .03 && !o.v.seeking) o.v.currentTime = px.in; } }
    for (const [id, o] of this.els) if (!vivos.has(id)) { if (!o.v.paused) o.v.pause(); if (o.g) o.g.gain.value = 0; if (agora - o.uso > 4000 || this.els.size > 12) this.soltar(id); }
    desenharQuadro(this.x, this.cv.width, this.cv.height, P, tempo, k => this.imagem(k.c), L); this.marcar(L); this.sujo = !!this.refazer; this.refazer = false; if (this.tocando) UI.cursor(true);
  },
  imagem(c) { const m = midias.get(c.mid); if (!m) return null; if (m.kind === 'image') return m._img?.complete ? { src: m._img, w: m.w, h: m.h } : null; const o = this.els.get(c.id); if (!o || o.v.readyState < 2) { return o?.ult ? { src: o.ult, w: o.ult.width, h: o.ult.height } : null; } return { src: o.v, w: o.v.videoWidth, h: o.v.videoHeight }; },
  caixa(s = sel) { // retângulo do item selecionado, em pixels do canvas
    let c = achar(s); if (!c || s.tr === 'audio') return null; c = emPonto(c, tempoPonto(s)); const W = this.cv.width, H = this.cv.height; if (s.tr === 'text') { if (tempo < c.start || tempo >= c.end) return null; this.x.save(); const m = medirTexto(this.x, W, H, c); this.x.restore(); return { x: W / 2 + c.x * W - m.w / 2 - 8, y: H / 2 + c.y * H - m.h / 2 - 6, w: m.w + 16, h: m.h + 12 }; }
    const m = midias.get(c.mid); if (!m || s.tr !== 'over' || tempo < c.start || tempo >= c.start + durClip(c)) return null; const e = (c.fit === 'cover' ? Math.max : Math.min)(W / m.w, H / m.h) * c.scale; return { x: W / 2 + c.x * W - m.w * e / 2, y: H / 2 + c.y * H - m.h * e / 2, w: m.w * e, h: m.h * e };
  },
  marcar() { if (this.tocando) return; const b = this.caixa(); if (!b) return; const x = this.x; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.strokeStyle = '#ff5b4a'; x.lineWidth = 2.5; x.setLineDash([9, 6]); x.strokeRect(b.x, b.y, b.w, b.h); x.setLineDash([]); },
};
