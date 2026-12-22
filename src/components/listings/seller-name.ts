/**
 * Formats raw auto-generated usernames (e.g. `buildwebtz_45e1fd7712`)
 * into readable display names for the seller card:
 * the long hex/id suffix is stripped and the remainder is title-cased.
 * Known campus acronyms stay uppercase.
 */
const CAMPUS_ACRONYMS = new Set([
  'udsm',
  'iaa',
  'sua',
  'udom',
  'must',
  'dit',
  'dsm',
  'cbe',
  'tuma',
  'mzumbe',
  'duce',
  'mzumbe',
  'out',
  'tia',
  'rdc',
  'hku',
]);

export function formatSellerName(username: string): string {
  const stripped = username
    // Drop a trailing hex/id suffix (with any preceding separator).
    .replace(/[_\-.]*[0-9a-f]{8,}$/i, '')
    // Drop any leftover trailing separators.
    .replace(/[_\-.]+$/, '')
    .trim();

  const base = stripped.length > 0 ? stripped : username;

  const words = base
    .split(/[_\-.]+/)
    .map((word) => word.trim())
    .filter(Boolean);

  if (words.length === 0) return username;

  return words
    .map((word) => {
      if (word.length > 1 && word === word.toLowerCase() && CAMPUS_ACRONYMS.has(word)) {
        return word.toUpperCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}
