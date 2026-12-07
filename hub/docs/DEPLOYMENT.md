# Deployment (Cloudflare Pages + D1)

1. **Create the database** once: `npx wrangler d1 create rudra-labs-contact`. Paste the printed `database_id` into `wrangler.toml`.
2. **Apply the schema**: `npm run db:migrate:remote`.
3. **Create the Pages project** and deploy:
   ```bash
   npm run build
   npx wrangler pages deploy out --project-name rudra-labs
   ```
   Or connect the repo in the dashboard: build command `npm run build`, output directory `out`, env `NEXT_PUBLIC_SITE_URL=https://your-domain`.
4. **Bind D1** (dashboard connections only): Pages project → Settings → Bindings → D1 → variable `DB` → `rudra-labs-contact`. (`wrangler pages deploy` picks it up from `wrangler.toml`.)
5. Optional: `npx wrangler pages secret put IP_SALT`.

## Reading contact messages

```bash
npx wrangler d1 execute rudra-labs-contact --remote --command "SELECT id, created_at, name, email, subject, message FROM contact_messages ORDER BY id DESC LIMIT 20"
npx wrangler d1 execute rudra-labs-contact --remote --command "UPDATE contact_messages SET handled = 1 WHERE id = 3"
```

The form protects itself with a honeypot field, a minimum fill time, validation, a same-origin check and a 5-per-hour limit per hashed IP.
