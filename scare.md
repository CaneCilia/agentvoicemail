Step 1:

Perform an STT transcription of the audio file

-> Analyze the content of the text : if there is any entities like time, date, location, etc.

-> Extract entities and schedule from the text and store it in Firestore

-> If no entities found, mark the status as 'no_schedule'

Step 2: Fetch reminders from Firestore

-> Fetch reminders from Firestore

-> Check if there is any reminder with the status 'pending'\

step 3: Need to show as card reminder in the frontend , in the card we need to show:

I want to see the log process in the console
