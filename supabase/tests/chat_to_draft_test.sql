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
  perform t_ok((select count(*) from settings where key in ('ai.credits.quick_answers', 'ai.credits.finish_plan') and status = 'O' and section = 'Library') = 2, 'both are open decisions: Stacey decides');
  perform t_ok((select value from settings where key = 'documents.chat.free_checks_per_day') = '30'::jsonb and (select status from settings where key = 'documents.chat.free_checks_per_day') = 'R', 'free preparations a day: 30, suggested');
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
    and not has_function_privilege('anon', 'dela_ai_free_check_claim(uuid, text, int)', 'execute'), 'the table and the function are closed to the public');
end $$;
rollback;
select 'chat_to_draft_test passed' as result;
