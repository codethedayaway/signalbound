# Loopwise

A no-build static learning app: vanilla HTML, Tailwind CDN, browser ES modules, and a small shared token stylesheet. This fits the blank static project without adding a build system. Supabase is optional for the local learner experience; its SQL migration and Edge Function sources provide the trusted backend boundary. There is no code execution service configured. Learner code is never executed on this app server.

## Run locally

From the project root, serve files over HTTP (ES modules and auth redirects need an HTTP origin). For example:

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

Node tests use only the built-in test runner:

```sh
node --test tests/*.test.mjs
```

No package install or build step is needed. These commands are documentation, not commands executed in the authoring workspace. An internet connection is needed for Tailwind CDN, Google Fonts, and the Supabase JS module when auth is configured.

## Supabase setup

1. Create a Supabase project. Copy the Project URL and public anon/publishable key into `config.js` (`supabaseUrl` and `supabaseAnonKey`). These are browser-visible public values; protect all data with RLS. Never put a service-role key in `config.js`.
2. Apply `supabase/migrations/0001_initial.sql`, then migrations `0002` through `0009` in order using the Supabase SQL editor or Supabase CLI migrations. These create the tables and row-level security policies; `0002` installs the race-safe AI quota RPC, and `0009` adds learner preferences, review schedules, and sync revision storage. The copy page has the quota SQL and complete function source. In SQL Editor, paste only SQL; deploy TypeScript Edge Function code separately.
3. Set Auth site URL and allowed redirect URLs for local and production origins. Decide whether email confirmation is enabled and configure SMTP if needed.
4. Deploy Edge Functions below. Functions authenticate the bearer token, and protected operations query the `profiles` role server-side. The migration trigger always creates role `learner`. To initialize an admin, verify the account UUID from the trusted Supabase dashboard, then manually run the commented `UPDATE public.profiles ...` as project owner. Never expose a role editor to public sign-up.
5. Test with separate learner/admin accounts. Confirm a learner cannot read another user's progress, access drafts, or call admin functions. Confirm anonymous and non-admin requests are denied.

Browser auth currently supports email/password signup, signin, signout, reset email, user-scoped progress sync, and authenticated account deletion through the `loopwise` Edge Function. Dashboard export downloads local progress, private notes, and tutor history as JSON. Browser-level account-deletion verification still requires a configured Supabase test project. Local guest state is browser-specific. Account deletion/export, avatar uploads, and user preferences are not implemented. Sign-up metadata is untrusted display text; the database trigger fixes the role to learner.

## Edge Functions and secrets

Install/authenticate Supabase CLI for your project. All server-side services are routed through one Edge Function. From project root, deploy it with:

```sh
supabase functions deploy loopwise
```

Send a JSON `action` field to select a service: `tutor-chat`, `generate-content`, `publish-content`, `record-feedback`, `process-improvement-job`, or `delete-account`. Account deletion is authenticated and uses the server-side admin client to remove only the calling user. The learner UI requires the user to type `DELETE` and confirm before it calls this action.

Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in the function runtime. Configure only required provider secrets in Supabase's secret manager, never in source control:

```sh
supabase secrets set GROQ_API_KEY=your_groq_key
supabase secrets set GROQ_MODEL=llama-3.3-70b-versatile
```

The model identifier is configurable and must be checked against the models available to your Groq account. The functions call Groq's documented OpenAI-compatible chat completions URL from server-side code; provider credentials and actual account/model availability are not verified in this repository environment. Remove/rotate secrets if they are exposed. Tutor function requires an authenticated user and limits payload/context size. Generation, publishing, and job processing require a server-checked admin role. The migration trigger fixes user roles to learner on signup. Generation stores drafts only; publishing remains paused unless an owner explicitly configures the publishing setting.

### Function actions

The single `loopwise` Edge Function routes authenticated requests by the `action` field: `tutor-chat` handles learner Q&A; `generate-content` creates admin-only validated drafts; `publish-content` handles admin-only approve/reject/revert with the default pause guard; `record-feedback` stores user-context feedback; and `process-improvement-job` processes admin-only aggregate analysis. The Groq secret remains server-side, and learner code is never executed.

### Verification checklist for deployment

Use Supabase function logs without recording secrets or learner text. For each function test missing/invalid bearer, learner/admin identity as applicable, malformed/oversize JSON, provider unavailable/timeout, and safe structured error responses. Verify profile role cannot be changed by signup or learner updates. Test progress CRUD with two users and confirm cross-user reads/writes fail. For publishing, confirm missing pause setting blocks approval, rejected/published invalid state is refused, and rollback creates a new version. The included source has not been deployed or tested in a live project.

### Automatically sync curated source files

The `source-api` reads from `project_source_files`; it cannot read files directly from the website host. The GitHub Actions workflow at `.github/workflows/sync-source-files.yml` syncs the curated manifest in `scripts/sync-source-files.mjs` to that table on every push to `main` (and can also be started manually from the Actions tab). To enable it:

1. Apply `supabase/migrations/0008_source_api.sql` and deploy the `source-api` Edge Function once.
2. In the GitHub repository, add Actions repository secrets named `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Use the Supabase project URL and service-role key; never put the key in frontend code or commit it.
3. Push to `main`, or manually start **Sync source files to Supabase** in GitHub Actions. Update the manifest when you want to add or remove files; it intentionally excludes private deployment secrets.

The workflow upserts the manifest files and removes stale rows from `project_source_files`. The API then exposes the curated files through its GET endpoints. Change the workflow branch from `main` if your default branch has a different name.

## Groq, privacy, and publishing

Groq is optional. No identifying profile fields are added to tutor prompts. The tutor function sends the lesson context, learner question, optional explicitly submitted code, and short conversation turns. Treat input as untrusted; the prompt states that code was not executed. The lesson view includes an authenticated tutor panel when Supabase and the deployed function are configured. Generated content is draft-only. Automatic publication is not implemented; admin review UI is not yet present. Do not enable publishing for production until review, audit, and rollback flows have been tested.

Guest progress, drafts, notes, bookmarks, and preferences are held in localStorage. Signed-in course progress is synced to the user's own Supabase row. Provide a reviewed privacy policy, retention schedule, support channel, and deletion/export workflow before launch. Privacy and terms pages in this project are clearly labeled starter templates.

## Local lesson editor / code execution

Python and JavaScript lesson drafts are saved in the learner’s local progress state and are not sent to an external compiler. The learner-facing course catalog currently focuses on Python. Python lessons include a small in-browser interpreter for the beginner curriculum (variables, basic expressions, strings and f-strings, lists, dictionaries, conditionals, loops, functions, and common built-ins). It enforces execution, loop, and output limits and does not use JavaScript `eval`; it is an educational subset, not a complete CPython implementation. Input prompts, imports, classes, and third-party libraries are not supported. JavaScript and GDScript course material is temporarily hidden from learners.

## Tests and limitations

`tests/content.test.mjs` checks course/topic coverage and required lesson fields; `tests/core.test.mjs` covers state sanitization; and `tests/accessibility.test.mjs` provides static accessibility-feature regression checks. These use Node's built-in test runner but do not replace browser, screen-reader, keyboard-only, contrast-measurement, or Supabase integration testing. It is not executed in this workspace. No browser startup, Supabase migration, Edge Function deployment, Groq call, compiler integration, or authorization test was run. Refer to `FEATURE_STATUS.md` for all 300 individual requirements and exact partial/blocked/not-started notes. Highest-priority follow-up: run tests and browser QA, deploy Supabase in a test project, add integration tests for RLS/admin/rollback, complete an accessible tutor UI, and implement a proper editor only after verifying an execution provider.
