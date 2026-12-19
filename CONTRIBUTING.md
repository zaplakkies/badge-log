# Contributing

Thanks for helping! Badge Log is deliberately simple so that any volunteer can
work on it: plain HTML, CSS and JavaScript, with no build tools or frameworks.

## Getting started

```bash
git clone <this repository>
cd badge-log
python3 -m http.server 8000
```

Open <http://localhost:8000>. Use your browser's device toolbar to test at phone
size; most scouts use phones.

## Ground rules

1. **Privacy first.** Read [PRIVACY.md](PRIVACY.md). Nothing may leave the device
   except requests to the Scout Wiki.
2. **Don't copy wiki content into the repository.** Badge requirements and
   pictures are © SCOUTS South Africa and are fetched live. The one exception
   is `snapshot/`, a saved copy of the badge pages only, used when the live wiki
   can't be reached. It is built by `tools/build_snapshot.py`; don't edit it by hand.
3. **Don't use SCOUTS South Africa branding** (name as the app name, logos,
   emblems) unless the organisation has approved it.
4. **Be kind to the wiki.** It is run by volunteers. Cache responses, batch API
   requests and never add anything that crawls the whole site.
5. **Keep it friendly for 7-year-olds and 25-year-olds alike**: big tap targets,
   short sentences, works on old phones and slow connections.
6. **No leaderboards or public comparisons between scouts** without a leader-
   controlled, opt-in design that has been discussed first.

## Common tasks

- **A badge is missing or a non-badge page shows up:** adjust the `include` /
  `exclude` patterns for its group in `js/sections.js`.
- **A checklist comes out wrong:** see the three layouts described at the top of
  `js/parse.js`. You can test the reader in the browser console:
  ```js
  const { parsePage } = await import('/js/parse.js');
  const w = await import('/js/wiki.js');
  parsePage((await w.page('Cub Hiking Badge')).html).requirements
  ```
- **Adding a file:** add it to the `FILES` list in `sw.js` and bump `VERSION`.

## Before opening a pull request

- Try the change at phone size, in light and dark mode.
- Try it offline (DevTools → Network → Offline) for anything that loads data.
- Describe what you tested in the pull request.
