import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import App, { NAV } from '../src/App';
import { CountUp, Reveal } from '../src/components/motion';
import { clearDataCache } from '../src/lib/data';
import { clearTradeCache } from '../src/lib/trade';

beforeAll(() => { (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; });
const mock = () => vi.stubGlobal('fetch', vi.fn(async (u: string) => { try { return new Response(readFileSync(`public/data/${String(u).replace('/data/', '')}`, 'utf8'), { status: 200 }); } catch { return new Response('no', { status: 404 }); } }));
const go = (p: string) => render(<MemoryRouter initialEntries={[p]}><App /></MemoryRouter>);
afterEach(() => { cleanup(); clearDataCache(); clearTradeCache(); vi.unstubAllGlobals(); });
const T = { timeout: 20000 };

describe('visual system', () => {
  it('keeps every route in the navigation, grouped, with the active page marked', async () => {
    mock(); go('/forecast?c=IND'); const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(NAV.length).toBe(15); for (const [, label] of NAV) expect(within(nav).getByText(label)).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Predictive intelligence' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getAllByRole('group').map((g) => g.getAttribute('aria-label'))).toEqual(['Overview', 'Economy', 'Analytics', 'Research', 'Data']);
    expect(document.querySelector('[data-module="forecast"]')).not.toBeNull();
  }, 30000);
  it('landing shows the new headline, the globe with a text alternative, real world indicators and the trade briefing for the selected country', async () => {
    mock(); go('/'); expect(await screen.findByRole('heading', { level: 1, name: /Understand the\s*World Economy\./ }, T)).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: /Interactive globe\. India is selected/ }, T)).toBeInTheDocument();
    expect(await screen.findByText(/Sells most to \(\d{4}\)/, {}, T)).toBeInTheDocument(); expect(screen.getByText(/Arcs join country centres, not ports/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Globe country'), { target: { value: 'BRA' } });
    expect(await screen.findByRole('img', { name: /Brazil is selected/ }, T)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\blive\b data|real-time/i);
  }, 40000);
  it('counters and reveals never hide the real value or the content', () => {
    render(<><CountUp value={1234.5} format={(v) => `${v.toFixed(1)}%`} /><Reveal><p>Visible content</p></Reveal></>);
    expect(screen.getAllByText('1234.5%').length).toBeGreaterThan(0); expect(screen.getByText('Visible content').parentElement).toHaveClass('in');
  });
  it('trade explorer includes the global trade network panel', async () => {
    mock(); go('/trade?c=DEU'); expect(await screen.findByText('Global trade network', {}, T)).toBeInTheDocument(); expect(await screen.findByRole('img', { name: /Germany is selected/ }, T)).toBeInTheDocument();
  }, 40000);
});
