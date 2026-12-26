# infodump

Check browser, software, and hardware config information.

Source code of the infodump.io site: a static single-page app that shows what
your browser reports about itself, all on one page, in a dark monospace
interface. The information is grouped into panels (Browser, Operating System,
Device, Display, Graphics, Network, Performance, Locale & Time, Preferences,
Security, Consistency, Permissions, Storage, Audio, Media, Fonts, Web APIs,
CSS & JavaScript, Hardware Tests, Plugins, Canvas, Snapshots) laid out in
columns. Click any value to copy it, drag panels by their header to arrange the
page however you like, and search for a panel _or a value_: "nz" finds the row
that says NZ and marks it. `/` jumps to the search box, and a link can carry
the search (`/?q=apple+m4`).

Nothing on the page asks for a permission until you press something. Camera,
location, notifications and the like are only _read_ (Permissions panel). A
permission that is still "prompt" has an **Ask** button (and a granted
notification permission a **Test** button), and the Hardware Tests panel's
microphone and camera tests ask when you press Start. The WebRTC test contacts
Cloudflare's STUN server (`stun.cloudflare.com`), and only when you press
Check. The Fingerprint chip under the search box marks how much each value helps
sites recognise you.

## Development

Requires Node.js 22.12 or newer (`.nvmrc` pins the version used in CI).

```sh
git clone https://github.com/BrandonRush/infodump.git
cd infodump
npm install
npm run dev      # dev server with hot reload
```

| Command           | What it does                                  |
| ----------------- | --------------------------------------------- |
| `npm run dev`     | Start the Vite dev server                     |
| `npm run build`   | Production build into `build/`                |
| `npm run preview` | Serve the production build locally            |
| `npm test`        | Run the tests once (Vitest + Testing Library) |
| `npm run lint`    | ESLint                                        |
| `npm run format`  | Format everything with Prettier               |

## How it works

