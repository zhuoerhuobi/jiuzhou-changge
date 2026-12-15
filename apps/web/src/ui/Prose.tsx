import { Fragment, type ReactNode } from 'react';

export type ProseLink = { start: number; text: string; node: ReactNode };
export type ProseBlock = {
  kind: 'heading' | 'quote' | 'paragraph';
  text: string;
  links?: ProseLink[];
};

/**
 * 解析轻量叙事文本：支持空行分段、`##`/`###` 小标题、`>` 引文块与行内 `**加粗**`。
 * 不解析原始 HTML 或复杂语法，保证纯文本历史叙述安全落版。
 */
export function parseProse(text: string, links: ProseLink[] = []): ProseBlock[] {
  const blocks: ProseBlock[] = [];
  let mode: 'paragraph' | 'quote' | null = null;
  let lines: string[] = [];
  let inline: ProseLink[] = [];

  const flush = () => {
    if (!mode || !lines.length) {
      mode = null;
      lines = [];
      return;
    }
    const content = mode === 'quote' ? lines.join('\n') : lines.join('');
    if (content) blocks.push({ kind: mode, text: content, links: inline });
    inline = [];
    mode = null;
    lines = [];
  };

  for (const match of text.matchAll(/[^\r\n]*(?:\r\n?|\n|$)/g)) {
    const raw = match[0];
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = line.match(/^#{2,3}\s+(.+)$/);
    if (heading) {
      flush();
      blocks.push({ kind: 'heading', text: heading[1].trim() });
      continue;
    }
    if (line.startsWith('>')) {
      if (mode !== 'quote') flush();
      mode = 'quote';
      const quoted = line.replace(/^>\s?/, '').trim();
      if (quoted) lines.push(quoted);
      continue;
    }
    if (mode !== 'paragraph') flush();
    mode = 'paragraph';
    // Preserve exact source positions across trimming, joined lines and bold text.
    if (links.length) {
      const start = match.index! + raw.indexOf(line);
      const offset = lines.join('').length - start;
      for (const link of links) {
        if (link.start >= start && link.start < start + line.length && text.startsWith(link.text, link.start)) {
          inline.push({ ...link, start: link.start + offset });
        }
      }
    }
    lines.push(line);
  }
  flush();
  return blocks;
}

function renderInline(text: string, links: ProseLink[] = []): ReactNode[] {
  const nodes: ReactNode[] = [];
  const segment = (from: number, to: number) => {
    const result: ReactNode[] = [];
    let cursor = from;
    for (const link of links) {
      if (link.start < cursor || link.start + link.text.length > to) continue;
      result.push(text.slice(cursor, link.start), link.node);
      cursor = link.start + link.text.length;
    }
    result.push(text.slice(cursor, to));
    return result;
  };
  const pattern = /\*\*((?:(?!\*\*).)+?)\*\*/g;
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) nodes.push(...segment(last, index));
    nodes.push(<strong key={`b-${key++}`}>{segment(index + 2, index + 2 + match[1].length)}</strong>);
    last = index + match[0].length;
  }
  if (last < text.length) nodes.push(...segment(last, text.length));
  return nodes;
}

function renderQuote(text: string): ReactNode {
  const lines = text.split('\n');
  return lines.map((line, index) => (
    <Fragment key={index}>
      {index > 0 && <br />}
      {renderInline(line)}
    </Fragment>
  ));
}

/** 摘到最近一句。截断点不落在专名或加粗标记中，折叠处不留下看不见的链接。 */
function preview(blocks: ProseBlock[], budget: number) {
  const result: ProseBlock[] = [];
  for (const block of blocks) {
    const { text } = block;
    if (text.length <= budget) {
      result.push(block);
      budget -= text.length;
      continue;
    }
    if (result.length && budget < 36) break;
    const part = text.slice(0, budget);
    const stop = Math.max(...['。', '？', '！', '；'].map(char => part.lastIndexOf(char)));
    let end = stop > budget / 2 ? stop + 1 : Math.max(part.lastIndexOf('，') + 1, budget - 12);
    const cut = block.links?.find(link => link.start < end && link.start + link.text.length > end);
    if (cut) end = cut.start + cut.text.length;
    let excerpt = text.slice(0, end).replace(/(?<!\*)\*$|[，、：；]$/, '');
    if ((excerpt.match(/\*\*/g)?.length ?? 0) % 2) excerpt += '**';
    result.push({ ...block, text: excerpt + (/[。？！]$/.test(excerpt) ? '' : '…') });
    break;
  }
  return result;
}

/** 取首段纯文本首句，供扉页等摘要卡片展示；自动跳过前导标题或引文并剥离加粗标记。 */
export function plainFirstSentence(text: string | undefined): string {
  if (!text) return '';
  const blocks = parseProse(text);
  const first = blocks.find(block => block.kind === 'paragraph') || blocks[0];
  if (!first) return '';
  const plain = first.text.replace(/\*\*/g, '');
  const end = plain.indexOf('。');
  return end !== -1 ? plain.slice(0, end + 1) : plain;
}

/**
 * 刻本风多段正文排版：宋体分段、赭菱形小标题与楷体引文块。
 * 折叠模式下仅渲染前 `maxBlocks` 块并避开在孤立小标题处截断。
 */
export function Prose({
  text,
  links,
  className = 'folio-prose',
  tail,
  collapsed = false,
  maxBlocks = 1,
  previewLength = 152,
}: {
  text: string;
  links?: ProseLink[];
  className?: string;
  tail?: ReactNode;
  collapsed?: boolean;
  maxBlocks?: number;
  previewLength?: number;
}) {
  const blocks = parseProse(text, links);
  if (!blocks.length) return null;

  let visible = blocks;
  if (collapsed) {
    let count = Math.max(1, Math.min(maxBlocks, blocks.length));
    while (count > 1 && blocks[count - 1].kind === 'heading') count -= 1;
    visible = preview(blocks.slice(0, count), previewLength);
  }

  let tailIndex = -1;
  if (!collapsed && tail) {
    for (let i = visible.length - 1; i >= 0; i -= 1) {
      if (visible[i].kind !== 'heading') {
        tailIndex = i;
        break;
      }
    }
  }

  return (
    <div className={className}>
      {visible.map((block, index) => {
        const inlineTail = index === tailIndex ? tail : null;
        if (block.kind === 'heading') {
          return <h3 className="prose-heading" key={index}>{renderInline(block.text)}</h3>;
        }
        if (block.kind === 'quote') {
          return (
            <blockquote className="prose-quote" key={index}>
              {renderQuote(block.text)}
              {inlineTail}
            </blockquote>
          );
        }
        return (
          <p key={index}>
            {renderInline(block.text, block.links)}
            {inlineTail}
          </p>
        );
      })}
      {!collapsed && tail && tailIndex === -1 && tail}
    </div>
  );
}
