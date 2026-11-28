import { describe, expect, it } from 'vitest';
import { courseById } from './data';
import { initialState, reducer, registrationCheck, type Action, type State } from './state';

const run = (...actions: Action[]): State => actions.reduce(reducer, initialState);
const clearHolds: Action[] = [
  { type: 'payBalance' },
  { type: 'submitAdvisingForm' },
  { type: 'resolveHold', id: 'financial' },
  { type: 'resolveHold', id: 'advising' },
];

describe('registration rules', () => {
  it('blocks registration until every hold is resolved, including holds still in progress', () => {
    const inProgress = run({ type: 'payBalance' }, { type: 'submitAdvisingForm' }, { type: 'register', courseId: 'cs6101' });
    expect(inProgress.enrollments).toEqual({});
    expect(registrationCheck(inProgress, courseById('cs6101')).reasons).toContain('2 unresolved holds');

    const registered = run(...clearHolds, { type: 'register', courseId: 'cs6101' });
    expect(registered.enrollments).toEqual({ cs6101: 'registered' });
  });

  it('uses the waitlist for full classes and never registers ineligible ones', () => {
    const state = run(
      ...clearHolds,
      { type: 'register', courseId: 'cs6303' },
      { type: 'joinWaitlist', courseId: 'cs6303' },
      { type: 'register', courseId: 'cs6202' },
    );
    expect(state.enrollments).toEqual({ cs6303: 'waitlisted' });
  });
});
