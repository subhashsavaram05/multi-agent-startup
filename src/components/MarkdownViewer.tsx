import React, { useMemo, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { downloadMarkdownText } from "../utils/exportReport";

interface MarkdownViewerProps {
  markdown: string;
  filename?: string;
  title?: string;
  loading?: boolean;
  error?: string | null;
}

type MdBlock =
  | { type: "heading"; level: 1 | 2 | 3 | 4; text: string }
  | { type: "hr" }
  | { type: "blockquote"; lines: string[] }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "paragraph"; lines: string[] };

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|") && !trimmed.includes("-")) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function parseMarkdown(source: string): MdBlock[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: MdBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    // Headings (# to ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      blocks.push({ type: "heading", level, text: headingMatch[2].trim() });
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "blockquote", lines: quoteLines });
      continue;
    }

    // Pipe table
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length) {
        const rowTrimmed = lines[i].trim();
        if (!rowTrimmed || !rowTrimmed.includes("|")) break;
        rows.push(splitTableRow(rowTrimmed));
        i += 1;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Paragraph (accumulate until blank line or block starter)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        !next ||
        /^#{1,4}\s+/.test(next) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(next) ||
        next.startsWith(">") ||
        /^[-*+]\s+/.test(next) ||
        /^\d+\.\s+/.test(next) ||
        (next.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(next);
      i += 1;
    }
    blocks.push({ type: "paragraph", lines: paraLines });
  }

  return blocks;
}

function renderInline(text: string): React.ReactNode[] {
  // Pure React text/inline node tokenization: **bold**, `code`, _italic_ or *italic*
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|_[^_]+_|\*[^*]+\*)/g;
  const parts = text.split(pattern);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#111312]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-[#EFF6E3] px-1.5 py-0.5 font-mono text-[11px] text-[#2B420D]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (
      ((part.startsWith("_") && part.endsWith("_")) ||
        (part.startsWith("*") && part.endsWith("*"))) &&
      part.length > 2
    ) {
      return (
        <em key={idx} className="italic text-[#2C3526]">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const MarkdownViewer: React.FC<MarkdownViewerProps> = ({
  markdown,
  filename = "report.md",
  title,
  loading = false,
  error = null,
}) => {
  const [copied, setCopied] = useState(false);
  const blocks = useMemo(() => parseMarkdown(markdown), [markdown]);

  const handleCopy = async () => {
    if (!markdown) return;
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted iframe; ignore silently
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] p-6 text-xs text-[#5A6353]">
        Loading Markdown report...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-300 bg-rose-50 p-5 text-xs text-rose-900">
        {error}
      </div>
    );
  }

  if (!markdown.trim()) {
    return (
      <div className="rounded-xl border border-[#E1EAD4] bg-[#FAFDF7] p-6 text-xs text-[#5A6353]">
        Markdown report is not available yet.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#DDE7CE] bg-[#FAFDF7]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E1EAD4] px-5 py-3">
        <span className="font-mono text-[11px] font-medium text-[#5A6353]">
          {title ? `${title} · ` : ""}
          {filename}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7D9AE] bg-white px-3 py-1.5 text-xs font-semibold text-[#2E460F] transition-colors hover:bg-[#EFF6E3] whitespace-nowrap cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#3F5D16]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Markdown</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => downloadMarkdownText(markdown, filename)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7D9AE] bg-white px-3 py-1.5 text-xs font-semibold text-[#2E460F] transition-colors hover:bg-[#EFF6E3] whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download .md</span>
          </button>
        </div>
      </div>

      <article className="space-y-4 overflow-x-auto px-6 py-5 text-sm leading-relaxed text-[#384132]">
        {blocks.map((block, idx) => {
          if (block.type === "hr") {
            return <hr key={idx} className="my-5 border-[#DCE6CE]" />;
          }
          if (block.type === "heading") {
            if (block.level === 1) {
              return (
                <h1
                  key={idx}
                  className="border-b border-[#DCE6CE] pb-2 font-display text-xl font-bold tracking-tight text-[#111312]"
                >
                  {renderInline(block.text)}
                </h1>
              );
            }
            if (block.level === 2) {
              return (
                <h2
                  key={idx}
                  className="pt-3 font-display text-base font-bold text-[#283B0E]"
                >
                  {renderInline(block.text)}
                </h2>
              );
            }
            if (block.level === 3) {
              return (
                <h3 key={idx} className="pt-2 font-display text-sm font-bold text-[#111312]">
                  {renderInline(block.text)}
                </h3>
              );
            }
            return (
              <h4 key={idx} className="pt-1 text-xs font-bold uppercase tracking-wide text-[#4F6F1F]">
                {renderInline(block.text)}
              </h4>
            );
          }
          if (block.type === "blockquote") {
            return (
              <blockquote
                key={idx}
                className="rounded-lg border border-[#CFE0B8] bg-[#EFF6E3]/70 px-4 py-3 text-xs leading-relaxed text-[#2F3B26]"
              >
                {block.lines.map((line, lineIdx) => (
                  <p key={lineIdx} className={lineIdx > 0 ? "mt-1.5" : undefined}>
                    {renderInline(line)}
                  </p>
                ))}
              </blockquote>
            );
          }
          if (block.type === "table") {
            return (
              <div key={idx} className="overflow-x-auto rounded-lg border border-[#DCE6CE] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#DCE6CE] bg-[#F3F8EB] text-[#3F4A37]">
                    <tr>
                      {block.headers.map((header, hIdx) => (
                        <th key={hIdx} className="px-3.5 py-2.5 font-semibold whitespace-nowrap">
                          {renderInline(header)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EFE0]">
                    {block.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-[#FAFDF7]">
                        {block.headers.map((_, cIdx) => (
                          <td key={cIdx} className="px-3.5 py-2.5 align-top text-[#384132] tabular-nums">
                            {renderInline(row[cIdx] ?? "")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          if (block.type === "ul") {
            return (
              <ul key={idx} className="space-y-1.5 pl-4 text-xs leading-relaxed text-[#3F4839]">
                {block.items.map((item, iIdx) => (
                  <li key={iIdx} className="list-disc">
                    {renderInline(item)}
                  </li>
                ))}
              </ul>
            );
          }
          if (block.type === "ol") {
            return (
              <ol key={idx} className="space-y-1.5 pl-5 text-xs leading-relaxed text-[#3F4839]">
                {block.items.map((item, iIdx) => (
                  <li key={iIdx} className="list-decimal">
                    {renderInline(item)}
                  </li>
                ))}
              </ol>
            );
          }
          return (
            <p key={idx} className="text-xs leading-relaxed text-[#3F4839]">
              {block.lines.map((line, lIdx) => (
                <React.Fragment key={lIdx}>
                  {lIdx > 0 && <br />}
                  {renderInline(line)}
                </React.Fragment>
              ))}
            </p>
          );
        })}
      </article>
    </div>
  );
};
