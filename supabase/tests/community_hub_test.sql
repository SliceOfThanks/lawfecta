-- Step 144 tests (docs/briefs/step-144-community-hub.md): the new Community behind the switch community_hub. The switch
-- and its setting; the spaces each kind of member gets; the Agency Owners Lounge for the owner of an active agency
-- only; the lists with "Latest", "Needs an answer" and "Solved"; search as plain text and only in spaces the member may
-- read; editing your own post with the earlier words kept; marking a reply as the answer. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

do $$
declare att uuid; att2 uuid; fl uuid; own uuid; mem uuid; team uuid; r jsonb; t1 uuid; t2 uuid; t3 uuid; t4 uuid; r1 uuid; r2 uuid; rx uuid; v_org uuid;
begin
  insert into people (bd_member_id, display_name, email) values (99451, 'Ann Able', 'ann1441@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (99452, 'Abe Other', 'abe1441@login.invalid') returning id into att2;
  insert into people (bd_member_id, display_name, email) values (99453, 'Fay Field', 'fay1441@login.invalid') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (99454, 'Olga Owner', 'olga1441@login.invalid') returning id into own;
  insert into people (bd_member_id, display_name, email) values (99455, 'Mia Member', 'mia1441@login.invalid') returning id into mem;
  insert into people (bd_member_id, display_name, email) values (99456, 'Tess Team', 'tess1441@login.invalid') returning id into team;
  perform dela_ensure_side(att, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(att2, 'attorney', 'att_free', 'staff_grant');
  perform dela_ensure_side(fl, 'freelancer', 'fl_plus', 'staff_grant');
  perform dela_ensure_side(own, 'freelancer', 'fl_business', 'staff_grant');
  perform dela_ensure_side(mem, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(team, 'attorney', 'att_pro', 'staff_grant');
  insert into staff_roles (person_id, role) values (team, 'support');
  update feature_switches set state = 'everyone' where key in ('community', 'agency_team');
  v_org := dela_agency_ensure(own);
  perform t_ok(v_org is not null, 'the Business freelancer has an agency');
  insert into org_members (org_id, person_id, member_role, status) values (v_org, mem, 'member', 'active');

  -- The switch and the setting
  perform t_ok((select state from feature_switches where key = 'community_hub') = 'off', 'the switch community_hub starts off');
  perform t_ok((select value from settings where key = 'community.edits_per_day') = '30'::jsonb, 'a member may make 30 edits a day');
  perform t_ok((dela_hub_home(att, 'attorney')->>'on')::boolean = false, 'with the switch off the new page is not open');
  perform t_ok(dela_hub_topics(att, 'attorney', '{}')->>'reason' = 'not_open', 'and its lists answer not open');
  perform t_ok(not dela_community_may(own, 'freelancer', 'agency_owners'), 'and the lounge is closed even to an agency owner');
  perform t_ok(dela_community_post(own, 'freelancer', '{"board":"agency_owners","title":"Too early","body":"x"}')->>'reason' = 'not_found', 'so nothing can be posted in it');
  update feature_switches set state = 'everyone' where key = 'community_hub';
  update feature_switches set state = 'off' where key = 'community';
  perform t_ok((dela_hub_home(att, 'attorney')->>'on')::boolean = false, 'the new page needs the switch community as well');
  update feature_switches set state = 'everyone' where key = 'community';

  -- The spaces of each kind of member, named as the mockups name them
  r := dela_hub_home(att, 'attorney');
  perform t_ok((select array_agg(s->>'name' order by o) from jsonb_array_elements(r->'spaces') with ordinality x(s, o)) = array['Everyone', 'Attorney Room', 'Help with Lawfecta'], 'an attorney: Everyone, Attorney Room, Help with Lawfecta');
  perform t_ok((r->>'agency_owner')::boolean = false and (r->>'team')::boolean = false, 'an attorney is no agency owner and not the Team');
  r := dela_hub_home(fl, 'freelancer');
  perform t_ok((select array_agg(s->>'name' order by o) from jsonb_array_elements(r->'spaces') with ordinality x(s, o)) = array['Everyone', 'Freelancer Lounge', 'Help with Lawfecta'], 'a freelancer: Everyone, Freelancer Lounge, Help with Lawfecta');
  r := dela_hub_home(own, 'freelancer');
  perform t_ok((select array_agg(s->>'name' order by o) from jsonb_array_elements(r->'spaces') with ordinality x(s, o)) = array['Everyone', 'Freelancer Lounge', 'Agency Owners Lounge', 'Help with Lawfecta'], 'an agency owner also has the Agency Owners Lounge');
  perform t_ok((r->>'agency_owner')::boolean, 'and is told so');
  perform t_ok(r->'spaces'->2->>'about' = 'Agency owners only' and r->'spaces'->2->>'kind' = 'private' and r->'spaces'->0->>'kind' = 'member' and r->'spaces'->0->>'about' = 'All Lawfecta members', 'each space says who reads it');
  r := dela_hub_home(mem, 'freelancer');
  perform t_ok((select array_agg(s->>'key' order by o) from jsonb_array_elements(r->'spaces') with ordinality x(s, o)) = array['everyone', 'freelancers', 'help'], 'an agency team member has the Freelancer Lounge and not the owners'' lounge');
  perform t_ok(not dela_community_may(mem, 'freelancer', 'agency_owners') and not dela_community_may(fl, 'freelancer', 'agency_owners') and not dela_community_may(att, 'attorney', 'agency_owners'), 'the lounge is closed to a team member, a freelancer and an attorney');
  perform t_ok(jsonb_array_length(dela_hub_home(team, 'attorney')->'spaces') = 5, 'the Lawfecta Team reads all five spaces');

  -- Discussions for the lists
  t1 := (dela_community_post(att, 'attorney', '{"board":"everyone","title":"How do you brief a new freelancer?","body":"What goes in your first message?","request_id":"h1"}')->>'id')::uuid;
  t2 := (dela_community_post(att, 'attorney', '{"board":"attorneys","title":"Trust accounting checklist","body":"Who has one? zq144pct 100% needed.","request_id":"h2"}')->>'id')::uuid;
  t3 := (dela_community_post(own, 'freelancer', '{"board":"agency_owners","title":"Quality checks zq144 as the agency grows","body":"How do you document them?","request_id":"h3"}')->>'id')::uuid;
  t4 := (dela_community_post(fl, 'freelancer', '{"board":"freelancers","title":"Rates zq144 for rush work","body":"Do you charge more for zq144a_b rush?","request_id":"h4"}')->>'id')::uuid;
  perform t_ok(t3 is not null, 'the agency owner posts in the lounge');
  perform t_ok(dela_community_post(mem, 'freelancer', '{"board":"agency_owners","title":"Let me in please","body":"x","request_id":"h5"}')->>'reason' = 'not_found', 'a team member cannot post in it');
  perform t_ok(dela_hub_topic(mem, 'freelancer', t3)->>'reason' = 'not_found' and dela_community_reply(mem, 'freelancer', t3, 'hello', 'h6')->>'reason' = 'not_found', 'nor open or answer a discussion of it by its id');
  r1 := (dela_community_reply(fl, 'freelancer', t1, 'A short goal, the deadline and one example.', 'h7')->>'id')::uuid;
  r2 := (dela_community_reply(own, 'freelancer', t1, 'Add who decides and when to check in.', 'h8')->>'id')::uuid;
  -- Both replies are written in one transaction here, so they share a time: the checks below find each by its id

  -- The lists: every space of the member, one space, and never another's
  r := dela_hub_topics(fl, 'freelancer', '{}');
  perform t_ok((select array_agg(x->>'id' order by x->>'id') from jsonb_array_elements(r->'topics') x where (x->>'id')::uuid in (t1, t2, t3, t4)) = (select array_agg(i::text order by i::text) from unnest(array[t1, t4]) i), 'a freelancer''s list holds Everyone and the Freelancer Lounge, not the Attorney Room or the owners'' lounge');
  perform t_ok(exists (select 1 from jsonb_array_elements(r->'topics') x where (x->>'id')::uuid = t1 and x->>'board_name' = 'Everyone' and (x->>'replies')::int = 2 and (x->>'needs_answer')::boolean = false
    and (x->>'solved')::boolean = false and x->'author'->>'role' = 'Attorney' and x->'author'->>'name' = 'Ann A.'), 'a row names its space, its replies and what the author is');
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_hub_topics(own, 'freelancer', '{"board":"agency_owners"}')->'topics') x where (x->>'id')::uuid = t3 and x->'author'->>'role' = 'Agency owner' and (x->>'mine')::boolean), 'the owner reads the lounge, where an owner is called Agency owner');
  perform t_ok(dela_hub_topics(fl, 'freelancer', '{"board":"agency_owners"}')->>'reason' = 'not_found' and dela_hub_topics(fl, 'freelancer', '{"board":"attorneys"}')->>'reason' = 'not_found', 'a space that is not theirs answers not found');
  perform t_ok(dela_hub_topics(fl, 'freelancer', '{"board":"nonsense"}')->>'reason' = 'not_found', 'and so does a space that does not exist');

  -- Needs an answer, Solved
  r := dela_hub_topics(fl, 'freelancer', '{"filter":"unanswered"}');
  perform t_ok(exists (select 1 from jsonb_array_elements(r->'topics') x where (x->>'id')::uuid = t4 and (x->>'needs_answer')::boolean) and not exists (select 1 from jsonb_array_elements(r->'topics') x where (x->>'id')::uuid = t1), '"Needs an answer" holds the discussion with no reply and not the answered one');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_hub_topics(fl, 'freelancer', '{"filter":"solved"}')->'topics') x where (x->>'id')::uuid in (t1, t4)), 'nothing of theirs is solved yet');
  perform t_ok(dela_community_solve(fl, 'freelancer', t1, r1)->>'reason' = 'not_yours', 'a member cannot mark the answer in someone else''s discussion');
  perform t_ok(dela_community_solve(att2, 'attorney', t1, r1)->>'reason' = 'not_yours', 'another attorney cannot either');
  rx := (dela_community_reply(att, 'attorney', t2, 'An answer in another discussion.', 'h9')->>'id')::uuid;
  perform t_ok(dela_community_solve(att, 'attorney', t1, rx)->>'reason' = 'not_found', 'a reply of another discussion cannot be the answer');
  perform t_ok(dela_community_solve(att, 'attorney', t1, gen_random_uuid())->>'reason' = 'not_found', 'nor a reply that does not exist');
  r := dela_community_solve(att, 'attorney', t1, r1);
  perform t_ok((r->>'ok')::boolean and (r->>'solved')::boolean, 'the author marks a reply as the answer');
  perform t_ok(exists (select 1 from notifications where person_id = fl and title = 'Your reply was marked as the answer' and link = '/dela?tab=community&topic=' || t1), 'the member who wrote it is told');
  perform t_ok((dela_community_solve(att, 'attorney', t1, r1)->>'unchanged')::boolean and (select count(*) from notifications where person_id = fl and title = 'Your reply was marked as the answer') = 1, 'a second click changes nothing and sends no second notice');
  r := dela_hub_topic(fl, 'freelancer', t1);
  perform t_ok((r->'topic'->>'solved')::boolean and (r->'topic'->>'answer')::uuid = r1 and (select (x->>'is_answer')::boolean from jsonb_array_elements(r->'replies') x where (x->>'id')::uuid = r1) and (select (x->>'is_answer')::boolean from jsonb_array_elements(r->'replies') x where (x->>'id')::uuid = r2) = false, 'the discussion shows which reply is the answer');
  perform t_ok((r->'topic'->>'can_solve')::boolean = false and (r->'topic'->>'can_edit')::boolean = false and (select (x->>'can_edit')::boolean from jsonb_array_elements(r->'replies') x where (x->>'id')::uuid = r1) and (select (x->>'can_edit')::boolean from jsonb_array_elements(r->'replies') x where (x->>'id')::uuid = r2) = false, 'a member may edit their own reply only, and not mark the answer');
  perform t_ok((dela_hub_topic(att, 'attorney', t1)->'topic'->>'can_solve')::boolean and (dela_hub_topic(team, 'attorney', t1)->'topic'->>'can_solve')::boolean, 'the author and the Team may mark the answer');
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_hub_topics(fl, 'freelancer', '{"filter":"solved"}')->'topics') x where (x->>'id')::uuid = t1 and (x->>'solved')::boolean), '"Solved" now holds it');
  perform t_ok((dela_community_solve(att, 'attorney', t1, r2)->>'solved')::boolean, 'the author moves the mark to another reply');
  perform t_ok((dela_hub_topic(att, 'attorney', t1)->'topic'->>'answer')::uuid = r2, 'and the discussion follows');
  -- The Team removes the marked reply: the discussion is no longer solved, and is again when it is put back
  perform dela_community_moderate(team, null, r2, true, 'Removed for the test');
  perform t_ok((dela_hub_topic(att, 'attorney', t1)->'topic'->>'solved')::boolean = false, 'a removed answer leaves the discussion unsolved');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_hub_topics(att, 'attorney', '{"filter":"solved"}')->'topics') x where (x->>'id')::uuid = t1), 'and out of "Solved"');
  perform dela_community_moderate(team, null, r2, false, '');
  perform t_ok((dela_hub_topic(att, 'attorney', t1)->'topic'->>'solved')::boolean, 'put back, it is the answer again');
  perform t_ok((dela_community_solve(att, 'attorney', t1, null)->>'solved')::boolean = false, 'the author takes the mark back');
  perform t_ok((dela_hub_topic(att, 'attorney', t1)->'topic'->>'solved')::boolean = false and (select solved_reply is null and solved_at is null from community_topics where id = t1), 'and the discussion is open again');
  perform t_ok((dela_community_solve(team, 'attorney', t1, r1)->>'solved')::boolean, 'the Lawfecta Team may mark the answer too');

  -- Search: plain text, in the title, the text and the replies, only where the member may read
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_hub_topics(fl, 'freelancer', '{"q":"BRIEF a new"}')->'topics') x where (x->>'id')::uuid = t1), 'search finds words of a title, whatever the capitals');
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_hub_topics(fl, 'freelancer', '{"q":"deadline and one example"}')->'topics') x where (x->>'id')::uuid = t1), 'and words of a reply');
  perform t_ok((dela_hub_topics(fl, 'freelancer', '{"q":"Trust accounting"}')->>'total')::int = 0, 'a freelancer''s search never returns the Attorney Room');
  perform t_ok((dela_hub_topics(mem, 'freelancer', '{"q":"Quality checks zq144"}')->>'total')::int = 0, 'a team member''s search never returns the owners'' lounge');
  perform t_ok((dela_hub_topics(own, 'freelancer', '{"q":"Quality checks zq144"}')->>'total')::int = 1, 'the owner''s search does');
  perform t_ok((dela_hub_topics(att, 'attorney', '{"q":"zq144pct 100%"}')->>'total')::int = 1, 'a percent sign is a percent sign');
  perform t_ok((dela_hub_topics(att, 'attorney', '{"q":"zq144pct%needed"}')->>'total')::int = 0, 'and never stands for other letters');
  perform t_ok((dela_hub_topics(fl, 'freelancer', '{"q":"zq144a_b"}')->>'total')::int = 1 and (dela_hub_topics(fl, 'freelancer', '{"q":"zq144axb"}')->>'total')::int = 0, 'an underscore is an underscore');
  perform t_ok((dela_hub_topics(fl, 'freelancer', '{"q":"Rates zq144", "board":"everyone"}')->>'total')::int = 0 and (dela_hub_topics(fl, 'freelancer', '{"q":"Rates zq144", "board":"freelancers"}')->>'total')::int = 1, '"Search this space" keeps to the space');
  perform t_ok((dela_hub_topics(fl, 'freelancer', '{"limit":1}')->>'limit')::int = 1 and jsonb_array_length(dela_hub_topics(fl, 'freelancer', '{"limit":1}')->'topics') = 1 and (dela_hub_topics(fl, 'freelancer', '{"limit":9999}')->>'limit')::int = 50, 'the page size is asked for, up to 50');

  perform t_ok((dela_hub_topics(fl, 'freelancer', '{"limit":1,"offset":1}')->'topics'->0->>'id') <> (dela_hub_topics(fl, 'freelancer', '{"limit":1}')->'topics'->0->>'id') and (dela_hub_topics(fl, 'freelancer', '{"limit":1,"offset":1}')->>'offset')::int = 1, '"Next" shows the discussion after the first');
  update settings set value = '1'::jsonb where key = 'master.page_size';
  perform t_ok((dela_hub_topics(fl, 'freelancer', '{}')->>'limit')::int = 1, 'the size of a page is the setting master.page_size');
  update settings set value = '12'::jsonb where key = 'master.page_size';
  perform t_ok(dela_hub_topics(fl, 'freelancer', jsonb_build_object('q', 'zq144a_b\'))->>'total' = '0', 'a backslash is a backslash');

  -- Editing your own post
  perform t_ok(dela_community_edit(fl, 'freelancer', jsonb_build_object('topic_id', t1, 'title', 'Taken over', 'body', 'Mine now'))->>'reason' = 'not_found', 'a member cannot edit someone else''s discussion');
  perform t_ok(dela_community_edit(att, 'attorney', jsonb_build_object('reply_id', r1, 'body', 'Changed by the asker'))->>'reason' = 'not_found', 'nor someone else''s reply, even in their own discussion');
  perform t_ok(dela_community_edit(team, 'attorney', jsonb_build_object('reply_id', r1, 'body', 'Changed by the Team'))->>'reason' = 'not_found', 'the Team does not rewrite a member''s words');
  perform t_ok(dela_community_edit(att, 'attorney', jsonb_build_object('topic_id', t1, 'title', 'Hi', 'body', 'Still here'))->>'reason' = 'title_needed', 'an edited title is checked like a new one');
  perform t_ok(dela_community_edit(att, 'attorney', jsonb_build_object('topic_id', t1, 'title', 'A fine title', 'body', '  '))->>'reason' = 'text_needed', 'and so is the text');
  perform t_ok(dela_community_edit(att, 'attorney', jsonb_build_object('topic_id', t1, 'reply_id', r1, 'body', 'Both'))->>'reason' = 'not_found', 'an edit names one post');
  perform t_ok((dela_community_edit(att, 'attorney', jsonb_build_object('topic_id', t1, 'title', 'How do you brief a new freelancer?', 'body', 'What goes in your first message?'))->>'unchanged')::boolean and (select count(*) from community_edits where topic_id = t1) = 0, 'saving without a change keeps nothing');
  r := dela_community_edit(att, 'attorney', jsonb_build_object('topic_id', t1, 'title', 'How do you brief a new freelancer well?', 'body', 'What goes in your first message, and what do you leave out?'));
  perform t_ok((r->>'ok')::boolean, 'the author edits the discussion');
  r := dela_hub_topic(fl, 'freelancer', t1);
  perform t_ok(r->'topic'->>'title' = 'How do you brief a new freelancer well?' and r->'topic'->>'edited_at' is not null, 'members read the new words, marked as edited');
  perform t_ok((select old_title = 'How do you brief a new freelancer?' and old_body = 'What goes in your first message?' and editor = att from community_edits where topic_id = t1), 'the earlier words are kept');
  perform t_ok((dela_community_edit(fl, 'freelancer', jsonb_build_object('reply_id', r1, 'body', 'A short goal, the deadline, and one good example.'))->>'ok')::boolean, 'a member edits their own reply');
  perform t_ok((select old_body = 'A short goal, the deadline and one example.' from community_edits where reply_id = r1) and (select edited_at is not null from community_replies where id = r1), 'and its earlier words are kept too');
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_hub_topics(fl, 'freelancer', '{"q":"brief"}')->'topics') x where (x->>'id')::uuid = t1 and (x->>'edited')::boolean), 'the list knows the discussion was edited');
  -- A removed post cannot be edited; a member on hold cannot edit; the daily number is the setting
  perform dela_community_moderate(team, null, r1, true, 'Removed for the test');
  perform t_ok(dela_community_edit(fl, 'freelancer', jsonb_build_object('reply_id', r1, 'body', 'Back again'))->>'reason' = 'not_found', 'a reply the Team removed cannot be edited');
  perform dela_community_moderate(team, null, r1, false, '');
  update settings set value = '2'::jsonb where key = 'community.edits_per_day';
  perform dela_community_edit(fl, 'freelancer', jsonb_build_object('reply_id', r1, 'body', 'Second edit of the day.'));
  r := dela_community_edit(fl, 'freelancer', jsonb_build_object('reply_id', r1, 'body', 'Third edit of the day.'));
  perform t_ok(r->>'reason' = 'too_many_edits' and (r->>'limit')::int = 2, 'the daily number of edits is the setting');
  perform dela_community_moderate(team, t4, null, true, 'Removed for the test');
  perform t_ok(dela_community_edit(fl, 'freelancer', jsonb_build_object('topic_id', t4, 'title', 'Rates for rush work, again', 'body', 'x'))->>'reason' = 'not_found', 'a discussion the Team removed cannot be edited');
  perform t_ok(dela_hub_topic(fl, 'freelancer', t4)->>'reason' = 'not_found' and (dela_hub_topic(team, 'attorney', t4)->'topic'->>'status') = 'removed', 'its author no longer opens it; the Team does');

  perform t_ok(dela_community_solve(fl, 'freelancer', t4, null)->>'reason' = 'not_found', 'nor can an answer be marked in it');
  -- The setting keeps to its range: 0 counts as 1
  update settings set value = '0'::jsonb where key = 'community.edits_per_day';
  r := dela_community_edit(fl, 'freelancer', jsonb_build_object('reply_id', r1, 'body', 'One more edit.'));
  perform t_ok(r->>'reason' = 'too_many_edits' and (r->>'limit')::int = 1, 'a setting of 0 counts as 1');
  update settings set value = '30'::jsonb where key = 'community.edits_per_day';
  -- The earlier words can be neither changed nor deleted
  begin
    update community_edits set old_body = 'x';
    perform t_ok(false, 'community_edits refuses a change');
  exception when others then perform t_ok(sqlerrm like '%append-only%', 'community_edits refuses a change'); end;
  begin
    delete from community_edits;
    perform t_ok(false, 'community_edits refuses a delete');
  exception when others then perform t_ok(sqlerrm like '%append-only%', 'community_edits refuses a delete'); end;
  -- A member on hold can neither edit nor mark an answer; the Lawfecta Team still can
  insert into holds (scope_type, scope_id, rule, reason) values ('person', att::text, 'test_hold', 'For the test');
  perform t_ok(dela_community_edit(att, 'attorney', jsonb_build_object('topic_id', t1, 'title', 'How do you brief a new freelancer?', 'body', 'Edited while on hold.'))->>'reason' = 'on_hold', 'a member on hold cannot edit');
  perform t_ok(dela_community_solve(att, 'attorney', t1, r2)->>'reason' = 'on_hold' and dela_community_solve(att, 'attorney', t1, null)->>'reason' = 'on_hold', 'nor mark an answer or take the mark back');
  perform t_ok((dela_community_solve(team, 'attorney', t1, r2)->>'solved')::boolean, 'the Lawfecta Team still can');
  update holds set state = 'released' where scope_id = att::text and rule = 'test_hold';
  -- An agency owner in an attorney workspace does not have the lounge
  perform dela_ensure_side(own, 'attorney', 'att_free', 'staff_grant');
  perform t_ok(not dela_community_may(own, 'attorney', 'agency_owners') and dela_hub_topic(own, 'attorney', t3)->>'reason' = 'not_found', 'the lounge belongs to the Freelancer workspace of its owner');

  -- Articles for the Overview and the search: the Blog's own rule, plus words
  update feature_switches set state = 'everyone' where key = 'master_pages';
  insert into member_profiles (person_id, side) values (fl, 'freelancer') on conflict do nothing;
  insert into bd_posts (post_id, kind, bd_member_id, title, body, posted_on) values (9914401, 'article', 99453, 'Chronology zq144art 50% faster', 'How I build a chronology.', current_date);
  r := dela_hub_articles(fl, 'freelancer', '{"q":"zq144art"}');
  perform t_ok((r->>'total')::int = 1 and (r->'articles'->0->>'mine')::boolean and (r->>'limit')::int = 12, 'the author finds their own article, a page at a time');
  perform t_ok((dela_hub_articles(fl, 'freelancer', '{"q":"zq144art 50%"}')->>'total')::int = 1 and (dela_hub_articles(fl, 'freelancer', '{"q":"zq144art%faster"}')->>'total')::int = 0, 'a percent sign is a percent sign there too');
  perform t_ok((dela_hub_articles(att, 'attorney', '{"q":"zq144art"}')->>'total')::int = 0, 'an author who does not show in Talent is not shown to others, as in the Blog');
  perform t_ok((dela_hub_articles(att, 'attorney', '{"q":"zq144art"}')->>'total')::int = (select count(*) from jsonb_array_elements(dela_blog_list(att, 'attorney', '{"limit":50}')->'articles') x where x->>'title' like '%zq144art%'), 'the same answer as the Blog list');
  update feature_switches set state = 'off' where key = 'community_hub';
  perform t_ok(dela_hub_articles(fl, 'freelancer', '{}')->>'reason' = 'not_open', 'with the switch off the articles answer not open');
  update feature_switches set state = 'everyone' where key = 'community_hub';

  -- The agency owner drops below Business: the lounge closes, the posts stay
  update side_profiles set plan_code = 'fl_pro' where person_id = own and side = 'freelancer';
  perform t_ok(dela_side_tier(own, 'freelancer') <> 'business', 'the owner is no longer on Freelancer Business');
  perform t_ok(not dela_community_may(own, 'freelancer', 'agency_owners') and (dela_hub_home(own, 'freelancer')->>'agency_owner')::boolean = false, 'an owner who leaves Freelancer Business loses the lounge');
  perform t_ok(dela_community_edit(own, 'freelancer', jsonb_build_object('topic_id', t3, 'title', 'Quality checks, edited', 'body', 'x'))->>'reason' = 'not_found', 'and can no longer edit what they wrote there');
  perform t_ok((select status from community_topics where id = t3) = 'open' and (dela_hub_topic(team, 'attorney', t3)->>'ok')::boolean, 'and their discussion stays for the others');
end $$;

rollback;
select 'community hub tests passed';
