// A small, safe Markdown renderer for the content files.
// Supports: ## ### #### headings, paragraphs, - and 1. lists, **bold**, *italic*,
// `code`, ```fenced code```, | tables |, [links](url), ::: Title ... ::: callouts, and
// ??? Question ... ??? for an answer that stays hidden until opened.
// All text is HTML-escaped first, so content files cannot inject markup.

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function safeUrl(u) {
  const url = u.trim();
  if (/^(https?:|#|\.\/|\/|mailto:)/i.test(url) || !/^[a-z]+:/i.test(url)) return url;
  return '#';
}

export function inline(src) {
  // Pull code spans out first (as placeholders) so bold and links can wrap them.
  const codes = [];
  let s = String(src ?? '').replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = esc(s);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => {
    const href = safeUrl(u.replace(/&amp;/g, '&'));
    const ext = /^https?:/i.test(href);
    return `<a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => `<code>${esc(codes[Number(n)])}</code>`);
}

const isFence = (l) => /^\s*```/.test(l);
const isCallout = (l) => /^\s*:::/.test(l);
const isReveal = (l) => /^\s*\?\?\?/.test(l);
const isHeading = (l) => /^#{1,4}\s+/.test(l);
const isUl = (l) => /^\s*[-*]\s+/.test(l);
const isOl = (l) => /^\s*\d+[.)]\s+/.test(l);
const isTableStart = (lines, i) => /^\s*\|/.test(lines[i]) && i + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1]);

function splitRow(l) {
  let s = l.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  return s.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

// headingBase: the level a "##" heading renders at (2 in articles, 3 inside cards).
export function md(src, headingBase = 2) {
  const lines = String(src ?? '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }

    if (isFence(l)) {
      const lang = l.trim().slice(3).trim();
      const buf = [];
      i++;
      while (i < lines.length && !isFence(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<pre class="code"${lang ? ` data-lang="${esc(lang)}"` : ''}>${esc(buf.join('\n'))}</pre>`);
      continue;
    }

    if (isCallout(l)) {
      const title = l.trim().slice(3).trim();
      const buf = [];
      i++;
      while (i < lines.length && !/^\s*:::\s*$/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<div class="callout">${title ? `<span class="ct">${inline(title)}</span>` : ''}<div>${md(buf.join('\n'), headingBase + 1)}</div></div>`);
      continue;
    }

    if (isReveal(l)) {
      const question = l.trim().slice(3).trim();
      const buf = [];
      i++;
      while (i < lines.length && !/^\s*\?\?\?\s*$/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<details class="deeper"><summary>${inline(question)}</summary>${md(buf.join('\n'), headingBase + 1)}</details>`);
      continue;
    }

    if (isHeading(l)) {
      const m = l.match(/^(#{1,4})\s+(.*)$/);
      const lvl = Math.min(6, m[1].length - 2 + headingBase);
      out.push(`<h${lvl}>${inline(m[2])}</h${lvl}>`);
      i++;
      continue;
    }

    if (isTableStart(lines, i)) {
      const head = splitRow(lines[i]);
      i += 2;
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(splitRow(lines[i++]));
      out.push('<div class="table-wrap"><table class="tbl"><thead><tr>' +
        head.map((h) => `<th>${inline(h)}</th>`).join('') + '</tr></thead><tbody>' +
        rows.map((r) => '<tr>' + head.map((_, c) => `<td>${inline(r[c] ?? '')}</td>`).join('') + '</tr>').join('') +
        '</tbody></table></div>');
      continue;
    }

    if (isUl(l) || isOl(l)) {
      const ordered = isOl(l);
      const start = ordered ? parseInt(l.trim(), 10) : 1;
      const items = [];
      while (i < lines.length && lines[i].trim()) {
        const cur = lines[i];
        if (ordered ? isOl(cur) : isUl(cur)) items.push(cur.replace(ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*]\s+/, ''));
        else if (/^\s+/.test(cur) && items.length) items[items.length - 1] += ' ' + cur.trim();
        else break;
        i++;
      }
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}${ordered && start !== 1 ? ` start="${start}"` : ''}>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</${tag}>`);
      continue;
    }

    const buf = [];
    while (i < lines.length && lines[i].trim() && !isFence(lines[i]) && !isCallout(lines[i]) && !isReveal(lines[i]) &&
      !isHeading(lines[i]) && !isUl(lines[i]) && !isOl(lines[i]) && !isTableStart(lines, i)) {
      buf.push(lines[i++].trim());
    }
    out.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return out.join('\n');
}

export function plain(src) {
  return String(src ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(#{1,4}|:::|\?\?\?|\[\[figure:.*|[-*]\s|\d+[.)]\s|\|?\s*:?-{3,}.*)/gm, ' ')
    .replace(/\*\*|`/g, '')
    .replace(/\|/g, ' ')
    .replace(/(^|\s)\*(\S)/g, '$1$2').replace(/(\S)\*(\s|$)/g, '$1$2')
    .replace(/\s+/g, ' ').trim();
}
