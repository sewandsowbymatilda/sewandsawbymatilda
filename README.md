# Sew & Sow by Matilda 🌿
*Tailored with a gentle hand*

A free web app for Matilda's tailoring work: customer records, measurements, fitting and pickup appointments, and one-tap WhatsApp messages. It's hosted on **GitHub Pages** with **Firebase** (free Spark plan) as the database and login.

## What's inside

| Page | Who | What it does |
|---|---|---|
| `index.html` | Everyone | A small public landing page with a WhatsApp button |
| `studio.html` | Matilda only | Home (today, this week, requests), calendar, customers, measurements, appointments, WhatsApp templates |
| `portal.html` | Customers | Each customer sees only their own measurements and appointments, and can request a fitting |

Matilda and customers sign in through the same Firebase login system, but they see **separate spaces**. Only accounts listed in the `admins` collection can open the studio. Customers link their login to their record with a personal code that Matilda sends them on WhatsApp.

**Demo mode:** while `js/config.js` still says `REPLACE_ME`, everything runs on sample data saved in your browser.
- Studio: `matilda@demo` + any password
- Portal: `thandi@demo` + any password, or create an account and enter code `NMSE-7H3R`

## Setup (about 20 minutes)

### 1. GitHub Pages
1. Create a repo (e.g. `sew-and-sow`) and push these files to `main`.
2. Go to **Settings → Pages → Build from branch → `main` / root**.
3. The site goes live at `https://<you>.github.io/sew-and-sow/`.

