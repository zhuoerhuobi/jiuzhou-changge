import { bird, glow, oval, snow, stroke } from './paintScroll';
import { floor01 } from './sequence';
import type { Mural } from './GalleryParts';

type Brush = CanvasRenderingContext2D;
type Point = [number, number];
const { sin, cos, PI } = Math;
const seed = (n: number) => Math.abs((sin(50.53 * n + .47) * 7849.37) % 1);
const silk = '#ffe9b6', ink = '#493425';

function flock(g: Brush, t: number, y: number, drift: number) {
  const x = ((t * drift + 626) % 2300) - 160;
  for (let j = 0; j < 7; j++) {
    const d = j % 2 ? 1 : -1;
    bird(g, x - 29 * j, y + d * (j + 1) * 6 + sin(.9 * t + j) * 5, .51 - .027 * j,
      5 * t + j * 1.72, .42 + .38 * sin(.87 * t + j), -.05, .72, sin(t + .3 * j) * .22);
  }
}

function lamp(g: Brush, t: number, x: number, y: number, r: number, a: number) {
  const f = .86 + .08 * sin(2.24 * t + x) + .06 * sin(5.32 * t - y);
  glow(g, x, y, r * f, r * f, '255,141,42', a * f);
  glow(g, x, y, r * .26, r * .32, '255,206,100', .96 * a * f);
}

function capital(g: Brush, t: number, hour: number, motion: boolean) {
  const evening = floor01(hour - 1), morning = floor01(1 - hour);
  const glaze = g.createLinearGradient(0, 0, 0, 819);
  glaze.addColorStop(0, 'rgba(19,33,72,' + (.78 * evening + .21 * morning) + ')');
  glaze.addColorStop(.32, 'rgba(21,40,69,' + .63 * evening + ')');
  glaze.addColorStop(1, 'rgba(5,19,37,' + (.86 * evening + .16 * morning) + ')');
  g.fillStyle = glaze;
  g.fillRect(0, 0, 1921, 819);
  const sun = 677 + hour * 345;
  const altitude = 146 - sin(hour * PI / 2) * 162;
  glow(g, sun, altitude, 490, 185, '255,159,65', .44 * (1 - evening));
  glow(g, sun, altitude, 89, 65, '255,192,91', .5 * morning);
  for (let i = 0; i < 9; i++) {
    const r = 80 + seed(i) * 236;
    glow(g, (i * 263 + t * 4) % 2410 - 220, 155 + seed(30 + i) * 95, r, r * .095, '255,243,218', .12);
  }
  if (evening > .01) {
    for (let i = 0; i < 330; i++) {
      const q = seed(41 + i) ** 2;
      const x = seed(237 - i) * 1720;
      const y = 231 + q * 290;
      if (x > 1610 || (x > 860 - q * 580 && x < 1000 - q * 185)) continue;
      const k = evening * (.68 + .24 * sin(t * 3 + i));
      g.fillStyle = 'rgba(255,204,105,' + k + ')';
      g.fillRect(x, y, 1.9 + 2 * q, 1 + q);
      if (i % 4 === 0) lamp(g, t, x, y, 12 + 14 * q, k * .67);
    }
    for (const [x, y, a] of [[795, 363, 36], [848, 363, 39], [904, 361, 33], [330, 511, 59], [899, 735, 73], [1789, 213, 130], [1890, 222, 115], [1629, 473, 60], [1821, 488, 81]]) {
      lamp(g, t, x, y, a, evening);
    }
  }
  if (motion) flock(g, t, 121, 48);
}

