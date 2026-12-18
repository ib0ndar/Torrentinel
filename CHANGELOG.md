# Changelog

All notable changes to Torrentinel are documented in this file.

## [Unreleased]

## [1.2.2] - 2026-12-18

### Security

- Raised the minimum Node.js version to 22.24.0. Rebuilding both container images refreshes Google Chrome Stable and Debian security packages.
- Updated semver to 7.8.6 and pinned Cheerio's selector parser css-what to 8.1.0 to address denial of service and selector injection advisories.
- Updated Vite to 8.4.4 to fix remote code execution when the development server is exposed to the network.

### Upgrade notes

- Replace the running container with the new image. For direct installations, update Node.js and Chrome or Chromium before restarting Torrentinel.

## [1.2.1] - 2026-12-05

### Changed

- Torrentinel now runs one integrated Chrome at a time. Trackers that need the browser in the same poll take turns instead of each starting its own Chrome, and a tracker's Chrome closes as soon as its part of the poll is done rather than after the idle timeout. An idle Chrome also closes within a few seconds when another tracker is waiting for it. This keeps memory use to about 400 MiB while Chrome runs; before, two or three Chrome instances could run at once. `BROWSER_MAX_INSTANCES` allows more concurrent instances.
- The supplied Podman Quadlet and Compose file limit the container to 768 MiB of memory.

### Upgrade notes

- Copy the new `Memory=768m` line into your `torrentinel.container` (or `mem_limit: 768m` into your Compose file) if you keep your own copy. If you set `BROWSER_MAX_INSTANCES` above 1, raise the limit by about 256 MiB per further instance.

## [1.2.0] - 2026-12-05

### Security

- Updated Fastify's static-file plugin and its glob dependencies, plus the test suite's WebSocket dependency, to resolve npm advisories.
- Updated better-sqlite3 to 13.2.0 for SQLite 3.54.1 and Patchright to 1.64.3. Both container architectures now ship Google Chrome Stable so ARM64 receives Chrome security updates as well.
- Raised the minimum Node.js version to 22.23.5 and updated CI's Node setup action. The container now uses Debian 13 with available package updates and omits the package managers it does not use at runtime.

### Upgrade notes

- Back up the database and application-data directory together before updating. For a native installation, update Node.js before installing this release.
- If you explicitly set `BROWSER_CHANNEL=chromium` on an ARM64 container, switch it to `auto` or `chrome`.

## [1.1.0] - 2026-11-18

### Added

- Change history for direct subscriptions shows which files were added, removed, or resized when the tracker exposes a file list. The first available list establishes a baseline silently.
- Preview a rule before creating or editing it. Each tracker shows its sample coverage, matching titles, and examples of why other titles were excluded.
- Watch a topic directly from a rule match with the link-and-plus icon. A link with a checkmark opens the existing subscription.
- Choose immediate delivery, a daily digest at 09:00 UTC, or no Telegram alerts for each event category. Subscriptions can also be muted individually while retaining their Activity history.
- Export collections, direct topic links, and rules as a portable watchlist. Preview imports to see duplicate and unsupported entries before applying them. Imported subscriptions begin checking at the next poll.

### Upgrade notes

- Back up the database and application-data directory together before updating. Torrentinel adds the notification preference and digest fields during startup.
- Immediate delivery is the default for existing accounts. Change it under **Settings › Telegram bot**.

## [1.0.2] - 2026-11-01

### Fixed

- A RuTracker topic watched by link shows its poster instead of a banner above it. The cover was the first picture in the release description, which on some topics is a title banner or a link to the same release in another quality. It is now the picture the description floats to the right, as RuTracker's release templates place the poster, and still the first picture when none is floated right. Each RuTracker topic watched by link loads its page once at its next check to pick up the new cover, without reporting a change.

## [1.0.1] - 2026-10-26

### Changed

- Kinozal, Rutor and RuTracker are checked side by side instead of one after another, so a poll takes about as long as the slowest tracker and a slow tracker no longer delays the others. Each tracker still gets one request at a time. If checking one tracker fails unexpectedly, the others still finish.
- A RuTracker poll reads the feed and the 14-day release buffer once, instead of once for every rule group. With 20 rule groups and a full buffer this cuts the time spent matching rules from about 0.9 s to 0.05 s per poll on a desktop computer. When the feed cannot be read, the error is reported on every rule without requesting the feed again for each of them.
- A scheduled poll loads a RuTracker topic watched by link only when the feed lists the topic with a new update time or a different torrent since the page was last loaded, instead of opening every topic in the integrated browser on every poll. Every topic is still loaded at least once a day, which catches edits that keep the torrent and deleted topics, and after any gap in the feed. **Check now** always loads the page. The RuTracker feed is now also read for users who only watch topics by link. **Administration › Diagnostics** shows a skipped page as **Unchanged in feed**.
- The integrated browser closes Chrome once it has been idle for 10 minutes instead of keeping it running between polls, and starts it again with the same profile, cookies and sign-ins for the next check. `BROWSER_IDLE_TIMEOUT_MS` sets the idle time; a value above the poll interval keeps browsers open between polls.

### Fixed

- A gap in the RuTracker feed is no longer missed when a topic updated during an outage appears in the feeds before and after it. Feed entries are now compared by topic and update time, not by topic alone.
- A RuTracker feed coverage gap no longer stays open, with every rule searching again on every poll, because one rule cannot catch up. A rule whose owner has no RuTracker login, or whose catch-up search needs more pages than it reads, reports the problem on that rule and no longer holds the gap open. Rules that already caught up skip their search on later polls, and new rules, which never alert on their first matches, skip it entirely.
- Collections created within the same millisecond are always listed in the order they were created, instead of in either order.
- Switching a tracker's mirror no longer reports every release watched by link as changed. On the subscription's page, **Tracker page** and **Torrent file** move to the new mirror at the next check.

## [1.0.0] - 2026-10-25

### Added

- A button in the sign-in password field shows or hides the password.
- Every other password and token field has the same show or hide button: **Settings › Account**, the password change after a reset or first sign-in, **New user**, **Reset password**, tracker logins and the Telegram bot token.
- The browser tab names the current page and shows the unread count, for example “(3) Series 2026 · Torrentinel”.
- `robots.txt` and an `X-Robots-Tag: noindex, nofollow` header keep an instance that is reachable from the internet out of search engines.

### Changed

