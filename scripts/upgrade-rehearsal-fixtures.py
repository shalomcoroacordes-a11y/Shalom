"""Seed and verify deterministic SQLite rows on a fresh CI emulator, never a phone."""
import json
import os
from pathlib import Path
import re
import shlex
import sqlite3
import subprocess
import sys
import tempfile
import time
import uuid

APPS = {
    "public": ("com.shalomcoroacordes.cancionero", "shalom-cancionero.db"),
    "admin": ("com.shalomcoroacordes.admin", "shalom-admin-v1.db"),
}
SONG = "upgrade-test-song"
OWNER = "upgrade-test-owner"
STAMP = "2026-01-01T00:00:00.000Z"
PUBLIC_META = {
    "last_sync": STAMP,
    "liked_song_ids_local_v1": json.dumps([SONG]),
    "shalom_personal_collections_v1": json.dumps({"version": 1, "collections": [{
        "id": "upgrade-test-collection", "name": "Colección de ensayo", "entries": [{
            "id": "upgrade-test-repertoire", "kind": "repertorio", "title": "Repertorio de ensayo",
            "parts": [{"id": "upgrade-test-part", "songId": SONG, "shift": 2, "capoId": "upgrade-test-capo"}],
        }],
    }]}),
}
SONG_BODY = json.dumps({"id": SONG, "title": "Canto de ensayo de actualización", "lyrics": "[Entrada]\nG\nTexto sintético", "key": "G"})
DRAFT = (OWNER, "upgrade-test-draft", "songs", json.dumps({
    "title": "Borrador de ensayo de actualización", "lyrics": "[Entrada]\nAm\nTexto sintético",
}), "draft", STAMP, None, STAMP)


def fixture(db, app, phase):
    with sqlite3.connect(db) as conn:
        if phase == "seed":
            if app == "public":
                conn.executemany("INSERT INTO metadata VALUES (?,?)", PUBLIC_META.items())
                conn.execute("INSERT INTO catalog_records VALUES ('songs',?,?)", (SONG, SONG_BODY))
            else:
                # Signed Admin opens the store only after login; no production login is used.
                conn.executescript("""CREATE TABLE IF NOT EXISTS drafts(
owner TEXT NOT NULL,id TEXT NOT NULL,type TEXT NOT NULL,body TEXT NOT NULL,status TEXT NOT NULL,
expected_updated TEXT,error TEXT,touched TEXT NOT NULL,PRIMARY KEY(owner,id));
CREATE INDEX IF NOT EXISTS drafts_status ON drafts(owner,status);
CREATE TABLE IF NOT EXISTS catalog(owner TEXT NOT NULL,type TEXT NOT NULL,id TEXT NOT NULL,
body TEXT NOT NULL,fetched TEXT NOT NULL,PRIMARY KEY(owner,type,id));""")
                conn.execute("INSERT INTO drafts VALUES (?,?,?,?,?,?,?,?)", DRAFT)
            conn.commit()
        if conn.execute("PRAGMA quick_check").fetchall() != [("ok",)]:
            raise RuntimeError("SQLite no superó la comprobación de integridad.")
        if app == "public":
            for k, expected in PUBLIC_META.items():
                row = conn.execute("SELECT meta_value FROM metadata WHERE meta_key=?", (k,)).fetchone()
                actual = row[0] if row else None
                if actual is None or (json.loads(actual) != json.loads(expected) if k != "last_sync" else actual != expected):
                    raise RuntimeError("Preferencia sintética ausente o distinta: " + k)
            row = conn.execute("SELECT payload FROM catalog_records WHERE table_name='songs' AND record_id=?", (SONG,)).fetchone()
            if not row or json.loads(row[0]) != json.loads(SONG_BODY):
                raise RuntimeError("El canto sin conexión no se conservó.")
        else:
            row = conn.execute("SELECT owner,id,type,body,status,expected_updated,error,touched FROM drafts WHERE owner=? AND id=?", DRAFT[:2]).fetchone()
            if not row or row[:3] != DRAFT[:3] or json.loads(row[3]) != json.loads(DRAFT[3]) or row[4:] != DRAFT[4:]:
                raise RuntimeError("El borrador sintético de Admin no se conservó intacto.")
        if phase == "seed":
            conn.execute("PRAGMA wal_checkpoint(TRUNCATE)").fetchall()


