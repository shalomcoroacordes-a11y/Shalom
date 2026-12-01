-- REVIEW ONLY. Requires typed song_versions. Do not replace the existing RPC.
-- Server-side pagination counts groups before applying LIMIT/OFFSET.
begin;
create or replace function public.search_musical_library(
 p_query text default null,p_song_type text default null,p_category_id uuid default null,
 p_album_id uuid default null,p_limit integer default 24,p_offset integer default 0
) returns table(id uuid,title text,slug text,tone text,song_type text,difficulty text,
 artists jsonb,categories jsonb,albums jsonb,total_count bigint,version_count bigint,version_label text,versions jsonb)
language sql stable security invoker set search_path=''
as $$
with recursive
 settings as (
  select nullif(btrim(coalesce(p_query,'')),'') q,
   nullif(btrim(coalesce(p_query,'')),'') is null and p_album_id is null as grouped
 ),
 category_tree(id) as (
  select c.id from public.categories c where c.id=p_category_id
  union select c.id from public.categories c join category_tree t on c.parent_id=t.id
 ),
 -- Never traverse a hidden song or a non-version edge.
 edges as (
  select v.id,v.parent_song_id,v.version_song_id,v.label,v.sort_order
  from public.song_versions v join public.songs a on a.id=v.parent_song_id join public.songs b on b.id=v.version_song_id
  where v.relation_kind='version' and a.id<>b.id
 ),
 incoming as (
  select distinct on (e.version_song_id) e.version_song_id,e.label,e.sort_order
  from edges e order by e.version_song_id,e.sort_order,e.id
 ),
 graph(a,b) as (
  select parent_song_id,version_song_id from edges where (select grouped from settings)
  union select version_song_id,parent_song_id from edges where (select grouped from settings)
 ),
 reach(seed,node) as (
  select distinct a,a from graph
  union
  select r.seed,g.b from reach r join graph g on g.a=r.node
 ),
 components as (
  select node,min(seed::text) family from reach group by node
 ),
 eligible as (
  select s.id,s.title,s.slug,s.tone,s.song_type,s.difficulty,s.capo_position,s.capo_key,
   case when i.version_song_id is not null then coalesce(nullif(i.label,''),'Versión alternativa')
        when exists(select 1 from edges e where e.parent_song_id=s.id) then 'Versión original' else null end as arrangement,
   i.version_song_id is null as root,coalesce(i.sort_order,0) as arrangement_order,
   coalesce(c.family,s.id::text) as family
  from public.songs s cross join settings cfg
  left join incoming i on i.version_song_id=s.id left join components c on c.node=s.id
  where (nullif(btrim(coalesce(p_song_type,'')),'') is null or lower(s.song_type)=lower(btrim(p_song_type)))
  and (p_category_id is null or exists(select 1 from public.song_categories sc where sc.song_id=s.id and sc.category_id in(select id from category_tree)))
  and (p_album_id is null or exists(select 1 from public.album_songs als where als.song_id=s.id and als.album_id=p_album_id))
  and (cfg.q is null or coalesce(s.title,'') ilike '%'||cfg.q||'%' or coalesce(s.lyrics,'') ilike '%'||cfg.q||'%'
   or coalesce(s.tone,'') ilike '%'||cfg.q||'%' or coalesce(s.difficulty,'') ilike '%'||cfg.q||'%'
   or coalesce(s.song_type,'') ilike '%'||cfg.q||'%' or coalesce(i.label,'') ilike '%'||cfg.q||'%'
   or exists(select 1 from public.song_artists sa join public.artists a on a.id=sa.artist_id where sa.song_id=s.id and a.name ilike '%'||cfg.q||'%')
   or exists(select 1 from public.song_categories sc join public.categories c on c.id=sc.category_id where sc.song_id=s.id and c.name ilike '%'||cfg.q||'%')
   or exists(select 1 from public.album_songs als join public.albums al on al.id=als.album_id where als.song_id=s.id and al.title ilike '%'||cfg.q||'%'))
 ),
 ranked as (
  select e.*,row_number() over(partition by e.family order by e.root desc,e.arrangement_order,lower(e.title),e.id) as rn,
   count(*) over(partition by e.family) as members
  from eligible e
 ),
 page as (
  select r.*,count(*) over() as total from ranked r where r.rn=1
  order by lower(r.title),r.id limit least(greatest(coalesce(p_limit,24),1),100) offset greatest(coalesce(p_offset,0),0)
 )
 select p.id,p.title,p.slug,p.tone,p.song_type,p.difficulty,
  coalesce((select jsonb_agg(distinct jsonb_build_object('id',a.id,'name',a.name,'artist_type',a.artist_type))
   from public.song_artists sa join public.artists a on a.id=sa.artist_id
   join eligible m on m.id=sa.song_id where m.family=p.family),'[]'::jsonb),
  coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'song_type',c.song_type,'slug',c.slug) order by lower(c.name))
   from public.song_categories sc join public.categories c on c.id=sc.category_id where sc.song_id=p.id),'[]'::jsonb),
  coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'title',a.title,'slug',a.slug) order by lower(a.title))
   from public.album_songs als join public.albums a on a.id=als.album_id where als.song_id=p.id),'[]'::jsonb),
  p.total,p.members,p.arrangement,
  case when p.members>1 then coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'tone',m.tone,'capo_position',m.capo_position,'capo_key',m.capo_key,'version_label',m.arrangement,
   'artists',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'name',a.name) order by lower(a.name)) from public.song_artists sa join public.artists a on a.id=sa.artist_id where sa.song_id=m.id),'[]'::jsonb))
   order by m.root desc,m.arrangement_order,lower(m.title),m.id) from eligible m where m.family=p.family),'[]'::jsonb) else '[]'::jsonb end
 from page p order by lower(p.title),p.id;
$$;
revoke all on function public.search_musical_library(text,text,uuid,uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.search_musical_library(text,text,uuid,uuid,integer,integer) to anon,authenticated;
commit;
