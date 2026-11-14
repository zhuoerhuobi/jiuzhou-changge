import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { CrossIcon, Eyebrow } from '@/ui/marks';
import { DataNotes } from './DataNotes';
import type { LayerToggle } from './Rail';

type Section = 'browsing' | 'data';

interface Props extends ComponentProps<typeof DataNotes> {
  layers: LayerToggle[];
  onClose: () => void;
}

/** 设置共用一个弹窗；栏目只收已有能力，后续账户与资料管理接在这里。 */
export function Settings({ layers, onClose, ...dataNotes }: Props) {
  const [section, setSection] = useState<Section>('browsing');
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const trigger = document.activeElement;
    const element = dialog.current!;
    element.showModal();
    return () => {
      element.close();
      if (trigger instanceof HTMLElement) trigger.focus();
    };
  }, []);

  return <dialog ref={dialog} className="settings" aria-labelledby="settings-heading"
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="settings-sheet">
      <header className="settings-head">
        <h2 id="settings-heading">设置</h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label="关闭设置" autoFocus><CrossIcon /></button>
      </header>
      <div className="settings-body">
        <nav className="settings-nav" aria-label="设置栏目">
          <button type="button" aria-current={section === 'browsing' ? 'page' : undefined} onClick={() => setSection('browsing')}>浏览</button>
          <button type="button" aria-current={section === 'data' ? 'page' : undefined} onClick={() => setSection('data')}>数据说明</button>
        </nav>
        <section className="settings-content" aria-label={section === 'browsing' ? '浏览设置' : '数据说明'} key={section}>
          {section === 'browsing' ? <>
            <h3 className="settings-title">浏览</h3>
            <Eyebrow>地图图层</Eyebrow>
            <div className="settings-layers">
              {layers.map(layer => <label className="settings-row" key={layer.id}>
                <span>{layer.label}</span>
                <input type="checkbox" role="switch" checked={layer.on} onChange={layer.toggle} />
              </label>)}
            </div>
          </> : <DataNotes {...dataNotes} />}
        </section>
      </div>
    </div>
  </dialog>;
}
