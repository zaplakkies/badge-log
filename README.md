# Badge Log

A free, open-source app that helps scouts in South Africa find badges, keep a
personal log of their progress, and stay motivated.

- **Browse and search** every Meerkat, Cub, Scout and Rover badge and advancement
  level, live from the [SCOUTS South Africa Wiki](https://scoutwiki.scouts.org.za).
- **Tick off requirements** from a checklist built automatically from each wiki page,
  with notes and **photos** as evidence.
- **Log meetings** and tick off what was done there.
- **Catch up on past work**: tick requirements or whole badges off with the date they
  were really done, not just today.
- **See the journey**: from the scout's birth month, the app shows how long they have
  left in their section, when each advancement level opens or is due (for example
  Leaping Wolf before the 11th birthday), and how many requirements a month will get
  them there in time.
- **Logbook helper**: every badge with the date it was finished, each requirement with
  its date, notes and photos. Copy it as text, copy or save photos (named by badge and
  date), or print it / save it as a PDF. Handy for Leaping Wolf and Springbok logbooks.
- **Make plans** with deadlines, and add them to the phone's calendar.
- **Points, levels, streaks and achievements** to make badge work fun. There are no
  leaderboards: scouts only compete with themselves.
- **Works offline** (at camp) and installs on Android, iPhone or a computer
  straight from the browser.
  (see **Me → How to install the app**, or `#/install`, for step-by-step help,
  including what to check when parental controls like Family Link block it).
- **Private by design**: no accounts, no server, no tracking. Everything stays on the
  scout's own device. Backups are a file the scout controls.

> **Not an official SCOUTS South Africa app.** Badge requirements and badge pictures
> are © SCOUTS South Africa. The app fetches them live from the Scout Wiki and does
> not include them in this repository. Ticking things off in the app is the scout's
> own log; leaders still examine and sign off badges in the usual way.

## Running it

There is no build step. Any static web server works:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Offline support (the service worker) needs
`localhost` or HTTPS.

### Publishing

Copy the folder to any static host with HTTPS, for example GitHub Pages
(Settings → Pages → deploy from the `main` branch). Nothing else is needed.

## How it works

| File | What it does |
| --- | --- |
| `js/sections.js` | Which wiki categories and advancement pages belong to each section. **Edit this when the wiki changes.** |
| `js/wiki.js` | Calls the wiki's MediaWiki API, finds badge pictures, caches responses on the device. |
| `js/parse.js` | Turns a wiki page into safe HTML and a requirements checklist. |
| `js/store.js` | The scout's log: badges, ticks, photos, plans, meetings, backups (IndexedDB). |
| `js/age.js` | Age, time left in the section, level windows and the pace target. Section age limits and level age rules live in `js/sections.js` (`ageFrom`, `ageOut`, `LEVEL_AGES`). |
| `snapshot/` | A saved copy of the badge pages (built by `tools/build_snapshot.py` from an offline copy of the wiki). Used only when the live wiki can't be reached and the device has no copy of its own. © SCOUTS South Africa. |
| `js/game.js` | Points, levels, streaks and achievements. All calculated from the log, never stored, so they can't drift or be farmed. |
| `js/views/*.js` | One file per screen. |
| `sw.js` | Offline support. Bump `VERSION` when you add or rename files. |
| `js/config.js` | App name and repository link. |

The checklist reader understands the three layouts used on the wiki: numbered
lists under headings, numbered headings with a paragraph each, and tables with a
column per level (for example the Cub Silver/Gold Wolf challenges). When a page
can't be read, the scout sees the wiki page and can add their own tasks.

Checked against the wiki in December 2026: every advancement level in all four
sections, all Cub challenges, and nearly every interest and scoutcraft badge gave a
checklist. The few that didn't (for example the Recruiter and Attendance badges,
and some licences and adult-training awards) are pages with no list of
requirements on them.

## Ideas for later

- A leader view that imports a scout's backup file to sign items off.
- Badge requirement change alerts when the wiki page is updated.
- Translations (Afrikaans, isiZulu, isiXhosa, Sesotho…).
- Reminder notifications for plan deadlines.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Privacy rules for contributors are in
[PRIVACY.md](PRIVACY.md); please read it before adding any feature that stores or
sends data.

## Licence

The app's code is released under the [MIT Licence](LICENSE). This licence does not
cover content from the Scout Wiki, which belongs to SCOUTS South Africa.
