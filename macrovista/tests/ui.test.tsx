import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { clearDataCache } from '../src/lib/data';
import { clearTradeCache } from '../src/lib/trade';

// ResizeObserver / layout are absent in jsdom; charts only need a size.
beforeAll(() => {
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
function mockData(missing: string[] = []) {
  vi.stubGlobal('fetch', vi.fn(async (u: string) => {
    const f = String(u).replace('/data/', '');
    if (missing.includes(f)) return new Response('no', { status: 404 });
    try { return new Response(readFileSync(`public/data/${f}`, 'utf8'), { status: 200 }); } catch { return new Response('no', { status: 404 }); }
  }));
}
const go = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
afterEach(() => { cleanup(); clearDataCache(); clearTradeCache(); vi.unstubAllGlobals(); });

describe('pages render real snapshot data', () => {
  it('landing shows computed rankings and latest-data table', async () => {
    mockData(); go('/');
    expect(await screen.findByText(/Largest economies/i, {}, { timeout: 8000 })).toBeInTheDocument();
    expect((await screen.findAllByText(/United States/)).length).toBeGreaterThan(0);
  }, 15000);

  it('explorer loads an indicator and shows source info', async () => {
    mockData(); go('/explorer?i=gdp&c=IND,USA');
    expect(await screen.findByRole('button', { name: /Download CSV/i }, { timeout: 8000 })).toBeInTheDocument();
    expect((await screen.findAllByText(/World Bank/i)).length).toBeGreaterThan(0);
  }, 15000);

  it('country profile shows real trade partners for India, and a limitation for a country without trade data', async () => {
    mockData(); go('/country/IND');
    expect(await screen.findByText(/Main export destinations/, {}, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.getAllByText('United States').length).toBeGreaterThan(0);
    cleanup(); clearDataCache(); clearTradeCache();
    go('/country/SRB');
    expect(await screen.findByText(/No merchandise trade data for Serbia/, {}, { timeout: 8000 })).toBeInTheDocument();
  }, 20000);

  it('unknown country code shows a not-found message', async () => {
    mockData(); go('/country/ZZZ');
    expect(await screen.findByText(/Country not found/, {}, { timeout: 8000 })).toBeInTheDocument();
  }, 15000);

  it('inflation page: calculator gives the CPI-ratio result, states the caveat and the missing food/energy/core', async () => {
    mockData(); go('/inflation');
    const amount = await screen.findByLabelText(/Amount/, {}, { timeout: 8000 });
    expect(screen.getByText(/Food inflation, energy inflation and core inflation are not in the World Bank/)).toBeInTheDocument();
    const cpi = JSON.parse(readFileSync('public/data/series/cpi.json', 'utf8')).IND as [number, number][];
    const a = cpi.find((p) => p[0] === 2000)![1], b = cpi.find((p) => p[0] === 2020)![1];
    fireEvent.change(amount, { target: { value: '1000' } });
    fireEvent.change(screen.getByLabelText('From year'), { target: { value: '2000' } });
    fireEvent.change(screen.getByLabelText('To year'), { target: { value: '2020' } });
    const expected = Math.round(1000 * b / a).toLocaleString('en-US');
    await waitFor(() => expect(screen.getAllByText(expected).length).toBeGreaterThan(0));
    expect(screen.getByText(/does not show living standards/)).toBeInTheDocument();
  }, 20000);

  it('inflation calculator reports an error for reversed years and invalid amounts', async () => {
    mockData(); go('/inflation');
    const amount = await screen.findByLabelText(/Amount/, {}, { timeout: 8000 });
    fireEvent.change(screen.getByLabelText('From year'), { target: { value: '2020' } });
    fireEvent.change(screen.getByLabelText('To year'), { target: { value: '2010' } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/earlier than the end year/);
    fireEvent.change(screen.getByLabelText('To year'), { target: { value: '2024' } });
    fireEvent.change(amount, { target: { value: '-5' } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/greater than zero/);
  }, 20000);

  it('sources page lists every indicator with a link to its World Bank page', async () => {
    mockData(); go('/sources');
    const link = await screen.findByRole('link', { name: 'FP.CPI.TOTL.ZG' }, { timeout: 8000 });
    expect(link).toHaveAttribute('href', 'https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG');
  }, 15000);

  it('status page does not overclaim: the analyst is partial and says its tests were mocked', async () => {
    mockData(); go('/status');
    const row = (await screen.findByText('AI Economic Analyst (Gemini)')).closest('tr')!;
    expect(within(row).getByText('Partly built')).toBeInTheDocument(); expect(row.textContent).toMatch(/MOCKED Gemini only; no real-API test/);
    expect(within((await screen.findByText('Global Risk Monitor')).closest('tr')!).getByText('Partly built')).toBeInTheDocument();
    expect(within((await screen.findByText('Economic Scenario Engine')).closest('tr')!).getByText('Built and tested')).toBeInTheDocument();
  });

  it('shows a visible limitation when the data cannot be loaded', async () => {
    mockData(['countries.json']); go('/countries');
    expect(await screen.findByText(/countries\.json|could not|unavailable|HTTP 404/i, {}, { timeout: 8000 })).toBeInTheDocument();
  }, 15000);
});
