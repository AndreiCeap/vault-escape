# Records docs/demo.gif from one live game: vhs docs/demo.tape   (about 30 API calls, needs a filled-in .env)
# ESCAPE_SEED pins the puzzles for the recording. A normal game is random.
Output docs/demo.gif
Set Shell bash
Set Width 1200
Set Height 675
Set FontSize 19
Set Theme "TokyoNight"
Set WindowBar ColorfulRight
Set Padding 20
Set TypingSpeed 25ms

Hide
Type "export PS1='[andrei]> ' ESCAPE_SEED=andrei; npm run -s master > /tmp/escape-master.log 2>&1 & until grep -q ready /tmp/escape-master.log; do sleep 1; done; clear" Enter
Wait@60s
Show
Type "# THREAT: a player who skips the puzzle. DEFENSE: the doors are real 1Claw policies." Enter
Sleep 1s
Type "npm run -s play" Enter
Wait+Line@30s /answer>/
Sleep 3s
Type "open sesame" Enter
Sleep 1500ms
Type "magnet" Enter
Wait+Screen@30s /GET rooms\/3: no/
Sleep 3s
Type "marble" Enter
Wait+Screen@30s /GET rooms\/4: no/
Sleep 4s
Type "intern-bot" Enter
Wait@30s
Sleep 1s
Type "# RESULT: four rooms, four policies, each one granted by 1Claw after a right answer." Enter
Sleep 4s
Hide
Type "kill %1; rm /tmp/escape-master.log" Enter
