-- Review-only SQL until disposable integration tests and deployment approval.
-- This is not an applied Supabase migration. Existing publication remains the
-- owner of the song/relations write; this transaction additionally rebinds an
-- explicitly validated Studio position-only edit without altering rhythm data.
begin;
create or replace function public.admin_publish_song_with_studio_positions(
 p_song jsonb,p_artists jsonb,p_categories jsonb,p_albums jsonb,p_links jsonb,p_capos jsonb,
 p_expected timestamptz,p_studio_expected timestamptz,p_studio_original jsonb,p_studio_next jsonb
) returns jsonb language plpgsql security invoker set search_path=''
as $$
declare
 sid uuid:=(p_song->>'id')::uuid;
 previous timestamptz;
 old_studio public.song_studio_arrangements%rowtype;
 result jsonb;
 revision timestamptz;
 old_sig jsonb;
 new_sig jsonb;
 item jsonb;
 other jsonb;
 i integer;
begin
 if auth.uid() is null or public.admin_has_permission('songs.publish') is not true then
  raise exception 'No tienes permiso para publicar cantos';
 end if;
 if sid is null or p_expected is null then raise exception 'CONFLICT: faltan revisiones';end if;
 -- Lock in the same order as song deletion/recovery.
 select updated_at into previous from public.songs where id=sid for update;
 if not found or previous is distinct from p_expected then raise exception 'CONFLICT: el canto cambió';end if;
 select * into old_studio from public.song_studio_arrangements where song_id=sid for update;
 if not found then
  if p_studio_expected is not null or p_studio_original is not null or p_studio_next is not null then raise exception 'CONFLICT: falta el acompañamiento esperado';end if;
  return public.admin_publish_song(p_song,p_artists,p_categories,p_albums,p_links,p_capos,p_expected);
 end if;
 if p_studio_expected is null or old_studio.song_revision is distinct from previous or old_studio.updated_at is distinct from p_studio_expected or old_studio.arrangement is distinct from p_studio_original then
  raise exception 'CONFLICT: el acompañamiento cambió';
 end if;
 if jsonb_typeof(p_studio_next) is distinct from 'object' or p_studio_next->>'v' is distinct from '1' or octet_length(p_studio_next::text)>64000 then raise exception 'Acompañamiento inválido';end if;
 if old_studio.arrangement->>'k'='lyrics' then
  if p_studio_next is distinct from old_studio.arrangement then raise exception 'Las indicaciones cambiaron';end if;
 else
  if (p_studio_next-'s') is distinct from (old_studio.arrangement-'s') then raise exception 'El ritmo o las indicaciones cambiaron';end if;
  old_sig:=(old_studio.arrangement->>'s')::jsonb;
  new_sig:=(p_studio_next->>'s')::jsonb;
  if jsonb_typeof(old_sig) is distinct from 'array' or jsonb_typeof(new_sig) is distinct from 'array' then raise exception 'Firma musical inválida';end if;
  if jsonb_array_length(old_sig)<>jsonb_array_length(new_sig) or jsonb_array_length(old_sig)=0 then raise exception 'La secuencia musical cambió';end if;
  for i in 0..jsonb_array_length(old_sig)-1 loop
   item:=old_sig->i;other:=new_sig->i;
   if jsonb_typeof(item) is distinct from 'array' or jsonb_typeof(other) is distinct from 'array' then raise exception 'Firma musical inválida';end if;
   if jsonb_array_length(item)<>3 or jsonb_array_length(other)<>3 or coalesce(item->>0,'') !~ '^[0-9]+:[0-9]+$' or coalesce(other->>0,'') !~ '^[0-9]+:[0-9]+$' then raise exception 'Firma musical inválida';end if;
   if split_part(item->>0,':',1)<>split_part(other->>0,':',1) or item->1 is distinct from other->1 or item->2 is distinct from other->2 then raise exception 'La secuencia musical cambió';end if;
  end loop;
 end if;
 -- The authorized client must additionally validate the real lyric rows and
 -- chord sequence using the canonical parser/codec, not just the signature.
 -- This server guard only permits a rebind of the existing musical payload;
 -- it is not a second implementation of the musical parser.
 result:=public.admin_publish_song(p_song,p_artists,p_categories,p_albums,p_links,p_capos,p_expected);
 revision:=(result->>'updated_at')::timestamptz;
 if result->>'id' is distinct from sid::text or revision is null or revision=previous then raise exception 'No se confirmó la nueva revisión';end if;
 update public.song_studio_arrangements set song_revision=revision,arrangement=p_studio_next where song_id=sid and song_revision=previous and updated_at=p_studio_expected;
 if not found then raise exception 'CONFLICT: no se conservó el acompañamiento';end if;
 return result;
end;
$$;
revoke all on function public.admin_publish_song_with_studio_positions(jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,timestamptz,timestamptz,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.admin_publish_song_with_studio_positions(jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,timestamptz,timestamptz,jsonb,jsonb) to authenticated;
commit;
