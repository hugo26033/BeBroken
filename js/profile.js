/**
 * BeBroken — Profil physiologique & cibles personnalisées.
 *
 * Toutes les cibles sont des repères populationnels (adultes en bonne santé),
 * pas des prescriptions médicales. Elles servent à personnaliser l'app, pas à
 * poser un diagnostic.
 */

export const DEFAULT_PROFILE = {
  birthDate: null,
  sex: 'unspecified',
  heightCm: null,
  weightKg: null
};

const VALID_SEX = new Set(['male', 'female', 'unspecified']);

function isValidDateKey(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

function parseReferenceDate(referenceDate) {
  if (referenceDate instanceof Date && !Number.isNaN(referenceDate.getTime())) {
    return referenceDate;
  }
  if (typeof referenceDate === 'string' && isValidDateKey(referenceDate)) {
    const [y, m, d] = referenceDate.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date();
}

function toNumberOrNull(value, min, max) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

/**
 * Normalise un profil partiel (import, vieille sauvegarde, formulaire).
 */
export function normalizeProfile(profile = {}) {
  const birthDate = isValidDateKey(profile.birthDate) ? profile.birthDate : null;
  const sex = VALID_SEX.has(profile.sex) ? profile.sex : 'unspecified';
  const heightCm = toNumberOrNull(profile.heightCm, 100, 250);
  const weightKg = toNumberOrNull(profile.weightKg, 20, 300);

  return {
    birthDate,
    sex,
    heightCm: heightCm === null ? null : Math.round(heightCm * 10) / 10,
    weightKg: weightKg === null ? null : Math.round(weightKg * 10) / 10
  };
}

/**
 * Âge révolu en années, ou null si la date est absente / invalide / future.
 */
export function computeAgeYears(birthDate, referenceDate = new Date()) {
  if (!isValidDateKey(birthDate)) return null;
  const [y, m, d] = birthDate.split('-').map(Number);
  const birth = new Date(y, m - 1, d);
  const ref = parseReferenceDate(referenceDate);

  let age = ref.getFullYear() - birth.getFullYear();
  const monthDelta = ref.getMonth() - birth.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && ref.getDate() < birth.getDate())) {
    age -= 1;
  }
  if (age < 0 || age > 120) return null;
  return age;
}

export function computeBmi(profile) {
  const p = normalizeProfile(profile);
  if (!p.heightCm || !p.weightKg) return null;
  const heightM = p.heightCm / 100;
  return p.weightKg / (heightM * heightM);
}

export function bmiCategory(bmi) {
  if (bmi === null || bmi === undefined) return null;
  if (bmi < 18.5) return 'IMC bas';
  if (bmi < 25) return 'Corpulence normale';
  if (bmi < 30) return 'Surpoids';
  if (bmi < 35) return 'Obésité classe I';
  if (bmi < 40) return 'Obésité classe II';
  return 'Obésité classe III';
}

/**
 * Métabolisme de repos (Mifflin-St Jeor, 1990).
 * Sexe non précisé : moyenne des formules homme / femme.
 */
export function estimateBmr(profile, referenceDate = new Date()) {
  const p = normalizeProfile(profile);
  const age = computeAgeYears(p.birthDate, referenceDate);
  if (!p.heightCm || !p.weightKg || age === null) return null;

  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * age;
  if (p.sex === 'male') return Math.round(base + 5);
  if (p.sex === 'female') return Math.round(base - 161);
  return Math.round(base - 78);
}

/**
 * Dépense énergétique estimée avec un facteur d'activité léger (×1,4).
 * C'est un ordre de grandeur, pas une prescription calorique.
 */
export function estimateTdee(profile, referenceDate = new Date()) {
  const bmr = estimateBmr(profile, referenceDate);
  return bmr === null ? null : Math.round(bmr * 1.4);
}

/**
 * Cible de sommeil : 7–9 h (AASM/SRS 2015), 7–8 h après 65 ans.
 * On prend le milieu de la fourchette pour le score quotidien.
 */
