// =========================================================
// Recebe os avisos da Hotmart (webhook) e libera ou bloqueia o acesso.
// - Compra aprovada ou completa: libera (ativo = true)
// - Reembolso, chargeback, cancelamento ou disputa: bloqueia (ativo = false)
// Segredo necessário: HOTMART_HOTTOK (o "hottok" que a Hotmart mostra no cadastro do webhook)
// Opcional: HOTMART_PRODUTO (id do produto, se você vende mais de um produto)
// =========================================================
import { createClient } from 'npm:@supabase/supabase-js@2';

// Chave de administrador do projeto (o Supabase coloca sozinho nas funções).
// Funciona com o sistema antigo (service_role) e com o novo (sb_secret_...).
function chaveDeAdministrador(): string {
  const antiga = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (antiga) return antiga;
  try {
    const novas = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
    const primeira = novas.default || Object.values(novas)[0];
    if (primeira) return String(primeira);
  } catch (_) { /* sem chaves novas */ }
  throw new Error('Chave de administrador não encontrada');
}

const LIBERAM = ['PURCHASE_APPROVED', 'PURCHASE_COMPLETE'];
const BLOQUEIAM = ['PURCHASE_REFUNDED', 'PURCHASE_CHARGEBACK', 'PURCHASE_CANCELED', 'PURCHASE_PROTEST'];

Deno.serve(async (pedido) => {
  if (pedido.method !== 'POST') return new Response('ok');

  let corpo: any = {};
  try { corpo = await pedido.json(); } catch (_) { return new Response('corpo inválido', { status: 400 }); }

  // Confere se o aviso veio mesmo da Hotmart
  const hottok = pedido.headers.get('x-hotmart-hottok') || corpo.hottok;
  if (!hottok || hottok !== Deno.env.get('HOTMART_HOTTOK')) {
    return new Response('não autorizado', { status: 401 });
  }

  const evento = String(corpo.event || '').toUpperCase();
  const dados: any = corpo.data || {};
  const email = String(dados.buyer?.email || '').trim().toLowerCase();
  const produtoEsperado = Deno.env.get('HOTMART_PRODUTO');
  if (produtoEsperado && String(dados.product?.id || '') !== produtoEsperado) return new Response('outro produto');
  if (!email || (!LIBERAM.includes(evento) && !BLOQUEIAM.includes(evento))) return new Response('ignorado');

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, chaveDeAdministrador());
  const ativo = LIBERAM.includes(evento);
  const linha: any = {
    email,
    ativo,
    ultimo_evento: evento,
    atualizado_em: new Date().toISOString(),
  };
  if (dados.buyer?.name) linha.nome = dados.buyer.name;
  const transacao = String(dados.purchase?.transaction || '').trim().toUpperCase();
  if (transacao) linha.transacao = transacao;

  const { error } = await supabase.from('acessos').upsert(linha, { onConflict: 'email' });
  if (error) {
    console.error('Erro ao salvar acesso:', error.message);
    return new Response('erro ao salvar', { status: 500 });
  }
  // Bloqueado: na próxima vez que o app abrir com internet, mostra "Acesso não liberado"
  return new Response(ativo ? 'liberado' : 'bloqueado');
});
