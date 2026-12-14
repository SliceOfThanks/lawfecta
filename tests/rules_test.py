# Tests for tools/rules_check.py: each rule catches a planted problem and accepts the right form.
# python3 -m unittest tests/rules_test.py
import os
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools"))
import rules_check  # noqa: E402

BS = chr(92)


class RulesTest(unittest.TestCase):
    def run_on(self, files):
        with tempfile.TemporaryDirectory() as d:
            for name, body in files.items():
                os.makedirs(os.path.join(d, os.path.dirname(name)), exist_ok=True)
                with open(os.path.join(d, name), "w") as fh:
                    fh.write(body)
            old = rules_check.ROOT
            rules_check.ROOT = d
            try:
                return rules_check.check(sorted(files))
            finally:
                rules_check.ROOT = old

    def rules(self, files):
        return sorted({p.split("[")[1].split("]")[0] for p in self.run_on(files)})

    def test_widget_rules(self):
        bad = "<div>" + BS + "n</div><?php preg_match('/x/', $a); ?> see https://example.com [widget=Foo]"
        self.assertEqual(self.rules({"widgets/DELA-App.php": bad}), ["widget-backslash", "widget-regex", "widget-shortcode", "widget-url"])
        ok = "<div data-api-staging=\"https://abcdefghijklmnopqrst.supabase.co/functions/v1/api\"></div><script>var c = 'https://cdn.jsdelivr.net/gh/' + x;</script>"
        self.assertEqual(self.rules({"widgets/DELA-App.php": ok}), [])
        # Plain HTML widgets (widgets/pricing) follow the same BD rules
        self.assertEqual(self.rules({"widgets/pricing/DELA-Plans-All.html": bad}), ["widget-backslash", "widget-regex", "widget-shortcode", "widget-url"])

    def test_widget_script_notes(self):
        # The website may put a widget's script on one line: a // note would hide the rest of it
        bad = "<div></div>\n<script>\n  var a = 1;\n  // a note\n  go();\n</script>"
        self.assertEqual(self.rules({"widgets/DELA-Claim.php": bad}), ["widget-line-comment"])
        ok = "<div></div>\n<script>\n  var a = 'https://cdn.jsdelivr.net/gh/' + x;\n  /* a note */\n  go();\n</script>\n<?php // php notes are fine ?>"
        self.assertEqual(self.rules({"widgets/DELA-Claim.php": ok}), [])

    def test_one_platform_fee(self):
        # Fix (Stacey 2026-12-01): 5% on every plan, both sides, agencies included. No plan lowers it.
        def cfg(fl_pro):
            return ('{"sections": [{"items": [{"key": "fee.client_bps", "value": 500}, {"key": "fee.freelancer_bps", "value": 500}]}],'
                    ' "plans": {"attorney": {"fee_bps": {"free": 500, "pro": 500}}, "freelancer": {"fee_bps": {"free": 500, "pro": %d}}}}' % fl_pro)
        self.assertEqual(self.rules({"config/decisions.json": cfg(350)}), ["one-platform-fee"])
        self.assertEqual(self.rules({"config/decisions.json": cfg(500)}), [])
        widget = "<li><span>Platform fee (your side)</span><span>%s</span></li>"
        self.assertEqual(self.rules({"config/decisions.json": cfg(500), "widgets/pricing/X.html": widget % "3.5%"}), ["one-platform-fee"])
        self.assertEqual(self.rules({"config/decisions.json": cfg(500), "docs/handoffs/X.md": "Pro $29 a month (4% fee)"}), ["one-platform-fee"])
        self.assertEqual(self.rules({"config/decisions.json": cfg(500), "widgets/pricing/X.html": widget % "5%"}), [])

    def test_helper_widget_shape(self):
        self.assertEqual(self.rules({"widgets/DELA-Auth.php": "<?php echo 1;"}), ["helper-widget"])
        self.assertEqual(self.rules({"widgets/DELA-Auth.php": "<?php echo 1; ?>"}), [])

    def test_database_rules(self):
        bad = "create table pay (id int, price_cents numeric);\ncreate policy p on pay for select using (true);\ngrant select on pay to anon;\n"
        self.assertEqual(self.rules({"supabase/migrations/0099_x.sql": bad}), ["money-cents", "no-public-grant", "no-public-policy", "rls"])
        ok = "create table pay (id int, price_cents bigint);\nalter table pay enable row level security;\nrevoke all on pay from anon;\n"
        self.assertEqual(self.rules({"supabase/migrations/0099_x.sql": ok}), [])

    def test_ai_keys_stay_out_of_logs_and_responses(self):
        bad = "console.error('call failed', plainKey);\nreturn json(ctx, { ok: true, ciphertext: k.ciphertext });\nconsole.log(env('OPENAI_API_KEY'));\n"
        self.assertEqual(self.rules({"supabase/functions/api/x.ts": bad}), ["no-key-in-logs", "no-key-in-response"])
        ok = "console.error('ai_chat', code);\nconst plainKey = await openKey(secret, id, sealed);\nreturn json(ctx, { ok: true, last4: k.last4 });\n"
        self.assertEqual(self.rules({"supabase/functions/api/x.ts": ok}), [])

    def test_prices_come_from_settings(self):
        self.assertEqual(self.rules({"app/x.js": "h('p', {text: 'Only $19 a month'})"}), ["no-hard-coded-price"])
        self.assertEqual(self.rules({"app/x.js": "h('p', {text: D.money(plan.monthly_cents)})"}), [])
        self.assertEqual(self.rules({"app/x_test.ts": "query('select $1')"}), [])

    def test_secrets(self):
        fake = "sk-ant-" + "a" * 30
        self.assertEqual(self.rules({"notes.md": "key " + fake}), ["no-secrets"])
        self.assertEqual(self.rules({"x.ts": "const k = Deno.env.get('ANTHROPIC_API_KEY');"}), [])

    def test_pinned_versions(self):
        self.assertEqual(self.rules({"package.json": '{"devDependencies": {"a": "^1.2.3"}}'}), ["pin-versions"])
        self.assertEqual(self.rules({"supabase/functions/api/x.ts": 'import x from "npm:@supabase/supabase-js";'}), ["pin-versions"])
        self.assertEqual(self.rules({"supabase/functions/api/x.ts": 'import x from "npm:@supabase/supabase-js@2.118.0";'}), [])

    def test_plain_writing(self):
        self.assertEqual(self.rules({"docs/x.md": "This " + chr(0x2014) + " that"}), ["plain-writing"])

    def test_rules_ok_marker(self):
        self.assertEqual(self.rules({"app/x.js": "x = '$5'; // rules-ok: example in a help text"}), [])

    def test_fix_commits_need_a_test(self):
        with tempfile.TemporaryDirectory() as d:
            git = lambda *a: subprocess.run(["git", *a], cwd=d, check=True, capture_output=True)
            git("init", "-q")
            git("config", "user.email", "t@test.invalid")
            git("config", "user.name", "t")
            open(os.path.join(d, "a.js"), "w").write("1")
            git("add", ".")
            git("commit", "-qm", "start")
            open(os.path.join(d, "a.js"), "w").write("2")
            git("commit", "-qam", "Fix the total")
            os.makedirs(os.path.join(d, "tests"))
            open(os.path.join(d, "a.js"), "w").write("3")
            open(os.path.join(d, "tests", "a_test.mjs"), "w").write("t")
            git("add", ".")
            git("commit", "-qm", "Fix the rounding")
            old = rules_check.ROOT
            rules_check.ROOT = d
            try:
                out = rules_check.check_commits("HEAD~2..HEAD")
            finally:
                rules_check.ROOT = old
        self.assertEqual(len(out), 1)
        self.assertIn("Fix the total", out[0])


    def test_name_dela_ai(self):
        old = "DE" + "LA"
        # People read strings in the page code, help articles and widgets: the old name alone is caught
        self.assertEqual(self.rules({"app/x.js": 'var t = "Ask ' + old + ' a question";\n'}), ["name-dela-ai"])
        self.assertEqual(self.rules({"docs/help/articles/everyone/a.md": "Open " + old + " and click Home.\n"}), ["name-dela-ai"])
        self.assertEqual(self.rules({"tests/pw/a-test.js": "ok(/Ask " + old + "/.test(x));\n"}), ["name-dela-ai"])
        # The new name, comments, and names in code pass
        self.assertEqual(self.rules({"app/x.js": '// ' + old + ' loads here\nvar t = "Ask Dela AI"; var w = "' + old + '-App"; var u = "/dela?tab=ask"; f("dela_x", "' + old + '_KEY");\n'}), [])
        self.assertEqual(self.rules({"app/x.js": 'var t = "' + old + ' Staging";\n'}), [])
        # A line may keep the old word when it says why
        self.assertEqual(self.rules({"app/x.js": 'var t = "' + old + '"; // name-ok: the old name, shown once so people find it\n'}), [])

    def test_release_order(self):
        good = ("# Guide\n## 5. How to release to the site\n2. Pull.\n3. Check: `select dela_code_ready('<sha>')` until ok.\n"
                "4. Then `apply_migration` with a DO block that runs `perform dela_code_migrate('<sha>', r.content);`.\n"
                "6. Switch: `select dela_code_release('<sha>', '<note>')`. Never change `code_version` by hand.\n## 6. Local tests\n")
        self.assertEqual(self.rules({"docs/SESSION_HANDOFF.md": good}), [])
        # The check after the migration (the order before issue 101), a migration step without the stop or with a plain
        # execute (before issue 103), a hand switch
        late = good.replace("3. Check: `select dela_code_ready('<sha>')` until ok.\n", "").replace("6. Switch:", "5. `select dela_code_ready('<sha>')`.\n6. Switch:")
        self.assertEqual(self.rules({"docs/SESSION_HANDOFF.md": late}), ["release-order"])
        self.assertEqual(self.rules({"docs/SESSION_HANDOFF.md": good.replace("perform dela_code_migrate('<sha>', r.content);", "a check")}), ["release-order"])
        plain = good.replace("perform dela_code_migrate('<sha>', r.content);", "perform dela_code_ready_or_stop('<sha>'); execute r.content;")
        self.assertEqual(self.rules({"docs/SESSION_HANDOFF.md": plain}), ["release-order"])
        hand = good.replace("Never change `code_version` by hand.", "Or `update settings set value = to_jsonb('<sha>'::text) where key = 'code_version'`.")
        self.assertEqual(self.rules({"docs/SESSION_HANDOFF.md": hand}), ["release-order"])
        self.assertEqual(self.rules({"docs/SESSION_HANDOFF.md": "# Guide\n## 6. Local tests\n"}), ["release-order"])
        # Other files may say anything
        self.assertEqual(self.rules({"docs/other.md": hand}), [])


if __name__ == "__main__":
    unittest.main()
