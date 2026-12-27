-- Step 150b (docs/briefs/step-150b-product-inline.md): a course or product opens inside Dela AI.
-- Stacey 2026-12-24: "however i want them to open on th epage not in a new tab".
-- The page shows the product's own website page in a frame, so a direct link needs one product without the list.
-- Additive: one function. No switch, no setting, no table. Nothing is removed or renamed.

-- One product, by the same rules as the list (dela_products_list): the switch, the member's own side only (the
-- Lawfecta Team may name the other side), published only. A product with no page on the website's own host cannot
-- open, so it answers 'not_found' too. The wait before the fallback is the one of a program tool's frame.
create or replace function dela_products_one(p_person uuid, p_side text, p_post bigint, p_want text) returns jsonb language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare v_want text := coalesce(p_want, ''); v_aud text := p_side; v_host text := dela_program_site_host(); b bd_posts;
begin
  if not dela_products_on(p_person) then return jsonb_build_object('ok', false, 'reason', 'not_open'); end if;
  if p_side not in ('attorney', 'freelancer') or not exists (select 1 from side_profiles sp where sp.person_id = p_person and sp.side = p_side and sp.status <> 'closed') then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_want <> '' and v_want <> p_side then
    if not dela_is_staff(p_person) or v_want not in ('attorney', 'freelancer') then return jsonb_build_object('ok', false, 'reason', 'other_side'); end if;
    v_aud := v_want;
  end if;
  if p_post is not null and dela_products_post_type(v_aud) > 0 then
    select * into b from bd_posts where post_id = p_post and kind = 'product_' || v_aud and published;
  end if;
  if b.post_id is null or v_host = '' or b.link = '' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  return jsonb_build_object('ok', true, 'audience', v_aud, 'site_host', v_host,
    'product', jsonb_build_object('id', b.post_id::text, 'title', b.title, 'category', b.category, 'price', b.price, 'url', 'https://' || v_host || b.link,
      'program_id', (select g.id from programs g where g.bd_product_id <> '' and g.bd_product_id in (b.post_id::text, nullif(b.product_ref, '')) and dela_program_mine(p_person, p_side, g.id) order by g.id limit 1)),
    'wait_seconds', least(greatest(dela_int_setting('programs.tool_load_seconds', 15), 3), 120));
end $$;

revoke all on function dela_products_one(uuid, text, bigint, text) from public, anon, authenticated;
grant execute on function dela_products_one(uuid, text, bigint, text) to service_role;
