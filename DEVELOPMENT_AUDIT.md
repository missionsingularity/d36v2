# D-36 development audit

Audit snapshot: 27 November 2026 (Asia/Kolkata). Repository branch: `develop/d36-workflows`, at `e6bac620016f1f4615805e01a51022b2e4f06d54` before this audit's local changes. The requested development branch existed and pointed to the same commit as `main` at inspection time. No changes were made to `main`.

## Application and deployment

- Repository: `missionsingularity/d36v2`; application uses Next.js App Router 16.4.6, TypeScript, React 19, Supabase JS/SSR, Gemini, MCP and Vitest/Playwright.
- Routes are under `src/app/(workspace)`; API handlers cover chat, demo workspace records, documents/exports, tasks, approvals and connections.
- The chat route uses registered typed tools and MCP, but most natural-language search tools currently operate on bundled synthetic fixture records in `src/lib/agent/tools.ts`. The direct MCP backlog path is separate. The conversation response explicitly marks prepared actions as not executed.
- `src/lib/demo/store.ts` stores demonstration changes in browser local storage first, then syncs them through `/api/demo-workspace/records`. That route writes to the production `public.demo_workspace_records` table using a publishable/anon key and a server-issued per-browser session cookie.
- Existing Vercel project `d36v2` is linked to the requested production domain. Project metadata showed the latest deployment targeted production and SSO protection is enabled for Vercel deployment URLs. A read-only fetch of `https://d36v2-4fg7.vercel.app/search` returned HTTP 200 and Singularity workspace HTML.
- Initial Vercel inspection found no deployment or variables scoped to `develop/d36-workflows`. Branch-specific Preview variables have now been created for `APP_ENV`, `DB_SCHEMA`, `NEXT_PUBLIC_APP_ENV`, and `NEXT_PUBLIC_DB_SCHEMA`; the preview URL and automatic deployment are still unverified until a commit is pushed.
- `qa/chrome-profile`, `qa/chrome-apps`, and `qa/chrome-people` contain 436 tracked browser-profile/cache files. They are generated browser state and may contain private browsing data. This change untracks them while retaining local copies and adds ignore rules; no history rewrite is attempted.

## Existing Supabase project — read-only catalog

Reused project: `d36v2` (`bxqyaraslauycywcrive`), status `ACTIVE_HEALTHY`. No project was created, paused, reset, or modified during this audit. Supabase migration history contains `202611240001_singularity_schema`, `202611240002_public_demo_workspace`, and `20261125173738_import_mapping_and_session_scope`.

The `public` schema has 33 tables, all with RLS enabled:

`roles`, `departments`, `offices`, `employees`, `profiles`, `responsibilities`, `pensioners`, `pension_cases`, `case_access_grants`, `service_records`, `leave_records`, `grievances`, `documents`, `document_versions`, `document_passages`, `document_exports`, `conversations`, `messages`, `agent_runs`, `tool_executions`, `tasks`, `task_events`, `approval_requests`, `approval_events`, `audit_events`, `knowledge_changes`, `application_connections`, `connection_requests`, `ontology_relationships`, `projects`, `meetings`, `notifications`, and `demo_workspace_records`.

The catalog query reported 43 public functions, 48 public indexes, and no non-internal public triggers. The only existing Storage bucket is private `singularity-documents`. Supabase migration history and the repository migrations were cross-checked. Public-table estimates included 186 pension cases, 2 grievances, 47 audit events, and 235 ontology relationships; the audit did not read record contents.

The `d36_dev` schema already exists, owned by `postgres`, but is empty. `anon` and `authenticated` have no `USAGE` on it; it has no tables or RLS policies and there is no `d36_dev` database login role. The only storage bucket is the production bucket; `d36-dev-documents` does not exist.

## Isolation blocker — no hosted DDL applied

The current application uses the shared Supabase publishable key. `anon` has usage on `public`, and production RLS explicitly grants `anon` and `authenticated` insert/select/update on `public.demo_workspace_records`. A development deployment using that same PostgREST identity cannot be proven unable to write production tables. No migration, grant, role, bucket, policy, or environment change was applied because the required restricted development database identity is absent.

The initial local change adds schema validation and disables Supabase access when `APP_ENV=development` and `DB_SCHEMA=d36_dev`, rather than falling back to shared production credentials. Production remains on `public`. This protects application requests, but it does not replace the still-required database-level restricted role and cannot be described as credential-level isolation.

Before enabling development persistence, provision a server-only database login for `d36_dev`, grant it only schema-local rights, keep the schema private from general PostgREST roles where possible, and verify that the same credentials cannot insert/update/delete rows in `public`. Then add and locally test a versioned development-only migration, and only then apply it to the existing project.

## Current findings and limitations

- Added a reviewed local public-reference index for the Assam PPG "What We Do" and Citizen Charter pages. It stores exact passages, source URLs, the pages' displayed review dates, and a retrieval date; publication dates remain unset. The tool uses documented BM25 ranking and links citations to the official pages. This small local index is not a complete repository of the linked government PDFs and has not been imported to `d36_dev`.
- Official government source-document PDF ingestion, database persistence, and direct production integration are not verified end to end. Bundled synthetic case fixtures must not be presented as newly retrieved government records.
- The public project has 43 functions and Supabase security advisors previously reported callable `SECURITY DEFINER` functions; these need a separate permission review before expanding API exposure.
- Supabase performance advisors reported 37 foreign keys without covering indexes. This is an inventory finding only; no production indexes were changed.
- No write/read-back verification, 20-scenario Vercel acceptance run, or development preview test was performed in this audit.
- `npm audit` during dependency installation reported four advisories (two moderate, two high) in the locked dependency tree. No dependency updates were applied.

### Sources, case context and ontology work — 30 November 2026

- Added typed citations for pension cases, grievances, document passages, audit events and the indexed official public references. Citation deduplication now preserves distinct sections/passages; source cards show the record classification, passage context, review date where available, and a working internal or external link.
- Added `/ontology` with searchable entities and relationships, an interactive React Flow neighborhood graph, record details, and entity/relationship/source views. Its graph is assembled from the existing synthetic training fixtures and the two reviewed public PPG reference pages; counts are computed from those records. No legal rule, case precedent, approval, or operational record was fabricated.
- Case workspace already contains the six requested tabs (Overview, Precedents, Rules, Documents, Activity, Audit Log). Its Rules/Precedents tabs explicitly show that no verified legal authority is attached; Activity and Audit Log presently use the supplied training audit records. Upload and entity creation remain unavailable until isolated development storage/database writes can be verified.
- Validation on the local development checkout: `npm.cmd run typecheck` passed; `npm.cmd run lint` passed; `npm.cmd test` passed (42 tests / 10 files); `npm.cmd run build` passed. Local development server is running at `http://localhost:3000`; `/ontology`, `/cases`, and `/search` each returned HTTP 200.
- No Supabase migration, storage write, GitHub push, or Vercel deployment was attempted. Existing isolation blocker remains: no restricted development credential or verified dev storage bucket, and this branch has not been pushed. Production remains untouched.
