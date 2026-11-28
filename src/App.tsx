import { useEffect, useReducer, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  COURSES,
  HOLDS,
  MAX_HOURS,
  REGISTRATION_DEADLINE,
  STUDENT,
  TERM,
  courseById,
  isFull,
  waitlistPosition,
  type Course,
  type Hold,
  type HoldId,
} from './data';
import { initialState, reducer, registeredHours, unresolvedHolds, type State } from './state';

const FINANCIAL_PROCESSING_MS = 2000;
const ADVISING_REVIEW_MS = 5000;

type ModalState =
  | { type: 'register' | 'waitlist' | 'drop'; courseId: string }
  | { type: 'pay' }
  | { type: 'advising' }
  | { type: 'override'; courseId: string };

type Tone = 'red' | 'amber' | 'blue' | 'green' | 'gray';

function Chip({ tone, icon, children }: { tone: Tone; icon: string; children: ReactNode }) {
  return (
    <span className={`chip chip-${tone}`}>
      <span aria-hidden="true">{icon}</span> {children}
    </span>
  );
}

function Modal({ title, onClose, children, actions }: { title: string; onClose: () => void; children: ReactNode; actions: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="modal-header">
        <h2 id="modal-title">{title}</h2>
      </div>
      <div className="modal-body">{children}</div>
      <div className="modal-actions">{actions}</div>
    </dialog>
  );
}

function CourseBox({ course }: { course: Course }) {
  return (
    <div className="modal-box">
      <p>{course.title}</p>
      <p>
        {course.code} · Section {course.section} · CRN {course.crn} · {course.hours} hours
      </p>
      <p>{TERM} · Online</p>
    </div>
  );
}

const HOLD_STATUS: Record<HoldId, Record<Exclude<State['holds'][HoldId], 'blocking'>, { chip: string; text: string }>> = {
  financial: {
    processing: { chip: 'Processing payment', text: 'Payment processing… The hold is removed as soon as the payment clears.' },
    pending: { chip: 'Processing payment', text: 'Payment processing…' },
    resolved: { chip: 'Resolved', text: 'Payment received. Hold removed — nothing else to do.' },
  },
  advising: {
    processing: { chip: 'Waiting on Graduate Advising', text: 'Form submitted.' },
    pending: {
      chip: 'Waiting on Graduate Advising',
      text: "Form submitted. Graduate Advising is reviewing it (usually within 1 business day; in this demo, about 5 seconds). You don't need to do anything else.",
    },
    resolved: { chip: 'Resolved', text: 'Graduate Advising approved your form. Hold removed — nothing else to do.' },
  },
};

function HoldCard({ hold, status, onAction }: { hold: Hold; status: State['holds'][HoldId]; onAction: () => void }) {
  const resolved = status === 'resolved';
  return (
    <article className={`hold-card hold-${status}`}>
      <div className="hold-main">
        <h3>
          {hold.title}{' '}
          {status === 'blocking' ? (
            <Chip tone="red" icon="✕">
              Blocks registration
            </Chip>
          ) : resolved ? (
            <Chip tone="green" icon="✓">
              Resolved
            </Chip>
          ) : (
            <Chip tone="blue" icon="⧗">
              {HOLD_STATUS[hold.id][status].chip}
            </Chip>
          )}
        </h3>
        {status === 'blocking' ? (
          <>
            <p>{hold.reason}</p>
            <p className="muted">{hold.howToResolve}</p>
          </>
        ) : (
          <p className={`status-text ${resolved ? 'text-green' : 'text-blue'}`} role="status">
            {HOLD_STATUS[hold.id][status].text}
          </p>
        )}
        {!resolved && (
          <p className="contact">
            Handled by {hold.office} · <a href={`mailto:${hold.contact.email}`}>{hold.contact.email}</a> · {hold.contact.phone}
          </p>
        )}
      </div>
      {status === 'blocking' && (
        <div className="hold-actions">
          <button className="btn btn-primary" onClick={onAction}>
            {hold.actionLabel}
          </button>
        </div>
      )}
    </article>
  );
}

