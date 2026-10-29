/**
 * The story's hours ('11:52 PM', or a bare '3 AM' on the night strip) as Japanese and Chinese say them. Shared by
 * the language folders (lang/<id>/site.ts SITE.clock); a new language writes its own beside them.
 */
const parse = (clock: string) => {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s*m?\.?$/i.exec(clock.trim());
  if (!m) return null;
  const h12 = Number(m[1]) % 12;
  return { h24: h12 + (m[3].toLowerCase() === 'p' ? 12 : 0), min: m[2] == null ? null : Number(m[2]) };
};

/** 午後11時52分, 午前0時4分; a bare hour: 午前3時 */
export function clockJa(clock: string): string {
  const t = parse(clock);
  if (!t) return clock;
  const half = t.h24 < 12 ? '午前' : '午後';
  const h = t.h24 % 12;
  return t.min == null ? `${half}${h}時` : `${half}${h}時${t.min}分`;
}

/** 晚上11:52, 凌晨0:04, 早上6:38; a bare hour: 凌晨3点 */
export function clockZh(clock: string): string {
  const t = parse(clock);
  if (!t) return clock;
  const part = t.h24 < 6 ? '凌晨' : t.h24 < 12 ? '早上' : t.h24 < 13 ? '中午' : t.h24 < 18 ? '下午' : '晚上';
  const h = t.h24 > 12 ? t.h24 - 12 : t.h24;
  return t.min == null ? `${part}${h}点` : `${part}${h}:${String(t.min).padStart(2, '0')}`;
}
