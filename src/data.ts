// All records are fictional. Course numbers and holds match the round 1 evaluation tasks.

export const TERM = 'Spring 2027';
export const REGISTRATION_DEADLINE = '12/18/2026 11:59 PM';
export const MAX_HOURS = 6;

export const STUDENT = {
  name: 'Example Student',
  program: 'MS in Computer Science, Online',
  timeTicket: 'Open 11/13/2026 – 12/18/2026',
};

export type HoldId = 'financial' | 'advising';

export interface Hold {
  id: HoldId;
  title: string;
  office: string;
  placed: string;
  reason: string;
  howToResolve: string;
  actionLabel: string;
  contact: { email: string; phone: string };
}

export const HOLDS: Hold[] = [
  {
    id: 'financial',
    title: 'Financial Hold',
    office: "Bursar's Office",
    placed: '11/02/2026',
    reason: 'Unpaid balance of $245.00 on your student account',
    howToResolve: 'Pay the balance online. Online payments remove the hold as soon as they clear.',
    actionLabel: 'Pay $245.00',
    contact: { email: 'bursar@example.edu', phone: '(404) 555-0142' },
  },
  {
    id: 'advising',
    title: 'Advising Hold',
    office: 'Graduate Advising, College of Computing',
    placed: '11/09/2026',
    reason: 'Pre-registration advising form not submitted',
    howToResolve:
      'Submit your course plan on the advising form. Graduate Advising reviews it and removes the hold, usually within 1 business day.',
    actionLabel: 'Complete advising form',
    contact: { email: 'grad-advising@example.edu', phone: '(404) 555-0188' },
  },
];

export type Eligibility =
  | { kind: 'eligible' }
  | {
      kind: 'not-eligible';
      reason: 'prerequisite' | 'restriction';
      summary: string;
      requirement: string;
      yourRecord: string;
      howToFix: string;
      overrideFrom: string;
      prerequisiteId?: string;
    };

export interface Course {
  id: string;
  code: string;
  title: string;
  section: string;
  crn: string;
  hours: number;
  seatsRemaining: number;
  capacity: number;
  waitlist?: { remaining: number; capacity: number };
  eligibility: Eligibility;
}

export const COURSES: Course[] = [
  {
    id: 'cs6101',
    code: 'CS 6101',
    title: 'Intro to Machine Learning',
    section: 'O01',
    crn: '20481',
    hours: 3,
    seatsRemaining: 12,
    capacity: 150,
    eligibility: { kind: 'eligible' },
  },
  {
    id: 'cs6202',
    code: 'CS 6202',
    title: 'Advanced Intelligent Systems',
    section: 'O01',
    crn: '20517',
    hours: 3,
    seatsRemaining: 8,
    capacity: 150,
    eligibility: {
      kind: 'not-eligible',
      reason: 'prerequisite',
      summary: 'Missing prerequisite CS 6101',
      requirement: 'CS 6101 Intro to Machine Learning, completed with a C or better.',
      yourRecord: 'No completed CS 6101 on your record.',
      howToFix:
        'Take CS 6101 first — it has seats this term. If you completed equivalent coursework elsewhere, request a prerequisite override from the instructor.',
      overrideFrom: 'the CS 6202 instructor',
      prerequisiteId: 'cs6101',
    },
  },
  {
    id: 'cs6303',
    code: 'CS 6303',
    title: 'Human-Computer Interaction',
    section: 'O01',
    crn: '20533',
    hours: 3,
    seatsRemaining: 0,
    capacity: 50,
    waitlist: { remaining: 26, capacity: 50 },
    eligibility: { kind: 'eligible' },
  },
  {
    id: 'cs6404',
    code: 'CS 6404',
    title: 'Data Visualization for Analytics',
    section: 'O01',
    crn: '20561',
    hours: 3,
    seatsRemaining: 40,
    capacity: 120,
    eligibility: {
      kind: 'not-eligible',
      reason: 'restriction',
      summary: 'Major restriction: MS Analytics students only',
      requirement: 'Open only to students in the MS Analytics program until 01/05/2027.',
      yourRecord: 'Your program is MS in Computer Science, Online.',
      howToFix:
        'Request a major restriction override from the School of Computational Science. Any seats left on 01/05/2027 open to all graduate students.',
      overrideFrom: 'the School of Computational Science',
    },
  },
];

export const courseById = (id: string): Course => {
  const course = COURSES.find((c) => c.id === id);
  if (!course) throw new Error(`Unknown course ${id}`);
  return course;
};

export const isFull = (course: Course) => course.seatsRemaining === 0;

export const waitlistPosition = (course: Course) => (course.waitlist ? course.waitlist.capacity - course.waitlist.remaining + 1 : 0);
