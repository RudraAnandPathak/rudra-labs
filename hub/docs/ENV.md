# Environment and bindings

| Name | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | build env | Canonical origin for metadata, sitemap, OG. Default `https://rudra-labs.pages.dev`. Set it to your real domain. |
| `DB` | Pages D1 binding (`wrangler.toml`) | D1 database `rudra-labs-contact`, stores contact messages. |
| `IP_SALT` | Pages secret (optional) | Salt for hashing IPs used in rate limiting. Raw IPs are never stored. |

No API keys are used by this site. Never commit secrets; set `IP_SALT` with `npx wrangler pages secret put IP_SALT`.
