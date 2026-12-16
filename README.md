# Money Manager

React + Vite app with Supabase (database + login) and hosting on Vercel.

---

## 1. Create the Supabase project

1. Sign up at [supabase.com](https://supabase.com) and click **New project**.
2. Choose the **Mumbai** region (closest to India) and save the database password safely.

## 2. Create the tables

1. In Supabase, open **SQL Editor → New query**.
2. Paste the full contents of `schema.sql` (this creates both the `transactions` and `loans` tables) and click **Run**.

> Already ran the old `schema.sql` earlier? Then run only `loans.sql`, plus these two lines if you haven't yet:
>
> ```sql
> grant usage on schema public to authenticated;
> grant select, insert, update, delete on public.transactions to authenticated;
> ```

For both new and existing databases, run `loan_repayments.sql` in the Supabase SQL Editor after the `loans` table exists. This adds repayment history and the function that saves repayments, remaining balances, and ledger entries together. Existing returned loans are preserved as full repayments without adding duplicate ledger entries. The migration can be run again safely.

## 3. Create your login (only you)

1. Go to **Authentication → Users → Add user**.
2. Enter your email and a strong password, then tick **Auto confirm**.
3. Go to **Authentication → Sign In / Providers** and turn **OFF** "Allow new users to sign up".

## 4. Find your Project URL and key

**Easiest:** Click the **Connect** button at the top of your project dashboard, then open the **App Frameworks** tab (choose React or Vite).

**Or:** Click **Project Settings** (gear icon, bottom left) and look in these sections:

- **Data API** (or **API**) has the **Project URL**, for example `https://abcdxyz123.supabase.co`.
- **API Keys** has the **Publishable key** (`sb_publishable_...`) or the **anon public** key (`eyJ...`). Either one works.

> ⚠️ Never use the **secret** or **service_role** key in this app.

## 5. Run it on your computer

1. Unzip `money-manager`.
2. Copy `.env.example` to a new file named `.env` in the same folder as `package.json`, and fill it in like this (no quotes, no spaces around `=`):

   ```
   VITE_SUPABASE_URL=https://abcdxyz123.supabase.co
   VITE_SUPABASE_ANON_KEY=sb_publishable_xxxxxxxxxxxx
   ```

3. Run these commands:

   ```bash
   npm install
   npm run dev
   ```

4. Open http://localhost:5173.

> If you change `.env`, stop the server (Ctrl + C) and run `npm run dev` again.

## 6. Push to GitHub

1. Create a **private** repo named `money-manager` on GitHub (leave it empty: no README).
2. Inside the project folder, run:

   ```bash
   git init
   git add .
   git status            # make sure .env is NOT listed
   git commit -m "first commit"
   git branch -M main
   git remote add origin https://github.com/rohanpatiil/money-manager.git
   git push -u origin main
   ```

3. Open `https://github.com/rohanpatiil/money-manager` and confirm you can see `package.json` and `src`.

> If you get `remote origin already exists`, skip the `git remote add` line.

## 7. Deploy on Vercel

1. Sign in at [vercel.com](https://vercel.com) with GitHub.
2. Click **Add New → Project**.
3. In the search box, type only **`money-manager`** (not the full URL).
4. Click **Import**. Vercel detects Vite automatically.
5. Open **Environment Variables** and add these two:

   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | same as in `.env` |
   | `VITE_SUPABASE_ANON_KEY` | same as in `.env` |

6. Click **Deploy**.

From now on, every `git push` redeploys the site automatically.

---

## Troubleshooting

### "No Results Found" when importing in Vercel

Vercel doesn't have access to the repo. To fix it:

1. On the Vercel import page, click **Adjust GitHub App Permissions →** (or **Configure GitHub App**).
2. Under **Repository access**, choose **All repositories**, or choose **Only select repositories** and pick `money-manager`.
3. Click **Save**, go back to Vercel, and refresh the page.

You can also reach this from GitHub: **Settings → Applications → Installed GitHub Apps → Vercel → Configure**.

If the repo page on GitHub shows 404 or is empty, the code was never pushed. Redo step 6.

### `permission denied for table transactions` (code 42501)

Run this in the SQL Editor:

```sql
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.transactions to authenticated;
grant select, insert, update, delete on public.loans to authenticated;
```

### Live site loads but login fails

The environment variables are missing in Vercel. To fix it:

1. In Vercel, open **Project → Settings → Environment Variables** and add both variables.
2. Go to **Deployments**, open the menu (**⋯**) on the latest deployment, and click **Redeploy**.

### Login says wrong email or password

- Check that the user exists in **Authentication → Users** and is **confirmed**.
- Reset the password from that same screen if needed.

---

## Features

- **Day**: Add debit or credit entries for any date (today by default) and see the day's totals.
- **Month**: See the credit, debit and balance for each day in the month. Tap a day to open it.
- **Overall**: See your all-time summary and totals for each month.
- **Loans**:
  - Track money you borrowed and money you lent, and see the "You owe" and "Owed to you" totals.
  - **Mark returned** lets you record a partial or full repayment with a date and optional note.
  - Each loan shows its original amount, total returned, remaining balance, and repayment history. Summary totals use the remaining balance.
  - Loans become returned only when fully repaid. If daily credit/debit is enabled for the loan, each repayment adds only that amount to the ledger.
- **Export CSV**: Download all your transactions as a backup.

## Security notes

- Passwords are hashed by Supabase (bcrypt), so they are never stored in plain text.
- Row-level security means your account can only read and change its own rows.
- The anon or publishable key is safe in frontend code. The secret or service_role key is **not**.
- Keep `.env` out of GitHub (`.gitignore` already handles this).