function barge(g: Brush, t: number, x: number, y: number, scale: number, salt: boolean) {
  g.save();
  g.translate(x, y + 1.4 * sin(1.7 * t));
  g.scale(scale, scale);
  g.rotate(sin(1.46 * t) * .014);
  for (let n = 0; n < 25; n++) {
    const px = seed(n - 62) * 134 - 70 + sin(t + n) * 3;
    const py = 1 + seed(32 + n) * 18;
    stroke(g, n % 4 ? 'rgba(69,51,30,.33)' : 'rgba(255,240,190,.6)', 1.7, [[px, py], [px + 18, py]]);
  }
  const path = (d: string, fill: string, weight = 1.45) => {
    const p = new Path2D(d);
    g.fillStyle = fill; g.fill(p);
    g.strokeStyle = ink; g.lineWidth = weight; g.stroke(p);
  };
  path('M-83 -23 Q-38 -13 77 -23 L60 -4 Q-12 3 -66 -5Z', '#784423');
  path('M-83 -23 Q-25 -21 77 -23 L74 -16 Q-8 -9 -80 -19Z', '#d79950');
  for (let i = 0; i < 9; i++) {
    stroke(g, ink, .86, [[-62 + 14 * i, -15], [-56 + 14 * i, -5]]);
  }
  path('M12 -20 Q13 -54 29 -55 L59 -55 Q72 -51 69 -23Z', '#c09959');
  path('M12 -20 Q18 -63 31 -51 Q37 -42 33 -20Z', '#52402d');
  for (let i = 0; i < 5; i++) {
    const px = 30 + 7 * i;
    g.beginPath(); g.moveTo(px, -54); g.quadraticCurveTo(px + 6, -49, px + 6, -22); g.stroke();
  }
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 5 - j; i++) {
      const px = -52 + 12 * i + j * 5;
      oval(g, px, -23 - 8 * j, 8, 5.7, ink);
      oval(g, px, -24 - 8 * j, 7.4, 5, salt ? '#e9e3cc' : '#d4a457');
      stroke(g, '#88704b', 1, [[px, -28 - j * 8], [px + 1, -20 - j * 8]]);
    }
  }
  stroke(g, ink, 3, [[1, -19], [1, -119]]);
  stroke(g, ink, 1.1, [[-78, -21], [1, -113], [70, -24]]);
  path('M-5 -114 Q-48 -95 -50 -57 L9 -48 Q-2 -78 -5 -114Z', salt ? '#ddcdb0' : '#d8a657');
  for (let j = 0; j < 5; j++) {
    const u = j / 5;
    stroke(g, '#895a37', 1.3, [[-48 + 33 * u ** 2, -58 - u * 49], [8 - u * 14, -49 - u * 62]]);
  }
  stroke(g, '#583b29', 1, [[1, -114], [17, -113], [26, -109 + 2 * sin(t * 4)]]);
  oval(g, -65, -42, 3.7, 4.8, ink);
  path('M-69 -39 L-62 -39 L-58 -20 L-72 -21Z', '#875239');
  stroke(g, ink, 1.9, [[-61, -38], [-90 + 10 * cos(t * 2.2), 6 + 3 * sin(t * 2.2)]]);
  g.restore();
}

function river(g: Brush, t: number, progress: number, freight: boolean, salt: boolean) {
  for (let i = 0; i < 390; i++) {
    const w = seed(i) * 1900;
    const y = 537 + seed(i + 130) * 229;
    const x = w + 7 * sin(2 * t + i);
    if ((w < 620 && y > 588 + .19 * w) || (w > 525 && w < 1270 && y < 641)) continue;
    const a = .27 * (.5 + .5 * sin(t * 2 + i * 7.7));
    stroke(g, 'rgba(255,241,190,' + a + ')', 1.3, [[x, y], [x + 9 + 18 * seed(i + 9), y]]);
  }
  const p = salt ? progress : freight ? Math.min(.23, progress) : progress;
  const start = floor01(p / .33), finish = floor01((p - .67) / .33);
  const route: Point[] = [[1820, 606], [1610, 586], [1390, 521], [1320, 437], [1140, 359], [965, 385],
    [815, 382], [641, 400], [421, 439], [276, 489], [78, 544]];
  if (!freight) {
    g.save();
    g.shadowColor = '#4a2715'; g.shadowBlur = 4;
    const n = Math.min(10, p * 10);
    const k = Math.floor(n), a = route[k], b = route[k + 1] || a;
    const x = a[0] + (b[0] - a[0]) * (n - k), y = a[1] + (b[1] - a[1]) * (n - k);
    g.setLineDash([2, 8]); g.lineCap = 'round';
    stroke(g, '#ffe4a1', 2.8, [...route.slice(0, k + 1), [x, y]]);
    if (n > 2.3 && n < 8.5) {
      glow(g, x, y, 49, 48, '255,162,52', .96);
      oval(g, x, y, 9, 9, '#873425'); oval(g, x, y, 6, 6, '#ffd47d');
    }
    g.restore();
  }
  barge(g, t, 1730 - 336 * start, 606 - 73 * start ** 2, .64, salt);
  barge(g, t + 3, 405 - finish * 335, 490 + finish * 65, .55, salt);
  if (p >= .26 && p < .72) {
    lamp(g, t, 1371, 437, 118, 1 - floor01((p - .36) * 5));
    lamp(g, t, 393, 391, 117, floor01((p - .44) * 4));
  }
}

