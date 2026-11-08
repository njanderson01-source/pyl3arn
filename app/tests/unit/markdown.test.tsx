import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Markdown } from "@/components/Markdown";

const html = (t: string) => renderToStaticMarkup(<Markdown text={t} />);

describe("Markdown renderer safety (audit)", () => {
  it("never emits raw HTML from text", () => {
    const out = html('<img src=x onerror=alert(1)> **<script>alert(1)</script>**');
    expect(out).not.toMatch(/<img|<script/);
    expect(out).toContain("&lt;script&gt;");
  });
  it("only links http(s) and same-site paths; javascript:/data: stay plain text", () => {
    expect(html("[a](javascript:alert(1))")).not.toContain("<a");
    expect(html("[a](data:text/html,x)")).not.toContain("<a");
    expect(html("[a](https://docs.python.org)")).toContain('rel="noopener noreferrer nofollow"');
    expect(html("[home](/learn)")).toContain('href="/learn"');
  });
  it("does not turn protocol-relative //host or /\\host into a same-tab link", () => {
    expect(html("[x](//evil.example/p)")).not.toContain("<a");
    expect(html("[x](/\\evil.example)")).not.toContain("<a");
  });
  it("caps blockquote nesting so hostile input can't overflow the stack", () => {
    const out = html(">".repeat(20000) + " deep");
    expect((out.match(/<blockquote>/g) ?? []).length).toBeLessThanOrEqual(6);
    expect(out).toContain("deep");
  });
});
