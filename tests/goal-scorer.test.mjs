import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getGoalScorerGoalsByMatch,
  getGoalScorerKey,
  getPlayersWithGoalStreak,
  getTeamGameScorers,
  getTeamGoalStreakFlag,
  isHighlightGoal,
  isSameGoalScorer,
} from '../dist/esm/shared/helpers/index.js';

const player = { id: 42, name: 'Ivan Romero' };
const abbreviated = { id: 42, name: 'I. Romero' };
const opponent = { id: 84, name: 'Ivan Romero' };

test('MATCH output and flag use the same five-game window and stable player identity', () => {
  const games = [[], [], [player], [abbreviated], [player], [opponent]];

  assert.deepEqual(getPlayersWithGoalStreak(games), [
    { name: player.name, goalsByMatch: [1, 1, 1, 0, 0] },
  ]);
  assert.equal(getTeamGoalStreakFlag(games), true);

  const corrected = [[], [], [player], [abbreviated], [], [player]];
  assert.deepEqual(getPlayersWithGoalStreak(corrected), []);
  assert.equal(getTeamGoalStreakFlag(corrected), false);
});

test('missing event sources break a streak without confirming a negative', () => {
  const missing = [[player], undefined, [player], [], []];

  assert.deepEqual(getPlayersWithGoalStreak(missing), []);
  assert.equal(getTeamGoalStreakFlag(missing), undefined);
  assert.equal(
    getTeamGoalStreakFlag([[player], [player], [player], undefined]),
    true
  );
  assert.equal(getTeamGoalStreakFlag([[player], [], [player]]), false);
});

test('filters goals as MATCH does and preserves empty and absent sources', () => {
  const event = {
    type: 'Goal',
    detail: 'Normal Goal',
    team: { id: 7 },
    player,
  };
  const missed = { ...event, detail: 'Missed Penalty' };
  const events = [
    event,
    { ...event, detail: 'Own Goal' },
    { ...event, detail: 'Penalty' },
    { ...event, team: { id: 8 } },
    { ...event, player: null },
    missed,
    { ...event, type: 'Card' },
  ];

  assert.deepEqual(getTeamGameScorers(events, 7), [player, player, player]);
  assert.deepEqual(getTeamGameScorers([], 7), []);
  assert.equal(getTeamGameScorers(undefined, 7), undefined);
  assert.equal(isHighlightGoal(missed, true), true);
});

test('uses exact-name fallback without collapsing distinct known IDs', () => {
  assert.equal(isSameGoalScorer(player, opponent), false);
  assert.equal(isSameGoalScorer(player, { name: player.name }), true);
  assert.equal(isSameGoalScorer(player, { name: abbreviated.name }), false);
  assert.equal(
    getGoalScorerKey({ id: NaN, name: player.name }),
    'name:Ivan Romero'
  );
  assert.deepEqual(
    getGoalScorerGoalsByMatch([[player], [{ name: player.name }], [opponent]]),
    [
      { name: player.name, goalsByMatch: [0, 0, 1] },
      { name: player.name, goalsByMatch: [0, 1, 0] },
      { name: player.name, goalsByMatch: [1, 0, 0] },
    ]
  );
  assert.deepEqual(
    getGoalScorerGoalsByMatch([
      [player],
      [{ name: player.name }],
      [abbreviated],
    ]),
    [{ name: player.name, goalsByMatch: [1, 1, 1] }]
  );
});
