-- Final check of the connectors (Stacey 2026-12-01): a listing the team took down
-- 1. is refused by claim_listing_fix and claim_listing_remove as "taken down", not "not a claim listing DELA created";
-- 2. shows as taken down in "Prepared listings" (field removed), not as showing on the claim page.
-- Additive: two existing functions changed in place, same arguments and answers plus one field.
do $m$
declare v_def text; v_new text;
begin
  select pg_get_functiondef('dela_claim_listing_of(uuid, bigint)'::regprocedure) into v_def;
  v_new := replace(v_def, '  if l.id is null then return jsonb_build_object(''ok'', false, ''reason'', ''not_a_claim_listing''); end if;',
    '  if l.id is null and exists (select 1 from claim_listings where bd_member_id = p_bd and status = ''removed'') then return jsonb_build_object(''ok'', false, ''reason'', ''removed''); end if;
  if l.id is null then return jsonb_build_object(''ok'', false, ''reason'', ''not_a_claim_listing''); end if;');
  if v_new = v_def then raise exception 'claim taken down: dela_claim_listing_of was not changed'; end if;
  execute v_new;

  select pg_get_functiondef('dela_claim_prepared_list(uuid)'::regprocedure) into v_def;
  v_new := replace(v_def, '''claimed'', dela_claim_taken(c.bd_member_id),',
    '''claimed'', dela_claim_taken(c.bd_member_id), ''removed'', exists (select 1 from claim_listings l where l.bd_member_id = c.bd_member_id and l.status = ''removed''),');
  if v_new = v_def then raise exception 'claim taken down: dela_claim_prepared_list was not changed'; end if;
  execute v_new;
end $m$;
