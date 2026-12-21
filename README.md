<div align="center">

<img src="icons/icon128.png" width="96" alt="LeetLens logo" />

# LeetLens

**See the Big-O of your LeetCode solution while you type, right inside LeetCode.**

Live time & space complexity · AI-powered *optimal* targets (no spoilers) · DSA autocomplete · notes & code snapshots

<p>
  <img alt="Chrome" src="https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white" />
  <img alt="Firefox" src="https://img.shields.io/badge/Firefox-140%2B-FF7139?logo=firefoxbrowser&logoColor=white" />
  <img alt="Claude Code" src="https://img.shields.io/badge/AI-Claude%20Code-D97757?logo=anthropic&logoColor=white" />
  <img alt="Gemini" src="https://img.shields.io/badge/AI-Gemini%20API-8E75B2?logo=googlegemini&logoColor=white" />
  <img alt="No build step" src="https://img.shields.io/badge/build-none-2cbb5d" />
  <img alt="Tests" src="https://img.shields.io/badge/tests-52%20passing-2cbb5d" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-ffa116" />
</p>

<img src="store/promo-marquee.jpg" alt="LeetLens: know your Big-O before you hit Submit" width="900" />

</div>

---

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

### 📈 Live complexity analysis
An **Analyze** button sits next to *Submit*. It opens a panel over the description pane, styled with LeetCode's own theme, that re-analyzes as you type:

- **Time & space** Big-O estimate, plus a breakdown of *which loop or call* dominates (click `L12` to jump to that line)
- **Time-limit verdict** from the problem's constraints, e.g. `≈ 10⁸ ops at n = 10⁴ → borderline`
- Understands nested / logarithmic / √n loops, sliding windows, monotonic stacks, BFS/DFS, memoization, backtracking, divide & conquer and hidden O(n) calls like `indexOf` or `pop(0)`
- **Pitfall checks**: debug prints, `int` overflow, `(lo+hi)/2`, Java `String ==`, containers passed by value, global/static state shared between test cases, Python recursion limits…
- **Code insights**: lines, functions, nesting, cyclomatic complexity, detected data structures & patterns

</td>
<td width="50%" valign="top">

### ✦ AI: optimal targets, not solutions
Two cards powered by **your local Claude Code** or **your Gemini key**:

- **Optimal for this problem**: the best achievable **time** and **memory** complexity, *why* it's a lower bound, what the constraints allow, and the key technique hidden behind a spoiler blur
- **AI code review**: the real complexity of *your* code, bottleneck lines, edge cases and risks. Hints come as blurred, Socratic nudges, and it **never writes code**
- Results are compared with the static estimate: `Optimal` / `Can improve` badges
- Optimal targets are cached per problem

</td>
</tr>
<tr>
<td valign="top">

### ⌨️ Autocomplete for LeetCode's editor
LeetCode ships Monaco with suggestions **turned off**. LeetLens turns them on and adds:

- **DSA snippets** with tab-stops: `bs` binary search, `sw` sliding window, `bfs`, `dfs`, `uf` union-find, `topo`, `dijkstra`, `memo`, `trie`, `ps` prefix sums, `dirs`, `minpq`…
- Keywords + standard library members (STL, `java.util`, `collections`/`heapq`, JS built-ins)
- Identifiers from your own code
- C++, C, Java, Python, JavaScript, TypeScript, Go

</td>
<td valign="top">

### 🧰 Everything else
- **Problem tab**: acceptance, like ratio, parsed constraints, max acceptable complexity, spoiler-blurred topics & hints, similar questions, *Copy as Markdown*
- **Notes**: per-problem, autosaved
- **Snapshots**: save versions of your code (brute force → optimised), restore with undo support
- **Spoiler-free mode**, light & dark theme, keyboard shortcut <kbd>⌥ A</kbd> / <kbd>Alt A</kbd>

</td>
</tr>
</table>

### 📸 Showcase

