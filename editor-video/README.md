# Editor de vídeo

Editor que roda inteiro no navegador. Faz um raio-x de um vídeo modelo (cortes, transições, zoom, cores, textos, barras e batida) e aplica a mesma edição nos vídeos brutos. Nenhum vídeo é enviado para servidor.

- `js/analise.js`: raio-x do modelo
- `js/modelos.js`: aplica o modelo, escolhe os melhores trechos, cria legendas
- `js/render.js`: desenha cada quadro (prévia e exportação usam o mesmo código)
- `js/previa.js`, `js/exportar.js`: reprodução e MP4
- `js/estado.js`, `js/interface.js`: projeto, desfazer, linha do tempo e telas
- `js/ia.js`: leitura de textos com o Claude (só quando aberto dentro do Claude)
- `vendor/`: Mediabunny e codificador AAC (MPL-2.0; inclui FFmpeg, LGPL-2.1)
- `fontes/`: fontes do Google Fonts (licença OFL)

Não precisa de instalação nem de build: sirva a pasta por HTTP e abra `index.html`.
