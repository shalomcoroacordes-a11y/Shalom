-- REVIEW ONLY. Run first on a disposable PostgreSQL database.
-- Requires existing song_versions and admin_publish_song; never weakens existing grants.
begin;
alter table public.song_versions add column if not exists relation_kind text not null default 'version';
do $guard$
begin
 if not exists(select 1 from pg_constraint where conrelid='public.song_versions'::regclass and conname='song_versions_kind_check') then
  alter table public.song_versions add constraint song_versions_kind_check check (relation_kind in ('version','related','contains_fragment'));
 end if;
end
$guard$;
-- Reuse SHALOM's role system; invoker remains subject to existing RLS.
alter table public.song_versions enable row level security;
drop policy if exists shalom_relation_publish_insert on public.song_versions;
create policy shalom_relation_publish_insert on public.song_versions for insert to authenticated
 with check (auth.uid() is not null and public.admin_has_permission('songs.publish') is true);
drop policy if exists shalom_relation_publish_delete on public.song_versions;
create policy shalom_relation_publish_delete on public.song_versions for delete to authenticated
 using (auth.uid() is not null and public.admin_has_permission('songs.publish') is true);
create or replace function public.admin_publish_musical_version(
 p_song jsonb,p_artists jsonb,p_categories jsonb,p_albums jsonb,p_links jsonb,p_capos jsonb,
 p_parent_id uuid,p_parent_revision timestamptz,p_label text
) returns jsonb language plpgsql security invoker set search_path=''
as $body$
declare
 sid uuid:=(p_song->>'id')::uuid;
 previous timestamptz;
 confirmed jsonb;
 relation_id uuid;
begin
 if auth.uid() is null or public.admin_has_permission('songs.publish') is not true then
  raise exception 'No tienes permiso para publicar cantos' using errcode='42501';
 end if;
 if sid is null or p_parent_id is null or sid=p_parent_id or p_parent_revision is null
    or length(btrim(coalesce(p_label,''))) not between 1 and 80 then
  raise exception 'Datos de versión inválidos';
 end if;
 -- The existing ordinary RPC uses INSERT ON CONFLICT. Serialize song writes
 -- during this short create-only transaction to protect the fresh ID from a
 -- concurrent ordinary publication; do not let it overwrite a preexisting row.
 lock table public.songs in share row exclusive mode;
 select updated_at into previous from public.songs where id=p_parent_id for update;
 if not found or previous is distinct from p_parent_revision then raise exception 'CONFLICT: el canto original cambió o ya no existe';end if;
 if exists(select 1 from public.songs where id=sid) then raise exception 'CONFLICT: el identificador de la versión ya existe';end if;
 confirmed:=public.admin_publish_song(p_song,p_artists,p_categories,p_albums,p_links,p_capos,null);
 if confirmed->>'id' is distinct from sid::text or (confirmed->>'updated_at')::timestamptz is null then
  raise exception 'El servidor no confirmó el nuevo canto';
 end if;
 insert into public.song_versions(parent_song_id,version_song_id,label,relation_kind,sort_order)
 values(p_parent_id,sid,btrim(p_label),'version',0) returning id into relation_id;
 if relation_id is null then raise exception 'No se confirmó la relación musical';end if;
 return confirmed||jsonb_build_object('relation_id',relation_id,'parent_song_id',p_parent_id);
end
$body$;
revoke all on function public.admin_publish_musical_version(jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,uuid,timestamptz,text) from public,anon,authenticated;
grant execute on function public.admin_publish_musical_version(jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,uuid,timestamptz,text) to authenticated;
commit;
