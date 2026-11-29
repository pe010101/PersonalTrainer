import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { DemoRepository, createSeed } from '../src/demo';

// Most tests use the local demo data instead of the real REST API.
const demo = () => new DemoRepository(localStorage);
import type { Repository } from '../src/types';

describe('Personal Trainer interface', () => {
  it('shows customers, search and an empty result without network access', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch');
    render(<App repository={demo()} />);
    expect(await screen.findByText('Alina Moore')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Search customers'), { target: { value: 'unknown' } });
    expect(screen.getByText('Nothing found')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByText('Sofia Kim')).toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
    fetcher.mockRestore();
  });
  it('validates the form and creates, edits and deletes a customer', async () => {
    render(<App repository={demo()} />);
    await screen.findByText('Alina Moore');
    fireEvent.click(screen.getByRole('button', { name: '+ New customer' }));
    expect(screen.getByLabelText('First name')).toHaveFocus();
    fireEvent.submit(screen.getByRole('form', { name: 'Customer form' }));
    expect(screen.getAllByText('This field is required.')).toHaveLength(7);
    const fields = {
      'First name': 'Test',
      'Last name': 'Student',
      Email: 'student@example.test',
      Phone: '+358 401234567',
      'Street address': 'Test street 1',
      Postcode: '00100',
      City: 'Turku',
    };
    for (const [label, value] of Object.entries(fields))
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fireEvent.submit(screen.getByRole('form', { name: 'Customer form' }));
    await screen.findByText('Test Student');
    fireEvent.click(screen.getByRole('button', { name: 'Edit Test Student' }));
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Tampere' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Customer form' }));
    await screen.findByText('Tampere');
    fireEvent.click(screen.getByRole('button', { name: 'Delete Test Student' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete customer and trainings' }));
    await waitFor(() => expect(screen.queryByText('Test Student')).not.toBeInTheDocument());
  });
  it('creates a session, shows it in the calendar and deletes it from the card', async () => {
    render(<App repository={demo()} />);
    await screen.findByText('Alina Moore');
    fireEvent.click(screen.getByRole('button', { name: 'Training for Alina Moore' }));
    expect(screen.getByLabelText('Customer')).toHaveValue('c1');
    fireEvent.change(screen.getByLabelText('Activity'), { target: { value: 'Calendar check' } });
    fireEvent.change(screen.getByLabelText('Duration, min'), { target: { value: '35' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Training form' }));
    await screen.findByText('Training added to the list and calendar.');
    fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
    const event = screen.getByRole('button', { name: /Calendar check, Alina Moore/ });
    expect(event).toBeInTheDocument();
    fireEvent.click(event);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('35 minutes')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete training' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete training' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Calendar check, Alina Moore/ })).not.toBeInTheDocument(),
    );
  });
  it('cancels the cascading delete and closes the dialog with Escape', async () => {
    render(<App repository={demo()} />);
    await screen.findByText('Alina Moore');
    fireEvent.click(screen.getByRole('button', { name: 'Delete Alina Moore' }));
    expect(screen.getByText(/together with all related trainings \(2\)/)).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Alina Moore')).toBeInTheDocument();
  });
  it('switches the calendar, shows totals and sorts trainings', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-05T12:00:00'));
    render(<App repository={demo()} />);
    await screen.findByText('Alina Moore');
    fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Week' }));
    expect(screen.getByRole('button', { name: 'Week' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { name: '05.10.2026 — 11.10.2026' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next period' }));
    expect(screen.getByRole('heading', { name: '12.10.2026 — 18.10.2026' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Day' }));
    expect(screen.getByRole('heading', { name: 'Mon 12.10.2026' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next period' }));
    expect(screen.getByRole('heading', { name: 'Tue 13.10.2026' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Statistics' }));
    expect(screen.getByText('5 h 5 min')).toBeInTheDocument();
    expect(screen.getByText(/Total: 305 minutes, 6 trainings/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Trainings' }));
    fireEvent.change(screen.getByLabelText('Sort trainings'), { target: { value: 'duration-desc' } });
    const rows = screen.getAllByRole('row');
    expect(within(rows[1]).getByText('60')).toBeInTheDocument();
    vi.useRealTimers();
  });
  it('shows an error and allows reloading', async () => {
    const repository = {
      list: vi.fn().mockRejectedValueOnce(new Error('HTTP 503')).mockResolvedValue(createSeed()),
      saveCustomer: vi.fn(),
      deleteCustomer: vi.fn(),
      addTraining: vi.fn(),
      deleteTraining: vi.fn(),
    } as Repository;
    render(<App repository={repository} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 503');
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(await screen.findByText('Alina Moore')).toBeInTheDocument();
  });
  it('loads customers and trainings from the REST API by default', async () => {
    const base = 'https://trainer.example/api/';
    const seed = createSeed().customers[0];
    const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(
      async (url) =>
        new Response(
          String(url).endsWith('gettrainings')
            ? '[]'
            : JSON.stringify({
              _embedded: { customers: [{ ...seed, _links: { self: { href: `${base}customers/42` } } }] },
            }),
        ),
    );
    render(<App apiUrl={base} />);
    expect(await screen.findByText('Alina Moore')).toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledWith(`${base}customers`, expect.anything());
    expect(fetcher).toHaveBeenCalledWith(`${base}gettrainings`, expect.anything());
    fetcher.mockRestore();
  });
});
