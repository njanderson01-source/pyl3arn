import { Fragment, type ReactNode } from "react";

/**
 * Tiny, safe Markdown renderer for curriculum and tutor text. It builds React elements directly
 * (never dangerouslySetInnerHTML), so model or content text can't inject HTML.
 * Supports: headings, paragraphs, ~~~/``` fences, lists, tables, blockquotes, **bold**, *italic*, `code`, [links](https://... or same-site /paths; protocol-relative // links are not linked).
 */
function inline(text: string, key = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\s][^*]*\*)|(\[[^\]]+\]\((https?:\/\/[^)\s]+|\/(?![\/\\])[^)\s]*)\))/g;
  let last = 0, m: RegExpExecArray | null, n = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${n++}`;
    if (m[1]) out.push(<code key={k}>{m[1].slice(1, -1)}</code>);
    else if (m[2]) out.push(<strong key={k}>{inline(m[2].slice(2, -2), k)}</strong>);
    else if (m[3]) out.push(<em key={k}>{inline(m[3].slice(1, -1), k)}</em>);
    else if (m[4]) {
      const label = m[4].slice(1, m[4].indexOf("]("));
      const href = m[5];
      const external = href.startsWith("http");
      out.push(<a key={k} href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>{label}</a>);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Blockquotes nest by recursion; cap it so hostile text (e.g. 10k ">" characters) can't blow the stack. */
const MAX_QUOTE_DEPTH = 5;

export function Markdown({ text, className, depth = 0 }: { text: string; className?: string; depth?: number }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0, b = 0;
  const isTableRow = (l: string) => /^\s*\|.*\|\s*$/.test(l);
  while (i < lines.length) {
    const line = lines[i];
    const fence = line.match(/^\s*(~~~|```)\s*([\w-]*)\s*$/);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) body.push(lines[i++]);
      i++;
      blocks.push(<pre key={b++} className="md-code" data-lang={fence[2] || undefined}><code>{body.join("\n")}</code></pre>);
      continue;
    }
    if (!line.trim()) { i++; continue; }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const level = Math.min(h[1].length + 2, 6);
      const Tag = `h${level}` as "h3";
      blocks.push(<Tag key={b++}>{inline(h[2])}</Tag>);
      i++;
      continue;
    }
    if (isTableRow(line) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const head = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && isTableRow(lines[i])) rows.push(cells(lines[i++]));
      blocks.push(
        <div key={b++} className="md-table-wrap"><table>
          <thead><tr>{head.map((c, j) => <th key={j}>{inline(c)}</th>)}</tr></thead>
          <tbody>{rows.map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j}>{inline(c)}</td>)}</tr>)}</tbody>
        </table></div>,
      );
      continue;
    }
    if (/^\s*>/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ""));
      blocks.push(
        <blockquote key={b++}>
          {depth < MAX_QUOTE_DEPTH ? <Markdown text={body.join("\n")} depth={depth + 1} /> : <p>{body.join(" ")}</p>}
        </blockquote>,
      );
      continue;
    }
    const listRe = /^\s*([-*]|\d+[.)])\s+(.*)$/;
    if (listRe.test(line)) {
      const ordered = /^\s*\d/.test(line);
      const items: string[] = [];
      while (i < lines.length && (listRe.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        const mm = lines[i].match(listRe);
        if (mm) items.push(mm[2]); else items[items.length - 1] += " " + lines[i].trim();
        i++;
      }
      const L = ordered ? "ol" : "ul";
      blocks.push(<L key={b++}>{items.map((it, j) => <li key={j}>{inline(it, `${b}-${j}`)}</li>)}</L>);
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^\s*(~~~|```|#{1,4}\s|>|[-*]\s|\d+[.)]\s)/.test(lines[i]) && !(isTableRow(lines[i]) && para.length === 0)) para.push(lines[i++].trim());
    if (!para.length) { para.push(lines[i++].trim()); }
    blocks.push(<p key={b++}>{para.map((p, j) => <Fragment key={j}>{j > 0 && " "}{inline(p, `${b}-${j}`)}</Fragment>)}</p>);
  }
  return <div className={`md ${className ?? ""}`}>{blocks}</div>;
}
