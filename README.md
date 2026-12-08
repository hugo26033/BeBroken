# ⚔️ QuestLog — Gestionnaire de Quêtes RPG & Karma

**QuestLog** est une Progressive Web App (PWA) 100 % autonome qui transforme tes tâches quotidiennes et objectifs personnels en quêtes de jeu vidéo : gain d'XP, montée de niveau, avatar évolutif, système de Karma (Bien / Mal), compétences débloquées et boutique de récompenses IRL.

* **Zéro compte imposé, zéro pub :** par défaut, toutes tes données restent stockées localement sur ton appareil (avec export/import en `.json`).
* **Synchronisation Cloud optionnelle :** connecte ton propre **GitHub Gist privé** pour retrouver ton personnage, ton XP et tes quêtes en temps réel sur ton ordinateur et ton smartphone.
* **Fonctionne hors ligne :** une fois installée, l'application s'ouvre instantanément dans sa propre fenêtre dédiée, même sans connexion internet.

---

## 🚀 Installation rapide (Recommandé : Chrome, Brave, Edge, Chromium)

Les navigateurs basés sur Chromium prennent en charge nativement l'installation des PWA en un clic.

### Sur ordinateur (Windows, Linux, macOS)
1. Ouvre le lien de l'application dans **Google Chrome**, **Brave**, **Microsoft Edge** ou **Chromium**.
2. À l'extrême droite de la barre d'adresse (juste à gauche de l'étoile des favoris), clique sur l'icône d'installation (**un petit écran avec une flèche vers le bas**).
   * *Sur Edge :* l'icône représente trois petits carrés avec un `+` (*Application disponible*).
   * *Alternative :* ouvre le menu du navigateur (`⋮` ou `⋯`) > **Installer QuestLog** (ou *Applications > Installer ce site en tant qu'application*).
3. Clique sur **Installer**. L'application dispose désormais de sa propre fenêtre sans barre d'adresse et d'un raccourci dans ton menu d'applications.

### Sur smartphone (iOS & Android)
* **iPhone / iPad (Safari uniquement) :**
  1. Ouvre l'URL dans **Safari**.
  2. Appuie sur le bouton **Partager** (carré avec une flèche vers le haut en bas de l'écran).
  3. Sélectionne **Sur l'écran d'accueil**, puis appuie sur **Ajouter**.
* **Android (Chrome, Brave, Firefox Mobile) :**
  1. Ouvre l'URL dans ton navigateur.
  2. Ouvre le menu (`⋮`) et appuie sur **Installer l'application** (ou *Ajouter à l'écran d'accueil*).

---

## 🦊 Installation sur Firefox Desktop (Windows, Linux, macOS)

Sur ordinateur, Firefox ne permet pas d'installer nativement une PWA en fenêtre autonome. Il faut ajouter l'extension **Progressive Web Apps for Firefox** (`PWAsForFirefox`) et son petit connecteur système.

### Étape 1 : Installer l'extension navigateur
1. Rends-toi sur la boutique d'extensions Firefox : [Progressive Web Apps for Firefox](https://addons.mozilla.org/firefox/addon/pwas-for-firefox/).
2. Clique sur **Ajouter à Firefox** et valide l'installation.
3. Une page de configuration s'ouvre automatiquement pour t'inviter à installer le programme natif.

### Étape 2 : Installer le connecteur natif sur ton système

* **Sous Windows :**
  * Télécharge et exécute l'installeur `.msi` depuis la page [Releases de PWAsForFirefox](https://github.com/filips123/PWAsForFirefox/releases) (ou via le terminal avec `winget install filips123.FirefoxPWA`).
* **Sous macOS :**
  * Installe le connecteur via Homebrew : `brew install firefoxpwa`.
* **Sous Linux (Ubuntu / Debian / Linux Mint) :**
  Ouvre un terminal et exécute les commandes suivantes :
  ```bash
  sudo apt update && sudo apt install -y curl gpg apt-transport-https
  curl -fsSL [https://packagecloud.io/filips/FirefoxPWA/gpgkey](https://packagecloud.io/filips/FirefoxPWA/gpgkey) | sudo gpg --dearmor -o /usr/share/keyrings/firefoxpwa-keyring.gpg
  echo "deb [signed-by=/usr/share/keyrings/firefoxpwa-keyring.gpg] [https://packagecloud.io/filips/FirefoxPWA/any](https://packagecloud.io/filips/FirefoxPWA/any) any main" | sudo tee /etc/apt/sources.list.d/firefoxpwa.list
  sudo apt update && sudo apt install -y firefoxpwa
