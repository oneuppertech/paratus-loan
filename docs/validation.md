# v2 validation
- Dependency installation and TypeScript/Vite production build in demo mode passed. Large vendor chunks warning remains.
- Ten Node math/static-security tests passed.
- Embedded PostgreSQL (PGlite) smoke test using stub auth/storage schemas and roles: all ten migrations executed; signup trigger creates draft compliance and email event; synthetic KYC approval, application, guarantor approval, offer with 1% fee, acceptance, maker self-approval denied, independent approval, successful transfer settlement and repeated virtual receipt allocation tested.
- Run npm run test:db to reproduce. This substitutes stub schemas and omits pgcrypto extension installation (gen_random_uuid is built in); no actual Supabase runtime, RLS cross-user tests, Edge Function execution, browser/mobile rendering, camera, Termii, Dojah or Paystack API calls were validated. No deployment or live funds.
- Existing production database untouched. See upgrade-acceptance.md for release gates.

# V3 validation
- 12 Node unit/static tests passed, including offline location count and V3 checks.
- PGlite applied all 11 migrations; synthetic workflow, missing-legal-consent denial, document replacement, duplicate BVN and duplicate NIN rejection, manual bureau record, guarantor app-assisted declaration, maker-checker and duplicate repayment settlement passed.
- TypeScript and Vite production build passed (vendor bundle size warning). No real browser/mobile testing, live API calls, biometric/camera runs, hosted Supabase RLS tests or deployment performed. Legal text remains draft.

# V4 validation
- TypeScript/Vite production build succeeded; vendor bundle warning remains.
- All 12 migrations and the extended PGlite workflow test passed. Tests covered customer/finance denied settings changes, stale revision and invalid document rejection, new requirements blocking KYC submission, approval, application and offer, and successfully proceeding after a document is unchecked.
- Mobile dialog CSS was revised and type-checked. Browser automation could not launch because the local Chromium executable was missing; actual mobile visual rendering was not verified. Live Supabase and payment providers were not tested.

# V5 validation
- TypeScript and Vite production build passed; large vendor chunk warning persists.
- PGlite workflow: migrations 0001–0014, KYC/document gates, identity uniqueness, consent, loan/offer/guarantor flow, maker-checker approval, funding lot allocation, virtual receipt deduplication, transfer reversal record, feature switches, disabled audit RLS query, profile correction and restricted settings/role changes tested.
- 14 automated Node tests passed. Browser/mobile visuals not verified; local chromium executable unavailable. Live Supabase, Deno Edge Functions, staff invitation/recovery delivery, Dojah, Termii and Paystack not executed. No production deploy or live financial operations.
