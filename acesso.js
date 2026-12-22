/* =========================================================
   LOGIN — só quem comprou usa o app
   ---------------------------------------------------------
   Como funciona:
   1. A pessoa compra na Hotmart. A Hotmart avisa o Supabase
      (função "hotmart-webhook"), que guarda o e-mail da compra
      na tabela "acessos" como ativo.
   2. No primeiro acesso, a pessoa cria a senha com o e-mail e
      o código da compra (função "criar-senha").
   3. Depois, entra com e-mail e senha. Toda vez que o app abre
      com internet, ele confere se a compra continua ativa
      (reembolso ou chargeback bloqueiam o acesso).
   4. Sem internet, o app abre se a compra foi conferida nos
      últimos 7 dias neste aparelho.
   ========================================================= */
(function () {
  const config = window.CONFIG_ACESSO || {};
  if (!config.enderecoDoSupabase || !config.chavePublica || !window.supabase) return; // login desligado

  const CHAVE_ACESSO = 'meus-estudos-acesso';
  const DIAS_SEM_INTERNET = 7;
  const cliente = window.supabase.createClient(config.enderecoDoSupabase, config.chavePublica, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'meus-estudos-login' },
  });

  const tela = document.getElementById('tela-login');
  const corpo = document.getElementById('conteudo-login');
  document.documentElement.classList.add('com-login');
  tela.hidden = false;

  /* ---------- Guarda a última conferência (para abrir sem internet) ---------- */
  function lerConferencia() {
    try { return JSON.parse(localStorage.getItem(CHAVE_ACESSO)); } catch (erro) { return null; }
  }
  function guardarConferencia(email) {
    localStorage.setItem(CHAVE_ACESSO, JSON.stringify({ email, em: Date.now() }));
  }
  function conferenciaRecente() {
    const ultima = lerConferencia();
    return ultima && Date.now() - ultima.em < DIAS_SEM_INTERNET * 86400000 ? ultima : null;
  }

  function proteger(texto) {
    return String(texto).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ---------- Abre o app ---------- */
  function liberar(email, usuarioId) {
    tela.hidden = true;
    document.documentElement.classList.remove('com-login');
    emailAtual = email;
    desenharContaNosAjustes(email);
    if (usuarioId) sincronizar.iniciar(usuarioId);
  }
  let emailAtual = '';

  /* ---------- As telas do login ---------- */
  const botaoComprar = () => config.linkDeCompra
    ? `<a class="botao botao-suave largura-total" href="${proteger(config.linkDeCompra)}" target="_blank" rel="noopener">Ainda não comprei: quero comprar</a>` : '';

  function mostrarEntrar(mensagem = '', email = '') {
    corpo.innerHTML = `
      <h1>Entrar</h1>
      <p class="dica">Use o e-mail da sua compra e a sua senha.</p>
      <form id="form-entrar" class="form-login">
        <label class="campo"><span>E-mail</span>
          <input name="email" type="email" class="entrada-texto" autocomplete="email" required value="${proteger(email)}"></label>
        <label class="campo"><span>Senha</span>
          <input name="senha" type="password" class="entrada-texto" autocomplete="current-password" required minlength="6"></label>
        <p class="mensagem-erro" ${mensagem ? '' : 'hidden'}>${proteger(mensagem)}</p>
        <button type="submit" class="botao botao-principal largura-total">Entrar</button>
      </form>
      <button type="button" class="botao-link" data-login="criar">Primeiro acesso ou esqueceu a senha?</button>
      ${botaoComprar()}`;
    corpo.querySelector('#form-entrar').addEventListener('submit', entrar);
  }

  function mostrarCriarSenha(mensagem = '', email = '') {
    corpo.innerHTML = `
      <h1>Criar ou trocar a senha</h1>
      <p class="dica">Coloque o e-mail que você usou na compra e o <b>código da transação</b>
        (começa com <b>HP</b> e está no e-mail de confirmação da Hotmart).</p>
      <form id="form-criar" class="form-login">
        <label class="campo"><span>E-mail da compra</span>
          <input name="email" type="email" class="entrada-texto" autocomplete="email" required value="${proteger(email)}"></label>
        <label class="campo"><span>Código da transação</span>
          <input name="codigo" class="entrada-texto" autocomplete="off" autocapitalize="characters" required placeholder="Ex.: HP1234567890"></label>
        <label class="campo"><span>Nova senha (mínimo 6 caracteres)</span>
          <input name="senha" type="password" class="entrada-texto" autocomplete="new-password" required minlength="6"></label>
        <label class="campo"><span>Repita a senha</span>
          <input name="senha2" type="password" class="entrada-texto" autocomplete="new-password" required minlength="6"></label>
        <p class="mensagem-erro" ${mensagem ? '' : 'hidden'}>${proteger(mensagem)}</p>
        <button type="submit" class="botao botao-principal largura-total">Salvar senha e entrar</button>
      </form>
      <button type="button" class="botao-link" data-login="entrar">Já tenho senha: entrar</button>`;
    corpo.querySelector('#form-criar').addEventListener('submit', criarSenha);
  }

  function mostrarSemAcesso(email) {
    corpo.innerHTML = `
      <h1>Acesso não liberado</h1>
      <p class="dica">Não encontramos uma compra ativa para <b>${proteger(email)}</b>.
        Se você comprou com outro e-mail, saia e entre com ele. Se pediu reembolso, o acesso foi encerrado.</p>
      ${botaoComprar()}
      <button type="button" class="botao botao-suave largura-total" data-login="sair">Sair e usar outro e-mail</button>`;
  }

  function mostrarSemInternet() {
    corpo.innerHTML = `
      <h1>Sem internet</h1>
      <p class="dica">Para entrar pela primeira vez neste aparelho, é preciso estar conectado. Depois disso, o app funciona sem internet.</p>
      <button type="button" class="botao botao-principal largura-total" data-login="tentar">Tentar de novo</button>`;
  }

  function carregando(texto) {
    corpo.innerHTML = `<div class="carregando-login"><span class="girando"></span><p>${proteger(texto)}</p></div>`;
  }

  /* ---------- Confere se a compra está ativa ---------- */
  async function conferirAcesso() {
    carregando('Conferindo seu acesso…');
    let sessao = null;
    try {
      const resposta = await cliente.auth.getSession();
      sessao = resposta.data.session;
    } catch (erro) { /* sem internet */ }

    if (!sessao) {
      const recente = conferenciaRecente();
      if (recente && !navigator.onLine) return liberar(recente.email);
      return mostrarEntrar();
    }
    const email = sessao.user.email.toLowerCase();
    try {
      const { data, error } = await cliente.from('acessos').select('ativo').eq('email', email).maybeSingle();
      if (error) throw error;
      if (data && data.ativo) {
        guardarConferencia(email);
        return liberar(email, sessao.user.id);
      }
      localStorage.removeItem(CHAVE_ACESSO);
      return mostrarSemAcesso(email);
    } catch (erro) {
      // Não deu para conferir (sem internet): vale a última conferência deste aparelho
      const recente = conferenciaRecente();
      if (recente && recente.email === email) return liberar(email, sessao.user.id);
      return mostrarSemInternet();
    }
  }

  async function entrar(evento) {
    evento.preventDefault();
    const formulario = evento.target;
    const email = formulario.email.value.trim().toLowerCase();
    carregando('Entrando…');
    try {
      const { error } = await cliente.auth.signInWithPassword({ email, password: formulario.senha.value });
      if (error) {
        const motivo = /invalid/i.test(error.message) ? 'E-mail ou senha incorretos. Se é o seu primeiro acesso, crie a senha primeiro.' : 'Não foi possível entrar agora. Tente de novo.';
        return mostrarEntrar(motivo, email);
      }
      return conferirAcesso();
    } catch (erro) {
      return mostrarEntrar('Sem conexão com a internet. Tente de novo.', email);
    }
  }

  async function criarSenha(evento) {
    evento.preventDefault();
    const formulario = evento.target;
    const email = formulario.email.value.trim().toLowerCase();
    const senha = formulario.senha.value;
    if (senha !== formulario.senha2.value) return mostrarCriarSenha('As duas senhas não são iguais.', email);
    carregando('Salvando sua senha…');
    try {
      const resposta = await fetch(`${config.enderecoDoSupabase}/functions/v1/criar-senha`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: config.chavePublica },
        body: JSON.stringify({ email, codigo: formulario.codigo.value.trim(), senha }),
      });
      const resultado = await resposta.json().catch(() => ({}));
      if (!resposta.ok) return mostrarCriarSenha(resultado.erro || 'Não foi possível salvar a senha. Tente de novo.', email);
      const { error } = await cliente.auth.signInWithPassword({ email, password: senha });
      if (error) return mostrarEntrar('Senha salva! Agora entre com ela.', email);
      return conferirAcesso();
    } catch (erro) {
      return mostrarCriarSenha('Sem conexão com a internet. Tente de novo.', email);
    }
  }

  async function sair() {
    await sincronizar.aoSair();
    try { await cliente.auth.signOut(); } catch (erro) { /* sem internet: apaga o login deste aparelho mesmo assim */ }
    localStorage.removeItem(CHAVE_ACESSO);
    localStorage.removeItem('meus-estudos-login');
    tela.hidden = false;
    document.documentElement.classList.add('com-login');
    document.querySelectorAll('dialog[open]').forEach(janela => janela.close());
    mostrarEntrar();
  }

  /* ---------- "Sua conta" nos Ajustes ---------- */
  function desenharContaNosAjustes(email) {
    const area = document.getElementById('area-conta');
    if (!area) return;
    area.closest('.secao-ajuste').hidden = false;
    area.innerHTML = `
      <p class="dica">Você está usando o app com <b>${proteger(email)}</b>.</p>
      <p class="situacao-nuvem" id="situacao-nuvem">${proteger(sincronizar.textoDaSituacao())}</p>
      <div class="linha-botoes-conta">
        <button type="button" class="botao botao-suave" data-login="sincronizar">Sincronizar agora</button>
        <button type="button" class="botao botao-suave" data-login="sair">Sair da conta</button>
      </div>`;
  }

  document.addEventListener('click', evento => {
    const botao = evento.target.closest('[data-login]');
    if (!botao) return;
    const acao = botao.dataset.login;
    if (acao === 'criar') mostrarCriarSenha('', (corpo.querySelector('[name=email]') || {}).value || '');
    if (acao === 'entrar') mostrarEntrar('', (corpo.querySelector('[name=email]') || {}).value || '');
    if (acao === 'sair') sair();
    if (acao === 'tentar') conferirAcesso();
    if (acao === 'sincronizar') sincronizar.agora(true);
  });

  // Ao voltar para o app depois de um tempo, confere de novo (pega reembolsos)
  let ultimaConferencia = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && tela.hidden && navigator.onLine && Date.now() - ultimaConferencia > 6 * 3600000) {
      ultimaConferencia = Date.now();
      conferirAcesso();
    }
  });


  /* =========================================================
     SINCRONIZAÇÃO ENTRE APARELHOS
     ---------------------------------------------------------
     Os estudos ficam salvos no aparelho (funciona sem internet)
     e uma cópia vai para a nuvem, na tabela "progresso" (uma
     linha por pessoa). Ao abrir em outro aparelho, o app puxa
     a cópia mais nova. Se dois aparelhos mudaram coisas ao mesmo
     tempo sem internet, os dois lados são juntados.
     ========================================================= */
  const sincronizar = (function () {
    const CHAVE_SYNC = 'meus-estudos-sync';
    const LISTAS = ['materias', 'sessoes', 'tarefas', 'modulos', 'questoes', 'simulados'];
    let usuario = null;      // id da pessoa logada
    let situacao = 'parado'; // parado | enviando | ok | pendente | erro
    let temporizador = null;
    let ocupado = null;      // promessa da sincronização em andamento
    let aplicandoDaNuvem = false;

    function lerEstado() {
      try { return JSON.parse(localStorage.getItem(CHAVE_SYNC)) || {}; } catch (erro) { return {}; }
    }
    function guardarEstado(estado) { localStorage.setItem(CHAVE_SYNC, JSON.stringify(estado)); }

    const temConteudo = d => d && LISTAS.some(lista => (d[lista] || []).length) || !!(d && d.prova);
    const contar = d => `${(d.materias || []).length} matérias e ${(d.sessoes || []).length} sessões`;

    // Junta duas versões: itens com o mesmo id ficam com a versão do lado mais novo
    function juntar(local, nuvem, localEhMaisNovo) {
      const novo = localEhMaisNovo ? local : nuvem;
      const velho = localEhMaisNovo ? nuvem : local;
      const resultado = { ...velho, ...novo };
      LISTAS.forEach(lista => {
        const porId = new Map();
        (velho[lista] || []).forEach(item => porId.set(item.id, item));
        (novo[lista] || []).forEach(item => {
          const antigo = porId.get(item.id);
          if (lista === 'materias' && antigo) {
            const topicos = new Map();
            (antigo.topicos || []).forEach(t => topicos.set(t.id, t));
            (item.topicos || []).forEach(t => topicos.set(t.id, t));
            porId.set(item.id, { ...item, topicos: [...topicos.values()] });
          } else porId.set(item.id, item);
        });
        resultado[lista] = [...porId.values()];
      });
      resultado.exemplo = false;
      return normalizarDados(resultado);
    }

    function mudarSituacao(nova) {
      situacao = nova;
      const campo = document.getElementById('situacao-nuvem');
      if (campo) campo.textContent = textoDaSituacao();
    }
    function textoDaSituacao() {
      if (!usuario) return '';
      if (situacao === 'enviando') return 'Sincronizando…';
      if (situacao === 'ok') return '✓ Seus estudos estão salvos na nuvem e sincronizados entre seus aparelhos.';
      if (situacao === 'pendente') return 'Sem internet: as mudanças ficam neste aparelho e vão para a nuvem quando a conexão voltar.';
      if (situacao === 'erro') return 'Não foi possível sincronizar agora. O app tenta de novo sozinho.';
      return 'Seus estudos são sincronizados entre seus aparelhos.';
    }

    // Troca os dados da tela pelos que vieram da nuvem
    function aplicar(novosDados) {
      aplicandoDaNuvem = true;
      dados = normalizarDados(novosDados);
      salvarDados();
      aplicandoDaNuvem = false;
      atualizarTudo();
    }

    async function buscarNaNuvem() {
      const { data, error } = await cliente.from('progresso').select('dados, atualizado_em').eq('usuario_id', usuario).maybeSingle();
      if (error) throw error;
      return data;
    }

    async function enviar(estado) {
      if (dados.exemplo) return true; // os dados de exemplo nunca vão para a nuvem
      const copia = JSON.parse(JSON.stringify(dados));
      const marca = lerEstado().alteradoEm || 0;
      // Se algo mudou enquanto enviava, continua pendente para ir na próxima
      const aindaPendente = () => (lerEstado().alteradoEm || 0) > marca;
      if (estado.versaoNuvem) {
        const { data, error } = await cliente.from('progresso').update({ dados: copia })
          .eq('usuario_id', usuario).eq('atualizado_em', estado.versaoNuvem).select('atualizado_em');
        if (error) throw error;
        if (!data || !data.length) return false; // outro aparelho mudou antes: precisa juntar
        guardarEstado({ usuario, versaoNuvem: data[0].atualizado_em, pendente: aindaPendente(), alteradoEm: lerEstado().alteradoEm });
        return true;
      }
      const { data, error } = await cliente.from('progresso').insert({ usuario_id: usuario, dados: copia }).select('atualizado_em').single();
      if (error) { if (error.code === '23505') return false; throw error; }
      guardarEstado({ usuario, versaoNuvem: data.atualizado_em, pendente: aindaPendente(), alteradoEm: lerEstado().alteradoEm });
      return true;
    }

    // Compara este aparelho com a nuvem e deixa os dois iguais
    async function rodar() {
      for (let tentativa = 0; tentativa < 3; tentativa++) {
        let estado = lerEstado();
        const nuvem = await buscarNaNuvem();
        const outraConta = estado.usuario !== usuario;
        const localVale = temConteudo(dados) && !dados.exemplo;

        if (!nuvem) {
          if (!localVale) { guardarEstado({ usuario, versaoNuvem: null, pendente: false }); return; }
          estado = { usuario, versaoNuvem: null, pendente: true, alteradoEm: estado.alteradoEm || Date.now() };
          if (await enviar(estado)) return; else continue;
        }

        if (outraConta) {
          // Primeira vez desta conta neste aparelho
          if (localVale && temConteudo(nuvem.dados)) {
            aplicar(juntar(dados, nuvem.dados, false));
            mostrarAviso('Juntamos os estudos deste aparelho com os da sua conta ✓');
          } else if (localVale) {
            aplicar(dados);
          } else {
            aplicar(nuvem.dados);
          }
          estado = { usuario, versaoNuvem: nuvem.atualizado_em, pendente: localVale, alteradoEm: Date.now() };
          guardarEstado(estado);
          if (!localVale) return;
          if (await enviar(estado)) return; else continue;
        }

        if (nuvem.atualizado_em === estado.versaoNuvem) {
          if (!estado.pendente) return;
          if (await enviar(estado)) return; else continue;
        }

        // A nuvem tem uma versão mais nova (mudou em outro aparelho)
        if (estado.pendente && localVale) {
          const localEhMaisNovo = (estado.alteradoEm || 0) > Date.parse(nuvem.atualizado_em);
          aplicar(juntar(dados, nuvem.dados, localEhMaisNovo));
          estado = { usuario, versaoNuvem: nuvem.atualizado_em, pendente: true, alteradoEm: estado.alteradoEm };
          guardarEstado(estado);
          if (await enviar(estado)) return; else continue;
        }
        aplicar(nuvem.dados);
        guardarEstado({ usuario, versaoNuvem: nuvem.atualizado_em, pendente: false });
        return;
      }
    }

    function agora(avisar) {
      if (!usuario) return Promise.resolve();
      if (ocupado) return ocupado;
      clearTimeout(temporizador);
      if (!navigator.onLine) { mudarSituacao(lerEstado().pendente ? 'pendente' : 'ok'); return Promise.resolve(); }
      mudarSituacao('enviando');
      ocupado = rodar()
        .then(() => {
          const pendente = lerEstado().pendente;
          mudarSituacao(pendente ? 'enviando' : 'ok');
          if (pendente) temporizador = setTimeout(() => agora(false), 2000); // mudou algo durante o envio
          else if (avisar) mostrarAviso('Sincronizado ✓');
        })
        .catch(erro => { console.warn('Sincronização:', erro); mudarSituacao(navigator.onLine ? 'erro' : 'pendente'); })
        .finally(() => { ocupado = null; });
      return ocupado;
    }

    // Chamado pelo app toda vez que algo é salvo
    window.aoSalvarDados = function () {
      if (aplicandoDaNuvem) return;
      const estado = lerEstado();
      if (usuario && estado.usuario && estado.usuario !== usuario) return; // ainda vai juntar na primeira sincronização
      guardarEstado({ ...estado, pendente: !dados.exemplo, alteradoEm: Date.now() });
      if (!usuario) return;
      clearTimeout(temporizador);
      temporizador = setTimeout(() => agora(false), 2000);
    };

    function iniciar(id) {
      usuario = id;
      window.estudosNaNuvem = true;
      if (typeof atualizarBotoesDoTopo === 'function') atualizarBotoesDoTopo();
      agora(false);
    }

    // Ao sair: manda o que falta e tira os estudos deste aparelho (eles ficam na conta)
    async function aoSair() {
      if (!usuario) return;
      try { await agora(false); } catch (erro) { /* segue */ }
      const estado = lerEstado();
      if (!estado.pendente) {
        localStorage.removeItem(CHAVE_SYNC);
        aplicandoDaNuvem = true;
        dados = criarDadosVazios();
        salvarDados();
        aplicandoDaNuvem = false;
        atualizarTudo();
      }
      usuario = null;
      situacao = 'parado';
      window.estudosNaNuvem = false;
    }

    // Volta a internet: envia o que ficou pendente. Volta para o app: puxa novidades.
    window.addEventListener('online', () => agora(false));
    let ultimaPuxada = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && usuario && Date.now() - ultimaPuxada > 15000) {
        ultimaPuxada = Date.now();
        agora(false);
      }
    });
    setInterval(() => { if (usuario && document.visibilityState === 'visible') agora(false); }, 60000);

    return { iniciar, agora, aoSair, textoDaSituacao };
  })();

  conferirAcesso();
})();
