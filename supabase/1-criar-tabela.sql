-- =========================================================
-- Meus Estudos — tabela de quem pode usar o app
-- Cole tudo no Supabase em: SQL Editor → New query → Run
-- =========================================================

create table if not exists public.acessos (
  email          text primary key,             -- e-mail da compra (sempre em minúsculas)
  ativo          boolean not null default false, -- true = pode usar o app
  nome           text,
  transacao      text,                          -- código da compra na Hotmart (HP...)
  ultimo_evento  text,                          -- último aviso da Hotmart (ex.: PURCHASE_APPROVED)
  usuario_id     uuid,                          -- conta de login criada para este e-mail
  atualizado_em  timestamptz not null default now()
);

-- Segurança: cada pessoa logada só consegue ler a própria linha.
-- Ninguém consegue alterar nada pelo app (só as funções do servidor).
alter table public.acessos enable row level security;

-- Quem pode usar a tabela pela API de Dados:
-- - pessoas logadas: só LER (e a regra abaixo limita à própria linha)
-- - funções do servidor (service_role): ler e gravar
revoke all on public.acessos from anon, authenticated;
grant select on public.acessos to authenticated;
grant select, insert, update, delete on public.acessos to service_role;

drop policy if exists "cada um ve o proprio acesso" on public.acessos;
create policy "cada um ve o proprio acesso" on public.acessos
  for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));
