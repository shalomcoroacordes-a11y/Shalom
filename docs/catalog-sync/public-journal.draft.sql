-- DEVELOPMENT DRAFT, not a deployable migration yet.
-- Apply only to an isolated restored database; verify permissions and API before deployment.
begin;
-- Block catalog writes while installing the journal. Existing records are acquired by bootstrap.
lock table public.songs, public.artists, public.categories, public.albums, public.song_artists, public.song_categories, public.album_songs, public.song_links, public.song_capo_versions, public.medleys, public.repertoires, public.song_studio_arrangements in share row exclusive mode;
create schema shalom_sync_internal;
revoke all on schema shalom_sync_internal from public, anon, authenticated;
create table public.shalom_catalog_clock (
 singleton boolean primary key default true check (singleton),
 epoch uuid not null default gen_random_uuid(),
 revision bigint not null default 0 check (revision >= 0)
);
insert into public.shalom_catalog_clock default values;
create table public.shalom_catalog_changes (
 table_name text not null check (table_name in ('songs', 'artists', 'categories', 'albums', 'song_artists', 'song_categories', 'album_songs', 'song_links', 'song_capo_versions', 'medleys', 'repertoires', 'song_studio_arrangements')),
 record_id uuid not null,
 revision bigint not null unique check (revision > 0),
 primary key (table_name, record_id)
);
-- Only keys and revision numbers; never store historical payloads.
alter table public.shalom_catalog_clock enable row level security;
alter table public.shalom_catalog_changes enable row level security;
revoke all on public.shalom_catalog_clock, public.shalom_catalog_changes from public, anon, authenticated;
grant select on public.shalom_catalog_clock, public.shalom_catalog_changes to anon, authenticated;
create policy public_catalog_clock_read on public.shalom_catalog_clock for select to anon, authenticated using (true);
create policy public_catalog_changes_read on public.shalom_catalog_changes for select to anon, authenticated using (true);

-- Trigger-only internal privileges: writes serialize on one clock row until commit.
-- A rolled-back mutation rolls back its journal and revision too.
create function shalom_sync_internal.mark_change(p_table text,p_id uuid)
returns void language plpgsql security invoker set search_path='' as $$
declare v_revision bigint;
begin
 if p_id is null then raise exception 'Missing catalog key'; end if;
 update public.shalom_catalog_clock set revision=revision+1 where singleton returning revision into strict v_revision;
 insert into public.shalom_catalog_changes(table_name,record_id,revision)
 values(p_table,p_id,v_revision)
 on conflict(table_name,record_id) do update set revision=excluded.revision;
end;
$$;
revoke all on function shalom_sync_internal.mark_change(text,uuid) from public, anon, authenticated;

create function shalom_sync_internal.track_catalog()
returns trigger language plpgsql security definer set search_path='' as $$
declare
 old_row jsonb;
 new_row jsonb;
 old_id uuid;
 new_id uuid;
 key_name text;
 old_public boolean := false;
 new_public boolean := false;
begin
 if TG_TABLE_SCHEMA <> 'public' or TG_TABLE_NAME not in ('songs', 'artists', 'categories', 'albums', 'song_artists', 'song_categories', 'album_songs', 'song_links', 'song_capo_versions', 'medleys', 'repertoires', 'song_studio_arrangements') then
  raise exception 'Unexpected catalog trigger';
 end if;
 key_name := case when TG_TABLE_NAME='song_studio_arrangements' then 'song_id' else 'id' end;
 if TG_OP <> 'INSERT' then old_row := to_jsonb(OLD); old_id := (old_row->>key_name)::uuid; old_public := true; end if;
 if TG_OP <> 'DELETE' then new_row := to_jsonb(NEW); new_id := (new_row->>key_name)::uuid; new_public := true; end if;
 if TG_TABLE_NAME in ('medleys','repertoires') then
  old_public := coalesce((old_row->>'is_published')::boolean,false);
  new_public := coalesce((new_row->>'is_published')::boolean,false);
 elsif TG_TABLE_NAME='song_studio_arrangements' then
  -- Studio keys are already public song IDs. Changes to private/stale arrangements
  -- may invalidate a public key, but their contents are never journaled.
  old_public := old_id is not null and exists(select 1 from public.songs s where s.id=old_id);
  new_public := new_id is not null and exists(select 1 from public.songs s where s.id=new_id);
 end if;
 if TG_OP='UPDATE' and old_row=new_row then return null; end if;
 if old_public and (not new_public or old_id is distinct from new_id) then
  perform shalom_sync_internal.mark_change(TG_TABLE_NAME,old_id);
 end if;
 if new_public then perform shalom_sync_internal.mark_change(TG_TABLE_NAME,new_id); end if;
 -- A song revision change can hide a previously visible Studio arrangement.
 if TG_TABLE_NAME='songs' then
  if old_id is not null and (TG_OP='DELETE' or old_id is distinct from new_id) then
   perform shalom_sync_internal.mark_change('song_studio_arrangements',old_id);
  end if;
  if new_id is not null then perform shalom_sync_internal.mark_change('song_studio_arrangements',new_id); end if;
 end if;
 return null;
