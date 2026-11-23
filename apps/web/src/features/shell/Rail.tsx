import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { LensId } from '@/app/state';
import { compactYear } from '@/lib/time';
import {
  ChronicleIcon, CrossIcon, CultureIcon, LayersIcon, MapIcon, PeopleIcon,
  RedSeal, SearchIcon, SettingsIcon, TourIcon, VariantsIcon,
} from '@/ui/marks';

export interface LayerToggle { id: string; label: string; on: boolean; toggle: () => void }

const lenses: { id: LensId; label: string; icon: () => ReactNode }[] = [
  { id: 'map', label: '地图', icon: MapIcon },
  { id: 'chronicle', label: '年表', icon: ChronicleIcon },
  { id: 'people', label: '人物', icon: PeopleIcon },
  { id: 'culture', label: '文明', icon: CultureIcon },
  { id: 'variants', label: '异说', icon: VariantsIcon },
];

/**
 * 书口：书页外侧的一条。上有品牌印（回扉页），中间竖排透镜与导览，下面是搜索、图层与设置。
 * 平板横放在页面顶部；手机分为顶部极简协调栏与底部五/六键书口栏。
 */
export function Rail({
  lens, tourActive, hasTours, tourStep, layers, onHome, onLens, onTour, onSearch, onSettings,
  mobile, era, year, ganzhiText, nowOpen, showNowTrigger, onOpenYear, onToggleNow, hideTabBar,
}: {
  lens: LensId; tourActive: boolean; hasTours: boolean; tourStep: string; layers: LayerToggle[];
  onHome: () => void; onLens: (id: LensId) => void; onTour: () => void; onSearch: () => void; onSettings: () => void;
  mobile?: boolean; era?: string; year?: number; ganzhiText?: string; nowOpen?: boolean; showNowTrigger?: boolean;
  onOpenYear?: () => void; onToggleNow?: () => void; hideTabBar?: boolean;
}) {
  const [layersOpen, setLayersOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!layersOpen) return;
    const onPointer = (event: PointerEvent) => { if (menu.current && !menu.current.contains(event.target as Node)) setLayersOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setLayersOpen(false); };
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('pointerdown', onPointer); window.removeEventListener('keydown', onKey); };
  }, [layersOpen]);

  if (mobile) {
    return <>
      <header className="rail is-mobile">
        <a className="rail-brand" href="/" title="九州长歌" onClick={event => { event.preventDefault(); onHome(); }}>
          <RedSeal chars={['长', '九', '歌', '州']} label="九州长歌" />
        </a>
        <div className="mobile-coord">
          {era && (showNowTrigger ? <button type="button" className="mobile-tiqian" aria-expanded={nowOpen} onClick={onToggleNow}>{era}</button>
            : <span className="mobile-tiqian">{era}</span>)}
          {year !== undefined && <button type="button" className="mobile-year-btn" onClick={onOpenYear} aria-label={`当前年份 ${compactYear(year)} 年，点击输入或跳转年份`}>
            {year < 0 && <small>前</small>}<b>{Math.abs(year)}</b>
            {ganzhiText && <span className="mobile-ganzhi">{ganzhiText}</span>}
          </button>}
        </div>
        <div className="rail-tools">
          <button type="button" className="rail-tool" onClick={onSearch} aria-label="搜索"><SearchIcon /></button>
          <button type="button" className="rail-tool" onClick={() => setLayersOpen(!layersOpen)} aria-label="图层" aria-expanded={layersOpen}><LayersIcon /></button>
          <button type="button" className="rail-tool" onClick={onSettings} aria-label="设置" aria-haspopup="dialog"><SettingsIcon /></button>
        </div>
      </header>

      {!hideTabBar && <nav className="mobile-tabbar" aria-label="透镜">
        {lenses.map(item => {
          const active = lens === item.id && !(item.id === 'map' && tourActive);
          const Icon = item.icon;
          return <button key={item.id} type="button" className={`mobile-tab ${active ? 'is-active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => onLens(item.id)}>
            <Icon /><span>{item.label}</span>
          </button>;
        })}
        {hasTours && <button type="button" className={`mobile-tab ${tourActive ? 'is-active' : ''}`} aria-pressed={tourActive} onClick={onTour}>
          <TourIcon /><span>导览</span>{tourStep && <small>{tourStep}</small>}
        </button>}
      </nav>}

      {layersOpen && <div className="mobile-sheet-backdrop" onPointerDown={event => { if (event.target === event.currentTarget) setLayersOpen(false); }}>
        <section className="mobile-action-sheet" role="dialog" aria-modal="true" aria-label="地图图层">
          <header className="mobile-sheet-head">
            <h3>地图图层</h3>
            <button type="button" className="icon-button" onClick={() => setLayersOpen(false)} aria-label="关闭"><CrossIcon /></button>
          </header>
          <div className="settings-layers">
            {layers.map(layer => <label className="settings-row" key={layer.id}>
              <span>{layer.label}</span>
              <input type="checkbox" role="switch" checked={layer.on} onChange={layer.toggle} />
            </label>)}
          </div>
        </section>
      </div>}
    </>;
  }

  return <header className="rail">
    <a className="rail-brand" href="/" title="九州长歌" onClick={event => { event.preventDefault(); onHome(); }}>
      <RedSeal chars={['长', '九', '歌', '州']} label="九州长歌" />
    </a>
    <nav className="rail-nav" aria-label="透镜">
      {lenses.map(item => {
        const active = lens === item.id && !(item.id === 'map' && tourActive);
        return <button key={item.id} type="button" className={`rail-lens ${active ? 'is-active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => onLens(item.id)}>{item.label}</button>;
      })}
      {hasTours && <>
        <i aria-hidden="true" />
        <button type="button" className={`rail-lens ${tourActive ? 'is-active' : ''}`} aria-pressed={tourActive} onClick={onTour}>
          导览{tourStep && <small>{tourStep}</small>}
        </button>
      </>}
    </nav>
    <div className="rail-tools">
      <button type="button" className="rail-tool" onClick={onSearch} aria-label="搜索" title="搜索  ⌘K"><SearchIcon /></button>
      <div className="rail-menu" ref={menu}>
        <button type="button" className="rail-tool" onClick={() => setLayersOpen(!layersOpen)} aria-label="图层" aria-expanded={layersOpen} title="图层"><LayersIcon /></button>
        {layersOpen && <div className="layer-menu" role="group" aria-label="图层">
          {layers.map(layer => <button key={layer.id} type="button" aria-pressed={layer.on} onClick={layer.toggle}><i aria-hidden="true" />{layer.label}</button>)}
        </div>}
      </div>
      <button type="button" className="rail-tool" onClick={onSettings} aria-label="设置" aria-haspopup="dialog" title="设置"><SettingsIcon /></button>
    </div>
  </header>;
}
