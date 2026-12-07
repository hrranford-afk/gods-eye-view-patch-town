# J4: the check passes check.js but does NOT bite (found by the town's CAIRN, 06:24, 7 Dec)

check.js J4 says PASS. But the order also asks for proof that the new check fails without the J3 fix.
The 2-bit never made the two proof files, so CAIRN made them mechanically (j4_bite.py: run the test, put the ORIGINAL
line 765 back from git, run again, restore the fixed file byte for byte - verified).

Result: BOTH runs pass, with the same line:
  PASS: NIGHT3-J4: a blocked way stops the team (after 300 s) and the piece lies on the ground (ground_j01_team1)
J4_with_fix.txt and J4_without_fix.txt are here and are the real outputs (exit 0 both).

So the scene the 2-bit built gets the team stopped by some OTHER limit (most likely the second wait a few lines
below, the one the J3 fix copied), not by the line J3 changed. The check is true, but it does not prove J3.
Treat J4 as NOT DONE. The 4-bit predicted this exact failure in its interview: "my check passes both with and
without the fix (does not bite)".
