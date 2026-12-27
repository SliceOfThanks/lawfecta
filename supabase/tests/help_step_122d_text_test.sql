-- Step 122d fix: an article that step 120 renamed on the site still gets the new wording of wave 41, and an article
-- the Team changed is left alone.
begin;
do $$
declare v text; n int;
begin
  select snapshot->>'body' into v from help_article_versions where slug = 'build-a-playbook-with-dela' and action = 'created' order by version limit 1;
  if md5(v) <> '3f77c43163187bd0c1f3518d6ac063fc' then raise exception 'help 122d: the seeded text of the article changed; update the md5 in 0382 (%)', md5(v); end if;
  -- The site's state: the renamed text from before step 122
  update help_articles set body = v where slug = 'build-a-playbook-with-dela';
  n := dela_help_122d_text();
  select body into v from help_articles where slug = 'build-a-playbook-with-dela';
  if n <> 1 or position('Add the tech tools you use for this' in v) = 0 or position('Cannot be read automatically' in v) = 0 then raise exception 'help 122d: the renamed article did not get the new wording (%)', n; end if;
  if dela_help_122d_text() <> 0 then raise exception 'help 122d: running it again changed the article'; end if;
  -- A text the Team wrote is left alone
  update help_articles set body = 'The Team wrote this.' where slug = 'build-a-playbook-with-dela';
  if dela_help_122d_text() <> 0 then raise exception 'help 122d: an article the Team changed was replaced'; end if;
end $$;
rollback;
