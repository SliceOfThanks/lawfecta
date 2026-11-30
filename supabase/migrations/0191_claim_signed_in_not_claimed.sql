-- Step 101 fix (ChatGPT check 101, 2026-11-30): a member on a claim plan who signs in on the website gets a DELA person
-- with no workspace. The claim functions read any person as "already claimed", so 710 and 711 could no longer be
-- claimed after signing in once. Claimed now means a claim was made, or the person has a workspace (a side). The
-- claim uses the person the sign-in made. Additive: one function, and the claim functions patched in place.

create or replace function dela_claim_taken(p_bd bigint) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select exists (select 1 from claims where bd_member_id = p_bd)
      or exists (select 1 from people p join side_profiles s on s.person_id = p.id where p.bd_member_id = p_bd)
$$;
revoke all on function dela_claim_taken(bigint) from public, anon, authenticated;

create or replace function dela_claim_patch(p_sig text, p_pairs text[]) returns void language plpgsql as $$
declare v text; v_new text; i int;
begin
  v := pg_get_functiondef(p_sig::regprocedure);
  v_new := v;
  for i in 1 .. array_length(p_pairs, 1) / 2 loop
    if position(p_pairs[2 * i - 1] in v_new) = 0 then raise exception 'dela_claim_patch: % does not hold %', p_sig, p_pairs[2 * i - 1]; end if;
    v_new := replace(v_new, p_pairs[2 * i - 1], p_pairs[2 * i]);
  end loop;
  execute v_new;
end $$;

select dela_claim_patch('dela_claim_open(text, bigint)', array[
  'exists (select 1 from claims where bd_member_id = v_bd) or exists (select 1 from people where bd_member_id = v_bd)', 'dela_claim_taken(v_bd)']);
select dela_claim_patch('dela_claim_precheck(bigint, text)', array[
  'exists (select 1 from claims where bd_member_id = p_bd) or exists (select 1 from people where bd_member_id = p_bd)', 'dela_claim_taken(p_bd)']);
select dela_claim_patch('dela_claim_link_make(uuid, bigint, text)', array[
  'exists (select 1 from claims where bd_member_id = p_bd) or exists (select 1 from people where bd_member_id = p_bd)', 'dela_claim_taken(p_bd)']);
select dela_claim_patch('dela_claim_finish(jsonb)', array[
  'exists (select 1 from claims where bd_member_id = v_bd) or exists (select 1 from people where bd_member_id = v_bd)', 'dela_claim_taken(v_bd)',
  'returning id into v_person;', 'on conflict (bd_member_id) do update set display_name = excluded.display_name, email = case when people.email = '''' then excluded.email else people.email end, registered_at = coalesce(people.registered_at, excluded.registered_at), updated_at = now()
  returning id into v_person;']);
select dela_claim_patch('dela_claim_listing_of(uuid, bigint)', array[
  'if exists (select 1 from people where bd_member_id = p_bd) then', 'if dela_claim_taken(p_bd) then']);

drop function dela_claim_patch(text, text[]);
