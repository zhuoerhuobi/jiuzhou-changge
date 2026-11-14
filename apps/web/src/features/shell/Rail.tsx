import { useEffect, useRef, useState } from 'react';
import type { LensId } from '@/app/state';
import { SettingsIcon, LayersIcon, RedSeal, SearchIcon } from '@/ui/marks';

export interface LayerToggle { id: string; label: string; on: boolean; toggle: () => void }

const lenses: { id: LensId; label: string }[] = [
  { id: 'map', label: '地图' }, { id: 'chronicle', label: '年表' }, { id: 'people', label: '人物' }, { id: 'culture', label: '文明' }, { id: 'variants', label: '异说' },
];

/**
 * 书口：书页外侧的一条。上有品牌印（回扉页），中间竖排透镜与导览，下面是搜索、图层与设置。
 * 窄屏横放在页面顶部。
 */
export function Rail({ lens, tourActive, hasTours, tourStep, layers, onHome, onLens, onTour, onSearch, onSettings }: {
  lens: LensId; tourActive: boolean; hasTours: boolean; tourStep: string; layers: LayerToggle[];
  onHome: () => void; onLens: (id: LensId) => void; onTour: () => void; onSearch: () => void; onSettings: () => void;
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
