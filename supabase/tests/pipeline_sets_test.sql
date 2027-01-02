-- Step 82e, release 2 tests (docs/briefs/step-82e-prepared-process-pack.md): sets of master documents for attorney
-- claim listings. The month's budget in dollars and what a draft costs; who may prepare; a master is kept once for its
-- set and drafted again only when asked; copies to attorneys with no AI, and every reason a row is refused; the copies
-- wait in the sheet's order and land under their heading; no notice on a set document; the older one-document tool
-- keeps to its own rows; taking copies back. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;
do $$
declare owner_id uuid; grower uuid; support uuid; att uuid; org uuid; r jsonb; b jsonb; m1 uuid; m2 uuid; m3 uuid; pb uuid; pb2 uuid; n int; v_n int; v_doc jsonb; w jsonb; h uuid;
begin
  insert into people (bd_member_id, display_name, email) values (98301, 'Olga Owner', 'olga82e2@login.invalid') returning id into owner_id;
  insert into staff_roles (person_id, role) values (owner_id, 'owner');
  insert into people (bd_member_id, display_name, email) values (98302, 'Greg Growth', 'greg82e2@login.invalid') returning id into grower;
  insert into staff_roles (person_id, role) values (grower, 'growth');
  insert into people (bd_member_id, display_name, email) values (98303, 'Sam Support', 'sam82e2@login.invalid') returning id into support;
  insert into staff_roles (person_id, role) values (support, 'support');
  update feature_switches set state = 'everyone' where key in ('pipeline_prefill', 'playbook_library', 'library_headings');
  insert into pipeline_attorneys (bd_member_id, name, firm) values (98310, 'Ann Able', 'Able Law'), (98311, 'Bo Baker', 'Baker Law'), (98312, 'Cy Cole', 'Cole Law'), (98313, 'Di Dunn', 'Dunn Law');
  update pipeline_attorneys set left_out = true where bd_member_id = 98313;
  v_doc := '{"schema": 2, "type": "sop", "title": "Take in a new client (Family Law)", "roles": ["Attorney", "Paralegal"], "steps": [{"id": "s1", "text": "Send the intake form.", "role": "Paralegal", "basis": "proposed"}, {"id": "s2", "text": "Decide whether to take the matter.", "role": "Attorney", "basis": "proposed"}]}'::jsonb;

  -- ---------- 1. The budget: dollars for a calendar month, and a draft's cost ----------
  perform t_ok((select value from settings where key = 'pipeline.prep_budget_dollars') = '80'::jsonb, 'the budget starts at 80 dollars');
  perform t_ok((select value -> 'claude-opus-5-6' from settings where key = 'ai.price_cents_per_mtok') = '{"in": 400, "out": 2000}'::jsonb, 'the price of Claude Opus 5.6 is in the price list');
  b := dela_pipeline_budget();
  perform t_ok((b->>'budget_cents')::int = 8000 and (b->>'spent_cents')::int = 0 and (b->>'left_cents')::int = 8000 and (b->>'about_left')::int = 200 and (b->>'room')::boolean, 'nothing spent: ' || b::text);
  perform t_ok(dela_pipeline_micros('claude-opus-5-6', 10000, 5000) = 140000, '10,000 tokens in and 5,000 out on Opus 5.6 cost 14 cents (140,000 millionths of a dollar): ' || dela_pipeline_micros('claude-opus-5-6', 10000, 5000));
  perform t_ok(dela_pipeline_micros('claude-opus-5-6', 1, 0) = 4, 'one token is not rounded up to a cent');

  -- ---------- 2. Who may prepare ----------
  begin
    perform dela_pipeline_master_start(support, '{"set": "Family Law starter", "doc_key": "sop|intake|family law|"}'::jsonb); perform t_ok(false, 'support must be refused');
  exception when others then perform t_ok(sqlerrm not like 'FAILED%', 'support is refused'); end;
  begin
    perform dela_pipeline_sets(null, ''); perform t_ok(false, 'nobody must be refused');
  exception when others then perform t_ok(sqlerrm not like 'FAILED%', 'a caller who is not staff is refused'); end;
  update feature_switches set state = 'off' where key = 'pipeline_prefill';
  perform t_ok(dela_pipeline_master_start(owner_id, '{"set": "Family Law starter", "doc_key": "k1"}'::jsonb)->>'reason' = 'prefill_off', 'nothing is drafted while the switch is off');
  perform t_ok(dela_pipeline_set_apply(owner_id, '{"attorneys": [{"bd_member_id": 98310, "sets": ["x"]}]}'::jsonb)->>'reason' = 'prefill_off', 'nothing is copied while the switch is off');
  update feature_switches set state = 'everyone' where key = 'pipeline_prefill';

  -- ---------- 3. A master: started inside the budget, kept once, drafted again only when asked ----------
  perform t_ok(dela_pipeline_master_start(grower, '{"set": "", "doc_key": "k"}'::jsonb)->>'reason' = 'bad_request', 'a set needs a name');
  r := dela_pipeline_master_start(grower, '{"set": "Family Law  starter", "doc_key": "sop|intake|family law|", "type": "sop", "subject": "intake", "title": "Take in a new client (Family Law)", "practice_area": "Family Law", "heading": "Family Law", "sort": 1, "roles": ["Attorney", "Paralegal"], "tools": [{"name": "Clio", "help_url": ""}], "details": "Use the intake form."}'::jsonb);
  perform t_ok((r->>'ok')::boolean and not (r->>'duplicate')::boolean, 'the role Growth may start a draft: ' || r::text);
  m1 := (r->>'id')::uuid;
  -- AI review 171: a second start of the same document while the first is running is refused, so the AI is paid once
  perform t_ok(dela_pipeline_master_start(owner_id, '{"set": "Family Law starter", "doc_key": "sop|intake|family law|", "replace": true}'::jsonb)->>'reason' = 'being_drafted', 'a document being drafted is not started twice');
  perform t_ok((select count(*) from pipeline_masters where set_key = 'family law starter') = 1, 'and no second master is made');
  -- Follow-up: a running draft holds its expected cost, so a second person cannot pass the budget at the same moment
  b := dela_pipeline_budget();
  perform t_ok((b->>'held_cents')::int = 40 and (b->>'left_cents')::int = (b->>'budget_cents')::int - (b->>'spent_cents')::int - 40, 'a running draft holds 40 cents: ' || b::text);
  update settings set value = '0.5'::jsonb where key = 'pipeline.prep_budget_dollars';
  perform t_ok(dela_pipeline_master_start(owner_id, '{"set": "Family Law starter", "doc_key": "held|second"}'::jsonb)->>'reason' = 'budget_reached', 'with 50 cents and one draft running, a second draft is refused');
  perform t_ok(not exists (select 1 from pipeline_masters where doc_key = 'held|second'), 'and nothing is kept for it');
  update settings set value = '80'::jsonb where key = 'pipeline.prep_budget_dollars';
  -- AI review 171: a model with no saved price counts at the highest price in the list, never at zero
  perform t_ok(dela_pipeline_micros('a-model-nobody-saved-2027', 1000000, 1000000) >= dela_pipeline_micros('claude-opus-5-6', 1000000, 1000000) and dela_pipeline_micros('a-model-nobody-saved-2027', 1000, 0) > 0,
    'an unknown model is never free: ' || dela_pipeline_micros('a-model-nobody-saved-2027', 1000000, 1000000)::text);
  perform t_ok((select status = 'pending' and set_name = 'Family Law starter' and set_key = 'family law starter' from pipeline_masters where id = m1), 'the master waits for its draft, with the set name tidied');
  r := dela_pipeline_master_done(grower, m1, null, 'claude-opus-5-6', 1000, 0, '[]'::jsonb, 'Dela AI did not return a usable document');
  perform t_ok(not (r->>'ok')::boolean and (select status = 'failed' and body is null and version = 0 from pipeline_masters where id = m1), 'a draft that failed is marked and keeps nothing');
  perform t_ok((select count(*) = 1 and sum(micros) = 4000 and bool_and(not ok) from pipeline_spend), 'its tokens are still counted: ' || (select sum(micros) from pipeline_spend));
  r := dela_pipeline_master_done(grower, m1, v_doc, 'claude-opus-5-6', 10000, 5000, '[{"tool": "Clio", "source": "name_only"}]'::jsonb, '');
  perform t_ok((r->>'ok')::boolean and (r->>'cost_cents')::int = 14 and (r->>'version')::int = 1, 'the draft is kept and says what it cost: ' || r::text);
  perform t_ok((r->'budget'->>'spent_cents')::int = 15 and (r->'budget'->>'left_cents')::int = 7985, 'the month''s spend is the sum, rounded up to a cent: ' || (r->'budget')::text);
  r := dela_pipeline_master_start(owner_id, '{"set": "family law STARTER", "doc_key": "sop|intake|family law|"}'::jsonb);
  perform t_ok((r->>'duplicate')::boolean and (r->>'id')::uuid = m1, 'the same document of the same set (any letter case) is not drafted twice');
  r := dela_pipeline_master_start(owner_id, '{"set": "Family Law starter", "doc_key": "sop|intake|family law|", "replace": true, "subject": "intake", "heading": "Family Law", "sort": 1, "practice_area": "Family Law", "title": "Take in a new client (Family Law)"}'::jsonb);
  perform t_ok(not (r->>'duplicate')::boolean and (select status = 'drafted' from pipeline_masters where id = m1), 'replace starts a new draft and the old one stays until it is back');
  perform dela_pipeline_master_done(owner_id, m1, v_doc, 'claude-opus-5-6', 1000, 1000, '[]'::jsonb, '');
  perform t_ok((select version = 2 from pipeline_masters where id = m1), 'the new draft is version 2');
  begin
    update pipeline_spend set micros = 0; perform t_ok(false, 'the spend must not be changed');
  exception when others then perform t_ok(sqlerrm like '%append-only%', 'the record of what was spent cannot be changed'); end;

  -- ---------- 4. The budget stops drafting, and raising it gives room at once ----------
  update settings set value = '0.2'::jsonb where key = 'pipeline.prep_budget_dollars';
  r := dela_pipeline_master_start(owner_id, '{"set": "Family Law starter", "doc_key": "sop|conflict_check||", "title": "Run a conflict check", "heading": "Firm operations", "sort": 2}'::jsonb);
  perform t_ok(r->>'reason' = 'budget_reached' and not exists (select 1 from pipeline_masters where doc_key = 'sop|conflict_check||'), 'with less than one document''s cost left, nothing is started: ' || r::text);
  update settings set value = '0'::jsonb where key = 'pipeline.prep_budget_dollars';
  perform t_ok(dela_pipeline_master_start(owner_id, '{"set": "Family Law starter", "doc_key": "sop|conflict_check||"}'::jsonb)->>'reason' = 'budget_reached', 'a budget of 0 stops drafting');
  update settings set value = '"lots"'::jsonb where key = 'pipeline.prep_budget_dollars';
  perform t_ok(dela_pipeline_master_start(owner_id, '{"set": "Family Law starter", "doc_key": "sop|conflict_check||"}'::jsonb)->>'reason' = 'budget_reached', 'a budget that is not a number counts as 0');
  update settings set value = '80'::jsonb where key = 'pipeline.prep_budget_dollars';
  r := dela_pipeline_master_start(owner_id, '{"set": "Family Law starter", "doc_key": "sop|conflict_check||", "title": "Run a conflict check", "heading": "Firm operations", "sort": 2}'::jsonb);
  perform t_ok((r->>'ok')::boolean, 'raising the budget gives room at once');
  m2 := (r->>'id')::uuid;
  -- Spend from last month does not count against this month
  insert into pipeline_spend (at, model, micros) values (now() - interval '40 days', 'claude-opus-5-6', 70000000);
  perform t_ok((dela_pipeline_budget()->>'left_cents')::int > 7900, 'last month''s spend is not this month''s: ' || dela_pipeline_budget()::text);

  -- ---------- 5. Copies to attorneys: every refusal, and nothing until the whole set is drafted ----------
  r := dela_pipeline_set_apply(owner_id, '{"attorneys": [{"bd_member_id": 98310, "sets": ["Family Law starter"]}]}'::jsonb);
  perform t_ok(r->'rows'->0->>'reason' = 'set_not_ready' and (select count(*) = 0 from pipeline_playbooks), 'a set with a document that is not drafted is not copied: ' || r::text);
  perform dela_pipeline_master_done(owner_id, m2, v_doc || '{"title": "Run a conflict check"}'::jsonb, 'claude-opus-5-6', 1000, 1000, '[]'::jsonb, '');
  insert into people (bd_member_id, display_name, email) values (98312, 'Cy Cole', 'cy82e2@example.com') returning id into att;
  perform dela_ensure_side(att, 'attorney', 'att_free', 'bd');
  r := dela_pipeline_set_apply(grower, jsonb_build_object('dry_run', true, 'attorneys', '[
    {"bd_member_id": 98310, "sets": ["Family Law starter"], "firm_practice_areas": ["Family Law", "Estate Planning"], "states": ["tx", "ok"], "tools": [{"name": "Clio", "help_url": ""}]},
    {"bd_member_id": "abc", "sets": ["Family Law starter"]},
    {"bd_member_id": 98399, "sets": ["Family Law starter"]},
    {"bd_member_id": 98313, "sets": ["Family Law starter"]},
    {"bd_member_id": 98312, "sets": ["Family Law starter"]},
    {"bd_member_id": 98311, "sets": []},
    {"bd_member_id": 98311, "sets": ["No such set"]},
    {"bd_member_id": 98311, "sets": ["Family Law starter"], "firm_practice_areas": ["Bankruptcy"]}]'::jsonb));
  perform t_ok((r->>'dry_run')::boolean and (r->>'attorneys')::int = 1 and (r->>'refused')::int = 7 and (r->>'documents')::int = 2, 'a dry run counts and refuses: ' || r::text);
  perform t_ok((select jsonb_agg(x->>'reason' order by (x->>'row')::int) from jsonb_array_elements(r->'rows') x where not (x->>'ok')::boolean)
    = '["bad_member_number", "not_in_pipeline", "left_out", "already_claimed", "no_set", "unknown_set", "area_not_in_firm"]'::jsonb, 'each row says why it is refused: ' || (r->'rows')::text);
  perform t_ok((select count(*) = 0 from pipeline_playbooks) and (select practice_areas = '{}' from pipeline_attorneys where bd_member_id = 98310), 'a dry run saves nothing');
  r := dela_pipeline_set_apply(grower, '{"attorneys": [{"bd_member_id": 98310, "sets": ["Family Law starter"], "firm_practice_areas": ["Family Law", "Estate Planning"], "states": ["tx", "ok"], "tools": [{"name": "Clio", "help_url": ""}]},
    {"bd_member_id": 98311, "sets": ["family law starter"]}]}'::jsonb);
  perform t_ok((r->>'attorneys')::int = 2 and (r->>'documents')::int = 4 and (r->>'refused')::int = 0, 'the role Growth copies two documents to two attorneys: ' || r::text);
  perform t_ok((select count(*) = 2 and bool_and(status = 'waiting' and master_id is not null and set_name = 'Family Law starter') from pipeline_playbooks where bd_member_id = 98310), 'the copies wait');
  perform t_ok((select body->>'jurisdiction' = 'TX, OK' and master_version = 2 and heading = 'Family Law' from pipeline_playbooks where bd_member_id = 98310 and master_id = m1), 'a copy carries the firm''s states, the master''s version and its heading');
  perform t_ok((select practice_areas = array['Family Law', 'Estate Planning'] and states = array['TX', 'OK'] and practice_area = 'Family Law' and state = 'TX' and tools = '[{"name": "Clio", "help_url": ""}]'::jsonb from pipeline_attorneys where bd_member_id = 98310), 'the pipeline keeps the firm''s areas of law, states and tools');
  perform t_ok((select count(*) = 1 from pipeline_events where bd_member_id = 98310 and stage = 'playbook_made'), 'the stage "playbook made" is recorded once');
  r := dela_pipeline_set_apply(owner_id, '{"attorneys": [{"bd_member_id": 98310, "sets": ["Family Law starter"]}]}'::jsonb);
  perform t_ok((r->>'documents')::int = 0 and (r->'rows'->0->>'already')::int = 2 and (select count(*) = 2 from pipeline_playbooks where bd_member_id = 98310), 'the same sheet sent twice adds nothing: ' || r::text);
  -- One more set would go over the most documents for one attorney (3)
  r := dela_pipeline_master_start(owner_id, '{"set": "Billing pair", "doc_key": "sop|billing||", "title": "Prepare and send monthly invoices", "heading": "Firm operations"}'::jsonb);
  perform dela_pipeline_master_done(owner_id, (r->>'id')::uuid, v_doc || '{"title": "Prepare and send monthly invoices"}'::jsonb, 'claude-opus-5-6', 1000, 1000, '[]'::jsonb, '');
  r := dela_pipeline_master_start(owner_id, '{"set": "Billing pair", "doc_key": "sop|own||trust", "title": "Reconcile the trust account", "heading": ""}'::jsonb);
  m3 := (r->>'id')::uuid;
  perform dela_pipeline_master_done(owner_id, m3, v_doc || '{"title": "Reconcile the trust account"}'::jsonb, 'claude-opus-5-6', 1000, 1000, '[]'::jsonb, '');
  r := dela_pipeline_set_apply(owner_id, '{"attorneys": [{"bd_member_id": 98310, "sets": ["Billing pair"]}]}'::jsonb);
  perform t_ok(r->'rows'->0->>'reason' = 'too_many_documents' and r->'rows'->0->>'detail' = '4 of 3', 'more than 3 documents for one attorney is refused whole: ' || r::text);
  update settings set value = '1'::jsonb where key = 'pipeline.set_attorneys_per_call';
  perform t_ok(dela_pipeline_set_apply(owner_id, '{"attorneys": [{"bd_member_id": 98310, "sets": ["x"]}, {"bd_member_id": 98311, "sets": ["x"]}]}'::jsonb)->>'reason' = 'too_many_attorneys', 'more attorneys than one call takes is refused');
  update settings set value = '100'::jsonb where key = 'pipeline.set_attorneys_per_call';

  -- ---------- 6. The sets, as the team sees them ----------
  r := dela_pipeline_sets(grower, '');
  perform t_ok(jsonb_array_length(r->'sets') = 2 and (r->'sets'->1->>'set') = 'Family Law starter' and (r->'sets'->1->>'documents')::int = 2 and (r->'sets'->1->>'ready')::boolean
    and (r->'sets'->1->>'attorneys_waiting')::int = 2 and r->'sets'->1->'areas' = '["Family Law"]'::jsonb and r->'sets'->1->'docs' = 'null'::jsonb, 'the list of sets: ' || (r->'sets')::text);
  r := dela_pipeline_sets(grower, 'family law starter');
  perform t_ok(jsonb_array_length(r->'sets') = 1 and jsonb_array_length(r->'sets'->0->'docs') = 2 and jsonb_array_length(r->'sets'->0->'docs'->0->'steps') = 2, 'one set shows its documents with their steps: ' || (r->'sets')::text);
  perform t_ok(jsonb_array_length(r->'practice_areas') = 18 and r->'subjects' ? 'intake' and (r->>'docs_per_attorney')::int = 3, 'the answer carries the areas of law and the subjects from Settings');
  perform t_ok((dela_admin_pipeline(owner_id)->'budget'->>'budget_cents')::int = 8000 and jsonb_array_length(dela_admin_pipeline(owner_id)->'sets') = 2, 'the Pipeline page gets the budget and the sets');

  -- ---------- 7. The older one-document tool keeps to its own rows ----------
  r := dela_pipeline_prefill_save(owner_id, jsonb_build_object('bd_member_id', 98310, 'title', 'Old tool document', 'body', v_doc, 'source_url', 'https://able.example', 'request_id', 'old-1'));
  perform t_ok((r->>'ok')::boolean, 'the older tool still prepares its one document beside the set copies: ' || r::text);
  r := dela_pipeline_prefill_save(owner_id, jsonb_build_object('bd_member_id', 98310, 'title', 'Old tool document 2', 'body', v_doc, 'source_url', 'https://able.example', 'request_id', 'old-2', 'replace', true));
  perform t_ok((r->>'ok')::boolean and (select count(*) = 2 from pipeline_playbooks where bd_member_id = 98310 and master_id is not null and status = 'waiting'), 'replacing the older tool''s document does not take back a set copy');
  perform t_ok(dela_pipeline_playbook_of(98310)->>'title' = 'Old tool document 2' and jsonb_array_length(dela_pipeline_playbooks_of(98310)) = 3, 'the record lists every prepared document');
  update pipeline_playbooks set status = 'withdrawn' where bd_member_id = 98310 and master_id is null;

  -- ---------- 8. Delivery: in the sheet's order, under the heading, with no notice ----------
  insert into people (bd_member_id, display_name, email) values (98310, 'Ann Able', 'ann82e2@example.com') returning id into att;
  perform t_ok(dela_pipeline_waiting_all(att) = '[]'::jsonb, 'nothing waits for a person with no attorney workspace');
  perform dela_ensure_side(att, 'attorney', 'att_free', 'bd');
  org := dela_side_org(att, 'attorney');
  w := dela_pipeline_waiting_all(att);
  perform t_ok(jsonb_array_length(w) = 2 and w->0->>'title' = 'Take in a new client (Family Law)' and w->1->>'title' = 'Run a conflict check' and (w->0->>'set')::boolean and (w->0->>'org_id')::uuid = org, 'both copies wait, in the sheet''s order: ' || w::text);
  perform t_ok(dela_pipeline_waiting(att) is null, 'the older delivery does not pick up a set copy');
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'Take in a new client (Family Law)', 'pipeline:' || (w->0->>'id'), att) returning id into pb;
  perform dela_pipeline_delivered_set((w->0->>'id')::uuid, pb, att);
  select id into h from library_headings where org_id = org and title = 'Family Law' and removed_at is null;
  perform t_ok(h is not null and exists (select 1 from library_heading_items where heading_id = h and playbook_id = pb and position = 0), 'the document is under its heading, which was made for the firm');
  perform t_ok((select status = 'delivered' and playbook_id = pb from pipeline_playbooks where id = (w->0->>'id')::uuid), 'the copy is marked delivered');
  perform dela_pipeline_delivered_set((w->0->>'id')::uuid, pb, att);
  perform t_ok((select count(*) = 1 from library_heading_items where playbook_id = pb) and (select count(*) = 1 from library_headings where org_id = org), 'delivering twice changes nothing');
  -- A heading the firm already has (any letter case) is used, after what is there
  insert into library_headings (org_id, title, sort, created_by) values (org, 'firm OPERATIONS', 5, att) returning id into h;
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'The firm''s own', 'own-1', att) returning id into pb2;
  insert into library_heading_items (heading_id, playbook_id, position, added_by) values (h, pb2, 0, att);
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'Run a conflict check', 'pipeline:' || (w->1->>'id'), att) returning id into pb2;
  perform dela_pipeline_delivered_set((w->1->>'id')::uuid, pb2, att);
  perform t_ok(exists (select 1 from library_heading_items where heading_id = h and playbook_id = pb2 and position = 1) and (select count(*) = 2 from library_headings where org_id = org and removed_at is null), 'a heading the firm already has is used, and the document goes after what is there');
  perform t_ok(dela_pipeline_waiting_all(att) = '[]'::jsonb, 'nothing waits any more');
  perform t_ok(dela_pipeline_pb_note(att, pb) is null, 'a set document carries no "Prepared for you by Lawfecta" notice and offers no gig');
  perform t_ok((select opened_at is not null from pipeline_playbooks where playbook_id = pb) and exists (select 1 from pipeline_events where bd_member_id = 98310 and stage = 'playbook_opened'), 'its first opening is still recorded as "playbook opened"');
  -- A copy with no heading stays out of the headings
  perform dela_pipeline_set_apply(owner_id, '{"attorneys": [{"bd_member_id": 98311, "sets": ["Family Law starter"]}]}'::jsonb);
  insert into people (bd_member_id, display_name, email) values (98311, 'Bo Baker', 'bo82e2@example.com') returning id into att;
  perform dela_ensure_side(att, 'attorney', 'att_free', 'bd');
  update pipeline_playbooks set heading = '' where bd_member_id = 98311 and master_id = m2;
  insert into playbooks (org_id, title, request_id, created_by) values (dela_side_org(att, 'attorney'), 'Run a conflict check', 'pipeline:bo', att) returning id into pb;
  perform dela_pipeline_delivered_set((select id from pipeline_playbooks where bd_member_id = 98311 and master_id = m2), pb, att);
  perform t_ok(not exists (select 1 from library_heading_items where playbook_id = pb), 'a document with no heading is left under "Not under a heading"');

  -- ---------- 9. A claimed attorney gets no more copies; taking copies back ----------
  r := dela_pipeline_set_apply(owner_id, '{"attorneys": [{"bd_member_id": 98310, "sets": ["Family Law starter"]}]}'::jsonb);
  perform t_ok(r->'rows'->0->>'reason' = 'already_claimed', 'an attorney who has claimed is refused: ' || r::text);
  perform t_ok(dela_pipeline_set_withdraw(owner_id, '{"set": "Nope"}'::jsonb)->>'reason' = 'unknown_set', 'taking back from a set that is not there is refused');
  r := dela_pipeline_set_withdraw(grower, '{"set": "Family Law starter", "bd_member_ids": ["98311"]}'::jsonb);
  perform t_ok((r->>'documents')::int = 1 and (r->>'attorneys')::int = 1 and (r->>'delivered_kept')::int = 1, 'the copy that still waits is taken back, the delivered one stays: ' || r::text);
  perform t_ok((select count(*) = 2 from pipeline_playbooks where bd_member_id = 98310 and status = 'delivered'), 'another attorney''s documents are untouched');
  begin
    perform dela_pipeline_set_withdraw(support, '{"set": "Family Law starter"}'::jsonb); perform t_ok(false, 'support must be refused');
  exception when others then perform t_ok(sqlerrm not like 'FAILED%', 'support cannot take copies back'); end;

  -- ---------- 10. Release 3: a checklist master belongs to one drafted SOP of its set ----------
  perform t_ok(dela_pipeline_master_start(owner_id, '{"set": "Family Law starter", "doc_key": "x", "type": "checklist"}'::jsonb)->>'reason' = 'checklist_for_needed', 'a checklist names its SOP');
  perform t_ok(dela_pipeline_master_start(owner_id, '{"set": "Family Law starter", "doc_key": "x", "type": "checklist", "checklist_for": "billing"}'::jsonb)->>'reason' = 'sop_not_found', 'an SOP that is not in the set is refused');
  perform dela_pipeline_master_start(owner_id, '{"set": "Family Law starter", "doc_key": "sop|intake|estate planning|", "subject": "intake", "practice_area": "Estate Planning", "title": "Take in a new client (Estate Planning)"}'::jsonb);
  perform t_ok(dela_pipeline_master_start(owner_id, '{"set": "Family Law starter", "doc_key": "x", "type": "checklist", "checklist_for": "intake"}'::jsonb)->>'reason' = 'sop_ambiguous', 'two SOPs with that subject: the area of law must be given');
  perform t_ok(dela_pipeline_master_start(owner_id, '{"set": "Family Law starter", "doc_key": "x", "type": "checklist", "checklist_for": "intake", "practice_area": "Estate Planning"}'::jsonb)->>'reason' = 'sop_not_drafted', 'the SOP must be drafted first');
  r := dela_pipeline_master_start(owner_id, '{"set": "Family Law starter", "doc_key": "x", "type": "checklist", "checklist_for": "INTAKE", "practice_area": "family law"}'::jsonb);
  perform t_ok((r->>'ok')::boolean and r->>'title' = 'Take in a new client (Family Law) checklist' and r->>'heading' = 'Family Law' and (r->>'sort')::int = 1 and r->'sop'->'body'->>'title' = 'Take in a new client (Family Law)',
    'the checklist takes its SOP''s heading, order and a title, and the answer carries the SOP: ' || (r - 'sop')::text);
  perform t_ok((select type = 'checklist' and sop_master_id = m1 and doc_key = 'checklist|sop|intake|family law|' from pipeline_masters where id = (r->>'id')::uuid), 'the master is kept as that SOP''s checklist');
  perform dela_pipeline_master_done(owner_id, (r->>'id')::uuid, '{"schema": 2, "type": "checklist", "title": "Take in a new client (Family Law) checklist", "items": [{"id": "i1", "text": "Form sent", "required": true, "role": "", "section": ""}], "roles": []}'::jsonb, 'claude-opus-5-6', 1000, 500, '[]'::jsonb, '');
  perform t_ok((select jsonb_array_length(x->'steps') from jsonb_array_elements(dela_pipeline_sets(owner_id, 'Family Law starter')->'sets'->0->'docs') x where x->>'type' = 'checklist') = 1, 'the set lists a checklist''s items');
  -- The order a person's documents arrive in: the SOP before its checklist
  insert into pipeline_attorneys (bd_member_id, name) values (98314, 'Eve Ewing');
  update pipeline_masters set status = 'drafted', body = v_doc where set_key = 'family law starter' and status <> 'drafted';
  update settings set value = '9'::jsonb where key = 'pipeline.docs_per_attorney';
  perform dela_pipeline_set_apply(owner_id, '{"attorneys": [{"bd_member_id": 98314, "sets": ["Family Law starter"]}]}'::jsonb);
  insert into people (bd_member_id, display_name, email) values (98314, 'Eve Ewing', 'eve82e2@example.com') returning id into att;
  perform dela_ensure_side(att, 'attorney', 'att_pro', 'bd');
  w := dela_pipeline_waiting_all(att);
  perform t_ok((select array_agg(x->>'title' order by o) from jsonb_array_elements(w) with ordinality as e(x, o) where x->>'title' like 'Take in a new client (Family Law)%')
    = array['Take in a new client (Family Law)', 'Take in a new client (Family Law) checklist'], 'the checklist waits right after its SOP: ' || (select string_agg(x->>'title', ' | ') from jsonb_array_elements(w) x));

  -- ---------- 10b. AI review 172: how long a running draft holds its cost is a setting ----------
  update pipeline_masters set drafting_since = null;
  r := dela_pipeline_master_start(grower, '{"set": "Hold length", "doc_key": "sop|own||hold", "title": "Hold length"}'::jsonb);
  -- Release B (migration 0937): a draft with a run row holds until it ends (section 14). These checks are about a draft
  -- with no run row, one that started before that release: it is held by the hold setting, as before.
  delete from pipeline_runs where master_id = (r->>'id')::uuid;
  update pipeline_masters set drafting_since = now() - interval '5 minutes' where id = (r->>'id')::uuid;
  perform t_ok((dela_pipeline_budget()->>'held_cents')::int = 0, 'with the hold at 3 minutes, a draft started 5 minutes ago holds nothing');
  update settings set value = '10'::jsonb where key = 'pipeline.prep_hold_minutes';
  perform t_ok((dela_pipeline_budget()->>'held_cents')::int = 40, 'with the hold at 10 minutes it still holds its cost: ' || dela_pipeline_budget()::text);
  perform t_ok(dela_pipeline_master_start(grower, '{"set": "Hold length", "doc_key": "sop|own||hold", "title": "Hold length"}'::jsonb)->>'reason' = 'being_drafted', 'and a second draft of it is refused as still running');
  update settings set value = '999'::jsonb where key = 'pipeline.prep_hold_minutes';
  update pipeline_masters set drafting_since = now() - interval '31 minutes' where id = (r->>'id')::uuid;
  perform t_ok((dela_pipeline_budget()->>'held_cents')::int = 0, 'the hold never lasts more than 30 minutes, whatever the setting says');
  update settings set value = '2.5'::jsonb where key = 'pipeline.prep_hold_minutes';
  perform t_ok(dela_pipeline_hold() = interval '3 minutes' and (dela_pipeline_budget()->>'budget_cents') is not null, 'a value that is not a whole number counts as 3 and the budget is still read');
  update settings set value = '3'::jsonb where key = 'pipeline.prep_hold_minutes';
  -- ---------- 11. Follow-up: the AI was paid and the draft could not be kept. The spend is recorded once and the hold ends. ----------
  update pipeline_masters set drafting_since = null;
  r := dela_pipeline_master_start(grower, '{"set": "Spend only", "doc_key": "sop|own||spend", "title": "Spend only"}'::jsonb);
  m3 := (r->>'id')::uuid;
  n := (select count(*) from pipeline_spend);
  perform t_ok((dela_pipeline_budget()->>'held_cents')::int = 40, 'the new draft holds its expected cost: ' || dela_pipeline_budget()::text);
  r := dela_pipeline_spend_add(grower, m3, 'claude-opus-5-6', 1000, 500);
  perform t_ok((r->>'ok')::boolean and (select count(*) from pipeline_spend) = n + 1 and (select count(*) from pipeline_spend where master_id = m3 and not ok and micros > 0) = 1
    and (select drafting_since is null and status = 'failed' from pipeline_masters where id = m3) and (dela_pipeline_budget()->>'held_cents')::int = 0, 'the spend of a draft that was not kept is recorded: ' || r::text);
  perform t_ok(dela_pipeline_spend_add(grower, m3, 'claude-opus-5-6', 1000, 500)->>'reason' = 'not_drafting' and (select count(*) from pipeline_spend) = n + 1, 'and never twice');
  begin perform dela_pipeline_spend_add(support, m3, 'claude-opus-5-6', 1, 1); perform t_ok(false, 'support must be refused'); exception when others then null; end;
  perform t_ok((select count(*) from pipeline_spend) = n + 1, 'a refused person records nothing');
  -- ---------- 12. AI review 173: every draft has its own run number ----------
  update pipeline_masters set drafting_since = null;
  r := dela_pipeline_master_start(grower, '{"set": "Runs", "doc_key": "sop|own||runs", "title": "Runs"}'::jsonb);
  m3 := (r->>'id')::uuid;
  perform t_ok((r->>'run')::int = 1 and (select draft_run from pipeline_masters where id = m3) = 1, 'the first draft is run 1: ' || r::text);
  -- the first draft runs longer than the hold, and a second draft of the same document starts
  -- (since migration 0938 the first must be older than the longest a draft is counted as running: 30 minutes)
  update pipeline_masters set drafting_since = now() - interval '31 minutes' where id = m3;
  update pipeline_runs set started_at = now() - interval '31 minutes' where master_id = m3;
  r := dela_pipeline_master_start(grower, '{"set": "Runs", "doc_key": "sop|own||runs", "title": "Runs"}'::jsonb);
  perform t_ok((r->>'ok')::boolean and (r->>'run')::int = 2, 'the second draft is run 2: ' || r::text);
  n := (select count(*) from pipeline_spend);
  -- the first draft fails late: its cost is kept and the second draft goes on
  r := dela_pipeline_spend_add(grower, m3, 'claude-opus-5-6', 1000, 500, 1);
  perform t_ok((r->>'ok')::boolean and (r->>'superseded')::boolean and (select count(*) from pipeline_spend) = n + 1
    and (select drafting_since is not null and status = 'pending' and problem = '' and cost_micros > 0 from pipeline_masters where id = m3) and (dela_pipeline_budget()->>'held_cents')::int = 40,
    'a late cost record of an old draft keeps the cost and leaves the newer draft running: ' || r::text);
  perform t_ok(dela_pipeline_spend_add(grower, m3, 'claude-opus-5-6', 1000, 500, 1)->>'reason' = 'already_counted' and (select count(*) from pipeline_spend) = n + 1, 'and the same run is never counted twice');
  -- the same for a late end of the old draft with a body: it does not replace the newer draft
  r := dela_pipeline_master_done(grower, m3, '{"title": "Old", "steps": []}'::jsonb, 'claude-opus-5-6', 1000, 500, '[]'::jsonb, '', 1);
  perform t_ok(r->>'reason' = 'superseded' and (r->>'cost_cents')::int = 0 and (select count(*) from pipeline_spend) = n + 1
    and (select body is null and status = 'pending' and drafting_since is not null from pipeline_masters where id = m3), 'a late end of an old draft changes nothing and costs nothing twice: ' || r::text);
  -- the second draft ends well, once
  r := dela_pipeline_master_done(grower, m3, '{"title": "Runs", "steps": [{"text": "One"}]}'::jsonb, 'claude-opus-5-6', 1000, 500, '[]'::jsonb, '', 2);
  perform t_ok((r->>'ok')::boolean and (select count(*) from pipeline_spend) = n + 2 and (select status = 'drafted' and drafting_since is null and version = 1 from pipeline_masters where id = m3)
    and (select count(*) from pipeline_spend where master_id = m3 and draft_run = 2 and ok) = 1, 'the newer draft is kept: ' || r::text);
  -- its end arrives again (the answer was lost on the way), and then the fallback: nothing is counted again
  r := dela_pipeline_master_done(grower, m3, '{"title": "Runs", "steps": [{"text": "One"}]}'::jsonb, 'claude-opus-5-6', 1000, 500, '[]'::jsonb, '', 2);
  perform t_ok((select count(*) from pipeline_spend) = n + 2 and (r->>'cost_cents')::int = 0 and (r->>'ok')::boolean and (select version = 1 from pipeline_masters where id = m3)
    and (select count(*) from audit_log where action = 'pipeline_master_drafted' and object_id = m3::text) = 1, 'the same end twice is one cost, one version and one record: ' || r::text);
  perform t_ok(dela_pipeline_spend_add(grower, m3, 'claude-opus-5-6', 1000, 500, 2)->>'reason' = 'already_counted' and (select count(*) from pipeline_spend) = n + 2, 'a fallback after a save that did go through counts nothing');
  perform t_ok((select cost_micros from pipeline_masters where id = m3) = (select sum(micros) from pipeline_spend where master_id = m3), 'the document''s cost is the sum of its records');
  -- a late end of an old draft that nothing recorded yet: its cost is written once, as not kept, and the newer draft goes on
  r := dela_pipeline_master_start(grower, '{"set": "Runs", "doc_key": "sop|own||runs3", "title": "Runs 3"}'::jsonb);
  m3 := (r->>'id')::uuid;
  update pipeline_masters set drafting_since = now() - interval '31 minutes' where id = m3;
  update pipeline_runs set started_at = now() - interval '31 minutes' where master_id = m3;
  r := dela_pipeline_master_start(grower, '{"set": "Runs", "doc_key": "sop|own||runs3", "title": "Runs 3"}'::jsonb);
  n := (select count(*) from pipeline_spend);
  v_n := (dela_pipeline_budget()->>'drafted_this_month')::int;
  r := dela_pipeline_master_done(grower, m3, '{"title": "Old", "steps": [{"text": "Old"}]}'::jsonb, 'claude-opus-5-6', 1000, 500, '[]'::jsonb, '', 1);
  perform t_ok(r->>'reason' = 'superseded' and (r->>'cost_cents')::int > 0 and (select count(*) from pipeline_spend where master_id = m3 and draft_run = 1 and not ok and micros > 0) = 1 and (select count(*) from pipeline_spend) = n + 1
    and (select body is null and drafting_since is not null and cost_micros = (select sum(micros) from pipeline_spend where master_id = m3) from pipeline_masters where id = m3)
    and (dela_pipeline_budget()->>'drafted_this_month')::int = v_n, 'a late end of an old draft is paid for, not kept and not counted as a document: ' || r::text);
  -- the fallback closed a run first; its end then arrives late and changes nothing
  r := dela_pipeline_spend_add(grower, m3, 'claude-opus-5-6', 1000, 500, 2);
  r := dela_pipeline_master_done(grower, m3, '{"title": "Runs 3", "steps": [{"text": "One"}]}'::jsonb, 'claude-opus-5-6', 1000, 500, '[]'::jsonb, '', 2);
  perform t_ok(not (r->>'ok')::boolean and r->>'reason' = 'already_ended' and (select status = 'failed' and body is null from pipeline_masters where id = m3) and (select count(*) from pipeline_spend) = n + 2, 'an end after the fallback closed the run changes nothing: ' || r::text);
  -- older code, which sends no run, works as before: its record carries no run, so it is never taken for a run's own
  r := dela_pipeline_master_start(grower, '{"set": "Runs", "doc_key": "sop|own||runs2", "title": "Runs 2"}'::jsonb);
  m3 := (r->>'id')::uuid;
  r := dela_pipeline_master_done(grower, m3, '{"title": "Runs 2", "steps": [{"text": "One"}]}'::jsonb, 'claude-opus-5-6', 1000, 500, '[]'::jsonb, '');
  perform t_ok((r->>'ok')::boolean and (select status = 'drafted' from pipeline_masters where id = m3) and (select count(*) from pipeline_spend where master_id = m3 and draft_run is null) = 1, 'an end with no run number belongs to the newest run: ' || r::text);
  -- old and new code at once: old code's late end of an earlier draft closes the newest run (as before), and the newer code's own end is still paid for
  r := dela_pipeline_master_start(grower, '{"set": "Runs", "doc_key": "sop|own||runs4", "title": "Runs 4"}'::jsonb);
  m3 := (r->>'id')::uuid;
  update pipeline_masters set drafting_since = now() - interval '31 minutes' where id = m3;
  update pipeline_runs set started_at = now() - interval '31 minutes' where master_id = m3;
  r := dela_pipeline_master_start(grower, '{"set": "Runs", "doc_key": "sop|own||runs4", "title": "Runs 4"}'::jsonb);
  r := dela_pipeline_spend_add(grower, m3, 'claude-opus-5-6', 1000, 500);
  n := (select count(*) from pipeline_spend);
  r := dela_pipeline_master_done(grower, m3, '{"title": "Runs 4", "steps": [{"text": "One"}]}'::jsonb, 'claude-opus-5-6', 1000, 500, '[]'::jsonb, '', 2);
  perform t_ok((select count(*) from pipeline_spend) = n + 1 and (select cost_micros = (select sum(micros) from pipeline_spend where master_id = m3) from pipeline_masters where id = m3), 'the newer code''s run is still paid for after older code closed it: ' || r::text);
  -- AI review 175: the database itself refuses a second cost record for the same draft
  begin
    insert into pipeline_spend (actor, master_id, model, input_tokens, output_tokens, micros, draft_run) values (grower, m3, 'claude-opus-5-6', 1, 1, 1, 2);
    perform t_ok(false, 'a second cost record for the same run must be refused');
  exception when unique_violation then perform t_ok(true, 'a second cost record for the same run is refused by the database'); end;
  insert into pipeline_spend (actor, master_id, model, input_tokens, output_tokens, micros) values (grower, m3, 'claude-opus-5-6', 1, 1, 1), (grower, m3, 'claude-opus-5-6', 1, 1, 1);
  perform t_ok(true, 'records from code older than the run number are not held to it');
  -- ---------- 13. Release A (migration 0937): whole steps, the tools of a set, the hold, kept help pages ----------
  update pipeline_masters set drafting_since = null;
  update pipeline_runs set ended_at = now() where ended_at is null;
  r := dela_pipeline_master_start(grower, '{"set": "Polish", "doc_key": "sop|own||polish1", "title": "Polish one", "sort": 1, "tools": [{"name": "Clio", "help_url": "https://help.clio.example/start"}, {"name": "Asana", "help_url": ""}]}'::jsonb);
  m3 := (r->>'id')::uuid;
  r := dela_pipeline_master_done(grower, m3, jsonb_build_object('title', 'Polish one', 'steps', jsonb_build_array(jsonb_build_object('text', repeat('Long step. ', 60), 'role', 'Paralegal', 'system', 'Clio'))),
    'claude-opus-5-6', 1000, 500, '[]'::jsonb, '', (r->>'run')::int);
  perform t_ok((r->>'ok')::boolean, 'the first document of the set "Polish" is drafted: ' || r::text);
  r := dela_pipeline_master_start(grower, '{"set": "Polish", "doc_key": "sop|own||polish2", "title": "Polish two", "sort": 2, "tools": [{"name": "Clio", "help_url": ""}, {"name": "Box", "help_url": ""}, {"name": " ", "help_url": ""}]}'::jsonb);
  r := dela_pipeline_master_done(grower, (r->>'id')::uuid, '{"title": "Polish two", "steps": [{"text": "One"}]}'::jsonb, 'claude-opus-5-6', 1000, 500, '[]'::jsonb, '', (r->>'run')::int);
  r := dela_pipeline_sets(grower, 'polish');
  perform t_ok(jsonb_array_length(r->'sets') = 1 and r->'sets'->0->'docs'->0->'steps'->0->>'text' = repeat('Long step. ', 60) and length(r->'sets'->0->'docs'->0->'steps'->0->>'text') = 660,
    'a step longer than 400 characters comes back whole: ' || length(r->'sets'->0->'docs'->0->'steps'->0->>'text'));
  perform t_ok(r->'sets'->0->'tools' = '["Asana", "Box", "Clio"]'::jsonb, 'the set names its tools, each once, in order of the alphabet: ' || (r->'sets'->0->'tools')::text);
  perform t_ok(r->'sets'->0->'docs'->0->'tools' = '["Clio", "Asana"]'::jsonb and r->'sets'->0->'docs'->1->'tools' = '["Clio", "Box"]'::jsonb,
    'each document names its own tools, in the sheet''s order: ' || (r->'sets'->0->'docs'->0->'tools')::text || (r->'sets'->0->'docs'->1->'tools')::text);
  perform t_ok(r->'sets'->0->'docs'->0 ?& array['id', 'doc_key', 'type', 'subject', 'title', 'practice_area', 'heading', 'order', 'status', 'version', 'problem', 'notes', 'roles', 'chart', 'steps']
    and r->'sets'->0 ?& array['set', 'documents', 'drafted', 'ready', 'cost_cents', 'areas', 'attorneys_waiting', 'attorneys_delivered', 'docs'], 'every key the list had before is still there');
  r := dela_pipeline_sets(grower, '');
  perform t_ok((select x->'tools' = '["Asana", "Box", "Clio"]'::jsonb and x->'docs' = 'null'::jsonb from jsonb_array_elements(r->'sets') x where x->>'set' = 'Polish'), 'the short list of every set names the tools too: ' || (r->'sets')::text);
  perform t_ok((select bool_and(jsonb_typeof(x->'tools') = 'array') from jsonb_array_elements(r->'sets') x), 'every set has a list of tools, empty when it names none');

  -- The hold is never shorter than 3 minutes and never longer than 30
  update settings set value = '1'::jsonb where key = 'pipeline.prep_hold_minutes';
  perform t_ok(dela_pipeline_hold() = interval '3 minutes', 'with the setting at 1 the hold is 3 minutes: ' || dela_pipeline_hold()::text);
  update settings set value = '99'::jsonb where key = 'pipeline.prep_hold_minutes';
  perform t_ok(dela_pipeline_hold() = interval '30 minutes' and dela_pipeline_hold() = dela_pipeline_hold_max(), 'with the setting at 99 the hold is 30 minutes: ' || dela_pipeline_hold()::text);
  update settings set value = '12'::jsonb where key = 'pipeline.prep_hold_minutes';
  perform t_ok(dela_pipeline_hold() = interval '12 minutes', 'a value between 3 and 30 is used as it is');
  update settings set value = '3'::jsonb where key = 'pipeline.prep_hold_minutes';
  perform t_ok((select note like '%Between 3 and 30.%' and note not like '%Between 1 and 30%' from settings where key = 'pipeline.prep_hold_minutes'), 'the note of the setting says between 3 and 30');

  -- Kept help pages
  perform t_ok((select value from settings where key = 'pipeline.help_page_keep_days') = '30'::jsonb, 'a help page is kept 30 days');
  r := dela_pipeline_help_page(grower, 'https://example.com/Help');
  perform t_ok((r->>'ok')::boolean and not (r->>'found')::boolean and not (r->>'fresh')::boolean and r->>'text' = '' and r ? 'read_at', 'a page never read is not found: ' || r::text);
  r := dela_pipeline_help_page_keep(grower, 'HTTPS://Example.com/Help/', '   ' || repeat('How to open a matter. ', 400) || '   ');
  perform t_ok(r = '{"ok": true}'::jsonb, 'a page that was read is kept: ' || r::text);
  r := dela_pipeline_help_page(grower, 'https://example.com/Help#x');
  perform t_ok((r->>'found')::boolean and (r->>'fresh')::boolean and length(r->>'text') = 6000 and left(r->>'text', 3) = 'How' and (r->>'read_at')::timestamptz <= now(),
    'it is found under the same link written another way, new enough, and cut to 6000 characters: ' || left(r::text, 200));
  r := dela_pipeline_help_page_keep(grower, 'https://example.com/Help#x', repeat('The page as it reads today. ', 10));
  perform t_ok((r->>'ok')::boolean and (select count(*) from pipeline_help_pages) = 1 and (select reads = 2 and url_key = 'https://example.com/Help' and text like 'The page as it reads today.%' from pipeline_help_pages),
    '"HTTPS://Example.com/Help/" and "https://example.com/Help#x" are one row, read twice: ' || (select count(*) from pipeline_help_pages));
  -- Review of 0937: a "#/" part is the page on some help sites, a path keeps its letters, and a very long link is refused
  perform t_ok(dela_pipeline_url_key('https://App.X.com/#/docs/a') = 'https://app.x.com/#/docs/a' and dela_pipeline_url_key('https://app.x.com/#/docs/a') <> dela_pipeline_url_key('https://app.x.com/#/docs/b')
    and dela_pipeline_url_key('https://x.com/Doc/AbC') <> dela_pipeline_url_key('https://x.com/doc/abc') and dela_pipeline_url_key('https://x.com/a#top') = 'https://x.com/a',
    'two "#/" pages and two paths that differ by case are different pages; a plain "#part" is dropped');
  r := dela_pipeline_help_page_keep(grower, 'https://example.com/' || repeat('a', 3000), repeat('Text of the page. ', 10));
  perform t_ok(not (r->>'ok')::boolean and r->>'reason' = 'bad_url', 'a link longer than 1,000 characters is refused, with no error: ' || r::text);
  update settings set value = '3000000'::jsonb where key = 'pipeline.help_page_keep_days';
  r := dela_pipeline_help_page(grower, 'https://example.com/Help');
  perform t_ok((r->>'found')::boolean and (r->>'fresh')::boolean, 'a very large number of days reads as 10 years, with no error: ' || left(r::text, 120));
  update settings set value = '30'::jsonb where key = 'pipeline.help_page_keep_days';
  update pipeline_help_pages set read_at = now() - interval '31 days';
  r := dela_pipeline_help_page(grower, 'https://example.com/Help/');
  perform t_ok((r->>'found')::boolean and not (r->>'fresh')::boolean and r->>'text' like 'The page as it reads today.%', 'after 31 days it is still found, with its text, and no longer new enough: ' || left(r::text, 200));
  update settings set value = '60'::jsonb where key = 'pipeline.help_page_keep_days';
  perform t_ok((dela_pipeline_help_page(grower, 'https://example.com/Help')->>'fresh')::boolean, 'with the setting at 60 days it is new enough again');
  update settings set value = '0'::jsonb where key = 'pipeline.help_page_keep_days';
  update pipeline_help_pages set read_at = now() - interval '23 hours';
  perform t_ok((dela_pipeline_help_page(grower, 'https://example.com/Help')->>'fresh')::boolean, 'a page is kept one day at least, whatever the setting says');
  update settings set value = '"soon"'::jsonb where key = 'pipeline.help_page_keep_days';
  perform t_ok((dela_pipeline_help_page(grower, 'https://example.com/Help')->>'found')::boolean, 'a setting that is not a number does not stop the page from being read');
  update settings set value = '30'::jsonb where key = 'pipeline.help_page_keep_days';
  r := dela_pipeline_help_page_keep(grower, 'https://example.com/Help', '   ' || repeat('x', 79) || '   ');
  perform t_ok(not (r->>'ok')::boolean and r->>'reason' = 'too_short' and (select reads = 2 and text like 'The page%' from pipeline_help_pages), 'a page with under 80 characters is refused and the kept copy stays: ' || r::text);
  perform t_ok((dela_pipeline_help_page_keep(grower, 'https://example.com/short', repeat('x', 80))->>'ok')::boolean, '80 characters are enough');
  n := (select count(*) from pipeline_help_pages);
  perform t_ok(dela_pipeline_help_page_keep(grower, 'http://example.com/help', repeat('x', 200))->>'reason' = 'bad_url' and dela_pipeline_help_page_keep(grower, 'example.com/help', repeat('x', 200))->>'reason' = 'bad_url'
    and dela_pipeline_help_page_keep(grower, 'https://', repeat('x', 200))->>'reason' = 'bad_url' and dela_pipeline_help_page_keep(grower, null, repeat('x', 200))->>'reason' = 'bad_url'
    and (select count(*) from pipeline_help_pages) = n, 'a link that does not start with https:// is refused');
  begin perform dela_pipeline_help_page(support, 'https://example.com/Help'); perform t_ok(false, 'support must not read a kept help page'); exception when others then if sqlerrm like 'FAILED:%' then raise; end if; end;
  begin perform dela_pipeline_help_page_keep(support, 'https://example.com/other', repeat('x', 200)); perform t_ok(false, 'support must not keep a help page'); exception when others then if sqlerrm like 'FAILED:%' then raise; end if; end;
  perform t_ok((select count(*) from pipeline_help_pages) = n, 'a refused person keeps nothing');
  perform t_ok(not has_function_privilege('anon', 'dela_pipeline_help_page(uuid, text)', 'execute') and not has_function_privilege('authenticated', 'dela_pipeline_help_page(uuid, text)', 'execute')
    and not has_function_privilege('anon', 'dela_pipeline_help_page_keep(uuid, text, text)', 'execute') and not has_function_privilege('authenticated', 'dela_pipeline_help_page_keep(uuid, text, text)', 'execute')
    and not has_function_privilege('anon', 'dela_pipeline_url_key(text)', 'execute') and not has_function_privilege('authenticated', 'dela_pipeline_url_key(text)', 'execute')
    and not has_function_privilege('anon', 'dela_pipeline_hold_max()', 'execute') and not has_function_privilege('authenticated', 'dela_pipeline_hold_max()', 'execute')
    and not has_function_privilege('anon', 'dela_pipeline_run_end(uuid, int)', 'execute') and not has_function_privilege('authenticated', 'dela_pipeline_run_end(uuid, int)', 'execute')
    and not has_function_privilege('anon', 'pipeline_masters_run_end()', 'execute') and not has_function_privilege('authenticated', 'pipeline_masters_run_end()', 'execute'),
    'a visitor and a signed-in member cannot run the new functions');
  perform t_ok((select bool_and(c.relrowsecurity) and count(*) = 2 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in ('pipeline_help_pages', 'pipeline_runs'))
    and not exists (select 1 from pg_policies where tablename in ('pipeline_help_pages', 'pipeline_runs'))
    and not has_table_privilege('anon', 'pipeline_help_pages', 'select') and not has_table_privilege('authenticated', 'pipeline_help_pages', 'select')
    and not has_table_privilege('anon', 'pipeline_runs', 'select') and not has_table_privilege('authenticated', 'pipeline_runs', 'insert'), 'the two new tables are closed to visitors and members');

  -- ---------- 14. Release B (migration 0937): a running draft holds its cost until it ends ----------
  update pipeline_masters set drafting_since = null;
  update pipeline_runs set ended_at = now() where ended_at is null;
  perform t_ok((dela_pipeline_budget()->>'held_cents')::int = 0, 'nothing is running, nothing is held: ' || dela_pipeline_budget()::text);
  r := dela_pipeline_master_start(grower, '{"set": "Held", "doc_key": "sop|own||held1", "title": "Held one"}'::jsonb);
  m3 := (r->>'id')::uuid; v_n := (r->>'run')::int;
  perform t_ok((select count(*) from pipeline_runs where master_id = m3 and run = v_n and ended_at is null) = 1 and (dela_pipeline_budget()->>'held_cents')::int = 40,
    'the start of a draft writes its run, and the draft is held once (not once by its run and once more the older way): ' || dela_pipeline_budget()::text);
  -- the draft runs longer than the hold setting (3 minutes): its cost is still set aside
  update pipeline_runs set started_at = now() - interval '10 minutes' where master_id = m3;
  update pipeline_masters set drafting_since = now() - interval '10 minutes' where id = m3;
  b := dela_pipeline_budget();
  perform t_ok(dela_pipeline_hold() = interval '3 minutes' and (b->>'held_cents')::int = 40 and (b->>'left_cents')::int = (b->>'budget_cents')::int - (b->>'spent_cents')::int - 40,
    'a draft that started 10 minutes ago and has not ended still holds its expected cost: ' || b::text);
  perform t_ok(b ?& array['budget_cents', 'spent_cents', 'held_cents', 'left_cents', 'estimate_cents', 'room', 'about_left', 'drafted_this_month', 'month', 'timezone'], 'the budget keeps every key it had');
  -- a draft that never ends (the server stopped) lets go after 30 minutes
  update pipeline_runs set started_at = now() - interval '31 minutes' where master_id = m3;
  perform t_ok((dela_pipeline_budget()->>'held_cents')::int = 0, 'a run older than 30 minutes holds nothing');
  update pipeline_runs set started_at = now() - interval '29 minutes' where master_id = m3;
  perform t_ok((dela_pipeline_budget()->>'held_cents')::int = 40, 'a run of 29 minutes still holds');
  update pipeline_runs set started_at = now() - interval '10 minutes', ended_at = now() where master_id = m3;
  perform t_ok((dela_pipeline_budget()->>'held_cents')::int = 0, 'a run that ended holds nothing, also while the document still reads as being drafted');
  update pipeline_runs set ended_at = null where master_id = m3;
  -- the budget is full but for this draft: a second document finds no room while the first still runs
  update settings set value = to_jsonb(((dela_pipeline_budget()->>'spent_cents')::int + 79) / 100.0) where key = 'pipeline.prep_budget_dollars';
  r := dela_pipeline_master_start(grower, '{"set": "Held", "doc_key": "sop|own||held-no-room", "title": "No room"}'::jsonb);
  perform t_ok(r->>'reason' = 'budget_reached', 'with room for one draft and one running for 10 minutes, a second is refused: ' || r::text);
  update settings set value = '100000'::jsonb where key = 'pipeline.prep_budget_dollars';
  -- the draft ends: its cost is counted once and nothing is held any more
  n := (select count(*) from pipeline_spend);
  b := dela_pipeline_budget();
  r := dela_pipeline_master_done(grower, m3, '{"title": "Held one", "steps": [{"text": "One"}]}'::jsonb, 'claude-opus-5-6', 10000, 5000, '[]'::jsonb, '', v_n);
  perform t_ok((r->>'ok')::boolean and (r->'budget'->>'held_cents')::int = 0 and (select ended_at is not null from pipeline_runs where master_id = m3 and run = v_n)
    and (select count(*) from pipeline_spend) = n + 1 and (select sum(micros) from pipeline_spend where master_id = m3) = 140000 and (r->'budget'->>'spent_cents')::int = (b->>'spent_cents')::int + 14,
    'after the end of the draft nothing is held and its cost is counted once: ' || r::text);
  r := dela_pipeline_master_done(grower, m3, '{"title": "Held one", "steps": [{"text": "One"}]}'::jsonb, 'claude-opus-5-6', 10000, 5000, '[]'::jsonb, '', v_n);
  perform t_ok((select count(*) from pipeline_spend) = n + 1 and (r->'budget'->>'held_cents')::int = 0 and (r->'budget'->>'spent_cents')::int = (b->>'spent_cents')::int + 14, 'the same end again counts nothing and holds nothing: ' || r::text);
  -- a document drafted by code older than this release has no run row: it is held the older way, once
  r := dela_pipeline_master_start(grower, '{"set": "Held", "doc_key": "sop|own||held2", "title": "Held two"}'::jsonb);
  m3 := (r->>'id')::uuid;
  delete from pipeline_runs where master_id = m3;
  perform t_ok((dela_pipeline_budget()->>'held_cents')::int = 40, 'a draft with no run row is held by its start time, as before: ' || dela_pipeline_budget()::text);
  update pipeline_masters set drafting_since = now() - interval '5 minutes' where id = m3;
  perform t_ok((dela_pipeline_budget()->>'held_cents')::int = 0, 'and only for as long as the hold setting says');
  update pipeline_masters set drafting_since = now() where id = m3;
  r := dela_pipeline_master_done(grower, m3, '{"title": "Held two", "steps": [{"text": "One"}]}'::jsonb, 'claude-opus-5-6', 1000, 500, '[]'::jsonb, '');
  perform t_ok((r->>'ok')::boolean and (r->'budget'->>'held_cents')::int = 0, 'its end, sent the older way with no run, frees it: ' || r::text);
  -- a second draft of one document while the first still runs (past the hold setting, its run still open) is refused
  -- (migration 0938); a run older than the longest a draft is counted as running no longer blocks
  r := dela_pipeline_master_start(grower, '{"set": "Held", "doc_key": "sop|own||held3", "title": "Held three"}'::jsonb);
  m3 := (r->>'id')::uuid;
  update pipeline_runs set started_at = now() - interval '10 minutes' where master_id = m3;
  update pipeline_masters set drafting_since = now() - interval '10 minutes' where id = m3;
  r := dela_pipeline_master_start(grower, '{"set": "Held", "doc_key": "sop|own||held3", "title": "Held three"}'::jsonb);
  perform t_ok(r = jsonb_build_object('ok', false, 'reason', 'being_drafted', 'title', 'Held three') and (select count(*) from pipeline_runs where master_id = m3) = 1 and (select draft_run from pipeline_masters where id = m3) = 1
    and (dela_pipeline_budget()->>'held_cents')::int = 40, 'a second draft of a document whose draft still runs after 10 minutes is refused and holds no second cost: ' || r::text);
  update pipeline_runs set started_at = now() - interval '31 minutes' where master_id = m3;
  update pipeline_masters set drafting_since = now() - interval '31 minutes' where id = m3;
  r := dela_pipeline_master_start(grower, '{"set": "Held", "doc_key": "sop|own||held3", "title": "Held three"}'::jsonb);
  perform t_ok((r->>'ok')::boolean and (r->>'run')::int = 2 and (select count(*) from pipeline_runs where master_id = m3 and ended_at is null) = 2 and (dela_pipeline_budget()->>'held_cents')::int = 40,
    'a run older than the maximum does not block a new draft, and holds nothing: ' || r::text);
  -- the older draft turns out to be alive after all: both hold, each until its own end
  update pipeline_runs set started_at = now() - interval '10 minutes' where master_id = m3 and run = 1;
  perform t_ok((dela_pipeline_budget()->>'held_cents')::int = 80, 'two running drafts of one document hold two costs: ' || dela_pipeline_budget()::text);
  r := dela_pipeline_master_done(grower, m3, '{"title": "Old", "steps": [{"text": "Old"}]}'::jsonb, 'claude-opus-5-6', 1000, 500, '[]'::jsonb, '', 1);
  perform t_ok(r->>'reason' = 'superseded' and (r->'budget'->>'held_cents')::int = 40 and (select ended_at is not null from pipeline_runs where master_id = m3 and run = 1) and (select ended_at is null from pipeline_runs where master_id = m3 and run = 2),
    'the late end of the older draft frees its own hold and leaves the newer one: ' || r::text);
  r := dela_pipeline_spend_add(grower, m3, 'claude-opus-5-6', 1000, 500, 2);
  perform t_ok((r->>'ok')::boolean and (r->'budget'->>'held_cents')::int = 0 and (select count(*) from pipeline_runs where master_id = m3 and ended_at is null) = 0, 'the fallback record of the newer draft''s cost frees its hold: ' || r::text);
  -- the fallback record of an older draft, and a record that arrives after the cost was already counted
  r := dela_pipeline_master_start(grower, '{"set": "Held", "doc_key": "sop|own||held4", "title": "Held four"}'::jsonb);
  m3 := (r->>'id')::uuid;
  update pipeline_runs set started_at = now() - interval '31 minutes' where master_id = m3;
  update pipeline_masters set drafting_since = now() - interval '31 minutes' where id = m3;
  r := dela_pipeline_master_start(grower, '{"set": "Held", "doc_key": "sop|own||held4", "title": "Held four"}'::jsonb);
  update pipeline_runs set started_at = now() - interval '10 minutes' where master_id = m3 and run = 1;
  r := dela_pipeline_spend_add(grower, m3, 'claude-opus-5-6', 1000, 500, 1);
  perform t_ok((r->>'superseded')::boolean and (r->'budget'->>'held_cents')::int = 40 and (select ended_at is not null from pipeline_runs where master_id = m3 and run = 1), 'the fallback record of an older draft frees that draft''s hold only: ' || r::text);
  update pipeline_runs set ended_at = null where master_id = m3 and run = 1;
  r := dela_pipeline_spend_add(grower, m3, 'claude-opus-5-6', 1000, 500, 1);
  perform t_ok(r->>'reason' = 'already_counted' and (select ended_at is not null from pipeline_runs where master_id = m3 and run = 1) and (dela_pipeline_budget()->>'held_cents')::int = 40, 'a cost that was already counted ends its run all the same: ' || r::text);
  -- whatever else ends a document's draft ends its newest run
  update pipeline_masters set drafting_since = null where id = m3;
  perform t_ok((select ended_at is not null from pipeline_runs where master_id = m3 and run = 2) and (dela_pipeline_budget()->>'held_cents')::int = 0, 'a draft that is ended in the document''s row holds nothing');
  -- a second draft of a document is still refused while the first is inside the hold setting, and allowed after it
  r := dela_pipeline_master_start(grower, '{"set": "Held", "doc_key": "sop|own||held5", "title": "Held five"}'::jsonb);
  m3 := (r->>'id')::uuid;
  perform t_ok(dela_pipeline_master_start(grower, '{"set": "Held", "doc_key": "sop|own||held5", "title": "Held five"}'::jsonb)->>'reason' = 'being_drafted' and (select count(*) from pipeline_runs where master_id = m3) = 1,
    'a second draft of a document that is being drafted is refused, as before, and writes no run');
  update pipeline_masters set drafting_since = null where id = m3;

  -- ---------- 15. Guards (migration 0938, AI review 177) ----------
  update pipeline_masters set drafting_since = null;
  update pipeline_runs set ended_at = now() where ended_at is null;
  -- a second start while the newest run is open: refused as a running draft always was, no run, no second cost
  r := dela_pipeline_master_start(grower, '{"set": "Guard", "doc_key": "sop|own||guard1", "title": "Guard one"}'::jsonb);
  m3 := (r->>'id')::uuid; v_n := (r->>'run')::int;
  update pipeline_runs set started_at = now() - interval '12 minutes' where master_id = m3;
  update pipeline_masters set drafting_since = now() - interval '12 minutes' where id = m3;
  n := (select count(*) from pipeline_runs);
  r := dela_pipeline_master_start(grower, '{"set": "Guard", "doc_key": "sop|own||guard1", "title": "Guard one again"}'::jsonb);
  perform t_ok(r = jsonb_build_object('ok', false, 'reason', 'being_drafted', 'title', 'Guard one'), 'a second start while the newest run is open is refused with the reason and shape of a running draft: ' || r::text);
  perform t_ok((select count(*) from pipeline_runs) = n and (select draft_run = v_n and title = 'Guard one' from pipeline_masters where id = m3) and (dela_pipeline_budget()->>'held_cents')::int = 40,
    'the refused start starts no run, changes nothing in the document and holds no second cost: ' || dela_pipeline_budget()::text);
  perform t_ok(dela_pipeline_master_start(grower, '{"set": "Guard", "doc_key": "sop|own||guard1", "title": "Guard one", "replace": true}'::jsonb)->>'reason' = 'being_drafted', 'asking to draft again changes nothing about that');
  -- the run ends with a problem (no document): a new start works
  r := dela_pipeline_master_done(grower, m3, null, 'claude-opus-5-6', 100, 50, '[]'::jsonb, 'The AI gave no document.', v_n);
  r := dela_pipeline_master_start(grower, '{"set": "Guard", "doc_key": "sop|own||guard1", "title": "Guard one"}'::jsonb);
  perform t_ok((r->>'ok')::boolean and (r->>'run')::int = v_n + 1 and (select count(*) from pipeline_runs where master_id = m3 and ended_at is null) = 1, 'after the run ended a new draft starts: ' || r::text);
  -- the maximum follows the setting
  perform t_ok(dela_pipeline_hold_max() = interval '30 minutes' and (select value from settings where key = 'pipeline.prep_hold_max_minutes') = '30'::jsonb, 'the longest a draft counts as running starts at 30 minutes, from its setting');
  update pipeline_runs set started_at = now() - interval '11 minutes' where master_id = m3 and run = v_n + 1;
  update pipeline_masters set drafting_since = now() - interval '11 minutes' where id = m3;
  perform t_ok(dela_pipeline_master_start(grower, '{"set": "Guard", "doc_key": "sop|own||guard1", "title": "Guard one"}'::jsonb)->>'reason' = 'being_drafted' and (dela_pipeline_budget()->>'held_cents')::int = 40, 'a run of 11 minutes blocks and holds while the maximum is 30');
  update settings set value = '10'::jsonb where key = 'pipeline.prep_hold_max_minutes';
  perform t_ok(dela_pipeline_hold_max() = interval '10 minutes' and (dela_pipeline_budget()->>'held_cents')::int = 0, 'maximum set to 10: a run of 11 minutes holds nothing: ' || dela_pipeline_budget()::text);
  r := dela_pipeline_master_start(grower, '{"set": "Guard", "doc_key": "sop|own||guard1", "title": "Guard one"}'::jsonb);
  perform t_ok((r->>'ok')::boolean and (r->>'run')::int = v_n + 2, 'maximum set to 10: a run of 11 minutes no longer blocks a new draft: ' || r::text);
  update pipeline_masters set drafting_since = null where id = m3;
  update pipeline_runs set ended_at = now() where ended_at is null;
  update settings set value = '999'::jsonb where key = 'pipeline.prep_hold_max_minutes';
  perform t_ok(dela_pipeline_hold_max() = interval '120 minutes', '999 is taken as 120 minutes: ' || dela_pipeline_hold_max());
  update settings set value = '2147483648000'::jsonb where key = 'pipeline.prep_hold_max_minutes';
  perform t_ok(dela_pipeline_hold_max() = interval '120 minutes', 'a number too large for a whole number is still taken as 120 minutes: ' || dela_pipeline_hold_max());
  update settings set value = '45.0'::jsonb where key = 'pipeline.prep_hold_max_minutes';
  perform t_ok(dela_pipeline_hold_max() = interval '45 minutes', '45.0 is 45 minutes: ' || dela_pipeline_hold_max());
  update settings set value = '45.5'::jsonb where key = 'pipeline.prep_hold_max_minutes';
  perform t_ok(dela_pipeline_hold_max() = interval '30 minutes', 'a number that is not whole gives 30: ' || dela_pipeline_hold_max());
  update settings set value = '1'::jsonb where key = 'pipeline.prep_hold_max_minutes';
  perform t_ok(dela_pipeline_hold_max() = interval '5 minutes', '1 is taken as 5 minutes: ' || dela_pipeline_hold_max());
  -- the hold setting never goes past the maximum
  update settings set value = '30'::jsonb where key = 'pipeline.prep_hold_minutes';
  perform t_ok(dela_pipeline_hold() = interval '5 minutes', 'the hold is never longer than the maximum (5): ' || dela_pipeline_hold());
  update settings set value = '"soon"'::jsonb where key = 'pipeline.prep_hold_max_minutes';
  perform t_ok(dela_pipeline_hold_max() = interval '30 minutes' and dela_pipeline_hold() = interval '30 minutes', 'a value in words gives 30 minutes: ' || dela_pipeline_hold_max());
  update settings set value = '7.5'::jsonb where key = 'pipeline.prep_hold_max_minutes';
  perform t_ok(dela_pipeline_hold_max() = interval '30 minutes', 'a value that is not a whole number gives 30 minutes: ' || dela_pipeline_hold_max());
  update settings set value = '30'::jsonb where key = 'pipeline.prep_hold_max_minutes';
  update settings set value = '500'::jsonb where key = 'pipeline.prep_hold_minutes';
  perform t_ok(dela_pipeline_hold() = interval '30 minutes', 'the hold is never longer than the maximum (30): ' || dela_pipeline_hold());
  update settings set value = '3'::jsonb where key = 'pipeline.prep_hold_minutes';
  perform t_ok(dela_pipeline_hold() = interval '3 minutes', 'the hold is 3 minutes again');
  -- the list of sets says what a new draft reads of its set
  r := dela_pipeline_sets(grower, '');
  perform t_ok((r->>'context_docs')::int = 6 and (r->>'context_chars')::int = 3500 and jsonb_typeof(r->'context_docs') = 'number' and jsonb_typeof(r->'context_chars') = 'number', 'the list of sets carries what a draft reads of its set: ' || (r - 'sets')::text);
  perform t_ok(r ?& array['ok', 'on', 'budget', 'subjects', 'practice_areas', 'docs_per_attorney', 'sets'], 'the list of sets keeps every key it had');
  perform t_ok((dela_pipeline_sets(grower, 'Guard')->'sets'->0) ?& array['set', 'documents', 'drafted', 'ready', 'cost_cents', 'areas', 'tools', 'attorneys_waiting', 'attorneys_delivered', 'docs']
    and (dela_pipeline_sets(grower, 'Guard')->'sets'->0->'docs'->0) ?& array['id', 'doc_key', 'type', 'subject', 'title', 'practice_area', 'heading', 'order', 'tools', 'status', 'version', 'problem', 'notes', 'roles', 'chart', 'steps'],
    'a set and a document in the list keep every key they had');
  update settings set value = '2'::jsonb where key = 'pipeline.set_context_docs';
  update settings set value = '8000'::jsonb where key = 'pipeline.set_context_chars';
  r := dela_pipeline_sets(grower, '');
  perform t_ok((r->>'context_docs')::int = 2 and (r->>'context_chars')::int = 8000, 'they follow the settings: ' || (r - 'sets')::text);
  update settings set value = '0'::jsonb where key = 'pipeline.set_context_docs';
  update settings set value = '100'::jsonb where key = 'pipeline.set_context_chars';
  r := dela_pipeline_sets(grower, '');
  perform t_ok((r->>'context_docs')::int = 0 and (r->>'context_chars')::int = 500, '0 documents turns it off, and too little text is taken as 500: ' || (r - 'sets')::text);
  update settings set value = '50'::jsonb where key = 'pipeline.set_context_docs';
  update settings set value = '99999'::jsonb where key = 'pipeline.set_context_chars';
  r := dela_pipeline_sets(grower, '');
  perform t_ok((r->>'context_docs')::int = 12 and (r->>'context_chars')::int = 12000, 'too much is taken as 12 documents and 12000 characters: ' || (r - 'sets')::text);
  update settings set value = '-3'::jsonb where key = 'pipeline.set_context_docs';
  perform t_ok((dela_pipeline_sets(grower, '')->>'context_docs')::int = 0, 'a number below 0 is taken as 0');
  update settings set value = '"many"'::jsonb where key = 'pipeline.set_context_docs';
  update settings set value = '1.5'::jsonb where key = 'pipeline.set_context_chars';
  r := dela_pipeline_sets(grower, '');
  perform t_ok((r->>'context_docs')::int = 6 and (r->>'context_chars')::int = 3500, 'a value that is not a whole number gives 6 and 3500: ' || (r - 'sets')::text);
  update settings set value = '6'::jsonb where key = 'pipeline.set_context_docs';
  update settings set value = '3500'::jsonb where key = 'pipeline.set_context_chars';
  perform t_ok((select count(*) from settings where key in ('pipeline.prep_hold_max_minutes', 'pipeline.set_context_docs', 'pipeline.set_context_chars') and section = 'Pipeline' and status = 'R' and label like 'Pipeline: %' and note <> '') = 3,
    'the three new settings are in Settings under Pipeline');
  perform t_ok((select label = 'Pipeline: days before a kept help page is read again' and note like '%never deleted by itself%' and note like '%drop a kept page%' from settings where key = 'pipeline.help_page_keep_days'),
    'the help page setting says that a kept page is read again, not deleted');
  -- a team member drops a kept help page
  r := dela_pipeline_help_page_keep(grower, 'https://help.droptool.invalid/articles/Upload#top', repeat('How to upload a file to the tool. ', 5));
  perform t_ok((r->>'ok')::boolean and (dela_pipeline_help_page(grower, 'https://help.droptool.invalid/articles/Upload')->>'found')::boolean, 'a help page is kept');
  begin
    perform dela_pipeline_help_page_drop(support, 'https://help.droptool.invalid/articles/Upload'); perform t_ok(false, 'support must not drop a kept page');
  exception when others then perform t_ok(sqlerrm not like 'FAILED%', 'support is refused'); end;
  perform t_ok((dela_pipeline_help_page(grower, 'https://help.droptool.invalid/articles/Upload')->>'found')::boolean, 'the page is still kept after the refusal');
  r := dela_pipeline_help_page_drop(grower, 'https://HELP.droptool.invalid/articles/Upload/#part');
  perform t_ok(r = '{"ok": true, "dropped": true}'::jsonb, 'the drop finds the page by the same key as the keep and says it dropped it: ' || r::text);
  r := dela_pipeline_help_page(grower, 'https://help.droptool.invalid/articles/Upload');
  perform t_ok(not (r->>'found')::boolean and r->>'text' = '' and not exists (select 1 from pipeline_help_pages where url like '%droptool%'), 'the dropped page is not found any more: ' || r::text);
  r := dela_pipeline_help_page_drop(grower, 'https://help.droptool.invalid/articles/Upload');
  perform t_ok(r = '{"ok": true, "dropped": false}'::jsonb, 'a second drop says nothing was dropped: ' || r::text);
  perform t_ok(dela_pipeline_help_page_drop(grower, null) = '{"ok": true, "dropped": false}'::jsonb, 'a drop with no link drops nothing');
  perform t_ok(not has_function_privilege('anon', 'dela_pipeline_help_page_drop(uuid, text)', 'execute') and not has_function_privilege('authenticated', 'dela_pipeline_help_page_drop(uuid, text)', 'execute')
    and not has_function_privilege('anon', 'dela_pipeline_int(text, int, int, int)', 'execute') and not has_function_privilege('authenticated', 'dela_pipeline_int(text, int, int, int)', 'execute')
    and not has_function_privilege('anon', 'dela_pipeline_hold_max()', 'execute') and not has_function_privilege('authenticated', 'dela_pipeline_master_start(uuid, jsonb)', 'execute')
    and not has_function_privilege('anon', 'dela_pipeline_sets(uuid, text)', 'execute') and not has_function_privilege('authenticated', 'dela_pipeline_sets(uuid, text)', 'execute'),
    'a visitor and a signed-in member cannot run the new and the changed functions');
  update settings set value = '80'::jsonb where key = 'pipeline.prep_budget_dollars';
end $$;
rollback;
\echo passed: pipeline sets (step 82e release 2)
