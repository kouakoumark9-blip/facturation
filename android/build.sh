#!/bin/bash
# Construit l'APK : bash android/build.sh   (nécessite ANDROID_HOME avec platforms/android-34 et build-tools/34.0.0, Java 17+)
set -e
cd "$(dirname "$0")"; ROOT=$(cd .. && pwd)
BT=$ANDROID_HOME/build-tools/34.0.0; JAR=$ANDROID_HOME/platforms/android-34/android.jar
OUT=${OUT:-$PWD/build}; rm -rf "$OUT"; mkdir -p "$OUT/classes" "$OUT/assets/www" "$OUT/dex"
python3 "$ROOT/android/prep-assets.py" "$ROOT" "$OUT/assets/www"
$BT/aapt2 compile --dir res -o "$OUT/res.zip"
$BT/aapt2 link -o "$OUT/base.apk" -I "$JAR" --manifest AndroidManifest.xml "$OUT/res.zip" -A "$OUT/assets" --min-sdk-version 24 --target-sdk-version 34 --version-code 1 --version-name 1.0
javac -nowarn -source 8 -target 8 -classpath "$JAR" -d "$OUT/classes" src/ci/generateur/facture/*.java 2>&1 | grep -v "^Note\|warning" || true
R8=${R8:-$ANDROID_HOME/r8.jar}   # le d8 fourni avec build-tools 34.0.0 plante sur Java 21 : on utilise un R8 plus récent
[ -f "$R8" ] || curl -sL -o "$R8" https://dl.google.com/dl/android/maven2/com/android/tools/r8/8.5.35/r8-8.5.35.jar
java -cp "$R8" com.android.tools.r8.D8 --lib "$JAR" --min-api 24 --output "$OUT/dex" "$OUT/classes"/ci/generateur/facture/*.class
cp "$OUT/base.apk" "$OUT/unsigned.apk"; (cd "$OUT/dex" && zip -q -j "$OUT/unsigned.apk" classes.dex)
$BT/zipalign -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
KS=${KS:-$PWD/facture.keystore}
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -storepass facture-apk -keypass facture-apk -alias facture -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Generateur de facture" 2>/dev/null
$BT/apksigner sign --ks "$KS" --ks-pass pass:facture-apk --key-pass pass:facture-apk --out "$OUT/Generateur-de-facture.apk" "$OUT/aligned.apk"
$BT/apksigner verify "$OUT/Generateur-de-facture.apk" && ls -la "$OUT/Generateur-de-facture.apk"
