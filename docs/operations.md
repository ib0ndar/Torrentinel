# Operating Torrentinel

This guide covers routine health checks, logs, updates, backups, restoration, troubleshooting, and removal for the three supported Linux deployment methods. Commands assume the installation paths and service names from the main README.

## Health and status

Torrentinel exposes `GET /api/health` without authentication so container and service managers can probe it. It queries the database and, when the service and the database answer, returns HTTP 200 with `{"status":"ok","database":"ready"}`; otherwise it returns an error status. It reveals nothing else. Scheduler state, polling counters, and RuTracker feed coverage are shown in Administration.

Subscription **Check now** checks that subscription only. Direct checks share any in-flight check for the same subscription; rule checks wait for an active scheduler run before evaluating the selected rule. Administration **Run now** performs a full poll. A targeted RuTracker recovery does not clear a tracker-wide feed gap: the next full poll must cover all active rules first. Shutdown cancels deferred checks and waits for active requests, so allow the configured tracker/browser timeouts when stopping the service.

Use the port belonging to the selected deployment:

```sh
# Native Linux or the default Docker Compose port
curl -fsS http://127.0.0.1:8080/api/health

# Supplied Podman Quadlet
curl -fsS http://127.0.0.1:8999/api/health
```

If Docker Compose uses a custom `TORRENTINEL_PORT`, substitute that host port.

Check service state with one of:

```sh
sudo systemctl status torrentinel.service --no-pager
docker compose ps
systemctl --user status torrentinel.service --no-pager
```

## Logs

### Notification delivery

Release changes and rule matches are committed in the same SQLite transaction as their notification outbox entry. A separate worker checks for due work every five seconds, with a maximum of 100 deliveries per pass. Failures retry after 30 seconds, then exponentially up to six hours; Telegram `retry_after` takes precedence when longer. In-flight work has a ten-minute lease, so a process crash cannot permanently strand a notification. Shutdown waits for the active send before closing SQLite.

Pending notifications never expire and are included in database backups. A missing bot or chat remains pending until configured; disabled accounts are not sent notifications. Deleting a subscription or collection removes its pending notifications. Successful outbox entries and dedupe keys are retained for seven days; recorded rule matches prevent rediscovery even after those receipts expire. The Administration **Diagnostics** tab (`/admin/diagnostics`) shows the **Notification queue** with subscription names, attempts, next retries, and sanitized failures; **Telegram deliveries** shows individual send attempts.

Tracker logs and Telegram deliveries are paged on the server using the administrator's entries-per-page setting. The tracker and outcome filters and both pages are part of the address (`/admin/diagnostics?tracker=&outcome=&page=&deliveriesPage=`). The administrator-only API offers `GET /api/admin/diagnostics/observations?trackerKey=&operation=&outcome=&page=&pageSize=` (also returns the `outcomes` recorded in the retention window), `GET /api/admin/diagnostics/deliveries?page=&pageSize=`, and `GET /api/admin/diagnostics/queue`; paged responses include `total`, `page`, `pageSize` (1–200), and `pageCount`, and pages past the end return the last page. The combined `GET /api/admin/diagnostics?limit=` snapshot remains available.

Delivery is at least once. Telegram does not support idempotent send keys: a crash after Telegram accepts a message but before the local acknowledgement can cause a duplicate. The queue prevents silent loss, not duplicates in that narrow window. Releases recorded before 0.6.0 without a successful notification cannot be reconstructed automatically.

### Collection and language preferences

Settings stores **English** (default) or **Russian**, the pagination switch, and the default entries per page per account. Settings and the collection page offer 10, 20, 50 (default), or 100 entries; the page-size dropdown sits below the subscription list, and both dropdowns save the same account preference. When a collection spans several pages, a compact line above the list and the bar below it show synchronized first/previous/next/last navigation and page counts; with a single page the navigation is hidden. Turning pagination off loads the complete filtered collection and hides both navigation bars, while the Settings default-size control remains available for later use. Search, unread/error filters, and sorting (last change, name, or needs attention first) always run on the server, covering off-page entries. Changing the search, status filter, sort, collection, or page size resets to page one; deletions clamp an empty last page to the remaining last page. The collection, filter, search, page, and sort are part of the address (`/collections/<id>?filter=&q=&page=&sort=`); an address without `filter` shows All. Upgrading from the initial 0.6.0 build converts saved 25/200 preferences to 20/100.

Settings also stores each account's **start page**: what `/` and unknown addresses open, including after signing in at `/`, after the first password change, and when the home-screen app starts. **Monitor** (default) opens the last used collection; **Activity** opens unread changes across all collections. `/collections` always opens Monitor in the last used collection, and addresses of a specific page (`/activity`, `/collections/<id>`, `/settings`, bookmarks, Back/Forward) still open that page. Signing out returns to `/`, so the next sign-in opens the start page; when a session expires or is ended by someone else, the address is kept so signing back in resumes there.

