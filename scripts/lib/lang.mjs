// Language of a post. No Node imports: used by the site build and by the translation scripts.
export const FOOTER = /\n+---\s*\n+\*\[[^\]]*\]\((https:\/\/(?:t\.me|x\.com)\/[^)\s]+)\)\*\s*$/;

/** Words only: no pictures, links, tags. */
export const words = (s) =>
  s.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\]\([^)]*\)/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/<[^>]+>/g, ' ');

/** Sema mixes English terms into Russian, so any real share of Cyrillic means Russian. */
export function postLang(body) {
  const w = words(body.replace(FOOTER, ''));
  const cyr = (w.match(/[А-Яа-яЁё]/g) || []).length;
  const lat = (w.match(/[A-Za-z]/g) || []).length;
  return cyr > (cyr + lat) * 0.1 ? 'ru' : 'en';
}
