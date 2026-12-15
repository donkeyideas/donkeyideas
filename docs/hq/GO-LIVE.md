# Donkey Ideas HQ: go-live checklist

Branch `feat/hq` builds HQ inside the dashboard app: a Today screen, a briefing,
one page per project, Ask, and an Engine room, plus a daily agent that reads every
product read-only and writes the briefing with Claude. Until step 4 is done every
HQ screen shows clearly labelled sample data.

About 2 to 3 hours, all in one sitting. Steps 1 and 2 are the only ones with a
security deadline.

---

## 1. Kill the leaked credentials (do this first)

The repo is public and its history contains working credentials for three
databases that are **not** the live dashboard database. This branch removes them
from the current files. History still has them, so make them useless:

| What | Where it leaked | Do |
|---|---|---|
| Neon Postgres (pre-Supabase) + Stack Auth secret key | `Import.env.txt`, setup docs | Delete the Neon project and the Stack Auth project if unused; otherwise reset the password and rotate the key |
| Old Supabase project `ncjsexetlyzmgiqqdcpu` (two passwords) | old docs and `packages/database/*.js` | Delete it if unused; otherwise reset its database password |
| Prisma Postgres at `db.prisma.io` | old docs | Delete it if unused; otherwise rotate |

Optional: make the repo private (GitHub, Settings, Danger Zone, Change
visibility). It stops new exposure but does not undo old exposure.

## 2. HQ tables in the dashboard database

In the Supabase project the dashboard's `DATABASE_URL` points at, open the SQL
editor and run **`docs/hq/sql/02-hq-tables.sql`**. It creates `hq_item_states`,
adds a `report` column to `portfolio_briefings`, and creates that table too if the
June migration was never pushed. Safe to run twice.

## 3. One read-only login per product database

In each product's Supabase project, run **`docs/hq/sql/01-readonly-login.sql`**
after replacing `CHANGE_ME` with a new random password (a different one per
project is best). It creates `hq_reader`, which can only SELECT. Tested: writes
are refused, and rows behind row-level security are readable.

Then build the connection string from that project's **Connect** button in
Supabase (Transaction pooler, port 6543). Change only the user and password:

```
postgresql://hq_reader.<project-ref>:<password>@<pooler-host>:6543/postgres
```

| Product | Env var | Supabase project | Pooler host (if known) |
|---|---|---|---|
| ArguFight | `HQ_DB_ARGUFIGHT` | ArguFight's | from Connect |
| Go Virall | `HQ_DB_GOVIRAL` | Go Virall's | from Connect |
| Donkey Marble Racing | `HQ_DB_MARBLE` | Donkey Racing `lywxkysvwxfhfqowtfka` | from Connect |
| Bet Tape (Betting Log) | `HQ_DB_BETTAPE` | `kzbagscsnmtwcwpkqlok` | aws-0-us-east-1.pooler.supabase.com |
| Top Viso (ASO) | `HQ_DB_TOPVISO` | `qrtbfhhhilcoeovdubqb` | aws-1-us-east-1.pooler.supabase.com |
| OpticRank | `HQ_DB_OPTICRANK` | `rkwrrvizkoipctdqsoby` | aws-1-us-east-1.pooler.supabase.com |
| Julyu | `HQ_DB_JULYU` | Julyu's | from Connect |
| Basktball | `HQ_DB_BASKTBALL` | Basktball's | from Connect |
| CFB Social | `HQ_DB_CFBSOCIAL` | `lazwferoamyntvrgsqcu` | aws-0-us-west-2.pooler.supabase.com |
| Jetdale | `HQ_DB_JETDALE` | `bhvjmqteoogbtvqqical` | aws-1-us-east-1.pooler.supabase.com |
| Buildwrk | `HQ_DB_BUILDWRK` | Construction's | from Connect |
| Kamioi | `HQ_DB_KAMIOI` | Kamioi's | from Connect |
| All four Unity games | `HQ_DB_GAMES` | Donkey Games `qrmqwbmdudscoxmlaftr` | from Connect |

A product with no login still shows up, marked "No login yet". Add them in any
order; each one lights up on the next run.

## 4. Vercel environment (project `donkeyideas`)

| Var | Needed | Value |
|---|---|---|
| `ANTHROPIC_API_KEY` | yes, for the written briefing and Ask | Claude Console, Keys. Without it HQ still runs with code-written text |
| `CRON_SECRET` | yes, for the schedule | any long random string |
| `HQ_DB_*` | one per product | from step 3 |
| `HQ_MONTHLY_BUDGET_USD` | no (default 120) | HQ stops calling the model at this amount per cycle |
| `HQ_CYCLE_START_DAY` | no (default 1) | the day of the month your API credit arrives |
| `HQ_MODEL` / `HQ_DEEP_MODEL` | no | defaults `claude-sonnet-5-5` / `claude-opus-5-5` (Sundays) |
| `GITHUB_TOKEN` | recommended | fine-grained token, read-only Contents + Deployments on the donkeyideas repos. Without it private repos show no commits or deploys |
| `SUPABASE_ACCESS_TOKEN` | optional | supabase.com, Account, Access tokens. Lets HQ say "paused by Supabase" |
| `SENDGRID_API_KEY` or `RESEND_API_KEY` | for the morning email | plus `PORTFOLIO_EMAIL_FROM` (verified sender) and `PORTFOLIO_EMAIL_TO` |
| `NEXT_PUBLIC_APP_URL` | for the email button | e.g. `https://www.donkeyideas.com` |
| `HQ_SITE_BETTAPE` | optional | Bet Tape's public URL, so the watchdog can check it |

In the Claude Console: give HQ's key its own workspace, set a spend limit on it,
and keep auto-reload off.

## 5. Merge and deploy

Merge `feat/hq` into `main` and push. Then in Vercel, project `donkeyideas`,
Settings, Cron Jobs: three jobs should be listed (11:00, 17:00, 23:00 UTC = 6 AM,
noon and 6 PM New York in winter). The schedule is in both `vercel.json` and
`apps/dashboard/vercel.json`, so it registers whichever folder Vercel builds from.
The June cron was only in `apps/dashboard/vercel.json`, which is likely why it
never ran.

## 6. First run and test pass

1. Log in. You land on **Today** (sample data until the first real run).
2. Press **Run the agent now**. About two minutes. The sample banner disappears.
3. Check each product page; anything marked "Error" lists the reason under
   Collection notes. Send me those and I fix the reader.
4. Mark an item done, snooze one, open Ask and try a question.
5. Next morning: check the email and the Engine room cost line.

---

## What changed in the code

- `apps/dashboard/src/lib/hq/`: watchdog, flags, brain (Claude), run, Ask, email, state, sample data
- `apps/dashboard/src/lib/portfolio/readers/`: read-only Postgres backend for every reader, new readers for Bet Tape, Marble Racing and the Unity games, ArguFight health from its own cron log, probes, invariants and analyst report
- `apps/dashboard/src/components/hq/` and `app/app/today`, `app/app/hq/*`: the screens, Ctrl K switcher
- Sidebar: Today, Projects, Money, More. Every old page is still there under Money or More
- Login now lands on Today
- Removed `Import.env.txt` and `Import1.env.txt`; scrubbed leaked passwords from 5 docs and scripts
