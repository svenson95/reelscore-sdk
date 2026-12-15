import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import * as constants from '../dist/esm/shared/constants/index.js';
import * as helpers from '../dist/esm/shared/helpers/index.js';

const require = createRequire(import.meta.url);

for (const format of ['ESM', 'CommonJS']) {
  const values =
    format === 'ESM'
      ? constants
      : require('../dist/cjs/shared/constants/index.js');
  const functions =
    format === 'ESM' ? helpers : require('../dist/cjs/shared/helpers/index.js');

  test(`${format}: competition identity and URL mappings cover every code`, () => {
    const codes = Object.values(values.CompetitionCode);
    assert.deepEqual(
      Object.keys(values.COMPETITION_ID).sort(),
      [...codes].sort()
    );
    assert.deepEqual(
      Object.keys(values.COMPETITION_URL).sort(),
      [...codes].sort()
    );
    assert.equal(values.COMPETITION_URL.GERMANY_BUNDESLIGA, 'bundesliga');
    assert.deepEqual(
      Object.keys(values.COMPETITION_LABEL).sort(),
      [...codes].sort()
    );
    assert.equal(
      values.COMPETITION_LABEL.INTERNATIONAL_WORLD_CUP,
      'Weltmeisterschaft'
    );
  });

  test(`${format}: seasons follow the Berlin cutoff and fixed tournament rules`, () => {
    const competitionId = values.COMPETITION_ID.GERMANY_BUNDESLIGA;
    assert.equal(
      functions.getSeason(competitionId, '2026-06-30T21:59:59Z'),
      2025
    );
    assert.equal(
      functions.getSeason(competitionId, '2026-06-30T22:00:00Z'),
      2026
    );
    assert.equal(
      functions.getSeason(
        values.COMPETITION_ID.INTERNATIONAL_WORLD_CUP,
        '2026-06-01T12:00:00Z'
      ),
      2026
    );
    assert.throws(
      () => functions.getSeason(competitionId, '2022-08-01T12:00:00Z'),
      /Unsupported competition season: 2022/
    );
  });

  test(`${format}: MLS standings are handled as multiple groups`, () => {
    assert.equal(
      functions.isCompetitionWithMultipleGroups(
        values.COMPETITION_ID.MAJOR_LEAGUE_SOCCER,
        2026
      ),
      true
    );
  });

  test(`${format}: round histories retain earlier definitions until replaced`, () => {
    const earlierRounds = { 1: 'Group Stage' };
    const newerRounds = { 1: 'League Stage' };
    const rounds = functions.buildCompetitionRounds({
      2: { 2023: earlierRounds, 2025: newerRounds },
    });
    assert.deepEqual(rounds[2024][2], earlierRounds);
    assert.deepEqual(rounds[2026][2], newerRounds);
    assert.equal(
      functions.isTwoLeggedRound(
        values.COMPETITION_ID.ENGLAND_LEAGUE_CUP,
        'Semi-finals'
      ),
      true
    );
    assert.equal(
      functions.isTwoLeggedRound(
        values.COMPETITION_ID.ENGLAND_LEAGUE_CUP,
        'Final'
      ),
      false
    );
    assert.equal(values.COMPETITION_ROUNDS[2026][78][1], 'Regular Season - 1');
  });

  test(`${format}: split matchdays group unsorted and incomplete provider rounds`, () => {
    const competition = values.COMPETITION_ID.INTERNATIONAL_UEFA_NATIONS_LEAGUE;
    const rounds = Object.freeze([
      'League B - 10',
      'League D - 2',
      'League A - 1',
      'League C - 10',
      'League B - 1',
      'League D - 2',
      'League C - 1',
      'League D - 1',
      'Final',
    ]);

    assert.deepEqual(functions.groupCompetitionRounds(competition, rounds), [
      ['League A - 1', 'League B - 1', 'League C - 1', 'League D - 1'],
      ['League D - 2'],
      ['League B - 10', 'League C - 10'],
      ['Final'],
    ]);
    assert.deepEqual(functions.parseSplitRound(competition, 'League A - 6'), {
      phase: 'league-stage',
      subdivision: 'league',
      round: 'League A - 6',
      matchday: 6,
      label: 'A',
    });
  });

  test(`${format}: only the recognized split phase is grouped for each competition`, () => {
    const euro = values.COMPETITION_ID.INTERNATIONAL_EURO_CHAMPIONSHIP;
    const bundesliga = values.COMPETITION_ID.GERMANY_BUNDESLIGA;
    const rounds = [
      'Group C - 2',
      'League A - 1',
      'Group B - 1',
      'Group A - 1',
      'Group Stage - 1',
      'Regular Season - 3',
      'Regular Season - 1',
      'Round of 16',
      'Quarter-finals',
      'Play-offs A/B',
      'Group Z - 9007199254740992',
    ];

    assert.deepEqual(functions.parseSplitRound(euro, 'Group B - 1'), {
      phase: 'group-stage',
      subdivision: 'group',
      round: 'Group B - 1',
      matchday: 1,
      label: 'B',
    });
    assert.deepEqual(functions.groupCompetitionRounds(euro, rounds), [
      ['Group B - 1', 'Group A - 1'],
      ['League A - 1'],
      ['Group C - 2'],
      ...rounds.slice(4).map((round) => [round]),
    ]);
    assert.deepEqual(
      functions.groupCompetitionRounds(bundesliga, rounds),
      rounds.map((round) => [round])
    );
  });

  test(`${format}: historical Champions League groups share matchdays`, () => {
    const championsLeague = values.COMPETITION_ID.EUROPA_UEFA_CHAMPIONS_LEAGUE;
    const europaLeague = values.COMPETITION_ID.EUROPA_UEFA_EURO_LEAGUE;
    const historicalRounds = Object.values(
      values.COMPETITION_ROUNDS[2023][championsLeague]
    );
    const firstMatchday = historicalRounds.filter((round) =>
      /^Group [A-H] - 1$/.test(round)
    );

    assert.equal(firstMatchday.length, 8);
    assert.deepEqual(
      functions
        .groupCompetitionRounds(championsLeague, historicalRounds)
        .slice(4, 7),
      [['Play-offs'], firstMatchday, historicalRounds.slice(13, 21)]
    );

    for (const [competition, season] of [
      [europaLeague, 2023],
      [championsLeague, 2025],
    ]) {
      const rounds = Object.values(
        values.COMPETITION_ROUNDS[season][competition]
      );
      assert.deepEqual(
        functions.groupCompetitionRounds(competition, rounds),
        rounds.map((round) => [round])
      );
    }
  });
}
