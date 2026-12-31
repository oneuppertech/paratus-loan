# v2 validation
- Dependency installation and TypeScript/Vite production build in demo mode passed. Large vendor chunks warning remains.
- Ten Node math/static-security tests passed.
- Embedded PostgreSQL (PGlite) smoke test using stub auth/storage schemas and roles: all ten migrations executed; signup trigger creates draft compliance and email event; synthetic KYC approval, application, guarantor approval, offer with 1% fee, acceptance, maker self-approval denied, independent approval, successful transfer settlement and repeated virtual receipt allocation tested.
- Run npm run test:db to reproduce. This substitutes stub schemas and omits pgcrypto extension installation (gen_random_uuid is built in); no actual Supabase runtime, RLS cross-user tests, Edge Function execution, browser/mobile rendering, camera, Termii, Dojah or Paystack API calls were validated. No deployment or live funds.
- Existing production database untouched. See upgrade-acceptance.md for release gates.
