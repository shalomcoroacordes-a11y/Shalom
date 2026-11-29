\set ON_ERROR_STOP on
-- This includes the existing history regression in an empty disposable DB.
\ir studio-history.sql
-- Fixture for the existing atomic publication RPC, NOT a production replacement.
grant update on public.songs to authenticated;
create function public.admin_publish_song(p_song jsonb,p_artists jsonb,p_categories jsonb,p_albums jsonb,p_links jsonb,p_capos jsonb,p_expected timestamptz)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare sid uuid:=(p_song->>'id')::uuid; revision timestamptz;
begin
 if public.admin_has_permission('songs.publish') is not true then raise exception 'denied';end if;
 update public.songs set lyrics=p_song->>'lyrics',updated_at=clock_timestamp() where id=sid and updated_at=p_expected returning updated_at into revision;
 if not found then raise exception 'CONFLICT';end if;
 return jsonb_build_object('id',sid,'updated_at',revision);
end;
$$;
\ir ../../sql/SHALOM_STUDIO_POSITION_PUBLICATION.sql
insert into public.songs values('10000000-0000-4000-8000-000000000020','Synthetic positions','A    G\nUna frase','G',0,null,'2026-11-20 12:00:00+00');
insert into public.song_studio_arrangements values('10000000-0000-4000-8000-000000000020','2026-11-20 12:00:00+00',jsonb_build_object('v',1,'s','[["0:0","A",""],["0:5","G",""]]'::text,'p','["D"]'::jsonb,'c','[0,2]'::jsonb),'2026-11-20 12:01:00+00');
-- Force failure only on a rebind after the song and history were written.
alter table public.song_studio_arrangements add constraint fixture_position_rollback check(song_revision='2026-11-20 12:00:00+00');
set role authenticated;
select set_config('test.actor','00000000-0000-4000-8000-000000000001',false);
do $check$
declare sid uuid:='10000000-0000-4000-8000-000000000020';a jsonb;b jsonb;
begin
 select arrangement into a from public.song_studio_arrangements where song_id=sid;
 b:=jsonb_set(a,'{s}',to_jsonb('[["0:0","A",""],["0:15","G",""]]'::text));
 begin
  perform public.admin_publish_song_with_studio_positions(jsonb_build_object('id',sid,'lyrics','(A)Una frase(G)'),'[]','[]','[]','[]','[]','2026-11-20 12:00:00+00','2026-11-20 12:01:00+00',a,b);
  raise exception 'expected forced failure';
 exception when check_violation then null;end;
 if not exists(select 1 from public.songs where id=sid and updated_at='2026-11-20 12:00:00+00') or exists(select 1 from public.song_studio_history where song_id=sid) then raise exception 'partial write escaped rollback';end if;
 begin
  perform public.admin_publish_song_with_studio_positions(jsonb_build_object('id',sid,'lyrics','new'),'[]','[]','[]','[]','[]','2026-11-20 12:00:00+00','2026-11-20 12:01:00+00',a,jsonb_set(b,'{p}','["U"]'));
  raise exception 'expected rhythm rejection';
 exception when others then if sqlerrm not like 'El ritmo%' then raise;end if;end;
 begin
  perform public.admin_publish_song_with_studio_positions(jsonb_build_object('id',sid,'lyrics','new'),'[]','[]','[]','[]','[]','2026-11-20 12:00:00+00','2026-11-20 12:02:00+00',a,b);
  raise exception 'expected conflict';
 exception when others then if sqlerrm not like 'CONFLICT:%' then raise;end if;end;
end$check$;
reset role;
alter table public.song_studio_arrangements drop constraint fixture_position_rollback;
set role authenticated;
do $check$
declare sid uuid:='10000000-0000-4000-8000-000000000020';a jsonb;b jsonb;result jsonb;
begin
 select arrangement into a from public.song_studio_arrangements where song_id=sid;
 b:=jsonb_set(a,'{s}',to_jsonb('[["0:0","A",""],["0:15","G",""]]'::text));
 result:=public.admin_publish_song_with_studio_positions(jsonb_build_object('id',sid,'lyrics','(A)Una frase(G)'),'[]','[]','[]','[]','[]','2026-11-20 12:00:00+00','2026-11-20 12:01:00+00',a,b);
 if not exists(select 1 from public.songs s join public.song_studio_arrangements t on t.song_id=s.id and t.song_revision=s.updated_at where s.id=sid and t.arrangement=b and s.updated_at=(result->>'updated_at')::timestamptz) then raise exception 'rebind missing';end if;
 if not exists(select 1 from public.song_studio_history where song_id=sid and reason='song_revision_changed' and arrangement=a) then raise exception 'old accompaniment missing from history';end if;
end$check$;
reset role;
do $check$begin
 if has_function_privilege('anon','public.admin_publish_song_with_studio_positions(jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,timestamptz,timestamptz,jsonb,jsonb)','EXECUTE') then raise exception 'anonymous execute exposed';end if;
end$check$;
\echo 'Studio position publication: rollback, stale revision rejection, unchanged rhythm, history and atomic rebind.'

-- A legacy song without Studio must also save the exact new notation.
insert into public.songs values('10000000-0000-4000-8000-000000000021','Synthetic legacy positions',E'A                      Em    A7\nUna frase de prueba bonita','A',0,null,'2026-11-20 12:00:00+00');
set role authenticated;
do $check$
declare sid uuid:='10000000-0000-4000-8000-000000000021';result jsonb;expected text:=E'(A)Una frase(Em) de prue(A7)ba bonita';
begin
 result:=public.admin_publish_song_with_studio_positions(jsonb_build_object('id',sid,'lyrics',expected),'[]','[]','[]','[]','[]','2026-11-20 12:00:00+00',null,null,null);
 if not exists(select 1 from public.songs where id=sid and lyrics=expected and updated_at=(result->>'updated_at')::timestamptz) then raise exception 'legacy anchor round trip failed';end if;
 if exists(select 1 from public.song_studio_arrangements where song_id=sid) then raise exception 'unexpected new arrangement';end if;
end$check$;
reset role;
\echo 'Legacy song without Studio: exact notation and new revision persisted.'