### 2. Firebase project
1. Go to [console.firebase.google.com](https://console.firebase.google.com) → **Add project** (Analytics not needed).
2. Under **Build → Authentication → Get started**, enable **Email/Password**.
   Then go to **Settings → Authorized domains** and add `<you>.github.io`.
3. Under **Build → Firestore Database → Create database**, choose **production mode** and the nearest region (e.g. `africa-south1` Johannesburg, if it's offered).
4. Open the **Rules** tab, paste the contents of `firestore.rules`, and click **Publish**.
5. Go to **Project settings → Your apps → Web (</>)** and register the app. Copy the `firebaseConfig` values into `js/config.js`.
6. Still in `js/config.js`, set `STUDIO.whatsapp` to Matilda's number (e.g. `26876123456`) and edit the `faqs` shown on the home page.

> The Firebase web config isn't a secret, so it's fine in a public repo. The security rules are what protect the data.

### 3. Make Matilda the studio owner
1. Go to **Authentication → Users → Add user** and enter Matilda's email and a password.
2. Copy her **User UID**.
3. In **Firestore**, start a collection called `admins` and add a document whose **Document ID = her UID**. The document needs at least one field (e.g. `name: "Matilda"`).
4. She can now sign in at `/studio.html`. Tip: open it on her phone and use **Add to Home Screen** so it works like an app.

### 4. Inviting a customer
On a customer's page, tap **Send invite on WhatsApp**. The customer opens the portal link, creates an account, and enters their code. From then on they only see their own details.

## Matilda can change herself (no code)
- **Prices:** in the Prices tab she can add, edit, hide and delete items.
- **Services:** the Prices tab has a Services card. Tapping a service switches it on or off, and **Manage** lets her edit, add or delete services and link them to price categories. When a service is off, it disappears from the website, its price categories are hidden from customers, and the home page wording changes to match. Alterations starts switched off.
- **Orders, quotes and payments:** the **Orders** tab, and **Orders & payments** on each client page.
  - She writes a quote from her price list or with her own items, adds a discount, a rush fee and the deposit %, then sends it on WhatsApp.
  - She records each payment (Cash, MoMo, bank transfer and so on). The app works out what's paid, the deposit still due and the balance owing, and sets the payment status to Not paid yet, Part paid, Deposit paid or Paid in full.
  - She moves the order through Quote → Accepted → Sewing → Ready → Collected.
  - Customers see their quotes, payments and balance in the portal, and the email reminders mention the balance.
- **Order tracking:** every order moves through the steps Order confirmed → Fabric ready → Cutting → Sewing → Fitting → Finishing touches → Ready to collect → Collected.
  - On an order, Matilda taps **Move to: [next step]**, or **Post an update** for a note without a new step (like "Waiting for the zip to arrive"). She can also jump to any step.
  - Each update can carry a note for the client. Afterwards she can **Tell [client] on WhatsApp** in one tap.
  - Customers see a step-by-step tracker, the latest update and the full history in the portal.
  - Clients who only use WhatsApp get a private **tracking link** (`track.html?t=…`). It shows progress only: no prices, no phone numbers, first name only.
  - The email script sends customers the updates Matilda posted the day before.
- **Discounts:** the Prices tab has a Discounts card where she creates reusable discounts (E off or % off) and switches them on and off. On any quote she can also give a one-off discount with a reason.
- **Studio details:** under the status button (top right) → **Studio details**, she can set her WhatsApp number, email, area and hours. These are stored in Firestore at `settings/studio` and used across the website, price list and customer portal. The values in `js/config.js` are only fallbacks.
- **Clients:** to add or edit a client, she can tap **Pick from my contacts** to fill in the name and number from her phone. This uses the browser's Contact Picker, which works in Chrome on Android. On iPhone and computers the button is hidden, and she types the number instead.

## Studio policies, rush jobs and terms
- **Fabric shopping** is an appointment type for going to buy fabric together with the client, so the client pays at the shop and Matilda doesn't pay out of pocket. The client gets a WhatsApp message (and an email reminder) asking them to bring money for the fabric.
- **Rush jobs:** when booking, Matilda (or the customer in the portal) can add a **Needed by** date. If there are fewer than *rushDays* (default 14) between the consultation and the needed-by or pickup date, the app shows a warning. It also marks the appointment **Rush** and adds the rush fee to the WhatsApp message.
- **Terms & conditions:** these are at `terms.html`, and the wording is in `js/terms.js`. The deposit %, rush days, rush fee and collection deadline come from **Studio details**.
  - Customers must accept the terms in the portal before they can use it.
  - For customers who only use WhatsApp, Matilda taps **Send terms** on the client page and then **Mark as agreed** once they reply "I agree".
  - If you change the wording, bump `TERMS_VERSION` in `js/terms.js`, and everyone will be asked to accept again.
- **Email reminders:** see `reminders/README.md`. A free Google Apps Script sends day-before reminders, uncollected-garment reminders and Matilda's morning summary from the studio Gmail account.

## WhatsApp
Messages use free `wa.me` click-to-chat links. WhatsApp opens with the message already typed, and Matilda taps send. No API account or fees are needed. The templates are in `messageFor()` in `js/ui.js`.

(The official WhatsApp Business Cloud API could send messages automatically, but it needs Meta business verification, a server and per-message fees, so it's a later upgrade.)

## Data model (Firestore)
```
admins/{uid}
tracking/{token}                     title, firstName, status, dueDate, updates[]   (public copy for the tracking link)
settings/studio                      whatsapp, email, area, hours, rushDays, rushFee, depositPct, collectDays, services[], discounts[]
customers/{code}                     name, phone, email, notes, uid, termsVersion, termsAcceptedAt, termsAcceptedVia, createdAt
customers/{code}/measurements/{id}   date, garment, unit, values{bust, waist, …}, notes
customers/{code}/orders/{id}         title, status, items[{name,qty,price}], discount{name,type,value}, rushFee, depositPct,
                                     payments[{amount,date,method,note}], dueDate, notes
customers/{code}/appointments/{id}   type, start "YYYY-MM-DDTHH:mm", neededBy, rush, status, garment, notes,
                                     customerName, customerPhone, requestedBy
```
- Appointment types are `fitting`, `pickup`, `measuring`, `consultation` and `shopping`.
- Statuses are `requested`, `confirmed`, `done` and `cancelled`.
- The customer's 8-character code is also their document ID, so it's hard to guess.

## Files
```
index.html  studio.html  portal.html  manifest.webmanifest  firestore.rules
css/style.css
js/config.js          ← your settings
js/data.js            picks Firebase or demo store
js/store-firebase.js  Firebase Auth + Firestore
js/store-demo.js      sample data in the browser
js/ui.js              shared helpers, WhatsApp templates, calendar
js/studio.js          Matilda's app
js/portal.js          customer portal
assets/               logo + app icons
```

## Ideas for later
- Order tracking (fabric received → cutting → sewing → ready) with prices and deposits
- Photo of fabric or style inspiration per order (Firebase Storage)
- Printable measurement card
- Google Calendar sync
