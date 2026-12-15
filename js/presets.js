/**
 * BeBroken — Presets physiologiques & protocoles science-based.
 */

export const CORE_GAUGES = [
  {
    id: 'dopamine',
    name: 'Dopamine',
    subtitle: 'Baseline & Motivation',
    icon: '⚡',
    color: '#38bdf8',
    value: 42,
    baseline: 42,
    isCore: true,
    scienceSummary: 'Tonus dopaminergique de fond (striatum). Soutenu par le froid, le mouvement, la lumière et l\'accomplissement ; érodé par la sur-stimulation passive. Baisse physiologique d\'environ 5–7 % par décennie après 30 ans, intégrée à ta baseline.'
  },
  {
    id: 'testosterone',
    name: 'Testostérone',
    subtitle: 'Élan & Anabolisme',
    icon: '🩸',
    color: '#f59e0b',
    value: 45,
    baseline: 45,
    isCore: true,
    ceilingFrom: { gaugeId: 'sleep', threshold: 50, minCap: 60 },
    scienceSummary: 'Jauge relative (0–100), pas une concentration sanguine : les valeurs absolues diffèrent fortement selon le sexe. Dépend du sommeil profond, de la charge d\'entraînement, des apports lipidiques/cholestérol, du zinc et d\'un cortisol maîtrisé. Décline avec l\'âge et chute avec une restriction de sommeil chronique.'
  },
  {
    id: 'focus',
    name: 'Focus',
    subtitle: 'Acétylcholine & Noradrénaline',
    icon: '🎯',
    color: '#a855f7',
    value: 42,
    baseline: 42,
    isCore: true,
    ceilingFrom: { gaugeId: 'sleep', threshold: 55, minCap: 55 },
    scienceSummary: 'Clarté cognitive : couple acétylcholine (choline alimentaire, lecture) + noradrénaline (froid, caféine timée) + tonus préfrontal (sommeil, méditation). Plafonné par le sommeil et la dette de sommeil sur 7 jours.'
  },
  {
    id: 'sleep',
    name: 'Sommeil & Récup',
    subtitle: 'Architecture Circadienne',
    icon: '🌙',
    color: '#10b981',
    value: 45,
    baseline: 45,
    isCore: true,
    scienceSummary: 'Jauge fondation : régule le plafond de Testostérone et de Focus. Cible personnalisée selon l\'âge (7–9 h, 7–8 h après 65 ans). Sensible à la caféine tardive, à la lumière bleue, à la lumière du matin et au magnésium.'
  },
  {
    id: 'training',
    name: 'Training',
    subtitle: 'Stimulus & NEAT',
    icon: '🏋️',
    color: '#fb7185',
    value: 38,
    baseline: 38,
    isCore: true,
    scienceSummary: 'Activité mécanique et métabolique (musculation, cardio, pas). Stimule la testostérone et la sensibilité à l\'insuline. La capacité de récupération baisse modérément avec l\'âge et en cas de restriction énergétique.'
  }
];

export const PROTOCOL_CATEGORIES = [
  'Circadien & Sommeil',
  'Nutrition & Micros',
  'Froid & Résilience',
  'Training & NEAT',
  'Cognition & Langues',
  'Friction / Malus'
];

