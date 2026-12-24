-- Step 151 (docs/briefs/step-151-license-form-and-bar-link.md, Stacey 2026-12-24): an attorney may paste the link to
-- their own page on the state bar's website when they add a license ("CA has public links"). The link is optional and
-- saves the Lawfecta Team the lookup. It is never proof that the license belongs to the member: the email check or the
-- video call still does that. The link is only stored and shown; the server never opens it.
-- Behind the switch license_bar_link. Additive: one switch, one setting, one column, two new functions, and three
-- functions that gain lines. Nothing is removed or renamed.

insert into feature_switches (key, label, gate) values
  ('license_bar_link', 'Bar license: an attorney can paste the link to their state bar profile (step 151)', 'Stacey asked for it 2026-12-24; the step 151 check file')
on conflict (key) do nothing;

insert into settings (key, value, label, section, unit, status, source, note) values
  ('verify.link_changes_per_day', '10'::jsonb, 'Bar license: how many times a day an attorney can change the state bar link on one license', 'Profiles and verification', 'changes', 'R',
   'Step 151 brief (suggested by Claude, the same number as licenses added in a day)', 'Each change is written to the license history the Lawfecta Team reads.')
on conflict (key) do nothing;

alter table licenses add column if not exists profile_url text not null default '';
do $mig$ begin
  if not exists (select 1 from pg_constraint where conname = 'licenses_profile_url_len') then
    alter table licenses add constraint licenses_profile_url_len check (length(profile_url) <= 500);
  end if;
end $mig$;

-- The link as it is kept: '' for none, null for one that is refused. A link with no "https://" in front gets it.
-- Kept: http and https links to a named website. Refused: any other kind of link, a link with a sign-in inside it,
-- a bare number address, a name with no dot, spaces, quotes and angle brackets, and anything over 500 letters.
create or replace function dela_bar_link(p text) returns text language plpgsql immutable set search_path = public, extensions, pg_temp as $$
declare v text := btrim(coalesce(p, '')); m text[]; v_host text;
begin
  if v = '' then return ''; end if;
  if v !~* '^[a-z][a-z0-9+.-]*://' then v := 'https://' || v; end if;
  if length(v) > 500 or v ~ '[[:space:]<>"''`\\]' then return null; end if;
  m := regexp_match(v, '^(https?)://([^/?#]+)(.*)$', 'i');
  if m is null then return null; end if;
  v_host := lower(m[2]);
  if v_host !~ '^([a-z0-9]([a-z0-9-]*[a-z0-9])?[.])+[a-z]{2,}(:[0-9]{1,5})?$' then return null; end if;
  return lower(m[1]) || '://' || v_host || m[3];
end $$;

-- The website name of a kept link, for the Lawfecta Team to read before they click
create or replace function dela_bar_link_host(p text) returns text language sql immutable set search_path = public, extensions, pg_temp as $$
  select coalesce(regexp_replace(substring(coalesce(p, '') from '^https?://([^/?#]+)'), ':[0-9]+$', ''), '');
$$;

-- An attorney adds, changes or clears the link on a license that is still being checked. The same link again changes
-- nothing and writes nothing. Each change is one line in the license history.
create or replace function dela_license_link(p_person uuid, p_license uuid, p_url text) returns jsonb language plpgsql set search_path = public, extensions, pg_temp as $$
declare l licenses; v_why text := dela_profile_editable(p_person, 'attorney'); v_link text := dela_bar_link(p_url);
begin
  if v_why <> '' then return jsonb_build_object('ok', false, 'reason', v_why); end if;
  if not dela_switch_on('license_bar_link', p_person) then return jsonb_build_object('ok', false, 'reason', 'not_available'); end if;
  select * into l from licenses where id = p_license and person_id = p_person for update;
  if l.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if l.status not in ('pending', 'needs_more') then return jsonb_build_object('ok', false, 'reason', 'not_now'); end if;
  if v_link is null then return jsonb_build_object('ok', false, 'reason', 'bad_profile_link'); end if;
  if v_link = l.profile_url then return jsonb_build_object('ok', true, 'duplicate', true, 'profile_url', l.profile_url); end if;
  if (select count(*) from verification_events e where e.subject_id = l.id and e.action in ('link_set', 'link_removed') and e.at > now() - interval '1 day')
     >= dela_int_setting('verify.link_changes_per_day', 10) then return jsonb_build_object('ok', false, 'reason', 'too_many'); end if;
  update licenses set profile_url = v_link, updated_at = now() where id = l.id;
  perform dela_verify_event('license', l.id, p_person, 'member', p_person, case when v_link = '' then 'link_removed' else 'link_set' end,
    jsonb_build_object('host', dela_bar_link_host(v_link)));
  return jsonb_build_object('ok', true, 'duplicate', false, 'profile_url', v_link);
