import type { GameMode, MatchResultType, PlayerProfileData, RankTier } from './types';

export const CREATOR_EMAIL = 'pandurizky377@gmail.com';

export function isCreatorEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === CREATOR_EMAIL;
}

export const RANK_TIERS: RankTier[] = [
  {
    id: 'pion-perunggu',
    title: 'Pion Perunggu',
    subtitle: 'Langkah Awal Sang Pejuang',
    minTrophies: 0,
    maxTrophies: 199,
    primaryColor: '#c87d4b',
    accentColor: '#7a4522',
    glowColor: 'rgba(200, 125, 75, 0.35)',
    tierIndex: 0,
  },
  {
    id: 'kuda-perak',
    title: 'Kuda Perak',
    subtitle: 'Kesatria Taktis Lincah',
    minTrophies: 200,
    maxTrophies: 499,
    primaryColor: '#cbd5e1',
    accentColor: '#64748b',
    glowColor: 'rgba(203, 213, 225, 0.35)',
    tierIndex: 1,
  },
  {
    id: 'benteng-emas',
    title: 'Benteng Emas',
    subtitle: 'Penjaga Tak tergoyahkan',
    minTrophies: 500,
    maxTrophies: 899,
    primaryColor: '#f5c451',
    accentColor: '#a16207',
    glowColor: 'rgba(245, 196, 81, 0.4)',
    tierIndex: 2,
  },
  {
    id: 'menteri-zamrud',
    title: 'Menteri Zamrud',
    subtitle: 'Ahli Strategi Diagonal',
    minTrophies: 900,
    maxTrophies: 1399,
    primaryColor: '#34d399',
    accentColor: '#047857',
    glowColor: 'rgba(52, 211, 153, 0.38)',
    tierIndex: 3,
  },
  {
    id: 'ratu-safir',
    title: 'Ratu Safir',
    subtitle: 'Penguasa Medan Papan',
    minTrophies: 1400,
    maxTrophies: 1999,
    primaryColor: '#38bdf8',
    accentColor: '#0369a1',
    glowColor: 'rgba(56, 189, 248, 0.42)',
    tierIndex: 4,
  },
  {
    id: 'raja-berlian',
    title: 'Raja Berlian',
    subtitle: 'Penguasa Mahkota Abadi',
    minTrophies: 2000,
    maxTrophies: 2799,
    primaryColor: '#c084fc',
    accentColor: '#6b21a8',
    glowColor: 'rgba(192, 132, 252, 0.45)',
    tierIndex: 5,
  },
  {
    id: 'grandmaster-agung',
    title: 'Grandmaster Agung',
    subtitle: 'Legenda Catur Tertinggi',
    minTrophies: 2800,
    maxTrophies: null,
    primaryColor: '#fb7185',
    accentColor: '#f59e0b',
    glowColor: 'rgba(251, 113, 133, 0.5)',
    tierIndex: 6,
  },
];

export function getRankForTrophies(trophies: number): RankTier {
  const safe = Math.max(0, Math.round(trophies));
  for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
    if (safe >= RANK_TIERS[i].minTrophies) {
      return RANK_TIERS[i];
    }
  }
  return RANK_TIERS[0];
}

export function getRankProgress(trophies: number): {
  current: RankTier;
  next: RankTier | null;
  percent: number;
  remaining: number;
} {
  const current = getRankForTrophies(trophies);
  const next =
    current.tierIndex < RANK_TIERS.length - 1
      ? RANK_TIERS[current.tierIndex + 1]
      : null;

  if (!next) {
    return { current, next: null, percent: 100, remaining: 0 };
  }

  const span = next.minTrophies - current.minTrophies;
  const gained = Math.max(0, trophies - current.minTrophies);
  const percent = Math.min(100, Math.max(0, Math.round((gained / span) * 100)));
  const remaining = Math.max(0, next.minTrophies - trophies);
  return { current, next, percent, remaining };
}

/**
 * Computes trophy change per match:
 * - Win: +30 base, up to +36 with opponent upset & win streak bonus ("win +30 an")
 * - Loss: -22 base (-18 to -25), clamped so trophies never drop below 0 ("kalau kalah turun")
 * - Draw: 0 ("kalau draw netap")
 */
export function calculateTrophyDelta(
  result: MatchResultType,
  playerTrophies: number,
  opponentTrophies: number,
  winStreak: number = 0,
): number {
  if (result === 'draw') {
    return 0;
  }

  const diff = opponentTrophies - playerTrophies;

  if (result === 'win') {
    const upsetBonus = diff > 0 ? Math.min(4, Math.floor(diff / 150)) : 0;
    const streakBonus = winStreak >= 2 ? Math.min(2, winStreak - 1) : 0;
    return 30 + upsetBonus + streakBonus;
  }

  // Loss: -22 base; slightly softer if opponent was much stronger, slightly harsher if much weaker
  const adjustment = Math.max(-3, Math.min(4, Math.round(diff / 250)));
  const rawLoss = -22 + adjustment; // range -25 to -18
  const actualNew = Math.max(0, playerTrophies + rawLoss);
  return actualNew - playerTrophies;
}

export function applyMatchOutcomeToProfile(
  profile: PlayerProfileData,
  result: MatchResultType,
  opponentTrophies: number,
  mode: GameMode = 'online',
): {
  updatedProfile: PlayerProfileData;
  trophyDelta: number;
  previousRank: RankTier;
  newRank: RankTier;
  promoted: boolean;
  demoted: boolean;
} {
  const previousRank = getRankForTrophies(profile.trophies);

  // Trofi & Rank hanya berubah saat bertanding di Mode Online
  if (mode !== 'online') {
    return {
      updatedProfile: { ...profile },
      trophyDelta: 0,
      previousRank,
      newRank: previousRank,
      promoted: false,
      demoted: false,
    };
  }

  const trophyDelta = calculateTrophyDelta(
    result,
    profile.trophies,
    opponentTrophies,
    profile.winStreak,
  );
  const nextTrophies = Math.max(0, profile.trophies + trophyDelta);
  const newRank = getRankForTrophies(nextTrophies);

  const updatedProfile: PlayerProfileData = {
    ...profile,
    trophies: nextTrophies,
    bestTrophies: Math.max(profile.bestTrophies, nextTrophies),
    wins: profile.wins + (result === 'win' ? 1 : 0),
    losses: profile.losses + (result === 'loss' ? 1 : 0),
    draws: profile.draws + (result === 'draw' ? 1 : 0),
    winStreak: result === 'win' ? profile.winStreak + 1 : result === 'loss' ? 0 : profile.winStreak,
    rankId: newRank.id,
    rankTitle: newRank.title,
  };

  return {
    updatedProfile,
    trophyDelta,
    previousRank,
    newRank,
    promoted: newRank.tierIndex > previousRank.tierIndex,
    demoted: newRank.tierIndex < previousRank.tierIndex,
  };
}
