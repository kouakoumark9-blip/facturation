#!/bin/bash
# Assemble l'application de bureau à partir des archives officielles d'Electron :  bash desktop/build.sh <win32-x64|linux-x64|darwin-arm64|darwin-x64> <archive electron.zip> <dossier de sortie>
set -e
cd "$(dirname "$0")"; ROOT=$(cd .. && pwd); T=$1; ZIP=$2; OUT=$3
rm -rf "$OUT"; mkdir -p "$OUT/pkg"; unzip -q "$ZIP" -d "$OUT/pkg"
case $T in
  win32*) RES="$OUT/pkg/resources"; mv "$OUT/pkg/electron.exe" "$OUT/pkg/Generateur-de-facture.exe" ;;
  linux*) RES="$OUT/pkg/resources"; mv "$OUT/pkg/electron" "$OUT/pkg/generateur-de-facture" ;;
  darwin*) mv "$OUT/pkg/Electron.app" "$OUT/pkg/Générateur de facture.app"; RES="$OUT/pkg/Générateur de facture.app/Contents/Resources" ;;
esac
rm -f "$RES/default_app.asar"; mkdir -p "$RES/app/www"
cp package.json main.js "$RES/app/"
python3 "$ROOT/android/prep-assets.py" "$ROOT" "$RES/app/www"
