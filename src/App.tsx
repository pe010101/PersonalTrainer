import { useEffect, useMemo, useState } from 'react';
import { ApiRepository, DEFAULT_API_BASE } from './api';
import { Calendar } from './Calendar';
import { Dialog } from './Dialog';
import { StatisticsChart } from './StatisticsChart'
import { CustomerForm, TrainingForm } from './Forms';
import { activityTotals, customerName, downloadCsv, filterCustomers, formatDate, localDateTimeValue } from './domain';
import type { CalendarView, Customer, CustomerSort, DataStore, Repository, Training } from './types';

type Page = 'customers' | 'trainings' | 'calendar' | 'statistics';
type Modal =
  | { kind: 'customer'; customer?: Customer }
  | { kind: 'training'; customerId?: string }
  | { kind: 'deleteCustomer'; customer: Customer }
  | { kind: 'deleteTraining' | 'detail'; training: Training };
const pages: { id: Page; name: string; icon: string }[] = [
  { id: 'customers', name: 'Customers', icon: '◎' },
  { id: 'trainings', name: 'Trainings', icon: '↗' },
  { id: 'calendar', name: 'Calendar', icon: '▦' },
  { id: 'statistics', name: 'Statistics', icon: '▥' },
];
const pageInfo: Record<Page, { title: string; description: string }> = {
  customers: { title: 'The people you train', description: 'Contacts, plans and next steps — all in one place.' },
  trainings: { title: 'Every training counts', description: 'Plan sessions and link them to specific customers.' },
  calendar: {
    title: 'Your day, week and month',
    description: 'The schedule helps you see the workload and find free time.',
  },
  statistics: {
    title: 'Time invested in exercise',
    description: 'Total duration by activity for all saved trainings.',
  },
};
const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'Could not complete the action.';

