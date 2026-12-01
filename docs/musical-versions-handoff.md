# Musical versions Preview — handoff

Base reference: main 21508b1507d8563d5f56e3898c8839f43130a734; official Public 0.4.30 and Admin 0.1.11 (previously reported verified; recheck before building). Branch: preview/musical-versions. No production writes, deployment, official release or merge. Draft PR only. Preview application IDs must differ from official IDs.

## Approved scope
Admin: minimal version list, name/key/capo; create from original with optional transposed copy preserving syllable anchors, independent editor; link existing song via search. Public: discreet selector only for multiple versions, selected item marked, name/key/capo and correct reader. Collections persist version independently per entry. Preserve independent lyrics, chords, anchors, cues and Studio settings. Inter, dark minimal lists, restrained green. Reuse song_versions and song_capo_versions; distinguish concert key, chord shapes, capo and Roman degrees. Offline incremental catalog and safe fallback; SQL drafts only in isolated synthetic environment.

## Verified source inspection
song-versions.js blob c29070c07906c716e4f3776b4de52ebaf8becf5f: direct parent/child queries and related cards. admin-song-versions.js blob aee7a3fe3cce578b9861422aae6774ddd4ae31c8: existing relation picker, add/remove, lifecycle guards. supabase-song-versions.sql: existing directed relation with unique pair and RLS; do not weaken policies. cancion.html: songMeta before lyrics; existing version script loaded deferred.

## Status and next step
No implementation or new APK verified yet. Previously reported baseline CI: https://github.com/shalomcoroacordes-a11y/Shalom/actions/runs/46602497174 (recheck). Draft PR, current head, artifacts and CI still need verification. Next: inspect native catalog, reader and collection models; implement family resolution and selector using existing modules, test sibling navigation and missing relations; then Admin copy flow, persistence, offline and regression. Record actual commits, test results and artifact hashes here. No physical installation claimed.