export const DEFAULT_PROTOCOLS = [
  {
    id: 'cold_shower',
    title: 'Douche froide matin',
    category: 'Froid & Résilience',
    type: 'rolling_weekly',
    target: 11,
    unit: 'min',
    step: 1,
    windowDays: 7,
    impacts: [
      { gaugeId: 'dopamine', delta: 10 },
      { gaugeId: 'focus', delta: 8 }
    ],
    scienceNote: 'Protocole Søberg (≥ 11 min/semaine) : élévation prolongée de dopamine (+250% rapportée) et noradrénaline sans crash brutal.',
    active: true
  },
  {
    id: 'steps_10k',
    title: 'Marche quotidienne (cible perso)',
    category: 'Training & NEAT',
    type: 'counter',
    target: 9000,
    targetFromProfile: 'steps',
    unit: 'pas',
    step: 1000,
    impacts: [
      { gaugeId: 'training', delta: 8 },
      { gaugeId: 'dopamine', delta: 4 },
      { gaugeId: 'sleep', delta: 4 }
    ],
    scienceNote: 'Le NEAT améliore la sensibilité à l\'insuline et réduit le cortisol basal. Le bénéfice sur la mortalité plafonne vers 8 000–10 000 pas avant 60 ans, 6 000–8 000 après 60 ans (Paluch et al., 2022).',
    active: true
  },
  {
    id: 'training_session',
    title: 'Séance Training (Force / HIIT)',
    category: 'Training & NEAT',
    type: 'boolean',
    target: 1,
    unit: 'séance',
    step: 1,
    impacts: [
      { gaugeId: 'training', delta: 12 },
      { gaugeId: 'testosterone', delta: 9 },
      { gaugeId: 'dopamine', delta: 6 }
    ],
    scienceNote: 'L\'entraînement en résistance / haute intensité déclenche un pic aigu de testostérone, GH et BDNF.',
    active: true
  },
  {
    id: 'eggs_4',
    title: '4 œufs par jour',
    category: 'Nutrition & Micros',
    type: 'counter',
    target: 4,
    unit: 'œufs',
    step: 1,
    impacts: [
      { gaugeId: 'focus', delta: 6 },
      { gaugeId: 'testosterone', delta: 6 }
    ],
    scienceNote: '~145 mg de choline par œuf (précurseur d\'acétylcholine pour le Focus) + cholestérol et lipides nécessaires à la synthèse de testostérone.',
    active: true
  },
  {
    id: 'creatine',
    title: 'Créatine (3–5 g)',
    category: 'Nutrition & Micros',
    type: 'boolean',
    target: 1,
    unit: 'dose',
    step: 1,
    impacts: [
      { gaugeId: 'training', delta: 5 },
      { gaugeId: 'focus', delta: 5 }
    ],
    scienceNote: 'Sature la phosphocréatine musculaire et cérébrale (ATP), améliorant la puissance et la résistance à la fatigue cognitive.',
    active: true
  },
  {
    id: 'magnesium_zinc',
    title: 'Magnésium & Zinc',
    category: 'Nutrition & Micros',
    type: 'boolean',
    target: 1,
    unit: 'dose',
    step: 1,
    impacts: [
      { gaugeId: 'sleep', delta: 6 },
      { gaugeId: 'testosterone', delta: 5 }
    ],
    scienceNote: 'Le zinc est un cofacteur clé de la stéroïdogenèse (testostérone) ; le magnésium favorise le tonus GABAergique et le sommeil profond.',
    active: true
  },
  {
    id: 'vitamins',
    title: 'Vitamines quotidiennes (D3 / Multi)',
    category: 'Nutrition & Micros',
    type: 'boolean',
    target: 1,
    unit: 'dose',
    step: 1,
    impacts: [
      { gaugeId: 'testosterone', delta: 4 },
      { gaugeId: 'dopamine', delta: 3 }
    ],
    scienceNote: 'La vitamine D agit comme pro-hormone (récepteurs sur les cellules de Leydig) et soutient la synthèse de tyrosine hydroxylase (dopamine).',
    active: true
  },
  {
    id: 'protein_intake',
    title: 'Apport protéique (cible perso)',
    category: 'Nutrition & Micros',
    type: 'counter',
    target: 120,
    targetFromProfile: 'proteinGrams',
    unit: 'g',
    step: 10,
    impacts: [
      { gaugeId: 'training', delta: 6 },
      { gaugeId: 'testosterone', delta: 4 }
    ],
    scienceNote: '1,4–2,0 g/kg/j pour les personnes actives (ISSN 2017) ; ≥1,2 g/kg après 65 ans (PROT-AGE). Les acides aminés soutiennent la synthèse protéique, la récupération et la préservation de la masse musculaire.',
    active: true
  },
  {
    id: 'hydration',
    title: 'Hydratation (cible perso)',
    category: 'Nutrition & Micros',
    type: 'counter',
    target: 2500,
    targetFromProfile: 'hydrationMl',
    unit: 'ml',
    step: 250,
    impacts: [
      { gaugeId: 'focus', delta: 4 },
      { gaugeId: 'training', delta: 2 }
    ],
    scienceNote: 'EFSA 2010 : 2,0–2,5 L/j d\'eau totale (boissons + aliments), ajustable à ~30–35 ml/kg. Une déshydratation de 2 % du poids corporel altère déjà l\'attention et la performance.',
    active: true
  },
  {
    id: 'caffeine_timing',
    title: 'Café timé (+1h30 réveil & −8h dodo)',
    category: 'Circadien & Sommeil',
    type: 'boolean',
    target: 1,
    unit: 'jour',
    step: 1,
    impacts: [
      { gaugeId: 'focus', delta: 6 },
      { gaugeId: 'sleep', delta: 6 },
      { gaugeId: 'dopamine', delta: 3 }
    ],
    scienceNote: 'Attendre 90 min laisse le cortisol matinal clairer l\'adénosine (évite le crash). Demi-vie de la caféine ~5–6 h : les données récentes recommandent d\'arrêter au moins 8 h avant le coucher (davantage pour les grosses doses).',
    active: true
  },
  {
    id: 'no_screens',
    title: 'Zéro écran ≥ 1h avant coucher',
    category: 'Circadien & Sommeil',
    type: 'boolean',
    target: 1,
    unit: 'soir',
    step: 1,
    impacts: [
      { gaugeId: 'sleep', delta: 9 },
      { gaugeId: 'dopamine', delta: 3 }
    ],
    scienceNote: 'Évite la suppression de mélatonine par la lumière bleue et réduit l\'hyper-stimulation dopaminergique nocturne.',
    active: true
  },
  {
    id: 'morning_light',
    title: 'Lumière du matin 15 min',
    category: 'Circadien & Sommeil',
    type: 'boolean',
    target: 1,
    unit: 'session',
    step: 1,
    impacts: [
      { gaugeId: 'dopamine', delta: 4 },
      { gaugeId: 'sleep', delta: 4 },
      { gaugeId: 'focus', delta: 3 }
    ],
    scienceNote: 'L\'exposition à la lumière du jour en début de matinée stabilise l\'horloge circadienne, renforce le pic de cortisol matinal et avance la sécrétion de mélatonine le soir.',
    active: true
  },
  {
    id: 'sleep_quality',
    title: 'Sommeil (cible perso)',
    category: 'Circadien & Sommeil',
    type: 'counter',
    target: 8,
    targetFromProfile: 'sleepHours',
    unit: 'h',
    step: 0.5,
    impacts: [
      { gaugeId: 'sleep', delta: 12 },
      { gaugeId: 'testosterone', delta: 6 }
    ],
    scienceNote: 'La majorité de la sécrétion pulsatile de testostérone a lieu pendant le sommeil profond/REM. Une semaine à 5 h/nuit abaisse la testostérone diurne de 10–15 % (Leproult & Van Cauter, 2011). Cible : 7–9 h, 7–8 h après 65 ans.',
    active: true
  },
  {
    id: 'english_podcasts',
    title: 'News en anglais (podcasts)',
    category: 'Cognition & Langues',
    type: 'boolean',
    target: 1,
    unit: 'session',
    step: 1,
    impacts: [
      { gaugeId: 'focus', delta: 5 }
    ],
    scienceNote: 'L\'écoute active en langue étrangère sollicite la mémoire de travail et les réseaux fronto-pariétaux de l\'attention.',
    active: true
  },
  {
    id: 'english_articles',
    title: '3 articles en anglais lus',
    category: 'Cognition & Langues',
    type: 'counter',
    target: 3,
    unit: 'articles',
    step: 1,
    impacts: [
      { gaugeId: 'focus', delta: 7 },
      { gaugeId: 'dopamine', delta: 2 }
    ],
    scienceNote: 'La lecture profonde soutient l\'attention soutenue (à l\'inverse du zapping) et renforce la plasticité sémantique.',
    active: true
  },
  {
    id: 'meditation',
    title: 'Méditation progressive',
    category: 'Cognition & Langues',
    type: 'counter',
    target: 10,
    unit: 'min',
    step: 5,
    impacts: [
      { gaugeId: 'focus', delta: 7 },
      { gaugeId: 'sleep', delta: 4 },
      { gaugeId: 'testosterone', delta: 2 }
    ],
    scienceNote: 'Même 5–10 min/jour réduisent le cortisol, augmentent le tonus vagal (HRV) et améliorent le contrôle attentionnel du cortex préfrontal.',
    active: true
  },
  {
    id: 'deep_work_50',
    title: '50min Deep Work',
    category: 'Cognition & Langues',
    type: 'boolean',
    target: 1,
    unit: 'session',
    step: 1,
    impacts: [
      { gaugeId: 'focus', delta: 9 },
      { gaugeId: 'dopamine', delta: 4 }
    ],
    scienceNote: 'Bloc de 50 min sans distraction (cycle ultradien) : renforce les circuits attentionnels préfrontaux et la dopamine liée à l\'effort soutenu.',
    active: true
  },
  {
    id: 'friction_caffeine_late',
    title: 'Caféine < 8h avant coucher',
    category: 'Friction / Malus',
    type: 'friction',
    target: 1,
    unit: 'écart',
    step: 1,
    impacts: [
      { gaugeId: 'sleep', delta: -12 },
      { gaugeId: 'focus', delta: -4 }
    ],
    scienceNote: 'Demi-vie de la caféine ~5–6 h : elle bloque les récepteurs A2A de l\'adénosine et fragmente le sommeil lent profond, même quand on ne le perçoit pas. Marge de sécurité : ≥8 h avant le coucher.',
    active: true
  },
  {
    id: 'friction_scroll',
    title: 'Scroll passif / Pic dopaminergique',
    category: 'Friction / Malus',
    type: 'friction',
    target: 1,
    unit: 'écart',
    step: 1,
    impacts: [
      { gaugeId: 'dopamine', delta: -10 },
      { gaugeId: 'focus', delta: -8 }
    ],
    scienceNote: 'Les stimuli supernormaux (feeds infinis) provoquent un pic suivi d\'une baisse sous la baseline (effet de réfractarité).',
    active: true
  }
];
