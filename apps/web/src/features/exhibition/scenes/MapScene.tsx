import type { ObjectTypeRegistry } from '@/lib/catalog';
import type { ExhibitionView, MapScene as Script } from '@/lib/knowledge';
import { plainFirstSentence } from '@/ui/Prose';
import { Seal } from '@/ui/marks';
import { SceneHeading, SceneNotes } from './SceneParts';

export function MapScene({ scene, view, registry, onOpenObject, onReplay, onExplore }: {
  scene: Script; view: ExhibitionView; registry: ObjectTypeRegistry | null;
  onOpenObject: (id: string) => void; onReplay: () => void; onExplore: () => void;
}) {
  const related = [...new Set([scene.focusId, ...scene.objectIds])].flatMap(id => view.objects.find(obj => obj.id === id) ?? []);
  return <section className={`ex-map ${scene.routes.length ? 'has-routes' : ''} is-${scene.captionPosition}`} aria-label={scene.title}>
    <div className="ex-map-sticky"><article className="ex-map-caption">
      <SceneHeading scene={scene} />
      <p className="ex-prose">{plainFirstSentence(scene.text)}</p>
      {scene.routes.length > 0 && <div className="ex-route-progress" aria-hidden="true"><i /></div>}
      <div className="ex-objects">{related.map(obj => <button key={obj.id} onClick={() => onOpenObject(obj.id)}>
        <Seal registry={registry} type={obj.type} size="sm" />{obj.name}
      </button>)}</div>
      <div className="ex-map-tools"><button onClick={onExplore}>自由看图</button>
        {scene.routes.length > 0 && <button onClick={onReplay}>重演墨线</button>}
      </div>
      <SceneNotes scene={scene} view={view} label={`所据 ${scene.claimIds.length} 条`} />
    </article></div>
  </section>;
}
