-- Step 145 tests (docs/briefs/step-145-community-manage.md): labels, pinning, closing, replies to a reply, images,
-- the Lawfecta Team's actions and the admin page's list, all behind the switch community_hub. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

do $$
declare att uuid; fl uuid; fl2 uuid; team uuid; r jsonb; t1 uuid; t2 uuid; t3 uuid; t4 uuid; t5 uuid; r1 uuid; r2 uuid; r3 uuid; r4 uuid; n0 bigint; t6 uuid;
  t7 uuid; r5 uuid; l1 uuid; l2 uuid; i1 uuid; i2 uuid; i3 uuid; i4 uuid; i5 uuid; n int; v_err text;
begin
  insert into people (bd_member_id, display_name, email) values (99461, 'Ann Able', 'ann1451@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (99462, 'Fay Field', 'fay1451@login.invalid') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (99463, 'Finn Other', 'finn1451@login.invalid') returning id into fl2;
  insert into people (bd_member_id, display_name, email) values (99464, 'Tess Team', 'tess1451@login.invalid') returning id into team;
  perform dela_ensure_side(att, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(fl, 'freelancer', 'fl_plus', 'staff_grant');
  perform dela_ensure_side(fl2, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(team, 'attorney', 'att_pro', 'staff_grant');
  insert into staff_roles (person_id, role) values (team, 'support');
  update feature_switches set state = 'everyone' where key = 'community';
  update feature_switches set state = 'off' where key = 'community_hub';

  -- The settings and the starting labels
  perform t_ok((select value from settings where key = 'community.pins_per_space') = '3'::jsonb and (select value from settings where key = 'community.images_per_post') = '3'::jsonb
    and (select value from settings where key = 'community.image_max_kb') = '5120'::jsonb and (select value from settings where key = 'community.images_per_day') = '20'::jsonb, 'the four settings have their starting numbers');
  perform t_ok((select array_agg(name order by sort) from community_labels) = array['Delegation', 'Working together', 'SOPs and processes', 'Hiring and gigs', 'Tools and software', 'Pricing and billing', 'Growing your business', 'Using Lawfecta'],
    'the eight starting labels, in order');
  select id into l1 from community_labels where name = 'Delegation';
  select id into l2 from community_labels where name = 'Using Lawfecta';

  -- With the new page off: a post and a reply work as before, a label and a reply to a reply are refused
  r := dela_hub_post(att, 'attorney', jsonb_build_object('board', 'everyone', 'title', 'Old page zq145 one', 'body', 'words'));
  perform t_ok((r->>'ok')::boolean and not r ? 'images', 'with the switch off a post goes through the old way');
  t5 := (r->>'id')::uuid;
  perform t_ok(dela_hub_post(att, 'attorney', jsonb_build_object('board', 'everyone', 'title', 'Old page two', 'body', 'words', 'label_id', l1))->>'reason' = 'label_not_found', 'with the switch off a label is refused');
  r := dela_hub_reply(fl, 'freelancer', jsonb_build_object('topic_id', t5, 'body', 'old reply'));
  perform t_ok((r->>'ok')::boolean, 'with the switch off a reply goes through the old way');
  perform t_ok(dela_hub_reply(att, 'attorney', jsonb_build_object('topic_id', t5, 'body', 'nested', 'reply_to', r->>'id'))->>'reason' = 'not_found', 'with the switch off a reply to a reply is refused');
  perform t_ok(dela_community_image_add(att, 'attorney', gen_random_uuid() || '.png', 10)->>'reason' = 'not_open', 'with the switch off no image is taken');
  update feature_switches set state = 'everyone' where key = 'community_hub';

  -- Labels on a new discussion, in the list, as a filter
  r := dela_hub_home(att, 'attorney');
  perform t_ok(jsonb_array_length(r->'labels') = 8 and (r->'limits'->>'images_per_post')::int = 3 and (r->'limits'->>'image_max_kb')::int = 5120, 'the page gets the labels and the image limits');
  r := dela_hub_post(att, 'attorney', jsonb_build_object('board', 'everyone', 'title', 'Label zq145 alpha', 'body', 'first words', 'label_id', l1));
  perform t_ok((r->>'ok')::boolean, 'a discussion with a label is posted');
  t1 := (r->>'id')::uuid;
  perform t_ok((select label_id from community_topics where id = t1) = l1, 'and it carries the label');
  r := dela_hub_post(fl, 'freelancer', jsonb_build_object('board', 'everyone', 'title', 'Label zq145 beta', 'body', 'second words'));
  t2 := (r->>'id')::uuid;
  perform t_ok((select label_id from community_topics where id = t2) is null, 'a label is not required');
  perform t_ok(dela_hub_post(att, 'attorney', jsonb_build_object('board', 'everyone', 'title', 'Label zq145 gamma', 'body', 'x', 'label_id', gen_random_uuid()))->>'reason' = 'label_not_found', 'a label that is not on the list is refused');
  r := dela_hub_topics(fl, 'freelancer', jsonb_build_object('board', 'everyone', 'label', l1));
  perform t_ok((r->>'total')::int = 1 and r->'topics'->0->>'label' = 'Delegation' and (r->'topics'->0->>'id')::uuid = t1, 'the label filter finds the one discussion and names its label');
  perform t_ok((dela_hub_topics(fl, 'freelancer', jsonb_build_object('board', 'everyone', 'label', l2))->>'total')::int = 0, 'a label nobody used finds nothing');

  -- The author changes the label when editing; a hidden label is not offered
  r := dela_hub_edit(att, 'attorney', jsonb_build_object('topic_id', t1, 'title', 'Label zq145 alpha', 'body', 'first words', 'label_id', l2));
  perform t_ok((r->>'ok')::boolean and not r ? 'unchanged', 'the author changes only the label');
  perform t_ok((select label_id from community_topics where id = t1) = l2 and (select count(*) from community_edits where topic_id = t1) = 0, 'the label is changed and no earlier wording is written for it');
  perform t_ok((dela_admin_label_save(team, jsonb_build_object('id', l1, 'hidden', true))->>'ok')::boolean, 'the Team hides a label');
  perform t_ok(jsonb_array_length(dela_hub_home(att, 'attorney')->'labels') = 7, 'a hidden label is not offered to members');
  perform t_ok(dela_hub_edit(att, 'attorney', jsonb_build_object('topic_id', t1, 'title', 'Label zq145 alpha', 'body', 'first words', 'label_id', l1))->>'reason' = 'label_not_found', 'and cannot be picked');
  perform t_ok(dela_hub_edit(fl, 'freelancer', jsonb_build_object('topic_id', t1, 'title', 'Label zq145 alpha', 'body', 'first words', 'label_id', ''))->>'reason' = 'not_found'
    and (select label_id from community_topics where id = t1) = l2, 'another member cannot change the label');
  perform t_ok(dela_admin_label_save(team, jsonb_build_object('name', 'using lawfecta'))->>'reason' = 'name_taken', 'two labels cannot share a name');
  perform t_ok(dela_admin_label_save(team, jsonb_build_object('name', 'x'))->>'reason' = 'name_needed', 'a label needs a name');
  r := dela_admin_label_save(team, jsonb_build_object('name', '  Intake   calls '));
  perform t_ok((r->>'ok')::boolean and (select name from community_labels where id = (r->>'id')::uuid) = 'Intake calls', 'the Team adds a label, tidied');
  begin perform dela_admin_label_save(att, jsonb_build_object('name', 'Mine')); perform t_ok(false, 'a member saved a label');
  exception when others then get stacked diagnostics v_err = message_text; perform t_ok(v_err = 'forbidden', 'a member cannot save a label'); end;

  -- Pinning: the Team only, first in its space under Latest, a limit per space
  begin perform dela_community_manage(att, jsonb_build_object('action', 'pin', 'topic_id', t1)); perform t_ok(false, 'a member pinned');
  exception when others then get stacked diagnostics v_err = message_text; perform t_ok(v_err = 'forbidden', 'a member cannot pin'); end;
  update community_topics set last_at = now() - interval '1 hour' where id = t1;
  perform t_ok((dela_community_manage(team, jsonb_build_object('action', 'pin', 'topic_id', t1))->>'ok')::boolean, 'the Team pins the older discussion');
  r := dela_hub_topics(fl, 'freelancer', jsonb_build_object('board', 'everyone'));
  perform t_ok((r->'topics'->0->>'id')::uuid = t1 and (r->'topics'->0->>'pinned')::boolean and not (r->'topics'->1->>'pinned')::boolean, 'the pinned discussion is first in its space');
  r := dela_hub_topics(fl, 'freelancer', '{}');
  perform t_ok((r->'topics'->0->>'id')::uuid <> t1, 'across all spaces the newest activity is first, pinned or not');
  r := dela_hub_topics(fl, 'freelancer', jsonb_build_object('board', 'everyone', 'offset', 1, 'limit', 1));
  perform t_ok((r->'topics'->0->>'id')::uuid <> t1 and jsonb_array_length(r->'topics') = 1, 'paging keeps that order');
  update settings set value = '1'::jsonb where key = 'community.pins_per_space';
  r := dela_community_manage(team, jsonb_build_object('action', 'pin', 'topic_id', t2));
  perform t_ok(r->>'reason' = 'too_many_pins' and (r->>'limit')::int = 1, 'a space takes only the set number of pins');
  update settings set value = '3'::jsonb where key = 'community.pins_per_space';
  perform t_ok((dela_community_manage(team, jsonb_build_object('action', 'pin', 'topic_id', t1))->>'unchanged')::boolean, 'pinning twice changes nothing');
  r := dela_community_manage(team, jsonb_build_object('action', 'unpin', 'topic_id', t1));
  perform t_ok((r->>'ok')::boolean and (select pinned_at from community_topics where id = t1) is null, 'the Team unpins');
  perform dela_community_manage(team, jsonb_build_object('action', 'pin', 'topic_id', t1));

  -- Replies to a reply: two levels, the name of the member answered, the notice
  r1 := (dela_hub_reply(fl, 'freelancer', jsonb_build_object('topic_id', t1, 'body', 'level one')) ->>'id')::uuid;
  perform t_ok((select parent_id from community_replies where id = r1) is null, 'a reply to the discussion is a first-level reply');
  r2 := (dela_hub_reply(fl2, 'freelancer', jsonb_build_object('topic_id', t1, 'body', 'level two', 'reply_to', r1)) ->>'id')::uuid;
  perform t_ok((select parent_id from community_replies where id = r2) = r1 and (select reply_to from community_replies where id = r2) = r1, 'a reply to a reply sits under it');
  perform t_ok(exists (select 1 from notifications where person_id = fl and title = 'New reply to your reply'), 'the member answered is told');
  r3 := (dela_hub_reply(att, 'attorney', jsonb_build_object('topic_id', t1, 'body', 'answering the nested one', 'reply_to', r2)) ->>'id')::uuid;
  perform t_ok((select parent_id from community_replies where id = r3) = r1 and (select reply_to from community_replies where id = r3) = r2, 'a reply to a nested reply stays on the second level');
  r := dela_hub_topic(att, 'attorney', t1);
  perform t_ok((select (x->>'to')::uuid from jsonb_array_elements(r->'replies') x where (x->>'id')::uuid = r3) = r2, 'and points at the reply it answers, so the page shows that member as this reader may see them');
  perform t_ok((select x->>'to' from jsonb_array_elements(r->'replies') x where (x->>'id')::uuid = r2) is null and (select (x->>'parent_id')::uuid from jsonb_array_elements(r->'replies') x where (x->>'id')::uuid = r2) = r1, 'a direct answer carries its parent and no name');
  r4 := (dela_hub_reply(fl, 'freelancer', jsonb_build_object('topic_id', t2, 'body', 'other discussion')) ->>'id')::uuid;
  perform t_ok(dela_hub_reply(att, 'attorney', jsonb_build_object('topic_id', t1, 'body', 'crossed', 'reply_to', r4))->>'reason' = 'not_found', 'a reply cannot answer a reply of another discussion');
  perform dela_community_moderate(team, null, r2, true, 'test removal');
  perform t_ok(dela_hub_reply(att, 'attorney', jsonb_build_object('topic_id', t1, 'body', 'to removed', 'reply_to', r2))->>'reason' = 'not_found', 'nor a removed reply');
  perform dela_community_moderate(team, null, r2, false, '');

  -- Images: sent, put on a post, limited, private to the space, taken out
  r := dela_community_image_add(fl, 'freelancer', gen_random_uuid() || '.png', 1200);
  perform t_ok((r->>'ok')::boolean and r->>'path' like 'community/' || fl || '/%.png', 'a member sends an image');
  i1 := (r->>'id')::uuid;
  i2 := (dela_community_image_add(fl, 'freelancer', gen_random_uuid() || '.jpg', 900)->>'id')::uuid;
  i3 := (dela_community_image_add(fl, 'freelancer', gen_random_uuid() || '.jpg', 900)->>'id')::uuid;
  i4 := (dela_community_image_add(fl, 'freelancer', gen_random_uuid() || '.jpg', 900)->>'id')::uuid;
  i5 := (dela_community_image_add(att, 'attorney', gen_random_uuid() || '.png', 900)->>'id')::uuid;
  update community_images set created_at = now() - case id when i1 then interval '4 minutes' when i2 then interval '3 minutes' when i3 then interval '2 minutes' else interval '1 minute' end where id in (i1, i2, i3, i4);
  r := dela_hub_post(fl, 'freelancer', jsonb_build_object('board', 'freelancers', 'title', 'Images zq145 delta', 'body', 'see the example', 'images', jsonb_build_array(i1, i2, i3, i4, i5)));
  t3 := (r->>'id')::uuid;
  perform t_ok((r->>'images')::int = 3, 'a post takes three images, and never another member''s');
  perform t_ok((select status from community_images where id = i4) = 'pending' and (select status from community_images where id = i5) = 'pending', 'the fourth and the other member''s image stay unposted');
  r := dela_hub_topic(fl2, 'freelancer', t3);
  -- Fix (AI review, issue 147): the answer holds image ids only, never a place in storage, so an older api that
  -- sends the answer on as it is sends no place. The api asks for the places with a second question.
  perform t_ok(r::text not like '%community/%' and r::text not like '%.jpg%' and r::text not like '%.png%', 'a discussion''s answer names no place in storage');
  perform t_ok((select count(*) from jsonb_each_text(dela_hub_topic_image_paths(t3)) e where e.value like 'community/' || fl || '/%') = 3, 'the api reads the three places with its own question');
  perform t_ok(jsonb_array_length(r->'topic'->'images') = 3 and (r->'topic'->'images'->0->>'mine')::boolean = false, 'a member of the space gets the three images');
  perform t_ok(dela_hub_topic(att, 'attorney', t3)->>'reason' = 'not_found', 'a member outside the space gets nothing of it');
  r := dela_hub_reply(fl2, 'freelancer', jsonb_build_object('topic_id', t3, 'body', 'no image of mine', 'images', jsonb_build_array(i4)));
  perform t_ok((r->>'images')::int = 0, 'a reply cannot carry an image another member sent');
  r := dela_hub_reply(fl, 'freelancer', jsonb_build_object('topic_id', t3, 'body', 'one more', 'images', jsonb_build_array(i4)));
  perform t_ok((r->>'images')::int = 1 and (select reply_id from community_images where id = i4) = (r->>'id')::uuid, 'a reply carries its own image');
  perform t_ok(dela_community_image_drop(fl2, 'freelancer', i1)->>'reason' = 'not_found', 'a member cannot take out another member''s image');
  r := dela_community_image_drop(fl, 'freelancer', i1);
  perform t_ok((r->>'ok')::boolean and r->>'path' like 'community/%' and (select status from community_images where id = i1) = 'removed', 'the owner takes an image out, and the api gets the file to delete');
  perform t_ok(jsonb_array_length(dela_hub_topic(fl, 'freelancer', t3)->'topic'->'images') = 2, 'it no longer shows');
  r := dela_hub_edit(fl, 'freelancer', jsonb_build_object('topic_id', t3, 'title', 'Images zq145 delta', 'body', 'see the example', 'images',
    jsonb_build_array((dela_community_image_add(fl, 'freelancer', gen_random_uuid() || '.png', 10)->>'id')::uuid)));
  perform t_ok((r->>'images')::int = 1 and not r ? 'unchanged', 'the author adds an image when editing');
  perform t_ok(dela_community_manage(team, jsonb_build_object('action', 'image_remove', 'image_id', i2))->>'reason' = 'reason_needed', 'the Team needs a reason to remove an image');
  r := dela_community_manage(team, jsonb_build_object('action', 'image_remove', 'image_id', i2, 'reason', 'shows a client name'));
  perform t_ok((r->>'ok')::boolean and r->>'path' like 'community/%' and exists (select 1 from notifications where person_id = fl and title = 'An image of yours was removed'), 'the Team removes one image and the owner is told');
  update settings set value = '5'::jsonb where key = 'community.images_per_day';
  r := dela_community_image_add(fl, 'freelancer', gen_random_uuid() || '.png', 10);
  perform t_ok(r->>'reason' = 'too_many_images' and (r->>'limit')::int = 5, 'a member is held to the number of images for one day');
  update settings set value = '20'::jsonb where key = 'community.images_per_day';
  update community_images set created_at = now() - interval '2 days' where id = i5;
  r := dela_community_image_add(att, 'attorney', gen_random_uuid() || '.png', 10);
  perform t_ok(jsonb_array_length(r->'stale') = 1 and (select status from community_images where id = i5) = 'removed', 'an image sent and never posted is given back for deletion after a day');
  insert into holds (scope_type, scope_id, rule, reason) values ('person', fl2::text, 'test_hold', 'For the test');
  perform t_ok(dela_community_image_add(fl2, 'freelancer', gen_random_uuid() || '.png', 10)->>'reason' = 'on_hold', 'a member on hold sends no image');
  delete from holds where scope_id = fl2::text and rule = 'test_hold';
  update settings set value = '0'::jsonb where key = 'community.images_per_post';
  perform t_ok(dela_community_image_add(fl, 'freelancer', gen_random_uuid() || '.png', 10)->>'reason' = 'images_off', 'with the number at 0 images are off');
  update settings set value = '3'::jsonb where key = 'community.images_per_post';
  begin insert into community_images (owner, file, bytes) values (fl, '../x.png', 1); perform t_ok(false, 'a bad file name was kept');
  exception when check_violation then null; end;

  -- Closing: a reason, nobody replies or edits, still readable, reopened
  perform t_ok(dela_community_manage(team, jsonb_build_object('action', 'close', 'topic_id', t1, 'reason', 'no'))->>'reason' = 'reason_needed', 'closing needs a reason');
  perform t_ok((dela_community_manage(team, jsonb_build_object('action', 'close', 'topic_id', t1, 'reason', 'answered and drifting'))->>'ok')::boolean, 'the Team closes a discussion');
  perform t_ok(exists (select 1 from notifications where person_id = att and title = 'Your discussion was closed'), 'the member who started it is told');
  r := dela_hub_topic(fl, 'freelancer', t1);
  perform t_ok((r->'topic'->>'closed')::boolean and r->'topic'->>'closed_reason' = 'answered and drifting' and not (r->'topic'->>'can_reply')::boolean and r->'topic'->>'body' = 'first words', 'a closed discussion is readable, with its reason, and takes no reply');
  perform t_ok(not exists (select 1 from jsonb_array_elements(r->'replies') x where (x->>'can_edit')::boolean), 'no reply in it can be edited');
  perform t_ok(not (dela_hub_topic(att, 'attorney', t1)->'topic'->>'can_edit')::boolean, 'nor the first post');
  perform t_ok(dela_hub_reply(fl, 'freelancer', jsonb_build_object('topic_id', t1, 'body', 'late'))->>'reason' = 'closed', 'a reply to it is refused');
  perform t_ok(dela_hub_reply(team, 'attorney', jsonb_build_object('topic_id', t1, 'body', 'late'))->>'reason' = 'closed', 'for the Team too');
  perform t_ok(dela_hub_edit(att, 'attorney', jsonb_build_object('topic_id', t1, 'title', 'Label zq145 alpha', 'body', 'changed'))->>'reason' = 'closed', 'an edit of it is refused');
  perform t_ok(dela_hub_edit(fl, 'freelancer', jsonb_build_object('reply_id', r1, 'body', 'changed'))->>'reason' = 'closed', 'and an edit of a reply in it');
  perform t_ok((dela_hub_topics(fl, 'freelancer', jsonb_build_object('board', 'everyone'))->'topics'->0->>'closed')::boolean, 'the list marks it closed');
  perform t_ok((dela_community_report(fl, 'freelancer', t1, null, 'still reportable')->>'ok')::boolean, 'a closed discussion can still be reported');
  -- Fix (AI review, issue 147): the older reply function of step 69, which an older api calls, is refused too
  begin perform dela_community_reply(fl, 'freelancer', t1, 'late, the old way', 'rq-old-145'); perform t_ok(false, 'the older reply function wrote to a closed discussion');
  exception when others then get stacked diagnostics v_err = message_text; perform t_ok(v_err = 'this discussion is closed', 'the older reply function cannot write to a closed discussion: ' || v_err); end;
  perform t_ok((dela_community_manage(team, jsonb_build_object('action', 'reopen', 'topic_id', t1))->>'ok')::boolean and (dela_hub_reply(fl, 'freelancer', jsonb_build_object('topic_id', t1, 'body', 'open again'))->>'ok')::boolean, 'reopened, it takes replies again');

  -- Moving: only to a space its author can read
  perform t_ok(dela_community_manage(team, jsonb_build_object('action', 'move', 'topic_id', t1, 'board', 'freelancers'))->>'reason' = 'author_cannot_read', 'an attorney''s discussion cannot go to the Freelancer Lounge');
  perform t_ok(dela_community_manage(team, jsonb_build_object('action', 'move', 'topic_id', t1, 'board', 'nowhere'))->>'reason' = 'not_found', 'nor to a space that does not exist');
  perform t_ok((dela_community_manage(team, jsonb_build_object('action', 'move', 'topic_id', t1, 'board', 'attorneys'))->>'ok')::boolean, 'it can go to the Attorney Room');
  perform t_ok((select board from community_topics where id = t1) = 'attorneys' and (select pinned_at from community_topics where id = t1) is null, 'it is there, and its pin did not travel');
  perform t_ok(dela_hub_topic(fl, 'freelancer', t1)->>'reason' = 'not_found' and (dela_hub_topic(att, 'attorney', t1)->>'ok')::boolean, 'now freelancers cannot read it and its author can');
  perform t_ok(exists (select 1 from notifications where person_id = att and title = 'Your discussion was moved'), 'the author is told');
  -- Fix (AI review, issue 147): replies other members wrote in a private space do not travel to another audience
  perform dela_ensure_side(team, 'attorney', 'att_pro', 'staff_grant');
  perform t_ok((dela_hub_reply(team, 'attorney', jsonb_build_object('topic_id', t1, 'body', 'for attorneys only'))->>'ok')::boolean, 'another member replies in the Attorney Room');
  perform t_ok(dela_community_manage(team, jsonb_build_object('action', 'move', 'topic_id', t1, 'board', 'everyone'))->>'reason' = 'has_replies' and (select board from community_topics where id = t1) = 'attorneys', 'a discussion with other members'' replies does not leave a private space');
  r := dela_community_manage(team, jsonb_build_object('action', 'label', 'topic_id', t1, 'label_id', l1));
  perform t_ok((r->>'ok')::boolean and (select label_id from community_topics where id = t1) = l1, 'the Team sets any label, a hidden one too');
  perform t_ok(dela_community_manage(team, jsonb_build_object('action', 'explode', 'topic_id', t1))->>'reason' = 'bad_request', 'an action that does not exist is refused');

  -- Earlier wording: read by the Team, cleared by the Team, and nothing else may change it
  perform dela_hub_edit(att, 'attorney', jsonb_build_object('topic_id', t1, 'title', 'Label zq145 alpha', 'body', 'cleaned words'));
  -- Fix (check of release 76): the setting is on since migration 0810, on Stacey's word; off must still be honored
  perform t_ok((select value from settings where key = 'community.edits_clear') = 'true'::jsonb, 'the erase setting starts on (Stacey 2026-12-24)');
  update settings set value = 'false'::jsonb where key = 'community.edits_clear';
  r := dela_admin_discussion_edits(team, t1);
  perform t_ok(jsonb_array_length(r->'edits') = 1 and r->'edits'->0->>'old_body' = 'first words' and r->'edits'->0->>'what' = 'discussion', 'the Team reads what the post said before');
  -- Fix (AI review, issue 147): erasing kept words is off until Stacey decides (setting community.edits_clear)
  perform t_ok(not (r->>'can_clear')::boolean and dela_community_manage(team, jsonb_build_object('action', 'clear_edits', 'topic_id', t1))->>'reason' = 'not_open'
    and (select old_body from community_edits where topic_id = t1) = 'first words', 'with the setting off the Team cannot clear earlier wording');
  begin update community_edits set old_title = '', old_body = '', cleared_at = now(), cleared_by = team where topic_id = t1; perform t_ok(false, 'earlier words were cleared with the setting off');
  exception when others then get stacked diagnostics v_err = message_text; perform t_ok(v_err = 'community_edits is append-only', 'and the table itself refuses it'); end;
  update settings set value = 'true'::jsonb where key = 'community.edits_clear';
  perform t_ok((dela_admin_discussion_edits(team, t1)->>'can_clear')::boolean, 'with the setting on the admin page may offer it');
  r := dela_community_manage(team, jsonb_build_object('action', 'clear_edits', 'topic_id', t1));
  perform t_ok((r->>'cleared')::int = 1 and (select old_body from community_edits where topic_id = t1) = '' and (select cleared_by from community_edits where topic_id = t1) = team, 'the Team clears it');
  perform t_ok((dela_community_manage(team, jsonb_build_object('action', 'clear_edits', 'topic_id', t1))->>'cleared')::int = 0, 'clearing twice clears nothing more');
  perform t_ok(exists (select 1 from audit_log where action = 'community_edits_cleared' and object_id = t1::text), 'and the clearing is in the audit log');
  begin update community_edits set old_body = 'put back' where topic_id = t1; perform t_ok(false, 'cleared words were written back');
  exception when others then get stacked diagnostics v_err = message_text; perform t_ok(v_err = 'community_edits is append-only', 'cleared words cannot be written back'); end;
  perform dela_hub_edit(att, 'attorney', jsonb_build_object('topic_id', t1, 'title', 'Label zq145 alpha', 'body', 'third words'));
  begin update community_edits set old_body = 'tampered', cleared_at = now(), cleared_by = team where topic_id = t1 and cleared_at is null; perform t_ok(false, 'earlier words were changed');
  exception when others then get stacked diagnostics v_err = message_text; perform t_ok(v_err = 'community_edits is append-only', 'earlier words cannot be changed, only cleared'); end;
  begin delete from community_edits where topic_id = t1; perform t_ok(false, 'an entry was deleted');
  exception when others then get stacked diagnostics v_err = message_text; perform t_ok(v_err = 'community_edits is append-only', 'and no entry can be deleted'); end;

  -- The admin page's list
  begin perform dela_admin_discussions(att, '{}'); perform t_ok(false, 'a member read the admin list');
  exception when others then get stacked diagnostics v_err = message_text; perform t_ok(v_err = 'forbidden', 'a member cannot read the admin list'); end;
  r := dela_admin_discussions(team, jsonb_build_object('q', 'zq145'));
  perform t_ok((r->>'total')::int = 4 and (r->'rows'->0->>'id')::uuid = t1 and (r->'rows'->0->>'reports')::int = 1, 'the list has every discussion, a reported one first');
  perform t_ok(jsonb_array_length(r->'spaces') = 5 and jsonb_array_length(r->'labels') = 9 and (r->'stats'->>'reported')::int >= 1 and (r->>'pins_per_space')::int = 3, 'with the spaces, every label and the numbers');
  perform t_ok((dela_admin_discussions(team, jsonb_build_object('q', 'zq145', 'state', 'images'))->>'total')::int = 1, 'the filter "has images" finds the one');
  perform t_ok((dela_admin_discussions(team, jsonb_build_object('q', 'zq145', 'board', 'attorneys'))->>'total')::int = 1 and (dela_admin_discussions(team, jsonb_build_object('q', 'zq145', 'label', l1))->>'total')::int = 1, 'the space and label filters work');
  perform dela_community_moderate(team, t2, null, true, 'test removal');
  r := dela_admin_discussions(team, jsonb_build_object('q', 'zq145', 'state', 'removed'));
  perform t_ok((r->>'total')::int = 1 and r->'rows'->0->>'removed_reason' = 'test removal', 'a removed discussion stays in the Team''s list with its reason');
  perform t_ok((dela_admin_discussions(team, jsonb_build_object('q', 'zq145', 'state', 'needs_answer'))->>'total')::int = 0
    and (dela_admin_discussions(team, jsonb_build_object('q', '100%_\'))->>'total')::int = 0, 'needs an answer counts open discussions only, and the search words are plain text');
  -- A report waits only while its post still shows (the step 144 check: the notice stayed after the Team removed both)
  r := dela_hub_post(team, 'attorney', jsonb_build_object('board', 'everyone', 'title', 'Reports zq145 wait', 'body', 'A discussion to report'));
  perform t_ok((r->>'ok')::boolean, 'a discussion to report: ' || r::text);
  t6 := (r->>'id')::uuid;
  r := dela_hub_reply(fl, 'freelancer', jsonb_build_object('topic_id', t6, 'body', 'A reply to report zq145'));
  r4 := (r->>'id')::uuid;
  n0 := dela_hub_reports_waiting(null);
  r := dela_community_report(att, 'attorney', t6, null, 'test report on the discussion');
  perform t_ok((r->>'ok')::boolean, 'the discussion is reported: ' || r::text);
  r := dela_community_report(att, 'attorney', null, r4, 'test report on the reply');
  perform t_ok((r->>'ok')::boolean, 'the reply is reported: ' || r::text);
  perform t_ok(dela_hub_reports_waiting(null) = n0 + 2 and dela_hub_reports_waiting(t6) = 2 and (dela_hub_home(team, 'attorney')->>'open_reports')::bigint = n0 + 2, 'two reports wait for the Team');
  perform dela_community_moderate(team, null, r4, true, 'test removal of the reply');
  perform t_ok(dela_hub_reports_waiting(t6) = 1, 'removing the reported reply leaves one waiting');
  perform dela_community_moderate(team, t6, null, true, 'test removal of the discussion');
  perform t_ok(dela_hub_reports_waiting(null) = n0 and (dela_hub_home(team, 'attorney')->>'open_reports')::bigint = n0
    and (dela_admin_discussions(team, '{}'::jsonb)->'stats'->>'reported')::bigint = n0, 'and removing the discussion leaves none: the notice no longer points at a post nobody can find');
  -- Fix (AI review, issue 147): the "Reported" tag in the list follows the same count
  t7 := (dela_hub_post(team, 'attorney', jsonb_build_object('board', 'everyone', 'title', 'Tag zq145 reported', 'body', 'A discussion whose reply is reported'))->>'id')::uuid;
  r5 := (dela_hub_reply(fl, 'freelancer', jsonb_build_object('topic_id', t7, 'body', 'A reply to report zq145 again'))->>'id')::uuid;
  perform dela_community_report(att, 'attorney', null, r5, 'test report on the second reply');
  perform t_ok((select (x->>'reported')::boolean from jsonb_array_elements(dela_hub_topics(team, 'attorney', jsonb_build_object('board', 'everyone'))->'topics') x where x->>'id' = t7::text), 'the list tags a discussion whose reply is reported');
  perform dela_community_moderate(team, null, r5, true, 'test removal of the second reply');
  perform t_ok(not (select (x->>'reported')::boolean from jsonb_array_elements(dela_hub_topics(team, 'attorney', jsonb_build_object('board', 'everyone'))->'topics') x where x->>'id' = t7::text), 'and the tag goes once the reported reply is removed');
end $$;

rollback;
\echo community_manage_test.sql passed
