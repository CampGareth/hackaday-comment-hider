# Hackaday Comment Hider

A Chromium browser extension that lets you hide or AI-summarise comments from specific users on [Hackaday.com](https://hackaday.com).

Hackaday's comment section has no native filtering or blocking features. This extension adds a small popup where you can maintain a list of usernames whose comments you'd rather not see.

> **⚠️ AI-Generated Code Notice**
> This extension was written with the assistance of an AI coding tool. While it has been tested and works as described, the code has not undergone a full human security or code review. You should not use this extension in a sensitive environment without first reviewing the source yourself. Contributions and reviews are welcome.

---

## Features

- **Hide** comments from blocked users entirely, replaced with a dismissible placeholder
- **Summarise** blocked comments to a 10-word AI-generated summary, so the thread still makes sense in context
- **Show original** button on every placeholder to reveal the full comment on demand
- Summaries are cached locally so each comment is only ever sent to the AI once
- Block list and settings are synced via your browser profile

## AI Backends

Three options are available for the summarise mode:

| Backend | Cost | Requires |
|---|---|---|
| On-device (Gemini Nano) | Free | Vivaldi/Chrome 138+ with Summarization API enabled |
| Claude (Anthropic) | Pay-as-you-go | Anthropic API key |
| OpenAI | Pay-as-you-go | OpenAI API key |

For the on-device option, you may need to enable the flag at `vivaldi://flags/#summarization-api-for-gemini-nano` (or `chrome://flags/` in Chrome).

API usage for comment summarisation is minimal — a typical comment is a few hundred tokens, making the cost a fraction of a cent per summary.

## Installation

This extension is not published to the Chrome Web Store. Install it manually as an unpacked extension:

1. Download or clone this repository
2. Open `vivaldi://extensions` (or `chrome://extensions` in Chrome)
3. Enable **Developer mode** using the toggle in the top-right corner
4. Click **Load unpacked** and select the `hackaday-comment-hider` folder
5. The extension icon will appear in your toolbar

## Usage

1. Navigate to any Hackaday post with a comments section
2. Click the extension icon in your toolbar
3. Type a username into the input field and click **Add**
4. The page will reload automatically and that user's comments will be replaced with placeholders

To switch to summarise mode:
1. Open the popup and select **Summarise to 10 words (AI)**
2. Choose your preferred AI backend
3. If using Claude or OpenAI, paste your API key and click **Save API Key**
4. Reload the page — blocked comments will briefly show a loading indicator, then display a short summary

To reveal a hidden or summarised comment, click the **Show** button on its placeholder.

## Privacy

- **On-device**: comment text never leaves your browser
- **Claude / OpenAI**: blocked comment text is sent to the respective API to generate summaries. No other data is transmitted. Summaries are cached in your browser's local extension storage to avoid repeat API calls

## License

MIT
