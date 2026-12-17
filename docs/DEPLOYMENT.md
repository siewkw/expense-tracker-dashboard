# Vercel Deployment Guide

## Deploy

1. Push the project to GitHub, GitLab, or Bitbucket.
2. Import the project in Vercel.
3. Select the Vite framework preset.
4. Use these settings:

```text
Build Command: npm run build
Output Directory: dist
Install Command: npm install
```

The build command includes a mandatory environment gate. A deployment fails before bundling if the Supabase URL or key is missing, malformed, a placeholder, a Vercel `[SENSITIVE]` redaction, or a privileged secret/service-role key. Vercel builds also verify the configured URL/key pair against the Supabase Auth settings endpoint.

For manual production deployments, always use a remote Vercel build:

```text
npx vercel deploy --prod --yes
```

Do not deploy with `--prebuilt` when the local environment was created by `vercel env pull` and any `VITE_*` value is marked Sensitive. Vercel replaces sensitive values with `[SENSITIVE]` locally; bundling that output was the cause of the blank-screen incident.

## Environment Variables

Add these to Vercel Project Settings > Environment Variables:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
```

Add them for Production, Preview, and Development as needed.

Both variables are browser-visible configuration and should use Vercel's **Config** visibility, not **Sensitive**. Supabase publishable/legacy anon keys are designed for public clients; never place a `service_role` or `sb_secret_...` key in a `VITE_*` variable.

## Supabase Redirects

In Supabase Authentication > URL Configuration:

Set Site URL:

```text
https://your-vercel-domain.vercel.app
```

Add Redirect URLs:

```text
https://your-vercel-domain.vercel.app/settings
```

## SPA Routing

`vercel.json` rewrites all app routes to `index.html`, so direct visits to routes like `/reports` and `/settings` work after deployment.
