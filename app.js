/* =========================================================
   Meus Estudos — lógica do app
   ---------------------------------------------------------
   Organização deste arquivo:
     1. Configurações (modos do pomodoro, emojis, cores)
     2. Dados: carregar e salvar no localStorage
     3. Funções de ajuda (datas, durações, avisos)
     4. Cálculos (tempo estudado, sequência, prazos)
     5. Cronômetro (pomodoro)
     6. Desenho das telas
     7. Janelas e formulários
     8. Dados de exemplo
     9. Eventos e inicialização
   ========================================================= */


/* =========================================================
   1. CONFIGURAÇÕES
   ========================================================= */

const CHAVE_DADOS = 'meus-estudos-dados';
const CHAVE_CRONOMETRO = 'meus-estudos-cronometro';
const TITULO_ORIGINAL = document.title;

// Modos do pomodoro: minutos de foco e de pausa
const MODOS_POMODORO = [
  { id: '25-5', foco: 25, pausa: 5, nome: 'Clássico' },
  { id: '50-10', foco: 50, pausa: 10, nome: 'Longo' },
  { id: '15-3', foco: 15, pausa: 3, nome: 'Curto' },
];

const EMOJIS_MATERIA = ['📐', '🧮', '🧬', '🧪', '⚛️', '🌍', '📜', '🗣️', '✍️', '📚', '💻', '🎨', '🎵', '🏛️', '🧠', '📊'];
// Cores sóbrias que funcionam no tema claro e no escuro
// Edital: cada assunto tem três etapas. Ele só fica "completo" quando as três estão marcadas.
const ETAPAS_DO_ASSUNTO = [
  { id: 'teoria', nome: 'Teoria' },
  { id: 'revisao', nome: 'Revisão' },
  { id: 'questoes', nome: 'Questões' },
];

const CORES_MATERIA = ['#5b7db1', '#4f9a86', '#c28a4e', '#9a6fb0', '#c46a6a', '#b59a3c', '#4f97b5', '#7d8796'];
// Cores antigas (versão pastel) → cores novas, para quem já tinha matérias salvas
const CORES_ANTIGAS = ['#b9a7f0', '#8fdcbf', '#f8b98f', '#f4a5c0', '#93c9f0', '#f3d27a', '#c7a6e6', '#9ad7e0'];
const CHAVE_TEMA = 'meus-estudos-tema';
const CHAVE_ULTIMO_BACKUP = 'meus-estudos-ultimo-backup';
const DIAS_PARA_LEMBRAR_BACKUP = 14;

// Tipos de estudo (para separar o tempo em teoria, revisão, questões...)
const TIPOS_ESTUDO = [
  { id: 'teoria', nome: 'Teoria' },
  { id: 'revisao', nome: 'Revisão' },
  { id: 'questoes', nome: 'Questões' },
  { id: 'videoaula', nome: 'Videoaula' },
  { id: 'leitura', nome: 'Leitura / PDF' },
];
function nomeDoTipo(id) { return (TIPOS_ESTUDO.find(tipo => tipo.id === id) || {}).nome || ''; }


// Revisão espaçada: dias depois de terminar o módulo.
// Depois da última da lista, as revisões continuam a cada INTERVALO_REVISAO_CONTINUA dias.
const DIAS_DAS_REVISOES = [1, 7, 15, 30];
const INTERVALO_REVISAO_CONTINUA = 30;


/* =========================================================
   2. DADOS (localStorage)
   ========================================================= */

function criarDadosVazios() {
  return {
    materias: [], // { id, nome, emoji, cor, metaSemanalHoras, topicos: [{ id, nome, etapas: { teoria, revisao, questoes }, feito, feitoEm }] }
    sessoes: [],  // { id, materiaId, minutos, data: 'AAAA-MM-DD', criadaEm, origem: 'cronometro' | 'manual', tipo, paginas }
    tarefas: [],  // { id, titulo, tipo, materiaId, prazo: 'AAAA-MM-DD', concluida, concluidaEm, moduloId (revisões), anotacoes: [{ id, data, conteudo, pagina, texto, criadaEm }] }
    modulos: [],  // { id, nome, materiaId, concluidoEm: 'AAAA-MM-DD', revisoesFeitas: ['AAAA-MM-DD', ...] }
    questoes: [], // { id, materiaId, moduloId (ou ''), data: 'AAAA-MM-DD', feitas, acertos }  (erros = feitas - acertos)
    metaSemanalTotalHoras: 0, // quantas horas quer estudar na semana (0 = usa a soma das matérias)
    ciclo: { itens: [], posicao: 0, inicioEm: 0, voltas: 0 }, // itens: [{ id, materiaId, minutos }]
    simulados: [], // { id, nome, data, total, acertos, criadoEm }
    prova: null,   // { nome, data: 'AAAA-MM-DD' }
  };
}

// Garante que os dados tenham todos os campos (dados antigos ou vindos de um backup)
function normalizarDados(salvo) {
    return {
      materias: (salvo.materias || []).map(materia => {
        const posicao = CORES_ANTIGAS.indexOf(materia.cor);
        return { ...materia, cor: posicao >= 0 ? CORES_MATERIA[posicao] : materia.cor, topicos: (materia.topicos || []).map(normalizarTopico) };
      }),
      sessoes: salvo.sessoes || [],
      tarefas: (salvo.tarefas || []).map(tarefa => ({ ...tarefa, anotacoes: tarefa.anotacoes || [] })),
      modulos: salvo.modulos || [],
      questoes: salvo.questoes || [],
      metaSemanalTotalHoras: Number(salvo.metaSemanalTotalHoras) || 0,
      ciclo: {
        itens: ((salvo.ciclo && salvo.ciclo.itens) || []).filter(item => (salvo.materias || []).some(m => m.id === item.materiaId)),
        posicao: (salvo.ciclo && salvo.ciclo.posicao) || 0,
        inicioEm: (salvo.ciclo && salvo.ciclo.inicioEm) || 0,
        voltas: (salvo.ciclo && salvo.ciclo.voltas) || 0,
      },
      simulados: salvo.simulados || [],
      prova: salvo.prova && salvo.prova.data ? salvo.prova : null,
      exemplo: salvo.exemplo === true, // true enquanto o app mostra os dados de exemplo
    };
}

function carregarDados() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_DADOS));
    if (!salvo) return criarDadosVazios();
    return normalizarDados(salvo);
  } catch (erro) {
    console.warn('Não foi possível ler os dados:', erro);
    return criarDadosVazios();
  }
}

function salvarDados() {
  try { localStorage.setItem(CHAVE_DADOS, JSON.stringify(dados)); }
  catch (erro) { mostrarAviso('Não foi possível salvar'); }
}

// O cronômetro fica salvo separado, para continuar mesmo se a página recarregar
function criarCronometroParado() {
  return {
    fase: 'parado',     // 'parado' | 'foco' | 'pausa'
    rodando: false,     // true = contando; false = pausado ou parado
    terminaEm: 0,       // horário (em milissegundos) em que a fase acaba, quando está rodando
    restanteMs: 0,      // quanto falta, quando está pausado
    duracaoMs: 0,       // duração total da fase atual
    materiaId: '',
    modoId: MODOS_POMODORO[0].id,
    tipo: 'teoria',     // tipo de estudo da sessão
  };
}
function carregarCronometro() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_CRONOMETRO));
    return salvo ? { ...criarCronometroParado(), ...salvo } : criarCronometroParado();
  } catch { return criarCronometroParado(); }
}
function salvarCronometro() {
  try { localStorage.setItem(CHAVE_CRONOMETRO, JSON.stringify(cronometro)); } catch {}
}

// Estado do app
let dados = carregarDados();
let cronometro = carregarCronometro();
let filtroTarefas = 'pendentes';
let materiaEmEdicao = null;
let tarefaEmEdicao = null;
let tarefaDaAnotacao = null;
let anotacaoEmEdicao = null;
let mesDoGrafico = null; // { ano, mes } do gráfico mensal (null = mês atual) // tarefa cuja janela de anotação está aberta
let moduloEmEdicao = null;
let subtelaTarefas = 'lista'; // 'lista' ou 'revisoes'
let periodoDesempenho = 'tudo'; // 'tudo', '30' ou '7' (dias)
let emojiEscolhido = EMOJIS_MATERIA[0];
let corEscolhida = CORES_MATERIA[0];


/* =========================================================
   3. FUNÇÕES DE AJUDA
   ========================================================= */

const buscar = (seletor) => document.querySelector(seletor);
const buscarTodos = (seletor) => [...document.querySelectorAll(seletor)];

function criarId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// Protege contra textos com código HTML
// Desenha um ícone do index.html. Ex.: icone('check') → <svg class="icone">...</svg>
function icone(nome, classeExtra = '') {
  return `<svg class="icone ${classeExtra}" aria-hidden="true"><use href="#i-${nome}"/></svg>`;
}

function protegerTexto(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Converte "4,5" ou "4.5" em 4.5
function textoParaNumero(texto) {
  const numero = Number(String(texto || '').trim().replace(',', '.'));
  return Number.isFinite(numero) ? numero : NaN;
}

// ----- Datas (sempre no horário local) -----
function dataParaTexto(data) {
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${mes}-${dia}`;
}
function textoParaData(texto) {
  const [ano, mes, dia] = texto.split('-').map(Number);
  return new Date(ano, mes - 1, dia);
}
function hojeTexto() { return dataParaTexto(new Date()); }
function somarDias(data, dias) {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate() + dias);
}
// Diferença em dias entre hoje e uma data (0 = hoje, 1 = amanhã, -1 = ontem)
function diasAte(textoData) {
  const hoje = textoParaData(hojeTexto());
  return Math.round((textoParaData(textoData) - hoje) / 86400000);
}
// Segunda-feira da semana atual (a semana vai de segunda a domingo)
function inicioDaSemana() {
  const hoje = textoParaData(hojeTexto());
  const diaDaSemana = (hoje.getDay() + 6) % 7; // segunda = 0 ... domingo = 6
  return somarDias(hoje, -diaDaSemana);
}
function formatarDataCurta(texto) {
  return textoParaData(texto).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
}

// ----- Durações -----
// 95 → "1h 35min" | 40 → "40 min" | 120 → "2h"
function formatarDuracao(minutosTotais) {
  const minutos = Math.round(minutosTotais);
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return resto ? `${horas}h ${resto}min` : `${horas}h`;
}
// Versão curta para o gráfico: 95 → "1h35"
function formatarDuracaoCurta(minutosTotais) {
  const minutos = Math.round(minutosTotais);
  if (minutos < 60) return `${minutos}m`;
  const resto = minutos % 60;
  return `${Math.floor(minutos / 60)}h${resto ? String(resto).padStart(2, '0') : ''}`;
}
// 1500000 ms → "25:00"
function formatarRelogio(milissegundos) {
  const segundosTotais = Math.max(0, Math.ceil(milissegundos / 1000));
  const minutos = Math.floor(segundosTotais / 60);
  const segundos = segundosTotais % 60;
  return `${String(minutos).padStart(2, '0')}:${String(segundos).padStart(2, '0')}`;
}

function buscarMateria(id) {
  return dados.materias.find(materia => materia.id === id)
    || { id: '', nome: 'Matéria removida', emoji: '❔', cor: '#8a8a8a', metaSemanalHoras: 0 };
}

// ----- Avisos -----
let temporizadorAviso;
function mostrarAviso(mensagem) {
  const aviso = buscar('#aviso');
  aviso.textContent = mensagem;
  aviso.classList.add('visivel');
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => aviso.classList.remove('visivel'), 2600);
}

function blocoVazio(nomeDoIcone, titulo, texto = '') {
  return `<div class="vazio"><div class="vazio-icone">${icone(nomeDoIcone)}</div><strong>${titulo}</strong>${texto ? `<p>${texto}</p>` : ''}</div>`;
}

// Janela de confirmação do próprio app (no lugar do confirm() do navegador).
// Devolve uma "promessa": true se a pessoa confirmou, false se cancelou.
function pedirConfirmacao(mensagem, textoDoBotao = 'Excluir') {
  return new Promise(resolver => {
    const janela = buscar('#janela-confirmacao');
    buscar('#texto-confirmacao').textContent = mensagem;
    buscar('#botao-confirmar').textContent = textoDoBotao;
    janela.returnValue = '';
    janela.addEventListener('close', () => resolver(janela.returnValue === 'sim'), { once: true });
    janela.showModal();
  });
}

// Um "plim" curto quando uma fase do pomodoro termina (se o navegador permitir som)
function tocarSom() {
  try {
    const audio = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25].forEach((atraso, indice) => {
      const oscilador = audio.createOscillator();
      const volume = audio.createGain();
      oscilador.frequency.value = indice === 0 ? 660 : 880;
      volume.gain.setValueAtTime(0.0001, audio.currentTime + atraso);
      volume.gain.exponentialRampToValueAtTime(0.2, audio.currentTime + atraso + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + atraso + 0.4);
      oscilador.connect(volume).connect(audio.destination);
      oscilador.start(audio.currentTime + atraso);
      oscilador.stop(audio.currentTime + atraso + 0.45);
    });
  } catch { /* sem som, sem problema */ }
}


/* =========================================================
   4. CÁLCULOS
   ========================================================= */

// Soma os minutos de uma lista de sessões
function somarMinutos(listaDeSessoes) {
  return listaDeSessoes.reduce((total, sessao) => total + sessao.minutos, 0);
}

function minutosNoDia(textoData) {
  return somarMinutos(dados.sessoes.filter(sessao => sessao.data === textoData));
}

function sessoesDaSemana() {
  const inicio = dataParaTexto(inicioDaSemana());
  const fim = dataParaTexto(somarDias(inicioDaSemana(), 6));
  return dados.sessoes.filter(sessao => sessao.data >= inicio && sessao.data <= fim);
}

// Soma das horas que você dividiu entre as matérias
function horasDistribuidas() {
  return dados.materias.reduce((total, materia) => total + materia.metaSemanalHoras, 0);
}

// Meta da semana = as horas do "Plano da semana" (ou, se não tiver, a soma das metas das matérias)
function metaSemanalMinutos() {
  if (dados.materias.length === 0) return 0;
  return (dados.metaSemanalTotalHoras || horasDistribuidas()) * 60;
}

// 2.5 → "2,5h" | 30 → "30h"
function formatarHoras(horas) {
  return String(Math.round(horas * 10) / 10).replace('.', ',') + 'h';
}

// Sequência: quantos dias seguidos com pelo menos uma sessão.
// Se hoje ainda não estudou, a sequência de ontem continua valendo.
function calcularSequencia() {
  const diasComEstudo = new Set(dados.sessoes.map(sessao => sessao.data));
  let dia = textoParaData(hojeTexto());
  const estudouHoje = diasComEstudo.has(dataParaTexto(dia));
  if (!estudouHoje) dia = somarDias(dia, -1);

  let sequencia = 0;
  while (diasComEstudo.has(dataParaTexto(dia))) {
    sequencia++;
    dia = somarDias(dia, -1);
  }
  return { sequencia, estudouHoje };
}

function tarefasPendentes() {
  return dados.tarefas.filter(tarefa => !tarefa.concluida);
}

/* ----- Revisões espaçadas ----- */

// Quantos dias depois do fim do módulo acontece a revisão número "indice" (0 = primeira)
// 0→1 dia, 1→7, 2→15, 3→30, 4→60, 5→90, ...
function diasDaRevisao(indice) {
  if (indice < DIAS_DAS_REVISOES.length) return DIAS_DAS_REVISOES[indice];
  const ultima = DIAS_DAS_REVISOES[DIAS_DAS_REVISOES.length - 1];
  return ultima + (indice - DIAS_DAS_REVISOES.length + 1) * INTERVALO_REVISAO_CONTINUA;
}
function nomeDaRevisao(indice) {
  const dias = diasDaRevisao(indice);
  return `Revisão de ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
}
function rotuloCurtoDaRevisao(indice) {
  return `${diasDaRevisao(indice)}d`;
}

// Próxima revisão de um módulo: qual é e em que data.
// A data conta a partir do fim do módulo; se a revisão anterior foi feita atrasada,
// a próxima fica, no mínimo, para o dia seguinte (nunca cai no passado de cara).
function proximaRevisao(modulo) {
  const indice = modulo.revisoesFeitas.length;
  let data = somarDias(textoParaData(modulo.concluidoEm), diasDaRevisao(indice));
  const ultimaFeita = modulo.revisoesFeitas[modulo.revisoesFeitas.length - 1];
  if (ultimaFeita) {
    const diaSeguinte = somarDias(textoParaData(ultimaFeita), 1);
    if (diaSeguinte > data) data = diaSeguinte;
  }
  return { indice, nome: nomeDaRevisao(indice), prazo: dataParaTexto(data) };
}

// Revisões que já chegaram no dia (hoje ou atrasadas)
function revisoesParaFazer() {
  return dados.modulos.filter(modulo => diasAte(proximaRevisao(modulo).prazo) <= 0);
}

// Texto e cor do selo de prazo
function seloDoPrazo(tarefa) {
  if (tarefa.concluida) return { texto: 'Concluída', classe: 'selo-feita' };
  const dias = diasAte(tarefa.prazo);
  if (dias < 0) return { texto: dias === -1 ? 'Atrasada (1 dia)' : `Atrasada (${-dias} dias)`, classe: 'selo-atrasada' };
  if (dias === 0) return { texto: 'Hoje', classe: 'selo-hoje' };
  if (dias === 1) return { texto: 'Amanhã', classe: 'selo-amanha' };
  if (dias <= 7) return { texto: `Em ${dias} dias`, classe: 'selo-breve' };
  return { texto: formatarDataCurta(tarefa.prazo), classe: 'selo-depois' };
}


/* =========================================================
   5. CRONÔMETRO (POMODORO)
   ---------------------------------------------------------
   Em vez de contar segundos um a um, guardamos o HORÁRIO em
   que a fase termina. Assim o tempo fica certo mesmo se a aba
   ficar em segundo plano ou a página for recarregada.
   ========================================================= */

function modoAtual() {
  return MODOS_POMODORO.find(modo => modo.id === cronometro.modoId) || MODOS_POMODORO[0];
}

// Quanto falta para a fase atual acabar
function tempoRestanteMs() {
  if (cronometro.fase === 'parado') return modoAtual().foco * 60000;
  if (cronometro.rodando) return Math.max(0, cronometro.terminaEm - Date.now());
  return cronometro.restanteMs;
}

function iniciarOuPausar() {
  if (cronometro.fase === 'parado') {
    const materiaId = buscar('#campo-materia-foco').value;
    if (!materiaId) {
      mostrarAviso('Cadastre uma matéria primeiro');
      return mostrarTela('materias');
    }
    cronometro.materiaId = materiaId;
    comecarFase('foco', Date.now());
  } else if (cronometro.rodando) {
    // Pausar
    cronometro.restanteMs = cronometro.terminaEm - Date.now();
    cronometro.rodando = false;
  } else {
    // Continuar
    cronometro.terminaEm = Date.now() + cronometro.restanteMs;
    cronometro.rodando = true;
  }
  salvarCronometro();
  atualizarCronometroNaTela();
}

function comecarFase(fase, momentoDeInicio) {
  const minutos = fase === 'foco' ? modoAtual().foco : modoAtual().pausa;
  cronometro.fase = fase;
  cronometro.duracaoMs = minutos * 60000;
  cronometro.terminaEm = momentoDeInicio + cronometro.duracaoMs;
  cronometro.rodando = true;
}

// Registra uma sessão de estudo
function registrarSessao(materiaId, minutos, data, origem, extras = {}) {
  dados.sessoes.push({ id: criarId(), materiaId, minutos, data, criadaEm: Date.now(), origem, ...extras });
  salvarDados();
}

// Chamado várias vezes por segundo: verifica se a fase acabou
function verificarCronometro() {
  let mudouAlgo = false;

  // "while" porque, se a aba ficou fechada muito tempo, o foco E a pausa podem ter acabado
  while (cronometro.rodando && Date.now() >= cronometro.terminaEm) {
    const momentoDoFim = cronometro.terminaEm;
    if (cronometro.fase === 'foco') {
      registrarSessao(cronometro.materiaId, modoAtual().foco, dataParaTexto(new Date(momentoDoFim)), 'cronometro', { tipo: cronometro.tipo });
      comecarFase('pausa', momentoDoFim);
      mostrarAviso(`Sessão de ${modoAtual().foco} min salva! Hora da pausa`);
      notificar('Foco concluído ✓', `${modoAtual().foco} min de ${buscarMateria(cronometro.materiaId).nome} salvos. Hora da pausa!`);
    } else {
      cronometro = { ...criarCronometroParado(), materiaId: cronometro.materiaId, modoId: cronometro.modoId, tipo: cronometro.tipo };
      mostrarAviso('Pausa encerrada! Bora para mais um ciclo?');
      notificar('Pausa encerrada', 'Bora para mais um ciclo de foco?');
    }
    mudouAlgo = true;
  }

  if (mudouAlgo) {
    tocarAlarme();
    salvarCronometro();
    atualizarTudo();
  } else {
    atualizarCronometroNaTela();
  }
}

// Termina antes da hora e salva o tempo já estudado
function finalizarAgora() {
  if (cronometro.fase === 'pausa') {
    cronometro = { ...criarCronometroParado(), materiaId: cronometro.materiaId, modoId: cronometro.modoId, tipo: cronometro.tipo };
    salvarCronometro();
    atualizarTudo();
    return mostrarAviso('Pausa encerrada');
  }
  if (cronometro.fase !== 'foco') return;

  const minutosEstudados = Math.round((cronometro.duracaoMs - tempoRestanteMs()) / 60000);
  if (minutosEstudados >= 1) {
    registrarSessao(cronometro.materiaId, minutosEstudados, hojeTexto(), 'cronometro', { tipo: cronometro.tipo });
    mostrarAviso(`${formatarDuracao(minutosEstudados)} de estudo salvos ✓`);
  } else {
    mostrarAviso('Menos de 1 minuto: nada foi salvo');
  }
  cronometro = { ...criarCronometroParado(), materiaId: cronometro.materiaId, modoId: cronometro.modoId, tipo: cronometro.tipo };
  salvarCronometro();
  atualizarTudo();
}

async function zerarCronometro() {
  if (cronometro.fase === 'parado') return;
  const passouMaisDeUmMinuto = cronometro.fase === 'foco' && cronometro.duracaoMs - tempoRestanteMs() > 60000;
  if (passouMaisDeUmMinuto && !(await pedirConfirmacao('Zerar o cronômetro sem salvar o tempo estudado?', 'Zerar'))) return;
  cronometro = { ...criarCronometroParado(), materiaId: cronometro.materiaId, modoId: cronometro.modoId, tipo: cronometro.tipo };
  salvarCronometro();
  atualizarCronometroNaTela();
  mostrarAviso('Cronômetro zerado');
}

// Atualiza o círculo, os botões e o título da aba
function atualizarCronometroNaTela() {
  const restante = tempoRestanteMs();
  const parado = cronometro.fase === 'parado';
  const duracao = parado ? modoAtual().foco * 60000 : cronometro.duracaoMs;
  const fracaoConcluida = parado ? 0 : 1 - restante / duracao;

  // Círculo de progresso
  const circulo = buscar('#circulo-progresso');
  const circunferencia = 2 * Math.PI * 112;
  circulo.style.strokeDasharray = circunferencia;
  circulo.style.strokeDashoffset = circunferencia * (1 - fracaoConcluida);
  buscar('.relogio').classList.toggle('pausa', cronometro.fase === 'pausa');

  // Textos
  const relogio = formatarRelogio(restante);
  buscar('#tempo-foco').textContent = relogio;
  const nomesDasFases = { parado: 'Pronto para focar', foco: 'Foco', pausa: 'Pausa' };
  buscar('#fase-foco').textContent = nomesDasFases[cronometro.fase] + (!parado && !cronometro.rodando ? ' (pausado)' : '');
  const materia = buscarMateria(parado ? buscar('#campo-materia-foco').value : cronometro.materiaId);
  buscar('#materia-em-foco').textContent = materia.id ? `${materia.emoji} ${materia.nome}` : '';

  // Botões
  buscar('#botao-iniciar').innerHTML = parado ? `${icone('play', 'preenchido')} Iniciar`
    : cronometro.rodando ? `${icone('pausa')} Pausar` : `${icone('play', 'preenchido')} Continuar`;
  buscar('#botao-zerar').disabled = parado;
  buscar('#botao-finalizar').disabled = parado;
  buscar('#botao-finalizar').innerHTML = cronometro.fase === 'pausa' ? `${icone('pular')} Pular` : `${icone('check')} Finalizar`;
  buscar('#campo-materia-foco').disabled = !parado;
  buscar('#campo-tipo-foco').disabled = !parado;
  buscar('#campo-tipo-foco').value = cronometro.tipo || 'teoria';
  buscarTodos('.modo').forEach(botao => { botao.disabled = !parado; });

  const dicas = {
    parado: `Ao terminar os ${modoAtual().foco} min, a sessão é salva sozinha e começa uma pausa de ${modoAtual().pausa} min.`,
    foco: '“Finalizar” salva o tempo estudado até agora. “Zerar” descarta.',
    pausa: 'Levante, beba água e descanse os olhos.',
  };
  buscar('#dica-foco').textContent = dicas[cronometro.fase];

  // Título da aba do navegador mostra o tempo restante
  if (parado) {
    document.title = TITULO_ORIGINAL;
  } else {
    const iconeDoTitulo = cronometro.fase === 'foco' ? '⏱️' : '☕';
    const situacao = cronometro.rodando ? '' : ' (pausado)';
    document.title = `${iconeDoTitulo} ${relogio}${situacao} · ${cronometro.fase === 'foco' ? 'Foco' : 'Pausa'} — ${TITULO_ORIGINAL}`;
  }

  // Faixa na visão geral
  const faixa = buscar('#aviso-cronometro');
  faixa.hidden = parado;
  if (!parado) faixa.textContent = `${cronometro.fase === 'foco' ? 'Focando em' : 'Pausa depois de'} ${materia.nome} · ${relogio}${cronometro.rodando ? '' : ' (pausado)'} →`;
}


/* =========================================================
   6. DESENHO DAS TELAS
   ========================================================= */

function temAlgumDado() {
  return dados.materias.length + dados.sessoes.length + dados.tarefas.length + dados.modulos.length + dados.questoes.length
    + dados.simulados.length + (dados.prova ? 1 : 0) > 0;
}

// Mostra "Dados de exemplo" quando o app está vazio e "Começar do zero" quando já tem algo salvo
function atualizarBotoesDoTopo() {
  buscar('#botao-exemplo').hidden = temAlgumDado();
  buscar('#botao-comecar-do-zero').hidden = !temAlgumDado();
  buscar('#faixa-exemplo').hidden = !dados.exemplo;
  buscar('#ponto-backup').hidden = !precisaDeBackup();
}

async function comecarDoZero() {
  const mensagem = dados.exemplo
    ? 'Apagar os dados de exemplo? O app fica vazio para você cadastrar as suas matérias, tarefas e questões.'
    : 'Apagar TUDO (matérias, sessões, tarefas, revisões e questões) e começar do zero? Isso não pode ser desfeito.';
  if (!(await pedirConfirmacao(mensagem, 'Apagar tudo'))) return;
  dados = criarDadosVazios();
  cronometro = criarCronometroParado();
  salvarDados();
  salvarCronometro();
  atualizarTudo();
  buscar('#janela-ajustes').close();
  mostrarTela('materias');
  mostrarAviso('Tudo limpo! Comece cadastrando suas matérias');
}

/* ---------- Tema claro / escuro ---------- */
function aplicarTema(tema) {
  document.documentElement.dataset.tema = tema;
  const escuro = tema === 'escuro';
  const botao = buscar('#botao-tema');
  botao.innerHTML = icone(escuro ? 'sol' : 'lua');
  botao.setAttribute('aria-label', escuro ? 'Mudar para o tema claro' : 'Mudar para o tema escuro');
  buscarTodos('[data-escolher-tema]').forEach(opcao => opcao.classList.toggle('ativo', opcao.dataset.escolherTema === tema));
  // Cor da barra do navegador no celular
  document.querySelector('meta[name="theme-color"]').setAttribute('content', escuro ? '#111214' : '#f5f4f0');
}

function escolherTema(tema) {
  try { localStorage.setItem(CHAVE_TEMA, tema); } catch {}
  aplicarTema(tema);
}
function alternarTema() {
  escolherTema(document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro');
}

/* ---------- Backup (salvar e restaurar os dados num arquivo) ---------- */
function diasDesdeUltimoBackup() {
  const ultimo = Number(localStorage.getItem(CHAVE_ULTIMO_BACKUP));
  return ultimo ? Math.floor((Date.now() - ultimo) / 86400000) : null;
}

// O backup é recomendado quando há dados seus (não de exemplo) e faz tempo que não salva
function precisaDeBackup() {
  if (!temAlgumDado() || dados.exemplo) return false;
  const dias = diasDesdeUltimoBackup();
  return dias === null || dias >= DIAS_PARA_LEMBRAR_BACKUP;
}

function desenharAjustes() {
  const texto = buscar('#texto-ultimo-backup');
  const dias = diasDesdeUltimoBackup();
  if (dias === null) texto.textContent = 'Você ainda não fez nenhum backup.';
  else if (dias === 0) texto.textContent = 'Último backup: hoje ✓';
  else texto.textContent = `Último backup: há ${dias} ${dias === 1 ? 'dia' : 'dias'}${dias >= DIAS_PARA_LEMBRAR_BACKUP ? ' — vale fazer um novo' : ''}`;
  texto.classList.toggle('atrasado', precisaDeBackup());
  buscar('#botao-exportar').disabled = !temAlgumDado();
  desenharAreaInstalar();
  desenharAreaAtualizar();
  desenharAreaNotificacoes();
}

function abrirAjustes() {
  desenharAjustes();
  buscar('#janela-ajustes').showModal();
}

// Quando o app está aberto pelo link do Claude, o arquivo é salvo pela permissão do próprio Claude.
// Em qualquer outro lugar (site, arquivo), "window.claude" não existe e o download é o normal.
let downloadsDoClaude = null;
if (window.claude && typeof window.claude.use === 'function') {
  downloadsDoClaude = window.claude.use('downloads').catch(() => null);
}

async function exportarBackup() {
  const pacote = { app: 'meus-estudos', versao: 1, exportadoEm: new Date().toISOString(), dados };
  const nomeDoArquivo = `meus-estudos-backup-${hojeTexto()}.json`;
  const conteudo = JSON.stringify(pacote, null, 2);
  const arquivo = new File([conteudo], nomeDoArquivo, { type: 'application/json' });

  // No celular, abre o menu "Compartilhar" (salvar no Drive, mandar no WhatsApp/e-mail...)
  const ehCelular = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const salvarPeloClaude = downloadsDoClaude ? await downloadsDoClaude : null;
  try {
    if (salvarPeloClaude) {
      await salvarPeloClaude.save({ filename: nomeDoArquivo, data: conteudo });
    } else if (ehCelular && navigator.canShare && navigator.canShare({ files: [arquivo] })) {
      await navigator.share({ files: [arquivo], title: 'Backup — Meus Estudos' });
    } else {
      // No computador, baixa o arquivo
      const endereco = URL.createObjectURL(arquivo);
      const link = document.createElement('a');
      link.href = endereco;
      link.download = nomeDoArquivo;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(endereco), 2000);
    }
  } catch (erro) {
    if (erro && (erro.name === 'AbortError' || erro.code === 'declined')) return; // a pessoa desistiu de salvar
    mostrarAviso('Não foi possível salvar o backup');
    return;
  }
  localStorage.setItem(CHAVE_ULTIMO_BACKUP, String(Date.now()));
  atualizarBotoesDoTopo();
  desenharAjustes();
  mostrarAviso('Backup salvo ✓');
}

async function importarBackup(evento) {
  const arquivo = evento.target.files[0];
  evento.target.value = ''; // permite escolher o mesmo arquivo de novo depois
  if (!arquivo) return;

  let pacote;
  try {
    pacote = JSON.parse(await arquivo.text());
  } catch {
    return mostrarAviso('Esse arquivo não é um backup válido');
  }
  if (!pacote || pacote.app !== 'meus-estudos' || !pacote.dados || !Array.isArray(pacote.dados.materias)) {
    return mostrarAviso('Esse arquivo não é um backup do Meus Estudos');
  }

  const recuperado = normalizarDados(pacote.dados);
  const quando = pacote.exportadoEm
    ? new Date(pacote.exportadoEm).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
    : 'data desconhecida';
  const contar = (quantidade, singular, plural) => `${quantidade} ${quantidade === 1 ? singular : plural}`;
  const resumo = `${contar(recuperado.materias.length, 'matéria', 'matérias')}, ${contar(recuperado.sessoes.length, 'sessão', 'sessões')} e ${contar(recuperado.tarefas.length, 'tarefa', 'tarefas')}`;
  const mensagem = `Restaurar o backup de ${quando} (${resumo})? Os dados que estão agora no app serão substituídos.`;
  if (!(await pedirConfirmacao(mensagem, 'Restaurar'))) return;

  dados = recuperado;
  salvarDados();
  atualizarTudo();
  desenharAjustes();
  mostrarAviso('Backup restaurado ✓');
}

/* ---------- Instalar o app e funcionar offline ---------- */
let pedidoDeInstalacao = null; // guardado pelo navegador quando o app pode ser instalado

function estaInstalado() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function desenharAreaInstalar() {
  const area = buscar('#area-instalar');
  const ehIphone = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const ehSite = location.protocol === 'https:' || location.hostname === 'localhost';

  if (estaInstalado()) {
    area.innerHTML = `<p class="instalado">${icone('check')} O app já está instalado neste aparelho.</p>`;
  } else if (pedidoDeInstalacao) {
    area.innerHTML = `
      <p class="dica">Instale para abrir direto pelo ícone, em tela cheia e sem internet.</p>
      <button type="button" class="botao botao-principal largura-total" data-acao="instalar">${icone('baixar')} Instalar app</button>`;
  } else if (!ehSite) {
    area.innerHTML = '<p class="dica sem-margem">A instalação fica disponível quando o app é aberto pelo endereço do site (o link que você recebeu na compra).</p>';
  } else if (ehIphone) {
    area.innerHTML = `
      <ol class="passos-instalar">
        <li>Abra este endereço no <b>Safari</b>.</li>
        <li>Toque em <b>Compartilhar</b> (o quadrado com a seta para cima).</li>
        <li>Escolha <b>Adicionar à Tela de Início</b> e toque em <b>Adicionar</b>.</li>
      </ol>`;
  } else {
    area.innerHTML = `
      <ul class="passos-instalar">
        <li><b>Android (Chrome):</b> toque no menu <b>⋮</b> e escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</li>
        <li><b>Computador (Chrome ou Edge):</b> clique no ícone de instalar no fim da barra de endereço.</li>
      </ul>`;
  }
}

window.addEventListener('beforeinstallprompt', evento => {
  evento.preventDefault();
  pedidoDeInstalacao = evento;
  desenharAreaInstalar();
});
window.addEventListener('appinstalled', () => {
  pedidoDeInstalacao = null;
  desenharAreaInstalar();
  mostrarAviso('App instalado ✓');
});

async function instalarApp() {
  if (!pedidoDeInstalacao) return;
  pedidoDeInstalacao.prompt();
  await pedidoDeInstalacao.userChoice;
  pedidoDeInstalacao = null;
  desenharAreaInstalar();
}

/* ---------- Atualizações do app ----------
   Quando sai uma versão nova, o service worker baixa ela em segundo plano e
   o app mostra "Nova versão disponível — Atualizar". Ao tocar, troca na hora.
   IMPORTANTE: ao lançar uma versão, aumente este número, a VERSAO do sw.js e o ?v= no index.html. */
const VERSAO_DO_APP = 8;
let registroDoServiceWorker = null;
let atualizacaoPronta = false;
let pediuParaAtualizar = false;
let procurandoAtualizacao = false;

function avisarQueTemAtualizacao() {
  atualizacaoPronta = true;
  buscar('#barra-atualizacao').hidden = false;
  if (buscar('#janela-ajustes').open) desenharAreaAtualizar();
}

function acompanharAtualizacoes(registro) {
  registroDoServiceWorker = registro;
  // Já tem uma versão nova baixada, esperando
  if (registro.waiting && navigator.serviceWorker.controller) avisarQueTemAtualizacao();
  // Uma versão nova começou a ser baixada agora
  registro.addEventListener('updatefound', () => {
    const nova = registro.installing;
    if (!nova) return;
    nova.addEventListener('statechange', () => {
      if (nova.state === 'installed' && navigator.serviceWorker.controller) avisarQueTemAtualizacao();
    });
  });
}

function atualizarApp() {
  const nova = registroDoServiceWorker && registroDoServiceWorker.waiting;
  buscar('#barra-atualizacao').hidden = true;
  if (!nova) return location.reload();
  pediuParaAtualizar = true;
  mostrarAviso('Atualizando…');
  nova.postMessage('atualizar'); // a página recarrega sozinha quando a troca termina
}

// Espera a versão que está sendo baixada terminar (ou desistir depois de alguns segundos)
function esperarDownloadDaVersao(registro) {
  const baixando = registro.installing;
  if (!baixando) return Promise.resolve();
  return new Promise(resolver => {
    const terminou = () => { if (baixando.state !== 'installing') resolver(); };
    baixando.addEventListener('statechange', terminou);
    setTimeout(resolver, 15000);
  });
}

async function procurarAtualizacao() {
  if (!registroDoServiceWorker || procurandoAtualizacao) return;
  procurandoAtualizacao = true;
  desenharAreaAtualizar();
  try {
    await registroDoServiceWorker.update();
    await esperarDownloadDaVersao(registroDoServiceWorker);
  } catch (erro) {
    procurandoAtualizacao = false;
    desenharAreaAtualizar();
    return mostrarAviso('Sem internet. Tente de novo mais tarde.');
  }
  procurandoAtualizacao = false;
  if (registroDoServiceWorker.waiting && navigator.serviceWorker.controller) avisarQueTemAtualizacao();
  else mostrarAviso('Você já está com a versão mais nova ✓');
  desenharAreaAtualizar();
}

function desenharAreaAtualizar() {
  const area = buscar('#area-atualizar');
  const versao = `<p class="versao-app">Versão instalada: <b>${VERSAO_DO_APP}</b></p>`;
  if (!registroDoServiceWorker) {
    area.innerHTML = versao + '<p class="dica sem-margem">As atualizações chegam sozinhas quando o app é aberto pelo endereço do site.</p>';
  } else if (atualizacaoPronta) {
    area.innerHTML = versao + `
      <p class="dica">Tem uma versão nova pronta. Seus dados continuam todos salvos.</p>
      <button type="button" class="botao botao-principal largura-total" data-acao="atualizar-app">${icone('brilho')} Atualizar agora</button>`;
  } else {
    area.innerHTML = versao + `
      <button type="button" class="botao botao-suave largura-total" data-acao="procurar-atualizacao" ${procurandoAtualizacao ? 'disabled' : ''}>
        ${icone('repetir')} ${procurandoAtualizacao ? 'Procurando…' : 'Procurar atualização'}</button>`;
  }
}

// O service worker guarda o app no aparelho para abrir sem internet (só funciona num site https)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then(acompanharAtualizacoes).catch(() => {});
  });
  // Quando a versão nova assume, recarrega a página para mostrar ela
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (pediuParaAtualizar) location.reload();
  });
  // Ao voltar para o app, confere se saiu versão nova
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && registroDoServiceWorker) registroDoServiceWorker.update().catch(() => {});
  });
}