export function getSleepTargetHours(profile, referenceDate = new Date()) {
  const p = normalizeProfile(profile);
  const age = computeAgeYears(p.birthDate, referenceDate);
  if (age === null) return 8;
  if (age < 18) return 9;
  if (age >= 65) return 7.5;
  return 8;
}

/**
 * Cible de pas : plateau de bénéfice ~8 000–10 000 avant 60 ans,
 * ~6 000–8 000 après 60 ans (Paluch et al., Lancet Public Health 2022).
 */
export function getStepsTarget(profile, referenceDate = new Date()) {
  const p = normalizeProfile(profile);
  const age = computeAgeYears(p.birthDate, referenceDate);
  return age !== null && age >= 60 ? 7000 : 9000;
}

/**
 * Protéines : 1,4–2,0 g/kg/j chez l'actif (ISSN 2017), ≥1,2 g/kg après 65 ans
 * (PROT-AGE 2013). On prend 1,6 g/kg avant 65 ans, 1,2 g/kg ensuite.
 */
export function getProteinTargetGrams(profile, referenceDate = new Date()) {
  const p = normalizeProfile(profile);
  if (!p.weightKg) return 120;
  const age = computeAgeYears(p.birthDate, referenceDate);
  const factor = age !== null && age >= 65 ? 1.2 : 1.6;
  return Math.round(p.weightKg * factor);
}

/**
 * Hydratation totale (boissons + eau des aliments) :
 * EFSA 2010 : 2,0 L (femme) / 2,5 L (homme) minimum,
 * ajustée à ~30–35 ml/kg de poids corporel.
 */
export function getHydrationMl(profile) {
  const p = normalizeProfile(profile);
  const floor = p.sex === 'male' ? 2500 : p.sex === 'female' ? 2000 : 2250;
  if (!p.weightKg) return floor;
  const perKg = p.sex === 'male' ? 35 : p.sex === 'female' ? 33 : 34;
  const estimate = p.weightKg * perKg;
  return Math.round(Math.max(floor, estimate) / 50) * 50;
}

/**
 * Marge de sécurité caféine avant le coucher.
 * Demi-vie ~5–6 h ; les données récentes recommandent ≥8 h, davantage
 * pour les grosses doses ou les dormeurs sensibles.
 */
export function getCaffeineCutoffHours() {
  return 8;
}

/**
 * Ajustements de baseline liés à l'âge et à la corpulence.
 *
 * - Dopamine : baisse des récepteurs D2 d'environ 5–7 %/décennie après 30 ans
 *   (Volkow et al. 1998 ; Castrellon et al. 2019) → ~0,18 pt/an sur l'échelle.
 * - Testostérone : baisse physiologique ~1 %/an après 30 ans et hypogonadisme
 *   fonctionnel associé à l'obésité / à la restriction énergétique.
 * - Focus / Training : moindre récupération et plasticité avec l'âge.
 * - Sommeil : fragmentation physiologique après 65 ans et risque accru
 *   d'apnée du sommeil en cas d'obésité.
 *
 * L'IMC est imparfait (il ne distingue pas masse musculaire et masse grasse) ;
 * les ajustements restent volontairement modérés.
 */
export function getProfileAdjustments(profile, referenceDate = new Date()) {
  const p = normalizeProfile(profile);
  const age = computeAgeYears(p.birthDate, referenceDate);
  const bmi = computeBmi(p);
  const adj = {
    dopamine: 0,
    testosterone: 0,
    focus: 0,
    sleep: 0,
    training: 0
  };

  if (age !== null) {
    const over30 = Math.max(0, age - 30);
    adj.dopamine -= 0.18 * over30;
    adj.testosterone -= 0.3 * over30;
    adj.focus -= 0.12 * over30;
    adj.training -= 0.18 * Math.max(0, age - 35);
    if (age >= 65) adj.sleep -= 3;
  }

  if (bmi !== null) {
    if (bmi < 18.5) {
      adj.testosterone -= 6;
      adj.training -= 4;
    } else if (bmi >= 35) {
      adj.testosterone -= 7;
      adj.sleep -= 5;
    } else if (bmi >= 30) {
      adj.testosterone -= 4;
      adj.sleep -= 3;
    }
  }

  return adj;
}

