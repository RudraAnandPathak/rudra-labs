#!/usr/bin/env node
// OPTIONAL: publishes a starter set of sample problems through the real admin API,
// so a fresh deployment has something to explore. Nothing here is built into the app;
// every problem can be edited or deleted from the publisher dashboard afterwards.
//   API_URL=https://api.example.com ADMIN_PASSWORD=... node scripts/seed-sample.mjs
const API = (process.env.API_URL ?? 'http://localhost:8787').replace(/\/$/, '');
const PASSWORD = process.env.ADMIN_PASSWORD;
if (!PASSWORD) {
  console.error('Set ADMIN_PASSWORD');
  process.exit(2);
}

async function call(method, path, body, token) {
  const isForm = body instanceof FormData;
  const res = await fetch(API + path, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${JSON.stringify(json)}`);
  return json;
}

const daysAgo = (n) => new Date(Date.now() - n * 86400_000).toISOString();

const INCIRCLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 250" font-family="Georgia, serif" font-size="15">
<rect width="320" height="250" fill="#ffffff"/>
<polygon points="40,210 280,210 40,30" fill="none" stroke="#1b2438" stroke-width="2"/>
<polyline points="40,192 58,192 58,210" fill="none" stroke="#1b2438" stroke-width="1.2"/>
<circle cx="100" cy="150" r="60" fill="none" stroke="#9a7428" stroke-width="2"/>
<circle cx="100" cy="150" r="2.5" fill="#9a7428"/>
<line x1="100" y1="150" x2="100" y2="210" stroke="#9a7428" stroke-width="1.2" stroke-dasharray="4 3"/>
<text x="106" y="186" fill="#9a7428" font-style="italic">r</text>
<text x="150" y="232" fill="#1b2438">4</text>
<text x="18" y="125" fill="#1b2438">3</text>
<text x="168" y="112" fill="#1b2438">5</text>
</svg>`;

const PROBLEMS = [
  {
    slug: 'number-theory',
    at: 40,
    difficulty: 2,
    question_type: 'mcq',
    featured: false,
    title: 'The last digit of a large power',
    statement: 'What is the units digit of $7^{2026}$?',
    options: ['$1$', '$3$', '$7$', '$9$'],
    correct_option: 'D',
    explanation:
      'The units digits of $7^1, 7^2, 7^3, 7^4, \\dots$ are $7, 9, 3, 1$ and then repeat with period $4$.\n\nSince $2026 \\equiv 2 \\pmod 4$, the units digit of $7^{2026}$ matches that of $7^2 = 49$, which is $\\mathbf{9}$.',
  },
  {
    slug: 'algebra',
    at: 36,
    difficulty: 1,
    question_type: 'numerical',
    title: 'Squares of the roots',
    statement: 'Let $a$, $b$ and $c$ be the roots of\n\n$$x^3 - 6x^2 + 11x - 6 = 0.$$\n\nCompute $a^2 + b^2 + c^2$.',
    numeric_answer: '14',
    tolerance_mode: 'exact',
    explanation:
      'By Vieta’s formulas, $a+b+c = 6$ and $ab+bc+ca = 11$. Therefore\n\n$$a^2+b^2+c^2 = (a+b+c)^2 - 2(ab+bc+ca) = 36 - 22 = 14.$$\n\n(Indeed the roots are $1, 2, 3$.)',
  },
  {
    slug: 'geometry',
    at: 31,
    difficulty: 3,
    question_type: 'mcq',
    featured: true,
    diagram: true,
    title: 'A circle inside the 3–4–5 triangle',
    statement: 'A circle is inscribed in a right triangle with legs $3$ and $4$, as shown in the diagram. What is its radius $r$?',
    options: ['$1$', '$\\tfrac{6}{5}$', '$\\tfrac{3}{2}$', '$2$'],
    correct_option: 'A',
    explanation:
      'For any triangle, $r = \\dfrac{\\text{Area}}{s}$ where $s$ is the semiperimeter. Here the area is $\\tfrac12 \\cdot 3 \\cdot 4 = 6$ and $s = \\tfrac{3+4+5}{2} = 6$, so $r = 1$.\n\nFor a right triangle there is also the shortcut $r = \\dfrac{a+b-c}{2} = \\dfrac{3+4-5}{2} = 1$.',
  },
  {
    slug: 'physics',
    at: 27,
    difficulty: 2,
    question_type: 'numerical',
    title: 'How long does the stone fall?',
    statement:
      'A stone is released from rest at a height of $h = 45\\,\\text{m}$. Neglecting air resistance and taking $g = 9.81\\,\\text{m/s}^2$, how many seconds pass before it reaches the ground?\n\nGive your answer to two decimal places.',
    numeric_answer: '3.0289',
    tolerance_mode: 'absolute',
    tolerance: 0.01,
    explanation: 'From $h = \\tfrac12 g t^2$,\n\n$$t = \\sqrt{\\frac{2h}{g}} = \\sqrt{\\frac{90}{9.81}} \\approx 3.03\\,\\text{s}.$$',
  },
  {
    slug: 'probability-statistics',
    at: 22,
    difficulty: 3,
    question_type: 'mcq',
    title: 'A prime total',
    statement: 'Two fair six-sided dice are rolled. What is the probability that the sum of the two faces is a prime number?',
    options: ['$\\tfrac13$', '$\\tfrac{7}{18}$', '$\\tfrac{5}{12}$', '$\\tfrac12$'],
    correct_option: 'C',
    explanation:
      'The prime sums are $2, 3, 5, 7, 11$, which occur in $1, 2, 4, 6, 2$ ways respectively: $15$ of the $36$ equally likely outcomes.\n\n$$P = \\frac{15}{36} = \\frac{5}{12}.$$',
  },
  {
    slug: 'computer-science',
    at: 18,
    difficulty: 2,
    question_type: 'mcq',
    title: 'Binary search, worst case',
    statement:
      'A sorted array holds $1000$ distinct integers. In the worst case, how many element comparisons does a standard binary search need to decide whether a given value is present?',
    options: ['$9$', '$10$', '$11$', '$500$'],
    correct_option: 'B',
    explanation:
      'Each comparison at least halves the remaining range. After $k$ comparisons binary search can distinguish up to $2^k - 1$ positions, so we need the least $k$ with $2^k - 1 \\ge 1000$, namely $k = \\lceil \\log_2 1001 \\rceil = 10$.',
  },
  {
    slug: 'programming-logic',
    at: 14,
    difficulty: 3,
    question_type: 'numerical',
    title: 'Tracing an accumulator',
    statement:
      'What value does `x` hold after this program runs?\n\n```python\nx = 0\nfor i in range(1, 101):\n    if i % 3 == 0 or i % 5 == 0:\n        x += i\n```',
    numeric_answer: '2418',
    tolerance_mode: 'exact',
    explanation:
      'The loop sums the multiples of $3$ or $5$ from $1$ to $100$. By inclusion–exclusion:\n\n- multiples of $3$: $3 + 6 + \\dots + 99 = 3 \\cdot \\tfrac{33 \\cdot 34}{2} = 1683$\n- multiples of $5$: $5 \\cdot \\tfrac{20 \\cdot 21}{2} = 1050$\n- multiples of $15$ (counted twice): $15 \\cdot \\tfrac{6 \\cdot 7}{2} = 315$\n\nSo $x = 1683 + 1050 - 315 = 2418$.',
  },
  {
    slug: 'logical-reasoning',
    at: 10,
    difficulty: 2,
    question_type: 'mcq',
    title: 'Knights and knaves',
    statement:
      'On an island, knights always tell the truth and knaves always lie. You meet two inhabitants, $A$ and $B$. $A$ says: “We are both knaves.”\n\nWhat are $A$ and $B$?',
    options: ['$A$ is a knight, $B$ is a knave', '$A$ is a knave, $B$ is a knight', 'Both are knaves', 'Both are knights'],
    correct_option: 'B',
    explanation:
      'If $A$ were a knight, the statement would be true, making $A$ a knave: a contradiction. So $A$ is a knave and the statement is false, meaning they are **not** both knaves. Hence $B$ is a knight.',
  },
  {
    slug: 'scientific-thinking',
    at: 7,
    difficulty: 2,
    question_type: 'numerical',
    title: 'What remains after three half-lives',
    statement:
      'Carbon-14 has a half-life of about $5730$ years. What fraction of the original carbon-14 remains in a sample after $17\\,190$ years?\n\nAnswer as a decimal.',
    numeric_answer: '0.125',
    tolerance_mode: 'absolute',
    tolerance: 0.001,
    explanation:
      '$17\\,190 = 3 \\times 5730$, i.e. exactly three half-lives, so the remaining fraction is $\\left(\\tfrac12\\right)^3 = 0.125$.',
  },
  {
    slug: 'number-theory',
    at: 4,
    difficulty: 4,
    question_type: 'numerical',
    featured: true,
    title: 'Three final digits',
    statement: 'Find the last three digits of $3^{2026}$.\n\nEnter them as an integer between $0$ and $999$.',
    numeric_answer: '329',
    tolerance_mode: 'exact',
    explanation:
      'Work modulo $8$ and modulo $125$, then combine with the Chinese remainder theorem.\n\n- Mod $8$: $3^2 \\equiv 1$, so $3^{2026} \\equiv 1$.\n- Mod $125$: $\\varphi(125) = 100$, so $3^{2026} \\equiv 3^{26}$. Computing, $3^{5} = 243 \\equiv -7$, $3^{10} \\equiv 49$, $3^{20} \\equiv 2401 \\equiv 26$, and $3^{26} = 3^{20}\\cdot 3^{5}\\cdot 3 \\equiv 26 \\cdot (-7) \\cdot 3 = -546 \\equiv 79$.\n\nThe unique $x < 1000$ with $x \\equiv 79 \\pmod{125}$ and $x \\equiv 1 \\pmod 8$ is $x = 329$.',
  },
  {
    slug: 'mathematics',
    at: 2,
    difficulty: 5,
    question_type: 'numerical',
    featured: true,
    title: 'The sophomore’s dream',
    statement: 'Evaluate\n\n$$\\int_0^1 x^x \\, dx$$\n\nto six decimal places.',
    numeric_answer: '0.7834305107',
    tolerance_mode: 'absolute',
    tolerance: 0.000001,
    explanation:
      'Write $x^x = e^{x \\ln x} = \\sum_{n \\ge 0} \\frac{(x\\ln x)^n}{n!}$ and integrate term by term using\n\n$$\\int_0^1 x^n (\\ln x)^n \\, dx = \\frac{(-1)^n n!}{(n+1)^{n+1}}.$$\n\nThis gives Johann Bernoulli’s identity\n\n$$\\int_0^1 x^x\\,dx = \\sum_{n=1}^{\\infty} (-1)^{n+1} n^{-n} = 1 - \\tfrac14 + \\tfrac1{27} - \\tfrac1{256} + \\cdots \\approx 0.783431.$$',
  },
  {
    slug: 'physics',
    at: 1,
    difficulty: 4,
    question_type: 'mcq',
    title: 'Escape from a larger world',
    statement:
      'A planet has the same average density as Earth but twice Earth’s radius. How does its escape velocity compare with Earth’s?',
    options: ['$\\sqrt{2}$ times as large', '$2$ times as large', '$2\\sqrt{2}$ times as large', '$4$ times as large'],
    correct_option: 'B',
    explanation:
      '$v_{\\text{esc}} = \\sqrt{2GM/R}$ and $M = \\tfrac43 \\pi R^3 \\rho$, so $v_{\\text{esc}} = R\\sqrt{\\tfrac{8}{3}\\pi G \\rho}$, which is proportional to $R$ at fixed density. Doubling the radius doubles the escape velocity.',
  },
];

const { token } = await call('POST', '/api/admin/login', { password: PASSWORD });
const { items: cats } = await call('GET', '/api/admin/categories', undefined, token);
const catId = Object.fromEntries(cats.map((c) => [c.slug, c.id]));

for (const p of PROBLEMS) {
  const { slug, at, diagram, ...body } = p;
  const { problem } = await call(
    'POST',
    '/api/admin/problems',
    { ...body, category_id: catId[slug], publish: { mode: 'schedule', at: daysAgo(at) } },
    token,
  );
  if (diagram) {
    const fd = new FormData();
    fd.append('file', new Blob([INCIRCLE_SVG], { type: 'image/svg+xml' }), 'incircle.svg');
    fd.append('alt', 'Right triangle with legs 3 and 4 and its inscribed circle of radius r');
    fd.append('problem_id', String(problem.id));
    await call('POST', '/api/admin/assets', fd, token);
  }
  console.log(`Published ${problem.number_label}: ${problem.title}`);
}
console.log(`\nDone. ${PROBLEMS.length} sample problems published.`);
