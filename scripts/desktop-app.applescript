-- Source for the "On a Budget" desktop app. Build it with:
--   osacompile -s -o ~/Desktop/"On a Budget.app" scripts/desktop-app.applescript
-- It stays open in the Dock while the server runs; quitting it stops the server.

property projectDir : "/Users/davislarson/code/on-a-budget"

on run
	try
		do shell script quoted form of (projectDir & "/scripts/app-start.sh")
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
		do shell script quoted form of (projectDir & "/scripts/app-stop.sh")
	end try
	continue quit
end quit