export function drawMural(g: Brush, art: Mural, t: number, hour: number, p: number, freight: boolean, salt: boolean, motion: boolean) {
  g.clearRect(0, 0, 1921, 819);
  g.save();
  if (art === 'dawn') capital(g, t, hour, motion);
  if (art === 'ferry') river(g, t, p, freight, salt);
  if (art === 'station' || art === 'pass') {
    if (art === 'station') {
      lamp(g, t, 1515, 370, 85, .86); lamp(g, t, 1647, 346, 77, .79);
    }
    if (motion) for (let i = 0; i < 450; i++) {
      const y = (seed(i) * 819 + t * (387 + 235 * seed(17 + i))) % 850;
      const x = seed(i - 119) * 2050 - y * .13;
      stroke(g, 'rgba(223,237,235,.29)', .77, [[x, y], [x - 2, y + 13]]);
    }
  }
  if (art === 'north' && motion) {
    flock(g, t, 112, 36);
    for (let j = 0; j < 12; j++) {
      const x = 580 - (t * 32 + 198 * j) % 800;
      glow(g, x, 363 + 107 * sin(t * .54 + j), 284, 26, '238,173,120', .18);
    }
  }
  if (art === 'bridge') {
    for (let i = 0; i < 360; i++) {
      const x = seed(17 + i) * 1920 + 18 * sin(.58 * t + i);
      const y = (i % 2 ? 501 : 224) + seed(123 + i) * 74;
      if (x > 944 && x < 1030) continue;
      g.globalAlpha = .28 * (.58 + .42 * sin(t * 2 + i));
      stroke(g, silk, 1.6, [[x, y], [x + 5 + seed(i + 15) * 27, y - 1.8]]);
    }
    g.globalAlpha = 1;
    const y = 156 + p * 500;
    glow(g, 977 + p * 33, y, 70, 57, '255,187,93', .64);
  }
  if (art === 'besiege') {
    for (const x of [940, 1075]) lamp(g, t, x, 348, 85, 1 - p * .7);
    for (const x of [98, 133, 151, 207, 231, 315, 475, 521]) lamp(g, t, x, 373, 17, .67);
  }
  if (art === 'temple') {
    lamp(g, t, 1483, 405, 210, .67);
    if (motion) {
      g.save();
      g.beginPath(); g.rect(0, 0, 1070, 819); g.clip(); snow(g, t, false); g.restore();
    }
  }
  if (art === 'village' && motion) {
    for (let i = 0; i < 57; i++) {
      const age = (i * 37.52 + t * .082) % 1;
      const x = 1600 - 1490 * age + 270 * (seed(i) - .5), y = 500 + seed(i - 13) * 180 + 99 * age - 19 * sin(age * 14 + i);
      g.globalAlpha = sin(age * PI) * .85;
      oval(g, x, y, 3.1, .98, i % 2 ? '#ab7135' : silk, age * 16 + i);
    }
  }
  g.restore();
}