end;
$$;
revoke all on function shalom_sync_internal.track_catalog() from public, anon, authenticated;

-- No history survives TRUNCATE: deliberately reject it while the journal is active.
create function shalom_sync_internal.reject_truncate()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 raise exception 'Catalog TRUNCATE requires a maintenance procedure and new sync epoch';
end;
$$;
revoke all on function shalom_sync_internal.reject_truncate() from public, anon, authenticated;
create trigger shalom_catalog_track after insert or update or delete on public.songs for each row execute function shalom_sync_internal.track_catalog();
create trigger shalom_catalog_no_truncate before truncate on public.songs for each statement execute function shalom_sync_internal.reject_truncate();
create trigger shalom_catalog_track after insert or update or delete on public.artists for each row execute function shalom_sync_internal.track_catalog();
create trigger shalom_catalog_no_truncate before truncate on public.artists for each statement execute function shalom_sync_internal.reject_truncate();
create trigger shalom_catalog_track after insert or update or delete on public.categories for each row execute function shalom_sync_internal.track_catalog();
create trigger shalom_catalog_no_truncate before truncate on public.categories for each statement execute function shalom_sync_internal.reject_truncate();
create trigger shalom_catalog_track after insert or update or delete on public.albums for each row execute function shalom_sync_internal.track_catalog();
create trigger shalom_catalog_no_truncate before truncate on public.albums for each statement execute function shalom_sync_internal.reject_truncate();
create trigger shalom_catalog_track after insert or update or delete on public.song_artists for each row execute function shalom_sync_internal.track_catalog();
create trigger shalom_catalog_no_truncate before truncate on public.song_artists for each statement execute function shalom_sync_internal.reject_truncate();
create trigger shalom_catalog_track after insert or update or delete on public.song_categories for each row execute function shalom_sync_internal.track_catalog();
create trigger shalom_catalog_no_truncate before truncate on public.song_categories for each statement execute function shalom_sync_internal.reject_truncate();
create trigger shalom_catalog_track after insert or update or delete on public.album_songs for each row execute function shalom_sync_internal.track_catalog();
create trigger shalom_catalog_no_truncate before truncate on public.album_songs for each statement execute function shalom_sync_internal.reject_truncate();
create trigger shalom_catalog_track after insert or update or delete on public.song_links for each row execute function shalom_sync_internal.track_catalog();
create trigger shalom_catalog_no_truncate before truncate on public.song_links for each statement execute function shalom_sync_internal.reject_truncate();
create trigger shalom_catalog_track after insert or update or delete on public.song_capo_versions for each row execute function shalom_sync_internal.track_catalog();
create trigger shalom_catalog_no_truncate before truncate on public.song_capo_versions for each statement execute function shalom_sync_internal.reject_truncate();
create trigger shalom_catalog_track after insert or update or delete on public.medleys for each row execute function shalom_sync_internal.track_catalog();
create trigger shalom_catalog_no_truncate before truncate on public.medleys for each statement execute function shalom_sync_internal.reject_truncate();
create trigger shalom_catalog_track after insert or update or delete on public.repertoires for each row execute function shalom_sync_internal.track_catalog();
create trigger shalom_catalog_no_truncate before truncate on public.repertoires for each statement execute function shalom_sync_internal.reject_truncate();
create trigger shalom_catalog_track after insert or update or delete on public.song_studio_arrangements for each row execute function shalom_sync_internal.track_catalog();
create trigger shalom_catalog_no_truncate before truncate on public.song_studio_arrangements for each statement execute function shalom_sync_internal.reject_truncate();

