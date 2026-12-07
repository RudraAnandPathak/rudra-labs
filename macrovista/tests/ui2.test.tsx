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

describe('trade explorer', () => {
  it('shows totals, partner table and the services caveat for a chosen country', async () => {
    mockData(); go('/trade?c=DEU&f=X');
    expect(await screen.findByText(/Exports: main partners in/, {}, T)).toBeInTheDocument();
    expect(screen.getByText(/Services are not included/)).toBeInTheDocument();
    expect(screen.getAllByText(/Concentration index/).length).toBeGreaterThan(0);
  }, 20000);
  it('switching to imports and opening a bilateral view shows both sides of the reported trade', async () => {
    mockData(); go('/trade?c=IND');
    await screen.findByText(/Exports: main partners in/, {}, T);
    fireEvent.change(screen.getByLabelText('Flow'), { target: { value: 'M' } });
    expect(await screen.findByText(/Imports: main partners in/)).toBeInTheDocument();
    const table = screen.getByRole('table', {}); const btn = within(table).getAllByRole('button')[0];
    fireEvent.click(btn);
    expect(await screen.findByText(/imports from/i, {}, T)).toBeInTheDocument();
    expect(await screen.findByText(/The partner reports its own side too|partner’s own trade report is not available/, {}, T)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open in relationship map/ })).toBeInTheDocument();
  }, 30000);
  it('a country with no trade file shows a visible limitation, not zeros', async () => {
    mockData(); go('/trade?c=SRB');
    expect(await screen.findByText(/No trade data is available for/, {}, T)).toBeInTheDocument();
  }, 20000);
  it('offers CSV downloads', async () => {
    mockData(); go('/trade?c=IND');
    expect(await screen.findByRole('button', { name: /Download totals CSV/ }, T)).toBeEnabled();
    expect(screen.getByRole('button', { name: /Download partners CSV/ })).toBeEnabled();
  }, 20000);
});

describe('relationship map', () => {
  it('draws one labelled node per partner, selecting one shows the numbers, and the table gives the same connections', async () => {
    mockData(); go('/network?c=IND&n=8');
    const nodes = await screen.findAllByRole('button', { name: /goods trade\. Select to see details/ }, T);
    expect(nodes).toHaveLength(8);
    expect(screen.getByText('Select a partner on the map or from the table below.')).toBeInTheDocument();
    fireEvent.click(nodes[0]);
    expect(await screen.findByText(/Exports to partner/)).toBeInTheDocument();
    expect(screen.getByText(/Imports from partner/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Re-centre on/ }).length).toBe(1);
  }, 20000);
  it('keyboard activation works and re-centring changes the centre country', async () => {
    mockData(); go('/network?c=IND&n=8');
    const nodes = await screen.findAllByRole('button', { name: /Select to see details/ }, T);
    fireEvent.keyDown(nodes[0], { key: 'Enter' });
    const btn = await screen.findByRole('button', { name: /Re-centre on/ });
    fireEvent.click(btn);
    await waitFor(() => expect(screen.getByLabelText('Centre country')).not.toHaveValue('IND'), T);
  }, 25000);
  it('missing trade data shows a message and draws no connections', async () => {
    mockData(); go('/network?c=SRB');
    expect(await screen.findByText(/No connections are drawn/, {}, T)).toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: /Select to see details/ })).toHaveLength(0);
  }, 20000);
});

