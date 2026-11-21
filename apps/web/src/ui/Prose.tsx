import { Fragment, type ReactNode } from 'react';

export type ProseBlock = {
  kind: 'heading' | 'quote' | 'paragraph';
  text: string;
};

/**
 * 解析轻量叙事文本：支持空行分段、`##`/`###` 小标题、`>` 引文块与行内 `**加粗**`。
 * 不解析原始 HTML 或复杂语法，保证纯文本历史叙述安全落版。
 */
export function parseProse(text: string): ProseBlock[] {
  const blocks: ProseBlock[] = [];
  let mode: 'paragraph' | 'quote' | null = null;
  let lines: string[] = [];

  const flush = () => {
    if (!mode || !lines.length) {
      mode = null;
      lines = [];
      return;
    }
    const content = mode === 'quote' ? lines.join('\n') : lines.join('');
    if (content) blocks.push({ kind: mode, text: content });
    mode = null;
    lines = [];
  };

  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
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
    lines.push(line);
  }
  flush();
  return blocks;
}

function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /\*\*((?:(?!\*\*).)+?)\*\*/g;
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) nodes.push(text.slice(last, index));
    nodes.push(<strong key={`b-${key++}`}>{match[1]}</strong>);
    last = index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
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
  className = 'folio-prose',
  tail,
  collapsed = false,
  maxBlocks = 1,
}: {
  text: string;
  className?: string;
  tail?: ReactNode;
  collapsed?: boolean;
  maxBlocks?: number;
}) {
  const blocks = parseProse(text);
  if (!blocks.length) return null;

  let visible = blocks;
  if (collapsed) {
    let count = Math.max(1, Math.min(maxBlocks, blocks.length));
    while (count > 1 && blocks[count - 1].kind === 'heading') count -= 1;
    visible = blocks.slice(0, count);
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
            {renderInline(block.text)}
            {inlineTail}
          </p>
        );
      })}
      {!collapsed && tail && tailIndex === -1 && tail}
    </div>
  );
}
