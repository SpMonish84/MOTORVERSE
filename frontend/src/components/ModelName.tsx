// Preserve the original text for search, copy and assistive technology.
const designation =
  /\b(?:[SR] \d{3,4} [A-Z]{1,3}|911 GT3 RS|GT \d{3,4}|Panigale V4|[A-Z0-9]+-[A-Z0-9]+)\b/g;
export function ModelName({ text }: { text: string }) {
  const parts = [];
  let offset = 0;
  for (const match of text.matchAll(designation)) {
    if (match.index > offset) parts.push(text.slice(offset, match.index));
    parts.push(
      <span className="modelGroup" key={match.index}>
        {match[0]}
      </span>,
    );
    offset = match.index + match[0].length;
  }
  return (
    <>
      {parts}
      {text.slice(offset)}
    </>
  );
}
