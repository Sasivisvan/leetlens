# LeetLens Privacy Policy

_Last updated: December 17, 2026_

LeetLens is a browser extension that analyzes code on LeetCode problem pages. Sasivisvan, the developer, does not run any servers and does not collect, store, sell or share your data.

## What stays on your device

| Data | Where it is stored | Purpose |
|---|---|---|
| Settings (AI provider, model, toggles) | `chrome.storage.sync` (your Google account's Chrome sync, if enabled) | Remember your preferences |
| Notes, code snapshots, cached AI results | `chrome.storage.local` | Show them again when you return to a problem |
| Gemini API key (optional) | `chrome.storage.local` | Authenticate *your* requests to Google's Gemini API |

The complexity analyzer, autocomplete, notes and snapshots run entirely in your browser. You can delete all of this data at any time by removing the extension.

The Gemini API key is read only by the extension's background service worker. It is never exposed to web pages, including LeetCode.

## What is sent, and only when you ask

AI features are **optional** and off unless you set them up. When you click an AI action, LeetLens sends the current problem's title, statement and constraints, and for a code review your current code, to the provider **you** chose:

- **Claude Code (local):** sent through Chrome native messaging to the Claude Code CLI installed on your own computer. That CLI then talks to Anthropic under your own account and is governed by [Anthropic's privacy policy](https://www.anthropic.com/legal/privacy).
- **Google Gemini:** sent directly from your browser to `generativelanguage.googleapis.com` with your API key. It is governed by [Google's terms and privacy policy](https://ai.google.dev/gemini-api/terms).

Nothing is sent to the developer or to any other third party.

In Firefox, the add-on declares this as optional `websiteContent` data collection. Nothing is sent until you click **Allow AI data sharing** in the popup and confirm Firefox's prompt. You can withdraw consent at any time in `about:addons` → LeetLens → Permissions.

## What LeetLens does not do

- No analytics, telemetry, tracking or advertising
- No reading of pages other than `leetcode.com/problems/*`
- No browsing history, cookies or credentials collected
- No remote code: all code ships inside the extension package

## Contact

Questions? Open an issue at <https://github.com/Sasivisvan/leetlens/issues>.
