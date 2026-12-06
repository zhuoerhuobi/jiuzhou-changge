import { useState } from 'react';
import { CitedClaims } from '@/features/culture/Topics';
import type { ExhibitionView, MapScene as MapSceneData } from '@/lib/knowledge';
import { compactYear } from '@/lib/time';
import { ChevronDownIcon, LocateIcon, ReplayIcon, Seal } from '@/ui/marks';
import type { ObjectTypeRegistry } from '@/lib/catalog';

export function MapScene({
  scene, view, registry, mobile, onOpenObject, onReplayRoutes, onResetCamera,
}: {
  scene: MapSceneData;
  view: ExhibitionView;
  registry: ObjectTypeRegistry | null;
  mobile: boolean;
  onOpenObject: (id: string) => void;
  onReplayRoutes: () => void;
  onResetCamera: () => void;
}) {
  const [cited, setCited] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(true);
  const claimsMap = new Map(view.claims.map(item => [item.id, item]));
  const objectsMap = new Map(view.objects.map(item => [item.id, item]));
  const citedClaims = scene.claimIds.map(id => claimsMap.get(id)).filter((item): item is NonNullable<typeof item> => Boolean(item));
  const related = [...new Set([scene.focusId, ...scene.objectIds].filter((id): id is string => Boolean(id)))].slice(0, 6);

  const posClass = mobile ? 'is-mobile-sheet' : `is-${scene.captionPosition}`;

  return <section className={`ex-scene ex-map-overlay ${posClass} ${mobile && !sheetOpen ? 'is-collapsed' : ''}`} aria-label={scene.title}>
    <article className="ex-map-card" data-map-avoid="true">
      {mobile && (
        <button type="button" className="ex-map-sheet-toggle" onClick={() => setSheetOpen(v => !v)} aria-expanded={sheetOpen}>
          <span className="ex-map-sheet-bar" aria-hidden="true" />
          <span className="ex-map-sheet-peek">
            <time>{scene.yearLabel || `${compactYear(scene.year)} 年`}</time>
            <b>{scene.title}</b>
          </span>
          <ChevronDownIcon />
        </button>
      )}
      {(!mobile || sheetOpen) && (
        <div className="ex-map-card-body">
          <header className="ex-map-card-head">
            <div className="ex-scene-kicker">
              <span>{scene.label || '舆图'}</span>
              <time>{scene.yearLabel || `${compactYear(scene.year)} 年`}</time>
            </div>
            <h2>{scene.title}</h2>
            {scene.lead && <p className="ex-scene-lead">{scene.lead}</p>}
          </header>

          <p className="ex-scene-prose">{scene.text}</p>

          {related.length > 0 && (
            <div className="ex-chips">
              {related.map(id => (
                <button key={id} type="button" className="ex-chip" onClick={() => onOpenObject(id)}>
                  <Seal registry={registry} type={objectsMap.get(id)?.type || ''} size="sm" />
                  <span>{objectsMap.get(id)?.name || id}</span>
                </button>
              ))}
            </div>
          )}

          <div className="ex-map-tools">
            {scene.routes.length > 0 && (
              <button type="button" className="ex-tool-btn" onClick={onReplayRoutes}>
                <ReplayIcon />重绘墨线
              </button>
            )}
            <button type="button" className="ex-tool-btn" onClick={onResetCamera}>
              <LocateIcon />镜头复位
            </button>
            <button type="button" className="more-button" aria-expanded={cited} onClick={() => setCited(v => !v)}>
              {cited ? '收起出处' : `所据 ${citedClaims.length} 条记载`}
            </button>
          </div>

          {cited && <div className="ex-cited-wrap"><CitedClaims claims={citedClaims} view={view} /></div>}
        </div>
      )}
    </article>
  </section>;
}
