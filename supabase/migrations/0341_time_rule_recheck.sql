-- Step 119h (plan section W): the reminder for "Check this rule again every 6 months / 12 months / No reminder".
-- A document's approved version holds the choice (time_rules_recheck_months; the choices are the setting
-- documents.time_rules.recheck_months). When that many months have passed since the document was last approved
-- (playbooks.last_reviewed_at, set on every approval), its owner gets one notice with a link to the document, and one
-- more each time the same number of months passes again. It runs with the daily document job (playbooks_daily, beside
-- dela_pb_daily) and sends through dela_notify, so the email goes through the mail adapter like every other notice.
-- Behind the editor_workspace switch: nobody without the new document page gets it.
-- Additive: one column and one function. Nothing is changed or removed, so an older version of the code runs as before.
alter table playbooks add column if not exists time_rules_recheck_for date; -- the due date the owner was last told about

-- p_today is for tests only (the day to count to); the worker calls it with nothing.
create or replace function dela_time_rule_recheck_daily(p_today date default null) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare r record; v_today date := coalesce(p_today, (now() at time zone dela_tz())::date); v_choices jsonb; v_months int; v_k int; v_due date; v_owner uuid; v_to uuid; v_rules int; n int := 0;
begin
  v_choices := coalesce(dela_setting('documents.time_rules.recheck_months'), '[]'::jsonb);
  if jsonb_typeof(v_choices) <> 'array' then return jsonb_build_object('reminders', 0); end if;
  for r in select p.id, p.org_id, p.title, p.doc_id, p.owner_role, p.last_reviewed_at, p.time_rules_recheck_for, v.body
           from playbooks p join playbook_versions v on v.playbook_id = p.id and v.version = p.approved_version
           where p.doc_type is not null and p.status in ('approved', 'draft', 'in_review') and p.last_reviewed_at is not null
             and jsonb_typeof(v.body->'time_rules_recheck_months') = 'number' and jsonb_typeof(v.body->'time_rules') = 'array' and jsonb_array_length(v.body->'time_rules') > 0 loop
    -- A number that is not a whole number of months, or not one of the choices of today, reminds nobody
    if (r.body->>'time_rules_recheck_months') !~ '^[0-9]{1,3}$' then continue; end if;
    v_months := (r.body->>'time_rules_recheck_months')::int;
    if v_months < 1 or not exists (select 1 from jsonb_array_elements(v_choices) c where jsonb_typeof(c) = 'number' and c::text = v_months::text) then continue; end if;
    -- The last due date that has come: the approval day plus a whole number of periods
    v_k := ((extract(year from age(v_today, r.last_reviewed_at)) * 12 + extract(month from age(v_today, r.last_reviewed_at)))::int) / v_months;
    while (r.last_reviewed_at + make_interval(months => (v_k + 1) * v_months))::date <= v_today loop v_k := v_k + 1; end loop;
    while v_k > 0 and (r.last_reviewed_at + make_interval(months => v_k * v_months))::date > v_today loop v_k := v_k - 1; end loop;
    if v_k < 1 then continue; end if;
    v_due := (r.last_reviewed_at + make_interval(months => v_k * v_months))::date;
    if r.time_rules_recheck_for is not distinct from v_due then continue; end if; -- told already for this period
    -- The document's owner: the person picked beside the owner role while they are on the firm's team, else whoever
    -- holds the owner role in the firm profile, else the firm's owner
    v_owner := (select owner_person_id from organizations where id = r.org_id);
    v_to := null;
    if coalesce(r.body->>'owner_person', '') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select x.person_id into v_to from (select v_owner as person_id union select m.person_id from org_members m where m.org_id = r.org_id and m.status = 'active') x
        where x.person_id = (r.body->>'owner_person')::uuid limit 1;
    end if;
    if v_to is null and r.owner_role <> '' then
      v_to := (select m.person_id from (select v_owner as person_id union select m2.person_id from org_members m2 where m2.org_id = r.org_id and m2.status = 'active') m
               where m.person_id::text = dela_doc_role_holder(r.org_id, r.owner_role)->>'person_id' limit 1);
    end if;
    v_to := coalesce(v_to, v_owner);
    if v_to is null or not dela_switch_on('editor_workspace', v_to) then continue; end if;
    v_rules := jsonb_array_length(r.body->'time_rules');
    perform dela_notify(jsonb_build_object('person_id', v_to, 'side', 'attorney', 'kind', 'doc_review', 'email', true,
      'title', 'Time rules to check again',
      'body', '"' || coalesce(r.doc_id || ' ', '') || r.title || '" has ' || v_rules || case when v_rules = 1 then ' time rule' else ' time rules' end
        || '. Your firm chose to check them again every ' || v_months || case when v_months = 1 then ' month' else ' months' end
        || ', and the document was last approved on ' || to_char(r.last_reviewed_at, 'FMMonth FMDD, YYYY')
        || '. Open the document, check each rule against where it comes from, and approve the document again if a rule changed.',
      'link', '/dela?tab=library&pb=' || r.id::text, 'dedupe_key', 'trrecheck:' || r.id || ':' || v_due));
    update playbooks set time_rules_recheck_for = v_due where id = r.id;
    n := n + 1;
  end loop;
  return jsonb_build_object('reminders', n);
end $$;
revoke all on function dela_time_rule_recheck_daily(date) from public, anon, authenticated;
