-- Step 113: twelve Library areas, all on from the start (docs/briefs/step-113-twelve-library-areas.md, Stacey 2026-12-10).
-- Additive: four new keys; the eight keys from 0233 stay (keys never change), so no playbook or file moves. Labels,
-- definitions, examples and order are updated, and every area now starts on. A firm's own saved choice
-- (library_org_areas) is not touched: an area a firm turned off stays off for that firm.

insert into library_area_catalog (key, label, description, examples, sort, default_enabled) values
  ('legal_research_drafting', 'Legal research & drafting', '', '', 30, true),
  ('discovery_litigation', 'Discovery & litigation', '', '', 90, true),
  ('filings_deadlines', 'Filings & deadlines', '', '', 100, true),
  ('transactions_closings', 'Transactions & closings', '', '', 110, true)
on conflict (key) do nothing;

update library_area_catalog c set label = v.label, description = v.description, examples = v.examples, sort = v.sort, default_enabled = true
from (values
  ('client_intake', 'Client intake & engagement', 'From the first inquiry to a signed, onboarded client.', 'Inquiry follow-up, initial intake, conflict-screening workflow, consultation scheduling, engagement letters, new client welcome.', 10),
  ('matter_management', 'Matter management', 'Running a matter day to day, from opening to closing the file.', 'Open a matter, organize the matter file, client status updates, task handoffs on a matter, close and archive a matter.', 20),
  ('legal_research_drafting', 'Legal research & drafting', 'Researching the law and preparing legal documents for attorney review.', 'Research memos, cite checking, first drafts of letters, contracts, motions and briefs from templates, proofreading and formatting.', 30),
  ('billing', 'Billing & finance', 'Time, invoices, getting paid and the firm''s books.', 'Time-entry cleanup, invoice preparation, billing review, collections follow-up, trust accounting routines, bookkeeping and month-end.', 40),
  ('firm_operations', 'Firm operations', 'The everyday running of the office.', 'Shared inbox, phones and mail, vendors, purchasing, calendars for the office, administrative routines and recurring office work.', 50),
  ('people_training', 'HR & training', 'Hiring, bringing people in, training them and handing work over.', 'Recruiting steps, staff onboarding, training plans, reviews, time off, role handoffs and offboarding.', 60),
  ('marketing', 'Marketing & business development', 'Bringing in new work and keeping in touch.', 'Content review, website and social posts, referral follow-up, newsletter production, client reviews and event preparation.', 70),
  ('technology_security', 'IT & systems', 'The firm''s tools, access and devices, and what to do when something goes wrong.', 'Tool setup, access requests, device onboarding, backups, software changes and incident routing.', 80),
  ('discovery_litigation', 'Discovery & litigation', 'Work on a contested case: discovery, evidence, hearings and trial preparation.', 'Discovery requests and responses, document production, deposition preparation, exhibit and hearing binders, subpoenas, trial preparation.', 90),
  ('filings_deadlines', 'Filings & deadlines', 'Getting documents filed and served, and keeping every deadline on the calendar.', 'Court and agency e-filing, service of process, docketing and calendaring deadlines, deadline reminders, rejected-filing fixes.', 100),
  ('transactions_closings', 'Transactions & closings', 'Carrying a deal or other transactional matter through to signing and closing.', 'Closing checklists, due diligence, entity formation, signature packets, real estate closings, post-closing follow-up.', 110),
  ('risk_compliance', 'Risk & compliance', 'Checks that keep the firm within its rules.', 'Internal policy checks, conflict and ethics procedures, record retention, escalation paths and periodic verification routines.', 120)
) as v(key, label, description, examples, sort)
where c.key = v.key;
