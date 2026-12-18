import fs from "node:fs";
import { chromium, type Browser } from "playwright";
import { config } from "../config.ts";
import { getStartupDetails } from "./analysisService.ts";

let sharedBrowser: Browser | null = null;

async function getChromiumBrowser(): Promise<Browser> {
  if (sharedBrowser && sharedBrowser.isConnected()) {
    return sharedBrowser;
  }

  const launchArgs = [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--font-render-hinting=none",
  ];

  // Try Playwright-managed Chromium, then system Chrome/Edge channels, then explicit Windows paths
  const attempts: Array<() => Promise<Browser>> = [
    () => chromium.launch({ headless: true, args: launchArgs }),
    () => chromium.launch({ channel: "chrome", headless: true, args: launchArgs }),
    () => chromium.launch({ channel: "msedge", headless: true, args: launchArgs }),
  ];

  const candidatePaths = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  for (const exePath of candidatePaths) {
    if (fs.existsSync(exePath)) {
      attempts.push(() =>
        chromium.launch({ executablePath: exePath, headless: true, args: launchArgs })
      );
    }
  }

  let lastErr: unknown = null;
  for (const attempt of attempts) {
    try {
      sharedBrowser = await attempt();
      return sharedBrowser;
    } catch (err) {
      lastErr = err;
    }
  }

  throw new Error(
    `Unable to launch Chromium for PDF export: ${
      lastErr instanceof Error ? lastErr.message : String(lastErr)
    }`
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function slugifyFilename(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 48) || "nextgents-analysis"
  );
}

export async function generateStartupPdf(startupId: string): Promise<{
  buffer: Buffer;
  filename: string;
}> {
  const details = await getStartupDetails(startupId);
  if (!details) {
    throw new Error("Startup analysis not found.");
  }

  const title = details.startup.briefJson?.startupTitle || "Startup Intelligence Report";
  const safeTitle = escapeHtml(title);
  const generatedLabel = escapeHtml(
    new Date(details.startup.updatedAt).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  );

  const browser = await getChromiumBrowser();
  const context = await browser.newContext({
    viewport: { width: 1080, height: 1527 },
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
  });

  try {
    const page = await context.newPage();
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.emulateMedia({ media: "screen" });

    const baseUrl = (config.frontendUrl || `http://127.0.0.1:${config.port}`).replace(/\/+$/, "");
    const targetUrl = `${baseUrl}/?printReport=${encodeURIComponent(startupId)}`;
    await page.goto(targetUrl, { waitUntil: "networkidle", timeout: 45_000 });

    await page.waitForFunction(
      () => {
        const w = window as unknown as {
          __PRINT_REPORT_READY__?: boolean;
          __PRINT_REPORT_ERROR__?: string;
        };
        return w.__PRINT_REPORT_READY__ === true || Boolean(w.__PRINT_REPORT_ERROR__);
      },
      { timeout: 30_000 }
    );

    const renderError = await page.evaluate(() => {
      const w = window as unknown as { __PRINT_REPORT_ERROR__?: string };
      return w.__PRINT_REPORT_ERROR__ ?? null;
    });

    if (renderError) {
      throw new Error(`Printable report failed to render: ${renderError}`);
    }

    if (consoleErrors.length > 0) {
      throw new Error(`Uncaught page error during PDF render: ${consoleErrors[0]}`);
    }

    // Ensure Google Fonts, images, and any chart SVGs/Canvases have settled dimensions
    await page.evaluate(async () => {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      const imgs = Array.from(document.images);
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((res) => {
                img.addEventListener("load", () => res(), { once: true });
                img.addEventListener("error", () => res(), { once: true });
              })
        )
      );
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );
    });

    const pdfBytes = await page.pdf({
      format: "A4",
      printBackground: true,
      scale: 0.65,
      margin: {
        top: "16mm",
        right: "12mm",
        bottom: "16mm",
        left: "12mm",
      },
      displayHeaderFooter: true,
      headerTemplate: `
        <div style="width:100%; padding:0 12mm; font-family:'DM Sans',system-ui,sans-serif; font-size:8px; color:#5A6353; display:flex; justify-content:space-between; align-items:center;">
          <span style="font-weight:600; color:#2F4511;">NextGents · Startup Intelligence Report</span>
          <span style="max-width:55%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${safeTitle}</span>
        </div>
      `,
      footerTemplate: `
        <div style="width:100%; padding:0 12mm; font-family:'IBM Plex Mono','DM Sans',monospace; font-size:8px; color:#5A6353; display:flex; justify-content:space-between; align-items:center;">
          <span>Generated ${generatedLabel}</span>
          <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
        </div>
      `,
    });

    return {
      buffer: Buffer.from(pdfBytes),
      filename: `${slugifyFilename(title)}-report.pdf`,
    };
  } finally {
    await context.close();
  }
}
