/* =========================================================
   Service worker — faz o app abrir e funcionar SEM INTERNET.
   Na primeira visita ele guarda os arquivos do app no aparelho.
   Nas próximas, abre na hora pelo que está guardado.

   IMPORTANTE: quando lançar uma atualização do app, mude o
   número da VERSAO abaixo (v10 → v11), o VERSAO_DO_APP no
   app.js e o ?v= do style.css e app.js no index.html.
   O app mostra "Nova versão disponível — Atualizar".
   ========================================================= */
const VERSAO = 'meus-estudos-v11';

const ARQUIVOS_DO_APP = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './acesso.js',
  './config.js',
  './vendor/supabase.js',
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

// 1) Instalação: baixa e guarda todos os arquivos da versão nova.
//    Ela fica esperando até a pessoa tocar em "Atualizar" no app.
self.addEventListener('install', evento => {
  evento.waitUntil(caches.open(VERSAO).then(cache =>
    cache.addAll(ARQUIVOS_DO_APP.map(endereco => new Request(endereco, { cache: 'reload' })))));
});

// O app pede para trocar para a versão nova (botão "Atualizar")
self.addEventListener('message', evento => {
  if (evento.data === 'atualizar') self.skipWaiting();
});

// 2) Ativação: apaga as versões antigas guardadas
self.addEventListener('activate', evento => {
  evento.waitUntil(
    caches.keys()
      .then(nomes => Promise.all(nomes.filter(nome => nome !== VERSAO).map(nome => caches.delete(nome))))
      .then(() => self.clients.claim())
  );
});

// 3) Cada pedido de arquivo: responde com o que está guardado (abre na hora e sem internet).
//    Só o que ainda não estiver guardado vem da internet.
self.addEventListener('fetch', evento => {
  const pedido = evento.request;
  if (pedido.method !== 'GET' || new URL(pedido.url).origin !== self.location.origin) return;

  evento.respondWith((async () => {
    const cache = await caches.open(VERSAO);
    const guardado = await cache.match(pedido, { ignoreSearch: true });
    if (guardado) return guardado;
    try {
      const resposta = await fetch(pedido);
      if (resposta.ok) cache.put(pedido, resposta.clone());
      return resposta;
    } catch (erro) {
      // Sem internet e sem nada guardado: se for uma página, mostra o app
      if (pedido.mode === 'navigate') {
        const app = await cache.match('./index.html');
        if (app) return app;
      }
      return Response.error();
    }
  })());
});
