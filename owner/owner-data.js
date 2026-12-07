// cardstashy.com/owner: words and Copy for Claude text, ported from the app (OwnerReports.kt, native db31bad35)
// so both say the same thing. Data comes from owner_reports (supabase/migrations/20261207230000_owner_reports.sql).
export const REASONS = {
  name: 'Offensive name or profile picture',
  bio: 'Offensive bio or shared binder or deck',
  requests: 'Unwanted or repeated friend requests',
  match: 'Bad behaviour in a match',
  other: 'Something else',
};
const str = v => (v == null || typeof v === 'object') ? '' : String(v);
const num = v => Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : 0;
const list = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];
export const appName = app => ({ native: 'App', app: 'Website', planeswalk: 'Planeswalk' })[app] || (app ? str(app) : 'Unknown');
export const split = g => list(g?.split).map(x => `${appName(str(x.app))} ${str(x.version)} ×${num(x.count)}`).join(' · ');
export function where(g) {
  const nw = g?.newest || {}, screen = str(nw.screen).split(' › ')[0].trim();
  return `${appName(str(nw.app) || str(g?.app))} ${str(nw.version)}`.trim() + (screen ? ' · ' + screen : '');
}
export function trail(nw) {
  const t = nw?.trail;
  return Array.isArray(t) ? t.filter(x => typeof x === 'string' || typeof x === 'number').map(String).join(' › ') : str(t);
}
export const who = name => str(name) || 'deleted account';
export const reason = r => REASONS[str(r)] || str(r);
export const shares = snap => list(snap?.items).map(x => `${x.kind === 'deck' ? 'Deck' : 'Binder'} “${str(x.title)}”`).join(' · ');
export const fromWhere = source => source === 'request' ? 'from a friend request' : 'from their profile';

// "12 min ago", "3 h ago", then "Today 9:40 AM" past 6 hours on the same day, else "4 Dec".
export function ago(iso, now = Date.now(), timeZone) {
  const at = Date.parse(str(iso));
  if (!Number.isFinite(at)) return '';
  const mins = Math.max(0, Math.floor((now - at) / 60000));
  if (mins < 60) return `${Math.max(1, mins)} min ago`;
  if (mins < 360) return `${Math.floor(mins / 60)} h ago`;
  const day = t => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
  if (day(at) === day(now)) return 'Today ' + new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit', hour12: true }).format(at);
  return new Intl.DateTimeFormat('en-GB', { timeZone, day: 'numeric', month: 'short' }).format(at);
}

// Copy for Claude, one error group (same lines as the app).
export function copyGroup(g, now = Date.now(), timeZone) {
  const nw = g?.newest || {};
  return [
    'Error: ' + str(g?.message),
    `Times: ${num(g?.count)} (${split(g)})`,
    `First seen: ${ago(g?.firstSeen, now, timeZone)} · Last seen: ${ago(g?.lastSeen, now, timeZone)}`,
    `Newest: ${appName(str(nw.app))} ${str(nw.version)} · ${str(nw.platform)} · ${str(nw.device)}`,
    'Screen: ' + str(nw.screen),
    'Last taps: ' + trail(nw),
    'Stack:\n' + str(nw.stack),
  ].join('\n');
}

// Copy for Claude, one player report (same lines as the app).
export function copyReport(r, now = Date.now(), timeZone) {
  const snap = r?.snapshot || {};
  return [
    `Player report: ${who(r?.targetUsername)} (${str(r?.targetId)})`,
    'Reason: ' + reason(r?.reason),
    `Reported by ${who(r?.reporterUsername)} ${fromWhere(r?.source)}, ${ago(r?.at, now, timeZone)}${r?.reporterBlocked === true ? '. They also blocked them.' : '.'}`,
    ...(str(r?.note).trim() ? ['Note: ' + str(r.note)] : []),
    `Profile when reported: ${str(snap.display_name) || '-'} / ${str(snap.username) || '-'}`,
    'Bio: ' + (str(snap.bio) || '-'),
    'Shares: ' + (shares(snap) || '-'),
    'Other reports this year: ' + num(r?.otherReports),
    'Report id: ' + str(r?.id),
  ].join('\n');
}

// Unseen groups first, then as the server sent them (most frequent first).
export const ordered = groups => list(groups).map((g, i) => [g, i]).sort((a, b) => (a[0].seen === true) - (b[0].seen === true) || a[1] - b[1]).map(([g]) => g);
