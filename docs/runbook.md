# Emergency guide

Something is wrong with the store. Start here, stay calm, one step at a time. You can also give this file to Claude and say what you see.

**First rule: don't delete anything.** A broken thing can be repaired, a deleted one often can't.

## Which problem is it?

| What you see | Go to |
|---|---|
| The site broke right after an update | A |
| The site is down and we changed nothing | B |
| Orders or products are gone or wrong | C (less than 6 hours ago) or D |
| A password or key leaked | E |
| An email from Sentry | F |

---

## A. Go back to the previous version (1 minute)

1. Open [Vercel → home-care → Deployments](https://vercel.com/hamzaabuzaid0s-projects/home-care/deployments).
2. On the live one ("Current"), click **⋯ → Instant Rollback** and confirm.

The free plan can only go back **one** version. This changes the site, not the orders. After a rollback, new uploads don't go live by themselves until you click **Undo Rollback** or promote a newer version.

## B. The site is down and nobody changed anything

1. Is it one of our suppliers? [Vercel status](https://www.vercel-status.com) · [Neon status](https://neonstatus.com) (database) · [Paymob](https://paymob.com) (card payments only).
2. If one of them has a problem, wait. Nothing on our side will help.
3. If all are fine: look in [Sentry → Issues](https://homecare-ah.sentry.io/issues/) for the reason, and in Vercel → home-care → **Logs**. They are kept for only 1 hour, so copy what you see.

## C. Undo a mistake in the database from the last 6 hours

Neon remembers every change for 6 hours. Open the [Neon console](https://console.neon.tech) → the project → **Backup & Restore**, and choose a time just **before** the mistake. Orders that arrived after that time disappear from the store, so write them down first (they are also in Telegram).

## D. Restore a nightly backup

GitHub makes a locked copy every night and keeps it for 90 days. You need your key file: \
`Documents\HomeCare backup key\homecare-backup-key.txt`

**1. Download a copy.** [GitHub → Actions → Backup](https://github.com/hamzaabuzaid0/HomeCare/actions/workflows/backup.yml) → choose a night → **database** at the bottom → unzip it.

**2. Look inside, safely.** This opens it in a temporary database on your computer and changes nothing:

```powershell
npm run backup:restore -- "C:\path\to\homecare-2026-12-13T0117.sql.age"
```

**3. Put it into a NEW database.** Never on top of the old one: the tool refuses that, and you may still need the old data.

- In Neon, create a new, empty project (Frankfurt, PostgreSQL 18). Copy its connection string with **Connection pooling off**.
- Then run:

```powershell
$env:RESTORE_DATABASE_URL = Get-Clipboard
```

```powershell
npm run backup:restore -- "C:\path\to\homecare-2026-12-13T0117.sql.age"
```

**4. Point the store to it.** Vercel → home-care → Settings → Environment Variables: replace `DATABASE_URL` (pooling off) and `DATABASE_URL_POOLED` (pooling on) for Production, then redeploy. Also update `.env.local`.

**5. Start the backups again.** The new database needs its own read-only login: `npm run backup:create-login`, then replace `BACKUP_DATABASE_URL` in GitHub → Settings → Secrets and variables → Actions.

**What is lost:** orders made after that night's copy (look in Telegram and Paymob). Everyone has to sign in again.

**Uploaded photos** are saved on Sundays as **photos**, kept for 30 days.

## E. A password or key leaked

Make a new one first, put it in Vercel (as **Secret**) and in `.env.local`, redeploy, check that the store works, and only then delete the old one.

| Key | Where to make a new one |
|---|---|
| Database | Neon → Roles → reset password |
| Backup login | `npm run backup:create-login` (the old password stops working at once) |
| Trial database | Neon → project **homecare-trial** → Roles → reset password. In Vercel, replace only the two **Preview** entries (`DATABASE_URL`, `DATABASE_URL_POOLED`) |
| Paymob, Resend | Their dashboards → API keys |
| Telegram | @BotFather → `/revoke` |
| `BETTER_AUTH_SECRET` | Any long random text. Everyone is signed out, and 2FA has to be set up again |
| Backup key file | Ask for help: older backups still need the old key |

## F. An email from Sentry

Sentry is our alarm. It sends two kinds of email:

- **"Downtime detected"**: the home page of the live store failed 3 checks in a row (one every 5 minutes, so about 15 minutes). Open the store on your phone with Wi-Fi off. Does it open? Then it has probably recovered already. If not: B, or A if we just updated.
- **An error** (for example `TypeError: …`): something broke for someone. Open the report from the email and look at two lines: **environment** (`production` = the live store, `preview` = only the trial version) and **route** or **url** (which page). Then try that page yourself.

One strange error from the live store is often a robot or an old browser. Hurry when the number of **Events** keeps growing, or when the page is the checkout.

Reports never contain a customer's name, phone, email, address or order link. Fixed it? Click **Resolve**: if it ever comes back, you get a new email.
