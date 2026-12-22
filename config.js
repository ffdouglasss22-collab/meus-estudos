/* =========================================================
   Configuração do login (acesso só para quem comprou).

   Enquanto "enderecoDoSupabase" estiver vazio, o app fica
   ABERTO para qualquer pessoa, sem tela de login.

   Para ligar o login, preencha com os dados do seu projeto
   no Supabase (Project Settings → API):
   - enderecoDoSupabase: o "Project URL"
   - chavePublica: a chave "anon" / "publishable" (é pública,
     pode ficar aqui). NUNCA coloque a "service_role" aqui.
   - linkDeCompra: o link do checkout da Hotmart
   ========================================================= */
window.CONFIG_ACESSO = {
  enderecoDoSupabase: 'https://jfoxkvlzvulyqudrxczg.supabase.co',
  chavePublica: 'sb_publishable_gRb-ypkcZzm_YWzXEIUxGg_0PIbsW4R',
  linkDeCompra: '',
};
