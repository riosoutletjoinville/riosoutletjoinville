begin;

drop policy if exists "Permitir inserts na tabela usuarios" on public.usuarios;
drop policy if exists "Usuários podem atualizar apenas seus próprios dados" on public.usuarios;

revoke insert, update, delete on table public.usuarios from anon, authenticated, public;
grant insert, update, delete on table public.usuarios to service_role;

create or replace function public.prevent_self_privilege_change()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if auth.role() is distinct from 'service_role'
    and (new.tipo is distinct from old.tipo or new.ativo is distinct from old.ativo) then
    raise exception 'Changing user role or active status requires administrative access'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_self_privilege_change() from public;

drop trigger if exists prevent_self_privilege_change on public.usuarios;
create trigger prevent_self_privilege_change
before update of tipo, ativo on public.usuarios
for each row
execute function public.prevent_self_privilege_change();

commit;
