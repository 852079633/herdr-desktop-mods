import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { checking, exec, home, shared, setShared, theme, closeOverlay, props } from "herdr";

export default class OvisControl extends View {
  init(_props, cx) { if (!checking() && !shared("ovis.status")) this.refresh(cx); }
  async readStatus() {
    try {
      const cmd = `${home()}\\AppData\\Local\\ovis\\cmd\\ovis.cmd`;
      const r = await exec("cmd", ["/c", cmd, "status", "--json"], { timeout: 5000 });
      const data = JSON.parse(r.stdout);
      const status = { running: Boolean(data.running), version: data.version ?? null, relay: data.relay ?? null, account: data.account ?? null, problem: data.problem ?? null, url: "http://127.0.0.1:7317", checkedAt: Date.now(), error: null };
      setShared("ovis.status", status);
    } catch (e) { setShared("ovis.status", { running: false, version: null, relay: null, account: null, problem: null, url: "http://127.0.0.1:7317", checkedAt: Date.now(), error: String(e) }); }
  }
  refresh(cx) { cx.spawn(async cx => { await this.readStatus(); cx.notify(); }); }
  action(cx, command) {
    cx.spawn(async cx => {
      const current = shared("ovis.status") ?? {};
      try {
        const path = `${home()}\\AppData\\Local\\ovis\\cmd\\ovis.cmd`;
        const r = await exec("cmd", ["/c", path, command], { timeout: 15000 });
        if (r.code !== 0) throw new Error(r.stderr || r.stdout || `Ovis ${command} failed`);
      } catch (e) { setShared("ovis.status", { ...current, error: String(e) }); }
      await this.readStatus(); cx.notify();
    });
  }
  openBrowser(cx) { cx.spawn(async cx => { try { await exec("cmd", ["/c", "start", "", "http://127.0.0.1:7317"]); } catch (e) { setShared("ovis.status", { ...(shared("ovis.status") ?? {}), error: String(e) }); cx.notify(); } }); }
  render() {
    const t = theme(), s = shared("ovis.status") ?? {}, button = (id, text, action) => div().id(id).px(10).py(7).rounded(6).bg(t.raised).cursor_pointer().text_color(t.foreground).on_click((_e, cx) => action(cx)).child(text);
    const relayText = s.relay == null
      ? "—"
      : typeof s.relay === "object"
        ? (s.relay.on ? (s.relay.connected ? "Connected" : (s.relay.phase || "Connecting")) : (s.relay.phase || "off"))
        : String(s.relay);
    return v_flex().id("ovis-dialog").size_full().min_h(0).p(16).gap(12).bg(t.background).text_color(t.foreground)
      .child(h_flex().h(34).flex_none().items_center().gap(8).child(div().font_semibold().text_size(16).child("Ovis Remote"))
        .child(div().flex_1()).child(button("ovis-refresh", "Refresh", cx => this.refresh(cx))).child(button("ovis-close", "Close", () => closeOverlay(props().overlay))))
      .child(v_flex().gap(9).p(12).rounded(8).bg(t.surface).border_1().border_color(t.border)
        .child(h_flex().gap(7).items_center().child(div().size(8).rounded(4).bg(s.running ? t.done : t.dim)).child(s.running ? "Online" : "Stopped"))
        .child(h_flex().gap(7).child(div().text_color(t.dim).child("Version")).child(s.version ?? "—"))
        .child(h_flex().gap(7).child(div().text_color(t.dim).child("URL")).child(s.url || "http://127.0.0.1:7317"))
        .child(h_flex().gap(7).child(div().text_color(t.dim).child("Backend")).child("herdr-core"))
        .child(h_flex().gap(7).child(div().text_color(t.dim).child("Relay")).child(relayText))
        .child(h_flex().gap(7).child(div().text_color(t.dim).child("Account")).child(s.account == null ? "—" : typeof s.account === "object" ? (s.account.label ?? s.account.state ?? JSON.stringify(s.account)) : s.account))
        .when(Boolean(s.problem || s.error), el => el.child(div().text_color(t.blocked).child(s.problem || s.error))))
      .child(h_flex().gap(8).children([button("ovis-toggle", s.running ? "Stop" : "Start", cx => this.action(cx, s.running ? "stop" : "start")), button("ovis-browser", "Open Browser", cx => this.openBrowser(cx))]));
  }
}
