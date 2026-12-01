import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, Editor, EditorState } from "gpui-base";
import { spaces, focused, exec, readTextFile, theme, settings, checking, nextCommand, window } from "herdr";

const LANG = { ts: "js", tsx: "js", mts: "js", cts: "js", jsx: "js", mjs: "js", toml: "yaml", jsonc: "json", svelte: "html", vue: "html" };
function context() {
  const space = spaces().find(s => s.active);
  const focus = focused();
  const on = focus?.terminal?.includes("/") ? focus.terminal.split("/")[0] : space?.machine ?? null;
  const cwd = focus?.cwd || space?.folder || null;
  return { cwd, on, key: JSON.stringify([on, cwd]) };
}

function utf8Prefix(text, maxBytes) {
  let bytes = 0, end = 0;
  for (const char of text) {
    const point = char.codePointAt(0), size = point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
    if (bytes + size > maxBytes) break;
    bytes += size; end += char.length;
  }
  return { value: text.slice(0, end), truncated: end < text.length };
}

function matches(path, query) {
  const q = query.toLowerCase().trim();
  if (!q) return true;
  const p = path.toLowerCase();
  if (p.includes(q)) return true;
  let at = 0;
  for (const ch of q) { at = p.indexOf(ch, at); if (at < 0) return false; at++; }
  return true;
}

export default class QuickSearch extends View {
  init(_props, cx) {
    this.input = InputState.new({ placeholder: "Search files…" });
    this.query = ""; this.files = []; this.error = null; this.loading = false;
    this.input.on("change", (_e, cx) => { this.query = this.input.value(); cx.notify(); });
    if (!checking()) {
      this.refresh(cx);
      cx.spawn(async cx => { for (;;) { const command = await nextCommand(); if (command === "focus") this.input.focus(); cx.notify(); } });
    }
  }

  current(ctx) { return this.context === ctx && context().key === ctx.key; }

  refresh(cx) {
    const ctx = context();
    this.context = ctx; this.loading = true; this.error = null;
    this.files = []; this.file = null; this.code?.release(); this.code = null;
    if (!ctx.cwd) { this.loading = false; this.error = "No active folder"; return; }
    cx.spawn(async cx => {
      try {
        const result = await exec("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: ctx.cwd, on: ctx.on });
        let files;
        if (result.code === 0) files = [...new Set(result.stdout.split("\0").filter(Boolean))];
        else if (ctx.on === null && window()?.platform === "windows") {
          const script = "[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false); $ErrorActionPreference='Stop'; $root=(Get-Location).Path; $stack=[Collections.Generic.Stack[string]]::new(); $stack.Push($root); $files=[Collections.Generic.List[string]]::new(); while($stack.Count -and $files.Count -lt 2000){ $dir=$stack.Pop(); foreach($item in Get-ChildItem -LiteralPath $dir -Force -ErrorAction SilentlyContinue){ if($item.PSIsContainer){ if($item.Name -notin @('.git','node_modules','target','__pycache__') -and -not ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)){ $stack.Push($item.FullName) } } elseif($files.Count -lt 2000){ $files.Add($item.FullName.Substring($root.Length).TrimStart([char]92,[char]47)) } } }; $files | ConvertTo-Json -Compress";
          const scan = await exec("powershell", ["-NoProfile", "-Command", script], { cwd: ctx.cwd, timeout: 30000 });
          if (scan.code !== 0) throw new Error(scan.stderr || "Directory scan failed");
          const parsed = JSON.parse(scan.stdout || "[]"); files = Array.isArray(parsed) ? parsed : [parsed];
        } else throw new Error(result.stderr || "Cannot list files");
        if (!this.current(ctx)) return;
        this.files = files.sort((a, b) => a.localeCompare(b));
      } catch (e) { if (this.current(ctx)) this.error = String(e); }
      finally { if (this.current(ctx)) { this.loading = false; cx.notify(); } }
    });
  }

  open(path, cx) {
    const ctx = this.context;
    this.file = path; this.code?.release(); this.code = null; this.fileError = null;
    cx.spawn(async cx => {
      try {
        const text = await readTextFile(`${ctx.cwd}/${path}`, { on: ctx.on });
        if (!this.current(ctx) || this.file !== path) return;
        if (text === null) { this.fileError = "File unavailable"; return; }
        if (text.includes("\0")) { this.fileError = "Binary file · no preview"; return; }
        const t = theme(), ext = path.includes(".") ? path.split(".").pop().toLowerCase() : "txt";
        const preview = utf8Prefix(text, 200000);
        this.code = EditorState.new({ language: LANG[ext] ?? ext, readonly: true, value: preview.value + (preview.truncated ? "\n… (truncated at 200 KB)" : ""), syntax: { keyword: t.ansi5, string: t.ansi2, comment: t.dim, function: t.ansi4, type: t.ansi3, number: t.ansi1, constant: t.ansi6 } });
      } catch (e) { if (this.current(ctx) && this.file === path) this.fileError = String(e); }
      finally { cx.notify(); }
    });
  }

  async close() { this.input?.release(); this.code?.release(); }

  render(cx) {
    const t = theme(), font = settings();
    const ctx = context();
    if (!checking() && ctx.key !== this.context?.key) this.refresh(cx);
    const rows = this.files.filter(path => matches(path, this.query)).slice(0, 250);
    return v_flex().id("quick-search").size_full().min_h(0).rounded(10).overflow_hidden().bg(t.background).border_1().border_color(t.border).text_color(t.foreground).text_size(13)
      .child(h_flex().h(40).flex_none().px(12).gap(8).items_center().border_b(1).border_color(t.border)
        .when(Boolean(this.file), el => el.child(div().id("search-back").cursor_pointer().text_color(t.muted).on_click((_e, cx) => { this.file = null; this.code?.release(); this.code = null; cx.notify(); }).child("←")))
        .child(div().font_semibold().child("Search"))
        .child(div().flex_1())
        .when(!this.file, el => el.child(div().id("search-refresh").px(7).cursor_pointer().text_color(t.muted).on_click((_e, cx) => this.refresh(cx)).child("↻"))))
      .when(!this.file, el => el.child(Input.new(this.input).flex_none().mx(9).my(8).h(34))
        .child(v_flex().id("search-results").flex_1().min_h(0).overflow_y_scrollbar().p(6)
          .children(rows.map(path => h_flex().id(`search-${path}`).h(28).flex_none().px(8).items_center().rounded(6).hover(s => s.bg(t.hover)).cursor_pointer().on_click((_e, cx) => this.open(path, cx)).child(div().truncate().child(path))))
          .when(Boolean(this.error) || (!rows.length && !this.loading), e => e.child(div().p(9).text_size(12).text_color(t.dim).child(this.error || "No matching files")))
          .when(this.loading, e => e.child(div().p(9).text_size(12).text_color(t.dim).child("Indexing files…")))))
      .when(Boolean(this.file), el => el.child(this.code ? Editor.new(this.code).font_family(font.font_family).text_size(font.font_size).flex_1().min_h(0) : div().p(12).text_color(t.dim).child(this.fileError || "Loading preview…")));
  }
}
