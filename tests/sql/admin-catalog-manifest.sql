\set ON_ERROR_STOP on
-- Run after catalog-journal.sql in the disposable database only.
do $$begin if current_database()<>'shalom_catalog_test' then raise exception 'Disposable database required'; end if; end$$;
create schema auth;
grant usage on schema auth to authenticated,anon;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
create function public.admin_my_access() returns jsonb language sql stable as $$
 select jsonb_build_object('authorized',coalesce(current_setting('test.allowed',true),'')='yes','blocked',false,'permissions',jsonb_build_array(coalesce(current_setting('test.scope',true),'')))
$$;
create table public.artist_featured_songs(artist_id uuid not null,song_id uuid not null,primary key(artist_id,song_id));
create table public.site_content(content_key text primary key,content jsonb);
create table public.contact_messages(id uuid primary key,owner uuid not null,body text);
create table public.home_recommendations(id uuid primary key);
create table public.donation_settings(id uuid primary key);
alter table public.artist_featured_songs enable row level security;
grant select on public.artist_featured_songs to authenticated;
create policy admin_fixture_read on public.artist_featured_songs for select to authenticated using (true);
alter table public.site_content enable row level security;
grant select on public.site_content to authenticated;
create policy admin_fixture_read on public.site_content for select to authenticated using (true);
alter table public.contact_messages enable row level security;
grant select on public.contact_messages to authenticated;
create policy admin_fixture_read on public.contact_messages for select to authenticated using (owner=auth.uid());
alter table public.home_recommendations enable row level security;
grant select on public.home_recommendations to authenticated;
create policy admin_fixture_read on public.home_recommendations for select to authenticated using (true);
alter table public.donation_settings enable row level security;
grant select on public.donation_settings to authenticated;
create policy admin_fixture_read on public.donation_settings for select to authenticated using (true);
insert into public.contact_messages values('00000000-0000-0000-0000-000000000101','00000000-0000-0000-0000-000000000201','secret A'),('00000000-0000-0000-0000-000000000102','00000000-0000-0000-0000-000000000202','secret B');
insert into public.site_content values('b','{}'),('a','{}');
\ir ../../docs/catalog-sync/admin-manifest.draft.sql
select public.test_assert(not has_function_privilege('anon','public.shalom_admin_catalog_manifest()','EXECUTE'),'anon blocked');
set role authenticated;
select set_config('test.uid','00000000-0000-0000-0000-000000000201',false);
select set_config('test.allowed','yes',false);
select set_config('test.scope','editor',false);
select public.shalom_admin_catalog_manifest() as initial \gset
select public.test_assert((:'initial'::jsonb->'tables'->'contact_messages'->>'count')::int=1,'caller RLS filters contact messages');
select public.test_assert(position('secret' in :'initial')=0,'no payload returned');
select public.test_assert(public.shalom_admin_catalog_manifest()=:'initial'::jsonb,'stable digest');
reset role;
update public.contact_messages set body='secret B changed' where owner='00000000-0000-0000-0000-000000000202';
set role authenticated;
select public.test_assert(public.shalom_admin_catalog_manifest()=:'initial'::jsonb,'invisible message does not change manifest');
reset role;
update public.contact_messages set body='secret A changed' where owner='00000000-0000-0000-0000-000000000201';
set role authenticated;
select public.test_assert(public.shalom_admin_catalog_manifest()->'tables'->'contact_messages'->>'digest'<>:'initial'::jsonb->'tables'->'contact_messages'->>'digest','visible change detected');
select public.test_assert(public.shalom_admin_catalog_manifest()->'tables'->'songs'=:'initial'::jsonb->'tables'->'songs','unmodified table digest stable');
select set_config('test.scope','reviewer',false);
select public.test_assert(public.shalom_admin_catalog_manifest()->>'scope'<>:'initial'::jsonb->>'scope','scope change detected');
select set_config('test.uid','00000000-0000-0000-0000-000000000202',false);
select public.test_assert(public.shalom_admin_catalog_manifest()->>'owner'='00000000-0000-0000-0000-000000000202','owner is server derived');
select set_config('test.allowed','no',false);
do $$begin
 begin perform public.shalom_admin_catalog_manifest();raise exception 'Unauthorized manifest succeeded';
 exception when insufficient_privilege then null;end;
end$$;
reset role;
\echo 'Admin manifest synthetic privacy and digest regression passed'
