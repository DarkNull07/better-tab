<p align="center"><img src="assets/logo.png" width="112" height="112" alt="BetterTab logo"></p>

<h1 align="center">BetterTab</h1>

<p align="center"><b>A new tab that feels like a quiet place, not another to-do list.</b></p>

<p align="center">
  <a href="https://github.com/DarkNull07/better-tab/releases/latest"><img src="https://img.shields.io/github/v/release/DarkNull07/better-tab?label=release&color=7a86ff" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white" alt="Chrome Manifest V3">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/PRs-welcome-ff7aa8" alt="Pull requests welcome">
</p>

<p align="center"><img src="assets/screenshot.jpg" width="820" alt="BetterTab: a large clock sitting behind rolling hills at dusk, with a search bar and a small dock of apps below"></p>

<p align="center">
  <a href="https://github.com/DarkNull07/better-tab/releases/latest/download/BetterTab.zip"><img src="https://img.shields.io/badge/Download-BetterTab-7a86ff?style=for-the-badge&logo=googlechrome&logoColor=white" height="44" alt="Download BetterTab"></a>
</p>

<p align="center"><b>Set up in about a minute:</b></p>

<p align="center">
  1. Unzip the download and keep the <code>BetterTab</code> folder somewhere it can stay<br>
  2. Open <code>chrome://extensions</code> and turn on <b>Developer mode</b> (top right)<br>
  3. Click <b>Load unpacked</b> and choose the <code>BetterTab</code> folder<br>
  4. Open a new tab and choose <b>Keep it</b> if Chrome asks
</p>

<p align="center"><sub>Full steps, other browsers and updating: <a href="#install-in-chrome">Install in Chrome</a></sub></p>

---

## Why BetterTab

You open a new tab dozens of times a day. Most of the time it's for a split second, on the way to somewhere else. But that split second sets the mood. A wall of tiles, news headlines and notification counts makes you feel busy before you've even started. A blank white page feels like nothing at all.

BetterTab tries to make that moment feel calm. It's built like the home screen of a good TV: a beautiful picture, a big clock tucked *behind* the landscape so it feels part of the scene, and only the few things you actually reach for, waiting quietly at the bottom. Nothing blinks, nothing asks for your attention, nothing tries to sell you anything.

A few ideas guide every decision:

- **Calm first.** The page should feel like looking out of a window, not at a dashboard. Everything that isn't the picture and the time stays small, soft and out of the way until you need it.
- **Yours, not ours.** Your apps, your wallpapers, your layout. Chill and Work modes let the same browser feel different at 11 pm on a Sunday and 10 am on a Monday.
- **Private by default.** There's no account, no server and no tracking. Your settings, notes and watch history live in your browser and never leave it. Even the 3D wallpaper engine runs entirely on your own computer.
- **Fast and light.** It's plain HTML, CSS and JavaScript with no framework and no build step, so a new tab opens instantly.

## Features

**The home screen**
- A large clock that sits behind hills, trees and mountains, with a date above it
- Four built-in wallpapers (Dusk, Glen, Mist and Mountains), each with its own clock position and fade
- Clock colours picked from your wallpaper, plus Default, Dark and a colour picker of your own
- Clock size, weight, fade and position, wallpaper blur, small clock in the top bar, 12/24-hour time
- Text turns dark automatically on light wallpapers so it stays readable
- Night mode that dims everything for late evenings

**3D Wallpaper Engine**
- Turn any photo into a wallpaper with the clock behind the subject
- Uses an on-device depth model (an optional ~27 MB download); your photo never leaves your computer
- Fine-tune the depth, edge softness and clock height, or paint the cut-out by hand

**Apps and search**
- A dock of your own apps: paste a link and the name and icon are found for you
- Import your bookmarks bar as apps in one click (Settings → App bar)
- Bar or Drawer style, drag to reorder, keyboard navigation
- One search box for your apps and the web, with Google, Claude, ChatGPT, Perplexity and more
- Start typing anywhere on the page to search
- Search suggestions as you type (Google, or DuckDuckGo for DuckDuckGo and Brave); pick one with `↑` `↓`
- Bangs: `!yt lofi`, `!gh bettertab`, `!w tokyo`, `!a`, `!r`, `!maps`, `!tr`, `!mdn`, `!npm` and more, at the start or the end; type `!` to see them all
- Type a site (`github.com/…`) and press Enter to go straight there
- Answers right in the bar: `15% of 80`, `5 km to mi`, `$20 to inr`, `€50 in $` (press Enter to copy)

**Command palette** (`⌘/Ctrl` + `K`)
- One box for everything: apps in every mode, open tabs (jump to one), bookmarks and history (if you allow it), maths and currency, and the web
- Every action too: open a settings section, add any widget, save open tabs, focus mode, night mode, export a backup, Chrome's own pages
- Press `?` for every keyboard shortcut

