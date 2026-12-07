# Monthly Budget Planner

A personal budget planner: Next.js for the screens and the API, Neon (Postgres) for storage, an account per person (register and log in with email and password), and a home screen icon for your phone.

Everything below is free. You need a laptop or desktop for the setup. After that you only use your phone.

## What you need to create (all free)

1. A **Neon** account: https://neon.com
2. A **GitHub** account: https://github.com
3. A **Vercel** account: https://vercel.com (sign up using your GitHub account)

## Setup, step by step

### 1. Create the database (Neon)

1. Sign in to Neon and create a new project. Any name works, for example `budget`.
2. Open **Connect** on the project dashboard and copy the connection string. It starts with `postgresql://`.
3. Keep it somewhere private for step 3. Treat it like a password.

You do not need to create any tables. The app creates them the first time it runs.

### 2. Put the code on GitHub

1. Unzip `budget-planner.zip` on your computer.
2. On GitHub, create a new repository. Choose **Private**.
3. On the new repository page, choose **uploading an existing file**, drag in everything from inside the unzipped folder, and commit.

### 3. Deploy it (Vercel)

1. In Vercel, choose **Add New > Project** and import the GitHub repository.
2. Before deploying, open **Environment Variables** and add these two:

| Name | Value |
|---|---|
| `DATABASE_URL` | The Neon connection string from step 1 |
| `SESSION_SECRET` | Any long random text, 40 characters or more |

3. Press **Deploy**. After a minute or two Vercel shows your site address, something like `https://your-name.vercel.app`.

### 4. Add the icon to your phone

1. Open the site address in Chrome on your phone and choose **Create an account**. Each person who uses the planner registers their own account.
2. Tap the three dots menu, then **Add to Home screen** (or **Install app**).
3. The Budget icon now opens the planner full screen. You stay logged in for 30 days.

On an iPhone, use Safari: Share button, then **Add to Home Screen**.

## How it keeps your data safe

- Every page and every API call checks the login cookie. Without it you only see the login screen.
- Each person only ever sees their own planner. The server takes the user from the signed login cookie, never from the request, so one account cannot read or change another's data.
- Passwords are stored as salted scrypt hashes, never as plain text.
- After 5 wrong passwords for an email, logging in to that email is locked for 15 minutes.
- The database address and session secret live only in Vercel's settings, never in the code.
- Anyone who has the site address can create an account. Keep the address to yourself and the people you want to use it.
- Search engines are told not to list the site.

What this does not protect against: a weak password, or someone who has your unlocked phone. Do not type bank, card, PAN, Aadhaar or OTP details into the planner. It only needs amounts.

## Things to know

- **First load can be slow.** Neon's free plan puts the database to sleep when idle. The first open after a break takes a few seconds longer.
- **Log out every device at once:** change `SESSION_SECRET` in Vercel, then redeploy. Everyone has to log in again.
- **Moving from the single-password version:** the first account registered takes over the planner that was saved before accounts existed.
- **Backup:** each person's data is one row in the `user_state` table. You can view or copy it from Neon's SQL editor with `SELECT u.email, s.data FROM user_state s JOIN users u ON u.id = s.user_id;`

## Where things are in the code

| File | What it does |
|---|---|
| `app/page.js` | The planner page. Sends you to login if you are not logged in. |
| `app/login/page.js`, `app/register/page.js`, `app/AuthForm.js` | The log in and create account screens. |
| `app/api/register/route.js` | Creates an account and logs it in. |
| `app/api/login/route.js` | Checks email and password and sets the login cookie. |
| `app/api/state/route.js` | Reads and saves the logged-in person's planner data in Neon. |
| `lib/db.js` | The Neon connection and table creation. |
| `lib/auth.js` | Password hashing and login cookie signing. |
| `lib/plannerMarkup.js`, `lib/plannerLogic.js` | The planner screen and its calculations. |
| `app/manifest.js`, `public/icon-*.png` | The home screen icon and app name. |

## Running it on your computer (optional)

```
npm install
```

Create a file named `.env.local` with the same two settings as in step 3, then:

```
npm run dev
```

Open http://localhost:3000
