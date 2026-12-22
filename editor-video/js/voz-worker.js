/* Reconhecimento de fala (Whisper) em segundo plano. O áudio não sai do aparelho.
   Usa os arquivos da pasta voz/ se existirem; senão baixa do Hugging Face na primeira vez. */
const CDN = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js', RAIZ = new URL('../voz/', import.meta.url).href, MOD = 'whisper-base_timestamped', PARTES = 2, TOTAL = 107e6; let usado = 0, pipe = null;
const buscar = self.fetch.bind(self), conta = n => { usado += n; postMessage({ t: 'baixa', f: Math.min(1, usado / TOTAL) }); };
function medida(r) { if (!r.ok || !r.body) return r; const s = r.body.pipeThrough(new TransformStream({ transform(p, c) { conta(p.byteLength); c.enqueue(p); } })); return new Response(s, { status: 200, headers: r.headers }); }
async function minhaBusca(u, o) {
  const url = String(u?.url || u); if (url.startsWith(RAIZ) && url.endsWith('decoder_model_merged_quantized.onnx')) { // guardado em partes
    const ps = []; for (let i = 0; i < PARTES; i++) { const r = medida(await buscar(url + '.p' + i)); if (!r.ok) return r; ps.push(await r.arrayBuffer()); } const b = new Blob(ps); return new Response(b, { status: 200, headers: { 'content-length': String(b.size) } });
  } return medida(await buscar(u, o));
}
async function preparar() {
  if (pipe) return pipe; const local = await buscar(RAIZ + MOD + '/config.json').then(async r => r.ok && !!(await r.json()).model_type).catch(() => false);
  const { pipeline, env } = await import(local ? RAIZ + 'transformers.js' : CDN); env.fetch = minhaBusca; env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1; env.backends.onnx.wasm.proxy = false;
  env.allowLocalModels = false; if (local) { env.remoteHost = RAIZ; env.remotePathTemplate = '{model}/'; env.useBrowserCache = false; env.useWasmCache = false; env.backends.onnx.wasm.wasmPaths = { mjs: RAIZ + 'ort.mjs', wasm: RAIZ + 'ort.wasm' }; }
  return pipe = await pipeline('automatic-speech-recognition', local ? MOD : 'onnx-community/' + MOD, { dtype: 'q8', device: 'wasm' });
}
onmessage = async ({ data }) => {
  try { const p = await preparar(); postMessage({ t: 'pronto' }); const r = await p(data.audio, { language: data.lingua, task: 'transcribe', return_timestamps: 'word' }); postMessage({ t: 'fim', texto: r.text, w: (r.chunks || []).map(c => [c.text, c.timestamp[0], c.timestamp[1]]) }); }
  catch (e) { postMessage({ t: 'erro', m: String(e?.message || e) }); }
};
