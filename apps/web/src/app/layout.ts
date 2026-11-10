import { useEffect, useState } from 'react';

/**
 * 版式（DESIGN.md“布局”）：左侧书口，下方地脚（时间脊），右侧卷宗，书口旁是透镜页。
 * 尺寸与 tokens.css 的 --rail、--folio-w 一致；透镜页宽在这里算，写回 --page-w，
 * 地图据此避让标注、对准镜头。
 */
export const RAIL = 60;
export const FOLIO = 408;
const WIDE = 900;

export type PageKind = 'chronicle' | 'people' | 'sources' | 'periods' | 'gallery' | 'tree' | 'article' | 'tour';

const pageWidths: Record<Exclude<PageKind, 'gallery' | 'tree'>, number> = { chronicle: 440, people: 600, sources: 560, periods: 560, article: 620, tour: 400 };

export function useViewport() {
  const [width, setWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const listener = () => setWidth(window.innerWidth);
    window.addEventListener('resize', listener);
    return () => window.removeEventListener('resize', listener);
  }, []);
  return { width, wide: width >= WIDE };
}

/** 透镜页的宽度。图版墙铺满地图，专题树给地图留一条看落点的位置；窄屏一律满宽。 */
export function pageWidth(kind: PageKind | null, viewport: number, folio: boolean) {
  if (!kind) return 0;
  if (viewport < WIDE) return viewport;
  const room = viewport - RAIL - (folio ? FOLIO : 0);
  if (kind === 'gallery') return room;
  if (kind === 'tree') return Math.max(480, Math.min(780, viewport - RAIL - FOLIO - 260));
  return Math.min(pageWidths[kind], room - 40);
}

/** 题签要占的宽度：地图露出的部分比这窄时不显示题签。 */
export const MASTHEAD = 360;

/** 地图画幅（书口与地脚之间）里没有被书页盖住的范围，供镜头与标注使用。 */
export function mapPadding(viewport: number, page: number, folio: boolean) {
  if (viewport < WIDE) return { left: 20, right: 20, top: 24, bottom: folio ? Math.round(window.innerHeight * 0.54) - 44 : 28 };
  return { left: page + 48, right: (folio ? FOLIO : 0) + 48, top: 48, bottom: 40 };
}
