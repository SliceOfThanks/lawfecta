"""Prints the SQL that starts a profile audit trial with the samples in samples.json (step 149b).

python3 tools/profile_audit_trial/start_sql.py                         the trial "Score trial", 3 runs for each sample
python3 tools/profile_audit_trial/start_sql.py "Score trial 2" 2       another name and number of runs

It only prints. Paste the output into Supabase (Lawfecta AI project, SQL Editor) and run it there. The owner is
found by the staff role, so nothing personal is in this file. See docs/RUNBOOK.md, "Profile audit trial".
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))


def main():
    name = sys.argv[1] if len(sys.argv) > 1 else "Score trial"
    runs = int(sys.argv[2]) if len(sys.argv) > 2 else 3
    with open(os.path.join(HERE, "samples.json"), encoding="utf-8") as f:
        samples = json.load(f)
    body = json.dumps(samples, ensure_ascii=False, indent=1)
    tag = "$samples$"
    if tag in body or "'" in name:
        sys.exit("The samples must not contain " + tag + " and the name must not contain a quote mark.")
    print("select dela_profile_audit_trial_start(\n"
          "  (select person_id from staff_roles where role = 'owner' and revoked_at is null order by granted_at limit 1),\n"
          "  '" + name + "',\n  " + tag + body + tag + "::jsonb,\n  " + str(runs) + ");")


if __name__ == "__main__":
    main()
