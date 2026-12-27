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
        # Step 153 (Stacey 2026-12-24): a freelancer on Free pays 7.5%, paid plans 5%. Free never pays less than a paid plan.
        def cfg2(free_setting, fl_free, fl_pro=500):
            return ('{"sections": [{"items": [{"key": "fee.client_bps", "value": 500}, {"key": "fee.freelancer_bps", "value": 500}, {"key": "fee.freelancer_free_bps", "value": %d}]}],'
                    ' "plans": {"attorney": {"fee_bps": {"free": 500, "pro": 500}}, "freelancer": {"fee_bps": {"free": %d, "pro": %d}}}}' % (free_setting, fl_free, fl_pro))
        self.assertEqual(self.rules({"config/decisions.json": cfg2(750, 750)}), [])
        self.assertEqual(self.rules({"config/decisions.json": cfg2(750, 500)}), ["one-platform-fee"])
        self.assertEqual(self.rules({"config/decisions.json": cfg2(750, 750, 750)}), ["one-platform-fee"])
        self.assertEqual(self.rules({"config/decisions.json": cfg2(400, 400)}), ["one-platform-fee"])
        self.assertEqual(self.rules({"config/decisions.json": cfg2(750, 750), "docs/help/X.md": "On Free the platform fee is 7.5%."}), [])
        self.assertEqual(self.rules({"config/decisions.json": cfg2(750, 750), "docs/help/X.md": "On Plus the platform fee is 4%."}), ["one-platform-fee"])
        # AI review 162: 7.5% is the Free freelancer plan's fee only. Text that shows it must name the Free plan on that line or one of the three above
        self.assertEqual(self.rules({"config/decisions.json": cfg2(750, 750), "docs/help/X.md": "On Plus the platform fee is 7.5%."}), ["one-platform-fee"])
        self.assertEqual(self.rules({"config/decisions.json": cfg2(750, 750), "docs/help/X.md": "Attorneys pay a 7.5% platform fee."}), ["one-platform-fee"])
        self.assertEqual(self.rules({"config/decisions.json": cfg2(750, 750), "widgets/pricing/X.html": '<a data-plan="fl_free">Join free</a>\n<li><span>Platform fee (your side)</span><span>7.5%</span></li>'}), [])
        self.assertEqual(self.rules({"config/decisions.json": cfg2(750, 750), "widgets/pricing/X.html": '<a data-plan="fl_pro">Start Pro</a>\n<li><span>Platform fee (your side)</span><span>7.5%</span></li>'}), ["one-platform-fee"])
        self.assertEqual(self.rules({"config/decisions.json": cfg2(750, 750), "docs/help/X.md": "On Plus the platform fee is 5%."}), [])
        # AI review 164: "free trial" or "Join free" above a paid plan's fee is not the Free plan
        self.assertEqual(self.rules({"config/decisions.json": cfg2(750, 750), "widgets/pricing/X.html": '<p>7 day free trial</p>\n<a data-plan="fl_pro">Start free trial</a>\n<li><span>Platform fee (your side)</span><span>7.5%</span></li>'}), ["one-platform-fee"])
        self.assertEqual(self.rules({"config/decisions.json": cfg2(750, 750), "docs/help/X.md": "Sending proposals is free. The platform fee is 7.5%."}), ["one-platform-fee"])
        # AI review 164: a help guide must not state the old "subscribe before you sign" rule, or one freelancer fee for every plan
        self.assertEqual(self.rules({"docs/help/articles/everyone/x.md": "- Freelancers can start on Free. You need Plus or higher only to sign your first agreement."}), ["free-plan-hired"])
        self.assertEqual(self.rules({"docs/help/articles/everyone/x.md": "Every plan pays {pct:fee.client_bps} on the client side and {pct:fee.freelancer_bps} on the freelancer side."}), ["free-plan-hired"])
        self.assertEqual(self.rules({"docs/help/articles/everyone/x.md": "You do not need a subscription to be hired. A freelancer on the Free plan pays {pct:fee.freelancer_free_bps}."}), [])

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

    def test_test_numbers_do_not_come_from_the_clock(self):
        # Fix (GitHub Tests run 49977950772): nudges_test.ts and library_areas_test.ts built the same member numbers
        # from the clock, 36.000 seconds apart, and the run failed with a duplicate key. Every form the tests used is caught.
        t = "supabase/functions/api/x_test.ts"
        for bad in ["const bd = 8_600_000 + RUN * 10 + n;", "const BASE = 9_700_000 + RUN * 10;", "const old = 7_000_000 + RUN;",
                    "const bd = 7_000_000 + (Date.now() % 1000000);", "let nextPost = 900_000_000 + (Date.now() % 1000000) * 100;",
                    "const NEW0 = 9_600_000 + (Date.now() % 100000) * 10;", "const p = { post_id: String(RUN * 100 + Number(id)) };",
                    "const R = Date.now() % 1000000, N = 810000 + R;", "await q('insert ...', [8_950_000 + (Date.now() % 40000), 'x']);"]:
            self.assertEqual(self.rules({t: bad + "\n"}), ["test-number-from-clock"], bad)
        self.assertEqual(self.rules({"tests/php/x_test.ts": "const bd = 8_600_000 + RUN * 10 + n;\n"}), ["test-number-from-clock"])
        # Other ways to write the same mistake (AI review, GitHub issue 127): another clock, a random number, the
        # number after the clock value, and a start number kept under a name
        for bad in ["const bd = 7_000_000 + (new Date().getTime() % 1000000);", "const bd = 7_000_000 + Math.floor(performance.now());",
                    "const bd = 7_000_000 + Math.floor(Math.random() * 1000000);", "const bd = Math.floor(Math.random() * 1e6) + 7_000_000;",
                    "const bd = (Date.now() % 1000000) + 7_000_000;", "const bd = RUN + 7_000_000;",
                    "const START = 8_600_000;\nconst bd = START + RUN + n;", "const base = 8_600_000, k = 2;\nconst bd = base + (Date.now() % 1000);"]:
            self.assertEqual(self.rules({t: bad + "\n"}), ["test-number-from-clock"], bad)
        # The right form, and the clock where no number is made from it: a name, an email, a port, an address
        ok = ('import { numberBlock } from "../../../tests/lib/test_numbers.ts";\nconst RUN = Date.now() % 1000000;\n'
              'const BD = await numberBlock();\nconst bd = BD + n;\nconst NAME = "Partner " + RUN;\nconst mail = `cp${RUN}n9@test.invalid`;\n'
              'const PORT = 18000 + (Date.now() % 1000);\nconst ip = "198.51.100." + (RUN % 250);\nconst late = Date.now() + 86400000 * 3;\n'
              'const DAY = 86400000;\nconst soon = Date.now() + DAY;\nconst label = prefix + RUN;\nconst pick = Math.floor(Math.random() * 3);\n'
              '// was: 8_600_000 + RUN * 10 + n\n')
        self.assertEqual(self.rules({t: ok}), [])
        # Only test files are read for this rule
        self.assertEqual(self.rules({"supabase/functions/api/x.ts": "const n = 1_000_000 + RUN * 10;\n"}), [])
        self.assertEqual(self.rules({t: "const n = 1_000_000 + RUN * 10; // rules-ok: a made-up invoice number, used by this file alone\n"}), [])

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


if __name__ == "__main__":
    unittest.main()
