-- Step 96b tests (docs/briefs/step-96b-attorney-path.md): the guided path for a new attorney in the database.
-- The path reaches only members the switch reaches; the firm's tools; skipped screens; one source for firm facts;
-- a gig that waits for the license and goes live by itself; the counts for the admin area. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

do $$
declare
  att uuid; att2 uuid; fl uuid; staff uuid; org uuid; org2 uuid; pb uuid; pb2 uuid; gig uuid; gig2 uuid; lic uuid; r jsonb; n int; v_switch text; v_before jsonb;
begin
  select state into v_switch from feature_switches where key = 'guided_onboarding';
  select jsonb_object_agg(key, state) into v_before from feature_switches where key in ('profiles', 'attorney_verification', 'flex_gigs');
  insert into people (bd_member_id, display_name, email) values (9961, 'Ada Attorney', 'ada96b@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (9962, 'Ben Other', 'ben96b@login.invalid') returning id into att2;
  insert into people (bd_member_id, display_name, email) values (9963, 'Fay Freelancer', 'fay96b@login.invalid') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (9964, 'Sue Support', 'sue96b@login.invalid') returning id into staff;
  insert into staff_roles (person_id, role) values (staff, 'support');
  perform dela_ensure_side(att, 'attorney', 'att_plus', 'staff_grant');
  perform dela_ensure_side(att2, 'attorney', 'att_plus', 'staff_grant');
  perform dela_ensure_side(fl, 'freelancer', 'fl_free', 'staff_grant');
  org := dela_side_org(att, 'attorney');
  org2 := dela_side_org(att2, 'attorney');
  update feature_switches set state = 'everyone' where key in ('profiles', 'attorney_verification', 'flex_gigs');

  -- ---------- 1. The switch off: nothing is offered and nothing can be saved ----------
  update feature_switches set state = 'off' where key = 'guided_onboarding';
  perform t_ok(not (dela_start_get(att, 'attorney')->>'on')::boolean, 'switch off: the attorney is not offered the path');
  perform t_ok(dela_start_set(att, 'attorney', '{"step": 2}')->>'reason' = 'start_off', 'switch off: no progress is kept');
  perform t_ok(dela_firm_tools_set(att, '[{"name": "Clio", "source": "catalog"}]')->>'reason' = 'start_off', 'switch off: no tools are saved');

  -- ---------- 2. On: the attorney side of the path ----------
  update feature_switches set state = 'everyone' where key = 'guided_onboarding';
  r := dela_start_get(att, 'attorney');
  perform t_ok((r->>'on')::boolean and r->>'side' = 'attorney' and (r->>'free_docs_left')::int = 1 and r->'tools' = '[]'::jsonb, 'on: the attorney is offered the path, with one free first document: ' || r::text);
  perform t_ok(dela_start_get(fl, 'freelancer')->'tools' = 'null'::jsonb and dela_start_get(fl, 'freelancer')->'doc' = 'null'::jsonb, 'a freelancer''s path carries no firm tools and no document');
  r := dela_start_set(att, 'attorney', '{"step": 3, "size": "2-5", "skip": 2}');
  perform t_ok((r->>'step')::int = 3 and r->'draft'->>'size' = '2-5' and r->'skipped' = '[2]'::jsonb, 'a firm size and a skipped screen are kept: ' || r::text);
  r := dela_start_set(att, 'attorney', '{"skip": 2}');
  perform t_ok(r->'skipped' = '[2]'::jsonb, 'skipping the same screen twice keeps it once');
  r := dela_start_set(att, 'attorney', '{"unskip": 2, "skip": 4, "size": "huge"}');
  perform t_ok(r->'skipped' = '[4]'::jsonb and r->'draft'->>'size' = '2-5', 'a screen done after all leaves the list, and a size that is not one of the four is ignored: ' || r::text);
  perform t_ok(dela_start_set(fl, 'freelancer', '{"skip": 3}')->>'reason' = 'attorneys_only', 'a freelancer cannot use the attorney''s parts of the path');

  -- ---------- 3. The firm's tools ----------
  r := dela_firm_tools_set(att, '[{"name": "Clio", "source": "catalog"}, {"name": "Acme Case", "source": "pasted", "url": "https://www.acme-case.example"}]');
  perform t_ok((r->>'ok')::boolean and (r->>'added')::int = 2 and jsonb_array_length(r->'tools') = 2, 'a catalog tool and a pasted one are saved: ' || r::text);
  r := dela_firm_tools_set(att, '[{"name": "Clio", "source": "catalog"}, {"name": "Acme Case", "source": "pasted", "url": "https://www.acme-case.example"}]');
  perform t_ok((r->>'added')::int = 0 and (r->>'removed')::int = 0, 'the same list again changes nothing');
  r := dela_firm_tools_set(att, '[{"name": "Fake", "source": "pasted", "url": "http://fake.example"}]');
  perform t_ok(r->>'reason' = 'https_only' and jsonb_array_length(dela_firm_tools_list(att)) = 2, 'a pasted tool without an https address is refused and the list is unchanged');
  r := dela_firm_tools_set(att, '[{"name": "clio", "source": "catalog"}]');
  perform t_ok((r->>'removed')::int = 1 and jsonb_array_length(r->'tools') = 1 and r->'tools'->0->>'read_state' = 'not_read', 'a tool left out is removed; the kept one waits to be read (release 96b-2): ' || r::text);
  perform t_ok(exists (select 1 from firm_tools where org_id = org and name = 'Acme Case' and status = 'removed' and removed_at is not null), 'a removed tool stays on record');
  perform t_ok(dela_firm_tools_set(fl, '[{"name": "Clio", "source": "catalog"}]')->>'reason' = 'attorneys_only', 'a freelancer has no firm tools');
  perform t_ok(jsonb_array_length(dela_firm_tools_list(att2)) = 0, 'another firm sees none of these tools');

  -- ---------- 4. The first document: only one from the attorney's own Library ----------
  insert into playbooks (org_id, title, request_id, created_by) values (org, 'Run a conflict check', 't96b-1', att) returning id into pb;
  insert into playbooks (org_id, title, request_id, created_by) values (org2, 'Another firm''s document', 't96b-2', att2) returning id into pb2;
  perform t_ok(dela_start_set(att, 'attorney', jsonb_build_object('doc_id', pb2))->>'reason' = 'not_found', 'another firm''s document cannot be put on the path');
  r := dela_start_set(att, 'attorney', jsonb_build_object('doc_id', pb, 'count_doc', true, 'step', 5));
  perform t_ok(r->'doc'->>'title' = 'Run a conflict check' and (r->>'free_docs_left')::int = 0, 'the first document is kept and the free one is used: ' || r::text);
  perform t_ok((select first_value_at from start_progress where person_id = att and side = 'attorney') is not null, 'the first value is counted');

  -- ---------- 5. One source for firm facts ----------
  perform dela_profile_save(att, jsonb_build_object('side', 'attorney', 'body', '{"first_name": "Ada", "practice_areas": ["Family law"], "jurisdictions": ["TX"]}'::jsonb, 'missing', '["last_name"]'::jsonb, 'version', 0));
  perform t_ok(not exists (select 1 from firm_profiles where org_id = org and body ? 'documents'), 'before the firm profile for documents is saved, the profile does not start it');
  r := dela_doc_firm_save_side(att, 'attorney', '{"size": "2-5", "practice_areas": ["Family law"], "jurisdictions": "TX", "roles": [{"name": "Attorney", "kind": "attorney"}], "systems": {}}');
  perform t_ok((r->>'ok')::boolean, 'the firm profile for documents is saved: ' || r::text);
  perform dela_profile_save(att, jsonb_build_object('side', 'attorney', 'body', '{"first_name": "Ada", "practice_areas": ["Family law", "Immigration"], "jurisdictions": ["TX", "NM"]}'::jsonb, 'missing', '["last_name"]'::jsonb, 'version', 1));
  r := (select body->'documents' from firm_profiles where org_id = org);
  perform t_ok(r->'practice_areas' = '["Family law", "Immigration"]'::jsonb and r->>'jurisdictions' = 'TX, NM' and r->>'size' = '2-5', 'the profile''s practice areas and states are the firm''s for documents: ' || r::text);
  r := dela_firm_facts(att, 'attorney');
  perform t_ok((r->>'on')::boolean and (r->>'owner')::boolean and r->'jurisdictions' = '["TX", "NM"]'::jsonb, 'the firm''s facts name the owner''s profile as their source');
  update feature_switches set state = 'off' where key = 'guided_onboarding';
  perform dela_profile_save(att, jsonb_build_object('side', 'attorney', 'body', '{"first_name": "Ada", "practice_areas": ["Tax"], "jurisdictions": ["TX"]}'::jsonb, 'missing', '["last_name"]'::jsonb, 'version', 2));
  perform t_ok((select body->'documents'->'practice_areas' from firm_profiles where org_id = org) = '["Family law", "Immigration"]'::jsonb, 'with the path off, a profile save leaves the firm profile for documents as it was');
  update feature_switches set state = 'everyone' where key = 'guided_onboarding';

  -- ---------- 6. A gig that waits for the license ----------
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, request_id)
    values (org, att, pb, 1, 'Conflict checks for new matters', '{"task": "Run the conflict check for each new matter."}', 50000, 80000, 't96b-g1') returning id into gig;
  insert into gigs (org_id, created_by, playbook_id, playbook_version, title, public, budget_min_cents, budget_max_cents, request_id)
    values (org, att, pb, 1, 'A gig with no task', '{}', 50000, 80000, 't96b-g2') returning id into gig2;
  r := dela_gig_wait(att, gig, true);
  perform t_ok(r->>'reason' = 'profile_incomplete', 'a gig cannot wait while the profile itself is incomplete: ' || r::text);
  perform dela_profile_save(att, jsonb_build_object('side', 'attorney', 'body', '{"first_name": "Ada", "last_name": "Attorney", "practice_areas": ["Tax"], "jurisdictions": ["TX"]}'::jsonb, 'missing', '[]'::jsonb, 'version', 3));
  r := dela_gig_wait(att, gig, true);
  perform t_ok(r->>'reason' = 'license_needed', 'with no license sent, the attorney is asked for it first: ' || r::text);
  insert into licenses (person_id, request_id, bar_key, country, region, bar_number, name_on_record, method, status)
    values (att, 't96b-lic', 'TX:96000001', 'US', 'TX', '96-000001', 'Ada Attorney', 'video', 'pending') returning id into lic;
  perform t_ok(dela_gig_wait(att2, gig, true)->>'reason' = 'not_found', 'another attorney cannot make this gig wait');
  perform t_ok(dela_gig_wait(att, gig2, true)->>'reason' = 'gig_needs_task', 'a gig Post would refuse cannot wait either');
  r := dela_gig_wait(att, gig, true);
  perform t_ok((r->>'ok')::boolean and (r->>'waiting')::boolean, 'with the license with the Team, the gig waits: ' || r::text);
  r := dela_gig_wait(att, gig, true);
  perform t_ok((r->>'duplicate')::boolean, 'a second click changes nothing');
  perform t_ok(dela_gig_waiting_ids(att) = jsonb_build_array(gig) and dela_gig_waiting_ids(att2) = '[]'::jsonb, 'the waiting gig is listed for its own firm only');
  perform t_ok(dela_gig_go_live_get(att2, gig) is null, 'another attorney cannot read its state');
  -- Stopped, then waiting again
  r := dela_gig_wait(att, gig, false);
  perform t_ok(not (r->>'waiting')::boolean and (select state from gig_go_live where gig_id = gig) = 'stopped', 'the attorney can stop the wait');
  perform t_ok((dela_gig_wait(att, gig, true)->>'waiting')::boolean, 'and ask for it again');
  -- The Team verifies the license: the gig goes live by itself, and the attorney is told
  update licenses set status = 'verified', decided_at = now() where id = lic;
  perform t_ok((select status from gigs where id = gig) = 'open' and (select state from gig_go_live where gig_id = gig) = 'live', 'the license is verified and the gig is open');
  perform t_ok(exists (select 1 from notifications where person_id = att and dedupe_key = 'golive:' || gig || ':in_app' and title = 'Your gig is live'), 'the attorney gets a notice that the gig is live');
  perform t_ok(exists (select 1 from gig_events where gig_id = gig and action = 'went_live_by_itself' and actor_type = 'system'), 'the gig''s history says it went live by itself');
  perform t_ok((dela_gig_wait(att, gig, true)->>'live')::boolean, 'asking to wait on a gig that is open says it is live');
  update licenses set status = 'verified' where id = lic;
  perform t_ok((select count(*) from notifications where person_id = att and channel = 'in_app' and dedupe_key like 'golive:%') = 1, 'a second save of the license posts nothing twice');
  -- With a verified license there is nothing to wait for
  perform t_ok(dela_gig_wait(att, gig2, true)->>'reason' = 'can_post_now', 'an attorney who may post is told to post');

  -- ---------- 7. The counts for the admin area ----------
  r := dela_admin_start_funnel(staff)->'sides'->'attorney';
  perform t_ok((r->>'started')::int >= 1 and (r->>'tools_saved')::int >= 1 and (r->>'first_document')::int >= 1 and (r->>'license_verified')::int >= 1 and (r->>'gig_live_by_itself')::int >= 1,
    'the Team sees the attorney counts: ' || r::text);
  perform t_ok(position(att::text in (dela_admin_start_funnel(staff))::text) = 0, 'counts only, no member ids');
  begin
    perform dela_admin_start_funnel(att);
    perform t_ok(false, 'a member may not read the counts');
  exception when others then
    perform t_ok(sqlerrm = 'forbidden', 'a member is refused the counts');
  end;

  -- Leave the database as it was for the suites that follow
  update staff_roles set revoked_at = now() where person_id = staff;
  update feature_switches set state = v_switch where key = 'guided_onboarding';
  update feature_switches f set state = v_before->>f.key where f.key in ('profiles', 'attorney_verification', 'flex_gigs');
end $$;
select 'attorney path tests passed' as result;