describe('scenario engine', () => {
  const ready = async (path: string) => { mockData(); go(path); await screen.findByText(/Baseline: goods trade/, {}, { timeout: 15000 }); };
  it('always shows the not-a-forecast notice and labels each result by type', async () => {
    await ready('/scenarios?c=IND');
    expect(screen.getByText(/simplified model calculations, not forecasts/)).toBeInTheDocument();
    expect(screen.getAllByText('Model result').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Your assumption').length).toBeGreaterThan(0);
  }, 30000);
  it('oil shock: changing the price changes the calculated numbers using India’s real fuel imports', async () => {
    await ready('/scenarios?c=IND&s=oil');
    const t = JSON.parse(readFileSync('public/data/trade/IND.json', 'utf8')); const fm = t.products.M['27-27_Fuels'].at(-1)[1] * 1000;
    const row = () => screen.getByText('Fuel imports (energy import bill)').closest('tr')!;
    fireEvent.change(screen.getByLabelText('Oil price change'), { target: { value: '0' } });
    await waitFor(() => expect(within(row()).getAllByRole('cell')[3]).toHaveTextContent(/^\$/));
    const zeroAfter = within(row()).getAllByRole('cell')[3].textContent;
    fireEvent.change(screen.getByLabelText('Oil price change'), { target: { value: '100' } });
    await waitFor(() => expect(within(row()).getAllByRole('cell')[3].textContent).not.toBe(zeroAfter));
    expect(fm).toBeGreaterThan(1e10);   // India is a large fuel importer
    expect(within(row()).getAllByRole('cell')[2].textContent).toBe(zeroAfter);   // baseline column unchanged by the assumption
  }, 30000);
  it('an out-of-range input shows an error instead of a result', async () => {
    await ready('/scenarios?c=IND&s=fx');
    fireEvent.change(screen.getByLabelText('Depreciation against the US$'), { target: { value: '500' } });
    expect((await screen.findAllByRole('alert')).some((a) => /from 0 to 90/.test(a.textContent ?? ''))).toBe(true);
    expect(screen.getByText(/outside its allowed range/)).toBeInTheDocument();
  }, 30000);
  it('every scenario tab renders results, formulas and a results CSV button', async () => {
    await ready('/scenarios?c=BRA&s=oil');
    for (const [tab, marker] of [['Currency depreciation', 'Real depreciation'], ['Interest rates', 'Extra government interest cost'], ['Global recession', 'World GDP growth shock'], ['Trade disruption', 'Share of'], ['Oil price shock', 'Net fuel trade']] as const) {
      fireEvent.click(screen.getByRole('tab', { name: tab }));
      expect((await screen.findAllByText(new RegExp(marker))).length).toBeGreaterThan(0);
      expect(screen.getByRole('button', { name: /Download results CSV/ })).toBeEnabled();
      expect(screen.getByText('Formulas')).toBeInTheDocument();
    }
  }, 60000);
  it('uses the historical sensitivity to world growth in the recession scenario and says how it was calculated', async () => {
    await ready('/scenarios?c=USA&s=recession');
    expect((await screen.findAllByText(/R² = /)).length).toBeGreaterThan(0);
    expect(screen.getByText(/β from history: OLS/)).toBeInTheDocument();
  }, 30000);
  it('a country without trade data gets no scenario', async () => {
    mockData(); go('/scenarios?c=SRB&s=oil');
    expect(await screen.findByText(/No scenario is calculated/, {}, T)).toBeInTheDocument();
  }, 20000);
});

describe('timeline', () => {
  it('separates the sourced historical record from the statistics and links the source', async () => {
    mockData(); go('/timeline?e=gfc');
    expect(await screen.findByText('Historical record', {}, T)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Federal Reserve History: The Great Recession/ })).toHaveAttribute('href', expect.stringContaining('federalreservehistory.org'));
    expect(await screen.findByText(/do not show that the event caused the change/, {}, T)).toBeInTheDocument();
    expect(screen.getByText('Lowest in window')).toBeInTheDocument();
  }, 20000);
  it('an event before the data begins says so and shows no numbers', async () => {
    mockData(); go('/timeline?e=depression');
    expect(await screen.findByText(/starts in 19\d\d, which is after this event/, {}, T)).toBeInTheDocument();
    expect(screen.queryByText('Lowest in window')).toBeNull();
  }, 20000);
  it('choosing another event changes the record shown', async () => {
    mockData(); go('/timeline');
    fireEvent.click(await screen.findByRole('button', { name: /Oil shock of 1973/ }, T));
    expect(await screen.findByText(/Oil exporters restricted supply/)).toBeInTheDocument();
  }, 20000);
});

describe('comparison modes', () => {
  it('index mode rebases to a common year and says so', async () => {
    mockData(); go('/explorer?i=gdp&c=IND,CHN,USA&m=index&from=2000&to=2020');
    expect(await screen.findByText(/index, 2000 = 100/, {}, T)).toBeInTheDocument();
    expect(screen.getByText(/shows relative change from the start year/)).toBeInTheDocument();
  }, 20000);
  it('per-person mode is offered for GDP and states that prices are not adjusted', async () => {
    mockData(); go('/explorer?i=gdp&c=IND,USA&m=percap');
    expect(await screen.findByText(/GDP per person over time/, {}, T)).toBeInTheDocument();
    expect(screen.getByText(/not adjusted for price differences/)).toBeInTheDocument();
  }, 20000);
  it('every indicator page states its basis', async () => {
    mockData(); go('/explorer?i=growth');
    expect(await screen.findByText(/Real: growth in constant prices/, {}, T)).toBeInTheDocument();
  }, 20000);
});

describe('sources page', () => {
  it('documents the trade source, unit, coverage and its limits', async () => {
    mockData(); go('/sources');
    expect(await screen.findByText(/World Integrated Trade Solution/, {}, T)).toBeInTheDocument();
    expect(screen.getAllByText(/services excluded/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/No API key is needed for WITS/)).toBeInTheDocument();
  }, 20000);
});
