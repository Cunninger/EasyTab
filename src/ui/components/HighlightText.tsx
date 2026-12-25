import { computeTextHighlightRanges } from '../../core/search';

interface HighlightTextProps {
  text: string;
  query?: string;
  allowFuzzy?: boolean;
}

export function HighlightText({ text, query, allowFuzzy = true }: HighlightTextProps) {
  if (!query || !query.trim()) {
    return <>{text}</>;
  }

  const ranges = computeTextHighlightRanges(text, query, allowFuzzy);
  if (ranges.length === 0) {
    return <>{text}</>;
  }

  const parts: preact.ComponentChildren[] = [];
  let cursor = 0;

  for (let i = 0; i < ranges.length; i += 1) {
    const range = ranges[i];
    if (!range) continue;
    const [start, end] = range;
    if (start > cursor) {
      parts.push(text.slice(cursor, start));
    }
    parts.push(
      <mark
        key={i}
        style={{
          backgroundColor: 'var(--et-accent-fill)',
          color: 'var(--et-accent)',
          borderRadius: '3px',
          padding: '0 1.5px',
          fontWeight: 600,
        }}
      >
        {text.slice(start, end)}
      </mark>,
    );
    cursor = end;
  }

  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }

  return <>{parts}</>;
}