- A failed sign-in is shown in the form, above **Sign in**, instead of as a notification in the corner of the screen. When the username or password is rejected, the password field is cleared, marked as invalid and focused for the next attempt.
- The sign-in page's language switch has moved out of the form to the top-right corner. The page opens in the language last used in that browser, whether chosen on the sign-in page or set for the account that signed in there, and otherwise in the browser's preferred language when it is English or Russian.
- While signing in, **Sign in** shows a spinner and keeps its label readable instead of fading out.
- The web interface ships its own typeface, Inter (variable, with optical sizes for large headings, from `@fontsource-variable/inter` 5.3.0 under the SIL Open Font License), so it looks the same on every system. It asked for Inter before but fell back to the system font, such as San Francisco or Segoe UI, wherever Inter was not installed.
- Text uses one scale of seven sizes from 12 to 40 px and four weights; nothing is smaller than 12 px, where some labels were 9 or 10 px. Labels in spaced capitals keep that style at the new sizes.
- A subscription's own page shows a breadcrumb, **Monitor › collection name**, instead of the **Subscription** label and the **Monitor** button, and long release names use a smaller title instead of wrapping over several large lines.
- On the Monitor, a collection's **Edit** and **Delete** buttons sit right after its name instead of among the page actions next to **Add subscription**. On phones they stay in the header menu.
- **Settings** has tabs like **Administration**: **Account**, **Preferences** (language, appearance, start page, pagination and source markers), **Telegram bot** and **Tracker access**, each with its own address such as `/settings/preferences`. `/settings` opens **Account**, and an older `/settings#section` link opens the tab holding that section. The row of section links at the top of the page is gone.
- Form field labels share one style, bold in normal case as on the sign-in page: Settings fields such as **Current password**, dialog fields, and the theme, start page and source marker groups. Small labels above titles and sections, and table headers, keep their spaced capitals.
- The Monitor and the other pages share one page frame, so the title stays in the same place when switching between the Monitor and **Activity**, **Settings** or **Administration**.
- Every Settings control reaches the same right edge instead of stopping at 520 px, 560 px or the full width depending on the section.
- **Enable pagination** is a switch, like the mirror switches in **Administration**, and the start page and source marker choices use radio buttons drawn in the accent color.
- The Monitor's **Status** column shows a badge only for **Needs attention**, **Learning** and **Paused**; the green **Watching** badge on every other row is gone (screen readers still announce it).
- Unread rows on the Monitor and in **Activity** have an accent edge on the left. Read titles are grey at normal weight, and unread titles stay white and semibold.
- A rule's required phrases are light filled tags instead of bordered boxes that looked like buttons.
- A direct subscription no longer repeats its tracker address under the title. When a subscription needs attention, that line shows the reason in red, for rules as well.
- In the sidebar, Monitor no longer gets a second highlight while a collection is open; the open collection carries it. The phone's bottom bar is unchanged.
- The dot next to **Monitor ready** and the poll summary in **Administration › Overview** is green once the schedule is loaded, instead of grey, which looked like "offline". It still pulses while a poll runs.
- In **Administration › Overview**, the selected polling interval sits under the **Polling interval** label instead of past the far end of the slider.
- **Diagnostics** names outcomes, operations and queue states in words, such as **New matches**, **Temporarily unavailable** and **Rule search**, instead of identifiers such as `new-matches`, in English and Russian. Routine results such as **Unchanged** and **Delivered** have a grey badge, so changes and errors stand out, and the retention period reads “7 days” instead of “168 hours”.
- On phones, **Diagnostics** shows each log entry and delivery as a card instead of a table that scrolls sideways. On wider screens the **Source** column has more room for subscription names, and each notification queue entry reads as one item: account and subscription, status, attempts and next attempt, then the last error.
- Drawers explain themselves in a sentence below the title instead of a line of spaced capitals above it (**New collection**, **Edit collection**, **New user**). **Add subscription** names its collection above the title.
- An empty collection shows only “No subscriptions yet”, without filters, search or column headings; **Add subscription** stays in the header. A search without results offers **Clear search**.
- A subscription's page uses the Monitor's words for its state: **Watching**, **Learning**, **Paused** or **Needs attention**. The **State** row is gone, and the collection is shown as text and changed in **Edit**; moving a subscription there does not start a new baseline.
- In a rule's matches, the tracker page icon follows the release title instead of standing beside the magnet and torrent file buttons.
- The **Users** table marks only disabled accounts and pending password changes; active accounts have no badge.
- In **Settings**, the **Account**, **Telegram bot** and **Tracker access** tabs name their section after its content: **Password**, **Bot and chat**, **Logins and mirrors**. **Preferences** says once, above its sections, that changes are saved automatically.
- The **Settings** and **Administration** tab bars keep the active tab in view on narrow screens and fade the edge where more tabs are.
- On phones, **Settings** and **Administration** no longer show the collection switcher at the top.
- The password change after a reset or first sign-in has the sign-in page's language switch and the “At least 8 characters” hint, and its heading no longer ends with a period.
- The **Administrator** choice in **New user** is a switch.
- The web app manifest and the logo files use the sign-in tagline and the page description instead of “Always watching the swarm”.

### Fixed

- The switches in **Administration › Mirrors** can be reached and toggled with the keyboard; their checkbox was hidden from keyboard focus.
- The Monitor's **Last change** column header fits on one line at window widths from 781 to 1240 px; it wrapped onto two.
- English counts use the singular for one: “1 subscription”, “1 release observed”, “1 new match”, “Page 1 of 1 · 1 entry”. Russian collection counts agree with the number: “1 подписка”, “2 подписки”, “5 подписок”.
- All text has at least 4.5:1 contrast in every theme. Status badges, count badges, filter counts and tracker letter badges in Daylight, Paper and Frost were as low as 3.9:1, and so was the subscription count of the selected collection in several themes.
- A subscription address that no longer exists shows one “Subscription not found” page with **Back to Monitor**, instead of an error box and an error notification at the same time.
- The sign-in form no longer jumps up when an error appears.
- The Monitor page has a main landmark for screen readers, like the other pages.
- The version link in the sidebar has a 24 px target.
- Secondary text such as counts, timestamps and hints has at least 4.5:1 contrast in every theme. It was 3.1:1 in the default Sentinel theme and below 4.5:1 in Graphite, Frost, Nebula and Ember.
- Primary buttons use darker gradients in the Sentinel, Graphite, Daylight, Nebula, Ember and Paper themes, so their white labels have at least 4.5:1 contrast across the whole button; it was as low as 1.7:1. Frost and High contrast are unchanged.
- The letters of the Torrentinel wordmark on the sign-in page no longer touch. The large logo in the sign-in background is a plain hexagon in the theme's color, centered behind the mark and wordmark, without the visor that showed as a dark smudge behind the wordmark; it is no longer shown in the stacked layout on narrow screens, where it ran into the form.

### Development

- The container build runs the test suite with 6 workers instead of 2, which shortens image builds on multi-core hosts, especially emulated cross-architecture builds, and allows each test two minutes instead of one.

## [0.9.9] - 2026-10-25

### Security

