import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { CrossIcon, Eyebrow } from '@/ui/marks';
import { DataNotes } from './DataNotes';
import type { LayerToggle } from './Rail';
import { useSession } from '@/lib/session';
import { AccountPanel, MembersPanel } from '@/features/settings/Accounts';
import { ManagementPanel } from '@/features/settings/Management';
import type { ObjectTypeRegistry } from '@/lib/catalog';

type Section = 'account' | 'browsing' | 'manage' | 'members' | 'data';
const labels = { account: '账户', browsing: '浏览', manage: '资料管理', members: '成员', data: '数据说明' };

interface Props extends ComponentProps<typeof DataNotes> {
  layers: LayerToggle[];
  onClose: () => void;
  onEdit: (id: string) => void;
  onImport: (id: string) => void;
  registry: ObjectTypeRegistry | null;
}

/** 设置只列出当前账户可用的栏目。 */
export function Settings({ layers, onClose, onEdit, onImport, registry, ...dataNotes }: Props) {
  const [section, setSection] = useState<Section>('account');
  const { session: { user } } = useSession();
  const current = (section === 'members' && user?.role !== 'admin') || (section === 'manage' && !user) ? 'account' : section;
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
          {(['account', 'browsing', ...(user ? ['manage' as const] : []), ...(user?.role === 'admin' ? ['members' as const] : []), 'data'] as Section[]).map(id =>
            <button key={id} type="button" aria-current={current === id ? 'page' : undefined} onClick={() => setSection(id)}>{labels[id]}</button>)}
        </nav>
        <section className="settings-content" aria-label={labels[current]} key={current}>
          {current === 'account' && <AccountPanel />}
          {current === 'members' && <MembersPanel />}
          {current === 'manage' && <ManagementPanel onEdit={onEdit} onImport={onImport} registry={registry} />}
          {current === 'browsing' && <>
            <h3 className="settings-title">浏览</h3>
            <Eyebrow>地图图层</Eyebrow>
            <div className="settings-layers">
              {layers.map(layer => <label className="settings-row" key={layer.id}>
                <span>{layer.label}</span>
                <input type="checkbox" role="switch" checked={layer.on} onChange={layer.toggle} />
              </label>)}
            </div>
          </>}
          {current === 'data' && <DataNotes {...dataNotes} />}
        </section>
      </div>
    </div>
  </dialog>;
}
