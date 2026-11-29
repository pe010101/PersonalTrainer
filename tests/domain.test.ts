import { describe, expect, it } from 'vitest';
import {
  activityTotals,
  calendarDays,
  csvCell,
  customersCsv,
  filterCustomers,
  localDateTimeToIso,
  validateCustomer,
  validateTraining,
  validTrainingDate,
} from '../src/domain';
import { createSeed } from '../src/demo';

describe('user input validation', () => {
  it('validates all customer fields, email and spaces', () => {
    const customer = createSeed().customers[0];
    expect(validateCustomer(customer)).toEqual({});
    expect(validateCustomer({ ...customer, firstname: '  ', email: 'wrong' })).toEqual({
      firstname: 'This field is required.',
      email: 'Enter a valid email address.',
    });
  });
  it('rejects an unknown customer and a negative duration', () => {
    expect(
      validateTraining({ customerId: 'missing', activity: '', duration: -5, date: 'bad' }, createSeed().customers),
    ).toHaveProperty('customerId');
    expect(
      validateTraining(
        { customerId: 'c1', activity: 'Yoga', duration: 0.5, date: '2026-10-05T10:00:00Z' },
        createSeed().customers,
      ),
    ).toHaveProperty('duration');
    expect(
      validateTraining(
        { customerId: 'c1', activity: 'Yoga', duration: 60, date: '2026-10-05T10:00:00Z' },
        createSeed().customers,
      ),
    ).toEqual({});
  });
  it('converts a local date to ISO while keeping the local hours', () => {
    const iso = localDateTimeToIso('2026-10-05T09:30');
    const date = new Date(iso);
    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes()]).toEqual([
      2026, 9, 5, 9, 30,
    ]);
  });
  it.each(['', '2026-02-30T12:00', '2026-13-01T09:00', '2026-10-05T25:00'])('rejects invalid date %s', (value) => {
    expect(() => localDateTimeToIso(value)).toThrow();
  });
  it('does not roll 30 February over and handles leap years', () => {
    expect(validTrainingDate('2026-02-30T12:00:00Z')).toBe(false);
    expect(validTrainingDate('2026-02-29T12:00:00Z')).toBe(false);
    expect(validTrainingDate('2028-02-29T12:00:00+02:00')).toBe(true);
  });
});

describe('search, calendar and statistics', () => {
  it('searches case-insensitively and sorts without changing the source', () => {
    const customers = createSeed().customers;
    const before = customers.map((customer) => customer.id);
    expect(filterCustomers(customers, 'ALINA', 'name', 'asc')).toHaveLength(1);
    expect(filterCustomers(customers, 'helsinki', 'city', 'asc')).toHaveLength(2);
    expect(customers.map((customer) => customer.id)).toEqual(before);
  });
  it('returns a 42-day month starting on Monday and crossing the year', () => {
    const days = calendarDays(new Date(2026, 0, 1), 'month');
    expect(days).toHaveLength(42);
    expect(days[0].getDay()).toBe(1);
    expect(days[0].getFullYear()).toBe(2025);
    expect(new Set(days.map((day) => day.toDateString())).size).toBe(42);
  });
  it('returns the seven days of the current week for a Sunday', () => {
    const days = calendarDays(new Date(2026, 9, 11), 'week');
    expect(days).toHaveLength(7);
    expect(days[0].getDate()).toBe(5);
    expect(days[6].getDate()).toBe(11);
  });
  it('sums minutes per activity; an empty set gives an empty list', () => {
    const seed = createSeed();
    const totals = activityTotals(seed.trainings);
    expect(totals.reduce((sum, total) => sum + total.minutes, 0)).toBe(
      seed.trainings.reduce((sum, training) => sum + training.duration, 0),
    );
    expect(totals.find((item) => item.activity === 'Strength training')).toMatchObject({ minutes: 120, sessions: 2 });
    expect(activityTotals([])).toEqual([]);
  });
});

describe('CSV', () => {
  it('escapes quotes, separators and line breaks', () => {
    expect(csvCell('A,"B"\nC')).toBe('"A,""B""\nC"');
  });
  it.each(['=1+1', '+SUM(A1)', '-2+3', '@cmd', '  =1', '\tcmd'])('does not let a formula run: %s', (value) => {
    expect(csvCell(value)).toMatch(/^"'/);
  });
  it('adds a UTF-8 BOM, headers and all contacts', () => {
    const csv = customersCsv(createSeed().customers);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"Email"');
    expect(csv).toContain('alina@example.test');
    expect(csv.split('\r\n')).toHaveLength(5);
  });
});
