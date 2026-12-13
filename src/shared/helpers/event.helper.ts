import type { EventDTO } from '../../models/index.js';

export const timeTotal = (event: EventDTO): number =>
  event.time.elapsed + (event.time.extra ?? 0);

export const isHighlightGoal = (
  event: Pick<EventDTO, 'type' | 'detail'>,
  includeMissedPenalty = false
): boolean =>
  event.type === 'Goal' &&
  (['Normal Goal', 'Own Goal', 'Penalty'].includes(event.detail) ||
    (includeMissedPenalty && event.detail === 'Missed Penalty'));
