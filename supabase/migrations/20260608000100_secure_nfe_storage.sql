begin;

update storage.buckets
set public = false
where id in ('nfe-xml', 'nfe-danfe');

drop policy if exists "Bucket nfe-danfe público" on storage.objects;
drop policy if exists "Bucket nfe-xml público" on storage.objects;
drop policy if exists "Usuários autenticados podem ler XML" on storage.objects;
drop policy if exists "Usuários autenticados podem inserir XML" on storage.objects;
drop policy if exists "Usuários autenticados podem fazer upload" on storage.objects;
drop policy if exists "Usuários autenticados podem atualizar" on storage.objects;
drop policy if exists "Usuários autenticados podem deletar" on storage.objects;

commit;
