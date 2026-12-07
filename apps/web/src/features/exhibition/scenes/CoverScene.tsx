import type { CoverScene as Script, ExhibitionView } from '@/lib/knowledge';
import { Cast, castOf, SceneNotes, sealOrder, TitleLeaf } from './SceneParts';

export function CoverScene({ scene, view, onStart, onPlay, onOpenObject }: {
  scene: Script; view: ExhibitionView; onStart: () => void; onPlay: () => void; onOpenObject: (id: string) => void;
}) {
  const { exhibition } = view;
  return <section className="ex-cover" aria-label={scene.title}>
    <div className="ex-cover-spread">
      <TitleLeaf title={scene.title} kicker={scene.kicker} seal={scene.sealChars.length ? scene.sealChars : sealOrder(exhibition.theme.sealText)} />
      <div className="ex-cover-copy">
        <p className="ex-subtitle">{scene.subtitle}</p>
        {scene.lead && <p className="ex-cover-lead">{scene.lead}</p>}
        <blockquote className="ex-question">{exhibition.researchQuestion || scene.question}</blockquote>
        <Cast people={castOf(view, (scene.castIds.length ? scene.castIds : exhibition.featuredObjectIds).slice(0, 6))} onOpen={onOpenObject} />
        <div className="ex-actions">
          <button className="ex-cta" onClick={onStart}>向下展卷 ↓</button>
          <button className="ex-cta is-secondary" data-ex-playback onClick={onPlay}>自动播放 ▶</button>
        </div>
        <SceneNotes scene={scene} view={view} label="引首与出处">{scene.sourcesNote && <p>{scene.sourcesNote}</p>}</SceneNotes>
      </div>
    </div>
    <span className="ex-scroll-hint" aria-hidden="true">↓</span>
  </section>;
}
