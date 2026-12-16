import type { Exhibition, ExhibitionScene } from '@/lib/knowledge';

export const fourScrolls = 'ex-tang-anshi-rebellion';
export const artRoot = '/media/exhibitions/anshi-v5/';
export const sceneArt = (name: string) => artRoot + name + '.webp';

// Sentence endpoints in the published text. Each turn in the story has a different length.
// The final stretch always consumes the remaining text, even after an editorial change.
const cuts: Record<string, number[]> = {
  'changan': [2, 3, 4, 5],
  'east': [3, 5],
  'grain': [3, 4, 5, 7],
  'fubing': [2, 3, 4, 6, 7, 9],
  'border': [2, 4, 5, 7, 8, 9],
  'fanyang': [2, 4, 5, 6, 8],
  'tianbao': [1, 2, 3],
  'yuyang': [1, 2, 3],
  'changshan': [1, 2, 4, 6, 7],
  'tongguan': [2, 4, 6, 7],
  'lingbao': [2, 4],
  'mawei': [1, 3, 5, 7, 9],
  'lingwu': [2, 4, 6, 8],
  'suiyang': [1, 4, 6, 7, 9, 10],
  'chang-an-return': [1, 2, 3],
  'held-city': [3, 4, 6, 7],
  'luoyang': [2, 4, 6, 7],
  'family-letter': [2, 4, 5, 8, 9],
  'xiangzhou': [1, 3, 4, 5, 6],
  'wujia': [2, 3, 4, 6],
  'heyang': [2, 5, 6],
  'last-yan': [2, 3, 5, 7],
  'hebei': [1, 2, 4, 5, 7, 8],
  'again': [2, 3, 4, 6, 8],
  'register': [2, 3, 4],
  'salt': [1, 2, 3, 4],
  'taxes': [2, 3, 4, 6, 7, 9, 10],
  'duyou': [2, 3, 4, 6, 8],
  'book': [1, 2],
  'temple': [2, 3, 4, 5],
  'song': [1, 2, 3, 4, 6],
};

export interface Cue {
  index: number;
  section: number;
  scene: ExhibitionScene;
  text: string;
  paragraph: number;
  part: number;
  total: number;
  year: number;
  date: string;
  title?: boolean;
  verse?: boolean;
}
export interface Score {
  book: Exhibition;
  cues: Cue[];
  starts: number[];
  byId: Map<string, number>;
}

const dates: Record<string, (string | null)[]> = {
  changan: ['开元年间'],
  grain: ['开元年间', '开元二十一年 · 733', '开元二十一年 · 733', '开元二十二年 · 734'],
  fubing: ['唐初', '唐初', '唐初', '开元初年', '高宗至武周', '天宝八载 · 749'],
  border: ['开元年间', '开元年间', '开元年间', '开元九年 · 721', '天宝年间', '天宝年间'],
  fanyang: ['开元年间', '开元年间', '天宝元年 · 742', '天宝三载 · 744', '天宝十载 · 751'],
  tianbao: ['天宝十一载 · 752', '天宝年间', '天宝十四载 · 755'],
  yuyang: ['天宝十四载 · 十一月', '天宝十四载 · 十二月', '天宝十五载 · 正月'],
  changshan: ['天宝十四载 · 冬', '天宝十四载 · 冬', '天宝十四载 · 冬', '天宝十五载 · 正月', '天宝十五载 · 二月'],
  lingwu: ['天宝十五载 · 六月', '天宝十五载 · 七月', '天宝十五载 · 七月', '至德元载 · 七月'],
  'chang-an-return': ['至德二载 · 757', '至德二载 · 闰八月', '至德二载 · 九月'],
  'held-city': ['至德二载 · 秋', '至德二载 · 秋', '至德二载 · 十月', '至德二载 · 十月'],
  register: ['广德元年 · 763', '乾元三年 · 760', '乾元三年 · 760'],
  again: ['广德元年 · 十月', '至德二载 · 757', '广德元年 · 763'],
  duyou: ['大历年间', '贞元十七年 · 801'],
};

function dateOf(scene: ExhibitionScene, part: number, paragraph: number) {
  const next = scene.nextDate && paragraph >= scene.nextDate.paragraph ? scene.nextDate : null;
  const date = dates[scene.id]?.[part] || next?.label || scene.yearLabel || String(scene.year);
  let year = next?.year ?? scene.year ?? 0;
  if (scene.id === 'yuyang' && part === 2) year = 756;
  if (scene.id === 'changshan' && part < 3) year = 755;
  const digits = date.match(/· (\d{3,4})$/);
  return { date, year: digits ? Number(digits[1]) : year };
}

