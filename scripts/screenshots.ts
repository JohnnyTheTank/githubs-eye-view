/**
 * Takes the pictures for the README and for link previews with the locally installed Chrome, headless.
 * Start `npm run dev` first, then run `npm run screenshots`.
 *
 *   SITE_URL     page to photograph (default http://localhost:5199)
 *   CHROME_PATH  Chrome or Chromium binary
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = (process.env.SITE_URL ?? "http://localhost:5199").replace(/\/$/, "");
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Headline laid over the link preview, which is seen without any surrounding text. */
const OVERLAY = `
  document.querySelectorAll(".toolbar, .panel, .expand, .maplibregl-ctrl-bottom-right .maplibregl-ctrl-group")
    .forEach((el) => { el.style.display = "none"; });
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:64px;top:0;bottom:0;width:470px;display:flex;flex-direction:column;"
    + "justify-content:center;z-index:10;font-family:'Space Grotesk',sans-serif;color:#dfe8f5";
  box.innerHTML = "<div style='font-size:58px;font-weight:700;line-height:1.05'>GitHub's<br>Eye View</div>"
    + "<div style='font-size:25px;line-height:1.35;margin-top:22px;color:#8193ab'>Open-source intelligence from "
    + "<span style='color:#39d0ff'>"
    + Math.floor(Number(document.getElementById("repo-count").textContent) / 10) * 10
    + "+ GitHub repositories</span> that scrape the world every day.</div>";
  document.body.append(box);
`;

const SHOTS = [
  {
    file: "docs/assets/globe.png",
    width: 1600,
    height: 900,
    path: "/#view=2.1/32/10",
    scheme: "dark",
    script: "",
  },
  {
    file: "docs/assets/globe-light.png",
    width: 1600,
    height: 900,
    path: "/#view=2.1/32/10",
    scheme: "light",
    script: "",
  },
  {
    file: "web/public/og.png",
    width: 1200,
    height: 630,
    path: "/#view=1.75/28/-32",
    scheme: "dark",
    script: OVERLAY,
  },
];

async function main() {
  const profile = mkdtempSync(join(tmpdir(), "eye-shots-"));
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "--hide-scrollbars",
      // English, whatever the system's language: the site picks its language from the browser's.
      "--lang=en-GB",
      "--accept-lang=en-GB,en",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  try {
    let port = "";
    for (let i = 0; i < 100 && !port; i++) {
      await sleep(100);
      try {
        port = readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0];
      } catch {
        // not written yet
      }
    }
    if (!port) throw new Error(`Chrome did not start: ${CHROME}`);
    const targets = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as {
      type: string;
      webSocketDebuggerUrl: string;
    }[];
    const ws = new WebSocket(targets.find((t) => t.type === "page")!.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = reject;
    });
    let id = 0;
    const waiting = new Map<number, (result: any) => void>();
    ws.onmessage = (e) => {
      const message = JSON.parse(String(e.data));
      waiting.get(message.id)?.(message.result);
    };
    const send = (method: string, params: object = {}) =>
      new Promise<any>((resolve) => {
        waiting.set(++id, resolve);
        ws.send(JSON.stringify({ id, method, params }));
      });

    for (const shot of SHOTS) {
      // Reduced motion keeps camera moves short, so the pictures are repeatable; the scheme follows the system.
      await send("Emulation.setEmulatedMedia", {
        features: [
          { name: "prefers-reduced-motion", value: "reduce" },
          { name: "prefers-color-scheme", value: shot.scheme },
        ],
      });
      const { width, height } = shot;
      await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
      await send("Page.navigate", { url: "about:blank" });
      await send("Page.navigate", { url: `${SITE}${shot.path}` });
      await sleep(12_000);
      if (shot.script) await send("Runtime.evaluate", { expression: shot.script });
      await sleep(500);
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      const out = join(ROOT, shot.file);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, Buffer.from(data, "base64"));
      console.log(`${shot.file} (${width}×${height})`);
    }
    ws.close();
  } finally {
    chrome.kill();
    await sleep(500);
    rmSync(profile, { recursive: true, force: true });
  }
}

await main();
