-- Step 82e, release 1 tests (docs/briefs/step-82e-prepared-process-pack.md): claim listings imported in the website's
-- back office. The claim plans as a list for each kind (and the old setting as a fallback); a listing read from the
-- website is kept, so it can be corrected and taken down like one Dela AI created; a claimed one cannot; duplicates and
-- people who asked not to be listed are flagged; an attorney joins the pipeline once; the read twice changes nothing;
-- the kept copy lists the public links; who may do it. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;
do $$
declare owner_id uuid; grower uuid; support uuid; member uuid; r jsonb; rows jsonb; n int;
begin
  insert into people (bd_member_id, display_name, email) values (98201, 'Olga Owner', 'olga82e@login.invalid') returning id into owner_id;
  insert into staff_roles (person_id, role) values (owner_id, 'owner');
  insert into people (bd_member_id, display_name, email) values (98202, 'Greg Growth', 'greg82e@login.invalid') returning id into grower;
  insert into staff_roles (person_id, role) values (grower, 'growth');
  insert into people (bd_member_id, display_name, email) values (98203, 'Sam Support', 'sam82e@login.invalid') returning id into support;
  insert into staff_roles (person_id, role) values (support, 'support');
  insert into people (bd_member_id, display_name, email) values (98204, 'Mia Member', 'mia82e@example.com') returning id into member;
  perform dela_ensure_side(member, 'freelancer', 'fl_free', 'bd');
  update feature_switches set state = 'everyone' where key = 'claim_listings';

  -- ---------- 1. The claim plans, a list for each kind ----------
  update settings set value = '{"attorney": [15, 21], "freelancer": [6], "agency": [16, 6, 15]}'::jsonb where key = 'claim.plans_by_kind';
  perform t_ok(dela_claim_plan_lists() = '{"attorney": [15, 21], "agency": [16], "freelancer": [6]}'::jsonb, 'a plan named under two kinds counts once, for the first of attorney, freelancer, agency: ' || dela_claim_plan_lists()::text);
  perform t_ok(dela_claim_plan_all() = array[6, 15, 16, 21], 'every claim plan: ' || dela_claim_plan_all()::text);
  perform t_ok(dela_claim_plan_kind(21) = 'attorney' and dela_claim_plan_kind(16) = 'agency' and dela_claim_plan_kind(6) = 'freelancer' and dela_claim_plan_kind(3) is null, 'the kind of a plan');
  perform t_ok(dela_claim_plan_first() = '{"attorney": 15, "agency": 16, "freelancer": 6}'::jsonb, 'the plan new listings are created on is the first of its list');
  update settings set value = '{"attorney": 15, "freelancer": "6", "agency": [0, -2, 1.5, "x", 16]}'::jsonb where key = 'claim.plans_by_kind';
  perform t_ok(dela_claim_plan_lists() = '{"attorney": [15], "agency": [16], "freelancer": []}'::jsonb, 'one number is a list of one; anything that is not a whole plan number is left out: ' || dela_claim_plan_lists()::text);
  update settings set value = '{"attorney": [15]}'::jsonb where key = 'claim.plans_by_kind';
  update settings set value = '{"freelancer": 6, "attorney": 99, "agency": 0}'::jsonb where key = 'claim.plan_ids';
  perform t_ok(dela_claim_plan_lists() = '{"attorney": [15], "agency": [], "freelancer": [6]}'::jsonb, 'a kind missing from the new setting falls back to the old one: ' || dela_claim_plan_lists()::text);
  update settings set value = '"nonsense"'::jsonb where key = 'claim.plans_by_kind';
  perform t_ok(dela_claim_plan_all() = array[6, 99], 'a setting that is not a list for each kind falls back to the old one');
  update settings set value = '{"attorney": [15, 21], "freelancer": [6], "agency": [16]}'::jsonb where key = 'claim.plans_by_kind';
  perform t_ok((dela_pipeline_rules(owner_id))->'claim_plan_ids' = '[6, 15, 16, 21]'::jsonb and (dela_pipeline_rules(owner_id))->'claim_plans_by_kind'->'attorney' = '[15, 21]'::jsonb, 'the pipeline follows the claim plans');
  perform t_ok((dela_claim_batches(owner_id))->'plans' = '{"attorney": 15, "agency": 16, "freelancer": 6}'::jsonb and (dela_claim_batches(owner_id))->'plan_lists'->'attorney' = '[15, 21]'::jsonb, 'older code still reads one plan for each kind');
  perform t_ok(not exists (select 1 from pg_proc where prosrc like '%claim.plan_ids%' and proname <> 'dela_claim_plan_lists') and not exists (select 1 from pg_proc where prosrc like '%pipeline.claim_plan_ids%'), 'no function reads the old settings but the fallback');

  -- ---------- 2. Who may read the website's listings ----------
  rows := jsonb_build_array(
    jsonb_build_object('bd_member_id', '92001', 'plan_id', '15', 'listing_type', 'Individual', 'first_name', 'Ada', 'last_name', 'Torney', 'company', 'Torney Law', 'city', 'Dallas', 'state', 'TX', 'website', 'https://torney.example', 'email', 'ada82e@example.com', 'listing_path', 'texas/dallas/ada-torney', 'listed_at', '2026-12-30 10:00:00'),
    jsonb_build_object('bd_member_id', '92002', 'plan_id', '21', 'listing_type', 'Individual', 'first_name', 'Bo', 'last_name', 'Barr', 'company', 'Torney Law', 'city', 'Dallas', 'state', 'TX', 'website', 'https://torney.example/bo', 'email', 'bo82e@example.com'),
    jsonb_build_object('bd_member_id', '92003', 'plan_id', '6', 'listing_type', 'Individual', 'first_name', 'Fran', 'last_name', 'Lance', 'city', 'Austin', 'state', 'TX', 'email', 'fran82e@example.com'),
    jsonb_build_object('bd_member_id', '92004', 'plan_id', '6', 'listing_type', 'Company', 'company', 'Help Agency', 'city', 'Waco', 'state', 'TX', 'email', 'agency82e@example.com'),
    jsonb_build_object('bd_member_id', '92005', 'plan_id', '16', 'listing_type', 'Company', 'company', 'Second Agency', 'city', 'Waco', 'state', 'TX', 'email', 'second82e@example.com'),
    jsonb_build_object('bd_member_id', '92006', 'plan_id', '3', 'first_name', 'Paid', 'last_name', 'Member', 'state', 'TX'),
    jsonb_build_object('bd_member_id', 'abc', 'plan_id', '15'));
  begin
    perform dela_claim_import_save(support, rows); perform t_ok(false, 'another team role must be refused');
  exception when others then perform t_ok(sqlerrm not like 'FAILED%', 'another team role is refused'); end;
  begin
    perform dela_claim_import_save(member, rows); perform t_ok(false, 'a member must be refused');
  exception when others then perform t_ok(sqlerrm not like 'FAILED%', 'a member is refused'); end;
  update feature_switches set state = 'off' where key = 'claim_listings';
  perform t_ok((dela_claim_import_save(owner_id, rows))->>'reason' = 'claims_off', 'switched off: nothing is kept');
  update feature_switches set state = 'everyone' where key = 'claim_listings';
  update settings set value = 'false'::jsonb where key = 'claim.growth_manages';
  begin
    perform dela_claim_import_save(grower, rows); perform t_ok(false, 'growth must be refused while claim.growth_manages is No');
  exception when others then perform t_ok(sqlerrm not like 'FAILED%', 'growth is refused while claim.growth_manages is No'); end;
  update settings set value = 'true'::jsonb where key = 'claim.growth_manages';
  perform t_ok(not exists (select 1 from claim_listings where bd_member_id between 92001 and 92099), 'nothing was kept by a refused read');

  -- ---------- 3. The read keeps every listing on a claim plan ----------
  r := dela_claim_import_save(grower, rows);
  perform t_ok(r->>'ok' = 'true' and (r->>'read')::int = 6 and (r->>'new')::int = 5 and (r->>'known')::int = 0 and (r->>'not_claim')::int = 1, 'five listings on claim plans are kept, the paid member is not: ' || r::text);
  perform t_ok(r->'by_kind' = '{"attorney": {"new": 2, "known": 0}, "freelancer": {"new": 1, "known": 0}, "agency": {"new": 2, "known": 0}}'::jsonb, 'counted by kind; a company on the freelancer claim plan is an agency: ' || (r->'by_kind')::text);
  perform t_ok((r->>'pipeline_added')::int = 2, 'both attorneys joined the pipeline');
  perform t_ok(r->'flagged' = '[]'::jsonb, 'two people at one firm with their own names and emails are not duplicates: ' || (r->'flagged')::text);
  perform t_ok(r::text not like '%@example.com%', 'no email address comes back');
  perform t_ok((select count(*) from claim_listings l join claim_batches b on b.id = l.batch_id where b.source = 'import' and b.status = 'done' and l.status = 'created' and l.created_at is null and l.seen_at is not null and l.bd_member_id between 92001 and 92005) = 5, 'kept as created listings of one import batch, outside the daily cap');
  perform t_ok((select kind from claim_listings where bd_member_id = 92002) = 'attorney' and (select kind from claim_listings where bd_member_id = 92004) = 'agency' and (select kind from claim_listings where bd_member_id = 92005) = 'agency', 'the kind comes from the plan');
  perform t_ok((select count(*) from pipeline_attorneys where bd_member_id in (92001, 92002)) = 2 and not exists (select 1 from pipeline_attorneys where bd_member_id in (92003, 92004, 92005)), 'only attorneys are in the pipeline');
  perform t_ok((select count(*) from pipeline_events where bd_member_id = 92001 and stage = 'listing_built') = 1 and (select at::date from pipeline_events where bd_member_id = 92001 and stage = 'listing_built') = date '2026-12-30', '"listing built" on the day the website listed them');
  perform t_ok((dela_claim_open('', 92004))->>'kind' = 'agency' or (dela_claim_open('', 92004))->>'reason' = 'claims_off', 'the claim page learns the kind from the kept copy');

  -- ---------- 4. The read again changes nothing ----------
  r := dela_claim_import_save(owner_id, rows || jsonb_build_array(jsonb_build_object('bd_member_id', '92001', 'plan_id', '15', 'first_name', 'Ada', 'last_name', 'Torney-Hill', 'company', 'Torney Law', 'city', 'Plano', 'state', 'TX', 'email', 'ada82e@example.com')));
  perform t_ok((r->>'new')::int = 0 and (r->>'known')::int = 6 and (r->>'pipeline_added')::int = 0 and r->'flagged' = '[]'::jsonb and r->>'batch_id' is null, 'a second read keeps nothing new and makes no batch: ' || r::text);
  perform t_ok((select count(*) from claim_listings where bd_member_id = 92001) = 1 and (select last_name || '|' || city from claim_listings where bd_member_id = 92001) = 'Torney-Hill|Plano', 'a kept listing follows the website');
  perform t_ok((select count(*) from pipeline_events where bd_member_id = 92001 and stage = 'listing_built') = 1, '"listing built" is recorded once');

  -- ---------- 5. A kept listing is the team''s to correct and take down; a claimed one is not ----------
  perform t_ok((dela_claim_listing_of(grower, 92003))->>'ok' = 'true', 'an imported listing can be corrected');
  perform t_ok((dela_claim_listing_of(grower, 92099))->>'reason' = 'not_a_claim_listing', 'a member Dela AI does not keep cannot');
  insert into people (bd_member_id, display_name, email) values (92005, 'Second Agency', 'second82e@example.com');
  perform dela_ensure_side((select id from people where bd_member_id = 92005), 'freelancer', 'fl_free', 'bd');
  perform t_ok((dela_claim_listing_of(owner_id, 92005))->>'reason' = 'already_claimed', 'a claimed listing belongs to the member');
  r := dela_claim_removed(grower, 92003, 'Asked by email');
  perform t_ok(r->>'ok' = 'true' and (select status from claim_listings where bd_member_id = 92003) = 'removed' and exists (select 1 from claim_removed where email = 'fran82e@example.com'), 'taken down and remembered');
  perform t_ok((dela_claim_listing_of(grower, 92003))->>'reason' = 'removed', 'a listing taken down cannot be changed');

  -- ---------- 6. Duplicates and people who asked not to be listed ----------
  r := dela_claim_import_save(owner_id, jsonb_build_array(
    jsonb_build_object('bd_member_id', '92003', 'plan_id', '6', 'first_name', 'Fran', 'last_name', 'Lance', 'state', 'TX', 'email', 'fran82e@example.com'),
    jsonb_build_object('bd_member_id', '92010', 'plan_id', '6', 'first_name', 'Fran', 'last_name', 'Lance', 'state', 'TX', 'email', 'other82e@example.com'),
    jsonb_build_object('bd_member_id', '92011', 'plan_id', '15', 'first_name', 'Adah', 'last_name', 'Torney', 'company', 'Torney Law', 'state', 'TX', 'email', 'ADA82E@example.com'),
    jsonb_build_object('bd_member_id', '92012', 'plan_id', '6', 'first_name', 'Mia', 'last_name', 'Member', 'state', 'TX', 'email', 'mia82e@example.com'),
    jsonb_build_object('bd_member_id', '92013', 'plan_id', '15', 'first_name', 'Bo', 'last_name', 'Barr', 'company', 'Barr Law', 'state', 'TX', 'email', 'bo-two82e@example.com'),
    jsonb_build_object('bd_member_id', '92014', 'plan_id', '15', 'first_name', 'Cal', 'last_name', 'Clean', 'state', 'OK', 'email', 'cal82e@example.com')));
  perform t_ok((r->>'new')::int = 5 and (r->>'known')::int = 0, 'five more are kept; the one taken down before is not: ' || r::text);
  perform t_ok((select x->'flags' from jsonb_array_elements(r->'flagged') x where (x->>'bd_member_id')::int = 92003) = '["taken_down_before"]'::jsonb and (select status from claim_listings where bd_member_id = 92003) = 'removed', 'a listing taken down before and active again is told to the team and left as it is');
  perform t_ok((select x->'flags' from jsonb_array_elements(r->'flagged') x where (x->>'bd_member_id')::int = 92010) ? 'asked_not_to_be_listed', 'the same name and state as someone who asked not to be listed is flagged');
  perform t_ok((select x from jsonb_array_elements(r->'flagged') x where (x->>'bd_member_id')::int = 92011) @> '{"flags": ["duplicate"], "other_bd_member_id": 92001}'::jsonb, 'the same email as another listing is a duplicate, and says of which: ' || (r->'flagged')::text);
  perform t_ok((select x->'flags' from jsonb_array_elements(r->'flagged') x where (x->>'bd_member_id')::int = 92012) = '["already_a_member"]'::jsonb, 'an email a Dela AI member already has is flagged');
  perform t_ok((select x from jsonb_array_elements(r->'flagged') x where (x->>'bd_member_id')::int = 92013) @> '{"flags": ["duplicate"], "other_bd_member_id": 92002}'::jsonb, 'the same name and state as another listing is a duplicate');
  perform t_ok(not exists (select 1 from jsonb_array_elements(r->'flagged') x where (x->>'bd_member_id')::int = 92014), 'a clean listing is not flagged');
  perform t_ok((select problem from claim_listings where bd_member_id = 92010) like '%asked not to be listed%' and (select problem from claim_listings where bd_member_id = 92011) like '%92001%', 'the flag is kept on the listing');
  perform t_ok(not exists (select 1 from pipeline_attorneys where bd_member_id = 92010), 'a freelancer never joins the pipeline');
  -- AI review 172: the flag text of a kept listing is brought up to date at each read
  perform dela_claim_import_save(owner_id, jsonb_build_array(jsonb_build_object('bd_member_id', '92011', 'plan_id', '15', 'first_name', 'Adah', 'last_name', 'Torney', 'company', 'Torney Law', 'state', 'TX', 'email', 'adah-own82e@example.com')));
  perform t_ok((select problem from claim_listings where bd_member_id = 92011) = '' and not (dela_claim_flags(array[92011]::bigint[]) ? '92011'), 'a duplicate that is one no longer loses its flag at the next read');
  perform dela_claim_import_save(owner_id, jsonb_build_array(jsonb_build_object('bd_member_id', '92011', 'plan_id', '15', 'first_name', 'Adah', 'last_name', 'Torney', 'company', 'Torney Law', 'state', 'TX', 'email', 'ADA82E@example.com')));
  perform t_ok((select problem from claim_listings where bd_member_id = 92011) like '%92001%', 'and one that became a duplicate later is named at the next read');
  -- AI review 173: the same for an email a Dela AI member already has
  perform dela_claim_import_save(owner_id, jsonb_build_array(jsonb_build_object('bd_member_id', '92012', 'plan_id', '6', 'first_name', 'Mia', 'last_name', 'Member', 'state', 'TX', 'email', 'mia-other82e@example.com')));
  perform t_ok((select problem from claim_listings where bd_member_id = 92012) = '', 'a listing whose email is no longer a member''s loses its flag at the next read');
  perform dela_claim_import_save(owner_id, jsonb_build_array(jsonb_build_object('bd_member_id', '92012', 'plan_id', '6', 'first_name', 'Mia', 'last_name', 'Member', 'state', 'TX', 'email', 'mia82e@example.com')));
  perform t_ok((select problem from claim_listings where bd_member_id = 92012) = 'A Dela AI member already has this email address.', 'and gets it back when it is one again: ' || (select problem from claim_listings where bd_member_id = 92012));
  perform t_ok(exists (select 1 from pipeline_attorneys where bd_member_id = 92011) and exists (select 1 from pipeline_attorneys where bd_member_id = 92014), 'a duplicate attorney still joins the pipeline, flagged');
  -- An attorney who asked not to be listed does not join the pipeline
  perform dela_claim_removed(owner_id, 92014, 'Asked');
  r := dela_claim_import_save(owner_id, jsonb_build_array(jsonb_build_object('bd_member_id', '92015', 'plan_id', '15', 'first_name', 'Cal', 'last_name', 'Clean', 'state', 'OK', 'email', 'cal-new82e@example.com')));
  perform t_ok((r->'flagged'->0->'flags') ? 'asked_not_to_be_listed' and not exists (select 1 from pipeline_attorneys where bd_member_id = 92015), 'an attorney who asked not to be listed is kept out of the pipeline: ' || r::text);
  perform t_ok((dela_claim_listing_of(owner_id, 92015))->>'ok' = 'true', 'and the listing can be taken down from here');
  -- AI review 173: at the next read the listing still says so, in the same words
  perform dela_claim_import_save(owner_id, jsonb_build_array(jsonb_build_object('bd_member_id', '92015', 'plan_id', '15', 'first_name', 'Cal', 'last_name', 'Clean', 'state', 'OK', 'email', 'cal-new82e@example.com')));
  perform t_ok((select problem from claim_listings where bd_member_id = 92015) = 'This person or firm asked not to be listed.' and (select asked_out from claim_listings where bd_member_id = 92015), 'a second read keeps "asked not to be listed" on the listing');
  -- AI review 171: that listing is marked, is never "fresh" for a claim link, and is named to the server as one to refuse
  perform t_ok((select asked_out from claim_listings where bd_member_id = 92015) and dela_claim_asked(array[92015, 92001]::bigint[]) = array[92015]::bigint[]
    and not (dela_claim_fresh(array[92015]::bigint[]) ? '92015'), 'someone who asked not to be listed gets no claim link');
  -- Follow-up: the flag in plain words, for the page and the copied sheet; a listing with nothing to say has none
  perform t_ok(dela_claim_flags(array[92015, 92001]::bigint[])->>'92015' = 'Asked not to be listed. Do not contact.' and not (dela_claim_flags(array[92001]::bigint[]) ? '92001'), 'the flag of a kept listing: ' || dela_claim_flags(array[92015, 92001]::bigint[])::text);
  -- AI review 172: the flag is read with the person asking; a person outside the Lawfecta Team's Growth role is refused
  perform t_ok(dela_claim_flags(grower, array[92015]::bigint[])->>'92015' = 'Asked not to be listed. Do not contact.', 'a person with the role growth reads the flag');
  begin perform dela_claim_flags(support, array[92015]::bigint[]); perform t_ok(false, 'support must not read a flag'); exception when others then perform t_ok(sqlerrm = 'forbidden', 'support is refused the flag: ' || sqlerrm); end;
  begin perform dela_claim_flags(member, array[92015]::bigint[]); perform t_ok(false, 'a member must not read a flag'); exception when others then perform t_ok(sqlerrm = 'forbidden', 'a member is refused the flag: ' || sqlerrm); end;
  -- AI review 175: the inner flag read, which has no person asking, is closed to the public, to visitors and to members
  perform t_ok(not has_function_privilege('anon', 'dela_claim_flags(bigint[])', 'execute') and not has_function_privilege('authenticated', 'dela_claim_flags(bigint[])', 'execute')
    and not has_function_privilege('public', 'dela_claim_flags(bigint[])', 'execute'), 'a visitor or a member cannot run the flag read that has no person asking');
  -- AI review 171: only an attorney claim plan makes a pipeline entry "listing built"; a freelancer plan does not
  update settings set value = '{"attorney": [15], "freelancer": [6], "agency": [16]}'::jsonb where key = 'claim.plans_by_kind';
  perform dela_pipeline_add(owner_id, '[{"bd_member_id": "92081", "name": "Fay Free", "plan_id": "6"}, {"bd_member_id": "92082", "name": "Ann Atty", "plan_id": "15"}]'::jsonb);
  perform t_ok(not exists (select 1 from pipeline_events where bd_member_id = 92081 and stage = 'listing_built') and exists (select 1 from pipeline_events where bd_member_id = 92082 and stage = 'listing_built'),
    'a freelancer claim plan is not an attorney claim listing in the pipeline');
  -- A sheet row for someone already imported is a duplicate
  r := dela_claim_batch_save(owner_id, jsonb_build_object('request_id', 'sheet-82e-1', 'rows', jsonb_build_array(jsonb_build_object('kind', 'attorney', 'first_name', 'Ada', 'last_name', 'Torney-Hill', 'company', 'Torney Law', 'state', 'TX', 'email', 'new82e@example.com', 'status', 'ready'))));
  perform t_ok(r->'counts'->>'duplicate' = '1', 'a sheet row for an imported listing is a duplicate: ' || (r->'counts')::text);

  -- ---------- 7. The kept copy: public links, with no read of the website ----------
  r := dela_claim_kept(grower, '{}'::jsonb);
  perform t_ok(r->>'ok' = 'true' and (r->>'total')::int = (select count(*) from claim_listings l where l.status = 'created' and l.bd_member_id is not null and not dela_claim_taken(l.bd_member_id)), 'every kept, unclaimed listing: ' || (r->>'total'));
  perform t_ok(not exists (select 1 from jsonb_array_elements(r->'listings') x where (x->>'bd_member_id')::int in (92003, 92005, 92014)), 'a claimed or taken-down listing is not listed');
  perform t_ok(r::text not like '%@example.com%', 'no email address in the list');
  r := dela_claim_kept(grower, '{"kind": "attorney", "q": "torney"}'::jsonb);
  perform t_ok((select array_agg((x->>'bd_member_id')::int order by (x->>'bd_member_id')::int) from jsonb_array_elements(r->'listings') x) = array[92001, 92002, 92011], 'by kind and words (the company counts): ' || (r->'listings')::text);
  perform t_ok((select x from jsonb_array_elements(r->'listings') x where (x->>'bd_member_id')::int = 92001) @> '{"kind": "attorney", "source": "import", "claimed": false, "has_claim_link": false, "in_pipeline": true}'::jsonb, 'each row says where it came from and where it stands');
  r := dela_claim_kept(owner_id, '{"include_claimed": "x", "only_unclaimed": "false", "kind": "agency"}'::jsonb);
  perform t_ok(exists (select 1 from jsonb_array_elements(r->'listings') x where (x->>'bd_member_id')::int = 92005 and (x->>'claimed')::boolean), 'claimed ones on request');
  r := dela_claim_kept(owner_id, '{"limit": "2", "offset": "1"}'::jsonb);
  perform t_ok(jsonb_array_length(r->'listings') = 2 and (r->>'total')::int > 2, 'a page of the list');
  begin
    perform dela_claim_kept(member, '{}'::jsonb); perform t_ok(false, 'a member must not read the list');
  exception when others then perform t_ok(sqlerrm not like 'FAILED%', 'a member does not read the list'); end;

  -- ---------- 8. A claim link from the kept copy ----------
  perform t_ok(dela_claim_fresh(array[92001, 92003, 92099]::bigint[]) = '{"92001": "Ada Torney-Hill"}'::jsonb, 'seen today: no second read; taken down or unknown: read again: ' || dela_claim_fresh(array[92001, 92003, 92099]::bigint[])::text);
  update claim_listings set seen_at = now() - interval '25 hours' where bd_member_id = 92001;
  perform t_ok(dela_claim_fresh(array[92001]::bigint[]) = '{}'::jsonb, 'seen longer ago than the setting: read again');
  update settings set value = '0'::jsonb where key = 'claim.import_fresh_hours';
  update claim_listings set seen_at = now() where bd_member_id = 92001;
  perform t_ok(dela_claim_fresh(array[92001]::bigint[]) = '{}'::jsonb, 'the setting at 0: always read again');

  -- ---------- 9. The daily cap counts listings Dela AI creates, not imports ----------
  select count(*) into n from claim_listings where status = 'created' and created_at > now() - interval '24 hours' and bd_member_id between 92001 and 92099;
  perform t_ok(n = 0, 'imports do not use up the daily cap');
end $$;
rollback;
select 'claim import tests passed' as result;
