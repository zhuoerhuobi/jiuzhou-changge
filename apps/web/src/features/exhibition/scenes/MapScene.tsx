import type { ObjectTypeRegistry } from '@/lib/catalog';
import type { ExhibitionView, MapScene as Script } from '@/lib/knowledge';
import { Seal } from '@/ui/marks';
import { Narrative, SceneHeading, SceneNotes } from './SceneParts';

export function MapScene({ scene, view, registry, onOpenObject, onReplay, onExplore }: {
  scene: Script; view: ExhibitionView; registry: ObjectTypeRegistry | null; onOpenObject: (id: string) => void;
  onReplay: () => void; onExplore: () => void;
}) {
  const events = view.objects.filter(obj => (obj.id === scene.focusId || scene.objectIds.includes(obj.id))
    && (obj.type === 'event' || obj.type === 'institution')).slice(0, 3);
  return <section className={`ex-map is-${scene.captionPosition}`} aria-label={scene.title}>
    {scene.routes.length > 0 && <div className="ex-route-legend">
      <span>行军示意</span>
      {scene.routes.map(r => <span key={r.id} className={`is-${r.colorRole}`}>{r.label}</span>)}
    </div>}
    <article className="ex-map-caption">
      <SceneHeading scene={scene} />
      <Narrative scene={scene} view={view} onOpenObject={onOpenObject} />
      {events.length > 0 && <div className="ex-objects">{events.map(obj =>
        <button key={obj.id} onClick={() => onOpenObject(obj.id)}>
          <Seal registry={registry} type={obj.type} size="sm" />{obj.name}
        </button>)}</div>}
      <div className="ex-map-tools">
        <button onClick={onExplore}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 3 6v15l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v15m6-13v15" /></svg>自由看图</button>
        {scene.routes.length > 0 && <button onClick={onReplay}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 1 1 2 8M4 4v6h6" /></svg>重走线路</button>}
        <SceneNotes scene={scene} view={view} />
      </div>
    </article>
  </section>;
}
