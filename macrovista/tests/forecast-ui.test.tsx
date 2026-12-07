import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { clearDataCache } from '../src/lib/data';

beforeAll(() => { (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; });
const mock = () => vi.stubGlobal('fetch', vi.fn(async (u: string) => { try { return new Response(readFileSync(`public/data/${String(u).replace('/data/', '')}`, 'utf8'), { status: 200 }); } catch { return new Response('no', { status: 404 }); } }));
const go = (p: string) => render(<MemoryRouter initialEntries={[p]}><App /></MemoryRouter>);
afterEach(() => { cleanup(); clearDataCache(); vi.unstubAllGlobals(); localStorage.clear(); });
const T = { timeout: 20000 };

describe('predictive intelligence page', () => {
  it('shows observed vs forecast, model comparison with a benchmark, a limitation note and the contraction-risk caveats', async () => {
    mock(); go('/forecast?c=IND&t=growth');
    expect(await screen.findByText(/India: GDP growth, observed and forecast/, {}, T)).toBeInTheDocument();
    expect(screen.getByText(/not an optimistic or pessimistic scenario/)).toBeInTheDocument();
    expect(screen.getAllByText(/\(benchmark\)/).length).toBe(1); expect(screen.getAllByText(/\(selected\)/).length).toBe(1);
    expect(screen.getByText(/MAPE is not shown/)).toBeInTheDocument(); expect(screen.getAllByText(/not predictions/).length).toBeGreaterThan(0);
    await waitFor(() => expect(screen.getByText(/misses most contractions/)).toBeInTheDocument(), T);
    expect(screen.getByText(/false-negative rate \d+%/)).toBeInTheDocument();
  }, 40000);
  it('refuses with a reason when data are insufficient and fills nothing', async () => {
    mock(); go('/forecast?c=AND&t=unemployment');
    await waitFor(() => expect(screen.getByText(/No forecast for/)).toBeInTheDocument(), T);
    expect(screen.getByText(/does not fill gaps/)).toBeInTheDocument();
  }, 40000);
  it('saves a forecast to browser storage and lists it in the history', async () => {
    mock(); go('/forecast?c=DEU&t=growth'); const btn = await screen.findByRole('button', { name: 'Save this forecast' }, T); fireEvent.click(btn);
    expect(JSON.parse(localStorage.getItem('macrovista.forecasts.v1')!)[0]).toMatchObject({ iso: 'DEU', target: 'growth', version: '1.0.0' });
    expect(await screen.findAllByText(/not yet published/)).not.toHaveLength(0);
  }, 40000);
});
