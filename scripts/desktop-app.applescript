-- Source for the "On a Budget" desktop app. Build it with scripts/build-desktop-app.sh,
-- which fills in the project folder and copies app-start.sh and app-stop.sh into the
-- app, so it keeps working whichever branch is checked out.
-- It stays open in the Dock while the server runs; quitting it stops the server.

property projectDir : "__PROJECT_DIR__"

on runScript(scriptName)
	set scriptPath to POSIX path of (path to resource scriptName)
	do shell script "PROJECT_DIR=" & quoted form of projectDir & " " & quoted form of scriptPath
end runScript

on run
	try
		runScript("app-start.sh")
	on error message
		display dialog "On a Budget couldn't start." & return & return & message buttons {"OK"} default button 1 with icon stop
		quit
	end try
end run

-- Clicking the Dock icon again reopens the page.
on reopen
	open location "http://localhost:3000"
end reopen

on quit
	try
		runScript("app-stop.sh")
	end try
	continue quit
end quit
