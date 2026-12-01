\set ON_ERROR_STOP on
-- Dedicated disposable fixture; no production credentials or real songs.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.actor',true),'')::uuid$$;
grant usage on schema auth to authenticated;
create function public.admin_has_permission(text) returns boolean language sql stable as $$select auth.uid()='00000000-0000-4000-8000-000000000001'::uuid and $1='songs.publish'$$;
create table public.songs(id uuid primary key,title text not null,lyrics text,updated_at timestamptz not null);
create table public.song_versions(id uuid primary key default gen_random_uuid(),parent_song_id uuid not null references public.songs(id) on delete cascade,version_song_id uuid not null references public.songs(id) on delete cascade,label text,sort_order int not null default 0,unique(parent_song_id,version_song_id),check(parent_song_id<>version_song_id));
create table public.fixture_song_links(song_id uuid references public.songs(id),url text);
alter table public.songs enable row level security;
create policy songs_public on public.songs for select to anon,authenticated using(true);
create policy songs_admin on public.songs for all to authenticated using(public.admin_has_permission('songs.publish')) with check(public.admin_has_permission('songs.publish'));
alter table public.song_versions enable row level security;
create policy relations_read on public.song_versions for select to anon,authenticated using(true);
grant select on public.songs,public.song_versions to anon,authenticated;
grant insert,update,delete on public.songs,public.song_versions to authenticated;
grant select,insert on public.fixture_song_links to authenticated;
-- Synthetic existing RPC with the same signature and create-only behavior.
create function public.admin_publish_song(p_song jsonb,p_artists jsonb,p_categories jsonb,p_albums jsonb,p_links jsonb,p_capos jsonb,p_expected timestamptz)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare sid uuid:=(p_song->>'id')::uuid; revision timestamptz:=clock_timestamp();
begin
 if public.admin_has_permission('songs.publish') is not true or p_expected is not null then raise exception 'denied';end if;
 insert into public.songs values(sid,p_song->>'title',p_song->>'lyrics',revision);
 insert into public.fixture_song_links select sid,value->>'url' from jsonb_array_elements(p_links);
 return jsonb_build_object('id',sid,'updated_at',revision);
end$$;
insert into public.songs values('10000000-0000-4000-8000-000000000001','Original','Original lyrics','2026-11-01T00:00:00Z'),('10000000-0000-4000-8000-000000000002','Legacy','Legacy lyrics','2026-11-01T00:00:00Z');
insert into public.song_versions(parent_song_id,version_song_id,label) values('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','Legacy');
\ir ../../sql/SHALOM_MUSICAL_VERSION_PUBLICATION_REVIEW.sql
\ir ../../sql/SHALOM_MUSICAL_VERSION_PUBLICATION_REVIEW.sql
do $$begin
 if exists(select 1 from public.song_versions where relation_kind<>'version') then raise exception 'legacy relation changed';end if;
 if has_function_privilege('anon','public.admin_publish_musical_version(jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,uuid,timestamptz,text)','EXECUTE') then raise exception 'anon execute allowed';end if;
end$$;
alter table public.song_versions add constraint force_relation_failure check(label<>'Force rollback');
set role authenticated;
select set_config('test.actor','00000000-0000-4000-8000-000000000001',false);
do $test$
declare
 parent uuid:='10000000-0000-4000-8000-000000000001';
 sid uuid:='10000000-0000-4000-8000-000000000003';
 result jsonb;
 data jsonb:=jsonb_build_object('id',sid,'title','New arrangement','lyrics','New lyrics');
 rev timestamptz:='2026-11-01T00:00:00Z';
begin
 begin
  perform public.admin_publish_musical_version(data,'[]','[]','[]','[{"url":"https://example.test"}]','[]',parent,rev,'Force rollback');
  raise exception 'expected failure';
 exception when check_violation then null;end;
 if exists(select 1 from public.songs where id=sid) or exists(select 1 from public.fixture_song_links where song_id=sid) then raise exception 'partial write';end if;
 begin
  perform public.admin_publish_musical_version(data,'[]','[]','[]','[]','[]',parent,rev+interval '1 second','Coral');
  raise exception 'expected stale revision';
 exception when others then if sqlerrm not like 'CONFLICT:%' then raise;end if;end;
 result:=public.admin_publish_musical_version(data,'[]','[]','[]','[{"url":"https://example.test"}]','[]',parent,rev,'Coral');
 if not exists(select 1 from public.song_versions where id=(result->>'relation_id')::uuid and parent_song_id=parent and version_song_id=sid and relation_kind='version') then raise exception 'link missing';end if;
 if not exists(select 1 from public.songs where id=parent and lyrics='Original lyrics' and updated_at=rev) then raise exception 'original modified';end if;
 if not exists(select 1 from public.fixture_song_links where song_id=sid) then raise exception 'link data missing';end if;
 begin
  perform public.admin_publish_musical_version(data,'[]','[]','[]','[]','[]',parent,rev,'Duplicate');
  raise exception 'expected duplicate rejection';
 exception when others then if sqlerrm not like 'CONFLICT:%' then raise;end if;end;
end
$test$;
select set_config('test.actor','00000000-0000-4000-8000-000000000002',false);
do $$begin
 begin
  perform public.admin_publish_musical_version('{"id":"10000000-0000-4000-8000-000000000004","title":"Unauthorized"}','[]','[]','[]','[]','[]','10000000-0000-4000-8000-000000000001','2026-11-01T00:00:00Z','Unauthorized');
  raise exception 'expected permission failure';
 exception when insufficient_privilege then null;end;
 if exists(select 1 from public.songs where id='10000000-0000-4000-8000-000000000004') then raise exception 'unauthorized write';end if;
end$$;
reset role;
\echo 'Musical version publication: legacy, rollback, stale revision, independent new song, permission and exact relation tests.'