<div align="center">
<img src="store/screenshot-1.jpg" alt="Live complexity analysis with the time-limit verdict and the AI optimal target" width="880" />
<br/><br/>
<img src="store/screenshot-2.jpg" alt="AI code review: bottleneck lines, spoiler-blurred nudges, edge cases" width="436" />
<img src="store/screenshot-3.jpg" alt="Autocomplete with DSA snippets in LeetCode's editor" width="436" />
<br/>
<img src="store/screenshot-4.jpg" alt="Problem tab: hints, topics and stats" width="436" />
<img src="store/screenshot-5.jpg" alt="Settings popup: Claude Code or Gemini, both optional" width="436" />
</div>

---

## 🚀 Install

```bash
git clone https://github.com/Sasivisvan/leetlens.git
```

**Chrome, Edge, Brave, Arc, Opera** (any Chromium browser)
1. Open `chrome://extensions` (or `edge://extensions`), enable **Developer mode** and click **Load unpacked**.
2. Select the `leetlens` folder.

**Firefox, Zen, LibreWolf, Floorp** (Firefox 140+)
1. Build the Firefox package: `npm run build:firefox`. This creates `dist/firefox/`.
2. Open `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → pick `dist/firefox/manifest.json`.
   Or run `npm run run:firefox` to start a clean Firefox with LeetLens loaded.
3. If you want AI: click **Allow AI data sharing** in the LeetLens popup. Firefox asks for your consent before any page data leaves the browser.

Then open any problem, e.g. [Two Sum](https://leetcode.com/problems/two-sum/), and click **Analyze** next to *Submit*.

The static analyzer, autocomplete, notes and snapshots work immediately. AI features need one of the two providers below.

---

## 🤖 AI providers

Pick a provider in the extension popup (toolbar icon). The model pickers list **the most powerful models first**.

### Option A: Claude Code on your computer (recommended)

Uses the [Claude Code](https://docs.claude.com/claude-code) CLI you're already signed in to, so there's no API key to paste. The extension talks to it through the browser's native messaging ([Chrome](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging), [Firefox](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Native_messaging)).

```bash
cd leetlens
./native-host/install.sh        # registers the bridge for Chrome, Brave, Edge, Chromium, Arc, Firefox, Zen, LibreWolf…
```

Then reload the extension and press **Test connection** in the popup.

| Model | When to use |
|---|---|
| **Claude Opus** | Most capable, slower. Tricky problems |
| **Claude Sonnet** *(default)* | Fast and accurate. Recommended with **High** effort |
| **Claude Haiku** | Fastest, lightest |

Effort can be set from *Max* down to *Low*. Under the hood each request runs:

```text
claude -p --model sonnet --effort high --tools "" --output-format json --no-session-persistence
```

**All tools are disabled** and it runs in an empty folder (`~/.leetlens/workdir`), so Claude can only read the prompt and reply with text. To remove the bridge: `./native-host/uninstall.sh`.

### Option B: Gemini API (bring your own key)

For people without Claude Code:

1. Get a free key at [Google AI Studio](https://aistudio.google.com/apikey).
2. Paste it into the popup → **Save & verify**.
3. Pick a model. The list is fetched live from the API and ranked with the newest and most powerful (Pro → Flash → Flash-Lite) first.

The key is stored in `chrome.storage.local` and used only by the extension's background worker to call `generativelanguage.googleapis.com`. It is **never exposed to web pages**.

---

## 🧠 How it works

```mermaid
flowchart LR
  subgraph Page["leetcode.com (page world)"]
    UI["Panel UI + toolbar button"]
    AN["Static analyzer<br/>(tokenizer → loop/recursion model → Big-O)"]
    AC["Monaco completion providers"]
  end
  BR["Bridge<br/>(isolated content script)"]
  BG["Background service worker<br/>(builds prompts, holds Gemini key)"]
  CC["Native host → claude CLI<br/>(tools disabled)"]
  GM["Gemini API"]
  UI -- code + language --> AN
  UI -- postMessage --> BR -- chrome.runtime --> BG
  BG -- native messaging --> CC
  BG -- HTTPS --> GM
