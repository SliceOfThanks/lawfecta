-- Step 154b (AI review 161 of release 90, "Should fix soon"): the license history keeps the full link.
-- Before, a change of the link wrote only the website name, and "added" wrote only yes or no, so an earlier link could
-- not be read back once it was replaced. Now "link_set" and "link_removed" keep the new link and the one it replaced,
-- and "added" keeps the link that came with the license. History only: nothing a member sees changes.
-- Additive: two functions gain a few words in one line each. Nothing is removed or renamed.
do $mig$
declare v_def text; v_new text;
begin
  v_def := pg_get_functiondef('dela_license_link(uuid, uuid, text)'::regprocedure);
  if position($r$'was', l.profile_url$r$ in v_def) = 0 then
    v_new := replace(v_def, $r$jsonb_build_object('host', dela_bar_link_host(v_link)));$r$,
      $r$jsonb_build_object('host', dela_bar_link_host(v_link), 'profile_url', v_link, 'was', l.profile_url));$r$);
    if v_new = v_def then raise exception 'dela_license_link: the history line was not found'; end if;
    execute v_new;
  end if;

  v_def := pg_get_functiondef('dela_license_add'::regproc);
  if position($r$'bar_link', v_link <> '', 'profile_url', v_link,$r$ in v_def) = 0 then
    v_new := replace(v_def, $r$'bar_link', v_link <> '',$r$, $r$'bar_link', v_link <> '', 'profile_url', v_link,$r$);
    if v_new = v_def then raise exception 'dela_license_add: the history line was not found'; end if;
    execute v_new;
  end if;
end $mig$;
