-- Sincronização entre aparelhos: uma linha por pessoa com todos os estudos.
create table if not exists public.progresso (
  usuario_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  dados          jsonb not null,
  atualizado_em  timestamptz not null default now()
);

alter table public.progresso enable row level security;

revoke all on public.progresso from anon, authenticated;
grant select, insert, update on public.progresso to authenticated;
grant all on public.progresso to service_role;

-- Cada pessoa só lê e grava a própria linha, e só com a compra ativa.
drop policy if exists "progresso: ler o seu" on public.progresso;
create policy "progresso: ler o seu" on public.progresso
  for select to authenticated
  using (usuario_id = auth.uid());

drop policy if exists "progresso: criar o seu" on public.progresso;
create policy "progresso: criar o seu" on public.progresso
  for insert to authenticated
  with check (usuario_id = auth.uid() and exists (
    select 1 from public.acessos a where lower(a.email) = lower(auth.jwt() ->> 'email') and a.ativo));

drop policy if exists "progresso: alterar o seu" on public.progresso;
create policy "progresso: alterar o seu" on public.progresso
  for update to authenticated
  using (usuario_id = auth.uid())
  with check (usuario_id = auth.uid() and exists (
    select 1 from public.acessos a where lower(a.email) = lower(auth.jwt() ->> 'email') and a.ativo));

-- A hora da última mudança é sempre a do servidor.
create or replace function public.progresso_marcar_hora()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists progresso_marcar_hora on public.progresso;
create trigger progresso_marcar_hora
  before insert or update on public.progresso
  for each row execute function public.progresso_marcar_hora();
