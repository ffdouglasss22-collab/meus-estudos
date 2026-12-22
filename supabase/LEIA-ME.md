# Login do Meus Estudos (só quem comprou na Hotmart)

Arquivos desta pasta:

- `1-criar-tabela.sql` — cria a tabela `acessos` (quem pode usar o app). Cole no SQL Editor do Supabase.
- `functions/hotmart-webhook` — recebe os avisos da Hotmart: libera na compra aprovada e bloqueia no reembolso/chargeback.
  Segredo: `HOTMART_HOTTOK`. Opcional: `HOTMART_PRODUTO`. Desligue "Verify JWT" nesta função.
- `functions/criar-senha` — primeiro acesso ou troca de senha (e-mail da compra + código da transação HP...).
  Desligue "Verify JWT" nesta função.

No app, o login só liga quando o `config.js` tiver o endereço e a chave pública do projeto.
No Supabase, em Authentication → Sign In / Providers, desligue "Allow new users to sign up":
as contas são criadas só pela função `criar-senha`.

Liberar alguém à mão (você mesmo, cortesia): Table Editor → acessos → Insert row,
com email (minúsculas), ativo = true e transacao = um código que você inventar (ex.: CORTESIA1).
A pessoa usa esse código em "Primeiro acesso".