```

- The **analyzer** (`src/analyzer.js`) is a dependency-free heuristic engine. It strips comments and strings, tokenizes brace languages (or reads Python indentation), builds a model of loops, functions and calls, classifies each loop (linear, log, √n, amortized, traversal, constant), detects recursion shape (memo, tree, graph/grid DFS, backtracking, divide & conquer, exponential), then composes costs through the call graph.
- **Constraints** like `1 <= nums.length <= 10^4` are parsed from the problem statement to estimate operations and the max acceptable complexity.
- **Prompts are built in the background worker** from structured fields, so the page can't change instructions. The system prompt forbids code and solution steps.

> Static estimates are heuristics. Unusual code can fool them, which is why the AI review gives a second opinion.

---

## ⌨️ Snippet cheat-sheet

| Prefix | Inserts | | Prefix | Inserts |
|---|---|---|---|---|
| `fori` / `forr` / `fore` | index / reverse / for-each loop | | `bfs` | grid BFS with `seen` |
| `bs` | overflow-safe binary search | | `dfs` | recursive DFS |
| `sw` | sliding window | | `adj` | adjacency list from edges |
| `tp` | two pointers | | `uf` | union-find (path compression) |
| `ps` | prefix sums | | `topo` | Kahn's topological sort |
| `dirs` | 4-direction offsets | | `dijkstra` | Dijkstra with a min-heap |
| `minpq` / `maxpq` | heaps | | `memo` | memoized recursion |
| `vvi` / `grid2` / `arr2` | 2-D table | | `trie`, `mod`, `modpow`, `sortc` | … |

---

## 🛠 Development

No build step: the folder *is* the extension.

```bash
npm test                 # 52 tests (node:test), no dependencies
npm run icons            # regenerate icons/*.png
npm run zip              # dist/leetlens-{chrome,firefox}-<version>.zip store packages
npm run build:firefox    # dist/firefox/: Firefox build (event page, gecko id, data consent)
npm run lint:firefox     # Mozilla's addons-linter (what addons.mozilla.org runs)
npm run test:firefox     # headless Firefox smoke test over WebDriver BiDi (AI=1 for a real AI call)
node store/design/render.js   # re-render the store screenshots and promo tiles
```

```
leetlens/
├── manifest.json
├── src/
│   ├── analyzer.js      # complexity engine (pure, unit-tested)
│   ├── snippets.js      # autocomplete data per language
│   ├── core.js          # page runtime: editor, storage, problem fetch
│   ├── autocomplete.js  # Monaco completion providers
│   ├── ui.js            # toolbar button + panel
│   ├── main.js          # bootstrap, SPA navigation, shortcuts
│   ├── bridge.js        # isolated-world relay (storage + AI)
│   ├── background.js    # AI routing (Claude Code / Gemini)
│   ├── prompts.js       # AI prompt templates
│   └── models.js        # model catalogues + Gemini ranking
├── styles/leetlens.css  # uses LeetCode's theme variables
├── popup/               # settings: provider, model pickers, toggles
├── native-host/         # Claude Code bridge + installer
├── store/               # Web Store listing copy + graphics
└── tests/
```

---

## 🔒 Privacy

- Everything except AI requests runs **locally in your browser**. Notes and snapshots live in `chrome.storage.local`.
- AI requests send the problem statement (and, for reviews, your code) only to the provider **you** pick: your local Claude Code CLI or Google's Gemini API.
- No analytics, no tracking, no third-party servers.

Full policy: [PRIVACY.md](PRIVACY.md).

---

## 📄 License

[MIT](LICENSE) © Sasivisvan

<div align="center"><sub>LeetLens is an independent project and is not affiliated with LeetCode.</sub></div>
