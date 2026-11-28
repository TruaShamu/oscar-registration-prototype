import { COURSES, HOLDS, courseById, isFull, type Course, type HoldId } from './data';

// processing/pending holds still block registration until they are resolved.
export type HoldStatus = 'blocking' | 'processing' | 'pending' | 'resolved';
export type Enrollment = 'registered' | 'waitlisted';

export interface State {
  holds: Record<HoldId, HoldStatus>;
  enrollments: Record<string, Enrollment>;
  overrides: Record<string, true>;
}

export const initialState: State = {
  holds: { financial: 'blocking', advising: 'blocking' },
  enrollments: {},
  overrides: {},
};

export type Action =
  | { type: 'payBalance' }
  | { type: 'submitAdvisingForm' }
  | { type: 'resolveHold'; id: HoldId }
  | { type: 'register'; courseId: string }
  | { type: 'joinWaitlist'; courseId: string }
  | { type: 'drop'; courseId: string }
  | { type: 'requestOverride'; courseId: string }
  | { type: 'reset' };

export const unresolvedHolds = (state: State) => HOLDS.filter((h) => state.holds[h.id] !== 'resolved');

export const registeredHours = (state: State) =>
  COURSES.filter((c) => state.enrollments[c.id] === 'registered').reduce((sum, c) => sum + c.hours, 0);

export interface RegistrationCheck {
  ok: boolean;
  action: 'register' | 'waitlist';
  reasons: string[];
}

export function registrationCheck(state: State, course: Course): RegistrationCheck {
  const action = isFull(course) ? 'waitlist' : 'register';
  const reasons: string[] = [];
  if (course.eligibility.kind === 'not-eligible') reasons.push(course.eligibility.summary);
  const holds = unresolvedHolds(state).length;
  if (holds > 0) reasons.push(`${holds} unresolved hold${holds === 1 ? '' : 's'}`);
  return { ok: reasons.length === 0, action, reasons };
}

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'payBalance':
      return state.holds.financial === 'blocking' ? { ...state, holds: { ...state.holds, financial: 'processing' } } : state;
    case 'submitAdvisingForm':
      return state.holds.advising === 'blocking' ? { ...state, holds: { ...state.holds, advising: 'pending' } } : state;
    case 'resolveHold': {
      const current = state.holds[action.id];
      return current === 'processing' || current === 'pending' ? { ...state, holds: { ...state.holds, [action.id]: 'resolved' } } : state;
    }
    case 'register':
    case 'joinWaitlist': {
      if (state.enrollments[action.courseId]) return state;
      const check = registrationCheck(state, courseById(action.courseId));
      const expected = action.type === 'register' ? 'register' : 'waitlist';
      if (!check.ok || check.action !== expected) return state;
      const enrollment: Enrollment = expected === 'register' ? 'registered' : 'waitlisted';
      return { ...state, enrollments: { ...state.enrollments, [action.courseId]: enrollment } };
    }
    case 'drop': {
      if (!state.enrollments[action.courseId]) return state;
      const { [action.courseId]: _dropped, ...rest } = state.enrollments;
      return { ...state, enrollments: rest };
    }
    case 'requestOverride':
      return { ...state, overrides: { ...state.overrides, [action.courseId]: true } };
    case 'reset':
      return initialState;
  }
}
