-- Step 145 fix 1 tests (migration 0810): the label list counts only discussions that still show. Run with tools/dbtest.sh.
\set ON_ERROR_STOP 1

create or replace function t_ok(p boolean, p_msg text) returns void language plpgsql as $$
begin
  if p is not true then raise exception 'FAILED: %', p_msg; end if;
end $$;

begin;

do $$
declare a uuid; l uuid; t uuid; n int;
begin
  insert into people (bd_member_id, display_name, email) values (99810, 'Fix One', 'fix8101@login.invalid') returning id into a;
  select id into l from community_labels where name = 'Working together';
  select (x->>'used')::int into n from jsonb_array_elements(dela_hub_labels(true)) x where x->>'id' = l::text;
  insert into community_topics (board, author, author_side, title, body, label_id) values ('everyone', a, 'attorney', 'Fix one label count', 'Some words here.', l) returning id into t;
  perform t_ok((select (x->>'used')::int from jsonb_array_elements(dela_hub_labels(true)) x where x->>'id' = l::text) = n + 1, 'a discussion that shows is counted under its label');
  update community_topics set status = 'removed' where id = t;
  perform t_ok((select (x->>'used')::int from jsonb_array_elements(dela_hub_labels(true)) x where x->>'id' = l::text) = n, 'a removed discussion is no longer counted under its label');
end $$;

rollback;