**Focus mode**
- One button in the top bar hides widgets, apps and search and leaves just the picture and the time

**Look & feel**
- Reduce transparency: solid panels instead of frosted glass, much lighter on the GPU (follows the system setting too)
- Custom CSS for anything else you want to change (Advanced settings)
- A greeting above the date ("Good evening, DarkNull")
- Respects Reduce motion, Reduce transparency and Increase contrast

**Modes**
- Chill and Work (and more), each with its own apps, wallpaper and clock
- Optional fully separate setups per mode

**Widgets**
- To-do, Notes, Sticky note, Pomodoro, World clock, Weather, Calendar, Events, App folder
- Countdown: days left until exams, trips and birthdays, the closest one big
- Time left: how much of today, the week, the month and the year is gone, plus your own ranges (a semester)
- Habits: tick daily habits, see the week at a glance and keep streaks going
- Calculator: answers as you type, history, unit conversions (`5 km to mi`, `98.6 f to c`, `180 lb in kg`, `2 acres in m2`) and currency (`$20 to inr`, live rates)
- Saved tabs: save every open tab as a group in one click (and close them), then reopen a group, one tab, or the lot in a new window later
- Frequent & closed: your most visited sites and the tabs you just closed, one click to reopen
- Feeds: headlines from any RSS or Atom feed, with presets (Hacker News, The Verge, BBC, Ars Technica, GitHub Blog, NASA…); read items fade
- Sounds: rain, thunder, waves, wind, fire, a stream, birds and white, pink or brown noise, mixed your way, with mixes and a sleep timer. Made on your computer, nothing downloaded, and it keeps playing when you leave the tab
- Breathe: a guided breathing flower (calm, box, 4-7-8, coherent breathing)
- Quote: a short, properly sourced line each day, or your own
- Analog clock: a calm clock face in any time zone
- Timetable: what class or meeting is on now, what's next and when; paste a whole week as `Mon 09:00-09:50 Maths @ A-101`
- Sizes: 2×2, 2×4, 3×4, 4×2, 4×3 and 4×4 (most widgets offer the new 3×4 and 4×3)
- Gmail accounts: every Gmail account signed in on your browser, one click to each inbox, with unread counts. The nine dots by the title switch it to Drive, Docs, Sheets, Slides, Calendar, Meet, Keep, Photos and more, each opening as that account. It rests as a small Gmail icon and opens on hover (or stays open, or opens on click), in every mode, Work included
- Todoist: today's tasks, the next 7 days, your Inbox, all tasks or any filter (switch from the widget's title), tick to complete with undo, and quick add with Todoist's shorthand (`Call mum tomorrow 6pm p1 #Home`)
- App folders that grow with your apps, or stay a compact square with the rest one click away; right-click → **Open all**, or middle-click the folder
- Drag any app from the bar onto an empty spot of the widget grid and it moves there, off the bar; drag it back onto the bar (or right-click → Move back to the bar) to return it. Hiding widgets puts them back on the bar for the moment
- The widget grid runs all the way down the screen, beside the search bar and the app bar
- GitHub contributions, GitLab, Jira and Pinterest
- Snap to a grid or move freely; several sizes; each has its own small settings menu

**Notes**
- A built-in notes app that opens over the page, with starred notes pinned to the top

**Keep watching**
- Pick up where you left off on Prime Video, Netflix and JioHotstar
- Only what you watch in this browser, saved only on this computer

## Install in Chrome

BetterTab isn't on the Chrome Web Store yet, so you load it yourself. It takes about a minute.

1. **Download it.** Click **[Download BetterTab](https://github.com/DarkNull07/better-tab/releases/latest/download/BetterTab.zip)**, or get `BetterTab.zip` from the [latest release](https://github.com/DarkNull07/better-tab/releases/latest).
2. **Unzip it** somewhere it can stay, for example your Documents folder. You get a folder called `BetterTab`. Chrome loads the extension from this folder, so don't delete or move it afterwards.
3. **Open the extensions page.** Type `chrome://extensions` in the address bar and press Enter.
4. **Turn on Developer mode** with the switch in the top-right corner.
5. **Click "Load unpacked"** (top left) and choose the unzipped folder: the one that contains `manifest.json`.
6. **Open a new tab.** If Chrome asks whether to keep the changed new tab page, choose **Keep it**.

That's it. The BetterTab icon now appears in your extensions list.

> **Works in other Chromium browsers too.** Edge (`edge://extensions`), Brave (`brave://extensions`), Arc, Opera and Vivaldi all support "Load unpacked" in the same way.

### Updating

BetterTab tells you when a new release is out: a small notice appears in the corner of the new tab.

**One click:** press **Update now**. The first time, your browser asks you to pick your `BetterTab` folder and allow BetterTab to edit it (it remembers the folder after that). BetterTab then downloads the release from GitHub, puts the new files in that folder and restarts itself. You can also start it from **Settings → About → Update now**.

**By hand:** download the new release, unzip it over the old folder, then press the **↻ reload** button on BetterTab's card in `chrome://extensions`.

Either way your settings, notes and wallpapers are kept, because they live in the browser, not in the folder.

If you cloned the repository instead, just `git pull` and press reload.

### Uninstalling

Click **Remove** on BetterTab's card in `chrome://extensions`. This also deletes everything BetterTab saved in your browser. If you want to keep your apps, modes and settings, use **Settings → Backup → Export** first (wallpapers you made aren't included in the backup).

