-- Step 135 (Stacey 2026-12-17): "i am more concerned the old layout isnt ever used to generate sops/checklists".
-- A lock where documents are saved. With the document standard on for the person, the database refuses to save a
-- new document or a new version whose body is not in the current format (schema 2). The two functions that write a
-- version, dela_pb_create and dela_pb_save, get one guard each; every other way to save goes through them.
-- The guard follows the switch document_standard, which is on for everyone on the site. Additive: nothing is
-- removed or renamed, and saved versions stay as they are.

-- True when this body must be refused for this person
create or replace function dela_doc_older_refused(p_person uuid, p_body jsonb) returns boolean language sql stable
set search_path = public, extensions, pg_temp as $$
  select dela_switch_on('document_standard', p_person) and coalesce(p_body->>'schema', '') <> '2'
$$;
revoke all on function dela_doc_older_refused(uuid, jsonb) from public, anon, authenticated;
grant execute on function dela_doc_older_refused(uuid, jsonb) to service_role;

-- The guard goes into the functions as they are now (the replace pattern of 0233, 0243 and 0640), so nothing else in
-- them changes. A repeated request still answers "duplicate" first.
do $mig$
declare v_src text; v_new text; v_find text;
begin
  v_src := pg_get_functiondef('dela_pb_create(jsonb)'::regprocedure);
  if position('dela_doc_older_refused' in v_src) = 0 then
    v_find := 'if x.id is not null then return jsonb_build_object(''ok'', true, ''duplicate'', true, ''id'', x.id); end if;';
    v_new := replace(v_src, v_find, v_find || E'\n  if dela_doc_older_refused(v_person, p->''body'') then return jsonb_build_object(''ok'', false, ''reason'', ''older_format''); end if;');
    if v_new = v_src then raise exception 'dela_pb_create changed (duplicate line); update 0680'; end if;
    execute v_new;
  end if;

  v_src := pg_get_functiondef('dela_pb_save(jsonb)'::regprocedure);
  if position('dela_doc_older_refused' in v_src) = 0 then
    v_find := 'if jsonb_typeof(p->''body'') <> ''object'' then return jsonb_build_object(''ok'', false, ''reason'', ''bad_request''); end if;';
    v_new := replace(v_src, v_find, v_find || E'\n  if dela_doc_older_refused(v_person, p->''body'') then return jsonb_build_object(''ok'', false, ''reason'', ''older_format''); end if;');
    if v_new = v_src then raise exception 'dela_pb_save changed (body line); update 0680'; end if;
    execute v_new;
  end if;
end $mig$;