- Tracker pages are always requested from the tracker's configured mirror: a direct subscription's address now supplies only the page's path and query. Some subscription addresses could previously make the server request a different host, including addresses on the local network, and show part of the response in the subscription. Existing subscriptions need no change; their next check uses the mirror.
- The integrated browser trusts only the tracker's own domains and the mirror each request is made for. Previously the host of any page it was asked to open was trusted from then on as well, including local network addresses. A page on any other host is now refused before any request is made.
- Sign-in no longer locks an account for everyone after repeated failures from different addresses. From 10 failures within 15 minutes, attempts on the account wait their turn, 1 second apart and doubling up to 10 seconds, so the right password still gets in after a short wait while guessing stays at about 100 attempts per account in 15 minutes. An attempt that would wait more than 30 seconds receives HTTP 429 with `Retry-After`. The limits per address and per account from one address are unchanged.
- `GET /api/health`, which answers without signing in, returns only `status` and `database` and no longer reports scheduler counters and timestamps or whether Telegram is configured. It now queries the database, so it fails when the database does not answer.
- Fastify 5.12.7 (from 5.12.5), undici 8.12.3 (from 8.11.2) and Zod 4.6.7 (from 4.4.3) include upstream security fixes, as do the updated copy of undici used by cheerio and fast-uri.

### Development

- Vite 8.3.5 (from 8.2.1) and Vitest 4.1.12 (from 4.1.11) include upstream security fixes for the development server and test runner. Neither is part of the image.

### Upgrade notes

- Monitoring that reads `scheduler` from `GET /api/health` must use **Administration** or the signed-in `GET /api/system/status` instead; `telegramConfigured` is no longer reported. The supplied Docker, Compose and Quadlet health checks test only the HTTP status and need no change.
- There are no configuration or database changes. Back up the database and application-data directory together before updating, as usual.

## [0.9.8] - 2026-10-14

### Added

- Telegram release notifications include a **Subscription** button alongside the tracker and download buttons, linking to `/subscriptions/<id>` on the deployment configured by `PUBLIC_URL`. Direct and rule subscription pages retain their address through sign-in and show configuration and change history with the existing account access checks.

### Upgrade notes

- Set `PUBLIC_URL` to the domain or IP address (including any custom port) reachable from your Telegram client, then restart Torrentinel. If it is unset, the Subscription button is omitted.

## [0.9.7] - 2026-10-04

### Added

- Choose a **start page** under **Settings → Start page**: Monitor (default) or Activity. It opens for `/` and unknown addresses, so it is what you see after signing in at the main address, after the first password change, and when the home-screen app starts. Addresses of a specific page, bookmarks and Back/Forward still open that page.
- Each collection has a **default view**, All (default), Unread, or Errors, set when creating the collection or with **Edit collection**. A collection opens in its default view from the collection list, from `/` and the Monitor link, after it is created, and when it replaces a deleted collection. Changing the default keeps the current view on screen.
- An empty Unread or Errors view says there is nothing unread or nothing needing attention and offers **Show all**, instead of suggesting a different filter or search.

### Changed

- Opening another collection uses that collection's default view instead of keeping the current status filter; search and sort still carry over. Selecting the collection that is already open no longer returns it to the first page.
- **Rename collection** is now **Edit collection**, a panel with the name and the default view.
- `/collections` opens Monitor in the last used collection whatever the start page, and the Monitor link uses it before a collection has been opened. Unknown addresses open the start page instead of Monitor.
- Signing out returns to `/`, so the next sign-in opens the start page. When a session expires or is ended by someone else the address is kept, as before, so signing back in resumes there.
- A deleted or unknown collection's address shows the replacement collection in its own default view instead of the filter in the address.
- `GET /api/collections` returns `defaultFilter`; `POST /api/collections` accepts an optional `defaultFilter`, and `PATCH /api/collections/<id>` accepts `name`, `defaultFilter`, or both. `PUT /api/settings/preferences` accepts `startPage` (`monitor` or `activity`), and the signed-in user includes it.

### Upgrade notes

- Startup adds `users.start_page` (default `monitor`) and `collections.default_filter` (default `all`), so existing accounts keep opening Monitor and every collection opens on All. Earlier releases ignore both columns and run unchanged against an upgraded database.
- Back up the database and application-data directory together before updating, as usual.

## [0.9.6] - 2026-10-04

### Security

