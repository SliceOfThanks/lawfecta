-- Step 119h: names stay inside the firm. A Library can hold guests (library_roles.guest): people from outside the firm
-- who were invited to read. They open documents, but the firm's people are not named to them, and they are not
-- offered as people to pick. Additive: one new function, nothing changed or removed.
create or replace function dela_doc_inside_firm(p_person uuid, p_org uuid) returns boolean language sql stable set search_path = public, extensions, pg_temp as $$
  select dela_firm_role(p_person, p_org) <> ''
    and not exists (select 1 from library_roles r where r.org_id = p_org and r.person_id = p_person and r.removed_at is null and r.guest)
$$;
revoke all on function dela_doc_inside_firm(uuid, uuid) from public, anon, authenticated;