Each collection has a **default view**, All (default), Unread, or Errors, chosen when the collection is created or with **Edit collection** (the pencil button, or the collection actions menu on phones). The collection opens in its default view whenever the application chooses the view: from the collection list, from `/`, `/collections`, or the Monitor link before a collection has been opened, for a new collection, and for the collection shown in place of a deleted one. Search and sort carry over from the previous collection, and the page starts at one. Selecting the collection that is already open keeps the current view, the Monitor link returns to the exact view last shown, and changing a default does not change the view on screen. An empty Unread or Errors view offers **Show all**.

The subscription API accepts `page`, `pageSize` (1–200), `search`, `filter=all|unread|errors`, and `sort=changed|name|attention` (default `changed`); responses include `total`, `page`, `pageSize`, and `pageCount`. Omitting `page` retains the full-list response contract for existing integrations. `GET /api/activity?filter=unread|all&page=&pageSize=` lists change events across the account's collections, newest first, and `POST /api/activity/read` (optional `collectionId`) marks changes read and clears manual unread reminders for one collection or all of them. `GET /api/collections` returns per-collection `defaultFilter` (`all`, `unread`, or `errors`), `subscriptionCount`, `unreadCount`, `activityCount` (unread changes plus manual reminders), and `errorCount` (subscriptions whose last check failed). `POST /api/collections` accepts `name` and an optional `defaultFilter` (default `all`); `PATCH /api/collections/<id>` accepts `name`, `defaultFilter`, or both. `PUT /api/settings/preferences` accepts `startPage` (`monitor` or `activity`) along with the other preferences, and the signed-in user (`GET /api/auth/me`) includes it. User-defined titles, collection names, phrases, and tracker error text are not automatically translated.

Follow the application and integrated-browser logs for the selected deployment:

```sh
sudo journalctl -u torrentinel.service -f
docker compose logs -f torrentinel
journalctl --user -u torrentinel.service -f
```

Sanitize output before sharing it. Remove cookies, credentials, tokens, private mirrors, and user-specific tracker URLs.

## Updating

Read [CHANGELOG.md](../CHANGELOG.md) and back up both persistent data locations before every update. Replace `vX.Y.Z` below with the selected published release.

### Native Linux

Build on the target host, or on a Linux system with the same architecture, libc, and Node.js ABI:

```sh
RELEASE=vX.Y.Z
git fetch --tags --prune
git checkout "$RELEASE"
npm ci
npm run build
npm prune --omit=dev
sudo systemctl stop torrentinel.service
sudo cp -a dist node_modules package.json package-lock.json /opt/torrentinel/
sudo systemctl start torrentinel.service
sudo systemctl status torrentinel.service --no-pager
curl -fsS http://127.0.0.1:8080/api/health
```

### Docker Compose

Checking out the release updates the image pin in `compose.yaml`:

```sh
RELEASE=vX.Y.Z
git fetch --tags --prune
git checkout "$RELEASE"
docker compose config
docker compose pull
docker compose up -d
docker compose ps
```

### Podman Quadlet

Install the updated declarative units without overwriting the local environment file:

```sh
RELEASE=vX.Y.Z
git fetch --tags --prune
git checkout "$RELEASE"
podman pull "docker.io/bah0/torrentinel:$RELEASE"
install -m 0644 \
  deploy/*.container deploy/*.volume \
  "$HOME/.config/containers/systemd/"
systemctl --user daemon-reload
systemctl --user restart torrentinel.service
systemctl --user status torrentinel.service --no-pager
curl -fsS http://127.0.0.1:8999/api/health
```

## Data and backups

Torrentinel keeps its SQLite database separately from its generated encryption key, cached covers, and integrated-browser profile:

| Deployment | Database | Encryption key, covers, and browser profile |
| --- | --- | --- |
| Native Linux | `/var/lib/torrentinel/database` | `/var/lib/torrentinel/application` |
| Docker Compose | `torrentinel_db` volume | `torrentinel_app` volume |
| Podman Quadlet | `torrentinel_db` volume | `torrentinel_app` volume |

> [!IMPORTANT]
> Stop Torrentinel and back up both locations together. A database restored without its matching application-data directory cannot decrypt saved tracker credentials or Telegram tokens.

### Native Linux backup

```sh
sudo systemctl stop torrentinel.service
sudo tar -C /var/lib/torrentinel -czf \
  "$PWD/torrentinel-backup-$(date +%F).tar.gz" \
  database application
sudo systemctl start torrentinel.service
```

### Docker Compose backup

```sh
backup_dir="torrentinel-backup-$(date +%F)"
install -d -m 0700 "$backup_dir"
docker compose stop torrentinel
docker cp torrentinel:/data "$backup_dir/database"
docker cp torrentinel:/var/lib/torrentinel "$backup_dir/application"
docker compose start torrentinel
tar -czf "$backup_dir.tar.gz" "$backup_dir"
```

