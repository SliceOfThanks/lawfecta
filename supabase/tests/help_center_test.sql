-- Step 99 tests: the Help Center. Who sees which article (side, agency role, the feature's switch), numbers filled from
-- settings, search, the articles Ask Dela AI reads, "Was this helpful?" once per version, and the Team's editing with
-- versions, a refused stale save, publish, restore and roles. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

do $$
declare
  own uuid; sup uuid; fin uuid; att uuid; fl uuid; ago uuid; agm uuid; out uuid; ag uuid; r jsonb; v int; st_ta text := (select state from feature_switches where key = 'team_assignments'); st_ag text := (select state from feature_switches where key = 'agency_team'); old_min jsonb := (select value from settings where key = 'engagement.minimum_cents');
begin
  insert into people (bd_member_id, display_name, email) values (9901, 'Hana Owner', 'hana@login.invalid') returning id into own;
  insert into people (bd_member_id, display_name, email) values (9902, 'Sam Support', 'sam@login.invalid') returning id into sup;
  insert into people (bd_member_id, display_name, email) values (9903, 'Fay Finance', 'fay@login.invalid') returning id into fin;
  insert into people (bd_member_id, display_name, email) values (9904, 'Ann Attorney', 'ann@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (9905, 'Fred Freelancer', 'fred@login.invalid') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (9906, 'Ada Agency', 'ada@login.invalid') returning id into ago;
  insert into people (bd_member_id, display_name, email) values (9907, 'Mo Member', 'mo@login.invalid') returning id into agm;
  insert into people (bd_member_id, display_name, email) values (9908, 'Ola Outside', 'ola@login.invalid') returning id into out;
  insert into staff_roles (person_id, role) values (own, 'owner'), (sup, 'support'), (fin, 'finance');
  perform dela_ensure_side(att, 'attorney', 'att_plus', 'staff_grant');
  perform dela_ensure_side(fl, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(ago, 'freelancer', 'fl_business', 'staff_grant');
  perform dela_ensure_side(agm, 'freelancer', 'fl_plus', 'staff_grant');
  perform dela_ensure_side(out, 'freelancer', 'fl_plus', 'staff_grant');
  update feature_switches set state = 'everyone' where key = 'agency_team';
  insert into organizations (kind, name, owner_person_id, status) values ('agency', 'Ada Agency', ago, 'active') returning id into ag;
  insert into org_members (org_id, person_id, member_role) values (ag, agm, 'member');

  -- ---------- 1. The Team writes articles ----------
  r := dela_admin_help_save(sup, 'fees-test', jsonb_build_object('audience', 'everyone', 'title', 'Fees and minimums', 'summary', 'What each side pays.',
    'screen', 'subscription', 'body', 'Each side pays {pct:fee.client_bps}, at least {money:fees.floor_cents_per_party}. The smallest engagement is {money:engagement.minimum_cents}. Review: {num:milestone.attorney_review_days} days. Unknown: {num:no.such_key}.'), null);
  perform t_ok((r->>'ok')::boolean and (r->>'version')::int = 1 and r->'state'->>'code' = 'draft', 'support creates an article as a draft: ' || r::text);
  perform t_ok(dela_admin_help_save(own, 'Bad Slug!', '{"audience":"everyone","title":"x y z"}'::jsonb, null)->>'reason' = 'bad_slug', 'a slug with spaces or capitals is refused');
  perform t_ok(dela_admin_help_save(own, 'x-bad', '{"audience":"lawyers","title":"x y z"}'::jsonb, null)->>'reason' = 'bad_audience', 'an unknown audience is refused');
  perform t_ok(dela_admin_help_save(own, 'x-bad', '{"audience":"everyone","title":"x y z","switch_key":"no_such_switch"}'::jsonb, null)->>'reason' = 'unknown_switch', 'an unknown switch is refused');
  begin
    perform dela_admin_help_save(fin, 'x-fin', '{"audience":"everyone","title":"x y z"}'::jsonb, null);
    perform t_ok(false, 'finance staff may not edit articles');
  exception when others then perform t_ok(sqlerrm = 'forbidden', 'finance staff are refused: ' || sqlerrm); end;
  begin
    perform dela_admin_help_save(att, 'x-att', '{"audience":"everyone","title":"x y z"}'::jsonb, null);
    perform t_ok(false, 'a member may not edit articles');
  exception when others then perform t_ok(sqlerrm = 'forbidden', 'a member is refused'); end;

  -- A save from an older version is refused, so two editors never overwrite each other
  r := dela_admin_help_save(own, 'fees-test', jsonb_build_object('audience', 'everyone', 'title', 'Fees and minimums', 'summary', 'What each side pays, and the smallest job.',
    'screen', 'subscription', 'body', 'Each side pays {pct:fee.client_bps}, at least {money:fees.floor_cents_per_party}. The smallest engagement is {money:engagement.minimum_cents}. Review: {num:milestone.attorney_review_days} days. Unknown: {num:no.such_key}.'), 1);
  perform t_ok((r->>'version')::int = 2, 'the owner saves version 2');
  r := dela_admin_help_save(sup, 'fees-test', '{"audience":"everyone","title":"Old words"}'::jsonb, 1);
  perform t_ok(r->>'reason' = 'changed' and (r->>'version')::int = 2, 'a save from version 1 is refused once version 2 exists');
  r := dela_admin_help_status(own, 'fees-test', 'publish', 2);
  perform t_ok((r->>'ok')::boolean and r->'state'->>'code' = 'showing', 'publishing shows it: ' || r::text);
  perform t_ok(dela_admin_help_save(own, 'tiny', '{"audience":"everyone","title":"Tiny one"}'::jsonb, null)->>'ok' = 'true'
    and dela_admin_help_status(own, 'tiny', 'publish', 1)->>'reason' = 'too_short', 'an article with no words cannot be published');

  -- ---------- 2. The Help Center switch ----------
  update feature_switches set state = 'off' where key = 'help_center';
  r := dela_help_list(att, 'attorney', '');
  perform t_ok(not (r->>'on')::boolean and jsonb_array_length(r->'articles') = 0, 'with the switch off members see no Help Center');
  perform t_ok(dela_help_get(att, 'attorney', 'fees-test')->>'reason' = 'help_off', 'and no article');
  update feature_switches set state = 'everyone' where key = 'help_center';

  -- ---------- 3. Numbers come from settings ----------
  update settings set value = '25000'::jsonb where key = 'engagement.minimum_cents';
  r := dela_help_get(att, 'attorney', 'fees-test');
  perform t_ok(r->'article'->>'body' like 'Each side pays 5%, at least $10. The smallest engagement is $250. Review: 7 days. Unknown: (see Settings).',
    'placeholders are filled from settings: ' || (r->'article'->>'body'));
  update settings set value = '750'::jsonb where key = 'fee.client_bps';
  perform t_ok(dela_help_get(att, 'attorney', 'fees-test')->'article'->>'body' like 'Each side pays 7.5%%', 'a changed fee shows at once, with no edit to the article');
  update settings set value = '500'::jsonb where key = 'fee.client_bps';
  update settings set value = old_min where key = 'engagement.minimum_cents';

  -- ---------- 4. Who sees what ----------
  perform dela_admin_help_save(own, 'post-a-gig-test', jsonb_build_object('audience', 'attorney', 'title', 'Post a gig', 'summary', 'Turn an approved SOP into a gig.', 'screen', 'projects',
    'body', 'Open Projects and click Post a New Gig. Freelancers then send proposals.'), null);
  perform dela_admin_help_status(own, 'post-a-gig-test', 'publish', 1);
  perform dela_admin_help_save(own, 'payouts-test', jsonb_build_object('audience', 'freelancer', 'title', 'Set up payouts', 'summary', 'Get paid through Stripe.', 'screen', 'earnings',
    'body', 'Open Earnings and click Set up payouts. Stripe asks for your bank details; Dela AI never sees them.'), null);
  perform dela_admin_help_status(own, 'payouts-test', 'publish', 1);
  perform dela_admin_help_save(own, 'split-test', jsonb_build_object('audience', 'agency_owner', 'title', 'Your bench and the fee split', 'summary', 'How the agency share is paid.',
    'plans', '["business"]'::jsonb, 'body', 'The agency share of a bench job is paid to the agency, after the whole fee.'), null);
  perform dela_admin_help_status(own, 'split-test', 'publish', 1);
  perform dela_admin_help_save(own, 'team-test', jsonb_build_object('audience', 'agency_member', 'title', 'Working inside an agency', 'summary', 'What a team member sees.',
    'body', 'You see only the jobs assigned to you. Agency money is for the owner.'), null);
  perform dela_admin_help_status(own, 'team-test', 'publish', 1);

  perform t_ok(exists (select 1 from jsonb_array_elements(dela_help_list(att, 'attorney', '')->'articles') x where x->>'slug' = 'post-a-gig-test')
    and not exists (select 1 from jsonb_array_elements(dela_help_list(att, 'attorney', '')->'articles') x where x->>'slug' in ('payouts-test', 'split-test', 'team-test')),
    'an attorney sees attorney and everyone articles only');
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_help_list(fl, 'freelancer', '')->'articles') x where x->>'slug' = 'payouts-test')
    and not exists (select 1 from jsonb_array_elements(dela_help_list(fl, 'freelancer', '')->'articles') x where x->>'slug' in ('post-a-gig-test', 'split-test', 'team-test')),
    'a freelancer outside an agency sees freelancer and everyone articles only');
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_help_list(ago, 'freelancer', '')->'articles') x where x->>'slug' = 'split-test')
    and exists (select 1 from jsonb_array_elements(dela_help_list(ago, 'freelancer', '')->'articles') x where x->>'slug' = 'team-test'),
    'the agency owner sees owner and team articles');
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_help_list(agm, 'freelancer', '')->'articles') x where x->>'slug' = 'team-test')
    and not exists (select 1 from jsonb_array_elements(dela_help_list(agm, 'freelancer', '')->'articles') x where x->>'slug' = 'split-test'),
    'a team member sees team articles but not agency money');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_help_list(out, 'freelancer', '')->'articles') x where x->>'slug' in ('split-test', 'team-test')),
    'a freelancer in no agency sees no agency articles');
  perform t_ok(dela_help_list(att, 'freelancer', '')->'articles' @> '[]'::jsonb, 'a side the person does not use returns a list without error');

  r := dela_help_get(att, 'attorney', 'payouts-test');
  perform t_ok(r->>'reason' = 'other_side' and r->>'for' = 'freelancers' and r->>'other_side' = 'freelancer', 'an attorney opening a freelancer article is told who it is for: ' || r::text);
  perform t_ok(dela_help_get(agm, 'freelancer', 'split-test')->>'reason' = 'other_side', 'a team member opening the fee split article is refused');
  perform t_ok(dela_help_get(att, 'attorney', 'no-such-article')->>'reason' = 'not_found', 'an unknown article is not found');
  r := dela_help_get(ago, 'freelancer', 'split-test');
  perform t_ok((r->'article'->>'on_plan')::boolean, 'the agency owner on Business is on the article''s plan');

  -- Drafts never show
  perform dela_admin_help_save(own, 'draft-test', jsonb_build_object('audience', 'everyone', 'title', 'A draft', 'summary', 'Not ready yet.', 'body', 'Words that are not ready for members yet.'), null);
  perform t_ok(dela_help_get(att, 'attorney', 'draft-test')->>'reason' = 'not_found', 'a draft reads as not found');

  -- ---------- 5. An article for a feature that is off: hidden until its switch goes on ----------
  update feature_switches set state = 'off' where key = 'team_assignments';
  perform dela_admin_help_save(own, 'team-work-test', jsonb_build_object('audience', 'attorney', 'title', 'Assign work to your team', 'summary', 'Team work without a gig.',
    'switch_key', 'team_assignments', 'screen', 'teamwork', 'sort', 0, 'body', 'Open an approved SOP and click Assign to your team.'), null);
  r := dela_admin_help_status(own, 'team-work-test', 'publish', 1);
  perform t_ok(r->'state'->>'code' = 'waiting' and r->'state'->>'text' like 'Hidden: waiting on switch %', 'published, but the Team sees it waits on its switch: ' || (r->'state'->>'text'));
  perform t_ok(dela_help_get(att, 'attorney', 'team-work-test')->>'reason' = 'not_found', 'members do not see it while the feature is off');
  update feature_switches set state = 'list' where key = 'team_assignments';
  perform t_ok(dela_help_get(att, 'attorney', 'team-work-test')->>'reason' = 'not_found', 'with the switch on the access list, a member not on the list still does not see it');
  insert into access_list (bd_member_id, channel) values (9904, 'access');
  perform t_ok((dela_help_get(att, 'attorney', 'team-work-test')->>'ok')::boolean, 'a member on the access list sees it the moment the switch is on for them');
  perform t_ok(dela_help_state((select a from help_articles a where slug = 'team-work-test'))->>'code' = 'list', 'the Team sees "Showing to the access list"');
  update feature_switches set state = 'everyone' where key = 'team_assignments';
  perform t_ok(dela_help_for_screen(att, 'attorney', 'teamwork')->'screens'->>'teamwork' = 'team-work-test', 'Learn more on Team work opens its article');
  perform dela_admin_help_save(own, 'links-test', jsonb_build_object('audience', 'attorney', 'title', 'Links test', 'summary', 'Links to two guides.',
    'body', 'See [team work](help:team-work-test) and [the draft](help:draft-test).'), null);
  perform dela_admin_help_status(own, 'links-test', 'publish', 1);
  perform t_ok(dela_help_get(att, 'attorney', 'links-test')->'article'->'links' = '["team-work-test"]'::jsonb, 'an article lists only the links the member may open (not the draft)');
  perform t_ok(dela_help_for_screen(fl, 'freelancer', '')->'screens'->>'earnings' = 'payouts-test'
    and dela_help_for_screen(fl, 'freelancer', '')->'screens'->>'projects' is null, 'a freelancer''s Learn more links point at freelancer articles only');

  -- ---------- 6. Search and Ask Dela AI ----------
  r := dela_help_list(fl, 'freelancer', 'payouts stripe');
  perform t_ok(r->'articles'->0->>'slug' = 'payouts-test', 'searching "payouts stripe" finds Set up payouts first: ' || (r->'articles')::text);
  perform t_ok(jsonb_array_length(dela_help_list(fl, 'freelancer', 'post a new gig')->'articles') = 0 or
    not exists (select 1 from jsonb_array_elements(dela_help_list(fl, 'freelancer', 'post a new gig')->'articles') x where x->>'slug' = 'post-a-gig-test'),
    'a freelancer searching for an attorney article does not find it');
  r := dela_help_for_ai(fl, 'freelancer', 'How do I get my payouts from Stripe?');
  perform t_ok(r->0->>'slug' = 'payouts-test' and r->0->>'body' like 'Open Earnings%', 'Ask Dela AI reads the payouts article for a payout question: ' || r::text);
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_help_for_ai(att, 'attorney', 'How do I set up payouts with Stripe?')) x where x->>'slug' = 'payouts-test'),
    'Ask Dela AI never gives an attorney a freelancer article');
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_help_for_ai(att, 'attorney', 'a draft not ready')) x where x->>'slug' = 'draft-test'), 'or a draft');
  perform t_ok(jsonb_array_length(dela_help_for_ai(att, 'attorney', '')) = 0, 'an empty question reads no articles');

  -- ---------- 7. Was this helpful? ----------
  r := dela_help_feedback(fl, 'freelancer', 'payouts-test', false, 'Where is the button?');
  perform t_ok((r->>'ok')::boolean and not (r->>'already')::boolean, 'a freelancer says it did not help');
  perform t_ok((dela_help_feedback(fl, 'freelancer', 'payouts-test', true, '')->>'already')::boolean, 'a second answer for the same version is kept as the first');
  perform t_ok((dela_help_get(fl, 'freelancer', 'payouts-test')->'article'->>'answered')::boolean, 'the article knows the member answered');
  perform t_ok(dela_help_feedback(att, 'attorney', 'payouts-test', true, '')->>'reason' = 'not_found', 'an attorney cannot answer for a freelancer article');
  begin
    update help_feedback set helpful = true where person_id = fl;
    perform t_ok(false, 'feedback cannot be changed');
  exception when others then perform t_ok(sqlerrm like '%append-only%', 'feedback is append-only'); end;

  -- ---------- 8. The Team's list, versions and restore ----------
  r := dela_admin_help_list(fin);
  perform t_ok((r->>'ok')::boolean and jsonb_array_length(r->'articles') >= 7, 'finance staff can read the list');
  perform t_ok(exists (select 1 from jsonb_array_elements(r->'articles') x where x->>'slug' = 'payouts-test' and (x->>'not_helpful')::int = 1), 'the list counts the answers');
  perform t_ok(exists (select 1 from jsonb_array_elements(r->'notes') x where x->>'note' = 'Where is the button?'), 'and shows the notes');
  v := (dela_admin_help_get(own, 'payouts-test')->'article'->>'version')::int;
  perform dela_admin_help_save(own, 'payouts-test', jsonb_build_object('audience', 'freelancer', 'title', 'Set up payouts (new words)', 'summary', 'Get paid through Stripe.', 'screen', 'earnings',
    'body', 'New words that turned out wrong.'), v);
  perform t_ok(dela_help_get(fl, 'freelancer', 'payouts-test')->'article'->>'title' = 'Set up payouts (new words)', 'a saved change shows to members at once, with no release');
  perform t_ok(not (dela_help_get(fl, 'freelancer', 'payouts-test')->'article'->>'answered')::boolean, 'a new version can be answered again');
  r := dela_admin_help_restore(own, 'payouts-test', 1, v + 1);
  perform t_ok((r->>'ok')::boolean, 'the owner restores version 1: ' || r::text);
  perform t_ok(dela_help_get(fl, 'freelancer', 'payouts-test')->'article'->>'title' = 'Set up payouts', 'version 1''s words are back');
  perform t_ok(jsonb_array_length(dela_admin_help_get(own, 'payouts-test')->'versions') >= 4, 'every step is kept as a version');
  begin
    update help_article_versions set snapshot = '{}'::jsonb where slug = 'payouts-test';
    perform t_ok(false, 'versions cannot be changed');
  exception when others then perform t_ok(sqlerrm like '%append-only%', 'versions are append-only'); end;
  r := dela_admin_help_status(own, 'payouts-test', 'unpublish', (select version from help_articles where slug = 'payouts-test'));
  perform t_ok(r->'state'->>'code' = 'draft' and dela_help_get(fl, 'freelancer', 'payouts-test')->>'reason' = 'not_found', 'taking an article down hides it at once');

  -- An article not checked for months is listed for a look
  update help_articles set last_checked = current_date - 400 where slug = 'fees-test';
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_admin_help_list(own)->'attention') x where x->>'slug' = 'fees-test'), 'an article not checked for 6 months needs a look');
  r := dela_admin_help_status(own, 'fees-test', 'checked', (select version from help_articles where slug = 'fees-test'));
  perform t_ok(not exists (select 1 from jsonb_array_elements(dela_admin_help_list(own)->'attention') x where x->>'slug' = 'fees-test'), 'marking it checked clears that');

  -- The member preview for the Team
  perform t_ok(exists (select 1 from jsonb_array_elements(dela_admin_help_preview(sup, 9907, 'freelancer')->'articles') x where x->>'slug' = 'team-test'), 'the Team can preview what a member sees');
  begin
    perform dela_admin_help_preview(att, 9905, 'freelancer');
    perform t_ok(false, 'a member may not preview another member');
  exception when others then perform t_ok(sqlerrm = 'forbidden', 'a member cannot preview'); end;

  -- Clean up what other tests may count
  update feature_switches set state = 'off' where key = 'help_center';
  update feature_switches set state = st_ta where key = 'team_assignments';
  update feature_switches set state = st_ag where key = 'agency_team';
  delete from access_list where bd_member_id = 9904;
  update staff_roles set revoked_at = now() where person_id in (own, sup, fin);
  -- The browser suites share this database and look for "the" agency, so the test agency goes
  delete from org_members where org_id = ag;
  delete from organizations where id = ag;
end $$;
select 'help center tests passed';
