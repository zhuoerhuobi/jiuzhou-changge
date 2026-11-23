import { useEffect, useState } from 'react';

/**
 * 版式（DESIGN.md“布局”）：左侧书口，下方地脚（时间脊），右侧卷宗，书口旁是透镜页。
 * 地图要么够宽，要么让出整幅：透镜页与卷宗同开而中间的地图不足 MAP_MIN 时，两页合成对开，卷宗放宽、地图不再露出。
 * 页宽在这里算，写回 --page-w 与 --folio-w，地图据此避让标注、对准镜头。
 */
export const RAIL = 60;
export const FOLIO = 408;
/** 宽卷宗的上限；对开时卷宗占满余下的宽度，可以更宽。 */
const FOLIO_WIDE = 920;
/** 地图至少露出这么宽，否则让出整幅。 */
const MAP_MIN = 420;
export const MOBILE = 640;
const WIDE = 900;

export type PageKind = 'chronicle' | 'people' | 'sources' | 'variants' | 'periods' | 'gallery' | 'tree' | 'article' | 'tour';
export type FolioSnap = 'peek' | 'half' | 'full';

const pageWidths: Record<Exclude<PageKind, 'gallery' | 'people' | 'tree'>, number> = { chronicle: 440, sources: 560, variants: 560, periods: 560, article: 620, tour: 400 };

export function useViewport() {
  const [size, setSize] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  useEffect(() => {
    const listener = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', listener);
    return () => window.removeEventListener('resize', listener);
  }, []);
  return { width: size.width, height: size.height, mobile: size.width < MOBILE, wide: size.width >= WIDE };
}

export function folioSheetHeight(snap: FolioSnap, viewportHeight: number) {
  if (snap === 'full') return viewportHeight;
  if (snap === 'peek') return Math.round(Math.max(196, Math.min(252, viewportHeight * 0.28)));
  return Math.round(Math.max(300, viewportHeight * 0.52));
}

export function tourSheetHeight(collapsed: boolean, viewportHeight: number) {
  return collapsed ? 104 : Math.round(Math.max(240, Math.min(370, viewportHeight * 0.42)));
}

export interface Layout {
  /** 透镜页与卷宗的宽度；没有时为 0。 */
  page: number;
  folio: number;
  /** 书页之间地图露出的宽度。 */
  map: number;
  /** 对开：透镜页与卷宗并排占满，地图被盖住。 */
  spread: boolean;
  /** 卷宗够宽，画像与图片放大。 */
  roomy: boolean;
  /** 卷宗宽到可以分两栏：正文在左，列表在右。 */
  columns: boolean;
}

/** 透镜页自己的宽度。图版墙铺满；专题树给对开的卷宗留出位置；窄屏一律满宽。 */
function pageWidth(kind: PageKind | null, viewport: number) {
  if (!kind) return 0;
  const room = viewport - RAIL;
  if (kind === 'gallery' || kind === 'people') return room;
  if (kind === 'tree') return Math.max(480, Math.min(780, room - 660));
  return Math.min(pageWidths[kind], room - 40);
}

/**
 * 一屏的版式。folio：卷宗是否打开；expanded：读者把卷宗展开成了宽页。
 * 导览页只占左上一角，不参与对开，但题签与镜头仍让开它。
 */
export function layoutOf(kind: PageKind | null, viewport: number, folio: boolean, expanded: boolean): Layout {
  if (viewport < WIDE) {
    return { page: kind ? viewport : 0, folio: folio ? viewport : 0, map: viewport, spread: false, roomy: false, columns: false };
  }
  const room = viewport - RAIL;
  const own = pageWidth(kind, viewport);
  if (!folio) return { page: own, folio: 0, map: room - own, spread: false, roomy: false, columns: false };
  /* 图版墙让出一张窄卷宗的位置，墙上的图不至于挤成一列 */
  if (kind === 'gallery') return { page: room - FOLIO, folio: FOLIO, map: 0, spread: true, roomy: false, columns: false };
  /* 画像墙与卷宗对开：卷宗取宽页，墙至少留 360px */
  if (kind === 'people') {
    const width = Math.max(FOLIO, Math.min(FOLIO_WIDE, room - 360));
    return { page: room - width, folio: width, map: 0, spread: true, roomy: width >= 600, columns: width >= 820 };
  }
  /* 与卷宗并排、会把地图挤窄的页宽；导览页不算 */
  const beside = kind === 'tour' ? 0 : own;
  const done = (width: number): Layout => ({
    page: own, folio: width, map: Math.max(0, room - own - width),
    spread: beside > 0 && room - beside - width < MAP_MIN, roomy: width >= 600, columns: width >= 820,
  });
  if (!expanded && room - beside - FOLIO >= MAP_MIN) return done(FOLIO);
  if (!beside) return done(Math.max(FOLIO, Math.min(FOLIO_WIDE, room - own - MAP_MIN)));
  const wide = Math.min(FOLIO_WIDE, room - beside);
  return done(room - beside - wide >= MAP_MIN ? wide : room - beside);
}

/** 题签要占的宽度：地图露出的部分比这窄时不显示题签。 */
export const MASTHEAD = 360;

/** 地图画幅（书口与地脚之间）里没有被书页盖住的范围，供镜头与标注使用。 */
export function mapPadding(viewport: number, layout: Layout, mobileOverlay?: { topPx: number; bottomPx: number }) {
  if (viewport < MOBILE && mobileOverlay) {
    return { left: 16, right: 16, top: mobileOverlay.topPx, bottom: mobileOverlay.bottomPx };
  }
  if (viewport < WIDE) return { left: 20, right: 20, top: 24, bottom: layout.folio ? Math.round(window.innerHeight * 0.54) : 28 };
  return { left: layout.page + 48, right: layout.folio + 48, top: 48, bottom: 40 };
}