def adb(*args, check=True):
    return subprocess.run(["adb", *args], text=True, check=check, capture_output=True)


def shell(command):
    return adb("shell", command).stdout.strip()


def emulator_only():
    if os.getenv("GITHUB_ACTIONS") != "true" or os.getenv("SHALOM_ISOLATED_EMULATOR") != "1":
        raise RuntimeError("Este ensayo solo se permite en el emulador aislado de CI.")
    if not re.fullmatch(r"emulator-\d+", adb("get-serialno").stdout.strip()) or shell("getprop ro.kernel.qemu") != "1":
        raise RuntimeError("No se detectó un emulador Android local de CI.")


def prepare():
    emulator_only()
    adb("root")
    adb("wait-for-device")
    if shell("id -u") != "0":
        raise RuntimeError("La imagen del emulador no permite verificar las bases privadas de ensayo.")
    shell("svc wifi disable; svc data disable; cmd connectivity airplane-mode enable")
    if shell("settings get global airplane_mode_on") != "1":
        raise RuntimeError("El modo avión no quedó activo.")


def run(app, phase):
    emulator_only()
    if shell("id -u") != "0" or shell("settings get global airplane_mode_on") != "1":
        raise RuntimeError("Falta un emulador aislado con modo avión y acceso a los datos de ensayo.")
    pkg, name = APPS[app]
    root = "/data/user/0/" + pkg
    if phase == "seed" and app == "public":
        for _ in range(20):
            if shell("find " + root + " -type f -name " + name):
                break
            time.sleep(1)
    shell("am force-stop " + pkg)
    found = shell("find " + root + " -type f -name " + name).splitlines()
    if len(found) > 1 or (found and not re.fullmatch(re.escape(root) + r"/[a-zA-Z0-9_./-]+", found[0])):
        raise RuntimeError("Ubicación ambigua de la base de datos.")
    if not found and (phase != "seed" or app == "public"):
        raise RuntimeError("Falta la base de datos del ensayo " + app)
    db = found[0] if found else root + "/files/SQLite/" + name
    quote = shlex.quote
    with tempfile.TemporaryDirectory(prefix="shalom-android-upgrade-") as directory:
        local = Path(directory) / name
        if found:
            for suffix in ("", "-wal"):
                remote = db + suffix
                if suffix == "" or shell("test -f " + quote(remote) + " && echo yes || true") == "yes":
                    adb("pull", remote, str(local) + suffix)
        fixture(local, app, phase)
        if phase == "seed":
            staged = "/data/local/tmp/shalom-rehearsal-" + uuid.uuid4().hex
            adb("push", str(local), staged)
            try:
                command = "set -e; "
                if not found:
                    # Match the app-owned files directory, not the temporary root-owned upload.
                    files = root + "/files"
                    directory = str(Path(db).parent)
                    command += f'owner=$(stat -c "%u:%g" {quote(root)}); '
                    command += f'if ! test -d {quote(files)}; then mkdir {quote(files)}; chown "$owner" {quote(files)}; chmod 700 {quote(files)}; restorecon {quote(files)}; fi; '
                    command += f'mkdir -p {quote(directory)}; '
                    command += f'chown "$owner" {quote(directory)}; chmod 700 {quote(directory)}; '
                command += f"cat {quote(staged)} > {quote(db)}; "
                command += f"rm -f {quote(db+'-wal')} {quote(db+'-shm')}; "
                if not found:
                    command += f'chown "$owner" {quote(db)}; chmod 600 {quote(db)}; restorecon -RF {quote(directory)};'
                shell(command)
            finally:
                shell("rm -f " + quote(staged))
    print(f"{app}: filas SQLite sintéticas {'sembradas' if phase == 'seed' else 'verificadas tras la actualización y el arranque sin conexión'}.")


if __name__ == "__main__":
    try:
        if sys.argv[1:] == ["prepare"]:
            prepare()
        elif len(sys.argv) == 3 and sys.argv[1] in APPS and sys.argv[2] in ("seed", "verify"):
            run(*sys.argv[1:])
        else:
            raise RuntimeError("Uso: prepare | public/admin seed/verify")
    except (OSError, RuntimeError, sqlite3.Error, subprocess.CalledProcessError, ValueError) as error:
        detail = getattr(error, "stderr", "") or ""
        print("Ensayo de datos no verificado: " + str(error) + (" / " + detail.strip() if detail else ""), file=sys.stderr)
        sys.exit(1)
