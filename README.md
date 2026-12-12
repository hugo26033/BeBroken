# BeBroken — Bio-OS & Protocoles Science-Based

**BeBroken** est une Progressive Web App (PWA) 100 % autonome dédiée au suivi physiologique par jauges d'homéostasie (0–100 %) et protocoles quotidiens/hebdomadaires fondés sur la physiologie.

## Fonctionnalités principales

- **Cockpit Physiologique** : 5 jauges de base (*Dopamine*, *Testostérone*, *Focus*, *Sommeil & Récup*, *Training*) + création de jauges personnalisées.
- **Modèle d'homéostasie réaliste** :
  - Décroissance exponentielle vers la baseline (demi-vie configurable).
  - **Plafonds systémiques** : un sommeil dégradé plafonne dynamiquement la Testostérone et le Focus.
  - **Fenêtre glissante sur 7 jours** : ex. protocole Søberg d'exposition au froid (≥ 11 min / 7 jours).
  - **Compteurs quantitatifs & Frictions** : impact proportionnel (4 œufs, 10 000 pas, 3 articles EN, méditation) et suivi des écarts (caféine tardive, scroll passif).
- **Tendances** : courbes SVG d'évolution sur 7 ou 14 jours.
- **Zéro compte imposé** : stockage local (`localStorage`), export/import `.json` et synchronisation optionnelle via **GitHub Gist privé**.

## Tests

```bash
node --test tests/engine.test.js
```
