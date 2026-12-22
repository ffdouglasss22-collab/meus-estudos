/* Figurinhas, formas e a marca da pessoa (cores, fontes e logo). */
const EMOJIS = [...'🔥😍😂🤯😱👀👇👉👆✅❌⭐💥💯🎁🛒💰💸📦🚚💎💍✨❤️👏🙌🤝📍📲⏰🎉🏆🤔😎🥰⚡📣💬🔔🚨'].filter(c => c !== '\ufe0f').map(c => c === '❤' ? '❤\ufe0f' : c);
const FORMAS = { seta: 'Seta', curva: 'Seta curva', circulo: 'Círculo', risco: 'Sublinhado', estouro: 'Estouro', novo: 'Selo NOVO', oferta: 'Selo OFERTA', gratis: 'Selo FRETE GRÁTIS' };
const ANIM_FIG = { nada: 'Parada', pop: 'Entrar com pop', sobe: 'Entrar subindo', pulsa: 'Pulsar', balanca: 'Balançar', gira: 'Girar', quica: 'Quicar' };
function desenharForma(k, cor) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.strokeStyle = x.fillStyle = cor; x.lineWidth = 42; x.lineCap = x.lineJoin = 'round'; const L = p => { x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); };
  if (k === 'seta') { L([[60, 256], [440, 256]]); L([[300, 120], [445, 256], [300, 392]]); } if (k === 'curva') { x.beginPath(); x.moveTo(70, 90); x.bezierCurveTo(330, 60, 440, 190, 400, 420); x.stroke(); L([[280, 330], [400, 440], [478, 300]]); }
  if (k === 'circulo') { x.lineWidth = 24; x.beginPath(); for (let i = 0; i <= 80; i++) { const a = -1.9 + i / 80 * 6.9, r = 1 + i * .0012; x.lineTo(256 + Math.cos(a) * 218 * r, 256 + Math.sin(a) * 175 * r); } x.stroke(); } if (k === 'risco') { x.lineWidth = 30; x.beginPath(); x.moveTo(30, 270); x.quadraticCurveTo(250, 215, 480, 240); x.quadraticCurveTo(260, 262, 110, 312); x.stroke(); }
  const estrela = (n, r1, r2) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - .2, r = i % 2 ? r2 : r1; x.lineTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); } x.closePath(); x.fill(); }; if (k === 'estouro') estrela(12, 250, 165);
  const selo = { novo: ['NOVO'], oferta: ['OFERTA'], gratis: ['FRETE', 'GRÁTIS'] }[k]; if (selo) { estrela(20, 252, 222); const [r, g, b] = hexRgb(cor); x.fillStyle = .3 * r + .59 * g + .11 * b > .6 ? '#111' : '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.translate(256, 256); x.rotate(-.14); let t = 150; do { x.font = `400 ${t}px Anton`; t -= 4; } while (Math.max(...selo.map(s => x.measureText(s).width)) > 370); selo.forEach((s, i) => x.fillText(s, 0, (i - (selo.length - 1) / 2) * t * 1.12 + 6)); }
  return c;
}
function desenharEmoji(e) { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.font = '400px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, 256, 280); return c; }
async function porFigurinha(chave, canvas, anim) {
  let m = [...midias.values()].find(v => v.efeito === 'fig-' + chave); if (!m) { await document.fonts.load('400 40px Anton').catch(() => { }); const b = await new Promise(r => canvas().toBlob(r, 'image/png')); m = await importarArquivo(new File([b], 'Figurinha.png', { type: 'image/png' }), { efeito: 'fig-' + chave, name: 'Figurinha' }); } if (!P.midias.includes(m.id)) P.midias.push(m.id);
  const a = Math.min(tempo, Math.max(0, durTotal(P) - .5)), c = novoClip(m, { start: a, in: 0, out: P.main.length ? clamp(durTotal(P) - a, .5, 3) : 3, fit: 'contain', scale: .3, x: 0, y: -.12, vol: 0, anim }); P.over.push(c); selUnica({ tr: 'over', id: c.id }); guardar();
}
const Marca = {
  d: { cor: '#ffffff', destaque: '#ffe600', caixa: '#e3262e', titulo: 'Anton', legenda: 'Montserrat', logo: null, pos: 'sd', tam: .16, auto: false },
  async carregar() { const r = await DB.pegar('extras', 'marca').catch(() => null); if (r) this.d = { ...this.d, ...r.d }; }, salvar() { return DB.por('extras', { id: 'marca', d: this.d }).catch(() => aviso('Não consegui guardar a sua marca neste navegador.', 'erro')); },
  async aplicar(p) {
    const d = this.d; for (const t of p.text) { t.font = t.legenda ? d.legenda : d.titulo; t.color = d.cor; t.hi = d.destaque; if (t.bg) t.bgColor = d.caixa; if (t.bg && d.cor === d.caixa) t.color = '#ffffff'; }
    p.over = p.over.filter(c => !c.logo); if (d.logo) { let m = [...midias.values()].find(v => v.efeito === 'logo' && v.blob === d.logo); m ||= await importarArquivo(d.logo instanceof File ? d.logo : new File([d.logo], 'logo.png', { type: d.logo.type }), { efeito: 'logo', name: 'Sua logo' }); m.blob = d.logo; if (!p.midias.includes(m.id)) p.midias.push(m.id); const [W, H] = FORMATOS[p.formato], e = Math.min(W / m.w, H / m.h) * m.w / W, s = d.tam / e, lw = d.tam, lh = d.tam * W * m.h / m.w / H, mx = .5 - lw / 2 - .04, my = .5 - lh / 2 - .05; p.over.push(novoClip(m, { start: 0, fit: 'contain', scale: s, x: d.pos[1] === 'e' ? -mx : d.pos[1] === 'd' ? mx : 0, y: d.pos[0] === 's' ? -my : my, vol: 0, logo: true, out: durTotal(p) || 3 })); } return p;
  },
};
