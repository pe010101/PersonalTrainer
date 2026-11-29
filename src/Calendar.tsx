import { calendarDays, customerName, dateKey, formatDay, formatTime } from './domain';
import type { CalendarView, Customer, Training } from './types';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function Calendar({
  anchor,
  view,
  customers,
  trainings,
  onAnchor,
  onView,
  onSelect,
}: {
  anchor: Date;
  view: CalendarView;
  customers: Customer[];
  trainings: Training[];
  onAnchor: (date: Date) => void;
  onView: (view: CalendarView) => void;
  onSelect: (training: Training) => void;
}) {
  const days = calendarDays(anchor, view);
  const label =
    view === 'month'
      ? new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(anchor)
      : view === 'week'
        ? `${formatDay(days[0])} — ${formatDay(days[6])}`
        : `${weekdays[(days[0].getDay() + 6) % 7]} ${formatDay(days[0])}`;
  const customerMap = new Map(customers.map((customer) => [customer.id, customerName(customer)]));
  function move(direction: number) {
    if (view === 'month') onAnchor(new Date(anchor.getFullYear(), anchor.getMonth() + direction, 1));
    else
      onAnchor(
        new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + direction * (view === 'week' ? 7 : 1)),
      );
  }
  return (
    <section className="panel calendar-panel" aria-label="Training calendar">
      <div className="calendar-toolbar">
        <div className="calendar-pagination">
          <button className="icon-button" onClick={() => move(-1)} aria-label="Previous period">
            ‹
          </button>
          <h2 aria-live="polite">{label}</h2>
          <button className="icon-button" onClick={() => move(1)} aria-label="Next period">
            ›
          </button>
          <button className="button secondary small" onClick={() => onAnchor(new Date())}>
            Today
          </button>
        </div>
        <div className="segments" role="group" aria-label="Calendar view">
          <button aria-pressed={view === 'month'} onClick={() => onView('month')}>
            Month
          </button>
          <button aria-pressed={view === 'week'} onClick={() => onView('week')}>
            Week
          </button>
          <button aria-pressed={view === 'day'} onClick={() => onView('day')}>
            Day
          </button>
        </div>
      </div>
      <p className="calendar-note">Browser local time · click a training to see its details</p>
      <div className="calendar-scroll" tabIndex={0} aria-label="Scrollable calendar grid">
        <div className={`calendar-grid ${view}`}>
          {(view === 'day' ? [weekdays[(days[0].getDay() + 6) % 7]] : weekdays).map((day) => (
            <div className="weekday" key={day}>
              {day}
            </div>
          ))}
          {days.map((day) => {
            const key = dateKey(day);
            const events = trainings
              .filter((training) => dateKey(new Date(training.date)) === key)
              .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
            return (
              <div
                className={`calendar-day ${day.getMonth() !== anchor.getMonth() && view === 'month' ? 'outside' : ''} ${key === dateKey(new Date()) ? 'today' : ''}`}
                key={key}
                aria-label={day.toLocaleDateString('en-GB', { dateStyle: 'full' })}
              >
                <span className="day-number">{day.getDate()}</span>
                {events.map((training) => {
                  const name = customerMap.get(training.customerId ?? '') ?? training.customerName ?? 'No customer';
                  const time = formatTime(new Date(training.date));
                  return (
                    <button
                      className="calendar-event"
                      key={training.id}
                      onClick={() => onSelect(training)}
                      aria-label={`${training.activity}, ${name}, ${formatDay(day)} ${time}`}
                    >
                      <span>
                        <b>{time}</b> · {training.duration} min
                      </span>
                      <strong>{training.activity}</strong>
                      <small>{name}</small>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