- There is no default `admin`/`admin` password any more. A new installation creates `admin` with a random password, saves it in `initial-admin-password` in the application-data directory (readable only by Torrentinel's user), and prints it in the log line starting `First sign-in:` until it is changed; `INITIAL_ADMIN_PASSWORD` chooses it instead. The file is deleted after the first password change. An existing installation that nobody has signed in to yet has its `admin`/`admin` password replaced the same way at startup, and any session that used it ends. Previously whoever reached a new installation first could claim it.
- Requests are answered only when addressed to an IP address, a single-word or local-only name (`.local`, `.lan`, `.home`, `.home.arpa`, `.internal`, `.localdomain`), the host of `PUBLIC_URL`, or a name in the new `ALLOWED_HOSTS`; other names receive HTTP 403 and a log warning. This stops DNS rebinding, where a web page reaches an installation on the visitor's network, for example to try passwords, under the attacker's own domain.
- The supplied Docker Compose file (`TORRENTINEL_BIND_ADDRESS`, default `127.0.0.1`) and Podman Quadlet (`PublishPort=127.0.0.1:8999:8080/tcp`) publish Torrentinel on the local machine only unless configured otherwise.

### Upgrade notes

- If you open Torrentinel under a domain name (for example through a reverse proxy) that is not the host of `PUBLIC_URL`, add it to `ALLOWED_HOSTS` before updating, or the browser shows "Torrentinel does not serve this host name". IP addresses and names such as `nas` or `nas.lan` keep working.
- Docker Compose now publishes on `127.0.0.1`; set `TORRENTINEL_BIND_ADDRESS=0.0.0.0` in `.env` to keep reaching it from other devices. The supplied Quadlet does the same; installations that keep their existing `torrentinel.container` are unaffected.
- Accounts that have already changed their password are unaffected by the first-run password change.

## [0.9.5] - 2026-10-04

### Security

- Personal tracker mirrors are limited to the tracker's own domains (for example `rutracker.net`) and the global mirror. Previously any account could point a personal mirror at any address and make the server request pages on the local network or cloud metadata services, then read part of the response in the subscription title. A stored personal mirror that is no longer allowed is ignored and the global mirror is used instead; Settings explains which addresses are accepted. Administrators can still set any global mirror, including one on the local network.
- Because personal mirrors are limited, an account can no longer feed made-up RuTracker search results into the release buffer that every account's rules read during feed-gap recovery.
- The integrated browser starts Chrome with its sandbox (`BROWSER_SANDBOX`, default `auto`), logs that it did, and falls back with a logged warning only where the environment cannot provide one. The supplied Compose file applies `deploy/torrentinel-seccomp.json` (Docker's default seccomp profile plus user namespaces) so the sandbox works in the container; Podman's default seccomp profile already allows it, so the Quadlet needs no change.
- The integrated browser only navigates to the tracker's own domains and the page it was asked to open, and cannot open further windows. All of its connections, including those of frames in other processes, workers, service workers and WebSockets, go through a proxy inside Torrentinel that resolves host names itself and refuses local and private network addresses for everything except the tracker's own hosts. WebRTC cannot send traffic around the proxy.
- Cover art is downloaded only from public internet addresses, checked again for every redirect and at connection time, unless it comes from the release page's own host. Tracker posts could previously make the server send requests into the local network.
- Sign-in is limited after repeated failures per address, per account from an address, and per account (HTTP 429 with `Retry-After`), and current-password guesses on the password change form are limited per account. Unknown and disabled accounts take as long to reject as a wrong password, so response times no longer reveal which usernames exist. Set the new `TRUST_PROXY` behind a reverse proxy so limits apply per client.
- State-changing requests from other sites are rejected (`Sec-Fetch-Site`, or `Origin` in older browsers), in addition to the `SameSite=Strict` session cookie, which still trusts sibling subdomains.
- Tracker HTTP sessions send cookies only to the host or domain that set them, refuse redirects to local addresses and form re-submission to another host, and stop reading responses above 20 MB. RuTracker catch-up search only follows result pages on the same tracker.
- Magnet and torrent links read from tracker pages are kept only when they are real `magnet:` or `http(s)` links, and the web interface no longer renders any other scheme stored by earlier releases.
- Disabled accounts' subscriptions are no longer checked; previously only their notifications stopped.
- Telegram bot tokens must have BotFather's `<bot id>:<secret>` form.
- The server logs a warning when `PUBLIC_URL` uses HTTPS but `SESSION_COOKIE_SECURE` is `false`.
- Fastify 5.12.5 (from 5.12.1) includes upstream security fixes.

### Upgrade notes

- Personal mirrors outside the tracker's domains stop being used after the update. Ask an administrator to set such a mirror as the global mirror under **Administration → Mirrors**.
- Docker Compose now needs `deploy/torrentinel-seccomp.json` from the same checkout, which the documented `git checkout` update provides. New optional settings: `BROWSER_SANDBOX` and `TRUST_PROXY`.
- Check the log after updating: `The integrated browser runs Chrome with its sandbox.` confirms the sandbox; a warning means Chrome runs without it (see "Integrated browser sandbox" in the README).
- Back up the database and application-data directory together before updating, as usual.

## [0.9.1] - 2026-10-04

### Fixed

- The password change screen explains why a change is needed: after an administrator reset it says so and asks for the temporary password, and administrators created with a temporary password no longer see the first-run "Secure the admin account" wording. `GET /api/auth/me` returns `passwordChangeReason` (`initial`, `created`, or `reset`) while a change is required. The reason is stored in the existing `must_change_password` column, so there is no database change and earlier releases read it as before.
- Back/Forward and reloads return a long collection list (and other pages) to where you were, instead of near the top while the list is still loading.
- Closing details opened from an Unread list moves focus to the entry that took its place (or the selected filter) when the opened entry is no longer listed, instead of losing focus.
- Tracker icons in Diagnostics, Settings, and Administration keep their full width, so they line up across rows.
- When an administrator resets your password or disables your account, or you change your password in another session, the signed-out browser now says so ("An administrator reset your password. Sign in with the temporary password you were given.", and similar) instead of "Your session has expired". The server keeps the reason for ended sessions in a new `revoked_sessions` table and returns it on the next request as `code: "SESSION_ENDED"` with `details.reason`; the sessions themselves are still deleted, so earlier releases are unaffected.
- With a panel open, Tab now also reaches visible notifications, so an error can be read and dismissed without closing the panel; closing a focused notification returns focus to the panel.
- The **Keyboard shortcuts** item is hidden in the account menu on touch-only devices, where it has no use. Arrow keys in menus skip hidden items.

### Upgrade notes

- Startup adds the `revoked_sessions` table (the reason a session was ended, kept until the session would have expired). Ended sessions are still deleted from `sessions`, and 0.9.0 ignores the new table, so it runs unchanged against an upgraded database.
- `users.must_change_password` now stores why a change is required (1 first-run default account, 2 administrator reset, 3 created by an administrator); any non-zero value still means a change is required. Existing rows keep their value.
- `GET /api/auth/me` returns `passwordChangeReason` while a change is required, and a 401 for an ended session carries `code: "SESSION_ENDED"` with `details.reason` (`password-reset`, `password-changed`, or `account-disabled`).
- Back up the database and application-data directory together before updating, as usual.

## [0.9.0] - 2026-10-04

### Added

- Change your own password under **Settings → Account** (current password, new password, confirmation), also reachable with **Change password** in the account menu on desktop and mobile. A successful change keeps you signed in and signs out the account's other browsers and devices.
- Settings opens with shortcuts to each section, and each section states whether it is saved automatically or needs its Save button.
- Tracker access rows in Settings and global mirror rows in Administration show **Unsaved changes** with a **Discard** action while edited. Save is only available when something changed and the values are valid; pressing Enter in a row saves it.
- Keyboard shortcuts on Monitor and Activity: `/` focuses the collection search, `j` / `k` move to the next or previous row (Enter opens it), `a` opens Add subscription, and `?` lists the shortcuts. They are ignored while typing in a field, with Ctrl/Cmd/Alt, and while a dialog, panel or menu is open. **Keyboard shortcuts** in the account menu shows the same list.
- The All, Unread and Errors filters in a collection show how many subscriptions each one holds, and the Activity Unread filter shows the unread total. `GET /api/collections` returns a new per-collection `errorCount` (subscriptions whose last check failed, as listed by the Errors filter).

### Changed

- Administration is split into **Overview** (scheduler, polling interval, RuTracker feed coverage), **Users**, **Mirrors**, and **Diagnostics** tabs, each with its own address (`/admin/overview`, `/admin/users`, `/admin/mirrors`, `/admin/diagnostics`). `/admin` opens Overview.
- Tracker logs and Telegram deliveries are paged on the server with your entries-per-page setting instead of showing only the latest 100 records. The tracker and outcome filters and the pages are kept in the address, so reloads, bookmarks, and Back/Forward return to the same view. The outcome filter lists every outcome recorded in the retention window.
- The notification queue, tracker logs, and Telegram deliveries show subscription names (rule phrases or the release title) instead of only numeric IDs, falling back to the ID when the subscription no longer exists.
- Notifications stack (up to three, newest at the bottom) instead of replacing each other and sit above the mobile bottom bar. Confirmations close after four seconds, or later while hovered or focused; errors stay until closed with their close button (or Escape) and are cleared when you sign in or out. Screen readers announce confirmations politely and errors immediately.
- Detail panels and forms that slide in from the side keep keyboard focus inside while open, start on the close button (or the first field), lock page scrolling, and return focus to where you were when closed.
- Background refreshes (collections, Activity, open details, scheduler status and the Telegram link check) pause while the browser tab is hidden and refresh once when you return.
- Filter buttons report which one is selected to assistive technology, and icon-only buttons have accessible names.
- The collection search field shows the short placeholder **Search** (Russian: «Поиск»), which fits on phones in both languages; screen readers still announce it as "Filter this collection" («Поиск в коллекции»).

### Fixed

- Tracker logins and the Telegram bot token are now entered in real forms, which removes the browser's "Password field is not contained in a form" warnings.
- Saving one tracker access row no longer discards unsaved edits in the other rows.
- Opening another page now starts at the top instead of keeping the previous page's scroll position; filter, sort and page changes keep the position.
- A member who reaches an old `/admin` address with Back/Forward now also gets the Monitor address in the address bar.
- Long outcome badges such as `temporarily-unavailable` wrap inside their column in the Diagnostics tracker logs instead of overflowing it.
- The Activity page no longer scrolls sideways on phones (and by a few pixels on tablets) when an entry shows a title change.
- On phones, the tracker choices in Add subscription and in a rule's edit form stack in one column instead of spilling past the panel's edge.

### Development

- `npm run check:ui` checks the main pages for layout problems at phone, tablet, and desktop widths and in Russian against an isolated fixture with fictional data, and saves screenshots to `output/ui-check/` (see CONTRIBUTING.md; needs Chromium or Chrome, not run in CI).
- The Settings and Administration pages are split into smaller section and tab components without changing their behavior.
- The web interface takes tracker choices, names, and capabilities from `GET /api/trackers` (loaded once per session, refreshed after tracker access or global mirrors are saved) instead of hard-coded lists; a tracker without marker assets gets a neutral letter badge.
- Tests no longer print Node's "localStorage is not available" warning: test workers run without Node's experimental Web Storage, so jsdom tests use jsdom's storage, which is cleared after each test.

### Upgrade notes

- No database changes; 0.8.0 runs unchanged against the same database. Back up the database and application-data directory together before updating, as usual.
- Changing your own password now signs out your other sessions, including after the forced first sign-in change.
- New administrator API endpoints: `GET /api/admin/diagnostics/observations` and `GET /api/admin/diagnostics/deliveries` (paged with `page` and `pageSize`) and `GET /api/admin/diagnostics/queue`. `GET /api/admin/diagnostics` is unchanged for other clients. `GET /api/collections` adds `errorCount` per collection.

## [0.8.0] - 2026-10-02

### Added

- Activity view (sidebar and mobile bottom bar) listing changes across all collections, newest first and grouped by day, with Unread and All filters, an unread badge, and Load more. Subscriptions marked unread by hand appear in a separate "Marked unread" group, and the badge counts exactly what the Unread view lists (unread changes plus those reminders). Opening an entry shows its details and marks it read.
- Mark all read for a collection (header, or the more-actions menu on mobile) and for everything (Activity), after a confirmation that states how many subscriptions are affected. Reminders set with Mark unread are cleared too.
- The selected collection, status filter, search, page, and sort are kept in the address (`/collections/…`), so reloads, bookmarks, new tabs, and Back/Forward return to the same view. Opening the app returns to the last used collection.
- Sort control in the collection list: Last change (default), Name (A–Z), or Needs attention first. Sorting runs on the server, so pages stay complete.
- Change history in subscription details shows what changed: the old and new title, and links to the new and previous magnet and torrent file. Rule events list the matched releases.
- Magnet and torrent-file actions for each rule match, in fixed columns that stay aligned when some matches lack one of them.

### Changed

- The collection list shows Last change instead of Last check (No changes yet when there are none); the last check is shown when hovering the time.
- Unread subscriptions keep their link or rule icon and show an accent dot, instead of replacing the icon with a bell.
- Page navigation is hidden when everything fits on one page, the top navigation is a single compact line, and Entries per page moved below the list. The mobile area above the list is much shorter.
- Collections in the sidebar and the mobile strip are links, so they can be opened in a new tab.
- The account control at the bottom of the sidebar now opens an account menu with Sign out, instead of signing out immediately.
- Mobile bottom navigation adds an Account item with the scheduler status, Sign out, and the release version.
- On mobile Monitor, the collections strip is a single row of compact chips (name and unread count) with the New collection button at the end, using less than half the previous height. The selected collection is kept in view.
- On mobile, Settings and Administration show a compact one-line collections switcher with the current collection. Expanding it reveals the collections strip.
- The sign-in form no longer pre-fills the default `admin` credentials.
- Rename, tracker-page, and sign-out actions use dedicated pencil, external-link, and sign-out icons.

### Fixed

- Subscription status badges, including Needs attention, are visible again on mobile, as are status badges in Settings and Administration.
- Collections can be renamed and deleted on mobile from a new more-actions menu in the collection header.
- When a session expires or becomes invalid while the app is open, the interface returns to the sign-in form with a single "Your session has expired" message and the username pre-filled, instead of repeatedly showing "Authentication required" errors.
- Members asked to change a temporary password (new accounts and administrator resets) no longer see the first-run "Secure the admin account" wording; the form asks for the temporary password. The password change screen also offers Sign out.
- A request that reports a required password change now opens the password change form instead of showing repeated errors.
- The Russian search field in the collection toolbar reads "Поиск" instead of "Поиск в коллекции", which was cut off on phones.

### Upgrade notes

- Startup adds the `idx_events_user_created` index on `subscription_events` for the Activity view. There are no table or column changes, and 0.7.0 runs unchanged against an upgraded database. Back up the database and application-data directory together before updating, as usual.
- New API endpoints: `GET /api/activity` and `POST /api/activity/read`. `GET /api/subscriptions` accepts `sort=changed|name|attention`, and `GET /api/collections` returns `activityCount` per collection.

## [0.7.0] - 2026-10-02

### Added

- Appearance setting in Settings with eight color themes, saved per account: Sentinel (the existing theme and the default), Graphite, Frost, Nebula, Ember, Daylight, Paper, and High contrast.
- Auto theme that follows the device's light or dark mode (Daylight or Sentinel) and switches immediately when the device changes.
- Theme previews in Settings. A selected theme applies immediately and reverts if it cannot be saved.
- The browser toolbar color follows the active theme. The last used theme is applied before the interface loads, so light themes do not flash dark on reload.

### Changed

- All interface colors now come from theme tokens, and translucent tints are derived with `color-mix()`. Sentinel looks the same as before.

### Upgrade notes

- Adds a `theme` column to `users` with the default `sentinel`, so existing accounts keep their current appearance.
- Theme colors use CSS `color-mix()`, which requires Chrome or Edge 111, Safari 16.2, Firefox 113, or later.

## [0.6.1] - 2026-10-01

### Changed

- Consolidated desktop navigation and collections into one 260 px sidebar, giving the Monitor workspace 244 px more horizontal space.
- Collections remain available in Settings and Administration. Selecting a collection returns directly to Monitor, while Settings and Administration stay near the bottom of the sidebar.
- Collection selection, search, filters, and pagination remain available when switching pages. Subscription requests pause outside Monitor while collection counts continue to refresh.
- Mobile pages retain bottom navigation and expose collections and the New collection action above the page content.

### Fixed

- Administration controls, mirrors, and tables fit narrower desktop widths without overflowing the page.
- Added coverage for collection navigation between Monitor, Settings, and Administration.

### Upgrade notes

- No database schema changes. Existing collections, subscriptions, account preferences, and integrations are preserved.

## [0.6.0] - 2026-09-30

### Added

- Persistent SQLite notification outbox with transactional release/event recording, leased delivery work, restart recovery, exponential retries, and Telegram rate-limit handling. Pending work does not expire; successful queue receipts are retained for seven days.
- Administration view of pending notifications, attempts, next retry time, and sanitized failure details.
- Server-side collection pagination, Unicode-aware search, unread/error filtering, total counts, and deterministic ordering. Pagination is enabled by default and can be disabled per account in Settings.
- Settings dropdown for the default entries per page, plus fast collection-page controls for 10, 20, 50, or 100 entries, saved per account, with first/previous/next/last navigation.
- Mirrored page count and first/previous/next/last controls below the subscription list, synchronized with the top navigation and hidden when pagination is disabled.
- English (default) and Russian interface languages, saved per account, including localized dates, dialogs, change history, and Telegram release messages. Release titles, phrases, and other user content remain unchanged.

### Changed

- Workspace, Subscription Inspector, Settings, Administration, authentication screens, and shared UI/formatting are separate modules; `src/App.tsx` now only coordinates authentication, routing, and the application shell.
- Backend route handlers are separated into authentication, collections, subscriptions, settings, administration, and system modules.
- Rule matches, history, and queued notifications are committed together after enrichment, eliminating the crash window between recording a release and delivering it.
- Collection activity ordering has a dedicated SQLite index. Search/filtering operates on the full collection even with pagination disabled.
- Updated transitive brace-expansion and fast-uri dependencies to resolve current dependency audit advisories.

### Delivery and upgrade notes

- Delivery is at least once, not exactly once: Telegram does not expose idempotent send keys. A crash after Telegram accepts a message but before SQLite records the receipt may cause a duplicate on retry.
- Notifications remain pending when a bot/chat is unavailable and resume after configuration is restored. Deleted subscriptions cancel their pending notifications; disabled users are not sent notifications.
- Back up the database and application-data directory together before updating. Startup adds the outbox table, activity index, and per-user language/pagination/page-size columns. Existing accounts default to English and 50 entries per page. Previously lost notifications cannot be reconstructed automatically.
- The corrected 0.6.0 release replaces the initial 25/50/100/200 page-size options with 10/20/50/100 and adds the default-size dropdown in Settings. Existing saved 25/200 preferences migrate to 20/100; 50 and 100 remain unchanged.

### Fixed

- Collection page-size controls use a label above the dropdown, aligned with the status-tab text. Page counts and arrow controls align as a group, mirrored above and below the subscriptions.
- Compact subscription columns prevent horizontal overflow at narrower desktop widths.
- Language and pagination preferences use compact, aligned 200 px dropdowns and distinct rows, with a divider separating the pagination toggle from the default page size. Labels and dropdowns stack on small screens.
- Removed redundant explanatory text from the Settings language section.
- Mobile administration headers wrap translated labels correctly; drawers render outside the animated page so navigation cannot cover their actions. Toasts do not intercept clicks.

## [0.5.6] - 2026-09-29

### Changed

- Extracted rule matching, direct-snapshot baseline decisions, workspace loading, status polling, dialogs, and icons into focused modules.
- Rule matching normalizes titles and phrases once per evaluation, reuses SQL statements, and avoids repeated array copying and rule lookups.
- Overlapping rules reuse successful detail requests within the same user, mirror, tracker, and polling run while retaining separate notifications and diagnostic observations.
- Administration counts collections and subscriptions independently using existing indexes rather than multiplying rows in a join.
- Workspace refreshes request lightweight subscription summaries; the existing full list and detail responses remain available.
- Manual rule checks evaluate only the selected subscription. Tracker-wide feed gaps remain unresolved until a full poll completes recovery for all active rules.
- Container builds now verify release metadata and run the complete backend/frontend test suite before producing the production image.

### Fixed

- Concurrent manual and scheduled direct checks share in-flight work, preventing duplicate events and notifications. Responses superseded by subscription edits are ignored.
- Shutdown cancels queued checks and waits for active scheduler work before closing the database.
- Collection changes cancel superseded requests and clear old rows; late responses and obsolete errors cannot overwrite the current workspace.
- Status refreshes use one adaptive interval and coalesce overlapping requests.
- Concurrent dialogs are queued, reset their input values, and settle pending requests on unmount.
- Updated the compatible Undici dependency and Vitest patch release to address dependency audit findings.

## [0.5.5] - 2026-09-29

### Added

- The sidebar brand mark's amber watch light sweeps across its visor while a tracker poll, an administrator Run now, or a subscription Check now is in progress. With reduced motion enabled, the visor shows a steady glow instead.
- A full-bleed maskable app icon for Android home screens. The Apple touch icon is also full-bleed, so iOS applies its own corner mask.

### Changed

- The Sentinel visor mark replaces the download-arrow icon across the web app, favicon, installable app icons, lockups, screenshots, and social preview.
- The favicon has its own navy plate, keeping it legible on light and dark browser tabs. Icon URLs are versioned so browsers and installed apps pick up the new artwork.

## [0.5.4] - 2026-09-11

### Changed

- Unread activity now uses the original yellow bell icon to the left of the subscription name, together with bold text. Read subscriptions return to their normal link or rule icon; the separate unread dot is removed.

## [0.5.3] - 2026-09-10

### Changed

- Subscription activity now uses one unread state, with a dot and stronger title text. Subscription type icons remain stable, and monitoring badges report only operational status.
- Opening subscription details marks activity read; the details retain a Mark unread action for reminders. Collection counts and the Unread filter use the same state.
- Removed the separate Updated filter, update indicators, and permanent read/unread row toggle.

### Fixed

- Opening details acknowledges and returns activity atomically so later events remain unread. Background refreshes preserve manually unread reminders.
- Existing pending update flags migrate to unread reminders without losing change history or previously unread events.

## [0.5.2] - 2026-09-09

### Added

- An account-specific Source markers setting for choosing website favicons or abbreviation badges, with favicons enabled by default.

## [0.5.1] - 2026-09-09

### Changed

- Tracker source markers now use the favicons published by Kinozal, Rutor, and RuTracker instead of generic letter badges.

## [0.5.0] - 2026-09-08

### Added

- A persistent Patchright browser inside the Torrentinel process, replacing the external FlareSolverr service and its unauthenticated browser-control port.
- Architecture-aware browser packaging with Google Chrome on `linux/amd64` and Patchright Chromium on `linux/arm64`.
- Per-user Kinozal browser profiles, browser-native login, reusable authenticated sessions, and bounded retry backoff.
- A lazy browser fallback for Rutor challenges that returns to the lower-overhead HTTP path after seeding reusable clearance cookies.
- Focused coverage for browser-session reuse, login submission, challenge handling, Rutor fallback, lifecycle cleanup, and restart recovery.

### Changed

- Docker Compose and Podman now deploy one self-contained Torrentinel container with a private virtual display and 512 MiB of shared memory.
- RuTracker detail monitoring and authenticated feed-gap recovery share serialized, persistent browser sessions.
- Browser profiles are retained with the encryption key and cover cache in the application-data volume and are included in paired backups.
- Dependency installation and production pruning no longer wait for npm audit or funding network calls during container builds.

### Removed

- The FlareSolverr client, sidecar container, private network, URL setting, timeout setting, and standalone Quadlet.

### Fixed

- Stale Chrome profile locks are removed only when their control socket is no longer active, allowing safe recovery after a container restart.
- Current Fastify URL-validation dependencies include the available schema-validation and URI-normalization security fixes.

## [0.5.0-integrated.4] - 2026-09-04

### Added

- A lazy, persistent in-container browser fallback for Rutor when its HTTP fast path receives an HTTP 403 or recognizable interactive verification page.
- Focused transport tests covering the normal HTTP path, browser fallback, clearance reuse, lifecycle cleanup, and non-challenge failures.

### Changed

- Successful Rutor browser clearance now seeds cookies and the browser user-agent back into the existing HTTP session, allowing later requests to return to the low-overhead path.
- Rutor browser resources are created only after a challenge and are closed through the standard tracker-plugin shutdown lifecycle.

### Fixed

- Dependency installation and production pruning no longer wait for npm audit or funding network calls during container builds.

## [0.5.0-integrated.3] - 2026-09-04

### Added

- Browser-native form submission for authenticated trackers without exposing a browser-control port.
- Per-user Kinozal browser profiles that retain login and challenge-clearance state across application restarts.
- A 15-minute retry backoff after a failed Kinozal browser or login attempt, preventing every rule from repeating the same blocked request.

### Changed

- Kinozal login, direct monitoring, and rule discovery now use the in-process Patchright browser instead of the plain HTTP transport.
- The experimental multi-architecture image is published separately from the stable channel as `bah0/torrentinel:v0.5.0-integrated.3`.
- Stale Chrome profile locks left by a container restart are removed only when their control socket is gone, so persistent browser sessions can restart without an unlock dialog.

### Fixed

- Kinozal requests can complete Cloudflare's interactive verification before authenticated detail and search pages are parsed.

## [0.5.0-integrated.1] - 2026-09-03

### Added

- An in-process Patchright provider with a persistent browser profile, challenge settlement, reusable clearance cookies, request cancellation, and orderly shutdown.
- Architecture-aware browser packaging: Google Chrome on `linux/amd64` and Patchright Chromium on `linux/arm64`.
- Unit coverage for browser-session reuse, challenge clearance, navigation-race recovery, and persistent-challenge failure.

### Changed

- RuTracker detail monitoring and authenticated gap recovery share one serialized browser session instead of calling a FlareSolverr API.
- Docker Compose and Podman now run one source-built Torrentinel container with a private virtual display and 512 MiB of shared memory.
- The application-data backup set now includes the persistent browser profile.

### Removed

- The FlareSolverr client, sidecar service, Quadlet, URL setting, and unauthenticated browser-control port.

### Fixed

- Updated Fastify and its URL-validation dependencies to releases containing the available fixes for current schema-validation and URI-normalization advisories.

## [0.4.3] - 2026-09-01

### Added

- A GitHub Actions verification workflow for tests, production builds, release-version consistency, Compose validation, and container builds.
- Security reporting and contribution policies, plus a dedicated operations guide covering updates, health checks, logs, backups, restores, troubleshooting, and uninstall procedures.
- An automated release-version check spanning the package metadata, changelog, README examples, Compose image, and Podman Quadlet image.

### Changed

- The README now opens with clear project positioning, suitability guidance, a Docker Compose quick start, navigation, project status, platform scope, and responsible-use guidance.
- Configuration settings distinguish user-configurable values from internal container defaults, while operations detail moves into focused documentation without reducing the three installation paths.
- Theme-aware branding, portable image URLs, imperative troubleshooting guidance, and reliable Mermaid line breaks improve GitHub rendering.

## [0.4.2] - 2026-08-31

### Added

- A distribution-neutral native Linux production path with a hardened systemd service and environment template.
- Declarative Podman volume Quadlets and a separate rootless-container environment template.

### Changed

- Installation guidance now presents native Linux, Docker Compose, and Podman Quadlet as three complete deployment scenarios with shared verification, update, troubleshooting, and backup guidance.
- Docker Compose forwards every documented runtime setting, while native and container data-path defaults are now distinguished accurately.
- Podman guidance is no longer tied to a specific Linux distribution, and persistent volumes are created automatically by Quadlet.

## [0.4.1] - 2026-08-31

### Changed

- RuTracker feed acquisition is recorded once per tracker run, while rule-evaluation observations show the distinct search terms and match counts that were evaluated against the shared batch.
- The first persisted feed sample is labeled as entries seeded with overlap unavailable, instead of implying that every entry was newly published.
- Existing retained rule observations also render their stored search terms instead of repeating tracker-level feed statistics.

## [0.4.0] - 2026-08-31

### Added

- RuTracker rule discovery now persists every observed Atom entry in a shared 14-day release buffer before evaluating subscriptions.
- Consecutive RuTracker feed batches are compared by topic ID, with entry counts, new entries, overlap, rolling-window duration, and polling safety margin visible in Administration.
- A non-overlapping feed window creates an explicit coverage gap and triggers authenticated, registration-date-sorted, paginated catch-up searches for every active RuTracker rule.
- RuTracker catch-up results are deduplicated through the existing rule-match store and coverage remains degraded until every active query reaches the recorded gap boundary.

### Changed

- The configured polling interval remains the sole tracker-request schedule; no hidden high-frequency RuTracker poller is used.
- RuTracker tracker logs distinguish feed entries scanned, new entries, overlap, buffered releases, matching releases, and recovery status instead of describing every feed entry as an observed release.
- RuTracker feed magnets are retained directly from Atom enclosure links.
- Authenticated recovery uses FlareSolverr only to obtain reusable Cloudflare clearance; tracker credentials are submitted directly by Torrentinel and never included in sidecar request payloads.

## [0.3.1] - 2026-08-29

### Changed

- Replaced collection, subscription, Telegram, tracker-login, and user-password browser prompts with accessible in-page dialogs that match the Torrentinel interface.
- Dialogs now provide focused input, keyboard submission, Escape and backdrop cancellation, focus trapping and restoration, responsive mobile layout, and distinct destructive-action styling.

## [0.3.0] - 2026-08-28

### Added

- Direct subscriptions now keep a persistent copy of their latest successfully retrieved cover in the application data volume.
- Tracker and Telegram diagnostics report cover-cache refreshes, retained fallbacks, and cached-photo deliveries.

### Changed

- The first successful direct-subscription check caches its cover while establishing the silent baseline.
- Every later direct-subscription update attempts to retrieve and atomically replace the cached cover, including when the tracker continues to publish the same image URL.
- Existing subscriptions without cached artwork automatically retry cover retrieval during successful checks until a cache is established.

### Fixed

- Telegram notifications use the most recently cached cover when an image host is temporarily unreachable, while continuing to retry the image host on future subscription updates.

## [0.2.7] - 2026-08-17

### Fixed

- Telegram cover uploads now retry HTTP/2 without a `Referer` header when an image host rejects hotlinked requests, fixing Fastpic images that deliberately returned HTTP 404 when the RuTracker page was supplied as the referrer.
- Successful cover fallbacks retain the failed retrieval stages in Administration diagnostics for future tracker and image-host investigations.

## [0.2.6] - 2026-08-17

### Added

- Telegram delivery diagnostics now retain sanitized artwork-fallback errors even when the final text or uploaded-photo message succeeds.
- The Administration interface shows the artwork fallback reason together with each Telegram delivery receipt.

### Fixed

- Cover retrieval now retries through secure HTTP/2 before falling back to a text-only Telegram notification, supporting image hosts such as Fastpic that reject Node.js's standard HTTPS client while serving the same image over HTTP/2.
- HTTP/2 cover downloads enforce HTTPS-only redirects, timeouts, image content types, and Telegram's photo-size limit before uploading the image to Telegram.

## [0.2.5] - 2026-08-12

### Added

- Persistent Telegram delivery receipts record delivered, failed, and skipped subscription notifications together with their final delivery method and Telegram message ID.
- Administrators can inspect Telegram delivery history in the web interface alongside tracker diagnostics; both retain only the latest 168 hours.

### Fixed

- Kinozal rule searches are now explicitly limited to titles and sorted by upload time in descending order instead of seed count, preventing older releases from drifting into the 50-result discovery window and being reported as new.
- Existing Kinozal rules establish one silent baseline after this discovery-order change, preventing the corrected result window from generating historical notifications.

## [0.2.4] - 2026-08-12

### Fixed

- Empty Kinozal catalogue searches are now treated as successful checks with no matches.
- Kinozal search parsing is restricted to the release-results table, preventing unrelated topic links from being stored as rule matches.

## [0.2.3] - 2026-08-12

### Changed

- Kinozal rule subscriptions now use phrase-specific catalogue searches instead of the incomplete generic recent-release page.
- Identical Kinozal searches are shared between rules during each polling run.
- Tracker diagnostics now identify search phrases, discovery revisions, and silent-baseline activity.

### Fixed

- Kinozal releases omitted from its generic recent list can now be discovered by rule subscriptions.
- Existing Kinozal rules establish a one-time silent search baseline after upgrading, preventing historical catalogue matches from generating false notifications.

## [0.2.2] - 2026-08-10

### Fixed

- Versioned the external SVG icon-sprite URL so browsers cannot combine a new interface bundle with an older cached sprite after an upgrade.
- Restored the unread circle-and-dot icon for clients that had cached the pre-0.2.1 sprite.

## [0.2.1] - 2026-08-10

### Added

- The currently running version is displayed beneath the account control in the desktop sidebar and links to its GitHub release.
- Container builds embed their source revision, which appears in the version tooltip for precise build identification.

### Changed

- Read state now uses a muted circular check, while unread state uses a matching luminous circle with a center dot.
- Read/unread controls now announce both their current state and toggle action to assistive technology.

## [0.2.0] - 2026-08-10

### Added

- Multi-architecture Docker Hub images for `linux/amd64` and `linux/arm64`.
- A Docker Compose deployment with separate application and SQLite named volumes and a private FlareSolverr sidecar.
- Docker deployment documentation and fictional-data interface screenshots in the project README.

### Changed

- Direct-subscription titles are now owned by the tracker snapshot instead of a separate user-maintained display name.
- Direct-subscription creation and editing now focus on the tracker URL; the tracker title is populated automatically.

### Fixed

- A changed direct-subscription title is immediately reflected in both the collection list and subscription details.
- Every successful direct check synchronizes the stored title, repairing records left stale by earlier releases without generating duplicate events or Telegram notifications.

## [0.1.0] - 2026-08-09

### Initial release

- Direct-link and case-insensitive rule subscriptions for Kinozal, Rutor, and RuTracker.
- Per-user collections, read/unread and updated state, private tracker access, and custom mirrors.
- Telegram account linking and rich release notifications.
- Rootless Podman deployment with separate application and SQLite named volumes.
- Modular native TypeScript tracker adapters and a browser-backed RuTracker detail provider.
- Administrator-controlled polling from 5 minutes to 6 hours.
- Tracker diagnostics in the Administration interface with a fixed 168-hour retention window.
- Explicit Rutor missing-release detection that preserves the last valid direct-subscription snapshot.

[Unreleased]: https://github.com/ib0ndar/Torrentinel/compare/v1.2.2...HEAD
[1.2.2]: https://github.com/ib0ndar/Torrentinel/releases/tag/v1.2.2
[1.2.1]: https://github.com/ib0ndar/Torrentinel/releases/tag/v1.2.1
[1.2.0]: https://github.com/ib0ndar/Torrentinel/releases/tag/v1.2.0
[1.1.0]: https://github.com/ib0ndar/Torrentinel/releases/tag/v1.1.0
[1.0.2]: https://github.com/ib0ndar/Torrentinel/releases/tag/v1.0.2
[1.0.1]: https://github.com/ib0ndar/Torrentinel/releases/tag/v1.0.1
[1.0.0]: https://github.com/ib0ndar/Torrentinel/releases/tag/v1.0.0
[0.9.9]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.9.9
[0.9.8]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.9.8
[0.9.7]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.9.7
[0.9.6]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.9.6
[0.9.5]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.9.5
[0.9.1]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.9.1
[0.9.0]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.9.0
[0.8.0]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.8.0
[0.7.0]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.7.0
[0.6.1]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.6.1
[0.6.0]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.6.0
[0.5.6]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.5.6
[0.5.5]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.5.5
[0.5.4]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.5.4
[0.5.3]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.5.3
[0.5.2]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.5.2
[0.5.1]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.5.1
[0.5.0]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.5.0
[0.4.3]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.4.3
[0.4.2]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.4.2
[0.4.1]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.4.1
[0.4.0]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.4.0
[0.3.1]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.3.1
[0.3.0]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.3.0
[0.2.7]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.2.7
[0.2.6]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.2.6
[0.2.5]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.2.5
[0.2.4]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.2.4
[0.2.3]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.2.3
[0.2.2]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.2.2
[0.2.1]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.2.1
[0.2.0]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.2.0
[0.1.0]: https://github.com/ib0ndar/Torrentinel/releases/tag/v0.1.0
