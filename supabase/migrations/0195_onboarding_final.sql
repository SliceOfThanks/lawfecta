-- Onboarding, final pass (2026-11-30): what the code review and the three live reviews found that needs the database.
-- Additive: one setting, one new function, and dela_ensure_side keeps its arguments and its answer.

-- How long "Write my first document" waits for DELA to finish reading the firm's tools' help pages, so the steps can
-- name the real menus. The readings run from the once-a-minute worker, so a minute covers the first of them.
insert into settings (key, value, label, section, unit, status, source, note) values
  ('onboarding.read_wait_seconds', '60'::jsonb, 'Longest wait for the tools'' help pages before the first document is written', 'Onboarding', 'seconds', 'O', 'Claude 2026-11-30',
    'On screen 4 of the attorney''s guided path. After this long DELA writes the document with what it has.')
on conflict (key) do nothing;

-- The name a member types in "Get started" becomes their name in DELA when the website gave none, so the round button
-- at the top shows their initials and not the first letter of their email. A name from the website is never replaced.
create or replace function dela_name_from_profile(p_person uuid, p_first text, p_last text) returns boolean language plpgsql set search_path = public, extensions, pg_temp as $$
declare v_name text := left(btrim(coalesce(btrim(p_first), '') || ' ' || coalesce(btrim(p_last), '')), 200); n int;
begin
  if v_name = '' then return false; end if;
  update people set display_name = v_name, updated_at = now() where id = p_person and coalesce(btrim(display_name), '') = '';
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function dela_name_from_profile(uuid, text, text) from public, anon, authenticated;

-- A freelancer whose own organization became an agency got a second, empty organization at the next sign-in, because
-- the sign-in looked for one of the kind 'freelancer_personal' and found none. The side's own organization is used.
do $$
declare v_src text; v_new text;
begin
  select pg_get_functiondef('dela_ensure_side(uuid,text,text,text)'::regprocedure) into v_src;
  if position('from side_profiles where person_id = p_person and side = p_side' in v_src) > 0 then return; end if;
  v_new := replace(v_src, $a$  select id into v_org from organizations where owner_person_id = p_person and kind = v_kind;$a$,
    $b$  select org_id into v_org from side_profiles where person_id = p_person and side = p_side;
  if v_org is null then select id into v_org from organizations where owner_person_id = p_person and kind = v_kind; end if;$b$);
  if v_new = v_src then raise exception 'dela_ensure_side changed; update 0195'; end if;
  execute v_new;
end $$;
