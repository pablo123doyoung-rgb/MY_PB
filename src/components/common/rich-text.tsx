import { Fragment } from "react";
import { cn } from "@/lib/utils";

/** **굵게** 인라인 처리 */
function inline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? (
      <strong key={i} className="font-semibold text-fg">
        {p.slice(2, -2)}
      </strong>
    ) : (
      <Fragment key={i}>{p}</Fragment>
    ),
  );
}

/**
 * AI 응답용 최소 마크다운 렌더러 (## 제목, - 목록, | 표 |, **굵게**).
 * 외부 HTML을 해석하지 않으므로 XSS 위험이 없습니다.
 */
export function RichText({ text, className }: { text: string; className?: string }) {
  const lines = text.split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (line.startsWith("## ")) {
      blocks.push(
        <h3 key={i} className="mt-4 text-[13.5px] font-semibold text-fg first:mt-0">
          {inline(line.slice(3))}
        </h3>,
      );
      i++;
    } else if (line.startsWith("- ")) {
      const start = i;
      const items: string[] = [];
      while (i < lines.length && lines[i].startsWith("- ")) items.push(lines[i++].slice(2));
      blocks.push(
        <ul key={`ul-${start}`} className="mt-1.5 space-y-1">
          {items.map((it, j) => (
            <li key={j} className="relative pl-3.5 before:absolute before:left-0 before:top-[0.7em] before:h-px before:w-2 before:bg-fg-subtle">
              {inline(it)}
            </li>
          ))}
        </ul>,
      );
    } else if (line.startsWith("|")) {
      const start = i;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith("|")) {
        const cells = lines[i].split("|").slice(1, -1).map((c) => c.trim());
        if (!cells.every((c) => /^-+$/.test(c))) rows.push(cells);
        i++;
      }
      const [head, ...body] = rows;
      blocks.push(
        <div key={`tb-${start}`} className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[420px] border-collapse text-[13px]">
            <thead>
              <tr>{head.map((h, j) => <th key={j} className="border-b border-line-strong px-2 py-1.5 text-left font-semibold text-fg">{h}</th>)}</tr>
            </thead>
            <tbody>
              {body.map((r, j) => (
                <tr key={j}>{r.map((c, k) => <td key={k} className="border-b border-line px-2 py-1.5 text-fg-muted">{inline(c)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else {
      blocks.push(
        <p key={i} className="mt-2 first:mt-0">
          {inline(line)}
        </p>,
      );
      i++;
    }
  }
  return <div className={cn("text-[14px] leading-[1.75] text-fg-muted", className)}>{blocks}</div>;
}
