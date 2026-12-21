-- Step 142 tests (docs/briefs/step-142-chat-to-sop-first-draft.md): the switch chat_to_draft and its two settings.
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
end $$;
rollback;
select 'chat_to_draft_test passed' as result;
