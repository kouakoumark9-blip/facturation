# Application de bureau (Windows, Linux)

Le logiciel complet dans une fenêtre dédiée (Electron), sans connexion Internet nécessaire. Les données restent sur l'ordinateur.

## Windows
1. Clic droit sur `Generateur-de-facture-Windows.zip` → **Extraire tout**.
2. Ouvrez le dossier extrait et double-cliquez sur **Generateur-de-facture.exe**.
3. Windows peut afficher « Windows a protégé votre ordinateur » (le fichier n'est pas signé numériquement) : cliquez sur **Informations complémentaires** → **Exécuter quand même**.
Gardez tout le dossier : l'exécutable a besoin des fichiers qui l'entourent. Pour un raccourci : clic droit sur l'exécutable → Envoyer vers → Bureau.

## Linux
Extraire l'archive, puis `./generateur-de-facture` (ajoutez `--no-sandbox` si le système l'exige).

## Reconstruire
`bash desktop/build.sh <win32-x64|linux-x64|darwin-arm64|darwin-x64> <electron-vX-cible.zip> <dossier>` avec l'archive officielle d'Electron (github.com/electron/electron/releases).
