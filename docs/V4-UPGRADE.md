# V4: Admin settings and mobile dialogs

1. Back up your standalone Supabase project and run `0012_admin_settings.sql` after 0011 (or `supabase db push` on the correct linked project).
2. Deploy the frontend. Open `/admin/settings` as admin or super_admin. Enter the existing support phone, email and WhatsApp number manually if previously configured in environment variables. Blank channels are hidden.
3. Select the required document categories and save. By default NIN, utility bill and bank statement remain mandatory.
4. Changes take effect when the customer next loads or refreshes their page. The backend checks the current policy regardless of stale UI. Bills and bank statements still need current issue dates when required. Unchecked documents remain uploadable and reviewable. Independent identity and compliance requirements remain in force.
5. If new requirements affect an approved customer, reopen the compliance case using the existing compliance review workflow. Changes apply at new KYC submission/approval, loan application submission and offer creation; loans already accepted or funded are not retroactively altered.
6. Existing provider secrets stay server-side. Support contact fields are deliberately readable by authenticated customers; never enter API keys or passwords there. Only active admin or super_admin accounts can update settings. Writes are audited and use a revision check to prevent stale overwrites.

Dialogs are centred with 16px mobile side gutters and scrollable interiors; large forms retain stepper layout. Right-side detail drawers remain drawers, not dialogs.
