import { createHash } from "node:crypto";
import { lstat, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BrowserContext, Locator, Page, Response } from "patchright";
import { BrowserSlots, closeIdleBrowsers, IntegratedBrowserClient, topLevelNavigationAllowed } from "./core/transport/browser.js";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(temporaryDirectories.splice(0).map((directory) => (
    rm(directory, { recursive: true, force: true })
  )));
});

describe("integrated browser client", () => {
  it("creates one isolated profile and reuses its browser session", async () => {
    const fixture = fakeBrowser([
      ["<html><h1 class='maintitle'>First</h1></html>"],
      ["<html><h1 class='maintitle'>Second</h1></html>"],
    ]);
    const root = await tempDirectory();
    const launch = vi.fn(async () => fixture.context);
    const client = new IntegratedBrowserClient("test-session", {
      launchContext: launch,
      profileRoot: root,
      timeoutMs: 50,
      allowedHosts: ["rutracker.org"],
    });

    const first = await client.get("https://rutracker.org/forum/viewtopic.php?t=1");
    const second = await client.get("https://rutracker.org/forum/viewtopic.php?t=2");
    await client.close();

    expect(first).toMatchObject({
      status: 200,
      cookies: [{ name: "cf_clearance", value: "fixture" }],
      userAgent: "Fixture browser agent",
    });
    expect(second.body).toContain("Second");
    expect(launch).toHaveBeenCalledTimes(1);
    expect(fixture.goto).toHaveBeenCalledTimes(2);
    expect(fixture.close).toHaveBeenCalledOnce();
  });

  it.each([true, false])("keeps the topic readable when optional expansion completes: %s", async (loaded) => {
    const topic = "<h1>Topic</h1>";
    const expanded = `${topic}<ul id="files"><li>Episode 1.mkv</li></ul>`;
    const fixture = fakeBrowser([[topic, topic, expanded]]);
    const waitFor = vi.fn(async () => { if (!loaded) throw new Error("File list unavailable"); });
    const button = { first: () => button, count: async () => 1, click: vi.fn(async () => undefined) };
    const result = { first: () => result, count: async () => 0, waitFor };
    vi.spyOn(fixture.context.pages()[0], "locator")
      .mockImplementation((selector) => (selector === "#show" ? button : result) as unknown as Locator);
    const client = new IntegratedBrowserClient("expand-session", {
      launchContext: async () => fixture.context, profileRoot: await tempDirectory(), allowedHosts: ["rutracker.org"],
    });
    try {
      const page = await client.get("https://rutracker.org/forum/viewtopic.php?t=1", undefined, undefined, { button: "#show", result: "#files li" });
      expect(button.click).toHaveBeenCalledOnce();
      expect(waitFor).toHaveBeenCalledOnce();
      expect(page.body).toBe(loaded ? expanded : topic);
    } finally {
      await client.close();
    }
  });

  it("closes Chrome once it has been idle and starts it again with the same profile", async () => {
    const fixture = fakeBrowser([["<html><h1 class='maintitle'>Topic</h1></html>"]]);
    const root = await tempDirectory();
    const launch = vi.fn(async (_directory: string) => fixture.context);
    const client = new IntegratedBrowserClient("idle-session", {
      launchContext: launch,
      profileRoot: root,
      timeoutMs: 50,
      idleTimeoutMs: 20,
      allowedHosts: ["rutracker.org"],
    });

    await client.get("https://rutracker.org/forum/viewtopic.php?t=1");
    await vi.waitFor(() => expect(fixture.close).toHaveBeenCalledOnce());
    await client.get("https://rutracker.org/forum/viewtopic.php?t=2");
    await client.close();

    expect(launch).toHaveBeenCalledTimes(2);
    expect(launch.mock.calls[0][0]).toBe(launch.mock.calls[1][0]);
    expect(fixture.close).toHaveBeenCalledTimes(2);
  });

  it("keeps Chrome open while requests keep arriving within the idle time", async () => {
    const fixture = fakeBrowser([["<html><h1 class='maintitle'>Topic</h1></html>"]]);
    const launch = vi.fn(async () => fixture.context);
    const client = new IntegratedBrowserClient("busy-session", {
      launchContext: launch,
      profileRoot: await tempDirectory(),
      timeoutMs: 50,
      idleTimeoutMs: 200,
      allowedHosts: ["rutracker.org"],
    });

    for (let topic = 1; topic <= 3; topic += 1) {
      await client.get(`https://rutracker.org/forum/viewtopic.php?t=${topic}`);
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    expect(fixture.close).not.toHaveBeenCalled();
    await client.close();
    await new Promise((resolve) => setTimeout(resolve, 250));

    expect(launch).toHaveBeenCalledOnce();
    expect(fixture.close).toHaveBeenCalledOnce();
  });

  it("removes stale Chrome profile locks after a container restart", async () => {
    const fixture = fakeBrowser([["<html><h1 class='maintitle'>Ready</h1></html>"]]);
    const root = await tempDirectory();
    const sessionId = "stale-profile-session";
    const profile = profileDirectory(root, sessionId);
    await mkdir(profile, { recursive: true });
    await symlink("old-container-123", join(profile, "SingletonLock"));
    await symlink("old-cookie", join(profile, "SingletonCookie"));
    await symlink(join(root, "missing-singleton.sock"), join(profile, "SingletonSocket"));
    const launch = vi.fn(async (directory: string) => {
      expect(directory).toBe(profile);
      await expect(lstat(join(profile, "SingletonLock"))).rejects.toMatchObject({ code: "ENOENT" });
      await expect(lstat(join(profile, "SingletonCookie"))).rejects.toMatchObject({ code: "ENOENT" });
      await expect(lstat(join(profile, "SingletonSocket"))).rejects.toMatchObject({ code: "ENOENT" });
      return fixture.context;
    });
    const client = new IntegratedBrowserClient(sessionId, {
      launchContext: launch,
      profileRoot: root,
      timeoutMs: 50,
      allowedHosts: ["rutracker.org"],
    });

    await expect(client.get("https://rutracker.org/forum/viewtopic.php?t=6"))
      .resolves.toMatchObject({ status: 200 });
    await client.close();

    expect(launch).toHaveBeenCalledOnce();
  });

  it("does not remove profile locks whose Chrome socket is still present", async () => {
    const root = await tempDirectory();
    const sessionId = "active-profile-session";
    const profile = profileDirectory(root, sessionId);
    const activeSocket = join(root, "active-singleton.sock");
    await mkdir(profile, { recursive: true });
    await writeFile(activeSocket, "active");
    await symlink("current-container-456", join(profile, "SingletonLock"));
    await symlink(activeSocket, join(profile, "SingletonSocket"));
    const launch = vi.fn();
    const client = new IntegratedBrowserClient(sessionId, {
      launchContext: launch,
      profileRoot: root,
      timeoutMs: 50,
      allowedHosts: ["rutracker.org"],
    });

    await expect(client.get("https://rutracker.org/forum/viewtopic.php?t=7"))
      .rejects.toThrow("profile is already in use by an active Chrome process");

    expect(launch).not.toHaveBeenCalled();
    await expect(lstat(join(profile, "SingletonLock"))).resolves.toBeDefined();
    await client.close();
  });

  it("waits for a challenged navigation to clear in the same session", async () => {
    const fixture = fakeBrowser([[
      "<html><title>Just a moment...</title><div class='cf-chl-widget'></div></html>",
      "<html><h1 class='maintitle'>Ready</h1></html>",
    ],
    ]);
    const client = new IntegratedBrowserClient("challenge-session", {
      launchContext: async () => fixture.context,
      profileRoot: await tempDirectory(),
      timeoutMs: 30,
      allowedHosts: ["rutracker.org"],
    });

    const page = await client.get("https://rutracker.org/forum/viewtopic.php?t=3");
    await client.close();

    expect(page.body).toContain("Ready");
    expect(fixture.goto).toHaveBeenCalledOnce();
  });

  it("submits an existing browser form and retains its resulting session", async () => {
    const fixture = fakeBrowser([
      ["<html><form action='/takelogin.php'><input name='username'><input name='password'><input name='returnto'></form></html>"],
      ["<html><a href='/logout.php'>Signed in</a></html>"],
    ]);
    const client = new IntegratedBrowserClient("form-session", {
      launchContext: async () => fixture.context,
      profileRoot: await tempDirectory(),
      timeoutMs: 100,
      allowedHosts: ["kinozal.me"],
      trackerKey: "kinozal",
      trackerName: "Kinozal",
    });

    const result = await client.submitForm({
      pageUrl: "https://kinozal.me/",
      formSelector: 'form[action*="takelogin.php"]',
      values: {
        username: "fixture-user",
        password: "fixture-password",
      },
    });
    await client.close();

    expect(result).toMatchObject({ status: 200, url: "https://kinozal.me/" });
    expect(result.body).toContain("Signed in");
    expect(fixture.filledFields).toEqual({
      username: "fixture-user",
      password: "fixture-password",
    });
    expect(fixture.clickSubmit).toHaveBeenCalledOnce();
  });

  it("retries page reads while a challenge redirect is still navigating", async () => {
    const fixture = fakeBrowser([[
      new Error("page.content: Unable to retrieve content because the page is navigating and changing the content."),
      "<html><h1 class='maintitle'>Ready after redirect</h1></html>",
    ]]);
    const client = new IntegratedBrowserClient("redirect-session", {
      launchContext: async () => fixture.context,
      profileRoot: await tempDirectory(),
      timeoutMs: 200,
      allowedHosts: ["rutracker.org"],
    });

    const page = await client.get("https://rutracker.org/forum/viewtopic.php?t=5");
    await client.close();

    expect(page.body).toContain("Ready after redirect");
    expect(fixture.content).toHaveBeenCalledTimes(3);
  });

  it("rejects a challenge that remains until the browser deadline", async () => {
    const challenged = "<html><title>Just a moment...</title><div class='cf-chl-widget'></div></html>";
    const fixture = fakeBrowser([[challenged]]);
    const client = new IntegratedBrowserClient("blocked-session", {
      launchContext: async () => fixture.context,
      profileRoot: await tempDirectory(),
      timeoutMs: 10,
      allowedHosts: ["rutracker.org"],
    });

    await expect(client.get("https://rutracker.org/forum/viewtopic.php?t=4"))
      .rejects.toThrow("verification was not completed");
    await client.close();
  });
});

describe("integrated browser navigation guard", () => {
  it("keeps the top-level page on trusted hosts", () => {
    const trusted = (hostname: string) => hostname === "rutracker.org" || hostname.endsWith(".rutracker.org");
    expect(topLevelNavigationAllowed("https://rutracker.org/forum/viewtopic.php?t=1", trusted)).toBe(true);
    expect(topLevelNavigationAllowed("https://static.rutracker.org/", trusted)).toBe(true);
    expect(topLevelNavigationAllowed("https://evil.example/exploit", trusted)).toBe(false);
    expect(topLevelNavigationAllowed("http://127.0.0.1:8080/", trusted)).toBe(false);
    expect(topLevelNavigationAllowed("file:///etc/passwd", trusted)).toBe(false);
  });

  it("routes Chrome through the egress proxy, pauses top-level documents and closes extra windows", async () => {
    const fixture = fakeBrowser([["<html><h1 class='maintitle'>Ready</h1></html>"]]);
    const launch = vi.fn(async (_profile: string, _proxyServer: string) => fixture.context);
    const root = await tempDirectory();
    await mkdir(join(profileDirectory(root, "guarded-session"), "Default"), { recursive: true });
    await writeFile(join(profileDirectory(root, "guarded-session"), "Default", "Preferences"), JSON.stringify({ profile: { name: "kept" }, webrtc: { other: true } }));
    const client = new IntegratedBrowserClient("guarded-session", {
      launchContext: launch,
      profileRoot: root,
      timeoutMs: 50,
      allowedHosts: ["rutracker.org"],
    });
    await client.get("https://mirror.example/forum/viewtopic.php?t=1", undefined, "https://mirror.example");
    expect(launch.mock.calls[0][1]).toMatch(/^socks5:\/\/127\.0\.0\.1:\d+$/u);
    // WebRTC is limited through the profile preference, keeping the rest of the profile's settings.
    expect(JSON.parse(await readFile(join(profileDirectory(root, "guarded-session"), "Default", "Preferences"), "utf8"))).toEqual({
      profile: { name: "kept" }, webrtc: { other: true, ip_handling_policy: "disable_non_proxied_udp" },
    });
    expect(fixture.cdpSend).toHaveBeenCalledWith("Fetch.enable", { patterns: [{ urlPattern: "*", resourceType: "Document", requestStage: "Request" }] });

    const allowedMirror = fixture.pauseRequest("https://mirror.example/forum/viewtopic.php?t=2", "Document");
    const allowedTracker = fixture.pauseRequest("https://rutracker.org/forum/index.php", "Document");
    const blockedNavigation = fixture.pauseRequest("https://8.8.8.8/elsewhere", "Document");
    const frameDocument = fixture.pauseRequest("https://8.8.8.8/frame", "Document", "child-frame");
    await vi.waitFor(() => expect(fixture.cdpSend.mock.calls.filter(([method]) => method.startsWith("Fetch.") && method !== "Fetch.enable")).toHaveLength(4));
    const verdict = (requestId: string) => fixture.cdpSend.mock.calls.find(([, parameters]) => (parameters as { requestId?: string } | undefined)?.requestId === requestId);
    expect(verdict(allowedMirror)?.[0]).toBe("Fetch.continueRequest");
    expect(verdict(allowedTracker)?.[0]).toBe("Fetch.continueRequest");
    expect(verdict(blockedNavigation)).toEqual(["Fetch.failRequest", { requestId: blockedNavigation, errorReason: "Aborted" }]);
    expect(verdict(frameDocument)?.[0]).toBe("Fetch.continueRequest");

    const popup = { isClosed: () => false, close: vi.fn(async () => undefined) };
    fixture.openPage(popup);
    expect(popup.close).toHaveBeenCalledOnce();
    await client.close();
  });

  it("refuses other hosts before starting Chrome and never trusts a host it was asked to open", async () => {
    const fixture = fakeBrowser([["<html><h1>Ready</h1></html>"]]);
    const launch = vi.fn(async (_profile: string, _proxyServer: string) => fixture.context);
    const client = new IntegratedBrowserClient("refusing-session", {
      launchContext: launch,
      profileRoot: await tempDirectory(),
      timeoutMs: 50,
      allowedHosts: ["rutor.is"],
      trackerName: "Rutor",
    });
    await expect(client.get("http://127.0.0.1:6379/admin", undefined, "https://rutor.is"))
      .rejects.toThrow("Rutor integrated browser refused to leave the tracker for 127.0.0.1:6379");
    await expect(client.submitForm({ pageUrl: "http://192.168.1.1/login.php", formSelector: "form", values: {} }))
      .rejects.toThrow("refused to leave the tracker for 192.168.1.1");
    expect(launch).not.toHaveBeenCalled();

    await client.get("https://rutor.is/torrent/1", undefined, "https://rutor.is");
    const loopback = fixture.pauseRequest("http://127.0.0.1:6379/admin", "Document");
    await vi.waitFor(() => expect(fixture.cdpSend).toHaveBeenCalledWith("Fetch.failRequest", { requestId: loopback, errorReason: "Aborted" }));
    await client.close();
  });
});

describe("integrated browser slots", () => {
  const topic = "<html><h1 class='maintitle'>Topic</h1></html>";

  async function slotClient(sessionId: string, slots: BrowserSlots, events: string[], options: { idleTimeoutMs?: number; launch?: () => Promise<BrowserContext> } = {}) {
    const fixture = fakeBrowser([[topic]]);
    fixture.close.mockImplementation(async () => { events.push(`close ${sessionId}`); });
    const client = new IntegratedBrowserClient(sessionId, {
      launchContext: options.launch || (async () => {
        events.push(`launch ${sessionId}`);
        return fixture.context;
      }),
      profileRoot: await tempDirectory(),
      timeoutMs: 50,
      idleTimeoutMs: options.idleTimeoutMs ?? 60_000,
      handoverDelayMs: 20,
      slots,
      allowedHosts: ["rutracker.org"],
    });
    return { client, fixture };
  }

  it("runs one Chrome at a time and hands an idle Chrome over to a waiting session", async () => {
    const slots = new BrowserSlots(1);
    const events: string[] = [];
    const first = await slotClient("slot-first", slots, events);
    const second = await slotClient("slot-second", slots, events);
    try {
      await first.client.get("https://rutracker.org/forum/viewtopic.php?t=1");
      const started = Date.now();
      await second.client.get("https://rutracker.org/forum/viewtopic.php?t=2");

      // The first session is idle for a minute by its own timer, but closes within the handover delay.
      expect(Date.now() - started).toBeLessThan(5_000);
      expect(events).toEqual(["launch slot-first", "close slot-first", "launch slot-second"]);
    } finally {
      await Promise.all([first.client.close(), second.client.close()]);
    }
  });

  it("lets a session wait until the running Chrome finishes its queued requests", async () => {
    const slots = new BrowserSlots(1);
    const events: string[] = [];
    const first = await slotClient("busy-first", slots, events);
    const second = await slotClient("busy-second", slots, events);
    try {
      const firstRequests = Promise.all([1, 2, 3].map((topicId) => (
        first.client.get(`https://rutracker.org/forum/viewtopic.php?t=${topicId}`).then(() => events.push(`read ${topicId}`))
      )));
      await vi.waitFor(() => expect(events).toContain("launch busy-first"));
      await second.client.get("https://rutracker.org/forum/viewtopic.php?t=4");
      await firstRequests;

      expect(events).toEqual(["launch busy-first", "read 1", "read 2", "read 3", "close busy-first", "launch busy-second"]);
    } finally {
      await Promise.all([first.client.close(), second.client.close()]);
    }
  });

  it("stops waiting for a slot when the request is aborted", async () => {
    const slots = new BrowserSlots(1);
    const events: string[] = [];
    const first = await slotClient("abort-first", slots, events);
    const second = await slotClient("abort-second", slots, events, { idleTimeoutMs: 60_000 });
    const firstBusy = vi.spyOn(first.client, "slotWanted").mockImplementation(() => undefined);
    try {
      await first.client.get("https://rutracker.org/forum/viewtopic.php?t=1");
      const controller = new AbortController();
      const waiting = second.client.get("https://rutracker.org/forum/viewtopic.php?t=2", controller.signal);
      controller.abort(new Error("Poll cancelled"));

      await expect(waiting).rejects.toThrow("Poll cancelled");
      expect(slots.contended).toBe(false);
      expect(events).toEqual(["launch abort-first"]);
    } finally {
      firstBusy.mockRestore();
      await Promise.all([first.client.close(), second.client.close()]);
    }
  });

  it("frees the slot when Chrome fails to start", async () => {
    const slots = new BrowserSlots(1);
    const events: string[] = [];
    const broken = await slotClient("broken-first", slots, events, { launch: async () => { throw new Error("no display"); } });
    const healthy = await slotClient("healthy-second", slots, events);
    try {
      await expect(broken.client.get("https://rutracker.org/forum/viewtopic.php?t=1")).rejects.toThrow("could not start");
      await healthy.client.get("https://rutracker.org/forum/viewtopic.php?t=2");
      expect(events).toEqual(["launch healthy-second"]);
    } finally {
      await Promise.all([broken.client.close(), healthy.client.close()]);
    }
  });

  it("closes a tracker's idle Chrome when its lane is done and leaves other trackers running", async () => {
    const events: string[] = [];
    const slots = new BrowserSlots(2);
    const rutracker = await slotClient("lane-rutracker", slots, events);
    const kinozalFixture = fakeBrowser([[topic]]);
    const kinozal = new IntegratedBrowserClient("lane-kinozal", {
      launchContext: async () => kinozalFixture.context,
      profileRoot: await tempDirectory(),
      timeoutMs: 50,
      idleTimeoutMs: 60_000,
      slots,
      trackerKey: "kinozal",
      allowedHosts: ["kinozal.tv"],
    });
    try {
      await rutracker.client.get("https://rutracker.org/forum/viewtopic.php?t=1");
      await kinozal.get("https://kinozal.tv/browse.php");
      await closeIdleBrowsers("rutracker");

      expect(events).toEqual(["launch lane-rutracker", "close lane-rutracker"]);
      expect(kinozalFixture.close).not.toHaveBeenCalled();
    } finally {
      await Promise.all([rutracker.client.close(), kinozal.close()]);
    }
  });
});

function fakeBrowser(navigations: Array<Array<string | Error>>) {
  let navigationIndex = -1;
  const bodyIndexes = navigations.map(() => 0);
  let currentUrl = "about:blank";
  let responseObserver: ((response: Response) => void) | undefined;
  const mainFrame = {};
  const goto = vi.fn(async (url: string) => {
    navigationIndex += 1;
    currentUrl = url;
    responseObserver?.({
      frame: () => mainFrame,
      request: () => ({ resourceType: () => "document" }),
      status: () => 200,
    } as unknown as Response);
    return null;
  });
  const filledFields: Record<string, string> = {};
  const fieldLocator = (selector: string) => {
    const name = selector.match(/^\[name="(.+)"\]$/u)?.[1] || selector;
    const locator = {
      first: () => locator,
      count: vi.fn(async () => 1),
      fill: vi.fn(async (value: string) => { filledFields[name] = value; }),
    };
    return locator;
  };
  const clickSubmit = vi.fn(async () => {
    navigationIndex += 1;
    currentUrl = "https://kinozal.me/";
    responseObserver?.({
      frame: () => mainFrame,
      request: () => ({ resourceType: () => "document" }),
      status: () => 200,
    } as unknown as Response);
  });
  const submitLocator = {
    first: () => submitLocator,
    count: vi.fn(async () => 1),
    click: clickSubmit,
  };
  const formLocator = {
    first: () => formLocator,
    count: vi.fn(async () => 1),
    locator: vi.fn((selector: string) => (
      selector.includes('input[type="submit"]') ? submitLocator : fieldLocator(selector)
    )),
  };
  const page = {
    setDefaultTimeout: vi.fn(),
    mainFrame: () => mainFrame,
    on: vi.fn((_event: string, observer: (response: Response) => void) => { responseObserver = observer; }),
    off: vi.fn(() => { responseObserver = undefined; }),
    goto,
    content: vi.fn(async () => {
      const navigation = navigations[Math.min(Math.max(navigationIndex, 0), navigations.length - 1)];
      const index = bodyIndexes[Math.min(Math.max(navigationIndex, 0), bodyIndexes.length - 1)]++;
      const result = navigation[Math.min(index, navigation.length - 1)];
      if (result instanceof Error) throw result;
      return result;
    }),
    url: () => currentUrl,
    evaluate: vi.fn(async () => "Fixture browser agent"),
    locator: vi.fn(() => formLocator),
    isClosed: () => false,
    frames: () => [],
    mouse: { move: vi.fn(), down: vi.fn(), up: vi.fn() },
    waitForNavigation: vi.fn(async () => null),
    waitForLoadState: vi.fn(async () => undefined),
    close: vi.fn(async () => undefined),
  } as unknown as Page;
  const close = vi.fn(async () => undefined);
  let pausedRequestHandler: ((event: unknown) => void) | undefined;
  const cdpSend = vi.fn(async (method: string, _parameters?: unknown) => (
    method === "Page.getFrameTree" ? { frameTree: { frame: { id: "main-frame" } } } : {}
  ));
  const cdpSession = {
    on: vi.fn((event: string, handler: (event: unknown) => void) => { if (event === "Fetch.requestPaused") pausedRequestHandler = handler; }),
    send: cdpSend,
  };
  let pageListener: ((page: unknown) => void) | undefined;
  const context = {
    pages: () => [page],
    on: vi.fn((event: string, listener: (page: unknown) => void) => { if (event === "page") pageListener = listener; }),
    newPage: vi.fn(async () => page),
    newCDPSession: vi.fn(async () => cdpSession),
    cookies: vi.fn(async () => [{ name: "cf_clearance", value: "fixture" }]),
    close,
  } as unknown as BrowserContext;
  let requestCount = 0;
  const pauseRequest = (url: string, resourceType: string, frameId = "main-frame") => {
    const requestId = `request-${requestCount += 1}`;
    pausedRequestHandler?.({ requestId, request: { url }, resourceType, frameId });
    return requestId;
  };
  const openPage = (opened: unknown) => pageListener?.(opened);
  return { context, goto, content: page.content, close, filledFields, clickSubmit, cdpSend, pauseRequest, openPage };
}

async function tempDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "torrentinel-browser-test-"));
  temporaryDirectories.push(directory);
  return directory;
}

function profileDirectory(root: string, sessionId: string): string {
  return join(root, createHash("sha256").update(sessionId).digest("hex").slice(0, 24));
}