export function compileScore(book: Exhibition): Score {
  const cues: Cue[] = [], starts: number[] = [];
  const byId = new Map<string, number>();
  const append = (scene: ExhibitionScene, section: number, part: number, total: number,
    text: string, paragraph: number, extra: Partial<Cue> = {}) => {
    cues.push({ index: cues.length, scene, section, part, total, text, paragraph, ...dateOf(scene, part, paragraph), ...extra });
  };
  book.scenes.forEach((scene, section) => {
    const start = cues.length;
    starts.push(start);
    for (const key of [scene.id, ...scene.formerIds]) byId.set(key, start);
    const sentences = scene.text.split(/\n\n/).flatMap((p, paragraph) =>
      p.split(/(?<=[。！？])(?![”」])|(?<=[。！？]”)|(?<=转售给盐商，)/u).filter(Boolean).map(text => ({ paragraph, text })));
    const boundaries = cuts[scene.id] ?? [];
    const ends = [...boundaries.slice(0, -1).filter(i => i < sentences.length), sentences.length];
    if (!section) append(scene, section, -1, ends.length, '', 0, { title: true });
    for (const [part, end] of ends.entries()) {
      const span = sentences.slice(ends[part - 1] ?? 0, end);
      append(scene, section, part, ends.length, span.map(s => s.text).join(''), span[0].paragraph);
    }
    if (scene.kind === 'plate' && scene.verse) {
      append(scene, section, ends.length, ends.length, '', sentences.at(-1)!.paragraph, { verse: true });
    }
  });
  return { book, cues, starts, byId };
}

export const floor01 = (v: number) => Math.min(1, Math.max(0, v));
export function partIndex(score: Score, id: string, part = 0) {
  const start = score.byId.get(id);
  if (start === undefined) return 0;
  const first = score.cues[start];
  return start + (first.title ? 1 : 0) + Math.min(part, first.total - 1);
}

export const labels = {
  day: ['坊门开','两市开市','暮鼓闭坊'],
  canal: ['江淮船候水','仓间转运','车马越三门','漕粮入关'],
  fubing: ['居家耕作','轮番宿卫','久戍难归','无兵可点'],
  command: ['元年领平卢','三载领范阳','十载兼河东'],
  march: ['范阳起兵','渡黄河','洛阳陷','洛阳称帝'],
  letter: ['常山约起兵','季明送信','城破','常山收复'],
  pass: ['退守潼关','玄宗催战','东出兵溃','车驾西行'],
  mawei: ['托人转告','宰相遇害','贵妃赐死'],
  fork: ['马嵬分道','玄宗入蜀','太子往灵武','灵武即位'],
  stock: ['原有六万斛','调走半数','济阴降敌'],
  hebei: ['四将分领','幽州易帜','三镇成形','自署官吏'],
  salt: ['亭户出盐','官府收盐','商人转售','盐利接续漕运'],
  law: ['按原籍丁户','按现居贫富','两季完纳','每千再加二百'],
  work: ['九门食货为首','采群言','天宝旧账','极盛的那年'],
  end: ['仙游寺旧事','王质夫举酒','诗传并作','长恨歌入教坊']
};
export const months = [
  {time: '正月',west: '安禄山死于内变',east: '张巡许远合守睢阳',westLine: '安禄山在洛阳死于内变，其子安庆绪嗣位。两京仍在叛军手中，战局未见松动。',eastLine: '尹子奇率军围攻睢阳，张巡与许远合兵固守。此城扼守江淮要道，围战自此开始。'},
  {time: '闰八月',west: '唐军借回纥东进',east: '睢阳缺粮待援',westLine: '唐肃宗以广平郡王李俶为元帅、郭子仪为副帅，合朔方、安西兵与回纥援军东进。',eastLine: '睢阳久围之下存粮渐少，守城将士亟需粮草接济，城外各路援军却迟迟未至。'},
  {time: '九月',west: '收复西京长安',east: '粮尽分米一勺',westLine: '香积寺一战告捷，唐军随即收复西京长安。自失陷以来，京城终于重归唐室。',eastLine: '睢阳城中存粮行将耗尽，守军仅能分米一勺度日。'},
  {time: '十月',west: '联军收复东京洛阳',east: '睢阳城破张巡遇害',westLine: '唐军与回纥联军继续东进，于同月收复东京洛阳。两京俱复，中原大势由此一转。',eastLine: '睢阳于同月城破，张巡遇害，许远被俘。'},
];
export const deskNotes = {
  house: ['旧制下，农户仍在原籍，依原籍丁口入簿。','旧制下，农户虽迁外乡，丁籍仍留原籍。','两税法下，留居原籍者按现居与贫富入簿。','两税法下，迁居之家就客居地按贫富入簿。'],
  office: ['节度使按镇统领兵马，专主一方军务。','开元九年，河东河北节度兼支度，掌军费。','兼领营田使，于边地组织屯田以供军粮。','兼领采访使，负责察访地方政事与官吏。'],
  bridge: ['北城位于黄河北岸，居河阳三城之北。','中潬城立于黄河中流沙洲，居中而设。','南城居黄河南岸，三城合扼南北渡口。'],
  two: '夏税不晚于六月，秋税不晚于十一月。',
  compare: '天宝数为天下在籍户，乾元数仅计见账169州，统计口径不同。',
  court: '郭子仪两为副帅，李俶、李适父子相继为元帅。',
};
