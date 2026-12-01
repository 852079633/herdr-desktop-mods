import { View, div, svg, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { spaces, agents, theme, run, window, keys, checking, exec, home, focused, shared, setShared, openOverlay, appHome, settings } from "herdr";

const quotaColor = (remaining, t) => remaining < 20 ? t.blocked : remaining < 45 ? t.working : "#6395f9";
const remaining = w => Number(w.remainingPercent ?? w.remaining_percent ?? (w.usedPercent != null ? 100 - Number(w.usedPercent) : NaN));
function validResetAt(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}
function normalizeProvider(provider) {
  const source = provider.windows ?? provider.usage ?? [];
  if (!Array.isArray(source) || source.some(w => !w || typeof w !== "object")) throw new Error("invalid windows");
  const windows = source.map(w => {
    const label = w.label === "Wk" ? "7d" : w.label;
    return { ...w, label, shortLabel: w.shortLabel === "Wk" ? "7d" : w.shortLabel };
  });
  return { ...provider, windows };
}
function mergeProviders(cliProviders, codexProviders) {
  const byProvider = new Map();
  for (const p of cliProviders) if (p?.provider) byProvider.set(p.provider, normalizeProvider(p));
  for (const p of codexProviders) if (p?.provider) byProvider.set(p.provider, normalizeProvider(p));
  return [...byProvider.values()].sort((a, b) => (a.provider === "antigravity" ? -1 : b.provider === "antigravity" ? 1 : a.provider === "codex" ? -1 : b.provider === "codex" ? 1 : 0));
}
async function quotaSources() {
  const results = await Promise.allSettled([
    exec("quota-cli", ["usage", "--json"], { timeout: 15000 }),
    exec("node", [`${appHome()}/mods/status-pro/fetch-codex-quota.mjs`], { timeout: 15000 }),
  ]);
  const parsed = [[], []], errors = [];
  for (let i = 0; i < results.length; i++) {
    const item = results[i];
    if (item.status !== "fulfilled" || item.value.code !== 0) { errors.push(i ? "Codex quota unavailable" : "Quota CLI unavailable"); continue; }
    try {
      const raw = item.value.stdout.trim();
      if (i ? !raw.startsWith("{") : !raw.startsWith("[")) throw new Error("invalid response prefix");
      const data = i ? [JSON.parse(raw)] : JSON.parse(raw);
      if (!Array.isArray(data) || data.some(p => !p || typeof p.provider !== "string")) throw new Error("invalid data");
      if (i && data[0]?.provider !== "codex") throw new Error("invalid Codex provider");
      parsed[i] = data.map(normalizeProvider);
    } catch { errors.push(i ? "Codex quota returned invalid data" : "Quota CLI returned invalid data"); }
  }
  return { providers: mergeProviders(parsed[0], parsed[1]), error: errors.length ? errors.join("; ") : null };
}
function renderMiniBar(pct, width, t) {
  const value = Math.max(0, Math.min(100, Number(pct) || 0));
  const fill = Math.max(0, Math.round(width * value / 100));
  return h_flex().w(width).h(10).rounded(2).bg(t.border).overflow_hidden().children([
    div().w(fill).h_full().bg(quotaColor(value, t)),
    ...(value > 0 && value < 100 ? [v_flex().w(2).h_full().justify_between().py(1).children([0, 1, 2].map(() => div().w(1.5).h(2).bg(t.muted)))] : []),
    div().flex_1().h_full(),
  ]);
}
function countdown(resetAt) {
  if (!resetAt) return "";
  let seconds = Math.max(0, Number(resetAt) - Date.now() / 1000);
  const days = Math.floor(seconds / 86400); seconds %= 86400;
  const hours = Math.floor(seconds / 3600); seconds %= 3600;
  const minutes = Math.floor(seconds / 60);
  return days ? `${days}d ${hours}h` : `${hours}h ${minutes}m`;
}
function percentText(value, decimals) { return decimals ? `${value.toFixed(1)}%` : `${Math.round(value)}%`; }
function quotaText(provider, tier, t) {
  const icon = provider.provider === "codex" ? "icons/codex.svg" : "icons/antigravity.svg";
  const windows = (provider.windows ?? []).slice(0, 2);
  const label = w => {
    const pct = remaining(w);
    if (!Number.isFinite(pct)) return null;
    const bar = tier === "wide" ? renderMiniBar(pct, 46, t) : tier === "medium" ? renderMiniBar(pct, 32, t) : null;
    return h_flex().gap(4).items_center()
      .child(w.shortLabel || w.label || "Usage")
      .when(Boolean(bar), el => el.child(bar))
      .child(percentText(pct, tier === "wide"))
      .when(tier === "wide" && Boolean(countdown(w.resetAt ?? w.reset_at)), el => el.child(`(${countdown(w.resetAt ?? w.reset_at)})`));
  };
  return h_flex().gap(5).items_center().child(image(icon).size(14))
    .children(windows.map(label).filter(Boolean).flatMap((item, i) => i ? [div().text_color(t.dim).child("·"), item] : [item]));
}

export default class StatusPro extends View {
  init(_props, cx) {
    if (checking()) return;
    this.tier = "wide";
    this.loadQuota(cx);
    cx.timer.every(300000, cx => { if (window()?.visible === false) return; this.loadQuota(cx); });
    this.loadOvis(cx);
    cx.timer.every(15000, cx => { if (window()?.visible === false) return; this.loadOvis(cx); });
  }
  loadQuota(cx) {
    cx.spawn(async cx => {
      const result = await quotaSources();
      const meta = shared("quota.meta") ?? {};
      const nextMeta = { ...meta };
      const now = Date.now();
      for (const provider of result.providers) {
        const previous = meta[provider.provider];
        const nextCount = (previous?.refreshCount ?? 0) + 1;
        const prevHistory = Array.isArray(previous?.history) ? previous.history : [];
        const entry = {
          seq: nextCount,
          refreshedAt: now,
          windows: (provider.windows ?? []).map(w => ({
            label: w.shortLabel || w.label || w.name || "Usage",
            remainingPercent: Number.isFinite(remaining(w)) ? remaining(w) : null,
            resetAt: validResetAt(w.resetAt ?? w.reset_at),
          })),
        };
        nextMeta[provider.provider] = {
          refreshCount: nextCount,
          lastRefreshedAt: now,
          history: [...prevHistory, entry].slice(-50),
        };
      }
      setShared("quota.meta", nextMeta);
      setShared("quota.snapshot", { updatedAt: now, providers: result.providers, error: result.error });
      cx.notify();
    });
  }
  loadOvis(cx) {
    cx.spawn(async cx => {
      try {
        const cmd = `${home()}\\AppData\\Local\\ovis\\cmd\\ovis.cmd`;
        const r = await exec("cmd", ["/c", cmd, "status", "--json"], { timeout: 5000 });
        const data = JSON.parse(r.stdout);
        setShared("ovis.status", { running: Boolean(data.running), version: data.version ?? null, relay: data.relay ?? null, account: data.account ?? null, problem: data.problem ?? null, url: "http://127.0.0.1:7317", checkedAt: Date.now(), error: null });
      } catch (e) { setShared("ovis.status", { running: false, version: null, relay: null, account: null, problem: null, url: "http://127.0.0.1:7317", checkedAt: Date.now(), error: String(e) }); }
      cx.notify();
    });
  }
  hint() {
    const mac = window()?.platform === "macos";
    const mod = { cmd: mac ? "⌘" : "Ctrl+", ctrl: mac ? "⌃" : "Ctrl+", shift: mac ? "⇧" : "Shift+", alt: mac ? "⌥" : "Alt+", option: mac ? "⌥" : "Alt+" };
    const b = keys().find(k => k.section === "global" && k.action === "app.palette");
    const parts = b && b.keys.endsWith("--") ? [...b.keys.slice(0, -2).split("-"), "-"] : b?.keys.split("-");
    return parts ? `${parts.map(p => mod[p.toLowerCase()] ?? p.toUpperCase()).join("")}  commands` : "commands";
  }
  render() {
    const t = theme(), space = spaces().find(s => s.active), list = agents(), needs = list.filter(a => a.status === "blocked").length;
    const snapshot = shared("quota.snapshot") ?? {}, providers = snapshot.providers ?? [];
    const antigravity = providers.find(p => p.provider === "antigravity"), codex = providers.find(p => p.provider === "codex");
    const ovis = shared("ovis.status");
    const label = (icon, text) => h_flex().gap(6).items_center().child(svg(`mods/workspace-chrome/${icon}.svg`).size(13)).child(text);
    return h_flex().id("status-pro-root").on_size_change((size, cx) => {
      const zoom = settings()?.zoom || 1, width = size.width / zoom;
      const tier = width >= 1380 ? "wide" : width >= 1080 ? "medium" : "narrow";
      if (tier !== this.tier) { this.tier = tier; cx.notify(); }
    }).size_full().px(14).gap(14).items_center().bg(t.chrome).border_t(1).border_color(t.border).text_size(11.8).text_color(t.muted)
      .child(label(space?.machine ? "server" : "monitor", space?.machine ?? "This computer"))
      .when(Boolean(space?.branch), el => el.child(label("branch", space.branch)))
      .child(h_flex().gap(6).items_center().child(div().size(6).rounded(3).bg(t.dim)).child(`${list.length} ${list.length === 1 ? "agent" : "agents"}`).when(needs > 0, el => el.child(div().text_color(t.blocked).child(`· ${needs} ${needs === 1 ? "needs" : "need"} you`))))
      .child(div().flex_1())
      .when(Boolean(antigravity || codex), el => el.child(h_flex().id("quota-pill").gap(8).items_center().cursor_pointer().on_click(() => openOverlay({ mod: "quota-panel", kind: "dialog", width: 680, height: 620 }))
        .when(Boolean(antigravity), row => row.child(quotaText(antigravity, this.tier, t)))
        .when(Boolean(antigravity && codex), row => row.child(div().text_color(t.dim).child("|")))
        .when(Boolean(codex), row => row.child(quotaText(codex, this.tier, t)))))
      .when(!antigravity && !codex, el => el.child(h_flex().id("quota-pill").gap(5).items_center().cursor_pointer().on_click(() => openOverlay({ mod: "quota-panel", kind: "dialog", width: 680, height: 620 })).child(snapshot.error || "Quota unavailable")))
      .child(h_flex().id("ovis-pill").gap(5).items_center().cursor_pointer().on_click(() => openOverlay({ mod: "ovis-control", kind: "dialog", width: 460, height: 330 }))
        .child(div().size(6).rounded(3).bg(ovis?.running ? t.done : t.dim)).child("Ovis"))
      .child(div().id("palette").text_color(t.dim).cursor_pointer().on_click(() => run("app.palette")).child(this.hint()));
  }
}
