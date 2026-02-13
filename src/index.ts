import "dotenv/config";
import { appendFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const POLL_MS = Number(process.env.POLL_MS ?? 2000);
const OUTPUT_FILE = process.env.OUTPUT_FILE ?? "./events.ndjson";
const WEBHOOK_URL = process.env.WEBHOOK_URL;

const BROWSERS = ["Google Chrome", "Safari", "Arc", "Brave Browser", "Microsoft Edge"] as const;

type Event = {
  ts: string;
  app: string;
  windowTitle: string;
  tabTitle?: string;
  tabUrl?: string;
};

let lastFingerprint = "";

async function runAppleScript(script: string): Promise<string> {
  const { stdout } = await execFileAsync("osascript", ["-e", script]);
  return stdout.trim();
}

async function getFrontmostApp(): Promise<string> {
  const script = `
    tell application "System Events"
      set frontApp to name of first application process whose frontmost is true
      return frontApp
    end tell
  `;
  return runAppleScript(script);
}

async function getWindowTitle(appName: string): Promise<string> {
  const safe = appName.replace(/"/g, "\\\"");
  const script = `
    tell application "System Events"
      tell process "${safe}"
        try
          return name of front window
        on error
          return ""
        end try
      end tell
    end tell
  `;
  return runAppleScript(script);
}

async function getBrowserTab(appName: string): Promise<{ tabTitle?: string; tabUrl?: string }> {
  if (appName === "Safari") {
    const title = await runAppleScript(`
      tell application "Safari"
        try
          return name of current tab of front window
        on error
          return ""
        end try
      end tell
    `);
    const url = await runAppleScript(`
      tell application "Safari"
        try
          return URL of current tab of front window
        on error
          return ""
        end try
      end tell
    `);
    return { tabTitle: title || undefined, tabUrl: url || undefined };
  }

  const chromiumBrowsers = ["Google Chrome", "Arc", "Brave Browser", "Microsoft Edge"];
  if (chromiumBrowsers.includes(appName)) {
    const safe = appName.replace(/"/g, "\\\"");
    const title = await runAppleScript(`
      tell application "${safe}"
        try
          return title of active tab of front window
        on error
          return ""
        end try
      end tell
    `);
    const url = await runAppleScript(`
      tell application "${safe}"
        try
          return URL of active tab of front window
        on error
          return ""
        end try
      end tell
    `);
    return { tabTitle: title || undefined, tabUrl: url || undefined };
  }

  return {};
}

function formatSlackMessage(event: Event): string {
  const parts = [`💧 *${event.app}* — ${event.windowTitle}`];
  if (event.tabTitle && event.tabTitle !== event.windowTitle) {
    parts[0] = `💧 *${event.app}* — ${event.tabTitle}`;
  }
  if (event.tabUrl) {
    parts.push(`    <${event.tabUrl}>`);
  }
  return parts.join("\n");
}

async function postWebhook(event: Event): Promise<void> {
  if (!WEBHOOK_URL) return;
  try {
    await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: formatSlackMessage(event) }),
    });
  } catch {
    // POC: ignore webhook errors
  }
}

async function collectOnce(): Promise<void> {
  try {
    const app = await getFrontmostApp();
    const windowTitle = await getWindowTitle(app);

    const browserExtra = BROWSERS.includes(app as (typeof BROWSERS)[number])
      ? await getBrowserTab(app)
      : {};

    const event: Event = {
      ts: new Date().toISOString(),
      app,
      windowTitle,
      ...browserExtra,
    };

    const fingerprint = JSON.stringify({ app, windowTitle, ...browserExtra });
    if (fingerprint === lastFingerprint) return;

    lastFingerprint = fingerprint;
    await appendFile(OUTPUT_FILE, `${JSON.stringify(event)}\n`, "utf8");
    await postWebhook(event);
    console.log(event);
  } catch (err) {
    console.error("collect error:", err);
  }
}

console.log(`[titledrip] start (poll=${POLL_MS}ms, output=${OUTPUT_FILE})`);
void collectOnce();
setInterval(() => void collectOnce(), POLL_MS);
