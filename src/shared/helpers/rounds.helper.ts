import type {
  CompetitionId,
  CompetitionRound,
  CompetitionRounds,
  CompetitionRoundsData,
  CompetitionSeason,
} from '../../models/index.js';

import { COMPETITION_ID } from '../constants/competition-id.constant.js';
import { TWO_LEGGED_COMPETITION_ROUNDS } from '../constants/two-legged-rounds.constant.js';
import { SEASONS } from '../constants/season.data.js';

export const buildCompetitionRounds = (
  roundsByCompetition: Record<
    CompetitionId,
    Partial<Record<CompetitionSeason, CompetitionRounds>>
  >
): Record<CompetitionSeason, CompetitionRoundsData> => {
  const result = Object.fromEntries(
    SEASONS.map((season) => [season, {}])
  ) as Record<CompetitionSeason, CompetitionRoundsData>;

  for (const [competitionId, roundsBySeason] of Object.entries(
    roundsByCompetition
  )) {
    let latestRounds: CompetitionRounds | undefined;

    for (const season of SEASONS) {
      latestRounds = roundsBySeason[season] ?? latestRounds;

      if (latestRounds) {
        result[season][Number(competitionId) as CompetitionId] = latestRounds;
      }
    }
  }

  return result;
};

export const isTwoLeggedRound = (
  competitionId: CompetitionId,
  round: CompetitionRound
): boolean => {
  return TWO_LEGGED_COMPETITION_ROUNDS[competitionId]?.includes(round) ?? false;
};

const SPLIT_ROUND_PHASES = {
  League: { phase: 'league-stage', subdivision: 'league' },
  Group: { phase: 'group-stage', subdivision: 'group' },
} as const;

const SPLIT_ROUND_PREFIXES: Partial<
  Record<CompetitionId, keyof typeof SPLIT_ROUND_PHASES>
> = {
  [COMPETITION_ID.INTERNATIONAL_UEFA_NATIONS_LEAGUE]: 'League',
  [COMPETITION_ID.INTERNATIONAL_EURO_CHAMPIONSHIP]: 'Group',
  [COMPETITION_ID.EUROPA_UEFA_CHAMPIONS_LEAGUE]: 'Group',
};

export const parseSplitRound = (
  competitionId: CompetitionId,
  round: CompetitionRound
) => {
  const match = /^(League|Group) ([A-Z]) - ([1-9][0-9]*)$/.exec(round);
  const prefix = SPLIT_ROUND_PREFIXES[competitionId];

  if (!match || !prefix || match[1] !== prefix) {
    return undefined;
  }

  const matchday = Number(match[3]);
  if (!Number.isSafeInteger(matchday)) {
    return undefined;
  }

  return {
    ...SPLIT_ROUND_PHASES[prefix],
    round,
    matchday,
    label: match[2],
  };
};

export const groupCompetitionRounds = (
  competitionId: CompetitionId,
  rounds: readonly CompetitionRound[]
): CompetitionRound[][] => {
  const groups = new Map<string | number, CompetitionRound[]>();
  const splitGroups: { matchday: number; rounds: CompetitionRound[] }[] = [];

  for (const round of new Set(rounds)) {
    const matchday = parseSplitRound(competitionId, round)?.matchday;
    const key = matchday ?? round;
    const group = groups.get(key);

    if (group) {
      group.push(round);
    } else {
      const providerRounds = [round];
      groups.set(key, providerRounds);
      if (matchday !== undefined) {
        splitGroups.push({ matchday, rounds: providerRounds });
      }
    }
  }

  splitGroups.sort((a, b) => a.matchday - b.matchday);
  let nextMatchday = 0;

  // Preserve the slots of standalone rounds while ordering split matchdays.
  return Array.from(groups, ([key, group]) =>
    typeof key === 'number' ? splitGroups[nextMatchday++].rounds : group
  );
};
