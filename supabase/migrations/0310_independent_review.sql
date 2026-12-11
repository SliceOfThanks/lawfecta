-- step 121 (docs/briefs/step-121-independent-reviewer.md), Stacey 2026-12-11 (handoff "Can someone new follow this?,
-- Independent AI Reviewer"): a review of one document by an AI that is sent only the document's own words. It gets
-- no firm profile, no member profile, no firm tools, no chat and no earlier review. Each run is kept with the
-- wording it read (a digest), so a result is never shown as current for a document that has changed since.
-- Additive: two switches (off), two settings, two tables and three functions. The step 55 check stays as it is.
insert into feature_switches (key, label, gate) values
  ('independent_review', 'The independent review "Can someone new follow this?": an AI that knows nothing about the firm reads a document and lists what a new person could not follow (step 121)', 'Stacey checks it on the site, then opens it to everyone'),
  ('independent_review_score', 'Show a score out of 100 with the independent review (step 121). Off until the scoring has been compared with real readers', 'Stacey decides after the pilot')
on conflict (key) do nothing;

-- The same two rows, word for word, as config/decisions.json writes them into 0003.
insert into settings (key, value, label, section, unit, status, source, note) values ('review.independent.min_chars', '200'::jsonb, 'Shortest document, in characters of its own text, that the independent review "Can someone new follow this?" reads', 'UX Phase 4: approved version, AI helpers, appearance', 'characters', 'R', 'Claude 2026-12-11 (step 121), waiting for Stacey', 'A shorter document gets "Review incomplete: not enough written yet" with no AI call and no Dela AI action used. 0 reviews any document.') on conflict (key) do nothing;
insert into settings (key, value, label, section, unit, status, source, note) values ('review.independent.weights', '{"outcome":15,"trigger":15,"roles":15,"sequence":20,"exceptions":15,"timing":5,"quality":10,"resources":5}'::jsonb, 'Weights of the eight review criteria in the score of the independent review (they add up to 100)', 'UX Phase 4: approved version, AI helpers, appearance', 'points', 'R', 'Stacey''s handoff 2026-12-11 (proposed weights, to be validated before the score is shown)', 'Used only when the switch independent_review_score is on. Sufficient counts in full, partial counts half, missing or contradictory counts nothing, and a criterion that does not apply is left out.') on conflict (key) do nothing;

-- One run. A row is never changed afterwards; it goes away only with a draft that is deleted for good.
create table if not exists doc_independent_reviews (
  id uuid primary key default gen_random_uuid(),
  playbook_id uuid not null references playbooks(id) on delete cascade,
  version int not null,
  digest text not null,
  audience text not null default '',
  status text not null check (status in ('needs_essential', 'needs_clarification', 'ready_for_attorney_review', 'incomplete')),
  summary text not null default '',
  criteria jsonb not null default '[]',
  findings jsonb not null default '[]',
  limits jsonb not null default '{}',
  score int check (score is null or (score >= 0 and score <= 100)),
  rubric_version text not null default '',
  instruction_version text not null default '',
  source text not null default '',
  request_id text not null,
  created_by uuid not null references people(id),
  created_at timestamptz not null default now(),
  unique (playbook_id, request_id)
);
create index if not exists doc_independent_reviews_latest on doc_independent_reviews (playbook_id, created_at desc);
alter table doc_independent_reviews enable row level security;
revoke all on doc_independent_reviews from public, anon, authenticated;
drop trigger if exists doc_independent_reviews_no_update on doc_independent_reviews;
create trigger doc_independent_reviews_no_update before update on doc_independent_reviews for each row execute function dela_no_change();

-- A finding the attorney marked as not applying, with the reason. It never removes the finding from the record.
create table if not exists doc_review_dismissals (
  review_id uuid not null references doc_independent_reviews(id) on delete cascade,
  finding_id text not null,
  reason text not null,
  created_by uuid not null references people(id),
  created_at timestamptz not null default now(),
  primary key (review_id, finding_id)
);
alter table doc_review_dismissals enable row level security;
revoke all on doc_review_dismissals from public, anon, authenticated;
drop trigger if exists doc_review_dismissals_no_update on doc_review_dismissals;
create trigger doc_review_dismissals_no_update before update on doc_review_dismissals for each row execute function dela_no_change();

-- What the document page needs: the newest run with what was set aside, and how many runs there were
create or replace function dela_doc_review_get(p_person uuid, p_playbook uuid) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare x playbooks; v_role text; r doc_independent_reviews;
begin
  select * into x from playbooks where id = p_playbook;
  v_role := case when x.id is null then null else dela_pb_role(p_person, x.org_id) end;
  if v_role is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if not dela_switch_on('independent_review', p_person) then return jsonb_build_object('ok', true, 'on', false); end if;
  select * into r from doc_independent_reviews where playbook_id = x.id order by created_at desc, id desc limit 1;
  return jsonb_build_object('ok', true, 'on', true, 'can_run', dela_pb_rank(v_role) >= 3, 'version', x.current_version,
    'score_on', dela_switch_on('independent_review_score', p_person),
    'runs', (select count(*) from doc_independent_reviews o where o.playbook_id = x.id),
    'latest', case when r.id is null then null else jsonb_build_object('id', r.id, 'version', r.version, 'digest', r.digest, 'audience', r.audience, 'status', r.status, 'summary', r.summary,
      'criteria', r.criteria, 'findings', r.findings, 'limits', r.limits, 'score', r.score, 'created_at', r.created_at, 'request_id', r.request_id,
      'dismissed', coalesce((select jsonb_agg(jsonb_build_object('finding', d.finding_id, 'reason', d.reason, 'at', d.created_at) order by d.created_at) from doc_review_dismissals d where d.review_id = r.id), '[]'::jsonb)) end);
end $$;
revoke all on function dela_doc_review_get(uuid, uuid) from public, anon, authenticated;

-- Keeps one run. The same request kept twice is one row. The audit line holds counts and versions, never the wording.
create or replace function dela_doc_review_save(p_person uuid, p_playbook uuid, p_version int, p jsonb) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare x playbooks; v_role text; v_id uuid; v_req text := left(coalesce(p->>'request_id', ''), 80);
begin
  select * into x from playbooks where id = p_playbook;
  v_role := case when x.id is null then null else dela_pb_role(p_person, x.org_id) end;
  if v_role is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if dela_pb_rank(v_role) < 3 then return jsonb_build_object('ok', false, 'reason', 'not_allowed'); end if;
  if not dela_switch_on('independent_review', p_person) then return jsonb_build_object('ok', false, 'reason', 'feature_off'); end if;
  if v_req = '' or coalesce(p->>'digest', '') = '' then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  if not exists (select 1 from playbook_versions v where v.playbook_id = x.id and v.version = p_version) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  insert into doc_independent_reviews (playbook_id, version, digest, audience, status, summary, criteria, findings, limits, score, rubric_version, instruction_version, source, request_id, created_by)
    values (x.id, p_version, left(p->>'digest', 80), left(coalesce(p->>'audience', ''), 80), p->>'status', left(coalesce(p->>'summary', ''), 500), coalesce(p->'criteria', '[]'), coalesce(p->'findings', '[]'), coalesce(p->'limits', '{}'),
      case when jsonb_typeof(p->'score') = 'number' then (p->>'score')::int else null end, left(coalesce(p->>'rubric_version', ''), 20), left(coalesce(p->>'instruction_version', ''), 20), left(coalesce(p->>'source', ''), 40), v_req, p_person)
    on conflict (playbook_id, request_id) do nothing returning id into v_id;
  if v_id is null then
    select id into v_id from doc_independent_reviews where playbook_id = x.id and request_id = v_req;
    return jsonb_build_object('ok', true, 'id', v_id, 'duplicate', true);
  end if;
  perform dela_audit('member', p_person, 'doc_independent_review', 'playbook', x.id::text, jsonb_build_object('review', v_id, 'version', p_version, 'digest', left(p->>'digest', 80), 'status', p->>'status',
    'findings', jsonb_array_length(coalesce(p->'findings', '[]')), 'audience', left(coalesce(p->>'audience', ''), 80), 'rubric', p->>'rubric_version', 'instructions', p->>'instruction_version', 'source', p->>'source'));
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
revoke all on function dela_doc_review_save(uuid, uuid, int, jsonb) from public, anon, authenticated;

-- "Does not apply": the attorney sets one finding of the newest run aside, with a reason of a few words
create or replace function dela_doc_review_dismiss(p_person uuid, p_playbook uuid, p_review uuid, p_finding text, p_reason text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare x playbooks; v_role text; r doc_independent_reviews; v_reason text := btrim(coalesce(p_reason, ''));
begin
  select * into x from playbooks where id = p_playbook;
  v_role := case when x.id is null then null else dela_pb_role(p_person, x.org_id) end;
  if v_role is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if dela_pb_rank(v_role) < 3 then return jsonb_build_object('ok', false, 'reason', 'not_allowed'); end if;
  if not dela_switch_on('independent_review', p_person) then return jsonb_build_object('ok', false, 'reason', 'feature_off'); end if;
  select * into r from doc_independent_reviews where id = p_review and playbook_id = x.id;
  if r.id is null or not exists (select 1 from jsonb_array_elements(r.findings) f where f->>'id' = p_finding) then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if length(v_reason) < 3 then return jsonb_build_object('ok', false, 'reason', 'tell_us_more'); end if;
  insert into doc_review_dismissals (review_id, finding_id, reason, created_by) values (r.id, p_finding, left(v_reason, 300), p_person) on conflict (review_id, finding_id) do nothing;
  if found then perform dela_audit('member', p_person, 'doc_independent_review_finding_set_aside', 'playbook', x.id::text, jsonb_build_object('review', r.id, 'finding', p_finding)); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dela_doc_review_dismiss(uuid, uuid, uuid, text, text) from public, anon, authenticated;