- **Stack:** React 19, Vite, Sass, Vitest. Search uses
  [Fuse.js](https://www.fusejs.io), and browser/OS parsing uses
  [Bowser](https://github.com/bowser-js/bowser).
- **Layout:** panels are balanced into 1, 2 or 3 columns by window width
  (`src/app/hooks/useColumnCount.js`, `src/app/utils/columns.js`). Searching
  hides non-matching panels rather than re-flowing the rest, and locks dragging
  until the search is cleared.
- **Search:** Fuse.js finds panels roughly (title, summary, row names and
  `keywords`), and `src/app/utils/search.js` also looks at what each row says:
  every word of the query has to be in the row's name, keywords or value, in any
  order, and the rows it finds get `matched` (drawn with a bar down the side).
  Values are read the way snapshots read them, so an async row is searched once
  its value has arrived (the search runs again when one does, see
  `subscribeResults` in `src/app/hooks/useAsync.js`). Hidden panels stay
  mounted, which is why their values load. One letter is not searched for
  values. The query is kept in the address as `?q=` (`history.replaceState`, no
  history entry per keystroke).
- **Dragging:** panels can be dragged by their header, or with the keyboard via
  the grip button (Space to pick up, arrow keys to move, Space to drop, Escape
  to cancel), within and between columns, using
  [dnd-kit](https://dndkit.com). Where a panel lands depends only on where the
  pointer is (`src/app/utils/collision.js`): the column is chosen by x position
  and the panel by y, so moving a panel can't change which column it's over.
  The arrangement is saved in `localStorage`
  (`infodump.layout`, one per column count, since a three-column arrangement
  means nothing on a phone) and a "Reset layout" button appears once it has been
  changed. Saved layouts are reconciled against the current panels, so new panels
  still show up. See `src/app/components/PanelBoard/` and
  `src/app/utils/layout.js`.
- **Theme:** dark only, by design, with no switch. Colors are named by role in
  `src/styles/utils/_colors.scss` (`tone('surface')`, `tone('accent')`, ...).
  The whole site is monospace and panels have sharp corners.
- **Panels** are plain objects in `src/app/data/` (one file per panel) listing
  `{ name, value }` rows. A `value` can be a literal or a function (make it a
  function if it can change: see "Refreshing" below); add
  `variant: 'auto'` to run an async function on page load, or `variant: 'fetch'`
  to run it when the user presses a button, and `variant: 'header'` for a
  sub-heading row. `art` (a path, or a function returning one) names a one-color SVG logo for the panel header (only
  the Browser and Operating System panels have one). It is painted in the
  theme color through a CSS mask, so only the shape of the file matters; the
  sources are credited in `THIRD-PARTY-NOTICES.md`. A row whose value wraps onto
  several lines can set `weight` so the default column balancing allows for it.
  Rows that only test for a feature can use the `flag()` helper in
  `src/app/data/flags.js`. Everything is feature-detected: a browser that lacks
  an API shows a cross icon (labelled "No Support"), not an error. Values that say yes or no are icons too (see
  `src/app/components/Badge/Badge.jsx`): "Supported", `true` and "granted" are a
  tick, "No Support", `false` and "denied" a cross, "Not Found" a question mark
  and a permission set to "prompt" a dash. The words are the icon's tooltip and
  accessible name, and are what gets copied. To add a panel, create the
  file and list it in `src/app/data/index.js`. The order there is the default
  placement (each panel goes to the shortest column), and the last few are
  ordered to even the columns out, so check the page and `App.test.jsx` after
  adding one.
- **Displays:** a row's `display` says how its value is drawn, instead of as
  text beside its name (`src/app/components/Displays/`). The value is what the
  display needs, not a string:
  - `chip`: a yes/no row packed in beside its neighbours as a pill (two or more
    in a row make a grid; one on its own stays an ordinary row). `flag()` makes
    these. How tall a grid is depends on how its names wrap, which
    `src/app/utils/columns.js` works out when balancing columns.
  - `meter`: used of total, as a bar. `{ fraction, text, note?, icon?, warn? }`
    (Battery, Usage, JS Heap).
  - `tags`: a list as tags. Add `font: true` and each is drawn in its own
    typeface (Installed fonts).
  - `timeline`: `[{ name, start, end, text }]` as a waterfall on one scale
    (Load Timeline).
  - `sizes`: `{ screen, available, window, viewport }` as nested boxes to scale
    (Screen & Window).
  - `same-as`: `{ text, other, otherName }`, a tick and "Same as userAgent" when
    the two match, and the whole text and a cross when they don't.
  - `gpu`: `{ name, vendor?, backend?, raw }`, the graphics card's name with
    its maker and graphics API as tags, parsed out of the long renderer string
    (`src/app/utils/gpu.js`). The raw string is the tooltip and what gets copied.
  - `useragent`: `{ text, tokens }`, the User-Agent string in coloured parts
    (browser, platform, compatibility, device; `src/app/utils/useragent.js`).
  - `hash`: `{ hash }`, a fingerprint as a small mirrored picture beside the
    hash, so two readings can be compared at a glance. The Canvas fingerprint
    is now this 32-character hash rather than the raw image data
    (`src/app/utils/hash.js`).
  - `font-check`: `{ check }`, a box that says whether a typed font name is
    installed. The Installed fonts row also has a sample-text box that draws
    every tag in its own typeface (`src/app/utils/fonts.js`).
  - `signal`: `{ level, text }`, four bars lit by how good the connection is,
    with the type, downlink and round-trip time beside them (Connection).
  - `transport`: `{ http, tls, kex }` as tags, with a "Post-quantum" shield when
    the key exchange mixes in ML-KEM (`src/app/utils/transport.js`).
  - `color`: `{ text, gamut }`, one line ("24-bit · P3 · HDR") with three nested
    bars for sRGB, P3 and Rec. 2020 under it.
  - `pixels`: `{ text, ratio }`, the native resolution with a picture of how many
    screen pixels make up a CSS pixel.
  - `orientation`: `{ text, shape, flipped }`, a little device drawn wide or tall
    (and upside down for the secondary orientations; it is not turned by the
    angle).
  - `segments`: `{ options, active }`, a strip of choices with the current one lit
    (Display Mode).
  - `cores`: `{ count, text }`, a square for each logical core (to 64).
  - `glyph`: `{ text, icon }`, a word with an Ionicons picture before it.
  - `keyboard-layout`: `{ text, rows }`, the layout's name over its top two letter
    rows, as the browser says they type.
  - `test-speakers`, `test-microphone`, `test-camera`, `test-voices`,
    `test-gamepad`, `test-keyboard`, `test-pointer`, `test-screen`,
    `test-motion`: the Hardware Tests panel (`src/app/data/hardwaretests.jsx`).
    Each is a small interactive probe and does nothing until you press it: a tone
    panned left, both or right, or a sweep from 20 Hz to 20 kHz shown against the
    sound card's Nyquist limit; a microphone level bar; a camera preview; a speech
    voice picker; the buttons and sticks of a connected gamepad; the key, code,
    side and typed character of a key press; a pad for touch, mouse and pen (how
    many points at once, which mouse buttons, pen pressure and tilt, the wheel);
    the whole screen in one colour after another to find dead pixels and banding
    (click or arrows to move on, Escape to leave); and a tilt dot and a buzz
    button for phones. Microphone and camera release the device when stopped,
    when the page is left and when it is unplugged. Helpers are in
    `src/app/utils/probes.js`. A browser without the API shows the usual "No
    Support" cross.
  - `test-webrtc`: Check lists the addresses WebRTC would show a website (your
    private ones, the ones the browser hides behind a `.local` name, and the
    public one) and says whether a public address differs from the IP the site
    sees, which is what a VPN is meant to stop. It asks Cloudflare's STUN server
    and only when pressed (`src/app/utils/webrtc.js`).
  - Several rows replace what used to be a few (Browser: the browser, its
    version and its engine; Brands: with the full versions as tooltips;
    Operating System; languages; Fonts Found as "N of M"; Native Resolution;
    Color; Transport; Connection). They keep the old names as `keywords`, so
    searching for "Engine" or "devicePixelRatio" still finds them. The data
    center is shown as its city (`src/app/utils/colos.js`, a table of IATA codes
    that falls back to the code).
  - `snapshot`: the Snapshots panel. "Save snapshot" downloads every readable
    value as a JSON file (`infodump-YYYY-MM-DD-HHmm.json`); "Compare with a file"
    reads a saved one and lists what differs from the page now (change network,
    toggle a VPN or a setting, then compare). It compares a saved file with the
    current page, not two files. The file includes your IP address, so treat it as
    you would any other copy of it. Logic is in `src/app/utils/snapshot.js`.

  A display only draws an object or a list; a plain "No Support" or "Not Found"
  is still the usual icon. Rows can also list extra search terms as `keywords`
  (the merged "Battery" row answers to "Charging", "Usage" to "Quota"), and
  need an explicit `weight` if they are taller than a line. Units live with the
  data (`withUnit`, `formatFrequency` in `src/app/utils/format.js`: "ms", "Mbps",
  "GB", "-bit", "kHz", "×"), and the country is shown with its flag emoji
  (which Windows draws as the two letters).

- **Row fields for the lens, snapshots and permissions:**
  - `risk` is `'high'`, `'medium'` or `'low'`, for how identifying a value is. It
    is not written on each row: the table in `src/app/data/risk.js` is keyed by
    panel title and row name and `withRisk()` attaches it, so rate a new row there.
    The Fingerprint chip under the search box turns the lens on (off by default, kept
    in `localStorage` as `infodump.lens`); a coloured bar then marks the row and a
    legend explains the colours. It is a rough guide, not a measurement.
  - `snapshot: false` leaves a row (or a whole panel) out of snapshots. Use it
    for values that change on their own (load timings, heap, battery, refresh
    rate, downlink, clock offset), for large or personal blobs, and for control
    panels. `describe(raw)` gives a row with an object value its snapshot text.
  - `history` is `{ label, format, sample }`: the row draws a line under itself
    of the last minute of readings (round-trip time, frames per second, JS heap,
    battery). `sample(push)` starts reading and returns what stops it; `poll` and
    `framesPerSecond` in `src/app/data/history.js` make these. It starts when the
    row appears and stops when it goes (`src/app/utils/history.js` keeps the
    readings, so a panel dragged to another column keeps its line).
  - A chip's value can be `{ value, note }` to say a little more than yes or no
    (the camera count, the contrast asked for, what a check found); `describeChip`
    (`src/app/data/flags.js`) turns it into snapshot text. A tag in a list can be
    `{ label, title }`. A chip with a `test` (notifications) becomes a **Test**
    button once the permission is granted.
  - `request` is an async function that asks for a permission and `canRequest()`
    says whether this browser can. A chip whose state is "prompt" gets an **Ask**
    button; the table is in `src/app/data/permissions.jsx` (geolocation,
    notifications, camera, microphone, MIDI, persistent storage). Clipboard
    permissions are deliberately not requestable. Streams opened only to ask are
    stopped at once, and the chip re-reads itself afterwards.

- **Consistency:** a panel of chips (`src/app/data/consistency.jsx`, pure checks
  in `src/app/utils/consistency.js`) that ask whether values which should agree
  do: the platform and the User-Agent's operating system, Client Hints and the
  User-Agent, touch points and the device type, the time zone and the clock, the
  time zone and the country of your IP (needs `Intl.Locale#getTimeZones`; it
  shows a question mark where there isn't one), the language and the language
  list, a real GPU rather than software rendering, no automation flags, the
  browser's own functions rather than replaced ones, and a canvas that reads back
  what was drawn on it (which noise added to hide a fingerprint breaks). A cross
  is something a website could notice; everything is checked locally.
- **Toolbar:** the row of chip-style buttons under the search box
  (`src/app/components/Toolbar/`; the `chip-button` class in
  `src/styles/components/_toolbar.scss`) holds the page-wide controls: Fingerprint
  (the lens) and Refresh. Add a new one there. The header is only the
  title and the search box.
- **Tooltips:** hovering a value (or focusing it with the keyboard) says what it
  means, and hovering an icon says what the icon means ("Supported", "Not
  decided yet: the browser asks the first time a site uses it", "Post-quantum").
  They explain the _value_, not the row: there are no (i) buttons. One tooltip
  (`src/app/components/Tooltip/TooltipLayer.jsx`) serves the whole page by
  reading a `data-tip` attribute, so never use a native `title` (it would show
  a second one). The text's first line is what it says and any further lines
  are muted hints; `data-tip-slow` marks the bare "Click to copy" hint, which
  waits longer. The nearest `data-tip` wins, so an icon's own beats its row's,
  and a `data-tip-context` further up (a row marked by the Fingerprint lens)
  adds its line. To explain a row's values give it a `tip` function, called
  with the value and the note a chip carries (`tipFor` in
  `src/app/utils/tips.js` copes with it throwing or saying nothing);
  `meanings({ code: 'text' })` makes one for coded words and `yesNo(yes, no)`
  for a tick or cross. A display can pass `tip` to its `InlineItem` or
  `StackedItem`, or put `data-tip` on a part of itself. What each icon means is
  the `meaning` in `src/app/utils/status.js`. Touch has no hover, so it gets
  none (the `aria-label`s still apply).
- **Refreshing:** the Refresh chip reads everything on the page
  again without reloading it (change networks or toggle a VPN, plug in a
  device, switch on device emulation in the developer tools, then press it).
  Rows whose `value` is a function are called again, async rows that have run
  (or been revealed) run again in place while the old value stays up, and rows
  nobody has revealed stay as they were. Panel logos are re-read too. For this
  to work a value that can change must be a function (`() => navigator.x`), not
  read once when the file loads, and a cache for something that can change
  during a visit should use `onceUntilRefresh()` from `src/app/data/client.js`
  rather than `once()`. The refresh signal lives in `src/app/hooks/useRefresh.js`.
  `useAsync` (`src/app/hooks/useAsync.js`) caches results by value function;
  `getAsyncResult(fn)` reads a cached result without running it (snapshots use
  this, so unread rows are left out), and its third return value, `reread`, is a
  quiet re-run.
- **Live updates:** rows stay current without pressing refresh (there is no
  switch; it is always on). A row lists what to listen to in `live`, an array of
  `(notify) => unsubscribe` functions, and a changed row re-reads quietly and
  flashes (no flash under reduced motion). The helpers in
  `src/app/data/live.js` cover the usual sources: `onMedia(...queries)` for
  preferences and display modes, `onEvent(target, ...types)` for the battery,
  connection, permissions and devices, `onWindow(...types)` for resize and focus,
  and `onNetworkSwitch` for the server-side rows, which re-fetch Cloudflare's
  trace when you go offline and back or change networks. Anything that depends
  on the window size (Screen & Window and friends) is live rather than
  subscribed to resizing by the page as a whole. See `src/app/hooks/useLive.js`.
- **Modern browsers hide a lot.** The User-Agent string is frozen, so the real
  OS version, architecture and device model come from User-Agent Client
  Hints (Chromium only; see `src/app/data/client.js`). Safari and other
  non-Chromium browsers report less, and those rows show a "No Support" cross or
  a "Not Found" question mark.
- **IP address and HTTP details** are read from Cloudflare's public
  `/cdn-cgi/trace` endpoint (`src/app/data/api.js`): on `cloudflare-ech.com`,
  which can also say whether Encrypted Client Hello was used, then on
  `www.cloudflare.com` if that doesn't answer (`api.ipify.org` is a last resort
  for the address). When neither does, the rows say "Couldn't reach Cloudflare";
  wrap a new row's function in `orUnreachable()` for the same. The app's former backend
  (`api.infodump.io`) no longer exists.

## Deployment

The site runs on Cloudflare as a Worker that serves the built files.
Cloudflare's Git integration (Workers Builds) builds and deploys it from this
repository: every push to `master` goes live, and other branches get preview
URLs. No Cloudflare token is stored in GitHub.

The repository has no Cloudflare config file. When Cloudflare deploys,
`npx wrangler deploy` detects the Vite project and, in its own copy of the
repository, adds what it needs (the Cloudflare Vite plugin and a
`wrangler.jsonc`), rebuilds and uploads the site.

To connect the repository (once): in the Cloudflare dashboard, go to **Workers &
Pages** → **Create application** → **GitHub**, pick this repository, keep the
name `infodump`, set the build command to `npm run build`, keep the default
deploy and preview commands, set the production branch to `master`, and select
**Save and Deploy**.

GitHub Actions (`.github/workflows/ci.yml`) checks every push to `master` and
every pull request: lint, format check, tests and a build. It doesn't deploy.

## Support

Please [open an issue](https://github.com/BrandonRush/infodump) for support.

## Contributing

Please contribute using [GitHub Flow](https://docs.github.com/en/get-started/using-github/github-flow). Create a branch, add commits, and [open a pull request](https://github.com/BrandonRush/infodump).

## License

MIT, see [LICENSE.md](LICENSE.md).