end $$;

do $$ declare f text; begin
  foreach f in array array['dela_bar_link(text)', 'dela_bar_link_host(text)', 'dela_license_link(uuid, uuid, text)'] loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated';
    execute 'grant execute on function ' || f || ' to service_role';
  end loop;
end $$;

-- ---------- Three functions gain lines (the way migration 0099 changes a function: read it, replace, stop if nothing changed) ----------
do $mig$
declare v_def text; v_new text;
begin
  -- Adding a license takes the link. With the switch off the link is left out, never refused.
  v_def := pg_get_functiondef('dela_license_add(uuid, jsonb)'::regprocedure);
  if position('profile_url' in v_def) = 0 then
    v_new := replace(v_def, $r$v_dup uuid; v_id uuid := gen_random_uuid();$r$, $r$v_dup uuid; v_id uuid := gen_random_uuid(); v_link text;$r$);
    if v_new = v_def then raise exception 'dela_license_add: the declare line was not found'; end if;
    v_def := v_new;
    v_new := replace(v_def, $r$  if v_method not in ('email', 'video') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;$r$,
      $r$  if v_method not in ('email', 'video') then return jsonb_build_object('ok', false, 'reason', 'bad_request'); end if;
  v_link := case when dela_switch_on('license_bar_link', p_person) then dela_bar_link(p->>'profile_url') else '' end;
  if v_link is null then return jsonb_build_object('ok', false, 'reason', 'bad_profile_link'); end if;$r$);
    if v_new = v_def then raise exception 'dela_license_add: the method line was not found'; end if;
    v_def := v_new;
    v_new := replace(v_def, $r$method, duplicate_of, video_requested_at)$r$, $r$method, duplicate_of, video_requested_at, profile_url)$r$);
    if v_new = v_def then raise exception 'dela_license_add: the insert columns were not found'; end if;
    v_def := v_new;
    v_new := replace(v_def, $r$    case when v_method = 'video' then now() end)
  returning * into l;$r$, $r$    case when v_method = 'video' then now() end, v_link)
  returning * into l;$r$);
    if v_new = v_def then raise exception 'dela_license_add: the insert values were not found'; end if;
    v_def := v_new;
    v_new := replace(v_def, $r$'duplicate', v_dup is not null,$r$, $r$'duplicate', v_dup is not null, 'bar_link', v_link <> '',$r$);
    if v_new = v_def then raise exception 'dela_license_add: the history line was not found'; end if;
    execute v_new;
  end if;

  -- The member's own profile: each license carries its link, and the settings say whether the box is shown
  v_def := pg_get_functiondef('dela_profile_get'::regproc);
  if position('profile_url' in v_def) = 0 then
    v_new := replace(v_def, $r$'region', l.region, 'bar_number', l.bar_number,$r$, $r$'region', l.region, 'bar_number', l.bar_number, 'profile_url', l.profile_url,$r$);
    if v_new = v_def then raise exception 'dela_profile_get: the license line was not found'; end if;
    v_def := v_new;
    v_new := replace(v_def, $r$      'verification_on', dela_switch_on(case when p_side = 'attorney' then 'attorney_verification' else 'freelancer_verification' end, p_person),$r$,
      $r$      'verification_on', dela_switch_on(case when p_side = 'attorney' then 'attorney_verification' else 'freelancer_verification' end, p_person),
      'bar_link_on', p_side = 'attorney' and dela_switch_on('license_bar_link', p_person),$r$);
    if v_new = v_def then raise exception 'dela_profile_get: the settings line was not found'; end if;
    execute v_new;
  end if;

  -- The Lawfecta Team's list of licenses to check: the link and its website name
  v_def := pg_get_functiondef('dela_admin_verify'::regproc);
  if position('profile_url' in v_def) = 0 then
    v_new := replace(v_def, $r$'bar_number', l.bar_number, 'name_on_record', l.name_on_record,$r$,
      $r$'bar_number', l.bar_number, 'profile_url', l.profile_url, 'profile_host', dela_bar_link_host(l.profile_url), 'name_on_record', l.name_on_record,$r$);
    if v_new = v_def then raise exception 'dela_admin_verify: the license line was not found'; end if;
    execute v_new;
  end if;
end $mig$;
