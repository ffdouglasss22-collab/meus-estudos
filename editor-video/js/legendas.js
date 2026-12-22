/* Legenda automática: ouve cada vídeo, guarda as palavras com o tempo e monta os textos. */
const LINGUAS = { portuguese: 'Português', english: 'Inglês', spanish: 'Espanhol' };
const Voz = {
  w: null, pronto: false,
  matar() { this.w?.terminate(); this.w = null; this.pronto = false; },
  ouvir(audio, lingua, pr, aoBaixar) {
    this.w ||= new Worker('js/voz-worker.js', { type: 'module' }); const w = this.w; return new Promise((ok, no) => {
      const vig = setInterval(() => { if (pr.cancelado) { fim(); this.matar(); no(new Cancelado()); } }, 200), fim = () => { clearInterval(vig); w.onmessage = w.onerror = null; };
      w.onmessage = ({ data: d }) => { if (d.t === 'baixa' && !this.pronto) aoBaixar(d.f); if (d.t === 'pronto') { this.pronto = true; aoBaixar(1); } if (d.t === 'fim') { fim(); ok(d); } if (d.t === 'erro') { fim(); this.matar(); no(new Error(d.m)); } };
      w.onerror = e => { fim(); this.matar(); no(new Error(e.message || 'o reconhecimento de voz não abriu')); }; w.postMessage({ audio, lingua }, [audio.buffer]);
    });
  },
};
async function audio16k(m, a, b) { const t = await audioTrecho(m, a, b); if (!t) return null; const n = Math.ceil((b - a) * 16000), x = new OfflineAudioContext(1, n, 16000), s = x.createBufferSource(); s.buffer = t; s.connect(x.destination); s.start(); const r = (await x.startRendering()).getChannelData(0).slice(); let mx = 0; for (const v of r) mx = Math.max(mx, Math.abs(v)); if (mx > .001) for (let i = 0; i < r.length; i++) r[i] *= .7 / mx; return r; }
/* Junta as falas em blocos de até 26 s, sempre cortando em pausas */
function blocosFala(m, ini, fim) { const r = []; for (let [a, b] of trechosFala(m, ini, fim, { minSil: .35, folga: .2 })) { while (b - a > 26) { let c = a + 26, mn = 1e9; for (let t = a + 18; t < a + 26; t += 1 / PICOS) { const v = m.picos[Math.floor(t * PICOS)] || 0; if (v < mn) { mn = v; c = t; } } r.push([a, c]); a = c; } const u = r.at(-1); if (u && b - u[0] <= 26 && a - u[1] < 3) u[1] = Math.max(u[1], b); else r.push([a, b]); } return r.filter(([a, b]) => b - a > .15); }
function limparPalavras(w, a, b) { const r = []; for (let [t, i, f] of w) { t = String(t).trim(); if (!t || /^[\[(♪]/.test(t)) continue; if (/^[.,!?;:…%]+$/.test(t) && r.length) { r.at(-1)[0] += t; continue; } i = a + (i ?? 0); f = a + (f ?? i - a + .3); i = clamp(Math.max(i, r.at(-1)?.[1] ?? a), a, b); f = clamp(Math.max(f, i + .06), a, b + .3); r.push([t, +i.toFixed(2), +f.toFixed(2)]); }
  for (let i = 5; i < r.length; i++) { const k = r[i][0].toLowerCase(); if ([1, 2, 3, 4, 5].every(j => r[i - j][0].toLowerCase() === k)) return r.slice(0, i - 4); } return r; } // o modelo às vezes repete sem parar em trecho sem fala
async function transcrever(m, faixas, lingua, pr, base, peso) {
  if (m.fala?.lingua !== lingua) m.fala = { lingua, feito: [], w: [] }; const som = m, falta = []; for (const [a, b] of faixas) for (const q of blocosFala(som, a, b)) if (!m.fala.feito.some(([x, y]) => q[0] >= x - .3 && q[1] <= y + .3)) falta.push(q); if (!falta.length) return;
  for (const [i, [a, b]] of falta.entries()) { const x = await audio16k(som, a, b); if (!x) continue; const f = base + peso * i / falta.length, r = await Voz.ouvir(x, lingua, pr, d => pr.passo(Voz.pronto ? f : d * .3, Voz.pronto ? `Ouvindo ${m.name}… ${i + 1} de ${falta.length}` : `Preparando o reconhecimento de voz… ${Math.round(d * 100)}% (só na primeira vez)`)); const nv = limparPalavras(r.w, a, b); m.fala.w = m.fala.w.filter(p => p[1] < a || p[1] >= b).concat(nv).sort((p, q) => p[1] - q[1]); m.fala.feito.push([a, b]); }
  await salvarMidia(m);
}
/* Palavras no tempo da montagem, respeitando cortes e velocidade */
function palavrasDaLinha(p) { const ini = inicios(p), r = []; const l = [...p.main.map((c, i) => [c, ini[i]]), ...p.audio.filter(a => midias.get(a.mid)?.narracao).map(a => [a, a.start])]; for (const [c, st] of l) { const m = midias.get(c.mid); if (!m?.fala || !(c.vol > 0)) continue; for (const [t, a, b] of m.fala.w) { const q = (a + b) / 2; if (q < c.in || q >= c.out) continue; r.push([t, st + (Math.max(a, c.in) - c.in) / c.speed, st + (Math.min(b, c.out) - c.in) / c.speed]); } } return r.sort((x, y) => x[1] - y[1]); }
function montarLegendas(pal, porTela, estilo) {
  const g = []; let at = []; pal.forEach((w, i) => { if (at.length && (at.length >= porTela || w[1] - at.at(-1)[2] > .6)) { g.push(at); at = []; } at.push(w); if (/[.!?…]$/.test(w[0])) { g.push(at); at = []; } }); if (at.length) g.push(at);
  return g.map((l, i) => { const a = l[0][1], px = g[i + 1]?.[0][1] ?? 1e9, f = Math.max(a + .15, Math.min(px, l.at(-1)[2] + .35)); return novoTexto({ ...estilo, start: a, end: f, text: l.map(w => w[0]).join(' '), legenda: true, pt: l.map(w => [+(w[1] - a).toFixed(3), +(w[2] - a).toFixed(3)]) }); });
}
async function legendaAutomatica(lingua, porTela, estilo) {
  const usa = new Map(), por = c => { const m = midias.get(c.mid); if (!m?.picos || !(c.vol > 0) || m.efeito) return; if (!usa.has(m)) usa.set(m, []); usa.get(m).push([c.in, c.out]); }; P.main.forEach(por); P.audio.filter(a => midias.get(a.mid)?.narracao).forEach(por); if (!usa.size) return aviso('Não há vídeo com som na linha do tempo.');
  const pr = progresso('Criando legendas'); Previa.pausar(); try { let i = 0; const n = usa.size; pr.passo(.01, 'Preparando o reconhecimento de voz…'); for (const [m, fx] of usa) { fx.sort((a, b) => a[0] - b[0]); const j = []; for (const f of fx) { const u = j.at(-1); if (u && f[0] <= u[1] + .5) u[1] = Math.max(u[1], f[1]); else j.push([...f]); } await transcrever(m, j, lingua, pr, .3 + .7 * i / n, .7 / n); i++; }
    const l = montarLegendas(palavrasDaLinha(P), porTela, estilo); if (!l.length) return aviso('Não ouvi nenhuma fala nesses vídeos.'); P.text = P.text.filter(t => !t.legenda).concat(l); if (Marca.d.auto) l.forEach(t => { t.font = Marca.d.legenda; t.hi = Marca.d.destaque; }); selUnica(null); guardar(); aviso(`${l.length} legendas criadas. Confira as palavras: nomes e marcas costumam sair errados.`);
  } catch (e) { if (!(e instanceof Cancelado)) { console.error(e); aviso('Não consegui criar as legendas: ' + e.message, 'erro'); } } finally { pr.fim(); }
}
