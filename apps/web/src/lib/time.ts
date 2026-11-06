/** 页面纪年：公元前为负数，没有公元 0 年。 */

export function yearLabel(year: number) {
  return year < 0 ? `前 ${Math.abs(year)}` : String(year);
}

export function compactYear(year: number) {
  return year < 0 ? `前${Math.abs(year)}` : String(year);
}

export function spanLabel(start: number, end: number) {
  return start === end ? `${compactYear(start)} 年` : `${compactYear(start)}—${compactYear(end)}`;
}

export function stepYear(year: number, delta: number) {
  let next = year + delta;
  if (year < 0 && next >= 0) next += 1;
  if (year > 0 && next <= 0) next -= 1;
  return next;
}

const stems = '甲乙丙丁戊己庚辛壬癸';
const branches = '子丑寅卯辰巳午未申酉戌亥';

/** 干支纪年按年份直接推算（公元 4 年为甲子）；只表示纪年序数，不涉及岁首换算。 */
export function ganzhi(year: number) {
  const astronomical = year > 0 ? year : year + 1;
  const index = (((astronomical - 4) % 60) + 60) % 60;
  return `${stems[index % 10]}${branches[index % 12]}`;
}
