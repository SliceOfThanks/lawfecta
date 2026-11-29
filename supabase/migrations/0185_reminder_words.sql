-- Check 96d (2026-11-29): the day 2 and day 7 reminder is saved as an email and as a notice with the same text, and
-- "The button opens it in DELA" fits only the email. Words that fit both. Same pattern as 0099.
do $mig$
declare v_src text; v_new text;
begin
  select pg_get_functiondef('dela_guide_daily()'::regprocedure) into v_src;
  v_new := replace(v_src, ' The button opens it in DELA, ready to do.', ' Click to open it in DELA, ready to do.');
  if v_new = v_src then
    if position('Click to open it in DELA, ready to do.' in v_src) > 0 then return; end if;
    raise exception 'dela_guide_daily: the reminder words were not found';
  end if;
  execute v_new;
end $mig$;
