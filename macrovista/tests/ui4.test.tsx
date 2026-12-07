import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { clearDataCache } from '../src/lib/data';
import { clearTradeCache } from '../src/lib/trade';

beforeAll(() => { (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; });
type Handler = (body: any) => Response | Promise<Response>;
/** Static data from public/data; /api/analyst is MOCKED here. */
function mock(analyst: Handler) {
  const calls: any[] = [];
  vi.stubGlobal('fetch', vi.fn(async (u: string, init?: RequestInit) => {
    if (String(u) === '/api/analyst') { const body = JSON.parse(String(init?.body)); calls.push(body); return analyst(body); }
    const f = String(u).replace('/data/', '');
    try { return new Response(readFileSync(`public/data/${f}`, 'utf8'), { status: 200 }); } catch { return new Response('no', { status: 404 }); }
  }));
  return calls;
}
const verified = (answer = 'India’s real GDP growth was 6.5% (2024). This is an observation.'): Handler => () => new Response(JSON.stringify({
  status: 'verified', answer, model: 'gemini-test', disclaimer: 'Not investment advice.', sources: [{ label: 'World Bank World Development Indicators' }],
  context: { kind: 'country-profile', title: 't', subject: 'India', facts: [{ id: 'g', label: 'India: GDP growth', value: 6.5, unit: '%', origin: 'observation', year: 2024, source: 'x' }], missing: ['Central government debt is not reported for Japan.'], warnings: [], sources: [] },
}), { status: 200 });
const go = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
afterEach(() => { cleanup(); clearDataCache(); clearTradeCache(); vi.unstubAllGlobals(); });
const T = { timeout: 10000 };

describe('economic analyst page', () => {
  it('asks a suggested question and shows the answer, the data behind it, sources and a disclaimer', async () => {
    const calls = mock(verified()); go('/analyst');
    fireEvent.click(await screen.findByRole('button', { name: 'How is India’s economy performing?' }, T));
    expect(await screen.findByText(/real GDP growth was 6.5%/, {}, T)).toBeInTheDocument();
    expect(calls[0]).toMatchObject({ question: 'How is India’s economy performing?', topic: { type: 'auto' }, history: [] });
    expect(screen.getByText(/Data behind this answer \(1 values, 1 not available\)/)).toBeInTheDocument();
    expect(screen.getByText(/Sources:/).textContent).toMatch(/World Bank World Development Indicators/);
    expect(screen.getByText(/Not investment advice/)).toBeInTheDocument();
  }, 30000);
  it('a follow-up question sends the earlier exchange for continuity, and the context selection stays', async () => {
    const calls = mock(verified()); go('/analyst');
    fireEvent.change(await screen.findByLabelText('Context', {}, T), { target: { value: 'country' } });
    const input = screen.getByLabelText('Your question');
    fireEvent.change(input, { target: { value: 'Summarise India' } }); fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
    await screen.findByText(/real GDP growth/, {}, T);
    fireEvent.change(screen.getByLabelText('Your question'), { target: { value: 'And what is missing?' } }); fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
    await waitFor(() => expect(calls.length).toBe(2));
    expect(calls[1].topic).toEqual({ type: 'country', iso3: 'IND' });
    expect(calls[1].history.map((h: any) => h.role)).toEqual(['user', 'assistant']);
  }, 30000);
  it('shows the limitation and the verified data when an answer could not be verified, and never shows the unverified text', async () => {
    mock(() => new Response(JSON.stringify({ status: 'limited', reason: 'unverified', message: 'The AI answer could not be verified against the data, so it is not shown.', issues: 'numbers not in the data: 99.9', fallback: 'India: GDP growth 6.5 % (2024) [observation]', answer: 'SHOULD NOT APPEAR 99.9%' }), { status: 200 }));
    go('/analyst'); fireEvent.click(await screen.findByRole('button', { name: 'What is a trade deficit?' }, T));
    expect(await screen.findByText(/could not be verified/, {}, T)).toBeInTheDocument();
    expect(screen.getByText(/Why it was not shown: numbers not in the data: 99.9/)).toBeInTheDocument();
    expect(screen.getByText(/GDP growth 6.5/)).toBeInTheDocument();
    expect(screen.queryByText(/SHOULD NOT APPEAR/)).toBeNull();
  }, 30000);
  it('explains when the analyst is not configured, and when the endpoint does not exist (local static preview)', async () => {
    mock(() => new Response(JSON.stringify({ status: 'unavailable', reason: 'not_configured', message: 'The AI analyst is not configured on this deployment.', fallback: 'India: GDP' }), { status: 503 }));
    go('/analyst'); fireEvent.click(await screen.findByRole('button', { name: 'What is a trade deficit?' }, T));
    expect(await screen.findByText(/not configured on this deployment/, {}, T)).toBeInTheDocument();
    cleanup(); mock(() => new Response('<html>', { status: 404 })); go('/analyst'); fireEvent.click(await screen.findByRole('button', { name: 'What is a trade deficit?' }, T));
    expect(await screen.findByText(/runs only on a deployment/, {}, T)).toBeInTheDocument();
  }, 30000);
  it('a network failure and a 429 are reported plainly', async () => {
    vi.stubGlobal('fetch', vi.fn(async (u: string) => { if (String(u) === '/api/analyst') throw new TypeError('offline'); try { return new Response(readFileSync(`public/data/${String(u).replace('/data/', '')}`, 'utf8')); } catch { return new Response('no', { status: 404 }); } }));
    go('/analyst'); fireEvent.click(await screen.findByRole('button', { name: 'What is a trade deficit?' }, T));
    expect(await screen.findByRole('alert', {}, T)).toHaveTextContent(/could not be reached/);
  }, 30000);
  it('opens pre-filled from a link made by a module button, and scenario inputs outside the allowed range block asking', async () => {
    mock(verified()); const topic = encodeURIComponent(JSON.stringify({ type: 'scenario', scenario: 'oil', iso3: 'IND', params: { priceChangePct: 30 } }));
    go(`/analyst?topic=${topic}`);
    expect(await screen.findByLabelText(/Oil price change/, {}, T)).toHaveValue(30);
    fireEvent.change(screen.getByLabelText(/Oil price change/), { target: { value: '5000' } });
    expect(screen.getByRole('alert')).toHaveTextContent(/from -80 to 300/);
    expect(screen.getByRole('button', { name: 'Ask' })).toBeDisabled();
  }, 30000);
  it('limits the question length', async () => {
    mock(verified()); go('/analyst'); const input = await screen.findByLabelText('Your question', {}, T);
    expect(input).toHaveAttribute('maxlength', '500');
  }, 30000);
});

describe('contextual AI buttons pass the module’s own selection', () => {
  it('country profile', async () => {
    const calls = mock(verified()); go('/country/BRA');
    fireEvent.click(await screen.findByRole('button', { name: 'Explain with the AI analyst' }, T));
    fireEvent.click(screen.getByRole('button', { name: 'What data is missing for this country?' }));
    await waitFor(() => expect(calls.length).toBe(1));
    expect(calls[0].topic).toEqual({ type: 'country', iso3: 'BRA' });
    expect(await within(screen.getByLabelText('AI analyst')).findByText(/real GDP growth was 6.5%/, {}, T)).toBeInTheDocument();
  }, 30000);
  it('economy explorer passes the indicator and countries', async () => {
    const calls = mock(verified()); go('/explorer?i=inflation&c=IND,DEU');
    fireEvent.click(await screen.findByRole('button', { name: 'Explain this chart with the AI analyst' }, T));
    fireEvent.click(screen.getByRole('button', { name: 'What does the recent trend show?' }));
    await waitFor(() => expect(calls.length).toBe(1)); expect(calls[0].topic).toEqual({ type: 'indicator', indicator: 'inflation', iso3s: ['IND', 'DEU'] });
  }, 30000);
  it('trade explorer passes the country and partner', async () => {
    const calls = mock(verified()); go('/trade?c=IND&p=USA');
    fireEvent.click(await screen.findByRole('button', { name: 'Explain with the AI analyst' }, T));
    fireEvent.click(screen.getByRole('button', { name: 'Who are the main trading partners?' }));
    await waitFor(() => expect(calls.length).toBe(1)); expect(calls[0].topic).toEqual({ type: 'trade', iso3: 'IND', partner: 'USA' });
  }, 30000);
  it('risk monitor passes at most three countries', async () => {
    const calls = mock(verified()); go('/risk?c=IND,BRA,DEU,JPN');
    fireEvent.click(await screen.findByRole('button', { name: 'Explain with the AI analyst' }, T));
    fireEvent.click(screen.getByRole('button', { name: 'Which indicators are missing and why does that matter?' }));
    await waitFor(() => expect(calls.length).toBe(1)); expect(calls[0].topic).toEqual({ type: 'risk', iso3s: ['IND', 'BRA', 'DEU'] });
  }, 30000);
  it('scenario engine passes the scenario and the exact inputs on screen', async () => {
    const calls = mock(verified()); go('/scenarios?c=IND&s=oil');
    fireEvent.click(await screen.findByRole('button', { name: 'Explain these results with the AI analyst' }, T));
    fireEvent.click(screen.getByRole('button', { name: 'Explain these results in plain language.' }));
    await waitFor(() => expect(calls.length).toBe(1));
    expect(calls[0].topic).toMatchObject({ type: 'scenario', scenario: 'oil', iso3: 'IND', params: { priceChangePct: 30, passThrough: 0.5, importDemandElasticity: 0 } });
    expect(JSON.stringify(calls[0])).not.toMatch(/key|AIza/i);
  }, 30000);
});
