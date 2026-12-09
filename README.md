# M&D CRM — Standalone Public RFQ Portal

Lightweight standalone React + Vercel Serverless app for public buyer quote requests (`/api/submit-rfq`).
Submissions insert directly into Supabase `public.enquiries` and broadcast a `new-lead` event over **Supabase Realtime** so the main CRM updates live without refreshing.

## Deploy to Vercel (Free Tier)

1. Push the `rfq-portal/` folder to a GitHub repository (or import `rfq-portal` as the **Root Directory** in Vercel).
2. In **Vercel → Project → Settings → Environment Variables**, add:
   - `SUPABASE_URL` = `https://kzhnqnkfkqkhghjswhch.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY` = *(your Supabase service role key from `node-backend/.env`)*
   - *(Optional)* `PUBLIC_RFQ_COMPANY_ID` = *(specific company UUID if multi-company)*
3. Click **Deploy**. Your public RFQ URL (e.g. `https://your-rfq.vercel.app`) is ready to share!
