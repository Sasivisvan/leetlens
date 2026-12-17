# Chrome Web Store listing — LeetLens

Copy-paste source for the Developer Dashboard. Upload `dist/leetlens-<version>.zip` (built with `npm run zip`).

## Store listing tab

**Name** (from manifest): LeetLens — Complexity Analyzer for LeetCode

**Summary** (from manifest, 130/132 chars):
Live time & space complexity analysis inside LeetCode, AI optimal targets via Claude Code or Gemini, smart autocomplete and notes.

**Category:** Developer Tools  **Language:** English

**Description:**

```
LeetLens adds an "Analyze" button to every LeetCode problem. It shows you how fast your solution really is before you hit Submit, in a panel styled to match LeetCode's own light and dark themes.

⚡ LIVE COMPLEXITY ANALYSIS
• Estimates time and space complexity (Big-O) as you type, for C++, Java, Python, JavaScript, TypeScript, Go and C
• Reads the problem's constraints and tells you whether your solution fits the time limit or will likely TLE
• Detects patterns: two pointers, sliding window, binary search, BFS/DFS, DP with memoization, heaps, monotonic stacks and more
• Click any flagged line to jump to the bottleneck in the editor

🎯 OPTIMAL TARGET, NOT THE SOLUTION
• Ask AI for the best achievable time and space complexity for the problem, with the reasoning, but no code and no spoilers (hidden behind a blur until you click)
• AI code review: is your complexity optimal? Which lines are the bottleneck? Which edge cases are you missing?
• Use Claude Code running on your own computer (Opus, Sonnet or Haiku, adjustable effort) or your own Google Gemini API key. The model picker lists the most capable models first
• AI is completely optional: everything else works without it

⌨️ SMART AUTOCOMPLETE
• Turns on suggestions in LeetCode's editor, with language keywords and common methods
• 40+ DSA snippets: fori, bs (binary search), bfs, dfs, uf (union-find), dijkstra, topo, trie, memo, modpow, minpq, dirs and more

📝 STUDY TOOLS
• Per-problem notes, saved automatically
• Code snapshots you can restore with one click (undo still works)
• Problem tab: acceptance rate, hints, related topics and similar questions
• Shortcut: Alt+A opens the analysis, Alt+Shift+A opens notes

🔒 PRIVATE BY DESIGN
• No analytics, no tracking, no servers. Notes and settings stay in your browser
• AI requests go only to the provider you choose, and only when you click

Open source (MIT): https://github.com/Sasivisvan/leetlens

LeetLens is an independent project and is not affiliated with or endorsed by LeetCode.
```

**Graphics:**
- Icon 128×128: `icons/icon128.png`
- Screenshots 1280×800: `store/screenshot-1.jpg` … `store/screenshot-5.jpg`
- Small promo tile 440×280: `store/promo-small.jpg`
- Marquee 1400×560 (optional): `store/promo-marquee.jpg`

**Official URL:** none  **Homepage URL:** https://github.com/Sasivisvan/leetlens  **Support URL:** https://github.com/Sasivisvan/leetlens/issues

## Privacy practices tab

**Single purpose:**
LeetLens helps users solve LeetCode problems by analyzing the time and space complexity of the code in the LeetCode editor, and by adding coding aids (autocomplete, notes, snapshots) to LeetCode problem pages.

**Permission justifications:**

- **storage:** Saves the user's settings, per-problem notes, code snapshots, cached analysis results and an optional Gemini API key locally.
- **nativeMessaging:** Optional. Connects to the user's own locally installed Claude Code CLI (native host `com.leetlens.claude`, installed by the user with an open-source script) so it can answer AI complexity questions. No other native application is contacted.
- **Host permission (generativelanguage.googleapis.com):** Optional. Sends the problem statement, and the user's code when they request a review, to Google's Gemini API using the user's own API key. This happens only when the user clicks an AI action.
- **Content scripts on leetcode.com/problems/*:** Adds the Analyze button, analysis panel and autocomplete to LeetCode problem pages and reads the editor's code to analyze it. No other sites are accessed.

**Remote code:** No, I am not using remote code. All JavaScript is included in the package. The Gemini API returns JSON data only, which is never executed.

**Data usage — collected data types:**
- ☑ **Authentication information:** the optional Gemini API key. It is stored locally and sent only to Google's Gemini API.
- ☑ **Website content:** problem text and the user's code. This is processed locally, and sent to the user-chosen AI provider only on request.
- All other categories: unchecked.

**Certifications** (all three are true):
- ☑ I do not sell or transfer user data to third parties, outside of the approved use cases
- ☑ I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- ☑ I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** https://github.com/Sasivisvan/leetlens/blob/main/PRIVACY.md

## Distribution tab

Free · Public · All regions

## After publishing

The store assigns a new extension ID, different from the unpacked development ID. Add it to `STORE_ID` in `native-host/install.sh`, so that `install.sh` registers the native host for both IDs without needing `--id`.