## Getting started

- **Add an app:** press **+** in the dock and paste a link. The name and icon fill in by themselves.
- **Edit an app:** right-click it to rename, change its icon, move it to another mode or remove it. Drag to reorder.
- **Switch modes:** use the Chill / Work pills in the top-left corner.
- **Add a widget:** press **+**, open the Widgets tab and pick one. Right-click a widget, or use its gear, for its settings.
- **Change the wallpaper:** open **Settings → Wallpaper**.
- **Change the clock:** open **Settings → Clock** for its position, size and 12/24-hour time. Turn on **Advanced settings** for colour, fade, weight and more.
- **Make your own 3D wallpaper:** **Settings → Wallpaper → 3D Wallpaper Engine → Download**, then **Open**.

### Keyboard shortcuts

| Key | What it does |
| --- | --- |
| `/` or just start typing | Search |
| `⌘/Ctrl` + `K` | Command palette: apps, tabs, actions, bookmarks, the web |
| `?` | Show every shortcut |
| `Enter` | Open the top match (or copy the answer) |
| `Shift` + `Enter` | Search the web |
| `↑` `↓` | Pick a suggestion |
| `Tab` | Finish a `!bang` |
| `⌘/Ctrl` + `Enter` | Open in a new tab (in the palette) |
| `←` `→` | Move between apps in the dock |
| `↑` | Open the app drawer (Drawer style) |
| `Esc` | Close the drawer, a menu or Notes |
| `⌘/Ctrl` + `N` | New note (in Notes) |
| `⌘/Ctrl` + `D` | Star the note (in Notes) |

## Privacy

BetterTab has no backend. It doesn't collect analytics, doesn't use cookies and doesn't send your data anywhere.

