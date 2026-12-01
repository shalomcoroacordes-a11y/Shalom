\set ON_ERROR_STOP on
-- Disposable schema only.
create role anon nologin;
create role authenticated nologin;
create table public.songs(id uuid primary key,title text,slug text,tone text,song_type text,difficulty text,lyrics text,capo_position int,capo_key text);
create table public.song_versions(id uuid primary key,parent_song_id uuid,version_song_id uuid,label text,sort_order int,relation_kind text);
create table public.artists(id uuid primary key,name text,artist_type text);
create table public.categories(id uuid primary key,name text,slug text,song_type text,parent_id uuid);
create table public.albums(id uuid primary key,title text,slug text);
create table public.song_artists(song_id uuid,artist_id uuid);
create table public.song_categories(song_id uuid,category_id uuid);
create table public.album_songs(song_id uuid,album_id uuid);
grant select on all tables in schema public to anon,authenticated;
alter table public.songs enable row level security;
create policy visible on public.songs for select to anon,authenticated using(title<>'Hidden');
\ir ../../sql/SHALOM_MUSICAL_LIBRARY_SEARCH_REVIEW.sql
insert into public.songs values
 ('10000000-0000-4000-8000-000000000001','Gloria','gloria','G','catolico',null,'Original lyrics',0,null),
 ('10000000-0000-4000-8000-000000000002','Gloria en el cielo','cielo','D','catolico',null,'Un coro especial',2,'C'),
 ('10000000-0000-4000-8000-000000000003','Cantemos','cantemos','A','catolico',null,'Fragmento',0,null),
 ('10000000-0000-4000-8000-000000000004','Hidden','hidden','F','catolico',null,'Hidden',0,null),
 ('10000000-0000-4000-8000-000000000005','Otro arreglo','otro','E','mixto',null,'Other',0,null);
insert into public.song_versions values
 (gen_random_uuid(),'10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','Coral',0,'version'),
 (gen_random_uuid(),'10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000005','Acústica',1,'version'),
 (gen_random_uuid(),'10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','Fragmento',0,'contains_fragment'),
 (gen_random_uuid(),'10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','Oculta',0,'version');
insert into public.artists values('20000000-0000-4000-8000-000000000001','Coro de prueba','catolico');
insert into public.song_artists values('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001');
set role anon;
do $test$
declare first_row record; second_row record;
begin
 select * into first_row from public.search_musical_library(p_limit=>1);
 select * into second_row from public.search_musical_library(p_limit=>1,p_offset=>1);
 if first_row.title<>'Cantemos' or first_row.total_count<>2 or first_row.version_count<>1 then raise exception 'incorrect first group';end if;
 if second_row.title<>'Gloria' or second_row.total_count<>2 or second_row.version_count<>3 or jsonb_array_length(second_row.versions)<>3 then raise exception 'incorrect family';end if;
 if second_row.versions::text like '%Hidden%' or second_row.versions::text like '%Cantemos%' then raise exception 'unrelated/hidden song included';end if;
 if second_row.artists::text not like '%Coro de prueba%' then raise exception 'family artist missing';end if;
 if (select count(*) from public.search_musical_library(p_query=>'Coral') where title='Gloria en el cielo' and version_count=1)<>1 then raise exception 'version label search';end if;
 if (select count(*) from public.search_musical_library(p_query=>'coro especial') where title='Gloria en el cielo')<>1 then raise exception 'lyric search';end if;
 if (select count(*) from public.search_musical_library(p_query=>'Gloria') where version_count=1)<>2 then raise exception 'individual search';end if;
 if (select version_count from public.search_musical_library(p_song_type=>'catolico') where title='Gloria')<>2 then raise exception 'filter group membership';end if;
end
$test$;
reset role;
\echo 'Musical library: connected groups, page count, labels, lyrics, RLS, distinct fragments and type filters.'