/**
 * Toutes les données dérivées utiles à l'UI.
 */
export function getProfileMetrics(profile, referenceDate = new Date()) {
  const p = normalizeProfile(profile);
  const age = computeAgeYears(p.birthDate, referenceDate);
  const bmi = computeBmi(p);
  const bmr = estimateBmr(p, referenceDate);
  const tdee = estimateTdee(p, referenceDate);

  return {
    age,
    bmi,
    bmiCategory: bmiCategory(bmi),
    bmr,
    tdee,
    sleepHours: getSleepTargetHours(p, referenceDate),
    steps: getStepsTarget(p, referenceDate),
    proteinGrams: getProteinTargetGrams(p, referenceDate),
    hydrationMl: getHydrationMl(p),
    caffeineCutoffHours: getCaffeineCutoffHours(),
    adjustments: getProfileAdjustments(p, referenceDate),
    isComplete: Boolean(p.birthDate && p.heightCm && p.weightKg)
  };
}

/**
 * Références utilisées pour les cibles et le modèle quotidien.
 */
export const SCIENCE_REFERENCES = [
  {
    topic: 'Sommeil',
    text: '7–9 h par nuit chez l’adulte ; 7–8 h après 65 ans.',
    source: 'AASM & Sleep Research Society, 2015',
    url: 'https://aasm.org/seven-or-more-hours-of-sleep-per-night-a-health-necessity-for-adults'
  },
  {
    topic: 'Testostérone & sommeil',
    text: 'Une semaine à 5 h de sommeil/nuit abaisse la testostérone diurne de 10 à 15 %.',
    source: 'Leproult & Van Cauter, JAMA 2011',
    url: 'https://doi.org/10.1001/jama.2011.710'
  },
  {
    topic: 'Protéines',
    text: '1,4–2,0 g/kg/j pour les personnes actives ; ≥1,2 g/kg après 65 ans.',
    source: 'ISSN 2017 · PROT-AGE 2013',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153'
  },
  {
    topic: 'Hydratation',
    text: '2,0 L/j (femme) à 2,5 L/j (homme) d’eau totale, ajustable à ~30–35 ml/kg.',
    source: 'EFSA, 2010',
    url: 'https://doi.org/10.2903/j.efsa.2010.1459'
  },
  {
    topic: 'Pas quotidiens',
    text: 'Plateau de bénéfice ~8 000–10 000 pas avant 60 ans, ~6 000–8 000 après 60 ans.',
    source: 'Paluch et al., Lancet Public Health 2022',
    url: 'https://doi.org/10.1016/S2468-2667(21)00302-9'
  },
  {
    topic: 'Vieillissement dopaminergique',
    text: 'Baisse de la disponibilité des récepteurs D2 d’environ 5–7 % par décennie après 30 ans.',
    source: 'Volkow et al. 1998 · Castrellon et al. 2019',
    url: 'https://doi.org/10.1176/ajp.155.3.344'
  },
  {
    topic: 'Caféine',
    text: 'Demi-vie ~5–6 h ; arrêter au moins 8 h avant le coucher pour préserver le sommeil profond.',
    source: 'Drake et al., J Clin Sleep Med 2013 · données de dose-timing 2023–2024',
    url: 'https://doi.org/10.5664/jcsm.3170'
  },
  {
    topic: 'Activité physique',
    text: '150–300 min d’activité modérée par semaine + 2 séances de renforcement musculaire.',
    source: 'OMS, 2020',
    url: 'https://www.who.int/publications/i/item/9789240015128'
  }
];

export const PROFILE_DISCLAIMER = 'BeBroken est un outil de suivi, pas un dispositif médical. Les cibles sont des repères populationnels : adapte-les avec un professionnel de santé, surtout en cas de pathologie, de grossesse ou de traitement.';
