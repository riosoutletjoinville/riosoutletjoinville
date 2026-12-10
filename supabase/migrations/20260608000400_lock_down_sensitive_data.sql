begin;

alter table public.clientes enable row level security;
alter table public.pedidos enable row level security;
alter table public.pedido_itens enable row level security;
alter table public.notas_fiscais enable row level security;
alter table public.certificados_a3 enable row level security;

revoke all privileges on table public.clientes, public.pedidos, public.pedido_itens, public.notas_fiscais
from anon, public;
revoke all privileges on table public.certificados_a3 from anon, authenticated, public;

grant select, insert, update, delete on table public.clientes, public.pedidos, public.pedido_itens, public.notas_fiscais
to authenticated;
grant all privileges on table public.clientes, public.pedidos, public.pedido_itens, public.notas_fiscais
to service_role;
grant all privileges on table public.certificados_a3 to service_role;

drop policy if exists "Usuários autenticados podem ler certificados" on storage.objects;
drop policy if exists "Usuários autenticados podem inserir certificados" on storage.objects;
drop policy if exists "Usuários autenticados podem atualizar certificados" on storage.objects;
drop policy if exists "Usuários autenticados podem deletar certificados" on storage.objects;

drop policy if exists "Permitir leitura de pedidos para usuários autenticados" on public.pedidos;
drop policy if exists "Permitir_tudo_pedidos" on public.pedidos;
drop policy if exists "Usuários autenticados podem criar pedidos" on public.pedidos;
drop policy if exists "Usuários autenticados podem ler pedidos" on public.pedidos;
drop policy if exists "allow_all_on_pedido_itens" on public.pedido_itens;
drop policy if exists "allow_crud_pedido_itens" on public.pedido_itens;

create policy "active_internal_user_access_clients"
on public.clientes
for all
to authenticated
using (
  exists (
    select 1
    from public.usuarios u
    where u.id = auth.uid()
      and u.ativo is true
      and u.tipo in ('admin', 'usuario', 'vendedor', 'contador')
  )
)
with check (
  exists (
    select 1
    from public.usuarios u
    where u.id = auth.uid()
      and u.ativo is true
      and u.tipo in ('admin', 'usuario', 'vendedor', 'contador')
  )
);

create policy "active_internal_user_access_orders"
on public.pedidos
for all
to authenticated
using (
  exists (
    select 1
    from public.usuarios u
    where u.id = auth.uid()
      and u.ativo is true
      and u.tipo in ('admin', 'usuario', 'vendedor', 'contador')
  )
)
with check (
  exists (
    select 1
    from public.usuarios u
    where u.id = auth.uid()
      and u.ativo is true
      and u.tipo in ('admin', 'usuario', 'vendedor', 'contador')
  )
);

create policy "active_internal_user_access_order_items"
on public.pedido_itens
for all
to authenticated
using (
  exists (
    select 1
    from public.usuarios u
    where u.id = auth.uid()
      and u.ativo is true
      and u.tipo in ('admin', 'usuario', 'vendedor', 'contador')
  )
)
with check (
  exists (
    select 1
    from public.usuarios u
    where u.id = auth.uid()
      and u.ativo is true
      and u.tipo in ('admin', 'usuario', 'vendedor', 'contador')
  )
);

create policy "active_internal_user_access_invoices"
on public.notas_fiscais
for all
to authenticated
using (
  exists (
    select 1
    from public.usuarios u
    where u.id = auth.uid()
      and u.ativo is true
      and u.tipo in ('admin', 'usuario', 'vendedor', 'contador')
  )
)
with check (
  exists (
    select 1
    from public.usuarios u
    where u.id = auth.uid()
      and u.ativo is true
      and u.tipo in ('admin', 'usuario', 'vendedor', 'contador')
  )
);

commit;
