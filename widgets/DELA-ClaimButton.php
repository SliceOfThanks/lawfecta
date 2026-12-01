<?php
/* DELA-ClaimButton: on every member profile page of the website, sends the visitor to the member's page in DELA
   (step 101, Stacey 2026-12-01: "The old profiles should never show"). Version 2.0.0
   Place it on the member profile page (it already sits in the site's own copy of the profile header, widget 29).
   DELA decides what to show: a claim listing opens its claim page, a member who shows in Talent opens their Talent
   profile, anyone else a short card. Nobody sees the old website profile.
   For the Lawfecta Team only: adding bd=1 to a profile address shows the old page, to check it. */
$dela_claim_member = array();
if (isset($user) && is_array($user)) { $dela_claim_member = $user; }
elseif (isset($GLOBALS['user']) && is_array($GLOBALS['user'])) { $dela_claim_member = $GLOBALS['user']; }
$dela_claim_id = isset($dela_claim_member['user_id']) ? (int) $dela_claim_member['user_id'] : 0;
if ($dela_claim_id > 0 && empty($_GET['bd'])) {
  echo '<style>body{visibility:hidden}</style>';
  echo '<script>location.replace("/profile?m=' . $dela_claim_id . '");</script>';
  echo '<noscript><p><a href="/profile?m=' . $dela_claim_id . '">Open this profile on Lawfecta</a></p></noscript>';
}
?>
