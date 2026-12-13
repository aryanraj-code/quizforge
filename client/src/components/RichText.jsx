import katex from 'katex';

/**
 * Render inline KaTeX math ($...$ or \(...\)), display KaTeX math ($$...$$ or \[...\]),
 * inline code (`...`), and fenced code blocks (```lang\n...\n```) safely.
 */
function renderInlineTokens(text, keyPrefix = 't') {
  if (!text) return null;

  // Match inline code (`...`), display math ($$...$$ / \[...\]), or inline math ($...$ / \(...\))
  const tokenRegex =
    /(`[^`\n]+`|\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)(?:\\.|[^$\n])+?(?<!\s)\$)/g;

  const parts = String(text).split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;
    const key = `${keyPrefix}-${idx}`;

    // Inline code
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={key}
          className="mx-0.5 rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[0.88em] font-semibold text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-indigo-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    // Display math $$...$$ or \[...\]
    if (
      (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) ||
      (part.startsWith('\\[') && part.endsWith('\\]') && part.length > 4)
    ) {
      const expr = part.slice(2, -2).trim();
      const html = katex.renderToString(expr, {
        displayMode: true,
        throwOnError: false,
      });
      return (
        <span
          key={key}
          className="my-2 block overflow-x-auto py-1"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }

    // Inline math $...$ or \(...\)
    if (
      (part.startsWith('$') && part.endsWith('$') && part.length > 2) ||
      (part.startsWith('\\(') && part.endsWith('\\)') && part.length > 4)
    ) {
      const expr = part.startsWith('\\(') ? part.slice(2, -2).trim() : part.slice(1, -1).trim();
      // Skip plain currency numbers like $100 or $50.00
      if (!part.startsWith('\\(') && /^\d+(?:[.,]\d+)?$/.test(expr)) {
        return <span key={key}>{part}</span>;
      }
      const html = katex.renderToString(expr, {
        displayMode: false,
        throwOnError: false,
      });
      return (
        <span
          key={key}
          className="inline-block align-middle"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }

    return <span key={key}>{part}</span>;
  });
}

export default function RichText({ text, className = '' }) {
  if (text === null || text === undefined) return null;
  const source = String(text);

  // Split out fenced code blocks ```lang\n...\n```
  const blockRegex = /(```[\w-]*\n[\s\S]*?```)/g;
  const segments = source.split(blockRegex);

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (!seg) return null;
        if (seg.startsWith('```') && seg.endsWith('```') && seg.length >= 6) {
          const inner = seg.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;

          return (
            <pre
              key={`blk-${idx}`}
              className="my-2.5 overflow-x-auto rounded-xl border border-slate-200 bg-slate-900 p-3.5 text-xs leading-relaxed text-slate-100 dark:border-slate-700 dark:bg-slate-950"
            >
              {lang && (
                <span className="mb-1.5 block text-[10px] font-mono uppercase tracking-wider text-indigo-300">
                  {lang}
                </span>
              )}
              <code className="font-mono">{code.trimEnd()}</code>
            </pre>
          );
        }

        return <span key={`seg-${idx}`}>{renderInlineTokens(seg, `seg-${idx}`)}</span>;
      })}
    </span>
  );
}
