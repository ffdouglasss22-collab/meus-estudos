/* =========================================================
   Service worker — faz o app abrir e funcionar SEM INTERNET.
   Na primeira visita ele guarda os arquivos do app no aparelho.
   Nas próximas, abre na hora pelo que está guardado e, se tiver
   internet, busca a versão nova em segundo plano.

   IMPORTANTE: quando lançar uma atualização do app, mude o
   número da VERSAO abaixo (v1 → v2) para todo mundo receber.
   ========================================================= */
const VERSAO = 'meus-estudos-v2';

const ARQUIVOS_DO_APP = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.webmanifest',
  './fontes/fontes.css',
  './fontes/inter-latin.woff2',
  './fontes/inter-latin-ext.woff2',
  './fontes/fraunces-latin.woff2',
  './fontes/fraunces-latin-ext.woff2',
  './icones/favicon.svg',
  './icones/icone-192.png',
  './icones/icone-512.png',
  './icones/apple-touch-icon.png',
];

// 1) Instalação: guarda todos os arquivos do app
self.addEventListener('install', evento => {
  evento.waitUntil(caches.open(VERSAO).then(cache => cache.addAll(ARQUIVOS_DO_APP)));
  self.skipWaiting();
});

// 2) Ativação: apaga as versões antigas guardadas
self.addEventListener('activate', evento => {
  evento.waitUntil(
    caches.keys().then(nomes => Promise.all(nomes.filter(nome => nome !== VERSAO).map(nome => caches.delete(nome))))
  );
  self.clients.claim();
});

// 3) Cada pedido de arquivo: responde com o que está guardado e atualiza em segundo plano
self.addEventListener('fetch', evento => {
  const pedido = evento.request;
  if (pedido.method !== 'GET' || new URL(pedido.url).origin !== self.location.origin) return;

  // Busca na internet (se tiver) e guarda a versão mais nova
  const daInternet = fetch(pedido)
    .then(async resposta => {
      if (resposta.ok) {
        const cache = await caches.open(VERSAO);
        await cache.put(pedido, resposta.clone());
      }
      return resposta;
    })
    .catch(() => null);
  evento.waitUntil(daInternet);

  evento.respondWith((async () => {
    const guardado = await caches.match(pedido, { ignoreSearch: true });
    if (guardado) return guardado;
    const resposta = await daInternet;
    if (resposta) return resposta;
    // Sem internet e sem nada guardado: se for uma página, mostra o app
    if (pedido.mode === 'navigate') return caches.match('./index.html');
    return Response.error();
  })());
});
