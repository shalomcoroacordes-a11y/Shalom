\set ON_ERROR_STOP on
-- After both synthetic suites; never run against production.
do $$begin if current_database()<>'shalom_catalog_test' then raise exception 'Disposable database required'; end if; end$$;
select epoch as old_epoch from public.shalom_catalog_clock \gset
create temporary table expected_catalog as
select jsonb_build_object(
 'songs',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.songs r),
 'artists',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.artists r),
 'categories',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.categories r),
 'albums',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.albums r),
 'song_artists',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.song_artists r),
 'song_categories',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.song_categories r),
 'album_songs',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.album_songs r),
 'song_links',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.song_links r),
 'song_capo_versions',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.song_capo_versions r),
 'medleys',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.medleys r),
 'repertoires',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.repertoires r),
 'song_studio_arrangements',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.song_studio_arrangements r),
 'artist_featured_songs',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.artist_featured_songs r),
 'contact_messages',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.contact_messages r),
 'home_recommendations',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.home_recommendations r),
 'site_content',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.site_content r),
 'donation_settings',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.donation_settings r)
) as payload;
\ir ../../docs/catalog-sync/rollback.draft.sql
select public.test_assert(to_regclass('public.shalom_catalog_clock') is null,'clock removed');
select public.test_assert(to_regclass('public.shalom_catalog_changes') is null,'journal removed');
select public.test_assert(to_regprocedure('public.shalom_admin_catalog_manifest()') is null,'manifest removed');
select public.test_assert(to_regnamespace('shalom_sync_internal') is null,'internal schema removed');
select public.test_assert(not exists(select 1 from pg_trigger where tgname in ('shalom_catalog_track','shalom_catalog_no_truncate')),'sync triggers removed');
select public.test_assert(payload=jsonb_build_object(
 'songs',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.songs r),
 'artists',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.artists r),
 'categories',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.categories r),
 'albums',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.albums r),
 'song_artists',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.song_artists r),
 'song_categories',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.song_categories r),
 'album_songs',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.album_songs r),
 'song_links',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.song_links r),
 'song_capo_versions',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.song_capo_versions r),
 'medleys',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.medleys r),
 'repertoires',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.repertoires r),
 'song_studio_arrangements',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.song_studio_arrangements r),
 'artist_featured_songs',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.artist_featured_songs r),
 'contact_messages',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.contact_messages r),
 'home_recommendations',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.home_recommendations r),
 'site_content',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.site_content r),
 'donation_settings',(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) from public.donation_settings r)
),'all original catalog and admin rows unchanged') from expected_catalog;
\ir ../../docs/catalog-sync/public-journal.draft.sql
\ir ../../docs/catalog-sync/admin-manifest.draft.sql
set role anon;
select public.test_assert((public.shalom_catalog_status()->>'epoch')::uuid<>:'old_epoch'::uuid,'new installation uses new epoch');
select public.test_assert((public.shalom_catalog_delta(:'old_epoch',0)->>'restart_required')::boolean,'stale cursor must restart');
select public.test_assert(not has_function_privilege('anon','public.shalom_admin_catalog_manifest()','EXECUTE'),'anon cannot access admin manifest after reinstall');
reset role;
\echo 'Catalog rollback and reinstallation regression passed'
