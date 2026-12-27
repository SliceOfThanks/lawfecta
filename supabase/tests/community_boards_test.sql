-- Step 144, written BEFORE the new Community (docs/audits/community-2026-12/AUDIT.md, finding 2): the discussion boards
-- of step 69 as members use them today. Who reads which board, starting a topic, the list, a reply, a report, the
-- Team's Remove and Put back, the daily limits and two clicks. These checks must pass on the code before step 144 and
-- after it, with the switch community_hub off or on. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

do $$
declare att uuid; fl uuid; fl2 uuid; team uuid; r jsonb; t1 uuid; t2 uuid; rp uuid; n int;
begin
  insert into people (bd_member_id, display_name, email) values (99441, 'Ann Able', 'ann144@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (99442, 'Fay Field', 'fay144@login.invalid') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (99443, 'Gus Gray', 'gus144@login.invalid') returning id into fl2;
  insert into people (bd_member_id, display_name, email) values (99444, 'Tess Team', 'tess144@login.invalid') returning id into team;
  perform dela_ensure_side(att, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(fl, 'freelancer', 'fl_plus', 'staff_grant');
  perform dela_ensure_side(fl2, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(team, 'attorney', 'att_pro', 'staff_grant');
  insert into staff_roles (person_id, role) values (team, 'support');
  insert into member_profiles (person_id, side, body, missing, score) values (att, 'attorney', '{"first_name":"Ann","last_name":"Able"}', '{}', 100) on conflict do nothing;

  -- D1: with the switch off nobody has Community; with it on each side has its boards
  update feature_switches set state = 'off' where key = 'community';
  perform t_ok((dela_community_boards(att, 'attorney')->>'on')::boolean = false, 'with the switch off Community is not open');
  perform t_ok(not dela_community_may(att, 'attorney', 'everyone'), 'and no board may be read');
  update feature_switches set state = 'everyone' where key = 'community';
  r := dela_community_boards(att, 'attorney');
  perform t_ok((select array_agg(b->>'key' order by o) from jsonb_array_elements(r->'boards') with ordinality x(b, o)) = array['everyone', 'attorneys', 'help'], 'an attorney has Everyone, Attorney room and Help');
  perform t_ok((r->>'team')::boolean = false and r->'open_reports' = 'null'::jsonb, 'a member is not the Team and gets no report count');
  r := dela_community_boards(fl, 'freelancer');
  perform t_ok((select array_agg(b->>'key' order by o) from jsonb_array_elements(r->'boards') with ordinality x(b, o)) = array['everyone', 'freelancers', 'help'], 'a freelancer has Everyone, Freelancer lounge and Help');
  perform t_ok((select count(*) from jsonb_array_elements(dela_community_boards(team, 'attorney')->'boards')) >= 4, 'the Team reads every board');
  perform t_ok(not dela_community_may(fl, 'freelancer', 'attorneys') and not dela_community_may(att, 'attorney', 'freelancers'), 'the other side''s board is closed');
  perform t_ok(not dela_community_may(att, 'attorney', 'nonsense'), 'an unknown board is closed');
  perform t_ok(not dela_community_may(att, 'freelancer', 'everyone'), 'a side the person does not have is closed');

  -- D2: starting a topic, its checks, two clicks
  perform t_ok(dela_community_post(fl, 'freelancer', '{"board":"attorneys","title":"Hello there","body":"x"}')->>'reason' = 'not_found', 'a freelancer cannot post in the Attorney room');
  perform t_ok(dela_community_post(att, 'attorney', '{"board":"everyone","title":"Hi","body":"x"}')->>'reason' = 'title_needed', 'a title under 3 letters is refused');
  perform t_ok(dela_community_post(att, 'attorney', '{"board":"everyone","title":"A fine title","body":"  "}')->>'reason' = 'text_needed', 'an empty message is refused');
  r := dela_community_post(att, 'attorney', '{"board":"everyone","title":"How do you brief a new freelancer?","body":"What goes in your first message?","request_id":"r144-1"}');
  perform t_ok((r->>'ok')::boolean, 'an attorney starts a topic in Everyone');
  t1 := (r->>'id')::uuid;
  r := dela_community_post(att, 'attorney', '{"board":"everyone","title":"How do you brief a new freelancer?","body":"What goes in your first message?","request_id":"r144-1"}');
  perform t_ok((r->>'id')::uuid = t1 and (r->>'duplicate')::boolean, 'a second click makes no second topic');
  r := dela_community_post(att, 'attorney', '{"board":"attorneys","title":"Attorneys only question","body":"Just us.","request_id":"r144-2"}');
  t2 := (r->>'id')::uuid;

  -- D3: the list
  r := dela_community_topics(fl, 'freelancer', 'everyone', 0);
  perform t_ok((r->>'ok')::boolean and (r->>'limit')::int = 20, 'a freelancer reads the Everyone list, 20 at a time');
  perform t_ok(exists (select 1 from jsonb_array_elements(r->'topics') x where (x->>'id')::uuid = t1 and x->>'title' = 'How do you brief a new freelancer?' and (x->>'mine')::boolean = false
    and (x->>'replies')::int = 0 and x->'author'->>'name' = 'Ann A.' and x->'author'->>'side' = 'attorney' and x->'reported' = 'null'::jsonb), 'the row has the title, the author as first name and initial, the side and the reply count');
  perform t_ok(dela_community_topics(fl, 'freelancer', 'attorneys', 0)->>'reason' = 'not_found', 'a freelancer cannot list the Attorney room');
  perform t_ok(dela_community_topic(fl, 'freelancer', t2)->>'reason' = 'not_found', 'and cannot open a topic of it by its id');

  -- D4: a reply, the notice to the author, the order of the list
  perform t_ok(dela_community_reply(fl, 'freelancer', t2, 'Let me in', 'r144-3')->>'reason' = 'not_found', 'and cannot reply to it');
  perform t_ok(dela_community_reply(fl, 'freelancer', t1, '   ', 'r144-4')->>'reason' = 'text_needed', 'an empty reply is refused');
  r := dela_community_reply(fl, 'freelancer', t1, 'A short goal, the deadline and one example.', 'r144-5');
  perform t_ok((r->>'ok')::boolean, 'a freelancer replies');
  rp := (r->>'id')::uuid;
  perform t_ok((dela_community_reply(fl, 'freelancer', t1, 'A short goal, the deadline and one example.', 'r144-5')->>'id')::uuid = rp, 'a second click makes no second reply');
  perform t_ok(exists (select 1 from notifications where person_id = att and title = 'New reply in your discussion' and link = '/dela?tab=community&topic=' || t1), 'the author is told, with a link that names the discussion');
  r := dela_community_topic(att, 'attorney', t1);
  perform t_ok((r->'topic'->>'mine')::boolean and jsonb_array_length(r->'replies') = 1 and r->'replies'->0->>'body' = 'A short goal, the deadline and one example.' and (r->'replies'->0->>'mine')::boolean = false, 'the author opens the topic and reads the reply');

  -- D5: a report, once per member, and what the Team sees
  perform t_ok((dela_community_report(att, 'attorney', null, rp, 'Off topic')->>'ok')::boolean, 'a member reports a reply');
  perform dela_community_report(att, 'attorney', null, rp, 'Again');
  perform t_ok((select count(*) from community_reports where reply_id = rp) = 1, 'the same member''s second report is not counted twice');
  perform t_ok(dela_community_report(fl, 'freelancer', t2, null, 'x')->>'reason' = 'not_found', 'a board the member cannot read cannot be reported');
  perform t_ok((dela_community_boards(team, 'attorney')->>'open_reports')::int >= 1, 'the Team sees the count of waiting reports');
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_community_topics(team, 'attorney', 'everyone', 0)->'topics') x where (x->>'id')::uuid = t1 and (x->>'reported')::boolean), 'and the topic carries the Reported mark for the Team');
  perform t_ok((dela_community_topic(team, 'attorney', t1)->'replies'->0->>'reported')::int = 1, 'and the reply shows how many times');

  -- D6: the Team removes with a reason, the author is told, members no longer read it, and the Team puts it back
  begin
    perform dela_community_moderate(fl, null, rp, true, 'Not allowed to do this');
    perform t_ok(false, 'a member must not moderate');
  exception when others then
    if sqlerrm like 'FAILED:%' then raise; end if;
  end;
  perform t_ok(dela_community_moderate(team, null, rp, true, 'no')->>'reason' = 'reason_needed', 'removing needs a reason of 5 letters or more');
  perform t_ok((dela_community_moderate(team, null, rp, true, 'Off topic for this board')->>'ok')::boolean, 'the Team removes the reply');
  perform t_ok(jsonb_array_length(dela_community_topic(att, 'attorney', t1)->'replies') = 0, 'a member no longer reads it');
  perform t_ok(dela_community_topic(team, 'attorney', t1)->'replies'->0->>'removed_reason' = 'Off topic for this board', 'the Team still sees it, with the reason');
  perform t_ok(exists (select 1 from notifications where person_id = fl and title = 'A post of yours was removed' and body like '%Off topic for this board%'), 'the author is told why');
  perform t_ok((select status from community_reports where reply_id = rp) = 'closed', 'the report is closed');
  perform t_ok((dela_community_moderate(team, null, rp, false, '')->>'ok')::boolean, 'the Team puts it back');
  perform t_ok(jsonb_array_length(dela_community_topic(att, 'attorney', t1)->'replies') = 1, 'and members read it again');
  perform t_ok((dela_community_moderate(team, t2, null, true, 'Removed for the test')->>'ok')::boolean, 'the Team removes a topic');
  perform t_ok(dela_community_topic(att, 'attorney', t2)->>'reason' = 'not_found' and dela_community_reply(att, 'attorney', t2, 'Still here?', 'r144-6')->>'reason' = 'not_found', 'its own author can no longer open it or reply');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_community_topics(att, 'attorney', 'attorneys', 0)->'topics') x where (x->>'id')::uuid = t2), 'and it has left the list');
  perform t_ok((dela_community_topic(team, 'attorney', t2)->'topic'->>'status') = 'removed', 'the Team still opens it');

  -- The daily limits come from settings
  update settings set value = '2'::jsonb where key = 'community.topics_per_day';
  select count(*) into n from community_topics where author = fl2;
  perform t_ok(n = 0, 'the second freelancer starts with no topic');
  perform dela_community_post(fl2, 'freelancer', '{"board":"freelancers","title":"First of the day","body":"one","request_id":"r144-7"}');
  perform dela_community_post(fl2, 'freelancer', '{"board":"freelancers","title":"Second of the day","body":"two","request_id":"r144-8"}');
  r := dela_community_post(fl2, 'freelancer', '{"board":"freelancers","title":"Third of the day","body":"three","request_id":"r144-9"}');
  perform t_ok(r->>'reason' = 'too_many_today' and (r->>'limit')::int = 2, 'the daily number of topics is the setting');
  perform t_ok((dela_community_post(team, 'attorney', '{"board":"help","title":"From the Team","body":"Welcome.","request_id":"r144-10"}')->>'ok')::boolean, 'the Team is not held to it');
  perform t_ok(dela_community_author(team, 'attorney')->>'name' = 'Lawfecta Team', 'and posts as the Lawfecta Team');
end $$;

rollback;
select 'community boards tests passed';
