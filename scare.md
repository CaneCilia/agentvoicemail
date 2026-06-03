PS D:\GitDesk\agentchat\src\discord-bot> npm run bot 

> bot
> node src/discord-bot/bot.js

◇ injected env (3) from backend\.env // tip: ⌘ custom filepath { path: '/custom/path/.env' }
D:\GitDesk\agentchat\node_modules\openai\client.js:143
            throw new Errors.OpenAIError('Missing credentials. Please pass an `apiKey`, `workloadIdentity`, `adminAPIKey`, or set the `OPENAI_API_KEY` or `OPENAI_ADMIN_KEY` environment variable.');
            ^

OpenAIError: Missing credentials. Please pass an `apiKey`, `workloadIdentity`, `adminAPIKey`, or set the `OPENAI_API_KEY` or `OPENAI_ADMIN_KEY` environment variable.
    at new OpenAI (D:\GitDesk\agentchat\node_modules\openai\client.js:143:19)
    at new module.exports (D:\GitDesk\agentchat\node_modules\openai\index.js:4:10)
    at Object.<anonymous> (D:\GitDesk\agentchat\backend\services\whisperService.js:4:16)
    at Module._compile (node:internal/modules/cjs/loader:1730:14)
    at Object..js (node:internal/modules/cjs/loader:1895:10)
    at Module.load (node:internal/modules/cjs/loader:1465:32)
    at Function._load (node:internal/modules/cjs/loader:1282:12)
    at TracingChannel.traceSync (node:diagnostics_channel:322:14)
    at wrapModuleLoad (node:internal/modules/cjs/loader:235:24)
    at Module.require (node:internal/modules/cjs/loader:1487:12)

Node.js v22.17.1


Dont need OPENAI for transcription ,use Deepgram


code:
# For more Python SDK migration guides, visit:
# https://github.com/deepgram/deepgram-python-sdk/tree/main/docs

import os
from dotenv import load_dotenv

from deepgram import (
    DeepgramClient,
)

load_dotenv()

# Path to the audio file
AUDIO_FILE = "callcenter.wav"

API_KEY = os.getenv("DEEPGRAM_API_KEY")

def main():
    try:
        # STEP 1 Create a Deepgram client using the API key
        deepgram = DeepgramClient(api_key=API_KEY)

        with open(AUDIO_FILE, "rb") as file:
            buffer_data = file.read()

        # STEP 2: Call the transcribe_file method with the audio file and options
        response = deepgram.listen.v1.media.transcribe_file(
            request=buffer_data,
            model="nova-2",
            sentiment=True,
            # intents=True,
            # summarize="v2",
            # topics=True,
        )

        # STEP 4: Print the response
        print(response.to_json(indent=4))

    except Exception as e:
        print(f"Exception: {e}")

if __name__ == "__main__":
    main()


Transcribe into text , then need to extract the information and Assign the remainder from the voice message

No OPENAI tools = dont have billling materials 