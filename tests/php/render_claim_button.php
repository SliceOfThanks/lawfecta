<?php
// Renders the DELA-ClaimButton widget the way a BD profile page would.
// php tests/php/render_claim_button.php <member shown> <plan of member shown> <signed-in member, or 0> [bd]
function getUser($cookie, $w) { return strpos($cookie, 'enc-') === 0 ? array('user_id' => substr($cookie, 4)) : array(); }
$user = array('user_id' => $argv[1], 'subscription_id' => $argv[2]);
if ($argv[3] !== '0') { $_COOKIE['userid'] = 'enc-' . $argv[3]; }
if (isset($argv[4]) && $argv[4] === 'bd') { $_GET['bd'] = '1'; }
$w = array('database' => 'bd_db', 'website_id' => 1);
include __DIR__ . '/../../widgets/DELA-ClaimButton.php';
