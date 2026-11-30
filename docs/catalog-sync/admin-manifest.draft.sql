-- Development draft only. Not applied to production.
begin;
create function public.shalom_admin_catalog_manifest()
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare
 v_uid uuid := auth.uid();
 v_access jsonb;
 v_tables jsonb;
begin
 if v_uid is null then raise exception 'Admin authentication required' using errcode='42501'; end if;
 v_access := public.admin_my_access();
 if not coalesce((v_access->>'authorized')::boolean,false) or coalesce((v_access->>'blocked')::boolean,false) then
  raise exception 'Admin access required' using errcode='42501';
 end if;
 -- Fixed table references, caller RLS, no private payload returned.
 select jsonb_build_object(
  'songs',(select jsonb_build_object('count',count(*),'digest',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) order by r.id)::text,'[]'),'UTF8')),'hex')) from public.songs r),
  'artists',(select jsonb_build_object('count',count(*),'digest',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) order by r.id)::text,'[]'),'UTF8')),'hex')) from public.artists r),
  'artist_featured_songs',(select jsonb_build_object('count',count(*),'digest',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) order by r.artist_id,r.song_id)::text,'[]'),'UTF8')),'hex')) from public.artist_featured_songs r),
  'albums',(select jsonb_build_object('count',count(*),'digest',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) order by r.id)::text,'[]'),'UTF8')),'hex')) from public.albums r),
  'categories',(select jsonb_build_object('count',count(*),'digest',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) order by r.id)::text,'[]'),'UTF8')),'hex')) from public.categories r),
  'song_artists',(select jsonb_build_object('count',count(*),'digest',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) order by r.id)::text,'[]'),'UTF8')),'hex')) from public.song_artists r),
  'song_categories',(select jsonb_build_object('count',count(*),'digest',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) order by r.id)::text,'[]'),'UTF8')),'hex')) from public.song_categories r),
  'album_songs',(select jsonb_build_object('count',count(*),'digest',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) order by r.id)::text,'[]'),'UTF8')),'hex')) from public.album_songs r),
  'song_links',(select jsonb_build_object('count',count(*),'digest',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) order by r.id)::text,'[]'),'UTF8')),'hex')) from public.song_links r),
  'song_capo_versions',(select jsonb_build_object('count',count(*),'digest',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) order by r.id)::text,'[]'),'UTF8')),'hex')) from public.song_capo_versions r),
  'medleys',(select jsonb_build_object('count',count(*),'digest',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) order by r.id)::text,'[]'),'UTF8')),'hex')) from public.medleys r),
  'repertoires',(select jsonb_build_object('count',count(*),'digest',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) order by r.id)::text,'[]'),'UTF8')),'hex')) from public.repertoires r),
  'contact_messages',(select jsonb_build_object('count',count(*),'digest',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) order by r.id)::text,'[]'),'UTF8')),'hex')) from public.contact_messages r),
  'home_recommendations',(select jsonb_build_object('count',count(*),'digest',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) order by r.id)::text,'[]'),'UTF8')),'hex')) from public.home_recommendations r),
  'site_content',(select jsonb_build_object('count',count(*),'digest',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) order by r.content_key collate "C")::text,'[]'),'UTF8')),'hex')) from public.site_content r),
  'donation_settings',(select jsonb_build_object('count',count(*),'digest',encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(r) order by r.id)::text,'[]'),'UTF8')),'hex')) from public.donation_settings r)
 ) into v_tables;
 return jsonb_build_object('owner',v_uid,'scope',encode(sha256(convert_to(jsonb_build_object('owner',v_uid,'access',v_access)::text,'UTF8')),'hex'),'tables',v_tables);
end;
$$;
revoke all on function public.shalom_admin_catalog_manifest() from public, anon, authenticated;
grant execute on function public.shalom_admin_catalog_manifest() to authenticated;
commit;
