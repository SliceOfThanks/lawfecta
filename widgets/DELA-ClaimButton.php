<?php
/* DELA-ClaimButton: a "Claim this listing" button for a claim listing's own profile page (step 101). Version 1.0.1
   Place it on the member profile page. It shows only on listings whose plan is one of the claim plans below,
   and only while nobody is signed in as that member. It opens the DELA claim page, which still asks for the
   6-digit code emailed to the listing's address, so the button alone cannot claim anything.
   The plan numbers are the website's claim plans (setting claim.plan_ids in DELA). Add the agency plan number
   once the plan "Agency Claim Listing" exists. */
$dela_claim_plans = array(6, 15);
$dela_claim_member = array();
if (isset($user) && is_array($user)) { $dela_claim_member = $user; }
elseif (isset($GLOBALS['user']) && is_array($GLOBALS['user'])) { $dela_claim_member = $GLOBALS['user']; }
$dela_claim_id = isset($dela_claim_member['user_id']) ? (int) $dela_claim_member['user_id'] : 0;
$dela_claim_plan = isset($dela_claim_member['subscription_id']) ? (int) $dela_claim_member['subscription_id'] : 0;
// BD encrypts the userid cookie; getUser() reads it, as BD's own profile header does
$dela_claim_self = false;
if (!empty($_COOKIE['userid']) && function_exists('getUser')) {
  $dela_claim_viewer = getUser($_COOKIE['userid'], $w);
  $dela_claim_self = !empty($dela_claim_viewer['user_id']) && (int) $dela_claim_viewer['user_id'] === $dela_claim_id;
}
if ($dela_claim_id > 0 && in_array($dela_claim_plan, $dela_claim_plans, true) && !$dela_claim_self) {
  echo '<div class="dela-claim-button" style="margin:16px 0;padding:16px;border:1px solid #f3c6d4;border-radius:12px;background:#fbeef2;font-family:Inter,Arial,sans-serif">';
  echo '<p style="margin:0 0 10px;color:#1d2030">Is this you? Claim this listing to make it yours. It is free, and you do not need a password to claim it.</p>';
  echo '<a href="/claim?m=' . $dela_claim_id . '" style="display:inline-block;padding:10px 20px;border-radius:999px;background:#8b2146;color:#fff;font-weight:700;text-decoration:none">Claim this listing</a>';
  echo '</div>';
}
?>
