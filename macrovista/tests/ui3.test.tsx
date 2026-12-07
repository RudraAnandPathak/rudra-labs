import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { clearDataCache } from '../src/lib/data';
import { clearTradeCache } from '../src/lib/trade';

beforeAll(() => { (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; });
function mockData(missing: string[] = []) {
  vi.stubGlobal('fetch', vi.fn(async (u: string) => {
    const f = String(u).replace('/data/', '');
    if (missing.some((m) => f.includes(m))) return new Response('no', { status: 404 });
    try { return new Response(readFileSync(`public/data/${f}`, 'utf8'), { status: 200 }); } catch { return new Response('no', { status: 404 }); }
  }));
}
const go = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
afterEach(() => { cleanup(); clearDataCache(); clearTradeCache(); vi.unstubAllGlobals(); });
const T = { timeout: 10000 };

describe('risk monitor page', () => {
  it('shows all five categories, indicators with observation years, and no overall score or label', async () => {
    mockData(); go('/risk?c=BRA');
    expect(await screen.findByRole('heading', { name: 'Brazil' }, T)).toBeInTheDocument();
    for (const c of ['Fiscal', 'External', 'Inflation', 'Currency and financial exposure', 'Economic growth']) expect(screen.getAllByRole('heading', { name: c }).length).toBeGreaterThan(0);
    expect(screen.getByText('Central government debt')).toBeInTheDocument();
    expect(screen.getAllByText(/Derived by MacroVista/).length).toBeGreaterThan(3);
    expect(screen.getAllByText(/Observed/).length).toBeGreaterThan(3);
    const m = document.body.textContent!.match(/\b(unsafe|high risk|low risk|risk score|risk rating)\b/i); expect(m?.[0] ?? null).toBeNull();
    expect(document.body.textContent).not.toMatch(/\b(unsafe|high risk|low risk|risk score|risk rating)\b/i);
    expect(screen.getByText(/no overall score/i)).toBeInTheDocument();
  }, 30000);
  it('explains missing data instead of hiding it', async () => {
    mockData(); go('/risk?c=JPN');
    await screen.findByRole('heading', { name: 'Japan' }, T);
    expect(screen.getAllByText(/Not reported in the platform data for this country/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Too few comparable indicators/).length).toBeGreaterThan(0);
  }, 30000);
  it('compares countries side by side and offers a CSV that contains every indicator for every country', async () => {
    mockData();
    const created: Blob[] = []; (URL as any).createObjectURL = (b: Blob) => { created.push(b); return 'blob:x'; }; (URL as any).revokeObjectURL = () => {};
    go('/risk?c=IND,DEU');
    await screen.findByRole('heading', { name: 'India' }, T);
    fireEvent.click(screen.getByRole('tab', { name: 'Compare countries' }));
    expect(await screen.findByText('Category comparison')).toBeInTheDocument();
    const tbl = screen.getByText('Indicator comparison').closest('section')!;
    expect(within(tbl).getAllByText('India').length).toBeGreaterThan(0); expect(within(tbl).getAllByText('Germany').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Download CSV' }));
    await waitFor(() => expect(created.length).toBe(1));
    const text = await new Promise<string>((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.readAsText(created[0]); });
    expect(text.trim().split('\n').length).toBe(1 + 2 * 19);
  }, 30000);
  it('still works, with the trade-based indicators marked missing, when the trade snapshot cannot be loaded', async () => {
    mockData(['trade/summary', 'trade/concentration']); go('/risk?c=IND');
    expect(await screen.findByText(/Trade snapshot files are missing/, {}, T)).toBeInTheDocument();
    expect(screen.getByText('Fuel share of goods imports')).toBeInTheDocument();
  }, 30000);
  it('shows an error when the core data cannot load', async () => {
    mockData(['series/growth']); go('/risk?c=IND');
    expect(await screen.findByRole('alert', {}, T)).toHaveTextContent(/Could not load risk data/);
  }, 30000);
});
