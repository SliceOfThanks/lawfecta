Dela AI test report: step 152, new freelancer profile page for attorneys
Site: www.lawfecta.co
Run: Thursday, December 24, 2026, about 5:35 to 5:45 pm Pacific
Browser window size used: 1440 x 900 (desktop layout)

STEPS

1. PASS. Logged in as the test freelancer (login done by Stacey).
2. PASS. Pink bar "Previewing as an attorney" with "Edit profile" and "Preview as attorney" at its right. Top card shows "FREELANCER", "Test Freelancer", the headline "Freelance paralegal for law firm operations, workflow review and legal tech adoption", and the facts "LinkedIn check completed", "Pacific time", "35 hours/week". No "Bookmark", "Book a call", "Send message" or "Invite to gig" in the top card. Tabs in order: Overview, Services, Experience, Reviews.
3. PASS. Card 1 "Connect with Test": "Book a call", "Send message", "Invite to gig" in that order, all grey and not clickable, with "Attorneys use these to reach you." Card 2 "Availability & working details": Hours, "Reported capacity", Usual hours "9-5", Time zone "Pacific time". Card 3 "Trust & reviews": "LinkedIn check completed", the member-provided sentence, and "What the check covers", which opened. First sentence of the opened text: "The Lawfecta Team checked this person: an attorney's bar license, or a freelancer's identity and LinkedIn profile." See CONFUSING for the Hours wording.
4. PASS. Cards top to bottom: "How I can help your firm" (summary starts "I help law firms with operations"), "Services" (three services, "All services" link), "Experience at a glance" ("Full experience" link, "Member-reported experience."), "Expertise & capabilities", "Reviews". "Professional skills" has round labels including "Law firm operations"; "Software & tools" has "Clio". No empty card. No phone number, email address or website address on the page.
5. PASS. "All services" opened the "Services" tab (underlined). Line "Indicative pricing. Final scope and price are agreed in the proposal." shows. Four services, first is "Law firm operations and workflow review", each with "No price given". Right column still there with "Connect with Test" first.
6. PASS. Card "Experience & qualifications" with job titles in bold ("Founder", "Senior Paralegal" and others), no stars or marks. "Education and credentials" has three lines, first "Micro MBA, University of California, Riverside, October 2025". Grey words "Experience and qualifications are provided by the member." show.
7. PASS. Saw one card "No reviews yet" on the left part, once. (Not a count of reviews.)
8. PASS. "Edit profile" changed the bar to "Editing your profile"; the earlier profile page showed with pencil buttons (for example "Edit headline") and no right column. "Preview as attorney" brought the new page back with the right column and "Connect with Test".
9. PASS. Signed out from the initials button, "Sign out".
10. PASS. Logged in as the test attorney (login done by Stacey).
11. PASS. Same new page with top card, tabs and right column. No pink bar. "← Back to Talent search" above the top card at the left. Name shown: "Test Freelancer" (last name in full, so no grey line about the last name). "☆ Bookmark" outlined at the top right of the top card, not clicked. "Connect with Test" has all three buttons, clickable: "Book a call" dark red, "Send message" and "Invite to gig" outlined. Grey words "Connect and arrange engagements through Lawfecta." show.
12. PASS. Clicking "Services" made the address end with "ptab=services". After loading the page again, "Services" was underlined, not "Overview". Clicking "Overview" removed "ptab=" from the address.
13. PASS. With "ptab=nothere" the profile opened on "Overview", no error message, and "ptab=" was removed from the address.
14. PASS. Clicked "Overview", pressed the right arrow key once: "Services" became underlined and its content showed.
15. FAIL. Clicked "Send message" in the card "Connect with Test". Nothing happened: no conversation opened, no message appeared at the bottom of the screen, and the page stayed the same. The card still read "Connect with Test", "Book a call", "Send message", "Invite to gig", "Connect and arrange engagements through Lawfecta." The address still ended with "ptab=services". Tried the button with the mouse and one other way, and waited about 40 seconds in total. The browser console showed no error from the click. Nothing was typed or sent. Screenshot: Step-15-FAIL-screenshot.jpg
16. PASS. "← Back to Talent search" opened the Talent search page with the heading "Talent". Address became https://www.lawfecta.co/dela?tab=talent with no "person=" in it.
17. SKIP. No "Portfolio" tab. The page opened on "Overview" and "ptab=" was removed from the address.
18. PASS. Signed out from the initials button, "Sign out".

FAILS

15. "Send message" in "Connect with Test" (attorney view) did nothing. No conversation opened and "ptab=services" stayed in the address.

CONFUSING

- Step 3 and step 11, card "Availability & working details": Hours reads "35 hours/week (limited right now)". The step expected "35 hours/week". The top card reads "35 hours/week" without the extra words.
- Step 3, card "Trust & reviews": the sentence on screen is "Lawfecta completed the LinkedIn check. Experience, education and skills are provided by the member." The step gave only the second half.
- Step 3, "What the check covers": the text on a freelancer's profile mentions "an attorney's bar license".
- Step 2, pink bar: under "Previewing as an attorney" it reads "Attorneys cannot find this profile in Talent search yet. Finish the steps on the profile form first. Empty parts and edit buttons are left out, as for an attorney." The Edit profile page shows "Hidden from Talent", "4 of 5 complete". The prepared notes described the test freelancer's profile as filled.
- Step 2: two items the step did not name are above the pink bar: the button "← Back to the profile form" and the link "Learn more about this page".
- Step 4 and step 6, card "Expertise & capabilities": there is a row "Specializes in" above "Professional skills", with the labels "Administrative Law", "Clio", "Government Contracts", "Administrative Record Summaries". The step did not name this row, and "Clio" appears both there and under "Software & tools".
- Step 6: the "Experience" tab also shows the card "Expertise & capabilities" under the education lines.
- Step 7: "No reviews yet" is on the left part once, as expected, but it is on the whole page three times: in the top card, in the right column card "Trust & reviews", and on the left.
- Step 8: in editing mode the tabs are "Overview", "Services", "Promotions", "Experience", "Work samples", "Articles", "Reviews". The tab is named "Work samples" there, while the test calls it "Portfolio".
- Step 16: the Talent search page read "0 freelancers found" with no filters set.

SLOW

- Nothing took longer than 60 seconds.
- Each full page load of the member area showed "Loading..." for about 10 seconds before the page appeared (steps 2, 11, 12, 13, 16, 17).

TABS

- As the freelancer (step 2): Overview, Services, Experience, Reviews.
- As the attorney (step 11): Overview, Services, Experience, Reviews.

BUTTONS

- The attorney had all three (step 11): "Book a call", "Send message", "Invite to gig".

NOTES ON HOW THE TEST WAS RUN

- The browser pane was narrow at first and the site showed its phone layout (menu along the bottom). The test was run at 1440 x 900 so the menu was on the left as the steps describe.
- In step 12 the page was loaded again by reloading the same address, not with the F5 key.
- Some clicks (the tabs in steps 5 to 7, "What the check covers", "All services", and the final "Sign out") were made by script instead of the mouse. The results were read from the page itself.
- Nothing was typed, sent, bookmarked, invited or changed on either account.
