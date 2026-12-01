\set ON_ERROR_STOP on
-- Synthetic fixtures only; never run on the real SHALOM database.
do $$begin
 if current_database() <> 'shalom_catalog_test' then raise exception 'Disposable database required'; end if;
end$$;
create role anon nologin;
create role authenticated nologin;
create table public.songs(id uuid primary key, lyrics text not null, updated_at timestamptz not null);
create table public.artists(id uuid primary key, title text);
create table public.categories(id uuid primary key, title text);
create table public.albums(id uuid primary key, title text);
create table public.song_artists(id uuid primary key, title text);
create table public.album_songs(id uuid primary key, title text);
create table public.song_links(id uuid primary key, title text);
create table public.song_capo_versions(id uuid primary key, title text);
create table public.song_categories(id uuid primary key,song_id uuid not null references public.songs on delete cascade);
create table public.medleys(id uuid primary key,is_published boolean not null,title text);
create table public.repertoires(id uuid primary key,is_published boolean not null,title text);
create table public.song_studio_arrangements(song_id uuid primary key references public.songs on delete cascade,song_revision timestamptz not null,arrangement jsonb not null);
alter table public.songs enable row level security;
grant select on public.songs to anon,authenticated;
create policy read_catalog on public.songs for select to anon using (true);
create policy authenticated_fixture on public.songs for select to authenticated using (true);
alter table public.artists enable row level security;
grant select on public.artists to anon,authenticated;
create policy read_catalog on public.artists for select to anon using (true);
create policy authenticated_fixture on public.artists for select to authenticated using (true);
alter table public.categories enable row level security;
grant select on public.categories to anon,authenticated;
create policy read_catalog on public.categories for select to anon using (true);
create policy authenticated_fixture on public.categories for select to authenticated using (true);
alter table public.albums enable row level security;
grant select on public.albums to anon,authenticated;
create policy read_catalog on public.albums for select to anon using (true);
create policy authenticated_fixture on public.albums for select to authenticated using (true);
alter table public.song_artists enable row level security;
grant select on public.song_artists to anon,authenticated;
create policy read_catalog on public.song_artists for select to anon using (true);
create policy authenticated_fixture on public.song_artists for select to authenticated using (true);
alter table public.song_categories enable row level security;
grant select on public.song_categories to anon,authenticated;
create policy read_catalog on public.song_categories for select to anon using (true);
create policy authenticated_fixture on public.song_categories for select to authenticated using (true);
alter table public.album_songs enable row level security;
grant select on public.album_songs to anon,authenticated;
create policy read_catalog on public.album_songs for select to anon using (true);
create policy authenticated_fixture on public.album_songs for select to authenticated using (true);
alter table public.song_links enable row level security;
grant select on public.song_links to anon,authenticated;
create policy read_catalog on public.song_links for select to anon using (true);
create policy authenticated_fixture on public.song_links for select to authenticated using (true);
alter table public.song_capo_versions enable row level security;
grant select on public.song_capo_versions to anon,authenticated;
create policy read_catalog on public.song_capo_versions for select to anon using (true);
create policy authenticated_fixture on public.song_capo_versions for select to authenticated using (true);
alter table public.medleys enable row level security;
grant select on public.medleys to anon,authenticated;
create policy read_catalog on public.medleys for select to anon using (is_published);
create policy authenticated_fixture on public.medleys for select to authenticated using (true);
alter table public.repertoires enable row level security;
grant select on public.repertoires to anon,authenticated;
create policy read_catalog on public.repertoires for select to anon using (is_published);
create policy authenticated_fixture on public.repertoires for select to authenticated using (true);
alter table public.song_studio_arrangements enable row level security;
grant select on public.song_studio_arrangements to anon,authenticated;
create policy read_catalog on public.song_studio_arrangements for select to anon using (exists(select 1 from public.songs s where s.id=song_id and s.updated_at=song_revision));
create policy authenticated_fixture on public.song_studio_arrangements for select to authenticated using (true);
-- Existing catalog before installing the journal (bootstrap must include these).
insert into public.songs values('00000000-0000-0000-0000-000000000001','Mí(A)rame','2026-01-01T00:00:00Z');
insert into public.song_categories values('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001');
insert into public.song_studio_arrangements values('00000000-0000-0000-0000-000000000001','2026-01-01T00:00:00Z','{"v":1}');
insert into public.medleys values('00000000-0000-0000-0000-000000000003',true,'Publicado');
insert into public.songs values('00000000-0000-0000-0000-000000000007','Canto previo sin cambios','2026-01-01T00:00:00Z');
insert into public.song_studio_arrangements values('00000000-0000-0000-0000-000000000007','2026-01-01T00:00:00Z','{"v":1}');
\ir ../../docs/catalog-sync/public-journal.draft.sql
create function public.test_assert(ok boolean,msg text) returns void language plpgsql security invoker as $$begin if ok is distinct from true then raise exception 'Assertion failed: %',msg; end if; end$$;
select public.test_assert((public.shalom_catalog_status()->>'revision')='0','initial cursor');
select epoch as epoch from public.shalom_catalog_clock \gset
set role anon;
select public.test_assert(public.shalom_catalog_public_row('songs','00000000-0000-0000-0000-000000000001')->>'lyrics'='Mí(A)rame','bootstrap existing song');
select public.test_assert((public.shalom_catalog_delta(:'epoch',0)->>'complete')::boolean,'empty delta');
select public.test_assert(not has_table_privilege(current_user,'public.shalom_catalog_changes','INSERT'),'anon cannot write journal');
select public.test_assert(not has_schema_privilege(current_user,'shalom_sync_internal','USAGE'),'anon cannot use internal schema');
reset role;
-- Never-published collections must not appear in the public journal.
insert into public.medleys values('00000000-0000-0000-0000-000000000004',false,'SECRET DRAFT');
insert into public.repertoires values('00000000-0000-0000-0000-000000000005',false,'SECRET REPERTOIRE');
update public.medleys set title='SECRET EDIT' where id='00000000-0000-0000-0000-000000000004';
select public.test_assert((select revision=0 from public.shalom_catalog_clock),'drafts do not advance cursor');
set role authenticated;
select public.test_assert(public.shalom_catalog_public_row('medleys','00000000-0000-0000-0000-000000000004') is null,'even authenticated feed excludes draft');
select public.test_assert(public.shalom_catalog_public_row('repertoires','00000000-0000-0000-0000-000000000005') is null,'repertoire draft excluded');
reset role;
-- A song change must invalidate Studio even without a Studio update.
update public.songs set lyrics='Míra(G)me',updated_at='2026-01-02T00:00:00Z' where id='00000000-0000-0000-0000-000000000001';
set role anon;
select public.test_assert(jsonb_array_length(public.shalom_catalog_delta(:'epoch',0)->'changes')=2,'song and Studio tracked');
select public.test_assert(public.shalom_catalog_public_row('song_studio_arrangements','00000000-0000-0000-0000-000000000001') is null,'stale Studio excluded');
select public.test_assert(exists(select 1 from jsonb_array_elements(public.shalom_catalog_delta(:'epoch',0)->'changes') c where c->>'table'='song_studio_arrangements' and c->>'operation'='delete' and c->'row'='null'::jsonb),'Studio tombstone');
select public.shalom_catalog_delta(:'epoch',0,null,1)->>'through' as through, public.shalom_catalog_delta(:'epoch',0,null,1)->>'next' as next \gset
select public.test_assert((public.shalom_catalog_delta(:'epoch',:'next',:'through',1)->>'complete')::boolean,'last page');
reset role;
-- Commit another transaction during pagination: reject old window.
update public.medleys set is_published=false where id='00000000-0000-0000-0000-000000000003';
set role anon;
select public.test_assert((public.shalom_catalog_delta(:'epoch',:'next',:'through',1)->>'restart_required')::boolean,'changed window restarts');
select public.test_assert(exists(select 1 from jsonb_array_elements(public.shalom_catalog_delta(:'epoch',0)->'changes') c where c->>'table'='medleys' and c->>'operation'='delete'),'unpublish tombstone');
reset role;
-- Rollback must preserve clock and journal.
select revision as before_rollback from public.shalom_catalog_clock \gset
begin;
insert into public.artists values('00000000-0000-0000-0000-000000000006','Rolled back');
rollback;
select public.test_assert((select revision=:'before_rollback'::bigint from public.shalom_catalog_clock),'rollback cursor');
select public.test_assert(not exists(select 1 from public.shalom_catalog_changes where record_id='00000000-0000-0000-0000-000000000006'),'rollback journal');
-- Publish draft, then unpublish; no historic payload should remain.
update public.repertoires set is_published=true,title='Public title' where id='00000000-0000-0000-0000-000000000005';
select public.test_assert(public.shalom_catalog_public_row('repertoires','00000000-0000-0000-0000-000000000005')->>'title'='Public title','published draft');
update public.repertoires set is_published=false,title='SECRET AGAIN' where id='00000000-0000-0000-0000-000000000005';
-- Delete a song that predates the journal and never received an update.
select revision as before_old_delete from public.shalom_catalog_clock \gset
delete from public.songs where id='00000000-0000-0000-0000-000000000007';
set role anon;
select public.test_assert(exists(select 1 from jsonb_array_elements(public.shalom_catalog_delta(:'epoch',:'before_old_delete')->'changes') c where c->>'table'='song_studio_arrangements' and c->>'id'='00000000-0000-0000-0000-000000000007' and c->>'operation'='delete'),'untouched bootstrap Studio tombstone');
reset role;
-- Cascading song deletion and its Studio/category links.
delete from public.songs where id='00000000-0000-0000-0000-000000000001';
set role anon;
select public.test_assert(exists(select 1 from jsonb_array_elements(public.shalom_catalog_delta(:'epoch',0)->'changes') c where c->>'table'='songs' and c->>'operation'='delete'),'song deletion');
select public.test_assert(exists(select 1 from jsonb_array_elements(public.shalom_catalog_delta(:'epoch',0)->'changes') c where c->>'table'='song_categories' and c->>'operation'='delete'),'cascade deletion');
select public.test_assert(position('SECRET' in public.shalom_catalog_delta(:'epoch',0)::text)=0,'no historical drafts in payload');
select public.test_assert((public.shalom_catalog_delta('ffffffff-ffff-ffff-ffff-ffffffffffff',0)->>'restart_required')::boolean,'wrong epoch');
reset role;
do $$begin
 begin truncate public.artists; raise exception 'truncate unexpectedly succeeded';
 exception when others then
  if SQLERRM <> 'Catalog TRUNCATE requires a maintenance procedure and new sync epoch' then raise; end if;
 end;
end$$;
\echo 'Catalog journal synthetic regression passed'
