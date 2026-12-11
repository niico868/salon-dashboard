-- GOOGLE REVIEW LINK (Dec 2026)
-- Lets Krystal save her Google review link in the app (More -> Email marketing -> Ask for a review).
-- When it is set, a client's FIRST aftercare email ends with a "Leave us a review" button.
-- Run once in Supabase: SQL Editor -> New query -> paste this -> Run. Safe to run again.

alter table email_settings add column if not exists review_url text
  check (review_url is null or review_url ~* '^https://');
