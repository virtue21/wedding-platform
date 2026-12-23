# Release: new landing page, RSVP fixes, database security

Do these in order, on UAT first and then production.

1. **Run `supabase/migrations/032_close_public_data_access.sql`.** Safe before the
   code is deployed, so production can have it straight away. It stops couples
   marking themselves as paid, and hides receipts and gift claims from the public.
2. **Deploy this branch.**
3. **Run `supabase/migrations/033_private_receipts_after_deploy.sql`.** Only after
   step 2: older code can't show receipts or claim gifts once this has run.
4. In Supabase, under Authentication, turn on leaked password protection and set
   the minimum password length to 8, to match the sign-up form.

Quick check afterwards: RSVP as a test guest, change the reply, cancel it, claim a
gift, upload a receipt, then open that receipt from the couple's registry page.

`supabase/uat-bootstrap.sql` stops at an earlier migration. A new project needs the
later migration files run after it, including 032 and 033.
