// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import fs from 'node:fs';
import path from 'node:path';
import App from '../src/App';

const dataDir = path.join(__dirname, '../public/data');
let askReply: unknown = null;
beforeEach(() => {
  cleanup(); localStorage.clear();
  vi.stubGlobal('fetch', async (url: string, init?: { method?: string }) => {
    if (String(url).startsWith('/api/ask')) return new Response(JSON.stringify(askReply), { status: 200 });
    const m = /\/data\/(.+)\.json$/.exec(String(url));
    if (!m) return new Response('nf', { status: 404 });
    return new Response(fs.readFileSync(path.join(dataDir, m[1] + '.json'), 'utf8'), { status: 200 });
  });
});
const at = (route: string) => render(<MemoryRouter initialEntries={[route]}><App /></MemoryRouter>);

describe('pages render from real data', () => {
  it('home page', async () => { at('/'); expect(await screen.findByText(/A bridge between the Constitution/)).toBeTruthy(); });
  it('Article 21 shows original text, explanation and linked judgments', async () => {
    at('/constitution/article/21');
    expect(await screen.findByRole('heading', { name: /Article 21 – Protection of life/ })).toBeTruthy();
    expect(await screen.findByText(/No person shall be deprived of his life or personal liberty/)).toBeTruthy();
    expect(await screen.findByText(/Simplified explanation written by Rudra Labs/)).toBeTruthy();
    expect(await screen.findByText(/Maneka Gandhi/)).toBeTruthy();
  });
  it('Article 124A displays the struck-down warning', async () => {
    at('/constitution/article/124A');
    expect(await screen.findByText(/Legal status: struck-down/)).toBeTruthy();
  });
  it('unknown article shows a helpful message', async () => { at('/constitution/article/9999'); expect(await screen.findByText(/no Article “9999”/)).toBeTruthy(); });
  it('records opened articles in local storage', async () => { at('/constitution/article/14'); await screen.findByRole('heading', { name: /Article 14/ }); expect(JSON.parse(localStorage.getItem('seen-articles')!)).toContain('14'); });
  it('judgment explorer filters by article', async () => {
    at('/judgments'); await screen.findByText(/Kesavananda/);
    fireEvent.change(screen.getByLabelText('Article'), { target: { value: '370' } });
    await waitFor(() => expect(screen.queryByText(/Kesavananda/)).toBeNull());
    expect(screen.getAllByText(/Article 370/).length).toBeGreaterThan(0);
  });
  it('amendment tracker lists 106 amendments', async () => { at('/amendments'); expect(await screen.findByText(/Constitution \(106th\) Amendment|One Hundred and Sixth/)).toBeTruthy(); });
  it('know-your-rights opens a topic with legal basis', async () => {
    at('/know-your-rights'); fireEvent.click(await screen.findByText('If you are arrested or detained'));
    expect(await screen.findByText(/Legal basis/)).toBeTruthy(); expect(screen.getByText(/D.K. Basu/)).toBeTruthy();
  });
  it('RTI assistant builds a draft as the user types', async () => {
    at('/rti'); fireEvent.change(screen.getByLabelText(/Public authority/), { target: { value: 'Municipal Corporation' } });
    expect(screen.getAllByText(/Municipal Corporation/).length).toBeGreaterThan(0);
  });
  it('quiz runs a round and stores the result', async () => {
    at('/quiz'); fireEvent.click(await screen.findByText('Start a round'));
    for (let i = 0; i < 10; i++) { const opts = await screen.findAllByRole('button', { name: /.+/ }); const opt = opts.find((b) => b.classList.contains('opt'))!; fireEvent.click(opt); fireEvent.click(screen.getByRole('button', { name: i === 9 ? 'Finish' : 'Next' })); }
    expect(await screen.findByText(/Round complete/)).toBeTruthy();
    expect(JSON.parse(localStorage.getItem('quiz-stats')!).played).toBe(1);
  });
  it('Janpratinidhi lists records, filters and shows provenance', async () => {
    at('/janpratinidhi'); expect(await screen.findByText(/secondary source/)).toBeTruthy();
    fireEvent.change(await screen.findByLabelText('Name or constituency'), { target: { value: 'Droupadi' } });
    const btn = await screen.findByRole('button', { name: 'Droupadi Murmu' }); fireEvent.click(btn);
    expect(await screen.findByText(/Report an error/)).toBeTruthy(); expect(screen.getByText(/secondary source, unverified/)).toBeTruthy();
  });
  it('Janpratinidhi state map shows the Chief Minister', async () => {
    at('/janpratinidhi'); fireEvent.click(await screen.findByText('State map')); fireEvent.click(await screen.findByLabelText('Kerala'));
    expect(await screen.findByText(/Chief Minister:/)).toBeTruthy();
  });
  it('module status page renders', async () => { at('/status'); expect(await screen.findByText(/Fully implemented and tested/)).toBeTruthy(); });
});

describe('Samvidhaan Says page', () => {
  it('shows citations and the disclaimer for a grounded answer', async () => {
    askReply = { mode: 'ai-grounded', answer: 'Article 21 protects life and personal liberty.', citations: [{ id: 'art:21', title: 'Article 21 - Protection of life and personal liberty', type: 'article', quote: 'No person shall be deprived of his life', source: 'Constitution of India', url: '/constitution/article/21' }], notices: [], disclaimer: 'Not legal advice.' };
    at('/ask'); fireEvent.change(screen.getByLabelText(/Your question/), { target: { value: 'What is Article 21?' } }); fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
    expect(await screen.findByText(/AI-written, checked against the sources/)).toBeTruthy(); expect(screen.getByText(/No person shall be deprived/)).toBeTruthy(); expect(screen.getAllByText('Not legal advice.').length).toBeGreaterThan(0);
  });
  it('shows a refusal clearly', async () => {
    askReply = { mode: 'refused', answer: 'I could not find a source.', citations: [], notices: [], disclaimer: 'x' };
    at('/ask'); fireEvent.change(screen.getByLabelText(/Your question/), { target: { value: 'pizza' } }); fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
    expect(await screen.findByText('No supported answer')).toBeTruthy();
  });
  it('shows an error when the service is unreachable', async () => {
    vi.stubGlobal('fetch', async () => { throw new Error('offline'); });
    at('/ask'); fireEvent.change(screen.getByLabelText(/Your question/), { target: { value: 'x y' } }); fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });
});
