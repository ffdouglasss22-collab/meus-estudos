# Editor de vídeo

Editor que roda inteiro no navegador. Faz um raio-x de um vídeo modelo (cortes, transições, zoom, cores, textos, barras e batida) e aplica a mesma edição nos vídeos brutos. Nenhum vídeo é enviado para servidor.

- `js/analise.js`: raio-x do modelo
- `js/modelos.js`: aplica o modelo, escolhe os melhores trechos, cria legendas
- `js/render.js`: desenha cada quadro (prévia e exportação usam o mesmo código)
- `js/previa.js`, `js/exportar.js`: reprodução e MP4
- `js/estado.js`, `js/interface.js`: projeto, desfazer, linha do tempo e telas
- `js/ia.js`: leitura de textos com o Claude (só quando aberto dentro do Claude)
- `js/raiox.js`: correção manual do raio-x
- `js/som.js`: sons prontos, narração, redução de ruído, volume igual
- `js/marca.js`: figurinhas, setas, selos e marca salva
- `js/legendas.js`, `js/voz-worker.js`: legenda automática com Whisper base, no aparelho
- `vendor/`: Mediabunny e codificador AAC (MPL-2.0; inclui FFmpeg, LGPL-2.1)
- `voz/`: não vai para o Git (107 MB). Sem ela, o reconhecimento de voz (Transformers.js 4.3.2, Apache-2.0; ONNX Runtime, MIT; Whisper base) é baixado do jsDelivr e do Hugging Face na primeira vez
- `fontes/`: fontes do Google Fonts (licença OFL)

Não precisa de instalação nem de build: sirva a pasta por HTTP e abra `index.html`.
