# Something Secrets — Kaiser Configs

React + Vite + Supabase starter aligned to the database schema already created for this project.

## Required environment variables

Create a `.env` file in the project root:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_YOUR_KEY
```

Use the Supabase **Project URL** without `/rest/v1/` and the **Publishable key**.
Never put a Supabase Secret key in frontend code.

## Existing Supabase schema expected

- `public.admin_users(user_id)`
- `public.folders`: `id`, `parent_id`, `name`, `description`, `is_daily_series`, `is_published`, `sort_order`, `created_at`
- `public.resources`: `id`, `folder_id`, `title`, `description`, `resource_type`, `file_path`, `file_name`, `file_size`, `mime_type`, `external_url`, `is_published`, `sort_order`, `created_at`
- Storage bucket: `something-secrets-files`

The app reads only published folders/resources. Database RLS must enforce admin-only writes.
The bucket is public, so files uploaded there are publicly accessible to anyone who has the URL.

## Run locally

```bash
npm install
npm run dev
```

## Deploy to Netlify

Build command: `npm run build`
Publish directory: `dist`

Add the two environment variables above in Netlify site environment variables, then deploy.
