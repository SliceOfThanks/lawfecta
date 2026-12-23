-- Step 142 tests (docs/briefs/step-142-chat-to-sop-first-draft.md): the switch chat_to_draft and its settings.
-- The switch ships off and reaches nobody; at "staff" the Lawfecta Team; at "everyone" all; the browser is told
-- through the member's own record; the two numbers are the proposed ones. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;
do $$
declare plain uuid; staff uuid;
begin
  perform t_ok((select state from feature_switches where key = 'chat_to_draft') = 'off', 'the switch ships off');
  perform t_ok((select label from feature_switches where key = 'chat_to_draft') like 'From the chat to a finished draft:%', 'the switch has its label');
  perform t_ok((select value from settings where key = 'documents.chat.quick_answers_max') = '5'::jsonb, 'quick answers: 5 points');
  perform t_ok((select value from settings where key = 'documents.chat.finish_max_parts') = '12'::jsonb, 'the finishing pass: 12 parts');
  perform t_ok((select count(*) from settings where key in ('documents.chat.quick_answers_max', 'documents.chat.finish_max_parts') and status = 'R' and section = 'Library') = 2, 'both are recommended settings in the Library section');
  perform t_ok(dela_setting_text('documents.chat.quick_answers_max', '') = '5', 'the api reads the number as text');
  -- AI review of the step: preparing uses no Dela AI action until Stacey decides, and a daily number caps the free preparations
  perform t_ok((select value from settings where key = 'ai.credits.quick_answers') = '0'::jsonb and (select value from settings where key = 'ai.credits.finish_plan') = '0'::jsonb, 'preparing the card and the questions: 0 Dela AI actions');
  perform t_ok((select count(*) from settings where key in ('ai.credits.quick_answers', 'ai.credits.finish_plan') and status = 'C' and section = 'Library') = 2, 'both are decided: Stacey 2026-12-23, keep 0');
  perform t_ok((select status = 'C' and value = '30'::jsonb and source like 'Stacey 2026-12-23%' from settings where key = 'documents.chat.free_checks_per_day'), 'the daily number is decided too: keep 30');
  perform t_ok((select value from settings where key = 'documents.chat.free_checks_per_day') = '30'::jsonb and (select status from settings where key = 'documents.chat.free_checks_per_day') = 'C', 'free preparations a day: 30, decided by Stacey 2026-12-23');
  perform t_ok(dela_setting_text('ai.credits.quick_answers', null) = '0' and dela_setting_text('ai.credits.no_such_key', null) is null, 'the api can tell 0 from a missing setting');

  insert into people (bd_member_id, display_name, email) values (99421, 'Pat Plain', 'pat142@login.invalid') returning id into plain;
  perform dela_ensure_side(plain, 'attorney', 'att_pro', 'staff_grant');
  insert into people (bd_member_id, display_name, email) values (99422, 'Sam Support', 'sam142@login.invalid') returning id into staff;
  insert into staff_roles (person_id, role) values (staff, 'support');

  perform t_ok(not dela_switch_on('chat_to_draft', plain) and not dela_switch_on('chat_to_draft', staff), 'off: nobody');
  update feature_switches set state = 'staff' where key = 'chat_to_draft';
  perform t_ok(dela_switch_on('chat_to_draft', staff) and not dela_switch_on('chat_to_draft', plain), 'staff: the Lawfecta Team only');
  update feature_switches set state = 'everyone' where key = 'chat_to_draft';
  perform t_ok(dela_switch_on('chat_to_draft', plain), 'everyone: a member');
  perform t_ok((dela_me(plain, 'attorney') -> 'switches' ->> 'chat_to_draft') = 'true', 'the browser is told through the member record');
  update feature_switches set state = 'off' where key = 'chat_to_draft';
  perform t_ok((dela_me(plain, 'attorney') -> 'switches' ->> 'chat_to_draft') = 'false', 'off again: the member record says so');

  -- The free preparations of one member: counted one by one, refused past the number, per member, for a day
  perform t_ok(dela_ai_free_check_claim(plain, 'quick_answers', 2) and dela_ai_free_check_claim(plain, 'finish_plan', 2), 'two of two are given');
  perform t_ok(not dela_ai_free_check_claim(plain, 'quick_answers', 2) and not dela_ai_free_check_claim(plain, 'finish_plan', 2), 'the third is refused, whichever kind');
  perform t_ok((select count(*) from ai_free_checks where person_id = plain) = 2, 'a refused one is not counted');
  perform t_ok(dela_ai_free_check_claim(staff, 'quick_answers', 2), 'another member has their own count');
  perform t_ok(not dela_ai_free_check_claim(plain, 'quick_answers', 0) and not dela_ai_free_check_claim(plain, 'quick_answers', null) and not dela_ai_free_check_claim(plain, 'something_else', 99) and not dela_ai_free_check_claim(null, 'quick_answers', 99), 'no number, no member or an unknown kind: refused');
  update ai_free_checks set at = now() - interval '25 hours' where person_id = plain;
  perform t_ok(dela_ai_free_check_claim(plain, 'quick_answers', 2), 'a day later there is room again');
  update ai_free_checks set at = now() - interval '3 days' where person_id = plain and at < now() - interval '1 hour';
  perform t_ok(dela_ai_free_check_claim(plain, 'quick_answers', 2), 'and again');
  perform t_ok((select count(*) from ai_free_checks where person_id = plain) = 2, 'rows older than two days are cleared out');
  perform t_ok((select relrowsecurity from pg_class where relname = 'ai_free_checks') and not has_table_privilege('anon', 'ai_free_checks', 'select') and not has_table_privilege('authenticated', 'ai_free_checks', 'insert')
    and not has_function_privilege('anon', 'dela_ai_free_check_claim(uuid, text, int, text)', 'execute') and not has_function_privilege('authenticated', 'dela_ai_free_check_return(uuid, text, text)', 'execute')
    and not has_function_privilege('anon', 'dela_c2d_daily()', 'execute'), 'the table and the functions are closed to the public');

  -- AI review of the step (Tests 5, Payments 3): the same request counts once, and a preparation can be given back
  delete from ai_free_checks where person_id = plain;
  perform t_ok(dela_ai_free_check_claim(plain, 'quick_answers', 5, 'req-1'), 'a request takes one');
  perform t_ok(not dela_ai_free_check_claim(plain, 'quick_answers', 5, 'req-1'), 'the same request again takes none and is not asked again');
  perform t_ok((select count(*) from ai_free_checks where person_id = plain) = 1, 'so it is counted once');
  perform t_ok(dela_ai_free_check_claim(plain, 'finish_plan', 5, 'req-1') and dela_ai_free_check_claim(plain, 'quick_answers', 5, 'req-2') and dela_ai_free_check_claim(staff, 'quick_answers', 5, 'req-1'), 'another kind, another request and another member each take their own');
  perform t_ok((select count(*) from ai_free_checks where person_id = plain and (request_hash is null or request_hash in ('req-1', 'req-2'))) = 0, 'only a fingerprint of the request is kept, never its words');
  perform t_ok((select count(*) from ai_free_checks where person_id = plain) = 3, 'three are counted');
  perform t_ok(dela_ai_free_check_return(plain, 'quick_answers', 'req-1'), 'one is given back');
  perform t_ok((select count(*) from ai_free_checks where person_id = plain) = 2, 'and no longer counted');
  perform t_ok(not dela_ai_free_check_return(plain, 'quick_answers', 'req-1') and not dela_ai_free_check_return(plain, 'quick_answers', '') and not dela_ai_free_check_return(null, 'quick_answers', 'req-2') and not dela_ai_free_check_return(staff, 'quick_answers', 'req-2'), 'given back once, and only the member''s own');
  perform t_ok((select count(*) from ai_free_checks where person_id = plain) = 2, 'a refused giving back changes nothing');
  perform t_ok(dela_ai_free_check_claim(plain, 'quick_answers', 5, 'req-1'), 'after it was given back the same request can take one again');

  -- AI review of the step (Data and privacy 1 and 2): a kept plan goes with its member, and every night past its day
  declare pb uuid; org uuid; gone uuid; r jsonb;
  begin
    org := dela_side_org(plain, 'attorney');
    insert into playbooks (org_id, title, request_id, created_by) values (org, 'Plan test', 'c2d-plan-test', plain) returning id into pb;
    insert into people (bd_member_id, display_name, email) values (99423, 'Gail Gone', 'gail142@login.invalid') returning id into gone;
    insert into doc_finish_plans (person_id, request_id, playbook_id, version, answer, created_at) values
      (plain, 'old', pb, 1, '{"ok":true}', now() - interval '25 hours'), (plain, 'new', pb, 1, '{"ok":true}', now() - interval '23 hours'), (gone, 'theirs', pb, 1, '{"ok":true}', now());
    insert into ai_free_checks (person_id, kind, at) values (gone, 'finish_plan', now()), (plain, 'finish_plan', now() - interval '3 days');
    perform t_ok((select confdeltype from pg_constraint where conrelid = 'doc_finish_plans'::regclass and confrelid = 'people'::regclass) = 'c'
      and (select confdeltype from pg_constraint where conrelid = 'doc_finish_plans'::regclass and confrelid = 'playbooks'::regclass) = 'c', 'a kept plan is deleted with its member and with its document');
    delete from people where id = gone;
    perform t_ok(not exists (select 1 from doc_finish_plans where request_id = 'theirs') and not exists (select 1 from ai_free_checks where person_id = gone), 'deleting a person is not blocked by a kept plan: it goes with them, like their counted preparations');
    r := dela_c2d_daily();
    perform t_ok((r ->> 'ok')::boolean and (r ->> 'plans')::int >= 1 and (r ->> 'free_checks')::int >= 1, 'the nightly job says what it cleared: ' || r::text);
    perform t_ok((select array_agg(request_id order by request_id) from doc_finish_plans where playbook_id = pb) = array['new'], 'a plan more than a day old is cleared at night, a newer one stays');
    perform t_ok(not exists (select 1 from ai_free_checks where at < now() - interval '2 days'), 'and the counted preparations past their day');
  end;
end $$;
rollback;
select 'chat_to_draft_test passed' as result;
