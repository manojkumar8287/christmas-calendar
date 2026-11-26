# 🎄 Christmas Countdown

Advent calendar for kids. Play a game, get the magic number, find the door, open it.
Plain HTML/CSS/JS. No build step. Runs on GitHub Pages.

- [How it works](#how-it-works)
- [1. Deploy to GitHub Pages](#1-deploy-to-github-pages)
- [2. Test it (also before December)](#2-test-it-also-before-december)
- [3. Update the texts](#3-update-the-texts)
- [4. Add or change a profile](#4-add-or-change-a-profile)
- [5. Reset and fix problems](#5-reset-and-fix-problems)
- [6. Go-live checklist for 1 December](#6-go-live-checklist-for-1-december)
- [Settings reference](#settings-reference)

## How it works

- Each day (1–25 Dec) one door can be opened. On 4 Dec the game lands on **4**.
- Kid picks a game: 🎡 wheel, 🎰 lucky numbers or 🎁 presents. The game reveals the number, that door starts glowing, a tap opens it.
- Future doors stay locked. Opened doors can be read again any time.
- Missed a day? After today's door, a bonus round gives the missed doors one by one.
- Progress is stored in the browser only (`localStorage`), per profile, per year, per device. Nothing is sent anywhere.
- Texts come from JSON files in `data/`. Edit them on GitHub and the site shows the new text on next load.

```
index.html
css/style.css
js/app.js
data/config.json              profiles + settings
data/profiles/gaurika.json    texts for Gaurika
data/profiles/bhavya.json     texts for Bhavya
```

## 1. Deploy to GitHub Pages

1. Sign in to your **personal** account on github.com → **New repository** → name `christmas-calendar` → **Public** → Create. Do not add a README there.
2. Push this folder:

   ```bash
   cd /Users/manoj.kumar/Work/Study/Experiments/ChristmasCalendar
   git init -b main
   git add .
   git commit -m "Christmas calendar"
   git remote add origin https://github.com/YOUR_USERNAME/christmas-calendar.git
   git push -u origin main
   ```

   Without git: on the empty repo page click **uploading an existing file** and drag in all files and folders, including `.nojekyll`.
3. In the repo: **Settings → Pages → Build and deployment** → Source **Deploy from a branch** → Branch **main**, folder **/ (root)** → **Save**.
4. Open the **Actions** tab and wait for the green tick on "pages build and deployment" (about a minute).
5. Site is live at `https://YOUR_USERNAME.github.io/christmas-calendar/`.
6. On the kids' tablet or phone: open the link → Share → **Add to Home Screen**.

A public repo means anyone with the link can read the JSON files. Keep private details out of the texts.

## 2. Test it (also before December)

Before 1 December the normal link only shows a countdown ("5 sleeps until the first door") and every door is locked. That is correct.

To test any day, add a pretend date to the link:

```
https://YOUR_USERNAME.github.io/christmas-calendar/?date=2026-12-04
```

A yellow **Preview** label appears at the top. This works while `"previewMode": true` in `data/config.json` (the default).

Preview has its own separate progress. Doors opened while testing do **not** count as opened in the real calendar, so there is nothing to clean up afterwards.

### Test checklist

| Step | Expected |
| --- | --- |
| Open the link with `?date=2026-12-04` | Profile picker with Gaurika and Bhavya |
| Pick a profile → **Play** → any game | Game lands on **4**, door 4 glows |
| Tap door 4 | Door swings open, text for day 4 shows |
| Tap door 9 | "Door 9 is still sleeping" |
| Press **Play** again | Bonus round gives 1, then 2, then 3 |
| Change the link to `?date=2026-12-25` | Door 25 can be played |
| Close the tab, open the same link again | Opened doors are still open |
| Switch profile (name button, top right) | Other kid has own doors and own texts |
| Open the link on the kids' device | Same result |

You can also switch dates inside the app: ⚙️ → solve the sum → **Preview date**.

### Test on your Mac without deploying

```bash
cd /Users/manoj.kumar/Work/Study/Experiments/ChristmasCalendar
python3 -m http.server 8000
```

Open <http://localhost:8000/?date=2026-12-04>. Double-clicking `index.html` does not work; the browser blocks loading the JSON files.

## 3. Update the texts

1. On github.com open `data/profiles/gaurika.json` (or `bhavya.json`) → pencil icon ✏️.
2. Change the entry for the day. The number in quotes is the day of December:

   ```json
   "4": {
     "emoji": "✉️",
     "type": "Mission",
     "title": "Letter to Santa",
     "text": [
       "Draw or write a letter to Santa.",
       "",
       "- One thing you **wish** for",
       "- One thing you want to **give**"
     ]
   },
   ```

3. **Commit changes**. Wait for the green tick in the **Actions** tab (about a minute), then reload the app.

Fields:

| Field | Meaning |
| --- | --- |
| `emoji` | Big picture on top, also shown inside the opened door |
| `type` | Small label, any word: Mission, Joke, Riddle, Treat Hunt … (optional) |
| `title` | Headline |
| `text` | One string, or a list of lines |

Formatting inside `text`:

| Write | Result |
| --- | --- |
| `**bold**`, `*italic*` | bold, italic |
| `- item` / `1. item` | bullet list / numbered list |
| `# Heading` | heading |
| `> clue` | highlighted box |
| `\|\|answer\|\|` | hidden until tapped (jokes, riddles) |
| `[text](https://…)` | link |
| `![alt](images/pic.jpg)` | picture (upload the file to the repo first) |
| empty line `""` | new paragraph |

JSON rules that cause most mistakes:

- Every entry ends with a comma, **except the last one** (day 25).
- Every line inside `text` ends with a comma, except the last line.
- Text sits in straight double quotes `"like this"`. For a quote mark inside the text write `\"`.

A door with no entry shows "Surprise coming soon".

You can change a text any time, also for a door that is already opened. The kid sees the new text when tapping the door again.

## 4. Add or change a profile

Add a kid:

1. In `data/config.json` add a line to `profiles` (comma after the previous line):

   ```json
   { "id": "sam", "name": "Sam", "avatar": "🐧", "color": "#4cc9f0" }
   ```

2. Copy `data/profiles/gaurika.json` to `data/profiles/sam.json`. File name must equal `id`. Change the texts.

Change name, emoji or colour: edit `name`, `avatar`, `color` in `data/config.json`.
Leave `id` alone once the kids have started. Progress is saved under the `id`, so a new `id` means all doors closed again.

## 5. Reset and fix problems

### Close all doors of one kid again

In the app: pick the kid's profile → ⚙️ → solve the sum → red button **Reset Gaurika's doors** (shows the name of the current profile).

This resets only that kid, only on that device, and only the mode you are in: with `?date=` in the link it resets the test doors, without it the real ones.

### Wipe everything on one device

Clear the site data for the page in the browser:

- **Chrome / Edge:** lock icon left of the address → Site settings → **Delete data**.
- **Safari on iPhone / iPad:** Settings → Apps → Safari → Advanced → Website Data → search `github.io` → delete.
- **Any desktop browser:** open the developer console and run
  `localStorage.removeItem('christmas-calendar-v1')`, then reload.

### App shows "Oops … has a typo"

The JSON file named in the message is broken, usually a missing comma or quote.

- Fix it: open the file on GitHub → pencil → GitHub marks the faulty line in red → correct → Commit.
- Or undo it: open the file on GitHub → **History** → pick the last working version → **⋯ → View file** → **Raw** → copy everything → paste over the broken file → Commit.
- With git: `git revert HEAD && git push`.

To check a file before committing, paste it into <https://jsonlint.com>.

### Text did not change after an edit

1. **Actions** tab: is the latest run green? Red means the deploy failed; open it and press **Re-run all jobs**.
2. Reload the page.
3. Check you edited the file of the right kid.

### Page shows 404

- **Settings → Pages**: branch `main`, folder `/ (root)`.
- Repo must be **Public** (on a free account).
- `index.html` must sit at the top level of the repo, not inside a sub-folder.
- A fresh deploy can take two minutes.

### Other situations

| Problem | Cause and fix |
| --- | --- |
| Doors opened on the tablet are closed on the phone | Progress lives in each browser separately. Use one device per kid, or open the missed doors again through the bonus rounds |
| Kid opened doors too early | `?date=` was used. Set `"previewMode": false`, then reset that kid's doors if needed |
| Wrong day shown | The app uses the date of the device. Check the device clock. A kid who changes the clock can open doors early |
| Private / incognito window forgets doors | Private windows delete storage on close. Use a normal window |
| Blank page after double-clicking `index.html` | Use the Pages link or the local server from section 2 |
| Everything broken after many changes | Copy a working version back from **History**, or delete the repo files and upload this folder again. Progress on the devices stays untouched |

## 6. Go-live checklist for 1 December

1. All texts for both kids checked with `?date=2026-12-01` … `?date=2026-12-25`.
2. In `data/config.json` set `"previewMode": false` and commit. After that `?date=` is ignored and kids cannot jump ahead.
3. Open the plain link (no `?date=`) on the kids' device. Before 1 Dec it shows the countdown.
4. Add the page to the home screen.

Need to test again later? Set `"previewMode": true`, test, set it back to `false`.

Next year nothing has to be reset: progress is stored per year, so all doors start closed again on 1 December. Only the texts need a refresh.

## Settings reference

`data/config.json`:

| Key | Meaning |
| --- | --- |
| `title` | Heading of the app |
| `catchUp` | `true`: missed doors can be opened later through bonus rounds. `false`: only today's door, missed doors stay closed |
| `previewMode` | `true`: `?date=YYYY-MM-DD` in the link pretends it is that day. `false`: real date only |
| `profiles` | List of kids: `id` (file name, lower case, no spaces), `name`, `avatar` (emoji), `color` |
