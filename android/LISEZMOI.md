# Application Android (APK)

`Generateur-de-facture.apk` embarque tout le logiciel : il fonctionne sans connexion, les données restent sur le téléphone.
Les PDF et les fichiers sont enregistrés dans **Téléchargements** ; l'impression passe par le service d'impression d'Android.

## Installer
1. Copiez l'APK sur le téléphone (WhatsApp, e-mail, câble).
2. Ouvrez-le. Android demande d'autoriser « l'installation d'applications inconnues » pour l'application qui l'ouvre : acceptez.
3. L'application s'appelle « Générateur de facture ».

L'APK est signé avec une clé de test créée ici : pour le Play Store, signez avec votre propre clé.

## Reconstruire
Java 17+, Android SDK (platforms;android-34, build-tools;34.0.0), puis : `ANDROID_HOME=... bash android/build.sh`
