# BeBroken — Bio-OS & Protocoles Science-Based

**BeBroken** est une Progressive Web App (PWA) 100 % autonome dédiée au suivi physiologique par jauges d'homéostasie (0–100 %) et protocoles quotidiens/hebdomadaires fondés sur la physiologie.

## Fonctionnalités principales

- **Cockpit Physiologique** : 5 jauges de base (*Dopamine*, *Testostérone*, *Focus*, *Sommeil & Récup*, *Training*) + création de jauges personnalisées.
- **Compteurs** : saisie directe de la valeur réelle (ex. 10 000 pas, 1h30, 1,5 h), boutons +/− et remplissage à la cible. Une tâche passe automatiquement dans « Fait » dès que sa cible réelle est atteinte, y compris pour les objectifs décimaux (1h30 = 1,5).
- **Profil physiologique** : date de naissance, sexe, taille et poids → âge, IMC, métabolisme de repos (Mifflin-St Jeor) et cibles personnalisées.
- **Reset quotidien** : chaque jour, les jauges repartent de leur baseline personnalisée, puis les protocoles du jour les modifient. Aucun bonus d'hier n'est reporté, hormis les effets transversaux explicitement modélisés (fenêtres 7 jours, dette de sommeil).
- **Modèle scientifique** :
  - Baselines ajustées selon l'âge et la corpulence (déclin dopaminergique, testostérone, récupération, sommeil).
  - **Plafonds systémiques** : un sommeil dégradé plafonne dynamiquement la Testostérone et le Focus.
  - **Dette de sommeil sur 7 jours** : les nuits courtes répétées plafonnent Testostérone et Focus (Leproult & Van Cauter, 2011).
  - **Fenêtre glissante sur 7 jours** : ex. protocole Søberg d'exposition au froid (≥ 11 min / 7 jours).
  - **Cibles dynamiques** : sommeil 7–9 h (7–8 h après 65 ans), protéines 1,4–2,0 g/kg (≥1,2 g/kg après 65 ans), eau 2,0–2,5 L ajustée au poids, pas 8 000–10 000 (6 000–8 000 après 60 ans).
  - **Compteurs quantitatifs & Frictions** : impact proportionnel (4 œufs, pas, 3 articles EN, méditation) et suivi des écarts (caféine tardive, scroll passif).
- **Tendances** : courbes SVG d'évolution sur 7 ou 14 jours.
- **Zéro compte imposé** : stockage local (`localStorage`), export/import `.json` et synchronisation optionnelle via **GitHub Gist privé**.

## Base scientifique

Les cibles sont des repères populationnels, pas des prescriptions médicales :

- Sommeil : AASM/SRS 2015 (7–9 h ; 7–8 h après 65 ans).
- Testostérone et restriction de sommeil : Leproult & Van Cauter, *JAMA* 2011.
- Protéines : ISSN 2017 (1,4–2,0 g/kg) et PROT-AGE 2013 (≥1,2 g/kg après 65 ans).
- Hydratation : EFSA 2010 (2,0–2,5 L d'eau totale).
- Pas : Paluch et al., *Lancet Public Health* 2022.
- Vieillissement dopaminergique : Volkow et al. 1998 ; Castrellon et al. 2019.

## Tests

```bash
node --test tests/engine.test.js
```
