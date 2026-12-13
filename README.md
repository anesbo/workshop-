# Esperanza Club — Workshop Registration Platform

Full-stack bilingual (**English / Arabic RTL**) workshop registration web application for **Esperanza Club** at **مركز الترفيه العلمي جيجل** (Scientific Leisure Center, Jijel), built with React, TypeScript, Tailwind CSS, GSAP, Three.js, and Supabase.

---

## Features

- **4 Full-Viewport Interactive Sections**
  1. **Kinetic Hero**: Esperanza Club color-matched looping gradient canvas, mouse-follow & click ripple physics, floating Video Editing & AI Prompting vector iconography, entrance animation with the Esperanza emblem centered over bold club typography, and animated encouraging corner phrases.
  2. **Monochrome 3D World & Venue Explorer**: Interactive black-and-white 3D globe built with Three.js with a Jijel pin. Clicking the pin zooms into a 3D architectural area model of **مركز الترفيه العلمي جيجل** with a clickable location marker linking directly to Google Maps (`https://maps.app.goo.gl/euDYakcHi669kM6E6`).
  3. **Seamless Looped Video Showcase**: Two non-controllable auto-looped HD motion-graphics videos (**Video Editing** and **AI Prompting**) with concise overlays. Clicking either card expands it smoothly to reveal detailed curriculum, tools, and direct registration CTA.
  4. **"Are You Ready?" to Registration Form**: Matches the Hero visual world. Clicking the launch action animates the prompt off-screen (left in LTR, mirrored right in Arabic RTL) and reveals the registration form (First Name, Last Name, Specialty, Email, 3 exclusive workshops, attendance day, and optional **200 DA lunch** payable upon arrival).
- **Hardened Admin Dashboard (`/admin`)**
  - View all registrations with real-time totals (participants, lunch requests, expected lunch collection in DA).
  - Filter by **Workshop**, **Attendance Day**, **Lunch Reservation**, and search by name/email/specialty.
  - Export filtered registrations to **Excel (`.xlsx`)** or **CSV (`.csv` with UTF-8 BOM for Arabic Excel compatibility)** with spreadsheet formula-injection sanitization.
  - Update arrival payment status or delete entries with Undo protection & audit logging.
- **Self-Hosted Typography**: All English (`Syne`, `Unbounded`, `Space Grotesk`, `JetBrains Mono`) and Arabic (`Cairo`, `IBM Plex Sans Arabic`) fonts are bundled locally inside the project so hosting works immediately with zero external CDN dependencies.

---

## Security Architecture (DDoS, JWS, RLS & Web Hardening)

| Layer | Protection Implemented |
|---|---|
| **JWS / JWT Cryptography** | Client requests carry short-lived **HS256 JWS tokens** (`jose`) with unique `jti` replay-protection IDs. Admin sessions verify **Supabase Auth JWT/JWS** cryptographically and check the `public.admin_users` RBAC allowlist. |
| **DDoS & Rate Limiting** | Server-side sliding-window rate limiter (`public.check_rate_limit` atomic PostgreSQL RPC) inside Supabase Edge Functions (`8 req/min/IP` for registration, `60 req/min/admin` for dashboard) + client-side burst throttle + 4 KB payload ceiling + honeypot & timing bot trap. |
| **Database Row Level Security (RLS)** | Enabled on `registrations`, `admin_users`, `rate_limits`, and `security_audit_logs`. Anonymous visitors can **never** `SELECT`, `UPDATE`, or `DELETE` participant data. Email uniqueness is enforced at the database level (`lower(email)`). |
| **HTTP & Browser Hardening** | Pre-configured `vercel.json` and `public/_headers` enforce strict `Content-Security-Policy`, `HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Permissions-Policy`. |
| **Export & Input Safety** | Strict Zod validation + control-character stripping + CSV/Excel formula neutralization (cells beginning with `=`, `+`, `-`, `@` are safely escaped). |

---

## Step-by-Step Supabase Setup Guide

### Step 1: Create a Supabase Project
1. Sign in to [supabase.com](https://supabase.com) and click **New Project**.
2. Choose a name (e.g., `esperanza-workshops`), set a strong database password, and pick the closest region (e.g., `eu-central-1` or `eu-west-3`).
3. Wait ~1 minute for provisioning to finish.

### Step 2: Run the Database Schema & Security Policies
1. In your Supabase dashboard, open **SQL Editor** → **New Query**.
2. Open [`supabase/schema.sql`](supabase/schema.sql) from this repository, copy its entire contents, paste it into the SQL Editor, and click **Run**.
3. Verify that all four tables appear under **Table Editor**:
   - `public.registrations`
   - `public.admin_users`
   - `public.rate_limits`
   - `public.security_audit_logs`

### Step 3: Create Your Admin Account
1. In Supabase Dashboard, go to **Authentication** → **Users** → **Add User** → **Create new user**.
2. Enter your admin email & a strong password, and check **Auto Confirm User**.
3. Copy the newly created user's **UUID** (`id`).
4. Go back to **SQL Editor** and run:
   ```sql
   insert into public.admin_users (user_id, email, role)
   values ('PASTE-USER-UUID-HERE', 'your-admin@email.com', 'super_admin');
   ```

### Step 4: Deploy Hardened Edge Functions (Recommended for Full DDoS + JWS Protection)
1. Install the Supabase CLI and log in:
   ```bash
   npm install -g supabase
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   ```
2. Set the cryptographic secrets on Supabase:
   ```bash
   supabase secrets set \
     JWS_CLIENT_SECRET="replace-with-a-random-32-char-secret" \
     IP_HASH_SALT="replace-with-another-random-32-char-salt" \
     ALLOWED_ORIGINS="https://your-production-domain.com,http://localhost:5173"
   ```
3. Deploy both Edge Functions:
   ```bash
   supabase functions deploy register --no-verify-jwt
   supabase functions deploy admin-api --no-verify-jwt
   ```
   *(Note: Both functions perform their own strict JWS / Supabase Auth verification internally.)*

### Step 5: Configure Environment Variables Locally & on Your Host
1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Find your **Project URL** and **anon public key** in Supabase Dashboard → **Project Settings** → **API**, and paste them into `.env`:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
   VITE_JWS_CLIENT_KEY=replace-with-the-same-JWS_CLIENT_SECRET
   ```
3. *(Optional for Edge DDoS WAF)*: When deploying to **Vercel**, **Netlify**, or **Cloudflare Pages**, put Cloudflare Proxy (orange cloud) in front of your custom domain and enable **Bot Fight Mode** + **Rate Limiting Rules** on `/functions/v1/register`.

---

## Local Development & Preview Mode

```bash
npm install
npm run dev
```

- **Local Preview Sandbox**: If `VITE_SUPABASE_URL` is not yet configured in `.env`, the app runs in a clearly marked **Local Secure Sandbox Mode** (using Web Crypto JWS tokens + local persistence with sample records) so you can immediately test the registration flow, Admin Dashboard filters, and Excel/CSV exports before connecting Supabase.
  - Default local sandbox admin login (only active when Supabase is unconfigured):
    - Email: `admin@esperanza.club`
    - Password: `esperanza-admin-2026`
- Once `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are added to `.env`, the app automatically switches to **Live Supabase Production Mode** and disables the local sandbox login.

---

## Scripts

```bash
npm run dev       # Start local dev server
npm run build     # Type-check and build production bundle
npm run preview   # Preview production build
npm run test:e2e  # Run Playwright end-to-end verification tests
```
