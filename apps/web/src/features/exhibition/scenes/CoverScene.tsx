import type { CoverScene as Script, ExhibitionView } from '@/lib/knowledge';
import { Narrative, SceneHeading, SceneNotes } from './SceneParts';

export function CoverScene({ scene, view, onStart, onOpenObject }: {
  scene: Script; view: ExhibitionView; onStart: () => void; onOpenObject: (id: string) => void;
}) {
  return <section className="ex-illustrated ex-cover" aria-label={scene.title}>
    {scene.heroMedia && <img className="ex-painting" src={'/' + scene.heroMedia} fetchPriority="high" alt="" />}
    <article className="ex-illustrated-copy">
      <SceneHeading scene={scene} />
      <Narrative scene={scene} view={view} onOpenObject={onOpenObject} />
      <div className="ex-actions">
        <button className="ex-cta" onClick={onStart}>向下展卷 <span aria-hidden="true">↓</span></button>
        <SceneNotes scene={scene} view={view}><p>{scene.sourcesNote}</p></SceneNotes>
      </div>
    </article>
  </section>;
}
