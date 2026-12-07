import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { clearDataCache } from '../src/lib/data';
import { clearTradeCache } from '../src/lib/trade';

beforeAll(() => { (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; });
/** Static data from public/data; /api/analyst is MOCKED here (no real Gemini call). */
function mock(analyst?: () => Response) {
  const calls: any[] = [];
  vi.stubGlobal('fetch', vi.fn(async (u: string, init?: RequestInit) => {
    if (String(u) === '/api/analyst') { calls.push(JSON.parse(String(init?.body))); return analyst ? analyst() : new Response('{}', { status: 404 }); }
    try { return new Response(readFileSync(`public/data/${String(u).replace('/data/', '')}`, 'utf8'), { status: 200 }); } catch { return new Response('no', { status: 404 }); }
  }));
  return calls;
}
const go = (p: string) => render(<MemoryRouter initialEntries={[p]}><App /></MemoryRouter>);
afterEach(() => { cleanup(); clearDataCache(); clearTradeCache(); vi.unstubAllGlobals(); });
const T = { timeout: 10000 };
const iframe = () => screen.getByTitle('Report preview') as HTMLIFrameElement;

describe('reports page', () => {
  it('is in the navigation and shows an empty state before a report is built', async () => {
    mock(); go('/reports');
    expect(await screen.findByRole('heading', { name: 'Research reports' }, T)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Reports' }).length).toBeGreaterThan(0);
    expect(screen.getByText(/Choose a report type and press Build report/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Download PDF' })).toBeNull();
  });
  it('builds a country report into a sandboxed preview with branding, sources and downloads', async () => {
    mock(); go('/reports?type=country&countries=IND');
    fireEvent.click(await screen.findByRole('button', { name: 'Build report' }, T));
    await waitFor(() => expect(iframe()).toBeTruthy(), T);
    expect(iframe().getAttribute('sandbox')).toBe('');
    const doc = iframe().getAttribute('srcdoc')!; expect(doc).toContain('Country economic report: India'); expect(doc).toContain('Rudra Labs'); expect(doc).toContain('World Development Indicators'); expect(doc).not.toMatch(/<script/i);
    for (const n of ['Download PDF', 'Download CSV', 'Download HTML']) expect(screen.getByRole('button', { name: n })).toBeEnabled();
  }, 30000);
  it('CSV download hands over the report’s own CSV', async () => {
    mock(); const urls: Blob[] = [];
    (URL as any).createObjectURL = (b: Blob) => { urls.push(b); return 'blob:x'; }; (URL as any).revokeObjectURL = () => {};
    HTMLAnchorElement.prototype.click = vi.fn();
    go('/reports?type=country&countries=DEU'); fireEvent.click(await screen.findByRole('button', { name: 'Build report' }, T)); await screen.findByTitle('Report preview', {}, T);
    fireEvent.click(screen.getByRole('button', { name: 'Download CSV' }));
    const text = await new Promise<string>((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.readAsText(urls[0]); });
    expect(text).toMatch(/^MacroVista research report/); expect(text).toContain('Germany'); expect(text).toMatch(/Sources,/);
  }, 30000);
  it('blocks a comparison with one country and a scenario value outside the allowed range', async () => {
    mock(); go('/reports');
    fireEvent.change(await screen.findByLabelText('Report type', {}, T), { target: { value: 'comparison' } });
    expect(screen.getByRole('button', { name: 'Build report' })).toBeDisabled(); expect(screen.getByText(/Select at least 2 countries/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Report type'), { target: { value: 'scenario' } });
    const v = screen.getByLabelText(/Oil price change/); fireEvent.change(v, { target: { value: '99999' } });
    expect(screen.getByRole('button', { name: 'Build report' })).toBeDisabled(); fireEvent.change(v, { target: { value: '25' } }); expect(screen.getByRole('button', { name: 'Build report' })).toBeEnabled();
  }, 30000);
  it('scenario reports say they are not forecasts', async () => {
    mock(); go('/reports?type=scenario&countries=IND'); fireEvent.click(await screen.findByRole('button', { name: 'Build report' }, T));
    await screen.findByTitle('Report preview', {}, T); expect(iframe().getAttribute('srcdoc')).toMatch(/NOT A FORECAST/);
  }, 30000);
  it('AI narrative: a verified answer is added and labelled; a failure leaves the report intact', async () => {
    const calls = mock(() => new Response(JSON.stringify({ status: 'verified', answer: 'India is a large economy.', model: 'gemini-test' }), { status: 200 }));
    go('/reports?type=country&countries=IND'); fireEvent.click(await screen.findByRole('button', { name: 'Build report' }, T)); await screen.findByTitle('Report preview', {}, T);
    fireEvent.click(screen.getByRole('button', { name: 'Add AI narrative' }));
    await waitFor(() => expect(iframe().getAttribute('srcdoc')).toContain('AI-written narrative'), T);
    expect(iframe().getAttribute('srcdoc')).toContain('gemini-test'); expect(calls[0].topic).toEqual({ type: 'country', iso3: 'IND' });
    cleanup(); clearDataCache();
    mock(() => new Response(JSON.stringify({ status: 'unavailable', message: 'Not configured' }), { status: 503 }));
    go('/reports?type=country&countries=IND'); fireEvent.click(await screen.findByRole('button', { name: 'Build report' }, T)); await screen.findByTitle('Report preview', {}, T);
    fireEvent.click(screen.getByRole('button', { name: 'Add AI narrative' }));
    expect(await screen.findByText(/Not configured/, {}, T)).toBeInTheDocument(); expect(iframe().getAttribute('srcdoc')).not.toContain('AI-written narrative'); expect(screen.getByRole('button', { name: 'Download PDF' })).toBeEnabled();
  }, 40000);
  it('a limited (unverifiable) AI answer adds no narrative', async () => {
    mock(() => new Response(JSON.stringify({ status: 'limited', fallback: 'facts' }), { status: 200 }));
    go('/reports?type=country&countries=IND'); fireEvent.click(await screen.findByRole('button', { name: 'Build report' }, T)); await screen.findByTitle('Report preview', {}, T);
    fireEvent.click(screen.getByRole('button', { name: 'Add AI narrative' }));
    expect(await screen.findByText(/could not be verified against the data, so no narrative was added/, {}, T)).toBeInTheDocument(); expect(iframe().getAttribute('srcdoc')).not.toContain('AI-written narrative');
  }, 30000);
});
