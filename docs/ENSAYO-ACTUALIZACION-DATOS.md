# Ensayo de actualización con datos sintéticos

La rama de prueba parte de Pública 0.4.35 y contiene las bases publicadas de Admin 0.1.13 y GitHub Pages. No es una publicación. Los dos ensayos resuelven el APK estable con el control oficial antes de compilar. Si la rama conserva el mismo número oficial, el checkout desechable de CI aumenta temporalmente versión y código; no cambia los manifiestos versionados.

El ensayo instala la APK oficial en un emulador nuevo y aislado, activa modo avión, siembra registros de prueba y actualiza sin desinstalar. Comprueba paquete, versión, certificado, UID, arranque y registros SQLite. El artefacto candidato solo se guarda si ese ensayo pasa.

- Pública: canto local, favorito y repertorio con transposición y capo de ejemplo.
- Admin: borrador sintético no encolado, identificado por propietario de prueba. Si la app todavía no creó SQLite por falta de sesión, se prepara la misma estructura de almacenamiento dentro del emulador. El ensayo comprueba la fila; no certifica el inicio de sesión ni la reapertura del borrador desde la interfaz.
- No se usan cuentas, archivos, fotos o canciones reales. Una imagen de emulador sin acceso a los datos o una firma distinta hace fallar el ensayo, sin desinstalar ni tocar un teléfono.

Las pruebas locales se ejecutan con `node tests/android-upgrade-rehearsal-regression.cjs` y `PYTHONDONTWRITEBYTECODE=1 python3 tests/upgrade-rehearsal-fixtures.py`. Las APK no quedan aprobadas con esas pruebas locales; hacen falta los ensayos completos de Android y una revisión de la interfaz antes de publicar.
