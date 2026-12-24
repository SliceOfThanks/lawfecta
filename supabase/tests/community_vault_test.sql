-- Step 147 tests (docs/briefs/step-147-community-vault.md): the Member Vault. Two vaults that never mix, the source
-- a member gets only after their side was checked, the rules an address is held to, the website page behind its own
-- setting, the Team's page and the audit record. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

do $$
declare att uuid; fl uuid; duo uuid; team uuid; rev uuid; r jsonb; v_err text; n0 bigint; a jsonb;
  A_URL constant text := 'https://app.baseline.is/embed/attorney-vault?key=abc123';
  F_URL constant text := 'https://baseline.is/embed/freelancer-vault';
begin
  insert into people (bd_member_id, display_name, email) values (99471, 'Ann Able', 'ann1471@login.invalid') returning id into att;
  insert into people (bd_member_id, display_name, email) values (99472, 'Fay Field', 'fay1471@login.invalid') returning id into fl;
  insert into people (bd_member_id, display_name, email) values (99473, 'Bo Both', 'bo1471@login.invalid') returning id into duo;
  insert into people (bd_member_id, display_name, email) values (99474, 'Tess Team', 'tess1471@login.invalid') returning id into team;
  insert into people (bd_member_id, display_name, email) values (99475, 'Rex Reviewer', 'rex1471@login.invalid') returning id into rev;
  perform dela_ensure_side(att, 'attorney', 'att_free', 'staff_grant');
  perform dela_ensure_side(fl, 'freelancer', 'fl_free', 'staff_grant');
  perform dela_ensure_side(duo, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(duo, 'freelancer', 'fl_pro', 'staff_grant');
  perform dela_ensure_side(team, 'attorney', 'att_pro', 'staff_grant');
  perform dela_ensure_side(rev, 'attorney', 'att_pro', 'staff_grant');
  insert into staff_roles (person_id, role) values (team, 'support'), (rev, 'reviewer');
  update feature_switches set state = 'everyone' where key in ('community', 'community_hub');

  -- What the migration left: the switch off, the settings, two empty vaults that are off
  perform t_ok((select state from feature_switches where key = 'community_vault') = 'off', 'the switch community_vault starts off');
  -- Fix (Stacey 2026-12-24): the vaults are on beacon.by, so that is the starting host list (migration 0810)
  perform t_ok(dela_vault_host_ok('beacon.by') and not dela_vault_host_ok('baseline.is'), 'beacon.by is allowed from the start and the earlier host is not');
  perform t_ok(dela_vault_url_host('https://beacon.by/library/view/0fd61ab57a3a6bf2') = 'beacon.by', 'a Beacon library address is a plain https address');
  perform t_ok((select value from settings where key = 'community.vault_hosts') = '["beacon.by", "*.beacon.by"]'::jsonb and (select value from settings where key = 'community.vault_site_page') = 'false'::jsonb
    and (select value from settings where key = 'community.vault_height_px') = '900'::jsonb and (select value from settings where key = 'community.vault_wait_seconds') = '12'::jsonb, 'the four settings have their starting values');
  update settings set value = '["baseline.is", "*.baseline.is"]'::jsonb where key = 'community.vault_hosts'; -- the stand-in host the rest of this test uses
  perform t_ok((select count(*) from community_vaults) = 2 and not exists (select 1 from community_vaults where enabled or embed_url <> '' or site_path <> '' or source_type <> 'baseline'), 'two vaults, both off and empty');
  perform t_ok((select relrowsecurity from pg_class where relname = 'community_vaults') and not exists (select 1 from pg_policies where tablename = 'community_vaults'), 'the table has row security and no policy');

  -- The switch off: nothing is told, not even to the Team
  perform t_ok(dela_vault_get(att, 'attorney', '') = '{"ok": true, "on": false}'::jsonb and dela_vault_get(team, 'attorney', 'freelancer') = '{"ok": true, "on": false}'::jsonb, 'with the switch off the vault says only that it is off');
  update feature_switches set state = 'everyone' where key = 'community_vault';
  update feature_switches set state = 'off' where key = 'community_hub';
  perform t_ok(dela_vault_get(att, 'attorney', '') = '{"ok": true, "on": false}'::jsonb, 'and it needs the new Community on as well');
  update feature_switches set state = 'everyone' where key = 'community_hub';

  -- No source yet: "coming soon" for everyone, the Team included
  r := dela_vault_get(att, 'attorney', '');
  perform t_ok((r->>'on')::boolean and r->>'audience' = 'attorney' and r->>'state' = 'soon' and r->'source' = 'null'::jsonb and not (r->>'live')::boolean, 'a vault with no source is "soon" and sends no source: ' || r::text);
  perform t_ok((r->>'height_px')::int = 900 and (r->>'wait_seconds')::int = 12, 'the height and the wait come from settings');
  perform t_ok(dela_vault_get(team, 'attorney', 'freelancer')->>'state' = 'soon', 'the Team sees "soon" too while there is nothing to show');

  -- The rules an address is held to
  perform t_ok(dela_vault_url_host('https://app.baseline.is/embed/x?y=1#z') = 'app.baseline.is' and dela_vault_url_host('https://baseline.is') = 'baseline.is', 'a plain https address gives its host');
  perform t_ok(dela_vault_url_host('http://baseline.is/x') = '' and dela_vault_url_host('javascript:alert(1)') = '' and dela_vault_url_host('data:text/html,<script>1</script>') = ''
    and dela_vault_url_host('//baseline.is/x') = '' and dela_vault_url_host('https://baseline.is:8443/x') = '' and dela_vault_url_host('https://user:pw@baseline.is/x') = ''
    and dela_vault_url_host('https://baseline.is@evil.example/x') = '' and dela_vault_url_host('https://baseline.is/x"><script>') = '' and dela_vault_url_host('https://baseline.is/a b') = ''
    and dela_vault_url_host(E'https://baseline.is/a\nb') = '' and dela_vault_url_host('https://baseline.is/a\b') = '' and dela_vault_url_host('https://BASELINE.is/x') = ''
    and dela_vault_url_host('https://baseline.is/' || repeat('a', 600)) = '' and dela_vault_url_host(null) = '', 'http, javascript:, data:, a port, a name in front, quotes, spaces, a backslash and an overlong address give none');
  perform t_ok(dela_vault_host_ok('baseline.is') and dela_vault_host_ok('app.baseline.is') and dela_vault_host_ok('a.b.baseline.is'), 'the host itself and the hosts under it are on the list');
  perform t_ok(not dela_vault_host_ok('evilbaseline.is') and not dela_vault_host_ok('baseline.is.evil.example') and not dela_vault_host_ok('example.com') and not dela_vault_host_ok('.baseline.is')
    and not dela_vault_host_ok('') and not dela_vault_host_ok(null), 'a look-alike host, a host that only starts with the name and an empty one are not');
  perform t_ok(dela_vault_path_ok('/member-vault-attorneys') and dela_vault_path_ok('/vault/attorneys_2.html') and not dela_vault_path_ok('member-vault') and not dela_vault_path_ok('//evil.example/x')
    and not dela_vault_path_ok('/a/../b') and not dela_vault_path_ok('/a?x=1') and not dela_vault_path_ok('/a b') and not dela_vault_path_ok('https://www.lawfecta.co/a') and not dela_vault_path_ok('/')
    and not dela_vault_path_ok('/a\b') and not dela_vault_path_ok('/a"b') and not dela_vault_path_ok(''), 'a website page is a plain path: no host, no "..", no "?", no space');

  -- Members and the wrong Team role cannot use the Team's functions
  begin perform dela_admin_vaults(att); perform t_ok(false, 'a member read the admin page');
  exception when others then get stacked diagnostics v_err = message_text; perform t_ok(v_err = 'forbidden', 'a member cannot read the admin page'); end;
  begin perform dela_admin_vault_save(fl, jsonb_build_object('audience', 'freelancer', 'embed_url', F_URL)); perform t_ok(false, 'a member saved a vault');
  exception when others then get stacked diagnostics v_err = message_text; perform t_ok(v_err = 'forbidden', 'a member cannot change a vault'); end;
  begin perform dela_admin_vault_save(rev, jsonb_build_object('audience', 'freelancer', 'embed_url', F_URL)); perform t_ok(false, 'a reviewer saved a vault');
  exception when others then get stacked diagnostics v_err = message_text; perform t_ok(v_err = 'forbidden', 'a Team member who only reviews can read the page but not change a vault'); end;
  perform t_ok((dela_admin_vaults(rev)->>'ok')::boolean, 'and does read it');
  perform t_ok(not exists (select 1 from community_vaults where embed_url <> ''), 'nothing was saved by them');

  -- Saving: what is refused
  select count(*) into n0 from audit_log where action = 'community_vault_saved';
  perform t_ok(dela_admin_vault_save(team, jsonb_build_object('audience', 'agency', 'embed_url', A_URL))->>'reason' = 'not_found', 'there is no third vault');
  r := dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'embed_url', 'https://evil.example/embed/x'));
  perform t_ok(r->>'reason' = 'host_not_allowed' and r->>'host' = 'evil.example', 'a host that is not on the list is refused, and the answer names it');
  perform t_ok(dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'embed_url', 'javascript:alert(document.cookie)'))->>'reason' = 'bad_address'
    and dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'embed_url', 'http://baseline.is/embed/x'))->>'reason' = 'bad_address'
    and dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'embed_url', '<script src="https://baseline.is/x.js"></script>'))->>'reason' = 'bad_address', 'javascript:, http and raw code are refused');
  perform t_ok(dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'embed_url', 'https://baseline.is/x.js', 'embed_kind', 'script', 'embed_data', jsonb_build_object('onload', 'alert(1)')))->>'reason' = 'bad_address'
    and dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'embed_url', 'https://baseline.is/x.js', 'embed_kind', 'script', 'embed_data', jsonb_build_object('data-id', '"><img src=x onerror=1>')))->>'reason' = 'bad_address',
    'a script embed keeps only data- names with plain values');
  perform t_ok(dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'enabled', true))->>'reason' = 'no_source', 'a vault with no source cannot be turned on');
  perform t_ok(dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'enabled', 'yes'))->>'reason' = 'bad_request', 'on or off is a yes or no, nothing else');
  perform t_ok(dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'site_path', 'https://evil.example/page'))->>'reason' = 'bad_path'
    and dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'site_path', '//evil.example/page'))->>'reason' = 'bad_path', 'a website page with a host in it is refused');
  perform t_ok(dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'source_type', 'site_page'))->>'reason' = 'site_page_off', 'the website page source is refused while its setting is off');
  perform t_ok(dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'source_type', 'anything'))->>'reason' = 'bad_request', 'and there are only two kinds of source');
  perform t_ok((select count(*) from audit_log where action = 'community_vault_saved') = n0 and not exists (select 1 from community_vaults where enabled or embed_url <> '' or site_path <> ''), 'a refused change saves nothing and writes no audit line');

  -- Saving a source: kept, in the audit record without what follows "?", and shown to the Team before members
  r := dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'embed_url', A_URL, 'embed_kind', 'frame'));
  perform t_ok((r->>'ok')::boolean and r->'changed' = '["embed"]'::jsonb and (r->>'ready')::boolean, 'the attorney vault takes its address: ' || r::text);
  select detail into a from audit_log where action = 'community_vault_saved' and object_id = 'attorney' order by id desc limit 1;
  perform t_ok(a->'embed'->>'to' = 'https://app.baseline.is/embed/attorney-vault' and a->'embed'->>'from' = '' and position('abc123' in a::text) = 0 and (select actor_id from audit_log where action = 'community_vault_saved' order by id desc limit 1) = team,
    'the audit record names who and the address, cut at "?": ' || a::text);
  perform t_ok((dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'embed_url', A_URL, 'embed_kind', 'frame'))->'changed') = '[]'::jsonb
    and (select count(*) from audit_log where action = 'community_vault_saved') = n0 + 1, 'saving the same again changes nothing and writes no second line');
  r := dela_vault_get(att, 'attorney', '');
  perform t_ok(r->>'state' = 'soon' and r->'source' = 'null'::jsonb, 'a source that is not turned on is not sent to a member: ' || r::text);
  r := dela_vault_get(team, 'attorney', '');
  perform t_ok(r->>'state' = 'ready' and r->'source'->>'url' = A_URL and not (r->>'live')::boolean and (r->>'team')::boolean, 'the Team sees it first, marked as not live');
  r := dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'enabled', true));
  perform t_ok((r->>'ok')::boolean and r->'changed' = '["enabled"]'::jsonb, 'the attorney vault is turned on');
  perform dela_admin_vault_save(team, jsonb_build_object('audience', 'freelancer', 'embed_url', F_URL, 'enabled', true));

  -- Two vaults that never mix
  r := dela_vault_get(att, 'attorney', '');
  perform t_ok(r->>'state' = 'ready' and r->>'audience' = 'attorney' and r->'source'->>'url' = A_URL and r->'source'->>'type' = 'baseline' and r->'source'->>'kind' = 'frame' and (r->>'live')::boolean and position(F_URL in r::text) = 0,
    'an attorney gets the attorney vault and nothing of the other: ' || r::text);
  r := dela_vault_get(fl, 'freelancer', '');
  perform t_ok(r->>'state' = 'ready' and r->>'audience' = 'freelancer' and r->'source'->>'url' = F_URL and position('attorney-vault' in r::text) = 0, 'a freelancer gets the freelancer vault and nothing of the other');
  perform t_ok(dela_vault_get(fl, 'freelancer', 'attorney') = '{"ok": false, "reason": "not_found"}'::jsonb, 'a freelancer who asks for the attorney vault gets "not found"');
  perform t_ok(dela_vault_get(att, 'attorney', 'freelancer') = '{"ok": false, "reason": "not_found"}'::jsonb, 'an attorney who asks for the freelancer vault gets "not found"');
  perform t_ok(dela_vault_get(fl, 'attorney', '') = '{"ok": false, "reason": "not_found"}'::jsonb and dela_vault_get(att, 'freelancer', '') = '{"ok": false, "reason": "not_found"}'::jsonb,
    'a member with no workspace on the other side gets nothing by naming that side');
  perform t_ok(dela_vault_get(att, 'attorney', 'attorney')->>'audience' = 'attorney' and dela_vault_get(att, 'attorney', 'nonsense')->>'reason' = 'not_found', 'asking for your own vault by name is fine, a made-up name is not');
  perform t_ok(dela_vault_get(duo, 'attorney', '')->'source'->>'url' = A_URL and dela_vault_get(duo, 'freelancer', '')->'source'->>'url' = F_URL
    and dela_vault_get(duo, 'attorney', 'freelancer')->>'reason' = 'not_found', 'a member with both workspaces sees the vault of the one they are in, and cannot name the other');
  perform t_ok(dela_vault_get(team, 'attorney', 'freelancer')->'source'->>'url' = F_URL and dela_vault_get(team, 'attorney', 'freelancer')->>'audience' = 'freelancer'
    and dela_vault_get(team, 'attorney', '')->'source'->>'url' = A_URL, 'the Team can look at both');
  update side_profiles set status = 'closed' where person_id = fl and side = 'freelancer';
  perform t_ok(dela_vault_get(fl, 'freelancer', '')->>'reason' = 'not_found', 'a closed workspace opens no vault');
  update side_profiles set status = 'active' where person_id = fl and side = 'freelancer';

  -- A vault that is on keeps a source that works
  perform t_ok(dela_admin_vault_save(team, jsonb_build_object('audience', 'freelancer', 'embed_url', ''))->>'reason' = 'no_source', 'the address cannot be taken from a vault that is on');
  perform t_ok((dela_admin_vault_save(team, jsonb_build_object('audience', 'freelancer', 'enabled', false))->>'ok')::boolean, 'the freelancer vault is turned off');
  perform t_ok(dela_vault_get(fl, 'freelancer', '')->>'state' = 'soon' and dela_vault_get(fl, 'freelancer', '')->'source' = 'null'::jsonb, 'turned off, members see "soon" again and get no source');
  perform dela_admin_vault_save(team, jsonb_build_object('audience', 'freelancer', 'enabled', true));

  -- A host taken off the list stops a saved source at once
  update settings set value = '["example.org"]'::jsonb where key = 'community.vault_hosts';
  r := dela_vault_get(att, 'attorney', '');
  perform t_ok(r->>'state' = 'soon' and r->'source' = 'null'::jsonb, 'with the host off the list the saved address is no longer sent: ' || r::text);
  perform t_ok(not (dela_admin_vaults(team)->'vaults'->0->>'embed_host_ok')::boolean and not (dela_admin_vaults(team)->'vaults'->0->>'shown')::boolean, 'and the admin page says so');
  update settings set value = '"baseline.is"'::jsonb where key = 'community.vault_hosts';
  perform t_ok(dela_vault_hosts() = '{}' and dela_vault_get(att, 'attorney', '')->>'state' = 'soon', 'a setting that is not a list allows no host');
  update settings set value = '["baseline.is", "*.baseline.is", "not a host", "*", "*.", "https://x.example"]'::jsonb where key = 'community.vault_hosts';
  perform t_ok(dela_vault_hosts() = array['baseline.is', '*.baseline.is'] and dela_vault_get(att, 'attorney', '')->>'state' = 'ready', 'entries that are no host names are ignored');
  update settings set value = '["baseline.is", "*.baseline.is"]'::jsonb where key = 'community.vault_hosts';

  -- A script embed: the address and its data- values
  r := dela_admin_vault_save(team, jsonb_build_object('audience', 'freelancer', 'embed_url', 'https://cdn.baseline.is/embed.js', 'embed_kind', 'script', 'embed_data', jsonb_build_object('data-guide', 'fl-vault_1')));
  perform t_ok((r->>'ok')::boolean, 'a script embed is taken: ' || r::text);
  r := dela_vault_get(fl, 'freelancer', '');
  perform t_ok(r->'source'->>'kind' = 'script' and r->'source'->'data' = '{"data-guide": "fl-vault_1"}'::jsonb, 'and sent as a script with its data values');
  perform dela_admin_vault_save(team, jsonb_build_object('audience', 'freelancer', 'embed_url', F_URL, 'embed_kind', 'frame'));
  perform t_ok((select embed_data from community_vaults where audience = 'freelancer') = '{}'::jsonb, 'back to a frame, the data values are dropped');

  -- The later source: a page of the website, behind its own setting
  perform t_ok((dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'site_path', '/member-vault-attorneys'))->>'ok')::boolean, 'the page path can be kept ready while the setting is off');
  perform t_ok(dela_vault_get(att, 'attorney', '')->'source'->>'url' = A_URL, 'and the vault still shows Baseline');
  update settings set value = 'true'::jsonb where key = 'community.vault_site_page';
  r := dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'source_type', 'site_page'));
  perform t_ok((r->>'ok')::boolean and r->'changed' = '["source_type"]'::jsonb, 'with the setting on the Team moves the vault to the website page');
  r := dela_vault_get(att, 'attorney', '');
  perform t_ok(r->'source'->>'type' = 'site_page' and r->'source'->>'url' = 'https://www.lawfecta.co/member-vault-attorneys' and r->'source'->>'kind' = 'frame' and position('baseline' in r::text) = 0,
    'the member gets the page on the website''s own host, and no Baseline address: ' || r::text);
  perform t_ok((select embed_url from community_vaults where audience = 'attorney') = A_URL, 'the Baseline address is kept for the way back');
  perform t_ok(dela_vault_get(fl, 'freelancer', '')->'source'->>'type' = 'baseline', 'the other vault is not touched');
  perform t_ok(dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'site_path', ''))->>'reason' = 'no_source', 'the page cannot be taken from a vault that is on and uses it');
  select detail into a from audit_log where action = 'community_vault_saved' and object_id = 'attorney' order by id desc limit 1;
  perform t_ok(a->'source_type' = '{"from": "baseline", "to": "site_page"}'::jsonb, 'the move is in the audit record');
  update settings set value = '"http://www.lawfecta.co"'::jsonb where key = 'site.url';
  perform t_ok(dela_vault_get(att, 'attorney', '')->>'state' = 'soon', 'a website address that is not https shows no page');
  update settings set value = '"https://www.lawfecta.co/"'::jsonb where key = 'site.url';
  perform t_ok(dela_vault_get(att, 'attorney', '')->'source'->>'url' = 'https://www.lawfecta.co/member-vault-attorneys', 'a slash at the end of the website address does no harm');
  update settings set value = 'false'::jsonb where key = 'community.vault_site_page';
  r := dela_vault_get(att, 'attorney', '');
  perform t_ok(r->>'state' = 'soon' and r->'source' = 'null'::jsonb, 'the setting turned off stops the page at once: members see "soon"');
  perform t_ok((dela_admin_vault_save(team, jsonb_build_object('audience', 'attorney', 'source_type', 'baseline'))->>'ok')::boolean, 'the Team moves the vault back to Baseline with one change');
  perform t_ok(dela_vault_get(att, 'attorney', '')->'source'->>'url' = A_URL, 'and members see Baseline again');

  -- The admin page's answer
  r := dela_admin_vaults(team);
  perform t_ok(jsonb_array_length(r->'vaults') = 2 and r->'vaults'->0->>'audience' = 'attorney' and r->'vaults'->1->>'audience' = 'freelancer' and r->'hosts' = '["baseline.is", "*.baseline.is"]'::jsonb
    and not (r->>'site_page_on')::boolean and r->>'site_host' = 'www.lawfecta.co' and r->>'switch' = 'everyone', 'the admin page gets both vaults, the hosts, the website and the switch: ' || (r - 'vaults')::text);
  perform t_ok((r->'vaults'->0->>'shown')::boolean and r->'vaults'->0->>'embed_url' = A_URL and r->'vaults'->0->>'site_path' = '/member-vault-attorneys' and r->'vaults'->0->>'updated_by' = 'Tess Team', 'each with its state, both sources and who changed it last');
end $$;

rollback;
\echo community_vault_test.sql passed
