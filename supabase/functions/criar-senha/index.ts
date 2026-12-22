// =========================================================
// Primeiro acesso (ou troca de senha): a pessoa informa o e-mail da compra,
// o código da transação da Hotmart e a senha nova.
// Se a compra estiver ativa, cria a conta de login (ou troca a senha).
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

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function responder(status: number, conteudo: unknown) {
  return new Response(JSON.stringify(conteudo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

Deno.serve(async (pedido) => {
  try {
    return await atender(pedido);
  } catch (erro) {
    console.error('Erro inesperado:', erro);
    return responder(500, { erro: 'Não foi possível salvar a senha agora. Tente de novo em alguns minutos.' });
  }
});

async function atender(pedido: Request) {
  if (pedido.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (pedido.method !== 'POST') return responder(405, { erro: 'Use POST' });

  let corpo: any = {};
  try { corpo = await pedido.json(); } catch (_) { return responder(400, { erro: 'Dados inválidos.' }); }
  const email = String(corpo.email || '').trim().toLowerCase();
  const codigo = String(corpo.codigo || '').trim().toUpperCase();
  const senha = String(corpo.senha || '');

  if (!email || !codigo) return responder(400, { erro: 'Preencha o e-mail e o código da transação.' });
  if (senha.length < 6) return responder(400, { erro: 'A senha precisa ter pelo menos 6 caracteres.' });

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, chaveDeAdministrador());

  const { data: acesso } = await supabase.from('acessos')
    .select('email, ativo, transacao, usuario_id').eq('email', email).maybeSingle();

  // Pausa curta para dificultar quem tenta adivinhar códigos
  if (!acesso || !acesso.ativo || String(acesso.transacao || '').toUpperCase() !== codigo) {
    await new Promise(r => setTimeout(r, 800));
    return responder(403, { erro: 'Não encontramos uma compra ativa com esse e-mail e esse código. Confira os dois no e-mail da Hotmart.' });
  }

  // Já tem conta: troca a senha
  if (acesso.usuario_id) {
    const { error } = await supabase.auth.admin.updateUserById(acesso.usuario_id, { password: senha });
    if (!error) return responder(200, { ok: true });
    if (!/not.?found/i.test(error.message)) return responder(500, { erro: 'Não foi possível trocar a senha. Tente de novo.' });
  }

  // Ainda não tem conta: cria já confirmada
  let usuarioId: string | null = null;
  const criado = await supabase.auth.admin.createUser({ email, password: senha, email_confirm: true });
  if (criado.data?.user) {
    usuarioId = criado.data.user.id;
  } else {
    // A conta já existia sem estar ligada à compra: procura e troca a senha
    for (let pagina = 1; pagina <= 50 && !usuarioId; pagina++) {
      const { data } = await supabase.auth.admin.listUsers({ page: pagina, perPage: 1000 });
      const usuarios = data?.users || [];
      const achado = usuarios.find(u => (u.email || '').toLowerCase() === email);
      if (achado) usuarioId = achado.id;
      if (usuarios.length < 1000) break;
    }
    if (!usuarioId) return responder(500, { erro: 'Não foi possível criar a conta. Tente de novo.' });
    const { error } = await supabase.auth.admin.updateUserById(usuarioId, { password: senha });
    if (error) return responder(500, { erro: 'Não foi possível salvar a senha. Tente de novo.' });
  }

  await supabase.from('acessos').update({ usuario_id: usuarioId }).eq('email', email);
  return responder(200, { ok: true });
}
