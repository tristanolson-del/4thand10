# 4th and 10 Podcast: episode build instructions

Follow these steps for every new episode of The 4th and 10 Podcast.

## Mandatory voiceover rule

Every 4th and 10 podcast voiceover (episode intros, outros, and any AI voiced segment) MUST use Tristan's ElevenLabs voice ID EST9Ui6982FZPSi7gCHi. This is a standing rule from Tristan (Dec 7, 2026). Never skip it and never swap in another voice.

- The API key is in the env var ELEVENLABS_API_KEY. Never print it.
- Match Episode 1's style: an intro of about 24 seconds ("Welcome to the 4th and 10 podcast, episode N. Tristan and Mehdi are here and we're going for it. On deck, ... Let's go!") and an outro of about 14 seconds ("That's a wrap on episode N of the 4th and 10 podcast. Get more takes at fourth and ten dot com. Subscribe on YouTube at 4th and 10 podcast and follow us on Instagram at 4th and 10 podcast. Always going for it."). Spell the web address out as "fourth and ten dot com" so it is read correctly. No music bed.
- If the hosts speak their own open or close tagline, replace those lines with the ElevenLabs versions instead of doubling them. Cut at natural pauses.
- Match the voiceover loudness to the episode audio, leave about 0.65 seconds of silence between the voiceover and the hosts, and export 96 kbps mono MP3 at 44.1 kHz, loudness normalized to about -16.5 LUFS.
- Before publishing, transcribe the first 40 seconds and last 25 seconds of the final MP3 to confirm the ElevenLabs intro and outro are there.

## Cover art

The episode logo goes on as embedded cover art only. Never mix it into the audio.

## Files and pages

- Episode data: src/content/episodes/. Transcript: src/content/transcripts/. Audio: public/podcast/.
- Keep audioBytes and duration in the episode file in sync with the MP3. The Podcast page card and the RSS enclosure at /podcast/rss.xml read those fields.
- Shift show notes and transcript timestamps if the audio offsets move.

## Google Drive copy

Save the final MP3 to Tristan's personal Google Drive (tristanolson@gmail.com), in the Podcast folder inside the "4th and 10" folder.

## Approval

Get Tristan's approval before publishing or posting to social media unless he says otherwise.
