# Environment variables & bindings

AegisGrid needs **no API keys and has no frontend secrets**.

| Name | Kind | Required | Purpose |
|---|---|---|---|
| `AI` | Workers AI binding | Optional | Enables AI-written assistant answers. Declared in `wrangler.toml` (`[ai] binding = "AI"`). Without it, the assistant returns retrieved records. |
| `AI_MODEL` | Plain variable | Optional | Workers AI model ID. Default `@cf/google/gemma-4-26b-a4b-it` (set in `wrangler.toml [vars]`). |
| `ASSETS` | Provided by Pages | Automatic | Lets Functions read `/data/*` snapshots. |

- `.env.example` documents the same list.
- For `wrangler pages dev`, put variables in a git-ignored `.dev.vars` file.
- The Vite frontend reads no `import.meta.env` values; a test enforces this.

## Build environment

| Requirement | Value | Where it is set |
|---|---|---|
| Node.js | `>=22.22.2 <23` | `package.json` `engines`, `.nvmrc`, `.node-version`, `.npmrc` (`engine-strict=true`) |
| npm | 10+ | ships with Node 22 |
| Python (data pipeline and data tests only) | 3.11+ | `pipeline/requirements.txt` |
| Cloudflare Pages build variable (Git-connected builds only) | `NODE_VERSION=22.22.2` optional; `.node-version` already pins it | Pages → Settings → Environment variables |
