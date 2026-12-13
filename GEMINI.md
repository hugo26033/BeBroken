---
description: Règles de workflow et de vérification pour le dépôt BeBroken
---

# BeBroken — Règles du projet

## Workflow après chaque amélioration
1. **Vérifications** :
   - Vérifier la syntaxe des fichiers JS modifiés (`node --check <fichier>`).
   - Lancer la suite de tests : `node --test tests/engine.test.js`.
2. **Service Worker** :
   - Si un asset statique mis en cache dans `sw.js` (`index.html`, `style.css`, `app.js`, `manifest.json`, `js/*.js`) est modifié, incrémenter `CACHE_NAME` dans `sw.js`.
3. **Commit & Push automatiques** :
   - Après validation des vérifications, committer les fichiers modifiés avec un message clair (format conventionnel `feat:`, `fix:`, `style:`, etc.) et pousser sur `origin main`.