-- Public payloads are read under caller RLS; explicit publication predicates prevent
-- a signed-in administrator from accidentally obtaining drafts through the public feed.
create function public.shalom_catalog_public_row(p_table text,p_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select case p_table
  when 'songs' then (select to_jsonb(r) from public.songs r where r.id=p_id)
  when 'artists' then (select to_jsonb(r) from public.artists r where r.id=p_id)
  when 'categories' then (select to_jsonb(r) from public.categories r where r.id=p_id)
  when 'albums' then (select to_jsonb(r) from public.albums r where r.id=p_id)
  when 'song_artists' then (select to_jsonb(r) from public.song_artists r where r.id=p_id)
  when 'song_categories' then (select to_jsonb(r) from public.song_categories r where r.id=p_id)
  when 'album_songs' then (select to_jsonb(r) from public.album_songs r where r.id=p_id)
  when 'song_links' then (select to_jsonb(r) from public.song_links r where r.id=p_id)
  when 'song_capo_versions' then (select to_jsonb(r) from public.song_capo_versions r where r.id=p_id)
  when 'medleys' then (select to_jsonb(r) from public.medleys r where r.id=p_id and r.is_published)
  when 'repertoires' then (select to_jsonb(r) from public.repertoires r where r.id=p_id and r.is_published)
  when 'song_studio_arrangements' then (select to_jsonb(r) from public.song_studio_arrangements r where r.song_id=p_id and exists(select 1 from public.songs s where s.id=r.song_id and s.updated_at=r.song_revision))
  else null end
$$;
revoke all on function public.shalom_catalog_public_row(text,uuid) from public, anon, authenticated;
grant execute on function public.shalom_catalog_public_row(text,uuid) to anon, authenticated;

-- A single stable statement observes a consistent MVCC snapshot. If a later page
-- sees a new revision, it returns restart_required rather than mixing windows.
create function public.shalom_catalog_delta(p_epoch uuid,p_from bigint,p_through bigint default null,p_limit integer default 100)
returns jsonb language sql stable security invoker set search_path='' as $$
 with clock as (
  select epoch, revision from public.shalom_catalog_clock where singleton
 ), valid as (
  select * from clock where epoch=p_epoch and p_from>=0 and p_from<=revision
   and (p_through is null or p_through=revision)
   and p_limit between 1 and 250
 ), candidates as (
  select c.table_name,c.record_id,c.revision from public.shalom_catalog_changes c cross join valid v
  where c.revision>p_from and c.revision<=v.revision
  order by c.revision limit (least(greatest(coalesce(p_limit,0),0),250)+1)
 ), page as (
  select * from candidates order by revision limit least(greatest(coalesce(p_limit,0),0),250)
 ), payloads as materialized (
  select p.*,public.shalom_catalog_public_row(p.table_name,p.record_id) as payload from page p
 ), summary as (
  select count(*) as count from candidates
 )
 select coalesce((
  select jsonb_build_object(
   'epoch',v.epoch,'from',p_from::text,'through',v.revision::text,
   'next',case when s.count>p_limit then (select max(revision)::text from page) else v.revision::text end,
   'complete',s.count<=p_limit,
   'changes',coalesce((select jsonb_agg(jsonb_build_object(
    'table',table_name,'id',record_id,'revision',revision::text,
    'operation',case when payload is null then 'delete' else 'upsert' end,'row',payload
   ) order by revision) from payloads),'[]'::jsonb)
  ) from valid v cross join summary s
 ), (select jsonb_build_object('restart_required',true,'epoch',epoch,'revision',revision::text) from clock));
$$;
revoke all on function public.shalom_catalog_delta(uuid,bigint,bigint,integer) from public, anon, authenticated;
grant execute on function public.shalom_catalog_delta(uuid,bigint,bigint,integer) to anon, authenticated;

-- Bootstrap reads this before and after the existing full fetch; same epoch and
-- revision are required. Expose revision as decimal text, never JS Number.
create function public.shalom_catalog_status()
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('epoch',epoch,'revision',revision::text) from public.shalom_catalog_clock where singleton
$$;
revoke all on function public.shalom_catalog_status() from public, anon, authenticated;
grant execute on function public.shalom_catalog_status() to anon, authenticated;
-- Raw clock revisions are not needed by clients. Keep explicit SELECT privileges
-- for invoker functions. No INSERT/UPDATE/DELETE grants on journal or clock.
commit;
