import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

function safeHeader(value) {
  return typeof value === "string" && value.length > 0 && /^[A-Za-z0-9._~-]+$/.test(value);
}

let entry;
try {
  const auth = JSON.parse(readFileSync(path.join(homedir(), ".pi", "agent", "auth.json"), "utf8"));
  entry = auth?.["openai-codex"];
} catch {
  fail("Unable to read Codex OAuth credentials");
}
if (entry?.type !== "oauth" || typeof entry.access !== "string" || !entry.access) {
  fail("Codex OAuth access token is unavailable");
}

let accountId = entry.accountId;
if (!accountId) {
  try {
    const parts = entry.access.split(".");
    accountId = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"))
      ?.["https://api.openai.com/auth"]?.chatgpt_account_id;
  } catch {
    fail("Codex account ID is unavailable");
  }
}
if (!safeHeader(entry.access) || !safeHeader(accountId)) {
  fail("Codex OAuth credentials contain invalid header characters");
}

const input = [
  `header = "Authorization: Bearer ${entry.access}"`,
  `header = "ChatGPT-Account-Id: ${accountId}"`,
  'header = "Accept: application/json"',
].join("\n");
const result = spawnSync("curl.exe", ["-q", "-fsS", "--max-time", "10", "--max-redirs", "0", "-K", "-", "https://chatgpt.com/backend-api/wham/usage"], {
  input,
  encoding: "utf8",
  windowsHide: true,
  maxBuffer: 1024 * 1024,
});
if (result.error || result.status !== 0) fail("Codex quota request failed");

let data;
try {
  data = JSON.parse(result.stdout);
} catch {
  fail("Codex quota response was not valid JSON");
}
const windows = [];
for (const [window, expected, label] of [
  [data?.rate_limit?.primary_window, 18000, "5h"],
  [data?.rate_limit?.secondary_window, 604800, "7d"],
]) {
  if (window?.limit_window_seconds !== expected) continue;
  if (window.used_percent == null || window.reset_after_seconds == null || window.used_percent === "" || window.reset_after_seconds === "") continue;
  const used = Number(window.used_percent), reset = Number(window.reset_after_seconds);
  if (!Number.isFinite(used) || !Number.isFinite(reset)) continue;
  windows.push({
    label,
    shortLabel: label,
    remainingPercent: Math.min(100, Math.max(0, 100 - used)),
    resetAt: Math.floor(Date.now() / 1000 + reset),
  });
}
if (!windows.length) fail("Codex quota response has no supported usage windows");

let resetCredits = null;
const creditsRes = spawnSync("curl.exe", ["-q", "-fsS", "--max-time", "10", "--max-redirs", "0", "-K", "-", "https://chatgpt.com/backend-api/wham/rate-limit-reset-credits"], {
  input,
  encoding: "utf8",
  windowsHide: true,
  maxBuffer: 1024 * 1024,
});
if (!creditsRes.error && creditsRes.status === 0) {
  try {
    const cr = JSON.parse(creditsRes.stdout);
    const list = Array.isArray(cr?.credits) ? cr.credits : [];
    resetCredits = {
      availableCount: Number.isFinite(Number(cr?.available_count)) ? Number(cr.available_count) : list.filter(c => c?.status === "available").length,
      credits: list.map(c => ({
        id: c?.id ?? null,
        title: c?.title ?? "Full reset",
        status: c?.status ?? "unknown",
        expiresAt: c?.expires_at ?? null,
        grantedAt: c?.granted_at ?? null,
        redeemedAt: c?.redeemed_at ?? null,
      })),
    };
  } catch {
    resetCredits = null;
  }
}

process.stdout.write(JSON.stringify({ provider: "codex", accountLabel: "ChatGPT OAuth", windows, resetCredits }));
