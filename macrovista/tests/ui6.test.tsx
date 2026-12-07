import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { Freshness } from '../src/components/Dashboard';
import { clearDataCache } from '../src/lib/data';
import { clearTradeCache } from '../src/lib/trade';

beforeAll(() => { (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; });
function mock() { vi.stubGlobal('fetch', vi.fn(async (u: string) => { try { return new Response(readFileSync(`public/data/${String(u).replace('/data/', '')}`, 'utf8'), { status: 200 }); } catch { return new Response('no', { status: 404 }); } })); }
const go = (p: string) => render(<MemoryRouter initialEntries={[p]}><App /></MemoryRouter>);
afterEach(() => { cleanup(); clearDataCache(); clearTradeCache(); vi.unstubAllGlobals(); });
const T = { timeout: 15000 };
const meta = JSON.parse(readFileSync('public/data/indicators.json', 'utf8'));

describe('dashboard 2.0', () => {
  it('shows the workflow, freshness, inflation overview, trade relationships, risk highlights and notable changes, each with years and sources', async () => {
    mock(); go('/');
    expect(await screen.findByRole('note', { name: 'Data freshness' }, T)).toHaveTextContent(/World Bank last updated its API on 20\d\d-\d\d-\d\d/);
    const flow = screen.getByRole('navigation', { name: 'Workflow' });
    for (const n of ['Economy explorer', 'Trade explorer', 'Risk monitor', 'Scenario engine', 'Economic analyst', 'Research reports']) expect(within(flow).getByText(n)).toBeInTheDocument();
    expect(await screen.findByText('Inflation overview', {}, T)).toBeInTheDocument(); expect(await screen.findByText(/At or above 10%/, {}, T)).toBeInTheDocument();
    expect(await screen.findByText('Major trade relationships', {}, T)).toBeInTheDocument(); await waitFor(() => expect(screen.getAllByText(/of its goods exports \(\d{4}\)/).length).toBeGreaterThan(3), T);
    expect(await screen.findByText('Risk highlights', {}, T)).toBeInTheDocument(); expect(await screen.findByText('Inflation volatility (15 years)', {}, T)).toBeInTheDocument();
    expect(screen.getByText(/none of these says a country is unsafe/)).toBeInTheDocument();
    expect(await screen.findByText(/Latest observations: notable changes/, {}, T)).toBeInTheDocument(); expect(screen.getAllByText(/does not explain why it happened/).length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toMatch(/\brisk score\b|\blive\b data|real-time/i);
  }, 40000);
  it('warns when the data copy is old and never calls it live', () => {
    const { rerender } = render(<Freshness meta={meta} now={Date.parse('2026-11-29')} />); expect(screen.queryByText(/more than 60 days old/)).toBeNull();
    rerender(<Freshness meta={meta} now={Date.parse('2027-03-01')} />); expect(screen.getByText(/more than 60 days old, so newer figures may exist/)).toBeInTheDocument();
  });
});

describe('cross-module navigation and country insights', () => {
  it('country page links onward with the country and lists rule-based changes or says none met the thresholds', async () => {
    mock(); go('/country/IND');
    const nav = await screen.findByRole('navigation', { name: 'More about India' }, T);
    expect(within(nav).getByRole('link', { name: 'Risk monitor' })).toHaveAttribute('href', '/risk?c=IND'); expect(within(nav).getByRole('link', { name: 'Build a report' })).toHaveAttribute('href', '/reports?type=country&countries=IND');
    expect(within(nav).getByRole('link', { name: 'Compare' })).toHaveAttribute('href', '/compare?c=IND'); expect(within(nav).getByRole('link', { name: 'Ask the analyst' }).getAttribute('href')).toContain('/analyst?topic=');
    expect(within(nav).queryByRole('link', { name: 'Country profile' })).toBeNull();
    expect(await screen.findByText('Noteworthy changes', {}, T)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/No change in the data met the thresholds for India|does not explain why it happened/)).not.toBeNull(), T);
  }, 30000);
  it('other modules carry the selected country forward', async () => {
    mock(); go('/risk?c=BRA'); const nav = await screen.findByRole('navigation', { name: 'More about Brazil' }, T);
    expect(within(nav).getByRole('link', { name: 'Trade' })).toHaveAttribute('href', '/trade?c=BRA'); expect(within(nav).queryByRole('link', { name: 'Risk monitor' })).toBeNull();
  }, 30000);
});

describe('comparison workspace', () => {
  it('compares countries with value bases, ranks, world position, normalised charts, exposure and an oil scenario', async () => {
    mock(); go('/compare?c=IND,DEU,BRA');
    expect(await screen.findByRole('heading', { name: 'Comparison workspace' }, T)).toBeInTheDocument();
    const t = await screen.findByText('Goods exports relative to GDP', {}, T); expect(t).toBeInTheDocument();
    expect(screen.getAllByText('Real (constant prices), annual %').length).toBe(1); expect(screen.getAllByText('Nominal, current US$, per person').length).toBe(1); expect(screen.getAllByText(/Percent of GDP \(nominal, goods only\)/).length).toBe(2);
    expect(screen.getAllByText(/rank \d of 3/).length).toBeGreaterThan(5); expect(screen.getAllByText(/position \d+/).length).toBeGreaterThan(3);
    expect(await screen.findByText('Normalised: real GDP', {}, T)).toBeInTheDocument(); expect(screen.getByText(/chained from published annual real growth rates/)).toBeInTheDocument();
    expect(await screen.findByText('Central government debt', {}, T)).toBeInTheDocument(); expect(screen.getAllByText(/not reported/).length).toBeGreaterThan(0);
    expect(await screen.findByText('Fuel import bill', {}, T)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Build a report' })).toHaveAttribute('href', '/reports?type=comparison&countries=IND,DEU,BRA');
  }, 40000);
  it('a country without trade data says why instead of showing numbers; the oil value is validated', async () => {
    mock(); go('/compare?c=IND,SRB'); await screen.findByText('Goods exports relative to GDP', {}, T);
    expect(screen.getAllByText('no WITS goods-trade record').length).toBeGreaterThan(0);
    const v = await screen.findByLabelText(/Oil price change/); fireEvent.change(v, { target: { value: '99999' } }); expect(screen.getByRole('alert')).toHaveTextContent(/Enter a value from/);
  }, 40000);
  it('one country shows a prompt to add another, and the CSV button is available', async () => {
    mock(); go('/compare?c=IND'); expect(await screen.findByText(/Select at least two countries/, {}, T)).toBeInTheDocument();
    await screen.findByText('Goods exports relative to GDP', {}, T); expect(screen.getByRole('button', { name: 'Download CSV' })).toBeEnabled();
  }, 30000);
});