### Podman Quadlet backup

```sh
backup_dir="torrentinel-backup-$(date +%F)"
install -d -m 0700 "$backup_dir"
systemctl --user stop torrentinel.service
podman volume export -o "$backup_dir/database.tar" torrentinel_db
podman volume export -o "$backup_dir/application.tar" torrentinel_app
systemctl --user start torrentinel.service
tar -czf "$backup_dir.tar.gz" "$backup_dir"
```

## Restoring a backup

Restoration replaces live application data and can destroy newer records. Keep the current volumes or directories under a different name until the restored instance passes its health check and saved tracker and Telegram integrations have been verified.

1. Stop Torrentinel.
2. Preserve the current database and application-data locations.
3. Restore both locations from the same backup archive.
4. Preserve the ownership and permissions expected by the deployment method.
5. Start Torrentinel and check `/api/health`.
6. Verify a saved tracker login and Telegram integration before deleting the preserved data.

Podman volume archives created above can be loaded into empty replacement volumes with `podman volume import VOLUME ARCHIVE`. Do not import into the live volumes without first preserving and clearing their existing contents.

## Troubleshooting

- If the health request fails, run the status and log commands for the selected deployment method.
- If the browser shows `Torrentinel does not serve this host name`, the address you opened uses a domain Torrentinel does not know. Set it as `PUBLIC_URL` or add it to `ALLOWED_HOSTS`, then restart. The log names the refused host.
- If the first-run password file was lost before anyone signed in, restart Torrentinel: it generates a new password while the first account still waits for its first password change.
- If the other devices on your network cannot reach a container installation, the port listens on `127.0.0.1` by default; set `TORRENTINEL_BIND_ADDRESS` (Compose) or `PublishPort` (Quadlet) as described in the README.
- If Telegram's **Subscription** or **Magnet** button opens the wrong address or cannot connect, set `PUBLIC_URL` to your deployment's HTTP or HTTPS address, including its published port, and restart Torrentinel. The address must be reachable from the device running Telegram; `localhost` refers to that device. The Subscription button is omitted when `PUBLIC_URL` is unset. If the page says **Subscription not found**, the subscription was deleted or belongs to a different signed-in account.
- If native startup reports a permission failure, confirm the `torrentinel` account can write to both `/var/lib/torrentinel/database` and `/var/lib/torrentinel/application`.
- If saved integrations cannot be decrypted, restore the database and application-data directory from the same backup.
- If Kinozal or RuTracker browser-backed requests fail, inspect the Torrentinel log for an integrated-browser error. Confirm the application-data directory is writable, the container has at least 512 MiB of shared memory, and `BROWSER_CHANNEL` remains `auto` unless a compatible browser was deliberately installed. Kinozal pauses browser retries for 15 minutes after a failed login or challenge attempt so one outage does not repeat the same request for every rule.
- If browser-backed requests fail with `Target crashed` or `Page crashed`, Chrome may have run out of memory. Read the container's `memory.events` (for example `podman exec torrentinel cat /sys/fs/cgroup/memory.events`): a growing `oom_kill` count means the memory limit is too low for the configured `BROWSER_MAX_INSTANCES`. Raise `Memory=` in `torrentinel.container` (or `mem_limit` in Compose) by about 256 MiB, or lower `BROWSER_MAX_INSTANCES` to 1.
- If the container browser cannot start, rebuild the image for the NAS architecture instead of copying an image built for another CPU architecture.
- If Podman does not generate `torrentinel.service`, reload the user manager and inspect the unit status and journal:

  ```sh
  systemctl --user daemon-reload
  systemctl --user status torrentinel.service --no-pager
  journalctl --user -u torrentinel.service -n 100 --no-pager
  ```

## Uninstalling

Back up both persistent data locations before uninstalling. The commands below stop the application but intentionally retain its data.

### Native Linux

```sh
sudo systemctl disable --now torrentinel.service
sudo rm /etc/systemd/system/torrentinel.service
sudo systemctl daemon-reload
```

After confirming the backup, remove `/opt/torrentinel`, `/etc/torrentinel`, and `/var/lib/torrentinel` with the host's normal administration process. Remove the dedicated `torrentinel` account only when no retained files use it.

### Docker Compose

Run this from the checked-out release directory:

```sh
docker compose down
```

This retains `torrentinel_db` and `torrentinel_app`. After verifying the backup, `docker compose down --volumes` also removes those named volumes.

### Podman Quadlet

```sh
systemctl --user disable --now torrentinel.service
```

Remove the Torrentinel `.container` and `.volume` files from `~/.config/containers/systemd`, then run `systemctl --user daemon-reload`. Retain `torrentinel_db` and `torrentinel_app` until the backup has been verified; remove them with `podman volume rm` only when their exact names have been confirmed with `podman volume ls`.