function HoldsPanel({
  state,
  headingRef,
  onAction,
}: {
  state: State;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onAction: (id: HoldId) => void;
}) {
  const open = unresolvedHolds(state);
  const waiting = open.filter((h) => state.holds[h.id] !== 'blocking').length;
  const [showResolved, setShowResolved] = useState(false);
  const allResolved = open.length === 0;
  return (
    <section className="panel" aria-labelledby="holds-heading">
      <div className="panel-header">
        <h2 id="holds-heading" ref={headingRef} tabIndex={-1}>
          Before you register
        </h2>
      </div>
      <div className="panel-body">
        {allResolved ? (
          <div className="banner banner-green">
            <span>
              <span aria-hidden="true">✓</span> No holds. Nothing is stopping you from registering for {TERM}.
            </span>
            <button
              className="btn btn-link btn-inline banner-action"
              aria-expanded={showResolved}
              aria-controls="resolved-holds"
              onClick={() => setShowResolved((v) => !v)}
            >
              {showResolved ? 'Hide resolved holds' : 'Show resolved holds'}
            </button>
          </div>
        ) : (
          <div className="banner banner-red">
            <span aria-hidden="true">!</span>
            <span>
              {open.length} hold{open.length === 1 ? '' : 's'} prevent{open.length === 1 ? 's' : ''} registration
              {waiting > 0 && ` (${waiting} in progress)`}. Resolve {open.length === 1 ? 'it' : 'them'} by {REGISTRATION_DEADLINE}.
            </span>
          </div>
        )}
        {(!allResolved || showResolved) && (
          <div id="resolved-holds" className="hold-list">
            {HOLDS.map((hold) => (
              <HoldCard key={hold.id} hold={hold} status={state.holds[hold.id]} onAction={() => onAction(hold.id)} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function EligibilityCell({ course, state }: { course: Course; state: State }) {
  const enrollment = state.enrollments[course.id];
  const e = course.eligibility;
  if (enrollment === 'registered')
    return (
      <Chip tone="green" icon="✓">
        Registered
      </Chip>
    );
  if (enrollment === 'waitlisted') {
    return (
      <>
        <Chip tone="amber" icon="⧗">
          Waitlisted #{waitlistPosition(course)}
        </Chip>
        <p className="cell-note">You'll get an email if a seat opens.</p>
      </>
    );
  }
  if (e.kind === 'not-eligible') {
    if (state.overrides[course.id]) {
      return (
        <>
          <Chip tone="blue" icon="⧗">
            Override requested
          </Chip>
          <p className="cell-note">Waiting on {e.overrideFrom}</p>
        </>
      );
    }
    return (
      <>
        <Chip tone="red" icon="✕">
          Not eligible
        </Chip>
        <p className="cell-note">{e.summary}</p>
      </>
    );
  }
  return (
    <Chip tone="green" icon="✓">
      Eligible
    </Chip>
  );
}

function CourseRows({
  course,
  state,
  expanded,
  highlighted,
  onToggleDetails,
  onOpenModal,
  onGoToHolds,
  onShowCourse,
}: {
  course: Course;
  state: State;
  expanded: boolean;
  highlighted: boolean;
  onToggleDetails: () => void;
  onOpenModal: (m: ModalState) => void;
  onGoToHolds: () => void;
  onShowCourse: (id: string) => void;
}) {
  const e = course.eligibility;
  const enrollment = state.enrollments[course.id];
  const detailsId = `details-${course.id}`;
  const full = isFull(course);

  let action: ReactNode;
  if (enrollment) {
    action = (
      <button className="btn btn-secondary btn-drop" onClick={() => onOpenModal({ type: 'drop', courseId: course.id })}>
        {enrollment === 'registered' ? 'Drop' : 'Leave waitlist'}
      </button>
    );
  } else if (e.kind === 'not-eligible') {
    action = (
      <button className="btn btn-outline" aria-expanded={expanded} aria-controls={detailsId} onClick={onToggleDetails}>
        {expanded ? 'Hide' : state.overrides[course.id] ? 'View request' : 'How to fix'}
      </button>
    );
  } else if (unresolvedHolds(state).length > 0) {
    action = (
      <button className="btn btn-outline" onClick={onGoToHolds}>
        Resolve holds first
      </button>
    );
  } else {
    action = (
      <button className="btn btn-primary" onClick={() => onOpenModal({ type: full ? 'waitlist' : 'register', courseId: course.id })}>
        {full ? 'Join waitlist' : 'Register'}
      </button>
    );
  }

  const prereq = e.kind === 'not-eligible' && e.prerequisiteId ? courseById(e.prerequisiteId) : null;

  return (
    <>
      <tr id={`row-${course.id}`} className={highlighted ? 'row-highlight' : undefined}>
        <td>
          <span className="course-title">{course.title}</span>
          <span className="course-code">
            {course.code} · {course.section}
          </span>
        </td>
        <td>{course.crn}</td>
        <td>{course.hours}</td>
        <td>
          {full ? (
            <>
              <b className="text-red">FULL</b> · {course.waitlist?.remaining} of {course.waitlist?.capacity} waitlist seats remain
            </>
          ) : (
            `${course.seatsRemaining} of ${course.capacity} seats remain`
          )}
        </td>
        <td>
          <EligibilityCell course={course} state={state} />
        </td>
        <td>{action}</td>
      </tr>
      {e.kind === 'not-eligible' && expanded && (
        <tr id={detailsId} className="details-row">
          <td colSpan={6}>
            <dl className="details">
              <dt>What's required</dt>
              <dd>{e.requirement}</dd>
              <dt>Your record</dt>
              <dd>{e.yourRecord}</dd>
              <dt>How to fix</dt>
              <dd>{e.howToFix}</dd>
            </dl>
            <div className="details-actions">
              {prereq && state.enrollments[prereq.id] !== 'registered' && (
                <button className="btn btn-outline" onClick={() => onShowCourse(prereq.id)}>
                  Show {prereq.code} in results
                </button>
              )}
              {state.overrides[course.id] ? (
                <span className="text-blue">
                  ⧗ Override requested — waiting on {e.overrideFrom}. You'll get an email when they respond.
                </span>
              ) : (
                <button className="btn btn-primary" onClick={() => onOpenModal({ type: 'override', courseId: course.id })}>
                  Request {e.reason === 'prerequisite' ? 'prerequisite' : 'major restriction'} override
                </button>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function Summary({ state, onDrop }: { state: State; onDrop: (id: string) => void }) {
  const enrolled = COURSES.filter((c) => state.enrollments[c.id]);
  const waitlisted = enrolled.filter((c) => state.enrollments[c.id] === 'waitlisted').length;
  return (
    <section className="panel" aria-labelledby="summary-heading">
      <div className="panel-header">
        <h2 id="summary-heading">Summary</h2>
      </div>
      {enrolled.length === 0 ? (
        <p className="empty">No classes registered or waitlisted yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Details</th>
                <th>Hours</th>
                <th>CRN</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {enrolled.map((c) => (
                <tr key={c.id}>
                  <td>{c.title}</td>
                  <td>
                    {c.code} · {c.section}
                  </td>
                  <td>{c.hours}</td>
                  <td>{c.crn}</td>
                  <td>
                    {state.enrollments[c.id] === 'registered' ? (
                      <Chip tone="green" icon="✓">
                        Registered
                      </Chip>
                    ) : (
                      <Chip tone="amber" icon="⧗">
                        Waitlisted #{waitlistPosition(c)}
                      </Chip>
                    )}
                  </td>
                  <td>
                    <button className="btn btn-secondary btn-drop" onClick={() => onDrop(c.id)}>
                      {state.enrollments[c.id] === 'registered' ? 'Drop' : 'Leave waitlist'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="summary-footer">
        <span>
          <b>Total hours</b> | Registered: <b>{registeredHours(state)}</b> of {MAX_HOURS} (maximum) | Waitlisted: <b>{waitlisted}</b>
        </span>
      </div>
    </section>
  );
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [highlight, setHighlight] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const holdsHeading = useRef<HTMLHeadingElement>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const announce = (message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 4500);
  };

  useEffect(() => {
    if (state.holds.financial !== 'processing') return;
    const t = window.setTimeout(() => {
      dispatch({ type: 'resolveHold', id: 'financial' });
      announce('Payment received. Financial hold removed.');
    }, FINANCIAL_PROCESSING_MS);
    return () => window.clearTimeout(t);
  }, [state.holds.financial]);

  useEffect(() => {
    if (state.holds.advising !== 'pending') return;
    const t = window.setTimeout(() => {
      dispatch({ type: 'resolveHold', id: 'advising' });
      announce('Graduate Advising approved your form. Advising hold removed.');
    }, ADVISING_REVIEW_MS);
    return () => window.clearTimeout(t);
  }, [state.holds.advising]);

  const closeModal = () => setModal(null);

  const goToHolds = () => {
    holdsHeading.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    holdsHeading.current?.focus({ preventScroll: true });
  };

  const showCourse = (id: string) => {
    const row = document.getElementById(`row-${id}`);
    row?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlight(id);
    window.setTimeout(() => setHighlight(null), 2500);
  };

  const renderModal = () => {
    if (!modal) return null;
    switch (modal.type) {
      case 'register':
      case 'waitlist':
      case 'drop': {
        const c = courseById(modal.courseId);
        const enrollment = state.enrollments[c.id];
        const config = {
          register: {
            title: 'Confirm registration',
            intro: "You're eligible for this section.",
            note: "Selecting Confirm registers you immediately. Unlike Add, there's no Pending status or separate Submit step.",
            confirm: 'Confirm registration',
            done: `Registered for ${c.code} ${c.title}.`,
            run: () => dispatch({ type: 'register', courseId: c.id }),
          },
          waitlist: {
            title: 'Join waitlist',
            intro: `This class is full. You'll be #${waitlistPosition(c)} on the waitlist.`,
            note: "If a seat opens, you'll get an email and 24 hours to register. Waitlisted classes don't count toward your hours.",
            confirm: 'Join waitlist',
            done: `Joined the ${c.code} waitlist at #${waitlistPosition(c)}.`,
            run: () => dispatch({ type: 'joinWaitlist', courseId: c.id }),
          },
          drop: {
            title: enrollment === 'waitlisted' ? 'Leave waitlist' : 'Drop class',
            intro:
              enrollment === 'waitlisted'
                ? `You're #${waitlistPosition(c)} on the waitlist for this class.`
                : "You're registered for this class.",
            note:
              enrollment === 'waitlisted'
                ? 'You will lose your place on the waitlist.'
                : 'Your seat goes to the next student on the waitlist. You can register again if seats remain.',
            confirm: enrollment === 'waitlisted' ? 'Leave waitlist' : 'Drop class',
            done: enrollment === 'waitlisted' ? `Left the ${c.code} waitlist.` : `Dropped ${c.code}.`,
            run: () => dispatch({ type: 'drop', courseId: c.id }),
          },
        }[modal.type];
        return (
          <Modal
            title={config.title}
            onClose={closeModal}
            actions={
              <>
                <button className="btn btn-outline" onClick={closeModal}>
                  Cancel
                </button>
                <button
                  className={`btn ${modal.type === 'drop' ? 'btn-danger' : 'btn-primary'}`}
                  autoFocus
                  onClick={() => {
                    config.run();
                    closeModal();
                    announce(config.done);
                  }}
                >
                  {config.confirm}
                </button>
              </>
            }
          >
            <p>{config.intro}</p>
            <CourseBox course={c} />
            <p className="modal-note">{config.note}</p>
          </Modal>
        );
      }
      case 'pay':
        return (
          <PaymentModal
            onClose={closeModal}
            onPay={() => {
              dispatch({ type: 'payBalance' });
              closeModal();
              announce('Payment submitted. Processing…');
            }}
          />
        );
      case 'advising':
        return (
          <AdvisingModal
            onClose={closeModal}
            onSubmit={() => {
              dispatch({ type: 'submitAdvisingForm' });
              closeModal();
              announce('Advising form submitted. Waiting on Graduate Advising.');
            }}
          />
        );
      case 'override': {
        const c = courseById(modal.courseId);
        return (
          <OverrideModal
            course={c}
            onClose={closeModal}
            onSubmit={() => {
              dispatch({ type: 'requestOverride', courseId: c.id });
              closeModal();
              announce(`Override request for ${c.code} sent.`);
            }}
          />
        );
      }
    }
  };

  return (
    <>
      <header className="gt-header">
        <span className="gt-brand">
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
            <rect x="1" y="1" width="9" height="9" rx="1" />
            <rect x="12" y="1" width="9" height="9" rx="1" />
            <rect x="1" y="12" width="9" height="9" rx="1" />
            <rect x="12" y="12" width="9" height="9" rx="1" />
          </svg>
          Georgia Tech
        </span>
        <span className="gt-user">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.3 7.3 0 0 0-1.7-1L15 3.3h-4l-.4 2.6a7.3 7.3 0 0 0-1.7 1l-2.5-1-2 3.5L6.5 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.3 7.3 0 0 0 1.7 1l.4 2.6h4l.4-2.6a7.3 7.3 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"
              transform="translate(-1 0)"
            />
          </svg>
          <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" className="gt-avatar">
            <circle cx="15" cy="15" r="15" />
            <circle cx="15" cy="12" r="5" className="gt-avatar-fg" />
            <path d="M6.5 24a9 9 0 0 1 17 0" className="gt-avatar-fg" />
          </svg>
          {STUDENT.name}
        </span>
      </header>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <span className="crumb">Student</span>
        <span className="crumb">Registration</span>
        <span className="crumb">Select a Term</span>
        <span aria-current="page">Register for Classes</span>
      </nav>
      <div className="title-bar">
        <h1>Register for Classes</h1>
        <p className="title-context">
          {TERM} · {STUDENT.program} · Time ticket {STUDENT.timeTicket.toLowerCase()}
        </p>
      </div>
      <div className="tabs" role="tablist" aria-label="Registration views">
        <span role="tab" aria-selected="true" className="tab tab-active">
          Find Classes
        </span>
        {['Enter CRNs', 'Plans', 'Schedule and Options'].map((name) => (
          <span key={name} role="tab" aria-selected="false" aria-disabled="true" className="tab" title="Not included in this prototype">
            {name}
          </span>
        ))}
      </div>
      <div className="workspace">
        <main className="page">
          <HoldsPanel
            state={state}
            headingRef={holdsHeading}
            onAction={(id) => setModal({ type: id === 'financial' ? 'pay' : 'advising' })}
          />

          <section className="panel" aria-labelledby="results-heading">
            <div className="panel-header">
              <h2 id="results-heading">
                Search results <span className="heading-note">{COURSES.length} classes · Computer Science · OMSCS</span>
              </h2>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>CRN</th>
                    <th>Hours</th>
                    <th>Status</th>
                    <th>Your eligibility</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {COURSES.map((course) => (
                    <CourseRows
                      key={course.id}
                      course={course}
                      state={state}
                      expanded={!!expanded[course.id]}
                      highlighted={highlight === course.id}
                      onToggleDetails={() => setExpanded((x) => ({ ...x, [course.id]: !x[course.id] }))}
                      onOpenModal={setModal}
                      onGoToHolds={goToHolds}
                      onShowCourse={showCourse}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <Summary state={state} onDrop={(id) => setModal({ type: 'drop', courseId: id })} />
        </main>
      </div>
      {renderModal()}
      <button
        className="demo-reset"
        title="Prototype control: restore the starting state"
        onClick={() => {
          dispatch({ type: 'reset' });
          setExpanded({});
          setModal(null);
          announce('Demo reset.');
        }}
      >
        ↺ Reset demo
      </button>
      <div className={`toast ${toast ? 'toast-visible' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>
    </>
  );
}

function PaymentModal({ onClose, onPay }: { onClose: () => void; onPay: () => void }) {
  const [method, setMethod] = useState('card');
  return (
    <Modal
      title="Pay your balance"
      onClose={onClose}
      actions={
        <>
          <button className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" autoFocus onClick={onPay}>
            Pay $245.00
          </button>
        </>
      }
    >
      <p>Your full balance will be paid to the Bursar's Office.</p>
      <div className="modal-box">
        <p>Financial Hold · Bursar's Office</p>
        <p>Amount due: $245.00</p>
      </div>
      <fieldset className="radio-group">
        <legend>Payment method</legend>
        <label>
          <input type="radio" name="method" checked={method === 'card'} onChange={() => setMethod('card')} /> Saved card ending 4242
        </label>
        <label>
          <input type="radio" name="method" checked={method === 'bank'} onChange={() => setMethod('bank')} /> Bank account ending 6789
        </label>
      </fieldset>
      <p className="modal-note">Online payments remove the financial hold as soon as they clear. Demo only — no real payment is made.</p>
    </Modal>
  );
}

function AdvisingModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: () => void }) {
  const [plan, setPlan] = useState('CS 6101 Intro to Machine Learning\nCS 6303 Human-Computer Interaction');
  const [confirmed, setConfirmed] = useState(false);
  return (
    <Modal
      title="Pre-registration advising form"
      onClose={onClose}
      actions={
        <>
          <button className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={!confirmed} onClick={onSubmit}>
            Submit to Graduate Advising
          </button>
        </>
      }
    >
      <p className="modal-note">Graduate Advising reviews your plan and removes the advising hold, usually within 1 business day.</p>
      <label className="field">
        Classes you plan to take in {TERM}
        <textarea rows={3} value={plan} onChange={(e) => setPlan(e.target.value)} />
      </label>
      <label className="checkbox">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> I reviewed this plan against my
        degree requirements or with my advisor.
      </label>
    </Modal>
  );
}

function OverrideModal({ course, onClose, onSubmit }: { course: Course; onClose: () => void; onSubmit: () => void }) {
  const [note, setNote] = useState('');
  if (course.eligibility.kind !== 'not-eligible') return null;
  const e = course.eligibility;
  return (
    <Modal
      title={`Request ${e.reason === 'prerequisite' ? 'prerequisite' : 'major restriction'} override`}
      onClose={onClose}
      actions={
        <>
          <button className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" autoFocus onClick={onSubmit}>
            Send request
          </button>
        </>
      }
    >
      <p>{e.summary}.</p>
      <CourseBox course={course} />
      <p className="modal-note">
        This sends a request to {e.overrideFrom} through OSCAR. You'll get an email when they respond, usually within 2–3 business days. You
        can't register until the override is approved.
      </p>
      <label className="field">
        Why should you be allowed to register? (optional)
        <textarea
          rows={3}
          value={note}
          onChange={(ev) => setNote(ev.target.value)}
          placeholder="e.g. I completed an equivalent course at another university."
        />
      </label>
    </Modal>
  );
}
