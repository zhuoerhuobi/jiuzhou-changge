import type { CoverScene as CoverSceneData, ExhibitionView } from '@/lib/knowledge';
import { MusicOnIcon, Portrait, RedSeal } from '@/ui/marks';

export function CoverScene({
  scene, view, hasAudio, audioPlaying, onStart, onStartWithAudio, onOpenObject,
}: {
  scene: CoverSceneData;
  view: ExhibitionView;
  hasAudio: boolean;
  audioPlaying: boolean;
  onStart: () => void;
  onStartWithAudio: () => void;
  onOpenObject: (id: string) => void;
}) {
  const objects = new Map(view.objects.map(item => [item.id, item]));
  const cast = scene.castIds.map(id => objects.get(id)).filter((item): item is NonNullable<typeof item> => Boolean(item));

  return <section className="ex-scene ex-cover" aria-label={scene.title}>
    <div className="ex-cover-frame">
      <div className="ex-cover-head">
        <span className="ex-cover-kicker">{scene.kicker}</span>
        <RedSeal chars={scene.sealChars} label={view.exhibition.theme.sealText} />
      </div>
      <h1 className="ex-cover-title">{view.exhibition.title}</h1>
      <p className="ex-cover-sub">{scene.subtitle}</p>
      <blockquote className="ex-cover-question">{scene.question}</blockquote>
      <p className="ex-cover-lead">{scene.text}</p>

      {cast.length > 0 && <div className="ex-cover-cast" aria-label="领衔人物">
        {cast.map((person, index) => (
          <button
            key={person.id}
            type="button"
            className="ex-cast-card"
            style={{ animationDelay: `${140 + index * 45}ms` }}
            onClick={() => onOpenObject(person.id)}
          >
            <Portrait id={person.id} name={person.name} size="sm" />
            <span>{person.name}</span>
          </button>
        ))}
      </div>}

      <div className="ex-cover-actions">
        {hasAudio && !audioPlaying ? (
          <>
            <button type="button" className="button is-primary ex-btn-lg" onClick={onStartWithAudio}>
              <MusicOnIcon />配乐启幕 · 入第一幕
            </button>
            <button type="button" className="button ex-btn-lg" onClick={onStart}>静默入卷</button>
          </>
        ) : (
          <button type="button" className="button is-primary ex-btn-lg" onClick={onStart}>
            展卷 · 入第一幕 →
          </button>
        )}
      </div>

      <footer className="ex-cover-meta">
        <span>共 {view.exhibition.scenes.length} 幕 · 约 {scene.readingMinutes} 分钟</span>
        <span>{scene.sourcesNote}</span>
      </footer>
    </div>
  </section>;
}