export default function App({
  repository: provided,
  apiUrl = import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE,
}: {
  repository?: Repository;
  apiUrl?: string;
}) {
  const [page, setPage] = useState<Page>('customers');
  const [data, setData] = useState<DataStore>({ customers: [], trainings: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);
  const [modal, setModal] = useState<Modal | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<CustomerSort>('name');
  const [direction, setDirection] = useState<'asc' | 'desc'>('asc');
  const [trainingQuery, setTrainingQuery] = useState('');
  const [trainingSort, setTrainingSort] = useState('date-asc');
  const [anchor, setAnchor] = useState(new Date());
  const [calendarView, setCalendarView] = useState<CalendarView>('month');
  const repository = useMemo(() => provided ?? new ApiRepository(apiUrl), [provided, apiUrl]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setData({ customers: [], trainings: [] });
    repository
      .list(controller.signal)
      .then((next) => {
        if (!controller.signal.aborted) setData(next);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(errorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [repository, reload]);

  const customerMap = new Map(data.customers.map((customer) => [customer.id, customer]));
  const trainingCustomer = (training: Training): string => {
    const customer = customerMap.get(training.customerId ?? '');
    return customer ? customerName(customer) : (training.customerName ?? 'No customer');
  };
  const customers = filterCustomers(data.customers, query, sort, direction);
  const trainings = data.trainings
    .filter((training) =>
      `${training.activity} ${trainingCustomer(training)}`
        .toLocaleLowerCase()
        .includes(trainingQuery.trim().toLocaleLowerCase()),
    )
    .sort((a, b) =>
      trainingSort === 'date-desc'
        ? Date.parse(b.date) - Date.parse(a.date)
        : trainingSort === 'duration-desc'
          ? b.duration - a.duration
          : trainingSort === 'activity'
            ? a.activity.localeCompare(b.activity)
            : Date.parse(a.date) - Date.parse(b.date),
    );
  const totals = activityTotals(data.trainings);
  const totalMinutes = data.trainings.reduce((sum, training) => sum + training.duration, 0);
  const disabled = loading || busy;

  async function mutate(action: () => Promise<void>, success: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      setModal(null);
      setNotice(success);
      try {
        setData(await repository.list());
      } catch (error) {
        setError(`The action succeeded, but the list did not refresh: ${errorMessage(error)} Press “Refresh”.`);
      }
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const title =
    modal?.kind === 'customer'
      ? modal.customer
        ? 'Edit customer'
        : 'New customer'
      : modal?.kind === 'training'
        ? 'New training'
        : modal?.kind === 'deleteCustomer'
          ? 'Delete customer?'
          : modal?.kind === 'deleteTraining'
            ? 'Delete training?'
            : 'Training details';

  return (
    <>
      <div className="app-shell" inert={Boolean(modal)}>
        <header className="site-header">
          <a
            className="brand"
            href="#"
            onClick={(event) => {
              event.preventDefault();
              setPage('customers');
            }}
          >
            <span className="brand-mark" aria-hidden="true">
              pt<span>•</span>
            </span>
            <span>
              Personal Trainer<small>A space for progress</small>
            </span>
          </a>
          <div className="header-meta">
            <button
              className="button secondary small"
              onClick={() => setReload((value) => value + 1)}
              disabled={disabled}
            >
              Refresh
            </button>
          </div>
        </header>
        <nav className="page-nav" aria-label="App sections">
          {pages.map((item) => (
            <button
              key={item.id}
              aria-current={page === item.id ? 'page' : undefined}
              onClick={() => {
                setPage(item.id);
                setNotice('');
              }}
            >
              <span aria-hidden="true">{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>
        <main id="main-content">
          <div className="intro">
            <div>
              <p className="eyebrow">ORGANISED. CLEAR. ON PLAN.</p>
              <h1>{pageInfo[page].title}</h1>
              <p>{pageInfo[page].description}</p>
            </div>
            <div className="intro-emblem" aria-hidden="true">
              ↗
              <span>
                MOVE
                <br />
                FORWARD
              </span>
            </div>
          </div>
          {error && (
            <div className="message error" role="alert">
              <p>{error}</p>
              <button
                className="button secondary small"
                onClick={() => setReload((value) => value + 1)}
                disabled={disabled}
              >
                Reload
              </button>
            </div>
          )}
          {notice && (
            <div className="message success" role="status">
              {notice}
              <button className="icon-button" onClick={() => setNotice('')} aria-label="Hide notification">
                ×
              </button>
            </div>
          )}
          <section className="summary-grid" aria-label="Overview">
            <div className="summary-card">
              <span>Customers</span>
              <strong>
                {loading ? '…' : data.customers.length}
                <small> active</small>
              </strong>
            </div>
            <div className="summary-card">
              <span>Trainings</span>
              <strong>
                {loading ? '…' : data.trainings.length}
                <small> scheduled</small>
              </strong>
            </div>
            <div className="summary-card">
              <span>Total time</span>
              <strong>
                {loading ? '…' : totalMinutes}
                <small> minutes</small>
              </strong>
            </div>
            <div className="summary-card accent">
              <span>Activities</span>
              <strong>
                {loading ? '…' : totals.length}
                <small> tracked</small>
              </strong>
            </div>
          </section>
          {loading ? (
            <section className="panel empty-state" role="status">
              <span className="loading-dot" />
              Loading customers and trainings…
            </section>
          ) : (
            <>
              {page === 'customers' && (
                <section className="panel" aria-label="Customer list">
                  <div className="panel-heading">
                    <div>
                      <h2>
                        Customer base <span className="count-pill">{data.customers.length}</span>
                      </h2>
                      <p>From first meeting to the next training.</p>
                    </div>
                    <div className="actions">
                      <button
                        className="button secondary"
                        disabled={busy || !customers.length}
                        onClick={() => {
                          downloadCsv(data.customers);
                          setNotice(`CSV customers exported: ${data.customers.length}.`);
                        }}
                      >
                        ↓ Export CSV
                      </button>
                      <button className="button primary" disabled={busy} onClick={() => setModal({ kind: 'customer' })}>
                        + New customer
                      </button>
                    </div>
                  </div>
                  <div className="filter-bar">
                    <label className="search-field">
                      <span className="sr-only">Search customers</span>
                      <span aria-hidden="true">⌕</span>
                      <input
                        aria-label="Search customers"
                        type="search"
                        placeholder="Name, city, address or contact…"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                      />
                    </label>
                    <label className="sort-label">
                      Sort by
                      <select
                        aria-label="Sort customers"
                        value={sort}
                        onChange={(event) => setSort(event.target.value as CustomerSort)}
                      >
                        <option value="name">By name</option>
                        <option value="city">By city</option>
                        <option value="email">By email</option>
                      </select>
                    </label>
                    <button
                      className="button secondary sort-direction"
                      aria-label={direction === 'asc' ? 'Ascending: change' : 'Descending: change'}
                      onClick={() => setDirection(direction === 'asc' ? 'desc' : 'asc')}
                    >
                      {direction === 'asc' ? 'A → Z' : 'Z → A'}
                    </button>
                  </div>
                  {!customers.length ? (
                    <div className="empty-state">
                      <h3>{data.customers.length ? 'Nothing found' : 'No customers yet'}</h3>
                      <p>
                        {data.customers.length
                          ? 'Try another search or clear it.'
                          : 'Add your first customer to schedule a training.'}
                      </p>
                      {query && (
                        <button className="button secondary" onClick={() => setQuery('')}>
                          Clear search
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Customer</th>
                            <th>Contacts</th>
                            <th>Address</th>
                            <th>Trainings</th>
                            <th>
                              <span className="sr-only">Actions</span>
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {customers.map((customer) => (
                            <tr key={customer.id}>
                              <td>
                                <div className="person">
                                  <span className="avatar" aria-hidden="true">
                                    {customer.firstname.slice(0, 1)}
                                    {customer.lastname.slice(0, 1)}
                                  </span>
                                  <strong>{customerName(customer)}</strong>
                                </div>
                              </td>
                              <td>
                                <a href={`mailto:${customer.email}`}>{customer.email}</a>
                                <small>{customer.phone}</small>
                              </td>
                              <td>
                                {customer.city}
                                <small>
                                  {customer.streetaddress}, {customer.postcode}
                                </small>
                              </td>
                              <td>
                                <span className="count-pill">
                                  {data.trainings.filter((training) => training.customerId === customer.id).length}
                                </span>
                              </td>
                              <td>
                                <div className="row-actions">
                                  <button
                                    disabled={busy}
                                    className="text-button"
                                    aria-label={`Training for ${customerName(customer)}`}
                                    onClick={() => setModal({ kind: 'training', customerId: customer.id })}
                                  >
                                    + Session
                                  </button>
                                  <button
                                    disabled={busy}
                                    className="text-button"
                                    aria-label={`Edit ${customerName(customer)}`}
                                    onClick={() => setModal({ kind: 'customer', customer })}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    disabled={busy}
                                    className="text-button danger"
                                    aria-label={`Delete ${customerName(customer)}`}
                                    onClick={() => setModal({ kind: 'deleteCustomer', customer })}
                                  >
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <div className="panel-foot">
                    Showing {customers.length} of {data.customers.length}. CSV exports all customers.
                  </div>
                </section>
              )}
              {page === 'trainings' && (
                <section className="panel" aria-label="Training list">
                  <div className="panel-heading">
                    <div>
                      <h2>
                        Training plan <span className="count-pill">{data.trainings.length}</span>
                      </h2>
                      <p>Customer, activity and time of every session.</p>
                    </div>
                    <button
                      className="button primary"
                      disabled={busy || !data.customers.length}
                      onClick={() => setModal({ kind: 'training' })}
                    >
                      + New training
                    </button>
                  </div>
                  {!data.customers.length && <p className="form-note">Add a customer first to create a training.</p>}
                  <div className="filter-bar">
                    <label className="search-field">
                      <span className="sr-only">Search trainings</span>
                      <span aria-hidden="true">⌕</span>
                      <input
                        aria-label="Search trainings"
                        type="search"
                        placeholder="Activity or customer name…"
                        value={trainingQuery}
                        onChange={(event) => setTrainingQuery(event.target.value)}
                      />
                    </label>
                    <label className="sort-label">
                      Sort by
                      <select
                        aria-label="Sort trainings"
                        value={trainingSort}
                        onChange={(event) => setTrainingSort(event.target.value)}
                      >
                        <option value="date-asc">Date: oldest first</option>
                        <option value="date-desc">Date: newest first</option>
                        <option value="duration-desc">Duration: longest first</option>
                        <option value="activity">By activity</option>
                      </select>
                    </label>
                  </div>
                  {!trainings.length ? (
                    <div className="empty-state">
                      <h3>{data.trainings.length ? 'No trainings found' : 'The schedule is empty'}</h3>
                      <p>
                        {data.trainings.length
                          ? 'Change the search to see other sessions.'
                          : 'Add a session — it will also appear in the calendar.'}
                      </p>
                      {trainingQuery && (
                        <button className="button secondary" onClick={() => setTrainingQuery('')}>
                          Clear search
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Date and time</th>
                            <th>Activity</th>
                            <th>Customer</th>
                            <th>Duration</th>
                            <th>
                              <span className="sr-only">Actions</span>
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {trainings.map((training) => (
                            <tr key={training.id}>
                              <td>
                                <button
                                  className="text-button date-link"
                                  onClick={() => setModal({ kind: 'detail', training })}
                                >
                                  {formatDate(training.date)}
                                </button>
                              </td>
                              <td>
                                <span className="activity-tag">{training.activity}</span>
                              </td>
                              <td>{trainingCustomer(training)}</td>
                              <td>
                                <strong>{training.duration}</strong> min
                              </td>
                              <td>
                                <button
                                  className="text-button danger"
                                  disabled={busy}
                                  aria-label={`Delete training ${training.activity} for ${trainingCustomer(training)}`}
                                  onClick={() => setModal({ kind: 'deleteTraining', training })}
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <div className="panel-foot">
                    Showing {trainings.length} of {data.trainings.length}. Times are shown in the browser’s time zone.
                  </div>
                </section>
              )}
              {page === 'calendar' && (
                <>
                  <div className="section-actions">
                    <p>All sessions from the trainings list.</p>
                    <button
                      className="button primary"
                      disabled={busy || !data.customers.length}
                      onClick={() => setModal({ kind: 'training' })}
                    >
                      + New training
                    </button>
                  </div>
                  <Calendar
                    anchor={anchor}
                    view={calendarView}
                    customers={data.customers}
                    trainings={data.trainings}
                    onAnchor={setAnchor}
                    onView={setCalendarView}
                    onSelect={(training) => setModal({ kind: 'detail', training })}
                  />
                  {!data.trainings.length && (
                    <p className="form-note">No trainings in the calendar yet. Add the first one.</p>
                  )}
                </>
              )}
              {page === 'statistics' && (
                <section className="panel stats-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Minutes by activity</h2>
                      <p>Sum of durations, including past and future sessions.</p>
                    </div>
                    <span className="stat-total">
                      {Math.floor(totalMinutes / 60)} h {totalMinutes % 60} min
                    </span>
                  </div>
                  {totals.length ? (
                    <StatisticsChart totals={totals} />
                  ) : (
                    <div className="empty-state">
                      <h3>Statistics appear after the first session</h3>
                      <p>Add a training on the Trainings page.</p>
                    </div>
                  )}
                  <div className="panel-foot">
                    Total: {totalMinutes} minutes, {data.trainings.length} trainings.
                  </div>
                </section>
              )}
            </>
          )}
        </main>
        <footer className="site-footer">
          <p>
            Personal Trainer <span>·</span> Student React project
          </p>
          {repository.reset && (
            <button
              className="text-button"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    'Reset the database? All customers and trainings will be replaced with the original demo data.',
                  )
                )
                  void mutate(
                    () => repository.reset?.() ?? Promise.resolve(),
                    'Database reset to the original demo data.',
                  );
              }}
            >
              Reset database
            </button>
          )}
          <span>Plan. Move. Repeat.</span>
        </footer>
      </div>
      {modal && (
        <Dialog title={title} onClose={() => setModal(null)} busy={busy}>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          {modal.kind === 'customer' && (
            <CustomerForm
              initial={modal.customer}
              busy={busy}
              onCancel={() => setModal(null)}
              onSubmit={(input) =>
                void mutate(
                  () => repository.saveCustomer(input, modal.customer?.id),
                  modal.customer ? 'Customer details updated.' : 'Customer added.',
                )
              }
            />
          )}
          {modal.kind === 'training' && (
            <TrainingForm
              customers={data.customers}
              customerId={modal.customerId}
              defaultDate={localDateTimeValue(new Date())}
              busy={busy}
              onCancel={() => setModal(null)}
              onSubmit={(input) =>
                void mutate(() => repository.addTraining(input), 'Training added to the list and calendar.')
              }
            />
          )}
          {modal.kind === 'deleteCustomer' && (
            <>
              <p className="confirmation-copy">
                Customer <strong>{customerName(modal.customer)}</strong> will be deleted together with all related
                trainings ({data.trainings.filter((training) => training.customerId === modal.customer.id).length}).
                This cannot be undone.
              </p>
              <div className="dialog-actions">
                <button className="button secondary" disabled={busy} onClick={() => setModal(null)}>
                  Cancel
                </button>
                <button
                  className="button destructive"
                  disabled={busy}
                  onClick={() =>
                    void mutate(
                      () => repository.deleteCustomer(modal.customer.id),
                      'Customer and their trainings deleted.',
                    )
                  }
                >
                  {busy ? 'Deleting…' : 'Delete customer and trainings'}
                </button>
              </div>
            </>
          )}
          {modal.kind === 'deleteTraining' && (
            <>
              <p className="confirmation-copy">
                Delete <strong>{modal.training.activity}</strong> for {trainingCustomer(modal.training)},{' '}
                {formatDate(modal.training.date)}? This cannot be undone.
              </p>
              <div className="dialog-actions">
                <button className="button secondary" disabled={busy} onClick={() => setModal(null)}>
                  Cancel
                </button>
                <button
                  className="button destructive"
                  disabled={busy}
                  onClick={() => void mutate(() => repository.deleteTraining(modal.training.id), 'Training deleted.')}
                >
                  {busy ? 'Deleting…' : 'Delete training'}
                </button>
              </div>
            </>
          )}
          {modal.kind === 'detail' && (
            <>
              <dl className="training-details">
                <div>
                  <dt>Activity</dt>
                  <dd>{modal.training.activity}</dd>
                </div>
                <div>
                  <dt>Customer</dt>
                  <dd>{trainingCustomer(modal.training)}</dd>
                </div>
                <div>
                  <dt>Date and time</dt>
                  <dd>{formatDate(modal.training.date)}</dd>
                </div>
                <div>
                  <dt>Duration</dt>
                  <dd>{modal.training.duration} minutes</dd>
                </div>
              </dl>
              <p className="form-note">Times are in the browser’s time zone.</p>
              <div className="dialog-actions">
                <button className="button secondary" onClick={() => setModal(null)}>
                  Close
                </button>
                <button
                  className="button destructive"
                  disabled={busy}
                  onClick={() => setModal({ kind: 'deleteTraining', training: modal.training })}
                >
                  Delete training
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