function atualizarTudo() {
  atualizarBotoesDoTopo();
  preencherSeletoresDeMateria();
  desenharVisaoGeral();
  desenharFoco();
  desenharPlanoSemana();
  desenharMaterias();
  desenharTarefas();
  desenharRevisoes();
  desenharDesempenho();
  desenharCartaoProva();
  desenharCicloNaVisaoGeral();
  desenharCiclo();
  desenharEdital();
  desenharSimulados();
  desenharTempo();
  desenharCalendarioDoMes();
}

function mostrarTela(nomeDaTela) {
  buscarTodos('.tela').forEach(tela => tela.classList.toggle('ativa', tela.id === 'tela-' + nomeDaTela));
  buscarTodos('.aba').forEach(aba => aba.classList.toggle('ativa', aba.dataset.tela === nomeDaTela));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Preenche as listas de matérias dos formulários
function preencherSeletoresDeMateria() {
  const opcoes = dados.materias.length
    ? dados.materias.map(materia => `<option value="${materia.id}">${materia.emoji} ${protegerTexto(materia.nome)}</option>`).join('')
    : '<option value="">Cadastre uma matéria primeiro</option>';

  ['#campo-materia-foco', '#campo-materia-manual', '#campo-materia-tarefa', '#campo-materia-modulo', '#campo-materia-questoes'].forEach(seletor => {
    const campo = buscar(seletor);
    const valorAnterior = campo.value;
    campo.innerHTML = opcoes;
    if (dados.materias.some(materia => materia.id === valorAnterior)) campo.value = valorAnterior;
  });
  // O cronômetro lembra a última matéria usada
  if (dados.materias.some(materia => materia.id === cronometro.materiaId)) {
    buscar('#campo-materia-foco').value = cronometro.materiaId;
  }
}

/* ---------- 6.1 Visão geral ---------- */
function desenharVisaoGeral() {
  const appVazio = dados.materias.length === 0 && dados.sessoes.length === 0 && dados.tarefas.length === 0;
  buscar('#boas-vindas').hidden = !appVazio;
  buscar('#linha-prova-ciclo').hidden = appVazio;

  // Hoje
  const minutosHoje = minutosNoDia(hojeTexto());
  const metaDiaria = metaSemanalMinutos() / 7;
  buscar('#numero-hoje').textContent = formatarDuracao(minutosHoje);
  buscar('#detalhe-hoje').textContent = metaDiaria > 0 ? `meta do dia: ${formatarDuracao(metaDiaria)}` : 'estudado hoje';

  // Sequência
  const { sequencia, estudouHoje } = calcularSequencia();
  buscar('#numero-sequencia').textContent = `${sequencia} ${sequencia === 1 ? 'dia' : 'dias'}`;
  buscar('#detalhe-sequencia').textContent = sequencia === 0 ? 'comece hoje!' : estudouHoje ? 'seguidos, contando hoje' : 'estude hoje para manter';

  // Pendências
  // Pendências = tarefas não concluídas + revisões que já chegaram no dia
  const pendentes = tarefasPendentes();
  const revisoes = revisoesParaFazer();
  const total = pendentes.length + revisoes.length;
  const atrasadas = pendentes.filter(tarefa => diasAte(tarefa.prazo) < 0).length
    + revisoes.filter(modulo => diasAte(proximaRevisao(modulo).prazo) < 0).length;
  buscar('#numero-pendencias').textContent = total;
  const partes = [];
  if (revisoes.length) partes.push(`${revisoes.length} ${revisoes.length === 1 ? 'revisão' : 'revisões'}`);
  if (atrasadas) partes.push(`${atrasadas} atrasada${atrasadas > 1 ? 's' : ''}`);
  buscar('#detalhe-pendencias').textContent = partes.length ? partes.join(' · ') : total ? 'nenhuma atrasada' : 'tudo em dia';

  desenharProgressoDaSemana();
  desenharGraficoSeteDias();
  desenharGraficoDoMes();
  desenharMateriasNaSemana();
  desenharProximosPrazos();
}

function desenharProgressoDaSemana() {
  const inicio = inicioDaSemana();
  buscar('#texto-semana').textContent = `${formatarDataCurta(dataParaTexto(inicio))} a ${formatarDataCurta(dataParaTexto(somarDias(inicio, 6)))}`;

  const caixa = buscar('#progresso-semana');
  const estudado = somarMinutos(sessoesDaSemana());
  const meta = metaSemanalMinutos();

  if (meta === 0) {
    caixa.innerHTML = blocoVazio('alvo', 'Nada por aqui ainda', 'Cadastre matérias com uma meta semanal de horas para acompanhar seu progresso.');
    return;
  }
  const porcentagem = Math.min((estudado / meta) * 100, 100);
  const falta = Math.max(meta - estudado, 0);
  caixa.innerHTML = `
    <div class="barra grossa ${estudado >= meta ? 'completa' : ''}"><i style="width:${porcentagem}%"></i></div>
    <div class="numeros-barra">
      <span><b>${formatarDuracao(estudado)}</b> de ${formatarDuracao(meta)} (${Math.round((estudado / meta) * 100)}%)</span>
      <span>${falta > 0 ? `faltam <b>${formatarDuracao(falta)}</b>` : '<b>Meta batida</b>'}</span>
    </div>`;
}

// Gráfico de barras dos últimos 7 dias (SVG puro)
function desenharGraficoSeteDias() {
  const caixa = buscar('#grafico-sete-dias');
  const hoje = textoParaData(hojeTexto());
  const dias = [];
  for (let diasAtras = 6; diasAtras >= 0; diasAtras--) {
    const dia = somarDias(hoje, -diasAtras);
    dias.push({ dia, minutos: minutosNoDia(dataParaTexto(dia)), ehHoje: diasAtras === 0 });
  }
  const metaDiaria = metaSemanalMinutos() / 7;
  const maiorValor = Math.max(...dias.map(d => d.minutos), metaDiaria);

  if (dias.every(d => d.minutos === 0)) {
    caixa.innerHTML = blocoVazio('grafico', 'Nada por aqui ainda', 'Nenhuma sessão nos últimos 7 dias. Que tal começar um foco agora?');
    return;
  }

  // Medidas do desenho
  const largura = 340, altura = 200, margemTopo = 22, margemBaixo = 26, margemLados = 8;
  const alturaUtil = altura - margemTopo - margemBaixo;
  const espacoPorDia = (largura - margemLados * 2) / 7;
  const larguraBarra = Math.min(30, espacoPorDia * 0.56);
  const base = margemTopo + alturaUtil;

  const barras = dias.map((item, posicao) => {
    const centro = margemLados + espacoPorDia * posicao + espacoPorDia / 2;
    const alturaBarra = maiorValor ? (item.minutos / maiorValor) * alturaUtil : 0;
    const nomeDia = item.ehHoje ? 'hoje' : item.dia.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
    const cor = item.minutos >= metaDiaria && metaDiaria > 0 ? 'var(--grafico-meta-batida)' : 'var(--grafico-barra)';
    return `
      <rect x="${centro - larguraBarra / 2}" y="${base - alturaBarra}" width="${larguraBarra}" height="${Math.max(alturaBarra, item.minutos ? 3 : 0)}" rx="6" style="fill:${cor}">
        <title>${nomeDia}: ${formatarDuracao(item.minutos)}</title></rect>
      ${item.minutos ? `<text x="${centro}" y="${base - alturaBarra - 6}" text-anchor="middle" class="rotulo-valor">${formatarDuracaoCurta(item.minutos)}</text>` : ''}
      <text x="${centro}" y="${altura - 8}" text-anchor="middle" class="${item.ehHoje ? 'rotulo-hoje' : ''}">${nomeDia}</text>`;
  }).join('');

  const linhaMeta = metaDiaria > 0
    ? `<line x1="${margemLados}" x2="${largura - margemLados}" y1="${base - (metaDiaria / maiorValor) * alturaUtil}" y2="${base - (metaDiaria / maiorValor) * alturaUtil}" style="stroke:var(--alerta)" stroke-width="1.5" stroke-dasharray="5 4" opacity=".8"/>`
    : '';

  caixa.innerHTML = `
    <div class="grafico">
      <svg viewBox="0 0 ${largura} ${altura}" role="img" aria-label="Tempo estudado nos últimos 7 dias">
        <line x1="${margemLados}" x2="${largura - margemLados}" y1="${base}" y2="${base}" style="stroke:var(--cor-borda)"/>
        ${barras}${linhaMeta}
      </svg>
    </div>
    ${metaDiaria > 0 ? `<div class="legenda-grafico"><span><i class="traco-meta"></i>meta do dia (${formatarDuracao(metaDiaria)})</span></div>` : ''}`;
}

// Gráfico de linha do mês: um ponto por dia, sobe e desce conforme o tempo estudado
function desenharGraficoDoMes() {
  const hoje = textoParaData(hojeTexto());
  if (!mesDoGrafico) mesDoGrafico = { ano: hoje.getFullYear(), mes: hoje.getMonth() };
  const { ano, mes } = mesDoGrafico;
  const ehMesAtual = ano === hoje.getFullYear() && mes === hoje.getMonth();
  const nomeMes = new Date(ano, mes, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  buscar('#nome-do-mes').textContent = nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1);
  buscar('#botao-mes-seguinte').disabled = ehMesAtual;

  const caixa = buscar('#grafico-mes');
  const totalDeDias = new Date(ano, mes + 1, 0).getDate();
  // No mês atual, a linha vai só até hoje
  const ultimoDia = ehMesAtual ? hoje.getDate() : totalDeDias;
  const dias = [];
  for (let dia = 1; dia <= ultimoDia; dia++) {
    dias.push({ dia, minutos: minutosNoDia(dataParaTexto(new Date(ano, mes, dia))) });
  }
  const totalMinutos = dias.reduce((soma, d) => soma + d.minutos, 0);
  if (totalMinutos === 0) {
    caixa.innerHTML = blocoVazio('tendencia', 'Nada por aqui ainda',
      ehMesAtual ? 'Quando você registrar sessões de estudo, a linha do mês aparece aqui.' : 'Nenhuma sessão registrada neste mês.');
    return;
  }

  const metaDiaria = metaSemanalMinutos() / 7;
  const diasEstudados = dias.filter(d => d.minutos > 0).length;
  const diasNaMeta = metaDiaria > 0 ? dias.filter(d => d.minutos >= metaDiaria).length : 0;
  const melhor = dias.reduce((a, b) => (b.minutos > a.minutos ? b : a));
  const media = totalMinutos / dias.length;

  // Medidas do desenho
  // No celular o desenho é mais estreito, para as letras não ficarem minúsculas
  const largura = window.innerWidth < 600 ? 380 : 680, altura = 230, margemEsquerda = 36, margemDireita = 12, margemTopo = 16, margemBaixo = 26;
  const larguraUtil = largura - margemEsquerda - margemDireita;
  const alturaUtil = altura - margemTopo - margemBaixo;
  const base = margemTopo + alturaUtil;
  // Escala em horas cheias (1h, 2h, 3h...) para as linhas de fundo
  const horasNecessarias = Math.max(1, Math.ceil(Math.max(melhor.minutos, metaDiaria) / 60));
  const passoHoras = horasNecessarias <= 4 ? 1 : Math.ceil(horasNecessarias / 4);
  const maiorHoras = Math.ceil(horasNecessarias / passoHoras) * passoHoras; // a última linha sempre fica acima de tudo
  const maiorValor = maiorHoras * 60;
  const posicaoX = dia => margemEsquerda + ((dia - 1) / Math.max(totalDeDias - 1, 1)) * larguraUtil;
  const posicaoY = minutos => base - (minutos / maiorValor) * alturaUtil;

  let linhasDeFundo = '';
  for (let horas = 0; horas <= maiorHoras; horas += passoHoras) {
    const y = posicaoY(horas * 60);
    linhasDeFundo += `<line x1="${margemEsquerda}" x2="${largura - margemDireita}" y1="${y}" y2="${y}" style="stroke:var(--cor-borda)"/>
      <text x="${margemEsquerda - 8}" y="${y + 4}" text-anchor="end">${horas}h</text>`;
  }
  const rotulosDias = [1, 5, 10, 15, 20, 25, totalDeDias].filter((d, i, lista) => lista.indexOf(d) === i && (d === totalDeDias || totalDeDias - d >= 3))
    .map(dia => `<text x="${posicaoX(dia)}" y="${altura - 6}" text-anchor="middle" class="${ehMesAtual && dia === hoje.getDate() ? 'rotulo-hoje' : ''}">${dia}</text>`).join('');

  const pontos = dias.map(d => `${posicaoX(d.dia).toFixed(1)},${posicaoY(d.minutos).toFixed(1)}`);
  const area = `M${posicaoX(1)},${base} L${pontos.join(' L')} L${posicaoX(ultimoDia)},${base} Z`;
  const bolinhas = dias.map(d => {
    const naMeta = metaDiaria > 0 && d.minutos >= metaDiaria;
    const dataTexto = new Date(ano, mes, d.dia).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
    return `<circle cx="${posicaoX(d.dia)}" cy="${posicaoY(d.minutos)}" r="${d.minutos ? 4 : 2.5}"
      style="fill:${d.minutos === 0 ? 'var(--grafico-vazio)' : naMeta ? 'var(--grafico-meta-batida)' : 'var(--cor-cartao)'};stroke:${d.minutos === 0 ? 'none' : naMeta ? 'var(--grafico-meta-batida)' : 'var(--primaria)'}" stroke-width="2">
      <title>${dataTexto}: ${d.minutos ? formatarDuracao(d.minutos) : 'sem estudo'}</title></circle>`;
  }).join('');
  const linhaMeta = metaDiaria > 0
    ? `<line x1="${margemEsquerda}" x2="${largura - margemDireita}" y1="${posicaoY(metaDiaria)}" y2="${posicaoY(metaDiaria)}" style="stroke:var(--alerta)" stroke-width="1.5" stroke-dasharray="6 5" opacity=".8"/>`
    : '';

  caixa.innerHTML = `
    <div class="resumo-mes">
      <div><small>Total no mês</small><strong>${formatarDuracao(totalMinutos)}</strong></div>
      <div><small>Média por dia</small><strong>${formatarDuracao(media)}</strong></div>
      <div><small>Dias estudados</small><strong>${diasEstudados} de ${dias.length}</strong></div>
      <div><small>Melhor dia</small><strong>${formatarDuracaoCurta(melhor.minutos)} <span>(dia ${melhor.dia})</span></strong></div>
    </div>
    <div class="grafico grafico-mes">
      <svg viewBox="0 0 ${largura} ${altura}" role="img" aria-label="Tempo estudado por dia em ${nomeMes}">
        <defs><linearGradient id="degrade-mes" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style="stop-color:var(--primaria)" stop-opacity=".18"/><stop offset="1" style="stop-color:var(--primaria)" stop-opacity="0"/>
        </linearGradient></defs>
        ${linhasDeFundo}
        <path d="${area}" fill="url(#degrade-mes)"/>
        <polyline points="${pontos.join(' ')}" fill="none" style="stroke:var(--primaria)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
        ${linhaMeta}${bolinhas}${rotulosDias}
      </svg>
    </div>
    <div class="legenda-grafico">
      <span><i class="bolinha-legenda"></i>tempo do dia</span>
      ${metaDiaria > 0 ? `<span><i class="traco-meta"></i>meta do dia (${formatarDuracao(metaDiaria)})</span>
      <span><i class="bolinha-legenda na-meta"></i>bateu a meta: ${diasNaMeta} ${diasNaMeta === 1 ? 'dia' : 'dias'}</span>` : ''}
    </div>`;
}

function mudarMesDoGrafico(passo) {
  const data = new Date(mesDoGrafico.ano, mesDoGrafico.mes + passo, 1);
  mesDoGrafico = { ano: data.getFullYear(), mes: data.getMonth() };
  desenharGraficoDoMes();
  desenharCalendarioDoMes();
}

function desenharMateriasNaSemana() {
  const caixa = buscar('#materias-na-semana');
  if (dados.materias.length === 0) {
    caixa.innerHTML = blocoVazio('livros', 'Nada por aqui ainda', 'Cadastre suas matérias para ver o progresso de cada uma.');
    return;
  }
  const sessoes = sessoesDaSemana();
  caixa.innerHTML = dados.materias.map(materia => {
    const estudado = somarMinutos(sessoes.filter(sessao => sessao.materiaId === materia.id));
    const meta = materia.metaSemanalHoras * 60;
    const porcentagem = meta ? Math.min((estudado / meta) * 100, 100) : 0;
    return `
      <div class="linha-materia">
        <span class="emoji-materia" style="background:${materia.cor}40">${materia.emoji}</span>
        <div>
          <div class="linha-materia-topo"><span>${protegerTexto(materia.nome)}</span>
            <small>${formatarDuracao(estudado)} / ${formatarDuracao(meta)}</small></div>
          <div class="barra ${estudado >= meta && meta > 0 ? 'completa' : ''}"><i style="width:${porcentagem}%;${estudado < meta ? `background:${materia.cor}` : ''}"></i></div>
        </div>
      </div>`;
  }).join('');
}

function desenharProximosPrazos() {
  const caixa = buscar('#proximos-prazos');
  // Junta tarefas e revisões numa lista só, ordenada pelo prazo
  const itens = [
    ...tarefasPendentes().map(tarefa => ({ prazo: tarefa.prazo, html: () => desenharItemTarefa(tarefa) })),
    ...dados.modulos.map(modulo => ({ prazo: proximaRevisao(modulo).prazo, html: () => desenharItemRevisao(modulo) })),
  ].sort((a, b) => a.prazo.localeCompare(b.prazo)).slice(0, 6);

  if (itens.length === 0) {
    caixa.innerHTML = blocoVazio('calendario', 'Nada por aqui ainda', 'Nenhuma tarefa, prova, entrega ou revisão pendente.');
    return;
  }
  caixa.innerHTML = itens.map(item => item.html()).join('');
}

// Texto "Hoje", "Ontem" ou "12 de dez"
function quandoFoi(textoData) {
  const dias = diasAte(textoData);
  return dias === 0 ? 'Hoje' : dias === -1 ? 'Ontem' : formatarDataCurta(textoData);
}

// Anotações em ordem: a do estudo mais recente por último
function anotacoesEmOrdem(tarefa) {
  return [...(tarefa.anotacoes || [])].sort((a, b) =>
    a.data === b.data ? (a.criadaEm || 0) - (b.criadaEm || 0) : a.data.localeCompare(b.data));
}

// Última anotação da tarefa + botão "Anotar" (só aparece na tela de Tarefas)
function desenharAnotacaoDaTarefa(tarefa) {
  const anotacoes = anotacoesEmOrdem(tarefa);
  const ultima = anotacoes[anotacoes.length - 1];
  const resumo = ultima ? `
      <button class="ultima-anotacao" data-anotar-tarefa="${tarefa.id}">
        ${ultima.conteudo ? `<span class="conteudo-anotacao">${protegerTexto(ultima.conteudo)}</span>` : ''}
        ${ultima.pagina ? `<strong>${icone('marcador')} Parei em: ${protegerTexto(ultima.pagina)}</strong>` : ''}
        ${ultima.texto ? `<span class="texto-anotacao">${protegerTexto(ultima.texto)}</span>` : ''}
        <small>${icone('calendario')} Terminei: ${quandoFoi(ultima.data)}${anotacoes.length > 1 ? ` · ${anotacoes.length} anotações` : ''}</small>
      </button>` : '';
  const botao = `
      <button class="botao-anotar" data-anotar-tarefa="${tarefa.id}">${icone('nota')} ${ultima ? 'Nova anotação' : 'Anotar o que estudei'}</button>`;
  return `<div class="anotacao-tarefa">${resumo}${botao}</div>`;
}

function desenharItemTarefa(tarefa, comAnotacao = false) {
  const materia = buscarMateria(tarefa.materiaId);
  const selo = seloDoPrazo(tarefa);
  return `
    <div class="item-tarefa ${tarefa.concluida ? 'concluida' : ''}">
      <button class="caixa-marcar ${tarefa.concluida ? 'marcada' : ''}" data-marcar-tarefa="${tarefa.id}"
        aria-label="${tarefa.concluida ? 'Marcar como pendente' : 'Marcar como concluída'}">${tarefa.concluida ? '✓' : ''}</button>
      <button class="item-tarefa-texto" data-editar-tarefa="${tarefa.id}">
        <strong>${protegerTexto(tarefa.titulo)}</strong>
        <small>${materia.emoji} ${protegerTexto(materia.nome)} · ${tarefa.concluida && tarefa.concluidaEm
          ? `concluída em ${formatarDataCurta(dataParaTexto(new Date(tarefa.concluidaEm)))}` : formatarDataCurta(tarefa.prazo)}</small>
      </button>
      <span class="selo ${selo.classe}">${selo.texto}</span>
      ${comAnotacao ? desenharAnotacaoDaTarefa(tarefa) : ''}
    </div>`;
}

// Revisão em formato de linha (usada nos "Próximos prazos")
function desenharItemRevisao(modulo) {
  const materia = buscarMateria(modulo.materiaId);
  const revisao = proximaRevisao(modulo);
  const selo = seloDoPrazo({ prazo: revisao.prazo, concluida: false });
  return `
    <div class="item-tarefa">
      <button class="caixa-marcar" data-revisar-modulo="${modulo.id}" aria-label="Marcar revisão como feita"></button>
      <button class="item-tarefa-texto" data-ir-para-revisoes>
        <strong>${protegerTexto(modulo.nome)}</strong>
        <small>${revisao.nome} · ${materia.emoji} ${protegerTexto(materia.nome)} · ${formatarDataCurta(revisao.prazo)}</small>
      </button>
      <span class="selo ${selo.classe}">${selo.texto}</span>
    </div>`;
}

/* ---------- 6.2 Foco ---------- */
function desenharFoco() {
  buscar('#modos-foco').innerHTML = MODOS_POMODORO.map(modo => `
    <button type="button" class="modo ${modo.id === cronometro.modoId ? 'selecionado' : ''}" data-modo="${modo.id}">
      ${modo.foco}/${modo.pausa}<small>${modo.nome}</small>
    </button>`).join('');

  const formulario = buscar('#formulario-manual');
  if (!formulario.data.value) formulario.data.value = hojeTexto();

  // Histórico: últimas 10 sessões
  const caixa = buscar('#historico-sessoes');
  const ultimas = [...dados.sessoes]
    .sort((a, b) => b.data.localeCompare(a.data) || b.criadaEm - a.criadaEm)
    .slice(0, 10);
  if (ultimas.length === 0) {
    caixa.innerHTML = blocoVazio('ampulheta', 'Nada por aqui ainda', 'Suas sessões de estudo aparecem aqui.');
  } else {
    caixa.innerHTML = ultimas.map(sessao => {
      const materia = buscarMateria(sessao.materiaId);
      const quando = diasAte(sessao.data) === 0 ? 'Hoje' : diasAte(sessao.data) === -1 ? 'Ontem' : formatarDataCurta(sessao.data);
      return `
        <div class="item-sessao">
          <span class="emoji-materia" style="background:${materia.cor}40">${materia.emoji}</span>
          <div class="item-sessao-texto">
            <strong>${protegerTexto(materia.nome)}</strong>
            <small>${quando} · ${[nomeDoTipo(sessao.tipo), sessao.origem === 'manual' ? 'manual' : 'cronômetro', sessao.paginas ? `${sessao.paginas} pág.` : ''].filter(Boolean).join(' · ')}</small>
          </div>
          <span class="item-sessao-duracao">${formatarDuracao(sessao.minutos)}</span>
          <button class="botao-remover" data-remover-sessao="${sessao.id}" aria-label="Remover sessão">✕</button>
        </div>`;
    }).join('');
  }
  atualizarCronometroNaTela();
}

/* ---------- 6.3 Matérias ---------- */
/* ---------- Plano da semana ---------- */
function desenharPlanoSemana() {
  const campo = buscar('#campo-meta-total');
  if (document.activeElement !== campo) campo.value = dados.metaSemanalTotalHoras ? String(dados.metaSemanalTotalHoras).replace('.', ',') : '';
  const caixa = buscar('#plano-semana');

  if (dados.materias.length === 0) {
    caixa.innerHTML = '<p class="dica sem-margem">Cadastre suas matérias abaixo e depois divida as horas da semana entre elas.</p>';
    return;
  }
  const meta = dados.metaSemanalTotalHoras;
  const distribuidas = horasDistribuidas();
  const referencia = Math.max(meta, distribuidas);
  const sessoes = sessoesDaSemana();

  // Barra colorida: um pedaço para cada matéria
  const pedacos = dados.materias.map(materia =>
    `<i style="width:${(materia.metaSemanalHoras / referencia) * 100}%;background:${materia.cor}" title="${protegerTexto(materia.nome)}: ${formatarHoras(materia.metaSemanalHoras)}"></i>`).join('');

  let situacao;
  if (!meta) situacao = `<span>Você dividiu <b>${formatarHoras(distribuidas)}</b>. Digite acima quantas horas quer estudar na semana.</span>`;
  else if (Math.abs(meta - distribuidas) < 0.05) situacao = `<span class="ok">✓ Tudo certo: <b>${formatarHoras(meta)}</b> divididas entre as matérias</span>`;
  else if (distribuidas < meta) situacao = `<span>Dividiu <b>${formatarHoras(distribuidas)}</b> de ${formatarHoras(meta)} · faltam <b>${formatarHoras(meta - distribuidas)}</b></span>`;
  else situacao = `<span class="passou">Passou <b>${formatarHoras(distribuidas - meta)}</b> do plano (${formatarHoras(distribuidas)} de ${formatarHoras(meta)})</span>`;

  const linhas = dados.materias.map(materia => {
    const estudado = somarMinutos(sessoes.filter(sessao => sessao.materiaId === materia.id));
    const porDia = (materia.metaSemanalHoras * 60) / 7;
    return `
      <div class="linha-plano">
        <span class="emoji-materia" style="background:${materia.cor}40">${materia.emoji}</span>
        <div class="linha-plano-texto">
          <strong>${protegerTexto(materia.nome)}</strong>
          <small>≈ ${formatarDuracao(porDia)} por dia · feito: ${formatarDuracao(estudado)}</small>
        </div>
        <div class="ajustar-horas">
          <button data-ajustar-horas="${materia.id}" data-passo="-0.5" aria-label="Menos meia hora" ${materia.metaSemanalHoras <= 0.5 ? 'disabled' : ''}>−</button>
          <span>${formatarHoras(materia.metaSemanalHoras)}</span>
          <button data-ajustar-horas="${materia.id}" data-passo="0.5" aria-label="Mais meia hora">+</button>
        </div>
      </div>`;
  }).join('');

  const podeDividir = meta && distribuidas < meta - 0.05;
  caixa.innerHTML = `
    <div class="barra-plano">${pedacos}</div>
    <div class="situacao-plano">${situacao}</div>
    <div class="lista-plano">${linhas}</div>
    ${podeDividir ? `<button class="botao botao-suave botao-pequeno" data-acao="dividir-horas">Dividir as ${formatarHoras(meta - distribuidas)} que faltam entre as matérias</button>` : ''}`;
}

function salvarMetaTotal() {
  const campo = buscar('#campo-meta-total');
  const horas = textoParaNumero(campo.value);
  if (campo.value.trim() === '') dados.metaSemanalTotalHoras = 0;
  else if (horas > 0 && horas <= 120) dados.metaSemanalTotalHoras = Math.round(horas * 2) / 2;
  else { mostrarAviso('Digite um número de horas entre 1 e 120'); }
  salvarDados();
  atualizarTudo();
}

function ajustarHorasDaMateria(materiaId, passo) {
  const materia = dados.materias.find(m => m.id === materiaId);
  if (!materia) return;
  materia.metaSemanalHoras = Math.min(100, Math.max(0.5, Math.round((materia.metaSemanalHoras + passo) * 2) / 2));
  salvarDados();
  atualizarTudo();
}

// Divide as horas que faltam igualmente (de meia em meia hora) entre as matérias
function dividirHorasQueFaltam() {
  let meiasHoras = Math.round((dados.metaSemanalTotalHoras - horasDistribuidas()) * 2);
  let indice = 0;
  while (meiasHoras > 0) {
    dados.materias[indice % dados.materias.length].metaSemanalHoras += 0.5;
    meiasHoras--; indice++;
  }
  salvarDados();
  atualizarTudo();
  mostrarAviso('Horas divididas ✓');
}

function desenharMaterias() {
  const caixa = buscar('#lista-materias');
  if (dados.materias.length === 0) {
    caixa.innerHTML = `<div class="cartao" style="grid-column:1/-1">${blocoVazio('livros', 'Nada por aqui ainda',
      'Cadastre as matérias que você estuda, como matemática, biologia, inglês e redação.')}</div>`;
    return;
  }
  const sessoesSemana = sessoesDaSemana();
  caixa.innerHTML = dados.materias.map(materia => {
    const estudadoSemana = somarMinutos(sessoesSemana.filter(sessao => sessao.materiaId === materia.id));
    const estudadoTotal = somarMinutos(dados.sessoes.filter(sessao => sessao.materiaId === materia.id));
    const pendencias = tarefasPendentes().filter(tarefa => tarefa.materiaId === materia.id).length
      + revisoesParaFazer().filter(modulo => modulo.materiaId === materia.id).length;
    const meta = materia.metaSemanalHoras * 60;
    const porcentagem = meta ? Math.min((estudadoSemana / meta) * 100, 100) : 0;
    const resultadoQuestoes = somarQuestoes(dados.questoes.filter(registro => registro.materiaId === materia.id));
    return `
      <button class="cartao cartao-materia" style="--cor-materia:${materia.cor}" data-editar-materia="${materia.id}">
        <div class="cartao-materia-topo">
          <span class="emoji-materia" style="background:${materia.cor}40">${materia.emoji}</span>
          <strong>${protegerTexto(materia.nome)}</strong>
          <span class="etiqueta-suave">${Math.round(porcentagem)}%</span>
        </div>
        <div style="width:100%">
          <div class="barra ${estudadoSemana >= meta && meta > 0 ? 'completa' : ''}"><i style="width:${porcentagem}%;${estudadoSemana < meta ? `background:${materia.cor}` : ''}"></i></div>
          <div class="numeros-barra"><span>Semana: <b>${formatarDuracao(estudadoSemana)}</b></span><span>Meta: <b>${formatarDuracao(meta)}</b></span></div>
        </div>
        <div class="mini-numeros" style="width:100%">
          <div class="mini-numero"><span>Estudado</span><strong>${formatarDuracao(estudadoTotal)}</strong></div>
          <div class="mini-numero"><span>Pendências</span><strong>${pendencias}</strong></div>
          <div class="mini-numero"><span>Acertos</span><strong class="${resultadoQuestoes.feitas ? classeDoNivel(resultadoQuestoes.porcentagem) : ''}">${resultadoQuestoes.feitas ? resultadoQuestoes.porcentagem + '%' : '—'}</strong></div>
        </div>
      </button>`;
  }).join('');
}

/* ---------- 6.4 Tarefas ---------- */
function desenharTarefas() {
  const caixa = buscar('#lista-tarefas');
  let lista = dados.tarefas;
  if (filtroTarefas === 'pendentes') lista = lista.filter(tarefa => !tarefa.concluida);
  if (filtroTarefas === 'concluidas') lista = lista.filter(tarefa => tarefa.concluida);

  if (lista.length === 0) {
    const textos = {
      pendentes: dados.tarefas.length ? 'Nenhuma pendência. Aproveite!' : 'Cadastre suas tarefas com o prazo de cada uma.',
      concluidas: 'Quando você concluir uma tarefa, ela aparece aqui.',
      todas: 'Cadastre suas tarefas com o prazo de cada uma.',
    };
    caixa.innerHTML = `<div class="cartao">${blocoVazio('tarefas', 'Nada por aqui ainda', textos[filtroTarefas])}</div>`;
    return;
  }

  // Pendentes por prazo (mais próximo primeiro), concluídas no fim
  lista = [...lista].sort((a, b) => {
    if (a.concluida !== b.concluida) return a.concluida ? 1 : -1;
    if (a.concluida) return (b.concluidaEm || 0) - (a.concluidaEm || 0);
    return a.prazo.localeCompare(b.prazo);
  });

  // Agrupa as pendentes em "Atrasadas", "Esta semana" e "Mais pra frente"
  const grupos = [];
  const adicionarAoGrupo = (nome, tarefa) => {
    let grupo = grupos.find(g => g.nome === nome);
    if (!grupo) { grupo = { nome, tarefas: [] }; grupos.push(grupo); }
    grupo.tarefas.push(tarefa);
  };
  for (const tarefa of lista) {
    if (tarefa.concluida) adicionarAoGrupo('Concluídas', tarefa);
    else if (diasAte(tarefa.prazo) < 0) adicionarAoGrupo('Atrasadas', tarefa);
    else if (diasAte(tarefa.prazo) <= 7) adicionarAoGrupo('Próximos 7 dias', tarefa);
    else adicionarAoGrupo('Mais pra frente', tarefa);
  }

  caixa.className = 'lista-tarefas';
  caixa.innerHTML = grupos.map(grupo => `
    <p class="grupo-titulo">${grupo.nome} (${grupo.tarefas.length})</p>
    <div class="cartao">${grupo.tarefas.map(tarefa => desenharItemTarefa(tarefa, true)).join('')}</div>`).join('');
}


/* ---------- 6.5 Revisões ---------- */
function mostrarSubtelaTarefas(nome) {
  subtelaTarefas = nome;
  buscar('#subtela-lista').hidden = nome !== 'lista';
  buscar('#subtela-revisoes').hidden = nome !== 'revisoes';
  buscarTodos('#tela-tarefas .subaba').forEach(botao => botao.classList.toggle('ativa', botao.dataset.subtela === nome));
}

function desenharRevisoes() {
  // Bolinha com quantas revisões estão para fazer hoje
  const paraFazer = revisoesParaFazer().length;
  const contador = buscar('#contador-revisoes');
  contador.hidden = paraFazer === 0;
  contador.textContent = paraFazer;

  const caixa = buscar('#lista-revisoes');
  if (dados.modulos.length === 0) {
    caixa.innerHTML = `<div class="cartao">${blocoVazio('repetir', 'Nada por aqui ainda',
      'Quando terminar um módulo, toque em “+ Terminei um módulo” para agendar as revisões.')}</div>`;
    return;
  }

  // Ordena pela data da próxima revisão e separa em grupos
  const modulos = dados.modulos
    .map(modulo => ({ modulo, revisao: proximaRevisao(modulo) }))
    .sort((a, b) => a.revisao.prazo.localeCompare(b.revisao.prazo));

  const grupos = [
    { nome: 'Atrasadas', filtro: dias => dias < 0 },
    { nome: 'Para hoje', filtro: dias => dias === 0 },
    { nome: 'Próximos 7 dias', filtro: dias => dias > 0 && dias <= 7 },
    { nome: 'Mais pra frente', filtro: dias => dias > 7 },
  ];

  caixa.innerHTML = grupos.map(grupo => {
    const doGrupo = modulos.filter(item => grupo.filtro(diasAte(item.revisao.prazo)));
    if (doGrupo.length === 0) return '';
    return `<p class="grupo-titulo">${grupo.nome} (${doGrupo.length})</p>` +
      doGrupo.map(item => desenharCartaoRevisao(item.modulo, item.revisao)).join('');
  }).join('');
}

function desenharCartaoRevisao(modulo, revisao) {
  const materia = buscarMateria(modulo.materiaId);
  const selo = seloDoPrazo({ prazo: revisao.prazo, concluida: false });
  const podeMarcar = diasAte(revisao.prazo) <= 0;

  // Linha do tempo: revisões feitas (✓), a próxima (destacada) e mais algumas futuras
  const quantidadeEtapas = Math.max(DIAS_DAS_REVISOES.length + 1, revisao.indice + 2);
  let etapas = '';
  for (let indice = 0; indice < quantidadeEtapas; indice++) {
    const feitaEm = modulo.revisoesFeitas[indice];
    const classe = feitaEm ? 'feita' : indice === revisao.indice ? 'proxima' : '';
    const dica = feitaEm ? `Feita em ${formatarDataCurta(feitaEm)}` : nomeDaRevisao(indice);
    etapas += `<span class="etapa ${classe}" title="${dica}">${feitaEm ? '✓ ' : ''}${rotuloCurtoDaRevisao(indice)}</span>`;
  }

  return `
    <div class="cartao cartao-revisao">
      <div class="cartao-revisao-topo">
        <button class="caixa-marcar" data-revisar-modulo="${modulo.id}"
          aria-label="Marcar ${revisao.nome.toLowerCase()} como feita"
          title="${podeMarcar ? 'Marcar como feita' : 'Ainda não chegou o dia, mas você pode adiantar'}"></button>
        <div class="cartao-revisao-texto">
          <span class="proxima">${icone('repetir')} ${revisao.nome}</span>
          <strong>${protegerTexto(modulo.nome)}</strong>
          <small>${materia.emoji} ${protegerTexto(materia.nome)} · terminado em ${formatarDataCurta(modulo.concluidoEm)}</small>
        </div>
        <span class="selo ${selo.classe}">${selo.texto}</span>
      </div>
      <div class="linha-do-tempo">${etapas}<span class="etapa">a cada 30d…</span></div>
      ${textoQuestoesDoModulo(modulo)}
      <div class="acoes-revisao">
        <button class="botao botao-suave" data-registrar-questoes-modulo="${modulo.id}">Questões</button>
        <button class="botao botao-suave" data-editar-modulo="${modulo.id}">Editar</button>
        ${modulo.revisoesFeitas.length ? `<button class="botao botao-suave" data-desfazer-revisao="${modulo.id}">Desfazer</button>` : ''}
      </div>
    </div>`;
}


/* ---------- 6.6 Desempenho (questões) ---------- */

// Soma questões feitas e acertos de uma lista de registros
function somarQuestoes(registros) {
  const feitas = registros.reduce((total, registro) => total + registro.feitas, 0);
  const acertos = registros.reduce((total, registro) => total + registro.acertos, 0);
  return { feitas, acertos, erros: feitas - acertos, porcentagem: feitas ? Math.round((acertos / feitas) * 100) : 0 };
}

// Bom (70% ou mais), médio (50% a 69%) ou fraco (abaixo de 50%)
function classeDoNivel(porcentagem) {
  if (porcentagem >= 70) return 'nivel-bom';
  if (porcentagem >= 50) return 'nivel-medio';
  return 'nivel-fraco';
}

// Registros dentro do período escolhido (tudo, 30 ou 7 dias)
function questoesDoPeriodo() {
  if (periodoDesempenho === 'tudo') return dados.questoes;
  const inicio = dataParaTexto(somarDias(textoParaData(hojeTexto()), -(Number(periodoDesempenho) - 1)));
  return dados.questoes.filter(registro => registro.data >= inicio);
}

// Gráfico de pizza (rosca) feito com SVG: fatia verde = acertos, fatia rosa = erros
function desenharPizza(acertos, erros, tamanho = 180, comTexto = true) {
  const total = acertos + erros;
  const raio = 70, grossura = comTexto ? 34 : 40;
  const circunferencia = 2 * Math.PI * raio;
  const fatiaAcertos = total ? (acertos / total) * circunferencia : 0;
  const porcentagem = total ? Math.round((acertos / total) * 100) : 0;
  return `
    <svg class="pizza" width="${tamanho}" height="${tamanho}" viewBox="0 0 180 180" role="img"
      aria-label="${acertos} acertos e ${erros} erros (${porcentagem}% de acerto)">
      <circle cx="90" cy="90" r="${raio}" fill="none" style="stroke:var(--grafico-erro)" stroke-width="${grossura}"/>
      <circle cx="90" cy="90" r="${raio}" fill="none" style="stroke:var(--grafico-acerto)" stroke-width="${grossura}"
        stroke-dasharray="${fatiaAcertos} ${circunferencia - fatiaAcertos}" transform="rotate(-90 90 90)"/>
      ${comTexto
        ? `<text x="90" y="92" text-anchor="middle" class="pizza-porcentagem">${porcentagem}%</text>
           <text x="90" y="112" text-anchor="middle" class="pizza-rotulo">de acerto</text>`
        : `<text x="90" y="104" text-anchor="middle" class="pizza-porcentagem" style="font-size:40px">${porcentagem}%</text>`}
    </svg>`;
}

// Linha de texto com o resultado das questões de um módulo (no cartão de revisão)
function textoQuestoesDoModulo(modulo) {
  const resultado = somarQuestoes(dados.questoes.filter(registro => registro.moduloId === modulo.id));
  if (!resultado.feitas) return '<p class="resumo-questoes-modulo">Nenhuma questão registrada ainda</p>';
  return `<p class="resumo-questoes-modulo">${resultado.feitas} questões · ✓ ${resultado.acertos} · ✕ ${resultado.erros} ·
    <span class="${classeDoNivel(resultado.porcentagem)}">${resultado.porcentagem}% de acerto</span></p>`;
}

function desenharDesempenho() {
  const registros = questoesDoPeriodo();
  const textoPeriodo = { tudo: '', 30: ' nos últimos 30 dias', 7: ' nos últimos 7 dias' }[periodoDesempenho];
  const vazio = (nomeDoIcone, texto) => blocoVazio(nomeDoIcone, 'Nada por aqui ainda', texto);
  const textoVazio = dados.questoes.length
    ? `Nenhuma questão registrada${textoPeriodo}.`
    : 'Registre as questões que você resolve em cada módulo para ver seus acertos e erros.';

  // --- Pizza geral ---
  const geral = somarQuestoes(registros);
  buscar('#pizza-geral').innerHTML = geral.feitas === 0 ? vazio('pizza', textoVazio) : `
    <div class="pizza-com-numeros">
      ${desenharPizza(geral.acertos, geral.erros)}
      <div class="numeros-questoes">
        <div class="numero-questao"><span>Feitas</span><strong>${geral.feitas}</strong></div>
        <div class="numero-questao acertos"><span><i class="bolinha" style="background:var(--grafico-acerto)"></i>Acertos</span><strong>${geral.acertos}</strong></div>
        <div class="numero-questao erros"><span><i class="bolinha" style="background:var(--grafico-erro)"></i>Erros</span><strong>${geral.erros}</strong></div>
      </div>
    </div>`;

  // --- Ranking das matérias (melhor → pior) ---
  const porMateria = dados.materias
    .map(materia => ({ materia, ...somarQuestoes(registros.filter(registro => registro.materiaId === materia.id)) }))
    .filter(item => item.feitas > 0)
    .sort((a, b) => b.porcentagem - a.porcentagem || b.feitas - a.feitas);

  if (porMateria.length === 0) {
    buscar('#ranking-materias').innerHTML = vazio('trofeu', textoVazio);
  } else {
    const melhor = porMateria[0];
    const pior = porMateria[porMateria.length - 1];
    const destaques = porMateria.length > 1 ? `
      <div class="destaques-ranking">
        <div class="destaque melhor"><span>Melhor matéria</span><strong>${melhor.materia.emoji} ${protegerTexto(melhor.materia.nome)}</strong><small>${melhor.porcentagem}% de acerto</small></div>
        <div class="destaque pior"><span>Precisa de atenção</span><strong>${pior.materia.emoji} ${protegerTexto(pior.materia.nome)}</strong><small>${pior.porcentagem}% de acerto</small></div>
      </div>` : '';
    buscar('#ranking-materias').innerHTML = destaques + porMateria.map((item, posicao) => `
      <div class="linha-ranking">
        <span class="posicao">${posicao + 1}º</span>
        <span class="emoji-materia" style="background:${item.materia.cor}40">${item.materia.emoji}</span>
        <div>
          <div class="linha-ranking-nome"><span>${protegerTexto(item.materia.nome)}</span><small>${item.acertos}/${item.feitas}</small></div>
          <div class="barra ${classeDoNivel(item.porcentagem)}"><i style="width:${item.porcentagem}%"></i></div>
        </div>
        <span class="porcentagem-acerto ${classeDoNivel(item.porcentagem)}">${item.porcentagem}%</span>
      </div>`).join('');
  }

  // --- Por módulo ---
  const porModulo = dados.modulos
    .map(modulo => ({ modulo, ...somarQuestoes(registros.filter(registro => registro.moduloId === modulo.id)) }))
    .filter(item => item.feitas > 0)
    .sort((a, b) => a.porcentagem - b.porcentagem); // pior primeiro

  buscar('#desempenho-modulos').innerHTML = porModulo.length === 0 ? vazio('caixa', textoVazio) :
    `<div class="grade-modulos">${porModulo.map(item => {
      const materia = buscarMateria(item.modulo.materiaId);
      return `
        <div class="cartao-modulo-questoes">
          ${desenharPizza(item.acertos, item.erros, 64, false)}
          <div class="item-focar-texto">
            <strong>${protegerTexto(item.modulo.nome)}</strong>
            <small>${materia.emoji} ${protegerTexto(materia.nome)}</small>
            <small>${item.feitas} feitas · ✓ ${item.acertos} · ✕ ${item.erros}</small>
          </div>
          <button class="botao-remover" data-registrar-questoes-modulo="${item.modulo.id}" aria-label="Registrar questões neste módulo" title="Registrar questões">+</button>
        </div>`;
    }).join('')}</div>`;

  // --- Onde focar: módulos abaixo de 70% (com pelo menos 5 questões) ---
  const paraMelhorar = porModulo.filter(item => item.porcentagem < 70 && item.feitas >= 5).slice(0, 3);
  let ondeFocar;
  if (geral.feitas === 0) {
    ondeFocar = '<p class="dica sem-margem">Quando houver questões registradas, eu mostro aqui os módulos que mais precisam de revisão.</p>';
  } else if (paraMelhorar.length === 0) {
    ondeFocar = '<p class="dica sem-margem">Todos os seus módulos estão com 70% ou mais de acerto. Continue fazendo as revisões em dia!</p>';
  } else {
    ondeFocar = `<p class="dica">Estes módulos estão abaixo de 70% de acerto. Refaça a teoria, revise os erros e resolva mais questões deles:</p>` +
      paraMelhorar.map(item => {
        const materia = buscarMateria(item.modulo.materiaId);
        return `
          <div class="item-focar">
            <span class="emoji-materia" style="background:${materia.cor}40">${materia.emoji}</span>
            <div class="item-focar-texto">
              <strong>${protegerTexto(item.modulo.nome)}</strong>
              <small>${item.erros} erros em ${item.feitas} questões</small>
            </div>
            <span class="porcentagem-acerto ${classeDoNivel(item.porcentagem)}">${item.porcentagem}%</span>
          </div>`;
      }).join('');
  }
  buscar('#onde-focar').innerHTML = ondeFocar;

  // --- Histórico ---
  const ultimos = [...registros].sort((a, b) => b.data.localeCompare(a.data) || (b.criadoEm || 0) - (a.criadoEm || 0)).slice(0, 10);
  buscar('#historico-questoes').innerHTML = ultimos.length === 0 ? vazio('nota', textoVazio) : ultimos.map(registro => {
    const materia = buscarMateria(registro.materiaId);
    const modulo = dados.modulos.find(m => m.id === registro.moduloId);
    const porcentagem = Math.round((registro.acertos / registro.feitas) * 100);
    const quando = diasAte(registro.data) === 0 ? 'Hoje' : diasAte(registro.data) === -1 ? 'Ontem' : formatarDataCurta(registro.data);
    return `
      <div class="item-sessao">
        <span class="emoji-materia" style="background:${materia.cor}40">${materia.emoji}</span>
        <div class="item-sessao-texto">
          <strong>${modulo ? protegerTexto(modulo.nome) : protegerTexto(materia.nome) + ' (geral)'}</strong>
          <small>${quando} · ✓ ${registro.acertos} de ${registro.feitas} · ✕ ${registro.feitas - registro.acertos}</small>
        </div>
        <span class="porcentagem-acerto ${classeDoNivel(porcentagem)}">${porcentagem}%</span>
        <button class="botao-remover" data-remover-questoes="${registro.id}" aria-label="Remover registro">✕</button>
      </div>`;
  }).join('');
}


/* =========================================================
   7. JANELAS E FORMULÁRIOS
   ========================================================= */

/* ---------- 7.1 Matéria ---------- */
function desenharSeletoresMateria() {
  buscar('#seletor-emoji').innerHTML = EMOJIS_MATERIA.map(emoji =>
    `<button type="button" class="opcao-emoji ${emoji === emojiEscolhido ? 'selecionada' : ''}" data-emoji="${emoji}">${emoji}</button>`).join('');
  buscar('#seletor-cor').innerHTML = CORES_MATERIA.map(cor =>
    `<button type="button" class="opcao-cor ${cor === corEscolhida ? 'selecionada' : ''}" data-cor="${cor}" style="background:${cor}" aria-label="Cor ${cor}"></button>`).join('');
}

function abrirJanelaMateria(materia = null) {
  materiaEmEdicao = materia;
  const formulario = buscar('#formulario-materia');
  formulario.reset();
  buscar('#erro-materia').hidden = true;
  buscar('#titulo-janela-materia').textContent = materia ? 'Editar matéria' : 'Nova matéria';
  buscar('#botao-excluir-materia').hidden = !materia;
  formulario.nome.value = materia ? materia.nome : '';
  formulario.metaSemanal.value = materia ? String(materia.metaSemanalHoras).replace('.', ',') : '';
  emojiEscolhido = materia ? materia.emoji : EMOJIS_MATERIA[dados.materias.length % EMOJIS_MATERIA.length];
  corEscolhida = materia ? materia.cor : CORES_MATERIA[dados.materias.length % CORES_MATERIA.length];
  desenharSeletoresMateria();
  buscar('#janela-materia').showModal();
}

function salvarMateria(evento) {
  const formulario = evento.target;
  const metaSemanalHoras = textoParaNumero(formulario.metaSemanal.value);
  if (!(metaSemanalHoras > 0) || metaSemanalHoras > 100) {
    evento.preventDefault();
    const erro = buscar('#erro-materia');
    erro.textContent = 'Digite uma meta semanal entre 0,5 e 100 horas.';
    erro.hidden = false;
    return;
  }
  const materia = {
    id: materiaEmEdicao ? materiaEmEdicao.id : criarId(),
    nome: formulario.nome.value.trim(),
    emoji: emojiEscolhido,
    cor: corEscolhida,
    metaSemanalHoras,
    topicos: materiaEmEdicao ? materiaEmEdicao.topicos || [] : [],
  };
  if (materiaEmEdicao) {
    dados.materias[dados.materias.findIndex(m => m.id === materia.id)] = materia;
  } else {
    dados.materias.push(materia);
  }
  salvarDados();
  atualizarTudo();
  mostrarAviso(materiaEmEdicao ? 'Matéria atualizada ✓' : 'Matéria criada');
}

async function excluirMateria() {
  if (!materiaEmEdicao) return;
  if (cronometro.fase !== 'parado' && cronometro.materiaId === materiaEmEdicao.id) {
    return mostrarAviso('Pare o cronômetro desta matéria antes de excluir');
  }
  const quantidadeSessoes = dados.sessoes.filter(s => s.materiaId === materiaEmEdicao.id).length;
  const quantidadeTarefas = dados.tarefas.filter(t => t.materiaId === materiaEmEdicao.id).length;
  const quantidadeModulos = dados.modulos.filter(m => m.materiaId === materiaEmEdicao.id).length;
  const detalhes = quantidadeSessoes || quantidadeTarefas || quantidadeModulos
    ? ` As ${quantidadeSessoes} sessões, ${quantidadeTarefas} tarefas, ${quantidadeModulos} módulos e as questões registradas dela também serão apagados.` : '';
  if (!(await pedirConfirmacao(`Excluir a matéria "${materiaEmEdicao.nome}"?${detalhes}`))) return;

  const id = materiaEmEdicao.id;
  dados.materias = dados.materias.filter(m => m.id !== id);
  dados.sessoes = dados.sessoes.filter(s => s.materiaId !== id);
  dados.tarefas = dados.tarefas.filter(t => t.materiaId !== id);
  dados.modulos = dados.modulos.filter(m => m.materiaId !== id);
  dados.questoes = dados.questoes.filter(q => q.materiaId !== id);
  // Tira a matéria do ciclo; se ela era a da vez, passa para a próxima etapa
  const itensAntes = dados.ciclo.itens;
  const itemAtual = itemAtualDoCiclo();
  dados.ciclo.itens = itensAntes.filter(item => item.materiaId !== id);
  if (itemAtual && itemAtual.materiaId !== id) {
    dados.ciclo.posicao = dados.ciclo.itens.indexOf(itemAtual);
  } else if (itemAtual) {
    const removidosAntes = itensAntes.slice(0, dados.ciclo.posicao).filter(item => item.materiaId === id).length;
    const proxima = dados.ciclo.posicao - removidosAntes;
    dados.ciclo.posicao = proxima < dados.ciclo.itens.length ? proxima : 0;
    dados.ciclo.inicioEm = Date.now();
  }
  salvarDados();
  atualizarTudo();
  buscar('#janela-materia').close();
  mostrarAviso('Matéria excluída');
}

/* ---------- 7.2 Tarefa ---------- */
function abrirJanelaTarefa(tarefa = null) {
  if (!tarefa && dados.materias.length === 0) {
    mostrarAviso('Cadastre uma matéria primeiro');
    return mostrarTela('materias');
  }
  tarefaEmEdicao = tarefa;
  const formulario = buscar('#formulario-tarefa');
  formulario.reset();
  buscar('#titulo-janela-tarefa').textContent = tarefa ? 'Editar tarefa' : 'Nova tarefa';
  buscar('#botao-excluir-tarefa').hidden = !tarefa;
  formulario.titulo.value = tarefa ? tarefa.titulo : '';
  formulario.materia.value = tarefa ? tarefa.materiaId : dados.materias[0].id;
  formulario.prazo.value = tarefa ? tarefa.prazo : dataParaTexto(somarDias(new Date(), 1));
  // "Concluí em" só aparece para tarefas já concluídas
  const concluida = Boolean(tarefa && tarefa.concluida);
  buscar('#campo-concluida-em').hidden = !concluida;
  formulario.concluidaEm.value = concluida ? dataParaTexto(new Date(tarefa.concluidaEm || Date.now())) : '';
  formulario.concluidaEm.max = hojeTexto();
  buscar('#janela-tarefa').showModal();
}

// Mantém o horário original se a data não mudou; se mudou, usa o meio-dia do dia escolhido
function dataDeConclusao(tarefa, textoData) {
  if (!tarefa.concluida) return null;
  if (!textoData) return tarefa.concluidaEm || Date.now();
  if (tarefa.concluidaEm && dataParaTexto(new Date(tarefa.concluidaEm)) === textoData) return tarefa.concluidaEm;
  const data = textoParaData(textoData);
  data.setHours(12);
  return data.getTime();
}

function salvarTarefa(evento) {
  const formulario = evento.target;
  const tarefa = {
    id: tarefaEmEdicao ? tarefaEmEdicao.id : criarId(),
    titulo: formulario.titulo.value.trim(),
    tipo: 'tarefa',
    materiaId: formulario.materia.value,
    prazo: formulario.prazo.value,
    concluida: tarefaEmEdicao ? tarefaEmEdicao.concluida : false,
    concluidaEm: tarefaEmEdicao ? dataDeConclusao(tarefaEmEdicao, formulario.concluidaEm.value) : null,
    anotacoes: tarefaEmEdicao ? (tarefaEmEdicao.anotacoes || []) : [],
  };
  if (tarefaEmEdicao && tarefaEmEdicao.moduloId) tarefa.moduloId = tarefaEmEdicao.moduloId;
  // Mudou a data em que terminou? As revisões acompanham, se ainda não começou a revisar
  const modulo = moduloDaTarefa(tarefa);
  if (modulo && tarefa.concluidaEm && moduloSemUso(modulo)) {
    modulo.concluidoEm = dataParaTexto(new Date(tarefa.concluidaEm));
    modulo.nome = tarefa.titulo;
    modulo.materiaId = tarefa.materiaId;
  }
  if (tarefaEmEdicao) {
    dados.tarefas[dados.tarefas.findIndex(t => t.id === tarefa.id)] = tarefa;
  } else {
    dados.tarefas.push(tarefa);
  }
  salvarDados();
  atualizarTudo();
  mostrarAviso(tarefaEmEdicao ? 'Atualizado ✓' : 'Adicionado à lista ✓');
}

async function excluirTarefa() {
  if (!tarefaEmEdicao) return;
  if (!(await pedirConfirmacao(`Excluir "${tarefaEmEdicao.titulo}"?`))) return;
  dados.tarefas = dados.tarefas.filter(t => t.id !== tarefaEmEdicao.id);
  salvarDados();
  atualizarTudo();
  buscar('#janela-tarefa').close();
  mostrarAviso('Excluído');
}

// Tarefa concluída vai direto para as revisões espaçadas (1, 7, 15, 30 dias...)
function moduloDaTarefa(tarefa) {
  return tarefa.moduloId ? dados.modulos.find(m => m.id === tarefa.moduloId) || null : null;
}

// O módulo ainda não foi usado: nenhuma revisão feita e nenhuma questão registrada nele
function moduloSemUso(modulo) {
  return !modulo.revisoesFeitas.length && !dados.questoes.some(q => q.moduloId === modulo.id);
}

function mandarTarefaParaRevisao(tarefa) {
  if (moduloDaTarefa(tarefa)) return false;
  const modulo = {
    id: criarId() + 'r',
    nome: tarefa.titulo,
    materiaId: tarefa.materiaId,
    concluidoEm: dataParaTexto(new Date(tarefa.concluidaEm || Date.now())),
    revisoesFeitas: [],
    tarefaId: tarefa.id,
  };
  dados.modulos.push(modulo);
  tarefa.moduloId = modulo.id;
  return true;
}

// Desmarcou a tarefa: tira das revisões, se ainda não começou a revisar
function tirarTarefaDaRevisao(tarefa) {
  const modulo = moduloDaTarefa(tarefa);
  if (!modulo || !moduloSemUso(modulo)) return false;
  dados.modulos = dados.modulos.filter(m => m.id !== modulo.id);
  delete tarefa.moduloId;
  return true;
}

function marcarTarefa(id) {
  const tarefa = dados.tarefas.find(t => t.id === id);
  if (!tarefa) return;
  tarefa.concluida = !tarefa.concluida;
  tarefa.concluidaEm = tarefa.concluida ? Date.now() : null;
  let mensagem;
  if (tarefa.concluida) {
    mensagem = mandarTarefaParaRevisao(tarefa) ? 'Concluída! Revisões agendadas em 1, 7, 15 e 30 dias' : 'Concluída! Mandou bem';
  } else {
    mensagem = tirarTarefaDaRevisao(tarefa) || !moduloDaTarefa(tarefa)
      ? 'Voltou para pendentes' : 'Voltou para pendentes (as revisões já feitas continuam em Revisões)';
  }
  salvarDados();
  atualizarTudo();
  mostrarAviso(mensagem);
}

/* ---------- 7.2.1 Anotações da tarefa ("onde eu parei") ---------- */
function abrirJanelaAnotacao(tarefaId) {
  tarefaDaAnotacao = dados.tarefas.find(t => t.id === tarefaId);
  if (!tarefaDaAnotacao) return;
  const materia = buscarMateria(tarefaDaAnotacao.materiaId);
  buscar('#tarefa-da-anotacao').textContent = `${materia.emoji} ${tarefaDaAnotacao.titulo}`;
  prepararFormularioAnotacao(null);
  desenharHistoricoAnotacoes();
  buscar('#janela-anotacao').showModal();
}

// Deixa o formulário pronto para uma anotação nova (null) ou para editar uma que já existe
function prepararFormularioAnotacao(anotacao) {
  anotacaoEmEdicao = anotacao;
  const formulario = buscar('#formulario-anotacao');
  formulario.reset();
  buscar('#erro-anotacao').hidden = true;
  formulario.conteudo.value = anotacao ? anotacao.conteudo || '' : '';
  formulario.pagina.value = anotacao ? anotacao.pagina || '' : '';
  formulario.texto.value = anotacao ? anotacao.texto || '' : '';
  formulario.data.value = anotacao ? anotacao.data : hojeTexto();
  // Mostra onde você parou da última vez como dica no campo
  const comPagina = anotacoesEmOrdem(tarefaDaAnotacao).filter(a => a.pagina);
  const ultimaPagina = comPagina[comPagina.length - 1];
  formulario.pagina.placeholder = !anotacao && ultimaPagina
    ? `Da última vez: ${ultimaPagina.pagina}`
    : 'Ex.: pág. 42 do PDF, aula 3';
  buscar('#titulo-janela-anotacao').lastChild.textContent = anotacao ? ' Editar anotação' : ' Anotação do estudo';
  buscar('#botao-salvar-anotacao').textContent = anotacao ? 'Salvar alterações' : 'Salvar anotação';
  buscar('#botao-cancelar-edicao-anotacao').hidden = !anotacao;
  buscarTodos('.item-anotacao').forEach(item =>
    item.classList.toggle('editando', Boolean(anotacao) && item.dataset.anotacao === anotacao.id));
}

function desenharHistoricoAnotacoes() {
  const caixa = buscar('#historico-anotacoes');
  const anotacoes = anotacoesEmOrdem(tarefaDaAnotacao).reverse(); // mais recente primeiro
  if (anotacoes.length === 0) { caixa.innerHTML = ''; return; }
  caixa.innerHTML = `<p class="grupo-titulo">Anotações (${anotacoes.length}) · toque para editar</p>` + anotacoes.map(anotacao => `
    <div class="item-anotacao ${anotacaoEmEdicao && anotacaoEmEdicao.id === anotacao.id ? 'editando' : ''}" data-anotacao="${anotacao.id}">
      <button type="button" class="item-anotacao-texto" data-editar-anotacao="${anotacao.id}">
        <small>${icone('calendario')} Terminei: ${quandoFoi(anotacao.data)}</small>
        ${anotacao.conteudo ? `<span class="conteudo-anotacao">${protegerTexto(anotacao.conteudo)}</span>` : ''}
        ${anotacao.pagina ? `<strong>${icone('marcador')} ${protegerTexto(anotacao.pagina)}</strong>` : ''}
        ${anotacao.texto ? `<p>${protegerTexto(anotacao.texto)}</p>` : ''}
      </button>
      <button type="button" class="botao-remover" data-remover-anotacao="${anotacao.id}" aria-label="Apagar anotação">✕</button>
    </div>`).join('');
}

function salvarAnotacao(evento) {
  evento.preventDefault();
  const formulario = evento.target;
  const conteudo = formulario.conteudo.value.trim();
  const pagina = formulario.pagina.value.trim();
  const texto = formulario.texto.value.trim();
  const data = formulario.data.value || hojeTexto();
  const erro = buscar('#erro-anotacao');
  if (!conteudo && !pagina && !texto) {
    erro.textContent = 'Escreva o conteúdo que estudou, onde parou ou alguma observação.';
    erro.hidden = false;
    return;
  }
  if (anotacaoEmEdicao) {
    Object.assign(anotacaoEmEdicao, { conteudo, pagina, texto, data });
  } else {
    tarefaDaAnotacao.anotacoes.push({ id: criarId(), data, conteudo, pagina, texto, criadaEm: Date.now() });
  }
  const editou = Boolean(anotacaoEmEdicao);
  salvarDados();
  atualizarTudo();
  buscar('#janela-anotacao').close();
  mostrarAviso(editou ? 'Anotação atualizada' : 'Anotação salva');
}

function editarAnotacao(anotacaoId) {
  const anotacao = tarefaDaAnotacao && tarefaDaAnotacao.anotacoes.find(a => a.id === anotacaoId);
  if (!anotacao) return;
  prepararFormularioAnotacao(anotacao);
  buscar('#formulario-anotacao').conteudo.focus();
  buscar('#janela-anotacao').scrollTop = 0;
}

async function removerAnotacao(anotacaoId) {
  if (!tarefaDaAnotacao) return;
  if (!(await pedirConfirmacao('Apagar esta anotação?', 'Apagar'))) return;
  tarefaDaAnotacao.anotacoes = tarefaDaAnotacao.anotacoes.filter(a => a.id !== anotacaoId);
  if (anotacaoEmEdicao && anotacaoEmEdicao.id === anotacaoId) prepararFormularioAnotacao(null);
  salvarDados();
  atualizarTudo();
  desenharHistoricoAnotacoes();
  mostrarAviso('Anotação apagada');
}

/* ---------- 7.3 Módulo e revisões ---------- */
function abrirJanelaModulo(modulo = null) {
  if (!modulo && dados.materias.length === 0) {
    mostrarAviso('Cadastre uma matéria primeiro');
    return mostrarTela('materias');
  }
  moduloEmEdicao = modulo;
  const formulario = buscar('#formulario-modulo');
  formulario.reset();
  buscar('#titulo-janela-modulo').textContent = modulo ? 'Editar módulo' : 'Terminei um módulo';
  buscar('#botao-excluir-modulo').hidden = !modulo;
  formulario.nome.value = modulo ? modulo.nome : '';
  formulario.materia.value = modulo ? modulo.materiaId : dados.materias[0].id;
  formulario.concluidoEm.value = modulo ? modulo.concluidoEm : hojeTexto();
  mostrarPreviaRevisoes();
  buscar('#janela-modulo').showModal();
}

// Mostra as datas das revisões enquanto a pessoa escolhe a data de conclusão
function mostrarPreviaRevisoes() {
  const data = buscar('#formulario-modulo').concluidoEm.value;
  if (!data) { buscar('#previa-revisoes').textContent = ''; return; }
  const datas = [0, 1, 2, 3, 4].map(indice =>
    `${diasDaRevisao(indice)}d: ${formatarDataCurta(dataParaTexto(somarDias(textoParaData(data), diasDaRevisao(indice))))}`);
  buscar('#previa-revisoes').textContent = `Revisões: ${datas.join(' · ')} · e depois a cada 30 dias.`;
}

function salvarModulo(evento) {
  const formulario = evento.target;
  if (formulario.concluidoEm.value > hojeTexto()) {
    evento.preventDefault();
    return mostrarAviso('A data de conclusão não pode ser no futuro');
  }
  const modulo = {
    id: moduloEmEdicao ? moduloEmEdicao.id : criarId(),
    nome: formulario.nome.value.trim(),
    materiaId: formulario.materia.value,
    concluidoEm: formulario.concluidoEm.value,
    revisoesFeitas: moduloEmEdicao ? moduloEmEdicao.revisoesFeitas : [],
  };
  if (moduloEmEdicao && moduloEmEdicao.tarefaId) modulo.tarefaId = moduloEmEdicao.tarefaId;
  if (moduloEmEdicao) {
    dados.modulos[dados.modulos.findIndex(m => m.id === modulo.id)] = modulo;
    // Se a matéria do módulo mudou, as questões dele acompanham
    dados.questoes.forEach(registro => { if (registro.moduloId === modulo.id) registro.materiaId = modulo.materiaId; });
  } else {
    dados.modulos.push(modulo);
  }
  salvarDados();
  atualizarTudo();
  mostrarAviso(moduloEmEdicao ? 'Módulo atualizado ✓' : 'Módulo concluído! Revisões agendadas');
}

async function excluirModulo() {
  if (!moduloEmEdicao) return;
  if (!(await pedirConfirmacao(`Excluir o módulo "${moduloEmEdicao.nome}"? As revisões e as questões registradas nele também serão apagadas.`))) return;
  dados.modulos = dados.modulos.filter(m => m.id !== moduloEmEdicao.id);
  dados.questoes = dados.questoes.filter(q => q.moduloId !== moduloEmEdicao.id);
  salvarDados();
  atualizarTudo();
  buscar('#janela-modulo').close();
  mostrarAviso('Módulo excluído');
}

async function marcarRevisaoFeita(id) {
  const modulo = dados.modulos.find(m => m.id === id);
  if (!modulo) return;
  const revisao = proximaRevisao(modulo);
  const diasQueFaltam = diasAte(revisao.prazo);
  if (diasQueFaltam > 0 && !(await pedirConfirmacao(
    `A ${revisao.nome.toLowerCase()} é só ${diasQueFaltam === 1 ? 'amanhã' : `daqui a ${diasQueFaltam} dias`}. Marcar como feita mesmo assim?`, 'Marcar'))) return;

  modulo.revisoesFeitas.push(hojeTexto());
  salvarDados();
  atualizarTudo();
  const seguinte = proximaRevisao(modulo);
  mostrarAviso(`Revisão feita! Próxima: ${formatarDataCurta(seguinte.prazo)}`);
}

function desfazerUltimaRevisao(id) {
  const modulo = dados.modulos.find(m => m.id === id);
  if (!modulo || modulo.revisoesFeitas.length === 0) return;
  modulo.revisoesFeitas.pop();
  salvarDados();
  atualizarTudo();
  mostrarAviso('Última revisão desfeita');
}

/* ---------- 7.4 Sessão manual ---------- */
function salvarSessaoManual(evento) {
  evento.preventDefault();
  const formulario = evento.target;
  const minutos = Math.round(Number(formulario.minutos.value));
  if (!formulario.materia.value) return mostrarAviso('Cadastre uma matéria primeiro');
  if (!(minutos >= 1 && minutos <= 720)) return mostrarAviso('Digite entre 1 e 720 minutos');
  if (formulario.data.value > hojeTexto()) return mostrarAviso('A data não pode ser no futuro');

  const paginas = Math.round(Number(formulario.paginas.value)) || 0;
  registrarSessao(formulario.materia.value, minutos, formulario.data.value || hojeTexto(), 'manual',
    { tipo: formulario.tipo.value, ...(paginas > 0 ? { paginas } : {}) });
  formulario.minutos.value = '';
  formulario.paginas.value = '';
  atualizarTudo();
  mostrarAviso(`${formatarDuracao(minutos)} registrados ✓`);
}

async function removerSessao(id) {
  if (!(await pedirConfirmacao('Remover esta sessão do histórico?', 'Remover'))) return;
  dados.sessoes = dados.sessoes.filter(sessao => sessao.id !== id);
  salvarDados();
  atualizarTudo();
  mostrarAviso('Sessão removida');
}


/* ---------- 7.5 Questões ---------- */
let moduloPreSelecionado = '';

function abrirJanelaQuestoes(moduloId = '') {
  if (dados.materias.length === 0) {
    mostrarAviso('Cadastre uma matéria primeiro');
    return mostrarTela('materias');
  }
  const formulario = buscar('#formulario-questoes');
  formulario.reset();
  buscar('#erro-questoes').hidden = true;
  const modulo = dados.modulos.find(m => m.id === moduloId);
  formulario.materia.value = modulo ? modulo.materiaId : (formulario.materia.value || dados.materias[0].id);
  moduloPreSelecionado = modulo ? modulo.id : '';
  preencherModulosDaMateria();
  formulario.data.value = hojeTexto();
  mostrarPreviaQuestoes();
  buscar('#janela-questoes').showModal();
}

// A lista de módulos muda conforme a matéria escolhida
function preencherModulosDaMateria() {
  const formulario = buscar('#formulario-questoes');
  const modulosDaMateria = dados.modulos.filter(m => m.materiaId === formulario.materia.value);
  buscar('#campo-modulo-questoes').innerHTML = '<option value="">Geral (sem módulo)</option>' +
    modulosDaMateria.map(m => `<option value="${m.id}">${protegerTexto(m.nome)}</option>`).join('');
  if (modulosDaMateria.some(m => m.id === moduloPreSelecionado)) formulario.modulo.value = moduloPreSelecionado;
}

// Mostra erros e aproveitamento enquanto a pessoa digita
function mostrarPreviaQuestoes() {
  const formulario = buscar('#formulario-questoes');
  const feitas = Number(formulario.feitas.value);
  const acertos = Number(formulario.acertos.value);
  const caixa = buscar('#previa-questoes');
  if (!formulario.feitas.value || formulario.acertos.value === '' || acertos > feitas) { caixa.innerHTML = ''; return; }
  const porcentagem = Math.round((acertos / feitas) * 100);
  caixa.innerHTML = `<span class="acertos">✓ ${acertos} certas</span><span class="erros">✕ ${feitas - acertos} erradas</span>
    <span class="${classeDoNivel(porcentagem)}">${porcentagem}% de acerto</span>`;
}

function salvarQuestoes(evento) {
  const formulario = evento.target;
  const feitas = Math.round(Number(formulario.feitas.value));
  const acertos = Math.round(Number(formulario.acertos.value));
  const erro = buscar('#erro-questoes');
  const mensagens = [];
  if (!(feitas >= 1)) mensagens.push('Digite quantas questões você fez.');
  else if (!(acertos >= 0)) mensagens.push('Digite quantas você acertou (pode ser 0).');
  else if (acertos > feitas) mensagens.push('Os acertos não podem ser mais do que as questões feitas.');
  if (formulario.data.value > hojeTexto()) mensagens.push('A data não pode ser no futuro.');
  if (mensagens.length) {
    evento.preventDefault();
    erro.textContent = mensagens[0];
    erro.hidden = false;
    return;
  }
  dados.questoes.push({
    id: criarId(),
    materiaId: formulario.materia.value,
    moduloId: formulario.modulo.value,
    data: formulario.data.value || hojeTexto(),
    feitas,
    acertos,
    criadoEm: Date.now(),
  });
  salvarDados();
  atualizarTudo();
  mostrarAviso(`${acertos} de ${feitas} certas (${Math.round((acertos / feitas) * 100)}%) ✓`);
}

async function removerQuestoes(id) {
  if (!(await pedirConfirmacao('Remover este registro de questões?', 'Remover'))) return;
  dados.questoes = dados.questoes.filter(registro => registro.id !== id);
  salvarDados();
  atualizarTudo();
  mostrarAviso('Registro removido');
}


/* =========================================================
   7.6 RECURSOS DE CONCURSO
   Contagem regressiva da prova, ciclo de estudos, edital
   verticalizado, simulados, calendário, tempo por tipo de
   estudo e alarme/notificações.
   ========================================================= */

/* ---------- Contagem regressiva para a prova ---------- */
function desenharCartaoProva() {
  const caixa = buscar('#cartao-prova');
  const prova = dados.prova;
  if (!prova) {
    caixa.innerHTML = `
      <div class="cartao-cabecalho"><h2>${icone('alvo')} Sua prova</h2></div>
      <p class="dica">Coloque a data da prova para ver quantos dias faltam.</p>
      <button type="button" class="botao botao-suave largura-total" data-acao="editar-prova">${icone('calendario')} Definir data da prova</button>`;
    return;
  }
  const dias = diasAte(prova.data);
  const grande = dias > 1 ? `Faltam <b>${dias}</b> dias` : dias === 1 ? 'É <b>amanhã</b>!' : dias === 0 ? '<b>É hoje!</b> Boa prova' : 'Prova realizada';
  const semanas = dias > 13 ? `${Math.floor(dias / 7)} semanas` : '';
  const edital = progressoDoEdital();
  caixa.innerHTML = `
    <div class="cartao-cabecalho">
      <h2>${icone('alvo')} ${protegerTexto(prova.nome)}</h2>
      <button type="button" class="botao-link" data-acao="editar-prova">Editar</button>
    </div>
    <p class="contagem-prova">${grande}</p>
    <p class="dica sem-margem">${formatarDataLonga(prova.data)}${semanas ? ` · cerca de ${semanas}` : ''}</p>
    ${edital.total ? `
      <div class="edital-na-prova">
        <div class="barra"><i style="width:${edital.porcentagem}%"></i></div>
        <div class="numeros-barra"><span>Edital estudado</span><span><b>${edital.porcentagem}%</b> (${edital.feitos}/${edital.total} completos)</span></div>
      </div>` : ''}`;
}

function formatarDataLonga(texto) {
  return textoParaData(texto).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function abrirJanelaProva() {
  const formulario = buscar('#formulario-prova');
  formulario.reset();
  formulario.nome.value = dados.prova ? dados.prova.nome : '';
  formulario.data.value = dados.prova ? dados.prova.data : '';
  formulario.data.min = hojeTexto();
  buscar('#botao-excluir-prova').hidden = !dados.prova;
  buscar('#janela-prova').showModal();
}

function salvarProva(evento) {
  const formulario = evento.target;
  dados.prova = { nome: formulario.nome.value.trim(), data: formulario.data.value };
  salvarDados();
  atualizarTudo();
  mostrarAviso('Data da prova salva ✓');
}

async function removerProva() {
  if (!(await pedirConfirmacao('Remover a data da prova?', 'Remover'))) return;
  dados.prova = null;
  salvarDados();
  atualizarTudo();
  buscar('#janela-prova').close();
  mostrarAviso('Data removida');
}

/* ---------- Ciclo de estudos ----------
   Uma lista de matérias com o tempo de cada uma. O app mostra qual é a
   matéria da vez; o tempo estudado nela (cronômetro ou manual) conta para
   o item atual. Quando termina o último item, começa uma nova volta. */
let cicloEmEdicao = [];

function itemAtualDoCiclo() {
  const ciclo = dados.ciclo;
  if (!ciclo.itens.length) return null;
  if (ciclo.posicao >= ciclo.itens.length) ciclo.posicao = 0;
  return ciclo.itens[ciclo.posicao];
}

function minutosNoItemAtual() {
  const item = itemAtualDoCiclo();
  if (!item) return 0;
  return somarMinutos(dados.sessoes.filter(sessao => sessao.materiaId === item.materiaId && sessao.criadaEm >= dados.ciclo.inicioEm));
}

function totalDoCiclo(itens = dados.ciclo.itens) {
  return itens.reduce((soma, item) => soma + item.minutos, 0);
}

function avancarCiclo() {
  const ciclo = dados.ciclo;
  if (!ciclo.itens.length) return;
  const concluido = minutosNoItemAtual() >= itemAtualDoCiclo().minutos;
  ciclo.posicao += 1;
  if (ciclo.posicao >= ciclo.itens.length) {
    ciclo.posicao = 0;
    ciclo.voltas += 1;
    mostrarAviso(`Volta ${ciclo.voltas} do ciclo completa! 🎉`);
  } else {
    mostrarAviso(concluido ? 'Boa! Próxima matéria do ciclo' : 'Matéria pulada');
  }
  ciclo.inicioEm = Date.now();
  salvarDados();
  atualizarTudo();
}

function estudarItemDoCiclo() {
  const item = itemAtualDoCiclo();
  if (!item) return;
  if (cronometro.fase === 'parado') {
    cronometro.materiaId = item.materiaId;
    salvarCronometro();
    preencherSeletoresDeMateria();
    atualizarCronometroNaTela();
  }
  mostrarTela('foco');
}

async function reiniciarCiclo() {
  if (!(await pedirConfirmacao('Voltar para a primeira matéria do ciclo? O tempo já estudado continua salvo no histórico.', 'Recomeçar'))) return;
  dados.ciclo.posicao = 0;
  dados.ciclo.inicioEm = Date.now();
  salvarDados();
  atualizarTudo();
  mostrarAviso('Ciclo recomeçado');
}

// Bloco com a matéria da vez (usado na visão geral e na tela do ciclo)
function blocoItemAtualDoCiclo() {
  const item = itemAtualDoCiclo();
  const materia = buscarMateria(item.materiaId);
  const feito = minutosNoItemAtual();
  const porcentagem = Math.min(100, Math.round((feito / item.minutos) * 100));
  const concluido = feito >= item.minutos;
  return `
    <div class="ciclo-atual" style="--cor-materia:${materia.cor}">
      <span class="emoji-materia" style="background:${materia.cor}40">${materia.emoji}</span>
      <div class="ciclo-atual-texto">
        <small>Agora é a vez de</small>
        <strong>${protegerTexto(materia.nome)}</strong>
      </div>
      <span class="etiqueta-suave">${dados.ciclo.posicao + 1}/${dados.ciclo.itens.length}</span>
    </div>
    <div class="barra ${concluido ? 'completa' : ''}"><i style="width:${porcentagem}%;${concluido ? '' : `background:${materia.cor}`}"></i></div>
    <div class="numeros-barra">
      <span><b>${formatarDuracao(feito)}</b> de ${formatarDuracao(item.minutos)}</span>
      <span>${concluido ? '<b>Concluída ✓</b>' : `faltam <b>${formatarDuracao(item.minutos - feito)}</b>`}</span>
    </div>
    <div class="linha-botoes">
      ${concluido
        ? `<button type="button" class="botao botao-principal crescer" data-acao="avancar-ciclo">Próxima matéria →</button>`
        : `<button type="button" class="botao botao-principal crescer" data-acao="estudar-ciclo">${icone('play', 'preenchido')} Estudar agora</button>
           <button type="button" class="botao botao-suave" data-acao="avancar-ciclo">Pular</button>`}
    </div>`;
}

function desenharCicloNaVisaoGeral() {
  const caixa = buscar('#cartao-ciclo-inicio');
  if (!itemAtualDoCiclo()) {
    caixa.innerHTML = `
      <div class="cartao-cabecalho"><h2>${icone('repetir')} Ciclo de estudos</h2></div>
      <p class="dica">Estude as matérias em sequência, cada uma com seu tempo, sem precisar decidir o que estudar.</p>
      <button type="button" class="botao botao-suave largura-total" data-acao="montar-ciclo">Montar meu ciclo</button>`;
    return;
  }
  caixa.innerHTML = `
    <div class="cartao-cabecalho">
      <h2>${icone('repetir')} Ciclo de estudos</h2>
      <button type="button" class="botao-link" data-ir-para-ciclo>Ver ciclo</button>
    </div>
    ${blocoItemAtualDoCiclo()}`;
}

function desenharCiclo() {
  const caixa = buscar('#cartao-ciclo');
  const ciclo = dados.ciclo;
  if (!ciclo.itens.length) {
    caixa.innerHTML = `<div class="cartao">${blocoVazio('repetir', 'Monte seu ciclo de estudos',
      'Coloque as matérias em sequência com o tempo de cada uma. O app mostra qual é a próxima e recomeça sozinho quando o ciclo termina.')}
      <button type="button" class="botao botao-principal largura-total" data-acao="montar-ciclo">Montar meu ciclo</button></div>`;
    return;
  }
  const feitoAtual = minutosNoItemAtual();
  const feitoNaVolta = totalDoCiclo(ciclo.itens.slice(0, ciclo.posicao)) + Math.min(feitoAtual, itemAtualDoCiclo().minutos);
  const total = totalDoCiclo();
  const lista = ciclo.itens.map((item, indice) => {
    const materia = buscarMateria(item.materiaId);
    const estado = indice < ciclo.posicao ? 'feito' : indice === ciclo.posicao ? 'atual' : 'proximo';
    const detalhe = estado === 'feito' ? 'feito ✓' : estado === 'atual' ? `${formatarDuracao(Math.min(feitoAtual, item.minutos))} de ${formatarDuracao(item.minutos)}` : formatarDuracao(item.minutos);
    return `
      <li class="item-ciclo ${estado}">
        <span class="numero-ciclo">${estado === 'feito' ? '✓' : indice + 1}</span>
        <span class="emoji-materia pequeno" style="background:${materia.cor}40">${materia.emoji}</span>
        <strong>${protegerTexto(materia.nome)}</strong>
        <span class="detalhe-ciclo">${detalhe}</span>
      </li>`;
  }).join('');
  caixa.innerHTML = `
    <div class="cartao">
      <div class="cartao-cabecalho">
        <h2>${icone('repetir')} Matéria da vez</h2>
        <span class="etiqueta-suave">${ciclo.voltas} ${ciclo.voltas === 1 ? 'volta completa' : 'voltas completas'}</span>
      </div>
      ${blocoItemAtualDoCiclo()}
    </div>
    <div class="cartao">
      <div class="cartao-cabecalho">
        <h2>Ordem do ciclo</h2>
        <button type="button" class="botao-link" data-acao="montar-ciclo">Editar</button>
      </div>
      <div class="barra"><i style="width:${total ? Math.round((feitoNaVolta / total) * 100) : 0}%"></i></div>
      <div class="numeros-barra"><span>Nesta volta: <b>${formatarDuracao(feitoNaVolta)}</b></span><span>Ciclo completo: <b>${formatarDuracao(total)}</b></span></div>
      <ol class="lista-ciclo">${lista}</ol>
      <button type="button" class="botao botao-suave largura-total" data-acao="reiniciar-ciclo">${icone('recomecar')} Recomeçar do início</button>
    </div>`;
}

function abrirJanelaCiclo() {
  if (dados.materias.length === 0) {
    mostrarAviso('Cadastre suas matérias primeiro');
    return mostrarTela('materias');
  }
  cicloEmEdicao = dados.ciclo.itens.map(item => ({ ...item }));
  if (!cicloEmEdicao.length) preencherCicloComMaterias(false);
  buscar('#botao-apagar-ciclo').hidden = !dados.ciclo.itens.length;
  buscar('#erro-ciclo').hidden = true;
  desenharItensDoCiclo();
  buscar('#janela-ciclo').showModal();
}

function preencherCicloComMaterias(redesenhar = true) {
  cicloEmEdicao = dados.materias.map(materia => ({
    id: criarId() + materia.id,
    materiaId: materia.id,
    // Começa com o tempo proporcional à meta semanal (entre 30 min e 2 h)
    minutos: Math.min(120, Math.max(30, Math.round((materia.metaSemanalHoras * 60) / 2 / 30) * 30)),
  }));
  if (redesenhar) desenharItensDoCiclo();
}

function desenharItensDoCiclo() {
  const opcoes = materiaId => dados.materias.map(materia =>
    `<option value="${materia.id}" ${materia.id === materiaId ? 'selected' : ''}>${materia.emoji} ${protegerTexto(materia.nome)}</option>`).join('');
  buscar('#itens-ciclo').innerHTML = cicloEmEdicao.length ? cicloEmEdicao.map((item, indice) => `
    <div class="item-editar-ciclo" data-indice="${indice}">
      <span class="numero-ciclo">${indice + 1}</span>
      <select class="entrada-texto" data-campo-ciclo="materiaId" aria-label="Matéria">${opcoes(item.materiaId)}</select>
      <label class="minutos-ciclo"><input class="entrada-texto" type="number" min="5" max="600" step="5" inputmode="numeric" value="${item.minutos}" data-campo-ciclo="minutos" aria-label="Minutos"><span>min</span></label>
      <div class="botoes-ordem">
        <button type="button" data-mover-ciclo="-1" aria-label="Subir" ${indice === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" data-mover-ciclo="1" aria-label="Descer" ${indice === cicloEmEdicao.length - 1 ? 'disabled' : ''}>↓</button>
        <button type="button" data-remover-item-ciclo aria-label="Remover">✕</button>
      </div>
    </div>`).join('') : '<p class="dica centro">Nenhuma matéria no ciclo ainda.</p>';
  buscar('#total-ciclo').innerHTML = cicloEmEdicao.length
    ? `Uma volta completa: <b>${formatarDuracao(totalDoCiclo(cicloEmEdicao))}</b> · ${cicloEmEdicao.length} ${cicloEmEdicao.length === 1 ? 'etapa' : 'etapas'}` : '';
}

function lidarComEdicaoDoCiclo(evento) {
  const linha = evento.target.closest('[data-indice]');
  if (!linha) return;
  const indice = Number(linha.dataset.indice);
  const campo = evento.target.dataset.campoCiclo;
  if (evento.type === 'change' && campo) {
    cicloEmEdicao[indice][campo] = campo === 'minutos' ? Math.round(Number(evento.target.value)) || 0 : evento.target.value;
    buscar('#total-ciclo').innerHTML = `Uma volta completa: <b>${formatarDuracao(totalDoCiclo(cicloEmEdicao))}</b> · ${cicloEmEdicao.length} ${cicloEmEdicao.length === 1 ? 'etapa' : 'etapas'}`;
    return;
  }
  if (evento.type !== 'click') return;
  const mover = evento.target.closest('[data-mover-ciclo]');
  if (mover) {
    const destino = indice + Number(mover.dataset.moverCiclo);
    [cicloEmEdicao[indice], cicloEmEdicao[destino]] = [cicloEmEdicao[destino], cicloEmEdicao[indice]];
    return desenharItensDoCiclo();
  }
  if (evento.target.closest('[data-remover-item-ciclo]')) {
    cicloEmEdicao.splice(indice, 1);
    desenharItensDoCiclo();
  }
}

function adicionarItemAoCiclo() {
  const ultimo = cicloEmEdicao[cicloEmEdicao.length - 1];
  const proximaMateria = dados.materias[(ultimo ? dados.materias.findIndex(m => m.id === ultimo.materiaId) + 1 : 0) % dados.materias.length];
  cicloEmEdicao.push({ id: criarId(), materiaId: proximaMateria.id, minutos: 60 });
  desenharItensDoCiclo();
}

function salvarCiclo(evento) {
  const erro = buscar('#erro-ciclo');
  const invalido = cicloEmEdicao.find(item => !(item.minutos >= 5 && item.minutos <= 600));
  if (!cicloEmEdicao.length || invalido) {
    evento.preventDefault();
    erro.textContent = !cicloEmEdicao.length ? 'Adicione pelo menos uma matéria.' : 'Cada etapa precisa ter entre 5 e 600 minutos.';
    erro.hidden = false;
    return;
  }
  // Continua na mesma etapa (se ela ainda existir e for da mesma matéria); senão, volta para o começo
  const atual = itemAtualDoCiclo();
  dados.ciclo.itens = cicloEmEdicao.map(item => ({ id: item.id || criarId(), materiaId: item.materiaId, minutos: item.minutos }));
  const novaPosicao = atual ? dados.ciclo.itens.findIndex(item => item.id === atual.id && item.materiaId === atual.materiaId) : -1;
  if (novaPosicao >= 0 && dados.ciclo.inicioEm) {
    dados.ciclo.posicao = novaPosicao;
  } else {
    dados.ciclo.posicao = 0;
    dados.ciclo.inicioEm = Date.now();
  }
  salvarDados();
  atualizarTudo();
  mostrarAviso('Ciclo salvo ✓');
}

async function apagarCiclo() {
  if (!(await pedirConfirmacao('Apagar o ciclo de estudos? Suas sessões continuam salvas.', 'Apagar'))) return;
  dados.ciclo = { itens: [], posicao: 0, inicioEm: 0, voltas: 0 };
  salvarDados();
  atualizarTudo();
  buscar('#janela-ciclo').close();
  mostrarAviso('Ciclo apagado');
}

/* ---------- Edital verticalizado ---------- */
let materiaDoEdital = null;

// Deixa "feito" e "feitoEm" de acordo com as etapas marcadas
function atualizarSituacaoDoTopico(topico) {
  const datas = ETAPAS_DO_ASSUNTO.map(etapa => topico.etapas[etapa.id]);
  topico.feito = datas.every(Boolean);
  topico.feitoEm = topico.feito ? datas.slice().sort().pop() : null;
  return topico;
}

// Assuntos antigos (só "estudado" ou não) ganham as três etapas.
// Quem já estava marcado como estudado continua completo.
function normalizarTopico(topico) {
  const etapas = {};
  ETAPAS_DO_ASSUNTO.forEach(etapa => {
    etapas[etapa.id] = topico.etapas ? topico.etapas[etapa.id] || null : (topico.feito ? topico.feitoEm || hojeTexto() : null);
  });
  return atualizarSituacaoDoTopico({ ...topico, etapas });
}

function criarTopico(nome, indice = 0) {
  return atualizarSituacaoDoTopico({ id: criarId() + indice, nome: nome.slice(0, 200), etapas: { teoria: null, revisao: null, questoes: null } });
}

// Progresso: a porcentagem conta as etapas (cada assunto vale 3 etapas)
function progressoDoEdital(materias = dados.materias) {
  const topicos = materias.flatMap(materia => materia.topicos || []);
  const porEtapa = {};
  ETAPAS_DO_ASSUNTO.forEach(etapa => { porEtapa[etapa.id] = topicos.filter(t => t.etapas && t.etapas[etapa.id]).length; });
  const etapasFeitas = Object.values(porEtapa).reduce((soma, n) => soma + n, 0);
  const totalDeEtapas = topicos.length * ETAPAS_DO_ASSUNTO.length;
  return {
    total: topicos.length,
    feitos: topicos.filter(topico => topico.feito).length,
    porEtapa,
    porcentagem: totalDeEtapas ? Math.round((etapasFeitas / totalDeEtapas) * 100) : 0,
  };
}

function blocoEtapasDoEdital(progresso) {
  return `<div class="etapas-edital">${ETAPAS_DO_ASSUNTO.map(etapa => `
    <div><span>${etapa.nome}</span><b>${progresso.porEtapa[etapa.id]}<small>/${progresso.total}</small></b></div>`).join('')}</div>`;
}

function desenharEdital() {
  const caixa = buscar('#cartao-edital');
  const botaoColar = '<button type="button" class="botao botao-suave largura-total" data-acao="colar-edital">' + icone('tarefas') + ' Colar o edital inteiro</button>';
  if (dados.materias.length === 0) {
    caixa.innerHTML = `<div class="cartao">${blocoVazio('tarefas', 'Nada por aqui ainda', 'Cole o edital inteiro e o app cria as matérias e os assuntos para você.')}
      ${botaoColar.replace('botao-suave', 'botao-principal')}</div>`;
    return;
  }
  const geral = progressoDoEdital();
  const linhas = dados.materias.map(materia => {
    const progresso = progressoDoEdital([materia]);
    return `
      <button type="button" class="linha-edital" data-abrir-edital="${materia.id}">
        <span class="emoji-materia pequeno" style="background:${materia.cor}40">${materia.emoji}</span>
        <div class="linha-edital-texto">
          <div class="linha-edital-topo"><strong>${protegerTexto(materia.nome)}</strong>
            <span>${progresso.total ? `${progresso.feitos}/${progresso.total} · <b>${progresso.porcentagem}%</b>` : 'Adicionar assuntos'}</span></div>
          <div class="barra"><i style="width:${progresso.porcentagem}%;background:${materia.cor}"></i></div>
        </div>
      </button>`;
  }).join('');
  caixa.innerHTML = `
    <div class="cartao">
      <div class="cartao-cabecalho"><h2>${icone('tarefas')} Edital verticalizado</h2></div>
      ${geral.total ? `
        <div class="barra grossa ${geral.porcentagem === 100 ? 'completa' : ''}"><i style="width:${geral.porcentagem}%"></i></div>
        <div class="numeros-barra"><span><b>${geral.feitos}</b> de ${geral.total} assuntos completos</span><span><b>${geral.porcentagem}%</b></span></div>
        ${blocoEtapasDoEdital(geral)}`
        : '<p class="dica">Cole o edital inteiro aqui embaixo, ou toque em uma matéria e cole só os assuntos dela. Depois, marque a teoria, a revisão e as questões de cada assunto.</p>'}
      ${botaoColar}
    </div>
    <div class="cartao lista-edital">${linhas}</div>`;
}

function abrirJanelaEdital(materiaId) {
  materiaDoEdital = dados.materias.find(materia => materia.id === materiaId);
  if (!materiaDoEdital) return;
  buscar('#formulario-edital').reset();
  buscar('#titulo-janela-edital').textContent = `${materiaDoEdital.emoji} ${materiaDoEdital.nome}`;
  desenharTopicosDoEdital();
  buscar('#janela-edital').showModal();
}

function desenharTopicosDoEdital() {
  const topicos = materiaDoEdital.topicos;
  const progresso = progressoDoEdital([materiaDoEdital]);
  buscar('#progresso-edital-materia').innerHTML = topicos.length ? `
    <div class="barra"><i style="width:${progresso.porcentagem}%"></i></div>
    <div class="numeros-barra"><span><b>${progresso.feitos}</b> de ${progresso.total} completos</span><span><b>${progresso.porcentagem}%</b></span></div>
    ${blocoEtapasDoEdital(progresso)}` : '';
  buscar('#lista-topicos').innerHTML = topicos.length ? `<p class="grupo-titulo">Assuntos (${topicos.length})</p>` + topicos.map(topico => `
    <div class="item-topico ${topico.feito ? 'feito' : ''}">
      <button type="button" class="caixa-marcar ${topico.feito ? 'marcada' : ''}" data-marcar-topico="${topico.id}"
        aria-label="${topico.feito ? 'Desmarcar todas as etapas' : 'Marcar todas as etapas'}">${topico.feito ? '✓' : ''}</button>
      <div class="item-topico-texto">
        <span>${protegerTexto(topico.nome)}</span>
        ${topico.feito && topico.feitoEm ? `<small>completo ${quandoFoi(topico.feitoEm).toLowerCase()}</small>` : ''}
        <div class="etapas-topico">${ETAPAS_DO_ASSUNTO.map(etapa => {
          const data = topico.etapas[etapa.id];
          return `<button type="button" class="etapa-topico ${data ? 'marcada' : ''}" data-etapa-topico="${topico.id}" data-etapa="${etapa.id}"
            title="${data ? `${etapa.nome}: feita ${quandoFoi(data).toLowerCase()}` : `Marcar ${etapa.nome.toLowerCase()}`}">${data ? '✓ ' : ''}${etapa.nome}</button>`;
        }).join('')}</div>
      </div>
      <button type="button" class="botao-remover" data-remover-topico="${topico.id}" aria-label="Apagar assunto">✕</button>
    </div>`).join('') : '';
}

// Tira acentos e deixa em minúsculas, para comparar nomes
function nomeParaComparar(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// Limpa o nome de um assunto: tira número, marcador e ponto final
function limparAssunto(texto) {
  return texto.replace(/\s+/g, ' ').replace(/^[\s\-–•*·▪●○◦>\d.)]+(?=\S)/, '').replace(/[\s.;,:]+$/, '').trim();
}

// Separa um texto em assuntos.
// Entende "1 Assunto. 2 Outro. 2.1 Detalhe." (mesmo na mesma linha ou quebrado em várias linhas),
// listas com marcadores e listas simples, um assunto por linha.
function separarAssuntos(texto) {
  const original = texto.replace(/\r/g, '').trim();
  if (!original) return [];
  // Procura números de item. Só aceita a sequência certa (1, 2, 2.1, 3...),
  // para não confundir com "art. 37" ou "Lei 8.112".
  const marcador = /(^|\n|[.;:]\s+)(\d{1,2}(?:\.\d{1,2}){0,3})[.)\-–]?\s+(?=[A-Za-zÀ-ÿ"“(])/g;
  const cortes = [];
  let ultimoPrincipal = 0;
  let achou;
  while ((achou = marcador.exec(original))) {
    const partes = achou[2].split('.').map(Number);
    const principal = partes[0];
    const aceita = cortes.length === 0
      ? principal <= 2
      : principal === ultimoPrincipal + 1 || (principal === ultimoPrincipal && partes.length > 1);
    if (aceita) {
      cortes.push(achou.index + achou[1].length);
      ultimoPrincipal = principal;
    }
    if (achou[0].length === 0) marcador.lastIndex++;
  }
  let pedacos;
  if (cortes.length >= 2 || (cortes.length === 1 && cortes[0] === 0)) {
    pedacos = cortes.map((inicio, indice) => original.slice(inicio, cortes[indice + 1] ?? original.length));
    const antes = original.slice(0, cortes[0]);
    if (limparAssunto(antes).length > 2) pedacos.unshift(antes);
  } else {
    const linhas = original.split('\n').map(linha => linha.trim()).filter(Boolean);
    pedacos = linhas.length === 1 && linhas[0].includes(';') ? linhas[0].split(';') : linhas;
  }
  const vistos = new Set();
  return pedacos.map(limparAssunto).filter(nome => {
    const chave = nomeParaComparar(nome);
    if (nome.length < 2 || !chave || vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });
}

function adicionarTopicos(evento) {
  evento.preventDefault();
  const campo = evento.target.novos;
  const jaExistem = new Set(materiaDoEdital.topicos.map(t => nomeParaComparar(t.nome)));
  const nomes = separarAssuntos(campo.value).filter(nome => !jaExistem.has(nomeParaComparar(nome)));
  if (!nomes.length) return mostrarAviso(campo.value.trim() ? 'Esses assuntos já estão na lista' : 'Escreva pelo menos um assunto');
  nomes.forEach((nome, indice) => materiaDoEdital.topicos.push(criarTopico(nome, indice)));
  campo.value = '';
  salvarDados();
  atualizarTudo();
  desenharTopicosDoEdital();
  mostrarAviso(nomes.length === 1 ? 'Assunto adicionado' : `${nomes.length} assuntos adicionados`);
}

// Toque no círculo: marca as três etapas de uma vez (ou desmarca todas)
function marcarTopico(id) {
  const topico = materiaDoEdital && materiaDoEdital.topicos.find(t => t.id === id);
  if (!topico) return;
  const marcar = !topico.feito;
  ETAPAS_DO_ASSUNTO.forEach(etapa => {
    topico.etapas[etapa.id] = marcar ? topico.etapas[etapa.id] || hojeTexto() : null;
  });
  atualizarSituacaoDoTopico(topico);
  salvarDados();
  atualizarTudo();
  desenharTopicosDoEdital();
}

function marcarEtapaDoTopico(id, etapaId) {
  const topico = materiaDoEdital && materiaDoEdital.topicos.find(t => t.id === id);
  if (!topico || !ETAPAS_DO_ASSUNTO.some(etapa => etapa.id === etapaId)) return;
  topico.etapas[etapaId] = topico.etapas[etapaId] ? null : hojeTexto();
  atualizarSituacaoDoTopico(topico);
  salvarDados();
  atualizarTudo();
  desenharTopicosDoEdital();
  if (topico.feito) mostrarAviso('Assunto completo ✓');
}

async function removerTopico(id) {
  if (!(await pedirConfirmacao('Apagar este assunto do edital?', 'Apagar'))) return;
  materiaDoEdital.topicos = materiaDoEdital.topicos.filter(t => t.id !== id);
  salvarDados();
  atualizarTudo();
  desenharTopicosDoEdital();
}

/* ---------- Colar o edital inteiro ---------- */
let editalLido = []; // [{ nome, assuntos: [...], usar: true }]

const PALAVRAS_PEQUENAS = ['a', 'o', 'e', 'à', 'ao', 'as', 'os', 'da', 'de', 'do', 'das', 'dos', 'em', 'na', 'no', 'nas', 'nos', 'para', 'com', 'por'];

// "LÍNGUA PORTUGUESA" vira "Língua Portuguesa"
function nomeDeMateriaBonito(texto) {
  const limpo = texto.replace(/\s+/g, ' ').replace(/[\s:.\-–]+$/, '').trim();
  const letras = limpo.match(/\p{L}/gu) || [];
  const maiusculas = letras.filter(letra => letra === letra.toUpperCase() && letra !== letra.toLowerCase()).length;
  if (letras.length && maiusculas / letras.length < 0.8) return limpo.slice(0, 60);
  return limpo.toLowerCase().split(' ').map((palavra, indice) =>
    indice > 0 && PALAVRAS_PEQUENAS.includes(palavra) ? palavra
      : /^(i{1,3}|iv|v|vi{1,3}|ix|x)$/.test(palavra) ? palavra.toUpperCase()
      : palavra.charAt(0).toUpperCase() + palavra.slice(1)).join(' ').slice(0, 60);
}

// A linha é o nome de uma matéria? (em MAIÚSCULAS ou terminando com dois-pontos)
function ehNomeDeMateria(linha) {
  if (linha.length < 3 || linha.length > 90 || /^[\d\-–•*·▪●○◦>]/.test(linha)) return false;
  if (/:$/.test(linha) && linha.length <= 80) return true;
  const letras = linha.match(/\p{L}/gu) || [];
  if (letras.length < 3) return false;
  const maiusculas = letras.filter(letra => letra === letra.toUpperCase() && letra !== letra.toLowerCase()).length;
  return maiusculas / letras.length >= 0.8;
}

// Lê o edital inteiro e separa por matéria
function lerEditalCompleto(texto) {
  const blocos = [];
  let atual = null;
  const novaMateria = nome => { atual = { nome: nomeDeMateriaBonito(nome), linhas: [] }; blocos.push(atual); };
  texto.replace(/\r/g, '').split('\n').map(linha => linha.trim()).filter(Boolean).forEach(linha => {
    // "LÍNGUA PORTUGUESA: 1 Compreensão de textos. 2 ..."
    const comDoisPontos = linha.match(/^([^:\d][^:]{1,80}?):\s*(.+)$/);
    if (comDoisPontos && (ehNomeDeMateria(comDoisPontos[1]) || /^\d/.test(comDoisPontos[2]))) {
      novaMateria(comDoisPontos[1]);
      atual.linhas.push(comDoisPontos[2]);
      return;
    }
    // "LÍNGUA PORTUGUESA 1 Compreensão de textos..."
    const semDoisPontos = linha.match(/^([A-ZÀ-Ý][A-ZÀ-Ý\s,ºª\-–]{3,80}?)\s+(1[.)\-–]?\s.+)$/);
    if (semDoisPontos && ehNomeDeMateria(semDoisPontos[1])) {
      novaMateria(semDoisPontos[1]);
      atual.linhas.push(semDoisPontos[2]);
      return;
    }
    if (ehNomeDeMateria(linha)) return novaMateria(linha);
    if (atual) atual.linhas.push(linha);
  });
  // Títulos sem assuntos logo abaixo (ex.: "CONHECIMENTOS BÁSICOS") são ignorados.
  // Matérias com o mesmo nome são juntadas.
  const materias = [];
  blocos.forEach(bloco => {
    const assuntos = separarAssuntos(bloco.linhas.join('\n'));
    if (!assuntos.length || !nomeParaComparar(bloco.nome)) return;
    const igual = materias.find(m => nomeParaComparar(m.nome) === nomeParaComparar(bloco.nome));
    if (igual) {
      const vistos = new Set(igual.assuntos.map(nomeParaComparar));
      igual.assuntos.push(...assuntos.filter(a => !vistos.has(nomeParaComparar(a))));
    } else {
      materias.push({ nome: bloco.nome, assuntos, usar: true });
    }
  });
  return materias;
}

// Escolhe um ícone pelo nome da matéria
function emojiParaMateria(nome) {
  const n = nomeParaComparar(nome);
  const regras = [
    [/redacao|discursiva/, '✍️'], [/portugu|lingua|literatura|gramatic|ingles|espanhol|idioma/, '🗣️'],
    [/raciocinio|logic/, '🧠'], [/matematic|financeira|estatistic|contabil|economia/, '🧮'],
    [/direito|legislacao|lei |etica|constitucion|administrativ|penal|civil|tributari/, '🏛️'],
    [/informatica|computa|tecnologia|dados|programa/, '💻'], [/biolog|saude|enfermagem|anatomia/, '🧬'],
    [/quimic/, '🧪'], [/fisica/, '⚛️'], [/geograf|meio ambiente|atualidade/, '🌍'], [/histori/, '📜'],
    [/arte/, '🎨'], [/music/, '🎵'], [/filosof|sociolog/, '🧠'], [/admin|gestao|arquivo/, '📊'],
  ];
  const achado = regras.find(([regra]) => regra.test(n + ' '));
  return achado ? achado[1] : '📚';
}

function abrirJanelaColarEdital() {
  editalLido = [];
  buscar('#formulario-colar-edital').reset();
  desenharPreviaDoEdital();
  buscar('#janela-colar-edital').showModal();
}

function lerEditalColado() {
  editalLido = lerEditalCompleto(buscar('#formulario-colar-edital').texto.value);
  desenharPreviaDoEdital(true);
}

function desenharPreviaDoEdital(depoisDeLer = false) {
  const area = buscar('#previa-colar-edital');
  const botao = buscar('#botao-importar-edital');
  if (!editalLido.length) {
    area.innerHTML = depoisDeLer ? `<p class="mensagem-erro">Não encontrei as matérias. Deixe o nome de cada matéria numa linha só,
      em MAIÚSCULAS ou terminando com dois-pontos, antes dos assuntos dela.</p>` : '';
    botao.hidden = true;
    return;
  }
  const existentes = dados.materias.map(m => nomeParaComparar(m.nome));
  const escolhidas = editalLido.filter(m => m.usar);
  const totalDeAssuntos = escolhidas.reduce((soma, m) => soma + m.assuntos.length, 0);
  area.innerHTML = `<p class="grupo-titulo">Encontrei ${editalLido.length} ${editalLido.length === 1 ? 'matéria' : 'matérias'}</p>` +
    editalLido.map((materia, indice) => `
      <label class="previa-materia ${materia.usar ? '' : 'desligada'}">
        <input type="checkbox" data-usar-materia="${indice}" ${materia.usar ? 'checked' : ''}>
        <span class="emoji-materia pequeno">${emojiParaMateria(materia.nome)}</span>
        <span class="previa-materia-texto">
          <strong>${protegerTexto(materia.nome)}</strong>
          <small>${materia.assuntos.length} ${materia.assuntos.length === 1 ? 'assunto' : 'assuntos'}
            ${existentes.includes(nomeParaComparar(materia.nome)) ? ' · <b>já existe: os assuntos novos serão somados</b>' : ' · matéria nova'}</small>
          <em>${materia.assuntos.slice(0, 3).map(protegerTexto).join(' · ')}${materia.assuntos.length > 3 ? ' …' : ''}</em>
        </span>
      </label>`).join('');
  botao.hidden = false;
  botao.disabled = !escolhidas.length;
  botao.textContent = escolhidas.length
    ? `Importar ${escolhidas.length} ${escolhidas.length === 1 ? 'matéria' : 'matérias'} e ${totalDeAssuntos} assuntos`
    : 'Escolha pelo menos uma matéria';
}

function importarEditalColado() {
  const escolhidas = editalLido.filter(m => m.usar);
  if (!escolhidas.length) return;
  let novasMaterias = 0;
  let novosAssuntos = 0;
  escolhidas.forEach(materiaLida => {
    let materia = dados.materias.find(m => nomeParaComparar(m.nome) === nomeParaComparar(materiaLida.nome));
    if (!materia) {
      const quantas = dados.materias.length;
      materia = {
        id: criarId() + novasMaterias, nome: materiaLida.nome, emoji: emojiParaMateria(materiaLida.nome),
        cor: CORES_MATERIA[quantas % CORES_MATERIA.length], metaSemanalHoras: 2, topicos: [],
      };
      dados.materias.push(materia);
      novasMaterias++;
    }
    const jaExistem = new Set(materia.topicos.map(t => nomeParaComparar(t.nome)));
    materiaLida.assuntos.filter(nome => !jaExistem.has(nomeParaComparar(nome))).forEach((nome, indice) => {
      materia.topicos.push(criarTopico(nome, indice));
      novosAssuntos++;
    });
  });
  salvarDados();
  atualizarTudo();
  buscar('#janela-colar-edital').close();
  mostrarAviso(`Edital importado: ${novosAssuntos} assuntos${novasMaterias ? ` e ${novasMaterias} matérias novas` : ''} ✓`);
}

/* ---------- Simulados ---------- */
let simuladoEmEdicao = null;

function porcentagemDoSimulado(simulado) {
  return simulado.total ? Math.round((simulado.acertos / simulado.total) * 100) : 0;
}

function desenharSimulados() {
  const caixa = buscar('#area-simulados');
  const lista = [...dados.simulados].sort((a, b) => a.data.localeCompare(b.data) || a.criadoEm - b.criadoEm);
  if (!lista.length) {
    caixa.innerHTML = `<div class="cartao">${blocoVazio('prova', 'Nada por aqui ainda', 'Registre seus simulados para ver se a sua nota está subindo.')}</div>`;
    return;
  }
  const notas = lista.map(porcentagemDoSimulado);
  const ultimo = notas[notas.length - 1];
  const media = Math.round(notas.reduce((a, b) => a + b, 0) / notas.length);
  const melhor = Math.max(...notas);
  const diferenca = notas.length > 1 ? ultimo - notas[notas.length - 2] : null;
  caixa.innerHTML = `
    <div class="cartoes-numeros">
      <div class="cartao numero numero-hoje"><span class="numero-rotulo">Último</span><strong>${ultimo}%</strong>
        <small>${diferenca === null ? 'primeiro simulado' : diferenca > 0 ? `▲ ${diferenca} pontos` : diferenca < 0 ? `▼ ${-diferenca} pontos` : 'igual ao anterior'}</small></div>
      <div class="cartao numero numero-sequencia"><span class="numero-rotulo">Média</span><strong>${media}%</strong><small>${lista.length} ${lista.length === 1 ? 'simulado' : 'simulados'}</small></div>
      <div class="cartao numero numero-pendencias"><span class="numero-rotulo">Melhor</span><strong>${melhor}%</strong><small>sua melhor nota</small></div>
    </div>
    <div class="cartao">
      <h2>${icone('tendencia')} Evolução</h2>
      ${lista.length > 1 ? desenharLinhaDosSimulados(lista) : '<p class="dica sem-margem">Registre mais um simulado para ver o gráfico de evolução.</p>'}
    </div>
    <div class="cartao">
      <h2>Todos os simulados</h2>
      ${[...lista].reverse().map(simulado => {
        const nota = porcentagemDoSimulado(simulado);
        return `
          <button type="button" class="item-simulado" data-editar-simulado="${simulado.id}">
            <div><strong>${protegerTexto(simulado.nome)}</strong><small>${formatarDataCurta(simulado.data)} · ${simulado.acertos} de ${simulado.total} questões</small></div>
            <span class="nota-simulado ${classeDoNivel(nota)}">${nota}%</span>
          </button>`;
      }).join('')}
    </div>`;
}

function desenharLinhaDosSimulados(lista) {
  const largura = 340, altura = 180, margemTopo = 22, margemBaixo = 26, margemLados = 22;
  const alturaUtil = altura - margemTopo - margemBaixo;
  const passo = (largura - margemLados * 2) / (lista.length - 1);
  const pontos = lista.map((simulado, indice) => ({
    x: margemLados + passo * indice,
    y: margemTopo + alturaUtil * (1 - porcentagemDoSimulado(simulado) / 100),
    nota: porcentagemDoSimulado(simulado),
    simulado,
  }));
  const mostrarRotulo = indice => lista.length <= 8 || indice === 0 || indice === lista.length - 1 || indice % Math.ceil(lista.length / 6) === 0;
  const grade = [0, 50, 100].map(valor => {
    const y = margemTopo + alturaUtil * (1 - valor / 100);
    return `<line x1="${margemLados}" x2="${largura - margemLados}" y1="${y}" y2="${y}" style="stroke:var(--cor-borda)" stroke-dasharray="${valor ? '3 4' : ''}"/>
      <text x="2" y="${y + 4}" style="font-size:9px">${valor}</text>`;
  }).join('');
  return `
    <div class="grafico">
      <svg viewBox="0 0 ${largura} ${altura}" role="img" aria-label="Evolução das notas dos simulados">
        ${grade}
        <polyline points="${pontos.map(p => `${p.x},${p.y}`).join(' ')}" fill="none" style="stroke:var(--primaria)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
        ${pontos.map((p, indice) => `
          <circle cx="${p.x}" cy="${p.y}" r="4" style="fill:var(--cor-cartao);stroke:var(--primaria)" stroke-width="2"><title>${protegerTexto(p.simulado.nome)}: ${p.nota}%</title></circle>
          ${mostrarRotulo(indice) ? `<text x="${p.x}" y="${p.y - 9}" text-anchor="middle" class="rotulo-valor">${p.nota}%</text>
          <text x="${p.x}" y="${altura - 8}" text-anchor="middle">${formatarDataCurta(p.simulado.data)}</text>` : ''}`).join('')}
      </svg>
    </div>`;
}

function abrirJanelaSimulado(simulado = null) {
  simuladoEmEdicao = simulado;
  const formulario = buscar('#formulario-simulado');
  formulario.reset();
  buscar('#erro-simulado').hidden = true;
  buscar('#titulo-janela-simulado').textContent = simulado ? 'Editar simulado' : 'Registrar simulado';
  buscar('#botao-excluir-simulado').hidden = !simulado;
  formulario.nome.value = simulado ? simulado.nome : `Simulado ${dados.simulados.length + 1}`;
  formulario.total.value = simulado ? simulado.total : '';
  formulario.acertos.value = simulado ? simulado.acertos : '';
  formulario.data.value = simulado ? simulado.data : hojeTexto();
  mostrarPreviaSimulado();
  buscar('#janela-simulado').showModal();
}

function mostrarPreviaSimulado() {
  const formulario = buscar('#formulario-simulado');
  const total = Number(formulario.total.value), acertos = Number(formulario.acertos.value);
  buscar('#previa-simulado').innerHTML = total > 0 && acertos >= 0 && acertos <= total
    ? `Nota: <b>${Math.round((acertos / total) * 100)}%</b> · ${total - acertos} ${total - acertos === 1 ? 'erro' : 'erros'}` : '';
}

function salvarSimulado(evento) {
  const formulario = evento.target;
  const total = Math.round(Number(formulario.total.value));
  const acertos = Math.round(Number(formulario.acertos.value));
  if (!(total >= 1) || !(acertos >= 0) || acertos > total) {
    evento.preventDefault();
    const erro = buscar('#erro-simulado');
    erro.textContent = 'O número de acertos não pode ser maior que o total de questões.';
    erro.hidden = false;
    return;
  }
  const simulado = {
    id: simuladoEmEdicao ? simuladoEmEdicao.id : criarId(),
    nome: formulario.nome.value.trim(),
    data: formulario.data.value || hojeTexto(),
    total, acertos,
    criadoEm: simuladoEmEdicao ? simuladoEmEdicao.criadoEm : Date.now(),
  };
  if (simuladoEmEdicao) dados.simulados[dados.simulados.findIndex(s => s.id === simulado.id)] = simulado;
  else dados.simulados.push(simulado);
  salvarDados();
  atualizarTudo();
  mostrarAviso(simuladoEmEdicao ? 'Simulado atualizado ✓' : `Simulado salvo: ${porcentagemDoSimulado(simulado)}%`);
}

async function excluirSimulado() {
  if (!simuladoEmEdicao) return;
  if (!(await pedirConfirmacao(`Excluir "${simuladoEmEdicao.nome}"?`))) return;
  dados.simulados = dados.simulados.filter(s => s.id !== simuladoEmEdicao.id);
  salvarDados();
  atualizarTudo();
  buscar('#janela-simulado').close();
  mostrarAviso('Simulado excluído');
}

/* ---------- Tempo por tipo de estudo ---------- */
let periodoTempo = '30';

function desenharTempo() {
  const caixa = buscar('#area-tempo');
  const limite = periodoTempo === 'tudo' ? '' : dataParaTexto(somarDias(textoParaData(hojeTexto()), -(Number(periodoTempo) - 1)));
  const sessoes = dados.sessoes.filter(sessao => !limite || sessao.data >= limite);
  if (!sessoes.length) {
    caixa.innerHTML = `<div class="cartao">${blocoVazio('ampulheta', 'Nada por aqui ainda', 'Suas horas de estudo aparecem aqui, separadas por tipo e por matéria.')}</div>`;
    return;
  }
  const total = somarMinutos(sessoes);
  const dias = new Set(sessoes.map(sessao => sessao.data)).size;
  const paginas = sessoes.reduce((soma, sessao) => soma + (Number(sessao.paginas) || 0), 0);
  const barras = grupos => {
    const maior = Math.max(...grupos.map(g => g.minutos));
    return grupos.filter(g => g.minutos > 0).sort((a, b) => b.minutos - a.minutos).map(g => `
      <div class="linha-tempo">
        <span class="linha-tempo-nome">${g.nome}</span>
        <div class="barra"><i style="width:${(g.minutos / maior) * 100}%;${g.cor ? `background:${g.cor}` : ''}"></i></div>
        <span class="linha-tempo-valor">${formatarDuracao(g.minutos)} <small>${Math.round((g.minutos / total) * 100)}%</small></span>
      </div>`).join('');
  };
  const porTipo = [...TIPOS_ESTUDO, { id: '', nome: 'Sem tipo' }].map(tipo => ({
    nome: tipo.nome,
    minutos: somarMinutos(sessoes.filter(sessao => (sessao.tipo || '') === tipo.id)),
  }));
  const porMateria = dados.materias.map(materia => ({
    nome: `${materia.emoji} ${protegerTexto(materia.nome)}`,
    cor: materia.cor,
    minutos: somarMinutos(sessoes.filter(sessao => sessao.materiaId === materia.id)),
  }));
  caixa.innerHTML = `
    <div class="cartoes-numeros">
      <div class="cartao numero numero-hoje"><span class="numero-rotulo">Total</span><strong>${formatarDuracao(total)}</strong><small>${sessoes.length} sessões</small></div>
      <div class="cartao numero numero-sequencia"><span class="numero-rotulo">Média</span><strong>${formatarDuracao(total / dias)}</strong><small>por dia estudado</small></div>
      <div class="cartao numero numero-pendencias"><span class="numero-rotulo">Páginas</span><strong>${paginas}</strong><small>páginas lidas</small></div>
    </div>
    <div class="grade-duas-colunas">
      <div class="cartao"><h2>Por tipo de estudo</h2>${barras(porTipo)}</div>
      <div class="cartao"><h2>Por matéria</h2>${barras(porMateria)}</div>
    </div>`;
}

/* ---------- Calendário de estudos ---------- */
let visaoDoMes = 'grafico';

function escolherVisaoDoMes(visao) {
  visaoDoMes = visao;
  buscarTodos('[data-visao-mes]').forEach(botao => botao.classList.toggle('ativo', botao.dataset.visaoMes === visao));
  buscar('#grafico-mes').hidden = visao !== 'grafico';
  buscar('#calendario-mes').hidden = visao !== 'calendario';
  if (visao === 'calendario') desenharCalendarioDoMes(); else desenharGraficoDoMes();
}

function desenharCalendarioDoMes() {
  if (visaoDoMes !== 'calendario') return;
  const hoje = textoParaData(hojeTexto());
  if (!mesDoGrafico) mesDoGrafico = { ano: hoje.getFullYear(), mes: hoje.getMonth() };
  const { ano, mes } = mesDoGrafico;
  const diasNoMes = new Date(ano, mes + 1, 0).getDate();
  const primeiroDiaDaSemana = new Date(ano, mes, 1).getDay();
  const metaDiaria = metaSemanalMinutos() / 7;
  const minutosDoMes = [];
  for (let dia = 1; dia <= diasNoMes; dia++) minutosDoMes.push(minutosNoDia(dataParaTexto(new Date(ano, mes, dia))));
  const referencia = metaDiaria > 0 ? metaDiaria : Math.max(...minutosDoMes, 1);
  const nivel = minutos => minutos <= 0 ? 0 : minutos < referencia * 0.5 ? 1 : minutos < referencia ? 2 : 3;

  const celulas = [];
  for (let vazio = 0; vazio < primeiroDiaDaSemana; vazio++) celulas.push('<span class="dia-calendario vazio"></span>');
  minutosDoMes.forEach((minutos, indice) => {
    const data = dataParaTexto(new Date(ano, mes, indice + 1));
    const ehHoje = data === hojeTexto();
    const futuro = data > hojeTexto();
    celulas.push(`
      <button type="button" class="dia-calendario nivel-${nivel(minutos)} ${ehHoje ? 'hoje' : ''} ${futuro ? 'futuro' : ''}" data-dia-calendario="${data}" ${futuro ? 'disabled' : ''}
        aria-label="${formatarDataCurta(data)}: ${minutos ? formatarDuracao(minutos) : 'sem estudo'}">
        <span>${indice + 1}</span>${minutos ? `<small>${formatarDuracaoCurta(minutos)}</small>` : ''}
      </button>`);
  });
  const diasEstudados = minutosDoMes.filter(m => m > 0).length;
  const total = minutosDoMes.reduce((a, b) => a + b, 0);
  buscar('#calendario-mes').innerHTML = `
    <div class="calendario">
      ${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(letra => `<span class="dia-semana">${letra}</span>`).join('')}
      ${celulas.join('')}
    </div>
    <div class="legenda-calendario">
      <span><i class="nivel-0"></i>sem estudo</span><span><i class="nivel-1"></i>pouco</span><span><i class="nivel-2"></i>bom</span><span><i class="nivel-3"></i>${metaDiaria > 0 ? 'meta batida' : 'muito'}</span>
    </div>
    <p class="dica centro">Estudou em <b>${diasEstudados}</b> ${diasEstudados === 1 ? 'dia' : 'dias'} deste mês · total de <b>${formatarDuracao(total)}</b></p>`;
}

function mostrarDiaDoCalendario(data) {
  const sessoes = dados.sessoes.filter(sessao => sessao.data === data);
  if (!sessoes.length) return mostrarAviso(`${formatarDataCurta(data)}: nenhum estudo registrado`);
  const porMateria = dados.materias
    .map(materia => ({ materia, minutos: somarMinutos(sessoes.filter(s => s.materiaId === materia.id)) }))
    .filter(item => item.minutos > 0)
    .map(item => `${item.materia.emoji} ${formatarDuracaoCurta(item.minutos)}`);
  mostrarAviso(`${formatarDataCurta(data)}: ${formatarDuracao(somarMinutos(sessoes))} · ${porMateria.join(' ')}`);
}

/* ---------- Alarme e notificações ----------
   O alarme toca e vibra quando o foco ou a pausa terminam. Com as
   notificações ligadas, o aviso também aparece fora do app (com o app
   aberto em segundo plano). */
const CHAVE_NOTIFICACOES = 'meus-estudos-notificacoes';
const CHAVE_AVISO_REVISOES = 'meus-estudos-aviso-revisoes';

function notificacoesLigadas() {
  return 'Notification' in window && Notification.permission === 'granted' && localStorage.getItem(CHAVE_NOTIFICACOES) === 'sim';
}

function desenharAreaNotificacoes() {
  const area = buscar('#area-notificacoes');
  const suporta = 'Notification' in window;
  let conteudo = '<p class="dica">Quando o foco ou a pausa terminam, o app toca um alarme e vibra o celular.</p>';
  if (!suporta) {
    conteudo += '<p class="dica sem-margem">Este navegador não mostra notificações. No iPhone, instale o app na tela de início para ativar.</p>';
  } else if (Notification.permission === 'denied') {
    conteudo += '<p class="dica sem-margem">As notificações estão bloqueadas. Para liberar, toque no cadeado ao lado do endereço do site → Permissões → Notificações.</p>';
  } else if (notificacoesLigadas()) {
    conteudo += `<p class="instalado">${icone('check')} Notificações ligadas</p>
      <p class="dica">Você recebe um aviso quando o foco terminar, mesmo usando outro app (com o Meus Estudos aberto em segundo plano).</p>
      <button type="button" class="botao botao-suave largura-total" data-acao="desligar-notificacoes">Desligar notificações</button>`;
  } else {
    conteudo += `<button type="button" class="botao botao-principal largura-total" data-acao="ligar-notificacoes">${icone('sino')} Ligar notificações</button>`;
  }
  conteudo += '<button type="button" class="botao botao-suave largura-total" data-acao="testar-alarme" style="margin-top:8px">Testar alarme</button>';
  area.innerHTML = conteudo;
}

async function ligarNotificacoes() {
  try {
    const resposta = await Notification.requestPermission();
    if (resposta === 'granted') {
      localStorage.setItem(CHAVE_NOTIFICACOES, 'sim');
      notificar('Notificações ligadas', 'Você vai receber um aviso quando o foco terminar.', true);
      mostrarAviso('Notificações ligadas ✓');
    } else {
      mostrarAviso('Permissão não concedida');
    }
  } catch { mostrarAviso('Não foi possível ligar as notificações'); }
  desenharAreaNotificacoes();
}

function desligarNotificacoes() {
  localStorage.setItem(CHAVE_NOTIFICACOES, 'nao');
  desenharAreaNotificacoes();
  mostrarAviso('Notificações desligadas');
}

// Mostra a notificação só quando o app não está na frente (ou se "sempre" for true)
function notificar(titulo, texto, sempre = false) {
  if (!notificacoesLigadas()) return;
  if (!sempre && document.visibilityState === 'visible') return;
  const opcoes = { body: texto, icon: 'icones/icone-192.png', badge: 'icones/icone-192.png', tag: 'meus-estudos', renotify: true, vibrate: [300, 150, 300] };
  if (registroDoServiceWorker && registroDoServiceWorker.showNotification) {
    registroDoServiceWorker.showNotification(titulo, opcoes).catch(() => {});
  } else {
    try { new Notification(titulo, opcoes); } catch { /* sem notificação */ }
  }
}

function tocarAlarme() {
  tocarSom();
  setTimeout(tocarSom, 900);
  setTimeout(tocarSom, 1800);
  if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 400]);
}

// Ao abrir o app (uma vez por dia), lembra das revisões do dia
function lembrarRevisoesDoDia() {
  const quantidade = revisoesParaFazer().length;
  if (!quantidade || dados.exemplo || localStorage.getItem(CHAVE_AVISO_REVISOES) === hojeTexto()) return;
  localStorage.setItem(CHAVE_AVISO_REVISOES, hojeTexto());
  setTimeout(() => mostrarAviso(`Você tem ${quantidade} ${quantidade === 1 ? 'revisão' : 'revisões'} para fazer hoje`), 1200);
}


/* =========================================================
   8. DADOS DE EXEMPLO
   ========================================================= */

async function carregarDadosDeExemplo() {
  const temDados = dados.materias.length || dados.sessoes.length || dados.tarefas.length || dados.modulos.length || dados.questoes.length;
  if (temDados && !(await pedirConfirmacao('Isso vai substituir os seus dados atuais pelos dados de exemplo. Continuar?', 'Substituir'))) return;
  if (cronometro.fase !== 'parado') {
    cronometro = criarCronometroParado();
    salvarCronometro();
  }

  // Assuntos do edital: os primeiros "feitos" de cada lista já vêm marcados
  // e o assunto seguinte já tem a teoria (e às vezes a revisão) feita
  const edital = (prefixo, nomes, feitos) => nomes.map((nome, indice) => {
    const data = dataParaTexto(somarDias(textoParaData(hojeTexto()), -Math.max(1, feitos - indice) * 3));
    const etapas = indice < feitos ? { teoria: data, revisao: data, questoes: data }
      : indice === feitos ? { teoria: data, revisao: prefixo === 'mat' ? data : null, questoes: null }
      : { teoria: null, revisao: null, questoes: null };
    return atualizarSituacaoDoTopico({ id: `${prefixo}-t${indice}`, nome, etapas });
  });
  const materias = [
    { id: 'mat', nome: 'Matemática', emoji: '📐', cor: '#5b7db1', metaSemanalHoras: 5, topicos: edital('mat',
      ['Conjuntos', 'Funções do 1º grau', 'Funções do 2º grau', 'Geometria plana', 'Porcentagem', 'Juros simples e compostos', 'Probabilidade', 'Estatística básica'], 4) },
    { id: 'bio', nome: 'Biologia', emoji: '🧬', cor: '#4f9a86', metaSemanalHoras: 3, topicos: edital('bio',
      ['Citologia', 'Genética: Leis de Mendel', 'Evolução', 'Ecologia', 'Fisiologia humana'], 2) },
    { id: 'ing', nome: 'Inglês', emoji: '🗣️', cor: '#4f97b5', metaSemanalHoras: 2.5, topicos: edital('ing',
      ['Interpretação de texto', 'Past Simple', 'Present Perfect', 'Falsos cognatos'], 3) },
    { id: 'red', nome: 'Redação', emoji: '✍️', cor: '#c28a4e', metaSemanalHoras: 2, topicos: edital('red',
      ['Estrutura do texto dissertativo', 'Proposta de intervenção', 'Coesão e coerência'], 1) },
  ];

  // Gerador "aleatório" que sempre dá o mesmo resultado
  let semente = 7;
  const aleatorio = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  const escolher = lista => lista[Math.floor(aleatorio() * lista.length)];

  const hoje = textoParaData(hojeTexto());
  const sessoes = [];
  // 45 dias de histórico; os últimos 8 dias seguidos (sequência), com 2 dias de folga antes
  for (let diasAtras = 45; diasAtras >= 0; diasAtras--) {
    if (diasAtras === 8 || diasAtras === 9 || (diasAtras > 9 && aleatorio() < 0.3)) continue;
    const data = dataParaTexto(somarDias(hoje, -diasAtras));
    const quantidade = diasAtras === 0 ? 2 : 1 + Math.floor(aleatorio() * 3);
    for (let i = 0; i < quantidade; i++) {
      sessoes.push({
        id: criarId() + sessoes.length,
        materiaId: escolher(['mat', 'mat', 'bio', 'ing', 'red']),
        minutos: escolher([25, 25, 50, 15, 40, 30]),
        data,
        criadaEm: Date.now() - diasAtras * 86400000 + i * 1000,
        origem: aleatorio() < 0.8 ? 'cronometro' : 'manual',
        tipo: escolher(['teoria', 'teoria', 'questoes', 'questoes', 'revisao', 'videoaula', 'leitura']),
      });
    }
  }

  const prazo = dias => dataParaTexto(somarDias(hoje, dias));
  const tarefas = [
    { titulo: 'Lista de exercícios de funções', tipo: 'tarefa', materiaId: 'mat', prazo: prazo(-1), concluida: false, anotacoes: [
      { id: 'a1', data: prazo(-2), conteudo: 'Funções: domínio e imagem', pagina: 'pág. 18 do PDF', texto: 'Fiz até a questão 8.', criadaEm: 1 },
      { id: 'a2', data: prazo(-1), conteudo: 'Funções crescentes e decrescentes', pagina: 'pág. 23 do PDF (questão 14)', texto: 'Errei a 12 e a 13: rever gráfico da função crescente/decrescente.', criadaEm: 2 },
    ] },
    { titulo: 'Revisar vocabulário (unidade 4)', tipo: 'tarefa', materiaId: 'ing', prazo: prazo(0), concluida: false },
    { titulo: 'Redação: tema sobre tecnologia', tipo: 'entrega', materiaId: 'red', prazo: prazo(1), concluida: false },
    { titulo: 'Prova de genética', tipo: 'prova', materiaId: 'bio', prazo: prazo(3), concluida: false, anotacoes: [
      { id: 'a3', data: prazo(0), conteudo: 'Leis de Mendel', pagina: 'Aula 4, vídeo 15:20', texto: 'Falta estudar heredogramas. Pedir resumo para a professora.', criadaEm: 3 },
    ] },
    { titulo: 'Simulado de matemática', tipo: 'prova', materiaId: 'mat', prazo: prazo(9), concluida: false },
    { titulo: 'Resumo de citologia', tipo: 'tarefa', materiaId: 'bio', prazo: prazo(-2), concluida: true, concluidaEm: Date.now() - 86400000, anotacoes: [
      { id: 'a4', data: prazo(-1), conteudo: 'Organelas e membrana plasmática', pagina: 'Fim do capítulo 2', texto: 'Resumo pronto. Revisar mitocôndria antes da prova.', criadaEm: 4 },
    ] },
    { titulo: 'Listening practice', tipo: 'tarefa', materiaId: 'ing', prazo: prazo(-4), concluida: true, concluidaEm: Date.now() - 4 * 86400000 },
  ].map((tarefa, indice) => ({ id: criarId() + indice, concluidaEm: null, anotacoes: [], ...tarefa }));

  // Módulos em revisão, em momentos diferentes do ciclo
  const modulos = [
    { id: 'm-genetica', nome: 'Genética: Leis de Mendel', materiaId: 'bio', concluidoEm: prazo(-1), revisoesFeitas: [] },              // revisão de 1 dia: hoje
    { id: 'm-dissertativo', nome: 'Estrutura do texto dissertativo', materiaId: 'red', concluidoEm: prazo(-9), revisoesFeitas: [prazo(-8)] }, // 7 dias: atrasada
    { id: 'm-funcoes', nome: 'Funções do 1º grau', materiaId: 'mat', concluidoEm: prazo(-10), revisoesFeitas: [prazo(-9), prazo(-3)] }, // 15 dias: em 5 dias
    { id: 'm-geometria', nome: 'Geometria plana', materiaId: 'mat', concluidoEm: prazo(-20), revisoesFeitas: [prazo(-19), prazo(-13), prazo(-5)] },
    { id: 'm-citologia', nome: 'Citologia', materiaId: 'bio', concluidoEm: prazo(-35), revisoesFeitas: [prazo(-34), prazo(-28), prazo(-20), prazo(-5)] },
    { id: 'm-unit3', nome: 'Unit 3: Past Simple', materiaId: 'ing', concluidoEm: prazo(-40), revisoesFeitas: [prazo(-39), prazo(-33), prazo(-25), prazo(-10)] }, // 60 dias
  ];

  // Questões resolvidas: [módulo, matéria, dias atrás, feitas, acertos]
  const questoes = [
    ['m-funcoes', 'mat', -9, 20, 10], ['m-funcoes', 'mat', -3, 15, 9], ['m-funcoes', 'mat', 0, 20, 13],
    ['m-geometria', 'mat', -18, 25, 11], ['m-geometria', 'mat', -5, 12, 7],
    ['', 'mat', -2, 10, 5],
    ['m-genetica', 'bio', -1, 15, 11],
    ['m-citologia', 'bio', -30, 30, 25], ['m-citologia', 'bio', -5, 20, 18],
    ['m-unit3', 'ing', -33, 20, 15], ['m-unit3', 'ing', -10, 10, 9],
    ['m-dissertativo', 'red', -8, 10, 7],
  ].map(([moduloId, materiaId, diasAtras, feitas, acertos], indice) =>
    ({ id: criarId() + 'q' + indice, moduloId, materiaId, data: prazo(diasAtras), feitas, acertos, criadoEm: Date.now() + indice }));

  // Ciclo de estudos: começou há pouco, já com 30 min de Biologia
  const ciclo = {
    itens: [
      { id: 'c1', materiaId: 'mat', minutos: 90 }, { id: 'c2', materiaId: 'bio', minutos: 60 },
      { id: 'c3', materiaId: 'ing', minutos: 45 }, { id: 'c4', materiaId: 'mat', minutos: 60 },
      { id: 'c5', materiaId: 'red', minutos: 60 },
    ],
    posicao: 1, inicioEm: Date.now() - 3600000, voltas: 3,
  };
  sessoes.push({ id: criarId() + 'ciclo', materiaId: 'bio', minutos: 30, data: hojeTexto(), criadaEm: Date.now() - 1800000, origem: 'cronometro', tipo: 'teoria' });

  const simulados = [[-40, 'Simulado 1', 90, 51], [-30, 'Simulado 2', 90, 56], [-21, 'Simulado 3', 90, 54], [-12, 'Simulado 4', 90, 63], [-4, 'Simulado 5', 90, 68]]
    .map(([dias, nome, total, acertos], indice) => ({ id: 'sim' + indice, nome, data: prazo(dias), total, acertos, criadoEm: indice }));

  dados = {
    materias, sessoes, tarefas, modulos, questoes, metaSemanalTotalHoras: 15, exemplo: true,
    ciclo, simulados, prova: { nome: 'ENEM', data: prazo(87) },
  };
  cronometro.materiaId = 'mat';
  salvarDados();
  salvarCronometro();
  atualizarTudo();
  mostrarTela('visao-geral');
  mostrarAviso('Dados de exemplo carregados');
}


/* =========================================================
   9. EVENTOS E INICIALIZAÇÃO
   ========================================================= */

buscarTodos('.aba').forEach(aba => aba.addEventListener('click', () => mostrarTela(aba.dataset.tela)));

buscar('#botao-exemplo').addEventListener('click', carregarDadosDeExemplo);
buscar('#botao-tema').addEventListener('click', alternarTema);
buscar('#botao-ajustes').addEventListener('click', abrirAjustes);
buscar('#botao-exportar').addEventListener('click', exportarBackup);
buscar('#botao-importar').addEventListener('click', () => buscar('#arquivo-backup').click());
buscar('#arquivo-backup').addEventListener('change', importarBackup);
aplicarTema(document.documentElement.dataset.tema || 'claro');
buscar('#botao-comecar-do-zero').addEventListener('click', comecarDoZero);
buscar('#botao-zerar-exemplo').addEventListener('click', comecarDoZero);
buscar('#botao-nova-materia').addEventListener('click', () => abrirJanelaMateria());
buscar('#botao-nova-tarefa').addEventListener('click', () => abrirJanelaTarefa());
buscar('#botao-excluir-materia').addEventListener('click', excluirMateria);
buscar('#botao-excluir-tarefa').addEventListener('click', excluirTarefa);

buscar('#formulario-materia').addEventListener('submit', salvarMateria);
buscar('#formulario-tarefa').addEventListener('submit', salvarTarefa);
buscar('#formulario-anotacao').addEventListener('submit', salvarAnotacao);
buscar('#botao-cancelar-edicao-anotacao').addEventListener('click', () => prepararFormularioAnotacao(null));
buscar('#campo-meta-total').addEventListener('change', salvarMetaTotal);
buscar('#campo-meta-total').addEventListener('keydown', evento => { if (evento.key === 'Enter') evento.target.blur(); });
buscar('#botao-mes-anterior').addEventListener('click', () => mudarMesDoGrafico(-1));
buscar('#botao-mes-seguinte').addEventListener('click', () => mudarMesDoGrafico(1));
let temporizadorRedimensionar;
window.addEventListener('resize', () => { clearTimeout(temporizadorRedimensionar); temporizadorRedimensionar = setTimeout(desenharGraficoDoMes, 200); });
buscar('#formulario-manual').addEventListener('submit', salvarSessaoManual);
buscar('#formulario-modulo').addEventListener('submit', salvarModulo);
buscar('#formulario-modulo').concluidoEm.addEventListener('input', mostrarPreviaRevisoes);
buscar('#botao-novo-modulo').addEventListener('click', () => abrirJanelaModulo());
buscar('#botao-excluir-modulo').addEventListener('click', excluirModulo);
buscar('#formulario-questoes').addEventListener('submit', salvarQuestoes);
buscar('#formulario-questoes').addEventListener('input', mostrarPreviaQuestoes);
buscar('#campo-materia-questoes').addEventListener('change', () => { moduloPreSelecionado = ''; preencherModulosDaMateria(); });
buscarTodos('.filtro-periodo').forEach(botao => botao.addEventListener('click', () => {
  periodoDesempenho = botao.dataset.periodo;
  buscarTodos('.filtro-periodo').forEach(outro => outro.classList.toggle('ativo', outro === botao));
  desenharDesempenho();
}));
buscarTodos('#tela-tarefas .subaba').forEach(botao => botao.addEventListener('click', () => mostrarSubtelaTarefas(botao.dataset.subtela)));

// Partes das telas Matérias (lista, ciclo, edital) e Desempenho (questões, simulados, tempo)
function mostrarParte(tela, nome) {
  buscarTodos(`[data-sub-${tela}]`).forEach(botao => {
    const parte = botao.getAttribute(`data-sub-${tela}`);
    botao.classList.toggle('ativa', parte === nome);
    buscar(`#sub-${tela}-${parte}`).hidden = parte !== nome;
  });
}
['materias', 'desempenho'].forEach(tela => buscarTodos(`[data-sub-${tela}]`).forEach(botao =>
  botao.addEventListener('click', () => mostrarParte(tela, botao.getAttribute(`data-sub-${tela}`)))));
buscarTodos('.filtro-tempo').forEach(botao => botao.addEventListener('click', () => {
  periodoTempo = botao.dataset.periodoTempo;
  buscarTodos('.filtro-tempo').forEach(outro => outro.classList.toggle('ativo', outro === botao));
  desenharTempo();
}));
buscarTodos('[data-visao-mes]').forEach(botao => botao.addEventListener('click', () => escolherVisaoDoMes(botao.dataset.visaoMes)));
buscar('#campo-tipo-foco').addEventListener('change', evento => {
  cronometro.tipo = evento.target.value;
  salvarCronometro();
});

// Prova, ciclo, edital e simulados
buscar('#formulario-prova').addEventListener('submit', salvarProva);
buscar('#botao-excluir-prova').addEventListener('click', removerProva);
buscar('#formulario-ciclo').addEventListener('submit', salvarCiclo);
buscar('#itens-ciclo').addEventListener('change', lidarComEdicaoDoCiclo);
buscar('#itens-ciclo').addEventListener('click', lidarComEdicaoDoCiclo);
buscar('#botao-apagar-ciclo').addEventListener('click', apagarCiclo);
buscar('#formulario-edital').addEventListener('submit', adicionarTopicos);
buscar('#formulario-colar-edital').addEventListener('submit', evento => { evento.preventDefault(); lerEditalColado(); });
buscar('#previa-colar-edital').addEventListener('change', evento => {
  const caixa = evento.target.closest('[data-usar-materia]');
  if (!caixa) return;
  editalLido[Number(caixa.dataset.usarMateria)].usar = caixa.checked;
  desenharPreviaDoEdital();
});
buscar('#formulario-simulado').addEventListener('submit', salvarSimulado);
buscar('#formulario-simulado').addEventListener('input', mostrarPreviaSimulado);
buscar('#botao-excluir-simulado').addEventListener('click', excluirSimulado);

// Cronômetro
buscar('#botao-iniciar').addEventListener('click', iniciarOuPausar);
buscar('#botao-finalizar').addEventListener('click', finalizarAgora);
buscar('#botao-zerar').addEventListener('click', zerarCronometro);
buscar('#campo-materia-foco').addEventListener('change', evento => {
  cronometro.materiaId = evento.target.value;
  salvarCronometro();
  atualizarCronometroNaTela();
});
buscar('#modos-foco').addEventListener('click', evento => {
  const botao = evento.target.closest('[data-modo]');
  if (!botao || cronometro.fase !== 'parado') return;
  cronometro.modoId = botao.dataset.modo;
  salvarCronometro();
  desenharFoco();
});

// Filtros de tarefas
buscarTodos('.filtro').forEach(botao => botao.addEventListener('click', () => {
  filtroTarefas = botao.dataset.filtro;
  buscarTodos('.filtro').forEach(outro => outro.classList.toggle('ativo', outro === botao));
  desenharTarefas();
}));

// Seletores de emoji e cor
buscar('#seletor-emoji').addEventListener('click', evento => {
  const botao = evento.target.closest('[data-emoji]');
  if (!botao) return;
  emojiEscolhido = botao.dataset.emoji;
  desenharSeletoresMateria();
});
buscar('#seletor-cor').addEventListener('click', evento => {
  const botao = evento.target.closest('[data-cor]');
  if (!botao) return;
  corEscolhida = botao.dataset.cor;
  desenharSeletoresMateria();
});

// Um único "ouvinte" para os botões criados dinamicamente
document.addEventListener('click', evento => {
  const alvo = evento.target;

  if (alvo.closest('[data-acao="carregar-exemplo"]')) return carregarDadosDeExemplo();

  const irPara = alvo.closest('[data-ir-para]');
  if (irPara) return mostrarTela(irPara.dataset.irPara);

  const editarMateria = alvo.closest('[data-editar-materia]');
  if (editarMateria) return abrirJanelaMateria(dados.materias.find(m => m.id === editarMateria.dataset.editarMateria));

  const editarTarefa = alvo.closest('[data-editar-tarefa]');
  if (editarTarefa) return abrirJanelaTarefa(dados.tarefas.find(t => t.id === editarTarefa.dataset.editarTarefa));

  const opcaoTema = alvo.closest('[data-escolher-tema]');
  if (opcaoTema) return escolherTema(opcaoTema.dataset.escolherTema);

  if (alvo.closest('[data-acao="instalar"]')) return instalarApp();
  if (alvo.closest('[data-acao="editar-prova"]')) return abrirJanelaProva();
  if (alvo.closest('[data-acao="montar-ciclo"]')) return abrirJanelaCiclo();
  if (alvo.closest('[data-acao="adicionar-item-ciclo"]')) return adicionarItemAoCiclo();
  if (alvo.closest('[data-acao="preencher-ciclo"]')) return preencherCicloComMaterias();
  if (alvo.closest('[data-acao="avancar-ciclo"]')) return avancarCiclo();
  if (alvo.closest('[data-acao="estudar-ciclo"]')) return estudarItemDoCiclo();
  if (alvo.closest('[data-acao="reiniciar-ciclo"]')) return reiniciarCiclo();
  if (alvo.closest('[data-ir-para-ciclo]')) { mostrarTela('materias'); return mostrarParte('materias', 'ciclo'); }
  if (alvo.closest('[data-acao="novo-simulado"]')) return abrirJanelaSimulado();
  if (alvo.closest('[data-acao="ligar-notificacoes"]')) return ligarNotificacoes();
  if (alvo.closest('[data-acao="desligar-notificacoes"]')) return desligarNotificacoes();
  if (alvo.closest('[data-acao="testar-alarme"]')) { tocarAlarme(); return notificar('Alarme do Meus Estudos', 'É assim que você será avisado.', true); }
  const editarSimulado = alvo.closest('[data-editar-simulado]');
  if (editarSimulado) return abrirJanelaSimulado(dados.simulados.find(s => s.id === editarSimulado.dataset.editarSimulado));
  const abrirEdital = alvo.closest('[data-abrir-edital]');
  if (abrirEdital) return abrirJanelaEdital(abrirEdital.dataset.abrirEdital);
  const etapaBotao = alvo.closest('[data-etapa-topico]');
  if (etapaBotao) return marcarEtapaDoTopico(etapaBotao.dataset.etapaTopico, etapaBotao.dataset.etapa);
  if (alvo.closest('[data-acao="colar-edital"]')) return abrirJanelaColarEdital();
  if (alvo.closest('[data-acao="ler-edital"]')) return lerEditalColado();
  if (alvo.closest('[data-acao="importar-edital"]')) return importarEditalColado();
  const marcarTopicoBotao = alvo.closest('[data-marcar-topico]');
  if (marcarTopicoBotao) return marcarTopico(marcarTopicoBotao.dataset.marcarTopico);
  const removerTopicoBotao = alvo.closest('[data-remover-topico]');
  if (removerTopicoBotao) return removerTopico(removerTopicoBotao.dataset.removerTopico);
  const diaCalendario = alvo.closest('[data-dia-calendario]');
  if (diaCalendario) return mostrarDiaDoCalendario(diaCalendario.dataset.diaCalendario);
  if (alvo.closest('[data-acao="atualizar-app"]')) return atualizarApp();
  if (alvo.closest('[data-acao="procurar-atualizacao"]')) return procurarAtualizacao();
  if (alvo.closest('[data-acao="fechar-barra-atualizacao"]')) { buscar('#barra-atualizacao').hidden = true; return; }

  const ajustar = alvo.closest('[data-ajustar-horas]');
  if (ajustar) return ajustarHorasDaMateria(ajustar.dataset.ajustarHoras, Number(ajustar.dataset.passo));

  if (alvo.closest('[data-acao="dividir-horas"]')) return dividirHorasQueFaltam();

  const anotar = alvo.closest('[data-anotar-tarefa]');
  if (anotar) return abrirJanelaAnotacao(anotar.dataset.anotarTarefa);

  const removerAnotacaoBotao = alvo.closest('[data-remover-anotacao]');
  if (removerAnotacaoBotao) return removerAnotacao(removerAnotacaoBotao.dataset.removerAnotacao);
  const editarAnotacaoBotao = alvo.closest('[data-editar-anotacao]');
  if (editarAnotacaoBotao) return editarAnotacao(editarAnotacaoBotao.dataset.editarAnotacao);

  const marcar = alvo.closest('[data-marcar-tarefa]');
  if (marcar) return marcarTarefa(marcar.dataset.marcarTarefa);

  const revisar = alvo.closest('[data-revisar-modulo]');
  if (revisar) return marcarRevisaoFeita(revisar.dataset.revisarModulo);

  const desfazer = alvo.closest('[data-desfazer-revisao]');
  if (desfazer) return desfazerUltimaRevisao(desfazer.dataset.desfazerRevisao);

  if (alvo.closest('[data-acao="registrar-questoes"]')) return abrirJanelaQuestoes();

  const questoesDoModulo = alvo.closest('[data-registrar-questoes-modulo]');
  if (questoesDoModulo) return abrirJanelaQuestoes(questoesDoModulo.dataset.registrarQuestoesModulo);

  const removerRegistro = alvo.closest('[data-remover-questoes]');
  if (removerRegistro) return removerQuestoes(removerRegistro.dataset.removerQuestoes);

  const editarModulo = alvo.closest('[data-editar-modulo]');
  if (editarModulo) return abrirJanelaModulo(dados.modulos.find(m => m.id === editarModulo.dataset.editarModulo));

  if (alvo.closest('[data-ir-para-revisoes]')) {
    mostrarTela('tarefas');
    return mostrarSubtelaTarefas('revisoes');
  }

  const remover = alvo.closest('[data-remover-sessao]');
  if (remover) return removerSessao(remover.dataset.removerSessao);

  if (alvo.closest('[data-fechar]')) return alvo.closest('dialog').close();
});

// Fecha a janela ao tocar fora dela
buscarTodos('dialog').forEach(janela => janela.addEventListener('click', evento => {
  if (evento.target === janela) janela.close();
}));

// Se os dados mudarem em outra aba aberta, atualiza esta também
window.addEventListener('storage', evento => {
  if (evento.key === CHAVE_DADOS) dados = carregarDados();
  if (evento.key === CHAVE_CRONOMETRO) cronometro = carregarCronometro();
  if (evento.key === CHAVE_DADOS || evento.key === CHAVE_CRONOMETRO) atualizarTudo();
});

// Começa o app!
atualizarTudo();
lembrarRevisoesDoDia();
verificarCronometro();                    // caso a fase tenha acabado com a página fechada
setInterval(verificarCronometro, 250);    // confere o cronômetro 4 vezes por segundo
