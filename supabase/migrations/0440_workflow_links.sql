-- Step 126 (docs/briefs/step-126-workflow-links.md, Stacey 2026-12-13): workflow links in the Library.
-- A workflow's "Start and end points" gets a list of triggers ("Starts when", where a trigger can be another
-- document of the firm being finished, whole or one stage, step or item), "Finished when", and an optional
-- "Next after this is done". The links show on both documents and in the exports.
-- Behind its own switch, workflow_links, which starts OFF. The release sets it to "staff" (Lawfecta Team) first.
-- Additive: one switch. The links are saved in the document itself, and the reverse lookup dela_doc_linked_from
-- already covers every document type, so no new function is needed. Safe to run twice.

insert into feature_switches (key, label, gate) values
  ('workflow_links', 'Library: a workflow''s "Start and end points" lists what starts it ("Starts when", including another document being finished), "Finished when" and "Next after this is done", and the links show on both documents (step 126)', 'Stacey checks it on the site with the Lawfecta Team, then opens it to everyone')
on conflict (key) do nothing;
