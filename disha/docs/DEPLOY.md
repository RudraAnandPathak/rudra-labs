# Deploying Disha (Boards + JEE/NEET + Abroad)

Everything runs on Cloudflare's free plan, plus a free Google AI Studio key.

## 1. Put the folder in your repo

Copy this `disha/` folder into your `rudra-labs` monorepo (e.g. `~/RudraLabs/disha`).

## 2. Create the Pages project and deploy

```bash
cd ~/RudraLabs/disha
npx wrangler login              # once
npx wrangler pages project create disha --production-branch main
npx wrangler pages deploy       # reads wrangler.toml (output dir = public)
```

`wrangler.toml` already declares the Analytics Engine binding `EVENTS` → dataset `disha_events`. The dataset is created automatically the first time an event is written.

> If the name `disha` is taken on pages.dev, use another project name (and change `name` in wrangler.toml).

## 3. Add the secrets

```bash
npx wrangler pages secret put GEMINI_API_KEY --project-name disha   # Google AI Studio key
npx wrangler pages secret put ADMIN_KEY --project-name disha        # long random string, e.g. `openssl rand -hex 24`
npx wrangler pages secret put CF_ACCOUNT_ID --project-name disha    # Cloudflare dashboard → Account home → Account ID
npx wrangler pages secret put CF_API_TOKEN --project-name disha     # see step 4
npx wrangler pages deploy                                           # redeploy so the secrets apply
```

## 4. API token for the admin dashboard

Cloudflare dashboard → My Profile → API Tokens → Create Token → **Custom token**:
- Permissions: **Account → Account Analytics → Read**
- Account resources: your account
Only this permission; nothing else.

## 5. Turn on Cloudflare Web Analytics (traffic, referrers, devices)

Dashboard → Workers & Pages → `disha` → **Metrics** → enable **Web Analytics**. Cloudflare injects its script automatically; the site's Content-Security-Policy (`public/_headers`) already allows it.

## 6. Check it

- `https://<project>.pages.dev/` → home
- `/boards/` → pick Physics → *High-yield topics* → pick a chapter (first load calls Gemini; second load says cached)
- `/boards/` → *My study plan* → Build my plan → the AI report appears under the plan
- `/india/` → JEE: enter section marks → college list + AI counselling report; NEET tab the same
- `/abroad/` → add a preset list → Check my chances → AI report; Essay review → paste an essay → Read it; Hook test
- `/admin/` → enter ADMIN_KEY → numbers appear (Analytics Engine data can take a minute or two to show up)

## Local development

```bash
cp .dev.vars.example .dev.vars    # fill in GEMINI_API_KEY and ADMIN_KEY
npx wrangler pages dev            # http://localhost:8788
node tests/planner.test.mjs       # planner + data consistency tests
```

## GitHub Actions (your monorepo)

Add a job like your other projects:
`npx wrangler pages deploy disha/public --project-name disha` won't pick up `functions/` from a different working directory, so run it **from inside** the folder: `working-directory: disha` then `npx wrangler pages deploy`.

## Gemini models and limits

- Default model: `GEMINI_MODEL = "gemini-flash-latest"`, fallback `gemini-flash-lite-latest` (in wrangler.toml `[vars]`). Google's `-latest` aliases follow the newest Flash release, so the site doesn't break when a model is retired. To pin a specific model, change the var.
- The free tier has low daily request limits per model. The site protects them: chapter predictions are cached 7 days at the edge; each visitor is soft-limited (30 chapter predictions and 12 AI reports per hour); and if Gemini refuses, the student still gets the full plan.
- **Privacy note:** on Gemini's free tier, Google may use prompts to improve its products. Disha sends only subject, chapter ratings and numbers — no names or personal data. If usage grows, switching the key to a paid (billing-enabled) project gives higher limits and different data handling.
