You are working on the Brilliant Directories website www.lawfecta.co (Lawfecta). A new freelancer tested the sign-up on 2026-12-04 (member 2384, Michelle Matandac) and found three problems in the website's own forms. Fix only what is listed here and report back.

1. Last name. When a new member signs up they type a first name and a last name. When they then open the email link to fill in their listing ("claim listing details", the "Contact details" and "Basic information" section), the last name box is empty, so they type it again. The first name and email do carry over.
   a. Find out why: check the sign-up form and the listing form for the freelancer member type (plan "Freelancer Free", plan ID 3) and see which field each one uses for the last name.
   b. Make the listing form show the last name the member typed at sign-up, the same way it already shows the first name and email. Use the same member field (last_name) on both forms.
   c. Check member 2384: does the member record now hold a last name, and was it saved by the sign-up or only by the listing form?

2. Service areas. On the listing form, the "Service areas" section ("Add location to your listing") refuses some places, has no choice for remote work and cannot be left empty. Freelancers on Lawfecta work remotely, often from outside the United States.
   a. Let the section be left empty for freelancers (not required).
   b. Accept places outside the United States (for example "Makati, Metro Manila, Philippines").
   c. If the website lets you add a fixed choice, add one named "Remote (works with firms anywhere)". If it does not, tell me what the section allows.

3. Profile photo field. On member 2384's listing the profile photo is served as /pictures/profile/pimage-2384-238-photo.webp. Tell me the exact names and values of the member fields that hold this photo in the website's API answer for member 2384 (for example image_main_file, profile_photo). Change nothing here, only report.

4. Sign-up page wording, if the page lets you edit it:
   a. The page after sign-up says "CHECK YOUR EMAIL NOW" in capitals. Change it to: "Check your email. We sent you a link to finish your listing."
   b. The three consent boxes on the "Review and create your account" step are read out by screen readers as "1", "2" and "3". Give each box a label that matches its sentence.

Do not touch: any other member, any plan or its price, payment settings, email templates, widgets (any widget whose name starts with DELA), the pages /dela, /claim and /profile, or the attorney and agency forms.

Report back, in this order:
1. Last name: why it was empty, what you changed (form, field, setting), and whether member 2384 has a last name now.
2. Service areas: what you changed, and whether a place outside the US and an empty section are now accepted.
3. The photo fields for member 2384, with their exact values.
4. The sign-up page wording: what you changed, or why you could not.