- **Settings, apps, notes, widgets and wallpapers** are stored in your browser (`chrome.storage` and IndexedDB).
- **Keep watching** reads only the title, episode, poster and progress from the video player on Prime Video, Netflix and JioHotstar, and saves them on this computer. Turning it off deletes what was saved.
- **Gmail accounts** reads Gmail's own inbox feed (`mail.google.com/mail/u/0/feed/atom`, `/u/1`, …) with your browser's existing Gmail sign-in, to learn which email is at each number. Nothing else is used, and the list is kept on this computer and left out of backups.
- **Update check:** once a day BetterTab asks GitHub (`api.github.com`, repository `DarkNull07/better-tab`) for the latest release, to tell you when a new version is out. It sends nothing about you, and you can turn it off in **Settings → About**.
- **Todoist** uses your personal API token, sent only to `api.todoist.com`. It stays on this computer and is left out of backups.
- **Search suggestions** send what you type in the search bar to Google's (or DuckDuckGo's) suggestion service, the same as typing in the address bar. Turn them off in **Settings → Search**.
- **Exchange rates** for currency answers come from [open.er-api.com](https://www.exchangerate-api.com/docs/free) (no key, nothing about you), at most twice a day.
- **Feeds** are fetched straight from the sites you add.
- **Network requests** are made only for what you use: app icons (from the sites themselves, Google's and DuckDuckGo's favicon services, the App Store, or Brandfetch if you add a key), weather from [Open-Meteo](https://open-meteo.com/), the depth model from Hugging Face when you choose to download it, and the services you connect in widgets (Google Calendar, GitHub, GitLab, Jira, Pinterest). Tokens for those stay on this computer and are left out of backups.

### Why it asks for these permissions

| Permission | Why |
| --- | --- |
| `storage`, `unlimitedStorage` | Save your settings, notes and wallpapers locally |
| `favicon` | Show site icons for your apps |
| `geolocation` | Local weather, only if you allow it (you can type a city instead) |
| `identity` | Sign in to Pinterest for the Pinterest widget |
| `offscreen` | Keep the Sounds widget playing after you leave the new tab |
| Optional: `bookmarks`, `history`, `topSites`, `sessions` | Asked only when you use them: bookmarks and history in the palette, importing the bookmarks bar, Frequent & closed |
| Access to all sites | Find app icons from any site you add, and read watch progress on streaming sites |

## Project structure

```
better-tab/
├── manifest.json        Chrome extension manifest (MV3)
├── newtab.html          The new tab page
├── styles.css           All styles for the new tab
├── engine.html/.css     The 3D Wallpaper Engine page
├── js/
│   ├── app.js           Boot, settings, dock, wallpapers, clock, modes
│   ├── widgets*.js      The widget layer and every widget type
│   ├── notes.js         The Notes app
│   ├── google-widget.js Gmail accounts widget
│   ├── todoist-widget.js Todoist widget
│   ├── search.js        Search bar, engines, bangs and suggestions
│   ├── commands.js      Command palette and shortcut sheet
│   ├── calc.js          Maths, units and currency
│   ├── sound-engine.js  Ambient sounds (runs in offscreen.html)
│   ├── engine.js        3D Wallpaper Engine (depth model + cut-out)
│   ├── palette.js       Clock colours picked from a picture
│   ├── watch-*.js       Keep watching content scripts
│   └── ...              Storage, weather, motion, dialogs and helpers
├── assets/              Icons, fonts and built-in wallpapers
├── tests/               Browser tests (Playwright), run before every release
└── vendor/ort/          ONNX Runtime Web (runs the depth model)
```

There's no build step. Edit a file, press **↻ reload** on the extension card, and open a new tab.

## Tests

`tests/` loads BetterTab into Chromium and uses it the way a person would: typing to search, bangs and answers, the command palette, Focus mode, every widget at every size it offers, the Sounds player, saved tabs, folders, and dragging apps between the bar and the grid. It also checks the code itself: the manifest, that every file a page loads exists, and that every import matches an export. The real network is switched off during tests; the few services used (suggestions, exchange rates, a feed) get canned answers, so a run never depends on a website.

```bash
cd tests
npm ci
npx playwright install chromium
npm test
```

Set `HEADED=1` to watch the browser. GitHub runs the same tests on every pull request and on every push, and before each release.

## Releasing a new version

1. Bump `"version"` in `manifest.json` (for example `1.3.0`), commit and push to `main`.
2. That's it: the **Release** workflow (`.github/workflows/release.yml`) runs the [tests](#tests), then sees a version with no release yet, builds `BetterTab.zip` and publishes the release `v1.3.0` with it. If a test fails, nothing is published. Pushes that keep the version publish nothing.

Pushing a tag (`v1.3.0`) or drafting a release on GitHub (**Releases → Draft a new release**) works too; the tag has to match the manifest.

Within a day every installed copy shows the update notice; **Settings → About → Check now** finds it right away, and **Update now** installs it in place.

## Contributing

BetterTab is open source, and contributions of every size are welcome: a bug report, a typo fix, a new widget, a wallpaper, or a whole new idea.

1. **Fork** this repository and clone your fork.
2. **Load it in Chrome** with *Load unpacked* (see [Install](#install-in-chrome)).
3. **Create a branch:** `git checkout -b my-change`
4. **Make your change**, then reload the extension and check it in a new tab. Run the [tests](#tests) too.
5. **Open a pull request** describing what you changed and why. Screenshots or a short clip help a lot for anything visual.

A few things that keep the project feeling like itself:

- **Keep it calm.** New things should be quiet by default and stay out of the way until needed.
- **Keep it private.** No tracking, no accounts, no sending data to servers unless the user connects a service themselves.
- **Keep it light.** Plain JavaScript modules, no frameworks, no build tools.
- **Respect reduced motion.** Animations should be skipped when the system asks for less motion.

Not sure where to start? Open an [issue](https://github.com/DarkNull07/better-tab/issues) to report a bug, suggest a feature, or ask a question.

## Roadmap

- Publish on the Chrome Web Store
- More built-in wallpapers
- Firefox support
- Sync settings across your computers (optional)

Have an idea? [Open an issue](https://github.com/DarkNull07/better-tab/issues/new).

## Acknowledgements

- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT) runs the depth model in the browser
- [Depth Anything V2 Small](https://huggingface.co/onnx-community/depth-anything-v2-small) (Apache-2.0) powers the 3D Wallpaper Engine
- [Open-Meteo](https://open-meteo.com/) for free weather data
- [Oswald](https://fonts.google.com/specimen/Oswald) and [Inter](https://rsms.me/inter/) fonts (SIL Open Font License)

## License

BetterTab is released under the [MIT License](LICENSE). You're free to use, change and share it.

<p align="center">Made with care by <a href="https://github.com/DarkNull07">DarkNull</a>. If BetterTab makes your new tab a little nicer, a ⭐ on GitHub means a lot.</p>
