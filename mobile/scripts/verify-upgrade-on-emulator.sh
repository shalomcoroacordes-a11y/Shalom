#!/usr/bin/env bash
# Run from repository root. Preserve all app-private data across in-place installation.
set -euo pipefail
case "${1:-public}" in
  public) PKG=com.shalomcoroacordes.cancionero; APK_PREFIX=SHALOM-Android; APP_DIR=mobile ;;
  admin) PKG=com.shalomcoroacordes.admin; APK_PREFIX=SHALOM-Admin; APP_DIR=admin-mobile ;;
  *) echo "Unknown SHALOM application" >&2; exit 1 ;;
esac
OLD="$RUNNER_TEMP/shalom-upgrade/${APK_PREFIX}-v${BASELINE_VERSION:?Set BASELINE_VERSION}.apk"
NEW="$APP_DIR/android/app/build/outputs/apk/release/app-release.apk"
test -s "$OLD" && test -s "$NEW"
package_uid(){
  local listing
  listing=$(adb shell pm list packages -U "$PKG" | tr -d '\r')
  printf '%s\n' "$listing" | sed -n "s/^package:$PKG uid:\([0-9][0-9]*\).*$/\1/p" | head -1
}
adb wait-for-device
DATA_FIXTURE=0
if [[ "${SHALOM_ISOLATED_EMULATOR:-0}" == 1 ]]; then
  DATA_FIXTURE=1
  if adb shell pm path "$PKG" | grep -q '^package:'; then
    echo "El ensayo de datos requiere una instalación limpia en un emulador aislado." >&2
    exit 1
  fi
  python3 scripts/upgrade-rehearsal-fixtures.py prepare
fi
adb install "$OLD"
old_uid=$(package_uid)
if [ -z "$old_uid" ]; then
  echo "::error::No se pudo leer el UID de SHALOM versión anterior tras instalarla" >&2
  adb shell pm list packages -U "$PKG"
  exit 1
fi
test -n "$old_uid"
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1
sleep 5
if (( DATA_FIXTURE )); then
  python3 scripts/upgrade-rehearsal-fixtures.py "${1:-public}" seed
fi
adb install -r "$NEW"
new_uid=$(package_uid)
if [ -z "$new_uid" ]; then
  echo "::error::No se pudo leer el UID de SHALOM versión candidata después de actualizar" >&2
  adb shell pm list packages -U "$PKG"
  exit 1
fi
test -n "$new_uid"
test "$old_uid" = "$new_uid"
adb shell pm path "$PKG" | grep -q '^package:'
adb shell dumpsys package "$PKG" | grep -q "versionCode=${CANDIDATE_CODE:?Set CANDIDATE_CODE}"
adb logcat -c
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1
sleep 12
if ! adb shell pidof "$PKG" >/dev/null 2>&1; then
  echo "::error::La aplicación se cerró tras el splash. React Native / Android logcat:" >&2
  adb logcat -d -v brief -s AndroidRuntime:E ReactNativeJS:E ReactNative:E | tail -n 120
  exit 1
fi
if (( DATA_FIXTURE )); then
  python3 scripts/upgrade-rehearsal-fixtures.py "${1:-public}" verify
  adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1
fi
echo "SHALOM: emulador aceptó instalación encima de versión anterior con UID conservado y la app sigue viva después del splash."
# Capturas de una instalación fresca de prueba; no incluyen datos personales del usuario.
SCREEN_DIR="$RUNNER_TEMP/shalom-upgrade/screenshots"
mkdir -p "$SCREEN_DIR"
take_screen(){
  adb exec-out screencap -p > "$SCREEN_DIR/$1.png"
  test -s "$SCREEN_DIR/$1.png"
}
if [[ "$APP_DIR" == admin-mobile ]]; then
  take_screen "01-admin-login"
  if (( DATA_FIXTURE )); then
    echo "Admin: borrador sintético conservado en SQLite. Iniciar sesión y abrirlo desde la interfaz no se verificó."
  else
    echo "Admin: se verificaron UID y arranque; el ensayo de datos no estaba activado."
  fi
  exit 0
fi
take_screen "01-inicio"
RES=$(adb shell wm size | tr -d '\r' | sed -n 's/.*Physical size: \([0-9][0-9]*x[0-9][0-9]*\).*/\1/p' | head -1)
if [[ "$RES" =~ ^[0-9]+x[0-9]+$ ]]; then
  WIDTH="${RES%x*}"
  HEIGHT="${RES#*x}"
  Y=$((HEIGHT * 93 / 100))
  for spec in "30:cantos" "50:repertorios" "70:mis-creaciones" "90:perfil"; do
    fraction="${spec%%:*}"
    name="${spec#*:}"
    X=$((WIDTH * fraction / 100))
    adb shell input tap "$X" "$Y"
    sleep 3
    take_screen "0$((fraction / 20 + 1))-$name"
  done
fi
echo "SHALOM: capturas de Inicio y pestañas principales guardadas para revisión visual."
if (( DATA_FIXTURE )); then
  echo "Pública: verificados canto, favorito y repertorio sintéticos en SQLite. No se verificaron fotos ni la apertura desde la interfaz."
else
  echo "No se probaron colecciones o fotos reales: prueba manual sigue pendiente."
fi
