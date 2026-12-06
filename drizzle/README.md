# Hero banner database setup

The hero banner table is defined in `src/db/schema.ts`. The SQL reference migration is in `0001_hero_banners.sql`.

## Local SQLite database

From the project root in PowerShell:

```powershell
npm install
$env:DATABASE_URL = "file:./dev.db"
npm run db:push
```

## Production Turso database

Set the production database credentials in your terminal session, then push the schema:

```powershell
$env:TURSO_DATABASE_URL = "libsql://YOUR-DATABASE.turso.io"
$env:TURSO_AUTH_TOKEN = "YOUR-TURSO-AUTH-TOKEN"
npm run db:push
```

Use the same Turso database URL and token configured for the production deployment. Do not commit credentials. Run the schema push once before activating a hero banner in the admin dashboard.

The new admin page is available at `/admin/hero` and requires a SUPER_ADMIN account. Uploaded images use the existing admin upload endpoint and therefore require the Cloudinary environment variables on Vercel.
