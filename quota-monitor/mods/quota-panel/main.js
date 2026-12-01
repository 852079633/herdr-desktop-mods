import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { checking, exec, shared, setShared, theme, closeOverlay, props, appHome } from "herdr";

const remaining = w => Number(w.remainingPercent ?? w.remaining_percent ?? (w.usedPercent != null ? 100 - Number(w.usedPercent) : NaN));
const color = (n, t) => n < 20 ? t.blocked : n < 45 ? t.working : "#6395f9";
function validResetAt(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}
function countdown(resetAt) {
  const valid = validResetAt(resetAt);
  if (valid === null) return "";
  let seconds = Math.max(0, valid - Date.now() / 1000);
  const days = Math.floor(seconds / 86400); seconds %= 86400;
  const hours = Math.floor(seconds / 3600); seconds %= 3600;
  const minutes = Math.floor(seconds / 60);
  return days ? `${days}d ${hours}h` : `${hours}h ${minutes}m`;
}
function formatDateTime(unixSec, compact = false) {
  const valid = validResetAt(unixSec);
  if (valid === null) return "";
  const date = new Date(valid * 1000);
  if (!Number.isFinite(date.getTime())) return "";
  const now = new Date();
  const hhmm = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  if (date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate()) return compact ? hhmm : `今天 ${hhmm}`;
  return `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")} ${hhmm}`;
}
function formatCreditDate(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "—";
  const offsetHours = Math.round(-date.getTimezoneOffset() / 60);
  const gmt = `GMT${offsetHours >= 0 ? "+" : ""}${offsetHours}`;
  const hhmm = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  return `${date.getMonth() + 1}月${date.getDate()}日 ${gmt} ${hhmm}`;
}
function translateCreditTitle(title) {
  if (!title) return "完全重置";
  if (/full reset\s*\(weekly\s*\+\s*5\s*hr\)/i.test(title)) return "完全重置（每周 + 5 小时）";
  return title;
}
function normalize(provider) {
  const source = provider.windows ?? provider.usage ?? [];
  if (!Array.isArray(source) || source.some(w => !w || typeof w !== "object")) throw new Error("invalid windows");
  const windows = source.map(w => ({ ...w, label: w.label === "Wk" ? "7d" : w.label, shortLabel: w.shortLabel === "Wk" ? "7d" : w.shortLabel }));
  return { ...provider, windows };
}
function mergeProviders(existingProviders, cliProviders, codexProviders) {
  const byProvider = new Map();
  for (const p of existingProviders ?? []) if (p?.provider) byProvider.set(p.provider, normalize(p));
  for (const p of cliProviders) if (p?.provider) byProvider.set(p.provider, normalize(p));
  for (const p of codexProviders) if (p?.provider) byProvider.set(p.provider, normalize(p));
  return [...byProvider.values()].sort((a, b) => (a.provider === "antigravity" ? -1 : b.provider === "antigravity" ? 1 : a.provider === "codex" ? -1 : b.provider === "codex" ? 1 : 0));
}
async function fetchProviders() {
  const results = await Promise.allSettled([
    exec("quota-cli", ["usage", "--json"], { timeout: 25000 }),
    exec("node", [`${appHome()}/mods/status-pro/fetch-codex-quota.mjs`], { timeout: 15000 }),
  ]);
  const parsed = [[], []], errors = [];
  for (let i = 0; i < results.length; i++) {
    const item = results[i];
    if (item.status !== "fulfilled") { errors.push(i ? "Codex quota unavailable" : "Quota CLI unavailable"); continue; }
    const raw = (item.value.stdout ?? "").trim();
    if (i ? (item.value.code !== 0 || !raw.startsWith("{")) : !raw.startsWith("[")) {
      errors.push(i ? "Codex quota unavailable" : "Quota CLI unavailable");
      continue;
    }
    try {
      const data = i ? [JSON.parse(raw)] : JSON.parse(raw);
      if (!Array.isArray(data) || data.some(p => !p || typeof p.provider !== "string")) throw new Error("invalid response");
      if (i && data[0]?.provider !== "codex") throw new Error("invalid Codex provider");
      parsed[i] = data.map(normalize);
    } catch { errors.push(i ? "Codex quota returned invalid data" : "Quota CLI returned invalid data"); }
  }
  const existing = shared("quota.snapshot")?.providers ?? [];
  return { providers: mergeProviders(existing, parsed[0], parsed[1]), error: errors.length ? errors.join("; ") : null };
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
  init(_props, cx) {
    this.resetTab = "available";
    if (checking()) return;
    const codex = (shared("quota.snapshot")?.providers ?? []).find(p => p.provider === "codex");
    if (!codex || codex.resetCredits === undefined) this.refresh(cx);
  }
  refresh(cx) {
    cx.spawn(async cx => {
      const result = await fetchProviders();
      setShared("quota.snapshot", { updatedAt: Date.now(), providers: result.providers, error: result.error });
      cx.notify();
    });
  }
  openUsageSettings(cx) {
    cx.spawn(async cx => {
      try { await exec("cmd", ["/c", "start", "", "https://chatgpt.com/codex/settings/usage"]); } catch {}
      cx.notify();
    });
  }
  renderResetCredits(resetCredits, t) {
    const all = Array.isArray(resetCredits?.credits) ? resetCredits.credits : [];
    const available = all.filter(c => c.status === "available");
    const history = all.filter(c => c.status !== "available");
    const count = resetCredits?.availableCount ?? available.length;
    const rows = this.resetTab === "available" ? available : history;
    const tab = (id, text, active) => div().id(`reset-tab-${id}`).pb(6).cursor_pointer().text_size(12.5)
      .border_b(2).border_color(active ? t.foreground : "#00000000")
      .text_color(active ? t.foreground : t.dim).when(active, el => el.font_semibold())
      .on_click((_e, cx) => { this.resetTab = id; cx.notify(); }).child(text);
    return v_flex().id("reset-credits-section").gap(10).p(14).rounded(8).bg(t.surface).border_1().border_color(t.border)
      .child(v_flex().gap(3)
        .child(div().font_semibold().text_size(14.5).child("使用限额重置"))
        .child(div().text_size(12).text_color(t.muted).child("使用一次重置，即可恢复你的 5 小时限额、每周限额，或同时恢复两者")))
      .child(h_flex().gap(18).border_b(1).border_color(t.border)
        .child(tab("available", `可用 ${count}`, this.resetTab === "available"))
        .child(tab("history", "历史记录", this.resetTab === "history")))
      .when(rows.length > 0, el => el.child(v_flex().children(rows.map((c, idx) => {
        const sub = c.status === "available"
          ? `将于 ${formatCreditDate(c.expiresAt)} 到期`
          : c.redeemedAt ? `已于 ${formatCreditDate(c.redeemedAt)} 使用` : `状态：${c.status}`;
        return h_flex().id(`reset-credit-${idx}`).py(10).items_center().justify_between().gap(12)
          .when(idx > 0, r => r.border_t(1).border_color(t.border))
          .child(v_flex().gap(3).child(div().font_semibold().text_size(13).child(translateCreditTitle(c.title)))
            .child(div().text_size(12).text_color(t.muted).child(sub)))
          .when(c.status === "available", r => r.child(div().id(`redeem-credit-${idx}`).px(14).py(7).rounded_full().bg(t.raised)
            .hover(s => s.bg(t.hover)).cursor_pointer().text_size(12).text_color(t.foreground)
            .on_click((_e, cx) => this.openUsageSettings(cx)).child("使用重置额度")));
      }))))
      .when(rows.length === 0, el => el.child(div().py(10).text_size(12).text_color(t.dim).child(this.resetTab === "available" ? "暂无可用重置额度" : "暂无历史记录")));
  }
  render() {
    const t = theme(), snapshot = shared("quota.snapshot") ?? {}, providers = snapshot.providers ?? [];
    const codexCredits = providers.find(p => p.provider === "codex" && p.resetCredits)?.resetCredits ?? null;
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
              const pct = Math.max(0, Math.min(100, remaining(w))), c = color(pct, t), resetAt = validResetAt(w.resetAt ?? w.reset_at), reset = countdown(resetAt), exact = formatDateTime(resetAt, true);
              return v_flex().id(`quota-window-${i}-${j}`).gap(5)
                .child(h_flex().items_center().gap(8).text_size(12)
                  .child(div().w(112).flex_none().child(w.label || w.shortLabel || w.name || "Usage"))
                  .when(Number.isFinite(pct), el => el.child(renderMiniBar(pct, t)).child(div().w(48).flex_none().text_color(c).child(`${pct.toFixed(1)}%`)))
                  .when(!Number.isFinite(pct), el => el.child(div().text_color(t.dim).child("Quota unavailable")))
                  .when(Boolean(reset), el => el.child(div().w(148).flex_none().text_color(t.dim).child(`${reset} (${exact})`))));
            }));
        }))
        .when(Boolean(codexCredits), el => el.child(this.renderResetCredits(codexCredits, t)))
        .when(!providers.length, el => el.child(div().p(12).text_color(t.dim).child(snapshot.error || "Loading quota data…"))));
  }
}
