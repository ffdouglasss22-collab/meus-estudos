/* Exporta o projeto em MP4, quadro a quadro, com o som mixado. */
function esticar(b, vel) { // muda a velocidade sem mudar o tom da voz (WSOLA)
  if (Math.abs(vel - 1) < .005) return b; const sr = b.sampleRate, W = Math.round(sr * .05) & ~1, H = W / 2, K = Math.round(sr * .012), n = Math.max(1, Math.floor(b.length / vel)), o = new AudioBuffer({ length: n, numberOfChannels: b.numberOfChannels, sampleRate: sr }), src = Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c)), dst = src.map((_, c) => o.getChannelData(c)), win = Float32Array.from({ length: W }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / W)), a = src[0]; let ant = 0;
  for (let k = 0, p = 0; p < n; k++, p += H) { let q = Math.round(p * vel); if (k) { const ref = ant + H; let best = -1e18, bo = 0; for (let d = -K; d <= K; d += 6) { let s = 0; const z = q + d; if (z < 0) continue; for (let i = 0; i < H; i += 8) s += (a[ref + i] || 0) * (a[z + i] || 0); if (s > best) { best = s; bo = d; } } q = Math.max(0, q + bo); } ant = q; for (let c = 0; c < dst.length; c++) for (let i = 0; i < W && p + i < n; i++) dst[c][p + i] += (src[c][q + i] || 0) * (k || i >= H ? win[i] : 1); } return o;
}
async function mixarSom(p, tot, prog) {
  const ini = inicios(p), it = [...p.main.map((c, i) => ({ c, st: ini[i] })), ...p.over.map(c => ({ c, st: c.start })), ...p.audio.map(c => ({ c, st: c.start, a: 1 }))].filter(({ c, st }) => c.vol > 0 && st < tot && fonteSom(c)?.picos); if (!it.length) return null;
  const x = new OfflineAudioContext(2, Math.ceil(tot * 48000), 48000), lim = x.createDynamicsCompressor(); lim.threshold.value = -3; lim.ratio.value = 12; lim.connect(x.destination); let k = 0;
  for (const { c, st, a } of it) {
    if (prog.cancelado) throw new Cancelado(); prog.passo(.08 * k++ / it.length, 'Preparando o som…'); const vis = Math.min(durClip(c), tot - st); let b = await audioTrecho(fonteSom(c), c.in, c.in + vis * c.speed); if (!b) continue; b = esticar(b, c.speed);
    const s = x.createBufferSource(), g = x.createGain(); s.buffer = b; s.connect(g); g.connect(lim); const N = Math.max(2, Math.ceil(vis * 20)); let dk = 1; for (let i = 0; i <= N; i++) { const tl = vis * i / N; if (a && c.duck) { const f = falaEm(p, st + tl, ini); dk = lerp(dk, f ? .25 : 1, f ? .5 : .17); } let v = volumeEm(p, c, tl) * dk; if (i === N) v = tl < durClip(c) - .01 ? v : v; g.gain[i ? 'linearRampToValueAtTime' : 'setValueAtTime'](v, st + tl); } s.start(st, 0, vis);
  }
  return x.startRendering();
}
/* Leitores de quadros: sequenciais e rápidos quando o navegador decodifica direto */
class Leitor {
  constructor(c, tempos) { this.c = c; this.ts = tempos; }
  async abrir(max) { const m = this.m = midias.get(this.c.mid); if (m.kind === 'image') { await m._img.decode().catch(() => { }); return; } const e = Math.min(1, max / Math.min(m.w, m.h)); const a = await abrirMidia(m), fim = Math.max(0, m.dur - .02); this.g = quadros(m, this.ts.map(t => clamp(t + (a.t0 || 0) * 0, 0, fim)), Math.max(2, Math.round(m.w * e)), Math.max(2, Math.round(m.h * e))); }
  async prox() { if (this.m.kind === 'image') return { src: this.m._img, w: this.m.w, h: this.m.h }; const r = await this.g.next(); if (r.value) this.u = { src: r.value, w: r.value.width, h: r.value.height }; return this.u; }
  async fechar() { await this.g?.return?.(); }
}
async function carregarAAC() { // codificador de reserva, para navegadores sem AAC
  if (await MB().canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 160000 })) return true;
  try { if (!window.MediabunnyAacEncoder) await new Promise((r, j) => document.head.append(el('script', { src: 'vendor/mediabunny-aac-encoder.js', onload: r, onerror: j }))); MediabunnyAacEncoder.registerAacEncoder(); return await MB().canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 160000 }); } catch (e) { console.warn('AAC', e); return false; }
}
async function exportar({ alt, fps, qual }, prog) {
  const p = copia(P); p.text = p.text.filter(t => !t.vazio); const tot = durTotal(p), [bw, bh] = tamanho(), e = alt / Math.min(bw, bh), W = Math.round(bw * e / 2) * 2, H = Math.round(bh * e / 2) * 2, N = Math.max(1, Math.round(tot * fps)); if (tot <= 0) throw new Error('O projeto está vazio.');
  if (!window.VideoEncoder) throw new Error('Este navegador não exporta vídeo. Use o Chrome, o Edge ou o Safari atualizado.');
  await document.fonts.ready; await Promise.all(p.text.map(t => document.fonts.load(`${pesoFonte(t.font)} 40px "${t.font}"`, t.text).catch(() => { })));
  const taxa = Math.round(W * H * fps * ({ alta: .14, media: .085, leve: .045 }[qual])), cod = await MB().getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width: W, height: H, bitrate: taxa, frameRate: fps }); if (!cod) throw new Error('Este aparelho não consegue gravar nesse tamanho. Tente uma resolução menor.');
  const som = await mixarSom(p, tot, prog), ac = som ? (await carregarAAC() ? 'aac' : 'opus') : null;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d', { alpha: false }), alvo = new (MB().BufferTarget)(), out = new (MB().Output)({ format: new (MB().Mp4OutputFormat)({ fastStart: 'in-memory' }), target: alvo });
  const vs = new (MB().CanvasSource)(cv, { codec: cod, bitrate: taxa, keyFrameInterval: 2 }); out.addVideoTrack(vs, { frameRate: fps }); let as; if (ac) { as = new (MB().AudioBufferSource)({ codec: ac, bitrate: 160000 }); out.addAudioTrack(as); }
  const usos = new Map(), idLeit = (k, papel) => k.c.id + papel; for (let n = 0; n < N; n++) { const L = camadas(p, n / fps); for (const [k, pp] of [[L.ant, 'a'], [L.cur, ''], ...L.over.map(o => [o, ''])]) if (k) { const id = idLeit(k, pp); let u = usos.get(id); if (!u) usos.set(id, u = { l: new Leitor(k.c, []), ult: n }); u.l.ts.push(k.t); u.ult = n; } }
  const t0 = performance.now(); let ultP = 0, ok = false; try {
    await out.start(); let som0 = 0; const mandarSom = async ate => { if (!as) return; ate = Math.min(som.length, Math.floor(ate * 48000)); while (som0 < ate) { const l = Math.min(48000, ate - som0), b = new AudioBuffer({ length: l, numberOfChannels: 2, sampleRate: 48000 }); for (let c = 0; c < 2; c++) b.getChannelData(c).set(som.getChannelData(c).subarray(som0, som0 + l)); som0 += l; await as.add(b); } };
    for (let n = 0; n < N; n++) {
      if (prog.cancelado) throw new Cancelado(); const t = n / fps, L = camadas(p, t), im = new Map();
      for (const [k, pp] of [[L.ant, 'a'], [L.cur, ''], ...L.over.map(o => [o, ''])]) if (k) { const u = usos.get(idLeit(k, pp)); if (!u.ab) { u.ab = true; await u.l.abrir(Math.min(W, H) * Math.max(1, Math.min(2, k.c.scale || 1))); } im.set(k, await u.l.prox()); }
      desenharQuadro(x, W, H, p, t, k => im.get(k), L); await vs.add(t, 1 / fps); if (n % fps === 0) await mandarSom(t + 1);
      for (const [id, u] of usos) if (u.ult === n) { await u.l.fechar(); usos.delete(id); }
      if (performance.now() - ultP > 200) { ultP = performance.now(); const f = (n + 1) / N, r = (ultP - t0) / 1000 / f * (1 - f); prog.passo(.08 + f * .9, `Criando o vídeo… ${Math.round(f * 100)}%${n > fps ? ` · faltam ${r > 90 ? Math.ceil(r / 60) + ' min' : Math.ceil(r) + ' s'}` : ''}`); await pausa(); }
    }
    vs.close(); await mandarSom(tot + 1); as?.close(); prog.passo(.99, 'Finalizando…'); await out.finalize(); ok = true;
  } finally { for (const u of usos.values()) await u.l.fechar().catch(() => { }); if (!ok) await out.cancel().catch(() => { }); }
  return { blob: new Blob([alvo.buffer], { type: 'video/mp4' }), W, H, cod, ac, dur: tot };
}
/* Baixar: no Claude passa pela permissão da página; fora dele é download normal */
async function baixar(blob, nome) {
  if (window.claude?.use) { const d = await window.claude.use('downloads'); if (!d) throw new Error('Não dá para baixar por aqui. Abra a página no navegador, com a sua conta.'); try { await d.save({ filename: nome, data: blob }); return true; } catch (e) { if (e.code === 'declined') return false; throw new Error({ too_large: 'O arquivo é grande demais para este aplicativo. Exporte em qualidade menor.', host_unavailable: 'Este aplicativo não salva arquivos. Abra a página no navegador.', rate_limited: 'Espere um instante e toque em baixar de novo.' }[e.code] || 'Não consegui salvar o arquivo. Tente de novo.'); } }
  const a = el('a', { href: URL.createObjectURL(blob), download: nome }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
