import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { checking, exec, shared, setShared, theme, closeOverlay, props, appHome } from "herdr";

const remaining = w => Number(w.remainingPercent ?? w.remaining_percent ?? (w.usedPercent != null ? 100 - Number(w.usedPercent) : NaN));
const color = (n, t) => n < 20 ? t.blocked : n < 45 ? t.working : "#6395f9";
function countdown(resetAt) {
  if (!resetAt) return "";
  let seconds = Math.max(0, Number(resetAt) - Date.now() / 1000);
  const days = Math.floor(seconds / 86400); seconds %= 86400;
  const hours = Math.floor(seconds / 3600); seconds %= 3600;
  const minutes = Math.floor(seconds / 60);
  return days ? `${days}d ${hours}h` : `${hours}h ${minutes}m`;
}
function mergeProviders(cliProviders, codexProviders) {
  const byProvider = new Map();
  for (const p of cliProviders) if (p?.provider) byProvider.set(p.provider, p);
  for (const p of codexProviders) if (p?.provider) byProvider.set(p.provider, p);
  for (const [key, p] of byProvider) {
    const source = p.windows ?? p.usage ?? [];
    if (!Array.isArray(source) || source.some(w => !w || typeof w !== "object")) throw new Error("invalid windows");
    const windows = source.map(w => ({ ...w, label: w.label === "Wk" ? "7d" : w.label, shortLabel: w.shortLabel === "Wk" ? "7d" : w.shortLabel }));
    byProvider.set(key, { ...p, windows });
  }
  return [...byProvider.values()].sort((a, b) => (a.provider === "antigravity" ? -1 : b.provider === "antigravity" ? 1 : a.provider === "codex" ? -1 : b.provider === "codex" ? 1 : 0));
}
async function fetchProviders() {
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
      if (!Array.isArray(data) || data.some(p => !p || typeof p.provider !== "string")) throw new Error("invalid response");
      if (i && data[0]?.provider !== "codex") throw new Error("invalid Codex provider");
      for (const p of data) {
        const windows = p.windows ?? p.usage ?? [];
        if (!Array.isArray(windows) || windows.some(w => !w || typeof w !== "object")) throw new Error("invalid windows");
      }
      parsed[i] = data;
    } catch { errors.push(i ? "Codex quota returned invalid data" : "Quota CLI returned invalid data"); }
  }
  return { providers: mergeProviders(parsed[0], parsed[1]), error: errors.length ? errors.join("; ") : null };
}
function renderMiniBar(pct, t) {
  const value = Math.max(0, Math.min(100, Number(pct) || 0));
  return h_flex().flex_1().h(10).rounded(2).bg(t.border).overflow_hidden().children([
    div().w(`${value}%`).h_full().bg(color(value, t)),
    ...(value > 0 && value < 100 ? [v_flex().w(2).h_full().justify_between().py(1).children([0, 1, 2].map(() => div().w(1.5).h(2).bg(t.muted)))] : []),
    div().flex_1().h_full(),
  ]);
}

export default class QuotaPanel extends View {
  init(_props, cx) { if (checking()) return; if (!(shared("quota.snapshot")?.providers?.length)) this.refresh(cx); }
  refresh(cx) {
    cx.spawn(async cx => {
      const result = await fetchProviders();
      setShared("quota.snapshot", { updatedAt: Date.now(), providers: result.providers, error: result.error });
      cx.notify();
    });
  }
  render() {
    const t = theme(), snapshot = shared("quota.snapshot") ?? {}, providers = snapshot.providers ?? [];
    return v_flex().id("quota-dialog").size_full().min_h(260).p(16).gap(12).bg(t.background).text_color(t.foreground)
      .child(h_flex().h(34).flex_none().items_center().gap(8).child(div().font_semibold().text_size(16).child("AI quota")).child(div().flex_1())
        .child(div().id("quota-refresh").px(9).py(5).rounded(5).bg(t.raised).cursor_pointer().on_click((_e, cx) => this.refresh(cx)).child("Refresh"))
        .child(div().id("quota-close").px(9).py(5).rounded(5).bg(t.raised).cursor_pointer().on_click(() => closeOverlay(props().overlay)).child("Close")))
      .child(v_flex().id("quota-list").flex_1().min_h(180).gap(12).overflow_y_scrollbar()
        .children(providers.map((provider, i) => {
          const name = provider.provider === "antigravity" ? "Antigravity" : provider.provider === "codex" ? "Codex" : provider.label || provider.provider || provider.key || "Provider";
          const icon = provider.provider === "codex" ? "icons/codex.svg" : provider.provider === "antigravity" ? "icons/antigravity.svg" : null;
          const windows = provider.windows ?? provider.usage ?? [];
          return v_flex().id(`provider-${i}`).gap(8).p(11).rounded(8).bg(t.surface).border_1().border_color(t.border)
            .child(h_flex().gap(7).items_center().when(Boolean(icon), row => row.child(image(icon).size(16))).child(div().font_semibold().child(name))
              .child(div().flex_1()).child(div().text_size(11).text_color(t.dim).child(provider.accountLabel || "")))
            .children(windows.map((w, j) => {
              const pct = Math.max(0, Math.min(100, remaining(w))), c = color(pct, t), reset = countdown(w.resetAt ?? w.reset_at);
              return v_flex().id(`quota-window-${i}-${j}`).gap(5)
                .child(h_flex().items_center().gap(8).text_size(12)
                  .child(div().w(112).flex_none().child(w.label || w.shortLabel || w.name || "Usage"))
                  .when(Number.isFinite(pct), el => el.child(renderMiniBar(pct, t)).child(div().w(48).text_color(c).child(`${pct.toFixed(1)}%`)).when(Boolean(reset), row => row.child(div().w(72).text_color(t.dim).child(`(${reset})`))))
                  .when(!Number.isFinite(pct), el => el.child(div().text_color(t.dim).child("Quota unavailable"))));
            }));
        }))
        .when(!providers.length, el => el.child(div().p(12).text_color(t.dim).child(snapshot.error || "Loading quota data…"))));
  }
}
