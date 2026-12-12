# Email reminders (free, from the studio's Google account)

A small Google Apps Script runs every morning around 7am. It does three things:

1. **Day-before reminders.** It emails each customer the day before a confirmed appointment. Fabric shopping reminders ask them to bring money for the fabric, pickup reminders ask for the balance, and rush jobs mention the rush fee.
2. **Collection reminders.** If a pickup date has passed and Matilda hasn't marked it **done**, the customer gets an email 7 days and 30 days after the pickup date, and again 14 days before the "may be sold" deadline (90 days by default).
3. **Matilda's morning summary.** She gets tomorrow's visits, requests waiting for her, upcoming rush jobs and uncollected garments.

Emails come from the studio's Google account, and replies go to the email in **Studio details**. Customers only get emails if their record has an email address. That happens automatically when they use the portal, or Matilda can type it on their client page. Gmail allows about 100 emails a day on a free account, which is plenty.

## Setup (about 10 minutes, once)

1. Create the studio Google account, e.g. `sewandsaw.matilda@gmail.com` (already created). **Create the Firebase project while signed in to this same account**, so that it owns the database. If the project already exists, add this account as an **Owner** under Firebase console → Project settings → Users and permissions.
2. Go to [script.google.com](https://script.google.com) → **New project**, and name it "Sew & Sow reminders".
3. Paste in the code:
   - Replace the contents of `Code.gs` with this folder's `Code.gs`.
   - Go to **Project Settings** (cog icon), tick **Show "appsscript.json" manifest file**, then replace that file's contents with this folder's `appsscript.json`.
4. At the top of `Code.gs`, set:
   - `PROJECT_ID` to your Firebase project ID (Firebase console → Project settings)
   - `SITE_URL` to your GitHub Pages address
5. Choose **setup** in the function menu and press **Run**. Google will ask for permission to send email as you, read the database and run on a schedule. Choose **Advanced → Go to Sew & Sow reminders**, then **Allow**. (Google shows this warning for every personal script.)
6. That's it. `setup` creates the daily schedule and does a first run straight away. Check the studio inbox for the summary.

## If it doesn't work
- **"Firestore 403 … has not been used in project" or "permission denied":** go to the Apps Script **Project Settings → Google Cloud Platform (GCP) project → Change project** and enter your Firebase project's **project number** (Firebase console → Project settings). Then run `setup` again.
- **No emails:** check **Executions** in the left menu for errors, and make sure customers have an email on their record.
- **Change the send time:** edit `SEND_HOUR` and run `setup` again.
