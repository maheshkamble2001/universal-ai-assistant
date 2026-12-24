import React, { useState } from "react";

function cleanMarkdown(source) {
  return String(source || "")
    .replace(/\\([#*_|>~`\-])/g, "$1")
    .replace(/\\\\n/g, "\n");
}

function inlineNodes(value, keyPrefix = "i") {
  const text = String(value || "");
  const token = /(\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\*[^*\n]+\*|_[^_\n]+_|\`[^\`]+\`|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  const result = [];
  let cursor = 0;
  let match;
  let index = 0;
  while ((match = token.exec(text))) {
    if (match.index > cursor) result.push(text.slice(cursor, match.index));
    const value = match[0];
    const key = keyPrefix + index++;
    if (value.startsWith("**") || value.startsWith("__")) result.push(<strong key={key}>{value.slice(2, -2)}</strong>);
    else if (value.startsWith("~~")) result.push(<del key={key}>{value.slice(2, -2)}</del>);
    else if (value.startsWith("*") || value.startsWith("_")) result.push(<em key={key}>{value.slice(1, -1)}</em>);
    else if (value.startsWith("`")) result.push(<code key={key} className="rounded bg-black/10 px-1 py-0.5 font-mono text-[0.92em]">{value.slice(1, -1)}</code>);
    else {
      const link = value.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      result.push(<a key={key} href={link[2]} target="_blank" rel="noopener noreferrer" className="text-emerald-600 underline decoration-emerald-500/50 underline-offset-2 dark:text-emerald-300">{link[1]}</a>);
    }
    cursor = token.lastIndex;
  }
  if (cursor < text.length) result.push(text.slice(cursor));
  return result;
}

function isTableDivider(line) {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
}
function cells(line) {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(cell => cell.trim());
}

export default function MarkdownMessage({ content }) {
  const lines = cleanMarkdown(content).replace(/\r\n?/g, "\n").split("\n");
  const [codeCopyState, setCodeCopyState] = useState({});
  const copyCode = async (code, blockId) => {
    try {
      if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
        throw new Error("Clipboard access is unavailable");
      }
      await navigator.clipboard.writeText(code);
      setCodeCopyState(current => ({ ...current, [blockId]: "Copied" }));
    } catch {
      setCodeCopyState(current => ({ ...current, [blockId]: "Copy failed" }));
    }
  };
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^\s*```/.test(line)) {
      const language = line.replace(/^\s*```/, "").trim().split(/\s+/)[0] || "Code";
      const code = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i++]);
      if (i < lines.length) i++;
      const codeText = code.join("\n");
      const blockId = `code-${blocks.length}`;
      const copyState = codeCopyState[blockId];
      blocks.push(
        <div key={blockId} className="my-3 min-w-0 overflow-hidden rounded-xl border border-gray-700 bg-gray-950/80">
          <div className="flex items-center justify-between gap-3 border-b border-gray-700/80 bg-white/[0.04] px-3 py-2">
            <span className="min-w-0 truncate text-[11px] font-medium uppercase tracking-wider text-gray-400">{language}</span>
            <button
              type="button"
              onClick={() => copyCode(codeText, blockId)}
              className="min-h-11 min-w-11 shrink-0 rounded-md border border-gray-600 px-3 py-2 text-xs font-medium text-gray-200 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              aria-label={copyState === "Copied" ? "Code copied" : "Copy code"}
              title={copyState === "Copy failed" ? "Clipboard access unavailable" : "Copy code"}
            >
              {copyState || "Copy code"}
            </button>
          </div>
          <pre className="max-w-full overflow-x-auto overscroll-x-contain p-3 text-[13px] leading-6 text-gray-100 sm:p-4 sm:text-sm"><code className="font-mono whitespace-pre">{codeText}</code></pre>
        </div>
      );
      continue;
    }
    if (i + 1 < lines.length && line.includes("|") && isTableDivider(lines[i + 1])) {
      const headers = cells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(cells(lines[i++]));
      blocks.push(
        <div key={blocks.length} className="my-3 min-w-0 max-w-full overflow-hidden rounded-xl border border-gray-700">
          <div className="overflow-x-auto overscroll-x-contain" role="region" aria-label="Scrollable response table" tabIndex={0}>
            <table className="w-full min-w-max border-collapse text-left text-xs sm:text-sm">
              <thead className="bg-black/15">
                <tr>{headers.map((cell, index) => <th key={index} scope="col" className="whitespace-nowrap border-b border-gray-700 px-3 py-2.5 font-semibold">{inlineNodes(cell, "h"+index)}</th>)}</tr>
              </thead>
              <tbody>{rows.map((row, ri) => <tr key={ri} className="even:bg-black/5 hover:bg-black/[0.03]">{headers.map((_, ci) => <td key={ci} className="max-w-[20rem] border-b border-gray-700/60 px-3 py-2.5 align-top leading-6 [overflow-wrap:anywhere]">{inlineNodes(row[ci] || "", "r"+ri+"c"+ci)}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <p className="border-t border-gray-700/70 bg-black/[0.03] px-3 py-1.5 text-[10px] text-gray-500 sm:hidden">Swipe horizontally to view all columns</p>
        </div>
      );
      continue;
    }
    const heading = line.match(/^\s*(#{1,6})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const classes = level === 1
        ? "mt-6 mb-3 scroll-mt-4 text-xl font-bold leading-tight tracking-tight sm:text-2xl"
        : level === 2
          ? "mt-5 mb-2.5 scroll-mt-4 text-lg font-semibold leading-tight tracking-tight sm:text-xl"
          : "mt-4 mb-2 scroll-mt-4 text-base font-semibold leading-snug sm:text-lg";
      blocks.push(React.createElement("h"+Math.min(level, 6), {key:blocks.length,className:classes}, inlineNodes(heading[2])));
      i++; continue;
    }
    if (/^\s*(---+|___+|\*\*\*+)\s*$/.test(line)) { blocks.push(<hr key={blocks.length} className="my-4 border-gray-600/70"/>); i++; continue; }
    if (/^\s*>/.test(line)) {
      const quote = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) quote.push(lines[i++].replace(/^\s*>\s?/, ""));
      blocks.push(<blockquote key={blocks.length} className="my-4 rounded-r-lg border-l-2 border-emerald-500 bg-emerald-500/[0.05] py-2 pl-4 pr-3 text-gray-300">{quote.map((q, qi) => <p key={qi} className="my-1 leading-7">{inlineNodes(q)}</p>)}</blockquote>);
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*+]\s+/, ""));
      blocks.push(<ul key={blocks.length} className="my-3 list-disc space-y-2 pl-6 leading-7 marker:text-emerald-500">{items.map((item, ix) => <li key={ix} className="pl-1">{inlineNodes(item)}</li>)}</ul>);
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ""));
      blocks.push(<ol key={blocks.length} className="my-3 list-decimal space-y-2 pl-6 leading-7 marker:font-semibold marker:text-emerald-500">{items.map((item, ix) => <li key={ix} className="pl-1">{inlineNodes(item)}</li>)}</ol>);
      continue;
    }
    const paragraph = [line.trim()];
    i++;
    while (i < lines.length && lines[i].trim() && !/^\s*(#{1,6}\s|>|[-*+]\s|\d+[.)]\s|```)/.test(lines[i]) && !(i + 1 < lines.length && lines[i].includes("|") && isTableDivider(lines[i+1]))) paragraph.push(lines[i++].trim());
    blocks.push(<p key={blocks.length} className="my-3 text-[0.9375rem] leading-7 sm:text-base [overflow-wrap:anywhere]">{inlineNodes(paragraph.join(" "))}</p>);
  }
  return <div className="chat-markdown min-w-0 max-w-full break-words [overflow-wrap:anywhere]">{blocks}</div>;
}
