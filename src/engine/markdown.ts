// A small Markdown-to-HTML renderer for the memo's own output (headings, lists,
// tables, quotes, bold, italics, links). Input is escaped first.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(s: string): string {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}

export function markdownToHtml(md: string): string {
  const blocks = md.split(/\n{2,}/);
  return blocks
    .map((b) => {
      const lines = b.split('\n');
      if (/^#{1,3} /.test(b)) {
        const level = b.match(/^#+/)![0].length;
        const heading = `<h${level}>${inline(lines[0].replace(/^#+ /, ''))}</h${level}>`;
        return lines.length > 1 ? heading + markdownToHtml(lines.slice(1).join('\n')) : heading;
      }
      if (b.trim() === '---' || b.startsWith('---\n')) return `<hr>${b.startsWith('---\n') ? `<p>${inline(b.slice(4))}</p>` : ''}`;
      if (lines.every((l) => l.startsWith('|'))) {
        const rows = lines.filter((l) => !/^\|[-:| ]+\|$/.test(l)).map((l) => l.slice(1, -1).split('|').map((c) => c.trim()));
        const align = (lines[1] ?? '').slice(1, -1).split('|').map((c) => (c.trim().endsWith(':') ? ' class="num"' : ''));
        const [head, ...body] = rows;
        return `<table><thead><tr>${head.map((c, i) => `<th${align[i] ?? ''}>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body
          .map((r) => `<tr>${r.map((c, i) => `<td${align[i] ?? ''}>${inline(c)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table>`;
      }
      if (lines.every((l) => l.startsWith('- '))) return `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
      if (lines.every((l) => l.startsWith('> '))) return `<blockquote>${inline(lines.map((l) => l.slice(2)).join(' '))}</blockquote>`;
      // A paragraph followed by a list.
      const firstList = lines.findIndex((l) => l.startsWith('- '));
      if (firstList > 0 && lines.slice(firstList).every((l) => l.startsWith('- '))) {
        return `<p>${inline(lines.slice(0, firstList).join(' '))}</p><ul>${lines.slice(firstList).map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
      }
      return `<p>${inline(lines.join(' '))}</p>`;
    })
    .join('\n');
}
