// cardstashy.com/owner (approved "Build as drawn" 7 Dec 2026; drawn https://claude.ai/artifact/JvjBVuyWTEuSDYmcpRdcio).
// Ported from the app's Settings > Account > Reports (native db31bad35). Only the owner's account gets data back:
// the server answers everyone else with {error}. The list is on the left, the opened item on the right; on a
// phone they stack.
import { SUPABASE } from '../config.js';
import { authStorage } from '../auth-storage.js';
import { esc } from '../ui.js';
import { appName, split, where, trail, who, reason, shares, fromWhere, ago, copyGroup, copyReport, ordered } from './owner-data.js';

const LIB = '../vendor/supabase-js-2.110.0.js';
const $ = s => document.querySelector(s);
const page = { tab: 'errors', errors: null, reports: null, picked: null, working: false, client: null };

async function call(action, payload = {}) {
  const { data, error } = await page.client.rpc('owner_reports', { action, payload });
  if (error) throw Error(/PGRST202|does not exist/.test(error.code + ' ' + error.message) ? 'This page needs the next server update.' : error.message);
  if (data?.error) throw Error(data.error);
  return data;
}

const toast = text => { const t = $('#toast'); t.textContent = text; t.hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; }, 2200); };
async function copy(text) { try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { toast('Could not copy. Select the text instead.'); } }

function errorRow(g, on) {
  return `<button class="ow-row${on ? ' on' : ''}${g.seen === true ? ' seen' : ''}" data-key="${esc(g.key)}">
   <span class="ow-row-main"><span class="ow-row-top">${g.isNew === true ? '<span class="ow-new">NEW</span>' : ''}<span class="ow-where">${esc(where(g))}</span></span>
   <span class="ow-msg">${esc(g.message)}</span><span class="ow-meta">Last ${esc(ago(g.lastSeen))} · ${esc(split(g))}</span></span>
   <span class="ow-count">×${esc(g.count)}</span></button>`;
}
const initial = name => esc((String(name || '?').trim()[0] || '?').toUpperCase());
function avatar(snap, name, size) {
  const src = [snap?.avatar_url, snap?.avatar].find(v => typeof v === 'string' && /^https:\/\//.test(v));
  return src ? `<img class="ow-avatar" src="${esc(src)}" width="${size}" height="${size}" alt="" referrerpolicy="no-referrer">`
    : `<span class="ow-avatar" style="width:${size}px;height:${size}px" aria-hidden="true">${initial(name)}</span>`;
}
function reportRow(r, on) {
  const target = who(r.targetUsername);
  return `<button class="ow-row${on ? ' on' : ''}" data-id="${esc(r.id)}">${avatar(r.snapshot, target, 44)}
   <span class="ow-row-main"><span class="ow-name">${esc(target)}</span><span class="ow-reason">${esc(reason(r.reason))}</span>
   <span class="ow-meta">${r.source === 'request' ? 'From a friend request' : 'From their profile'} · by ${esc(who(r.reporterUsername))} · ${esc(ago(r.at))}</span></span>
   <span class="ow-open">OPEN</span></button>`;
}
function errorDetail(g) {
  const nw = g.newest || {}, facts = [['Device', nw.device], ['Screen', nw.screen], ['Last taps', trail(nw)]].filter(([, v]) => v);
  return `<h2 class="ow-title">${esc(g.message)}</h2>
   <div class="ow-tiles"><div class="ow-tile"><p>TIMES</p><b class="ow-big">${esc(g.count)}</b></div><div class="ow-tile"><p>FIRST SEEN</p><b>${esc(ago(g.firstSeen))}</b></div></div>
   <p class="ow-muted">${esc(split(g))}</p>
   <div class="ow-panel"><p class="ow-label">NEWEST, ${esc(ago(g.lastSeen).toUpperCase())}</p>
    ${facts.map(([k, v]) => `<p class="ow-fact"><span>${k}</span> ${esc(v)}</p>`).join('')}
    <pre class="ow-stack">${esc(nw.stack || '')}</pre></div>
   <div class="ow-actions"><button class="btn" data-act="copy">Copy for Claude</button>${g.seen === true ? '' : `<button class="btn ghost" data-act="seen"${page.working ? ' disabled' : ''}>${page.working ? 'Saving…' : 'Mark as seen'}</button>`}</div>
   <p class="ow-small">Copy for Claude puts this group on your clipboard: message, versions, the newest device, screen, taps and stack.</p>`;
}
function reportDetail(r) {
  const snap = r.snapshot || {}, target = who(r.targetUsername), others = Number(r.otherReports) || 0, items = shares(snap);
  return `<div class="ow-head"><h2 class="ow-title">${esc(reason(r.reason))}</h2>
    <div class="ow-actions"><button class="btn" data-act="close"${page.working ? ' disabled' : ''}>${page.working ? 'Closing…' : 'Close report'}</button><button class="btn ghost" data-act="copy">Copy for Claude</button></div></div>
   <p class="ow-muted">Reported by <b>${esc(who(r.reporterUsername))}</b> ${fromWhere(r.source)}, ${esc(ago(r.at))}.${r.reporterBlocked === true ? ` They also blocked ${esc(target)}.` : ''}</p>
   ${String(r.note || '').trim() ? `<blockquote class="ow-note">“${esc(r.note)}”</blockquote>` : ''}
   <p class="ow-label">THEIR PROFILE WHEN REPORTED</p>
   <div class="ow-profile"><div class="ow-who">${avatar(snap, snap.username || target, 64)}<span><b>${esc(snap.display_name || '')}</b><span class="ow-muted">${esc(snap.username || target)}</span></span></div>
    <div class="ow-bio">${snap.bio ? `<p class="ow-fact"><span>Bio</span> ${esc(snap.bio)}</p>` : ''}${items ? `<p class="ow-fact"><span>Shares</span> ${esc(items)}</p>` : ''}</div></div>
   <p class="ow-small">${others > 0 ? `${esc(target)} has ${others} other report${others === 1 ? '' : 's'} this year. ` : ''}Removing an account is still done in Supabase. Copy for Claude puts this report on your clipboard to paste into a thread.</p>`;
}

function render() {
  const errors = ordered(page.errors), reports = page.reports || [], isErrors = page.tab === 'errors', items = isErrors ? errors : reports;
  const fresh = errors.filter(g => g.isNew === true).length;
  $('#summary').textContent = page.errors && page.reports
    ? `Since yesterday at this time: ${errors.length} error group${errors.length === 1 ? '' : 's'}${fresh ? ` (${fresh} new)` : ''} and ${reports.length} open player report${reports.length === 1 ? '' : 's'}.`
    : 'Loading…';
  $('#tab-errors').textContent = `Errors · ${errors.length}`; $('#tab-reports').textContent = `Player reports · ${reports.length}`;
  $('#tab-errors').setAttribute('aria-pressed', isErrors); $('#tab-reports').setAttribute('aria-pressed', !isErrors);
  if (!items.includes(page.picked)) page.picked = items[0] || null;
  $('#list').innerHTML = (items.length
    ? items.map(x => isErrors ? errorRow(x, x === page.picked) : reportRow(x, x === page.picked)).join('')
    : `<p class="ow-empty">${isErrors ? 'No errors since yesterday.' : 'No open player reports.'}</p>`)
    + `<p class="ow-foot">${isErrors ? 'Errors are not tied to accounts, and each one is deleted after 90 days.' : 'Closed reports leave this list. Every report is deleted a year after it was made.'}</p>`;
  $('#detail').hidden = !page.picked;
  $('#detail').innerHTML = page.picked ? (isErrors ? errorDetail(page.picked) : reportDetail(page.picked)) : '';
}

async function load() {
  const [e, r] = await Promise.all([call('errors', { hours: 24 }), call('reports')]);
  page.errors = Array.isArray(e?.groups) ? e.groups : []; page.reports = Array.isArray(r?.reports) ? r.reports : [];
  render();
}
async function act(run) {
  if (page.working) return; page.working = true; render();
  try { await run(); await load(); } catch (err) { toast(err.message || 'Could not save that.'); } finally { page.working = false; render(); }
}
function fail(html) { $('#body').innerHTML = `<div class="ow-card">${html}</div>`; $('#summary').textContent = ''; $('#tabs').hidden = true; }

$('#tabs').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b && b.dataset.tab !== page.tab) { page.tab = b.dataset.tab; page.picked = null; render(); } });
$('#list').addEventListener('click', e => {
  const b = e.target.closest('.ow-row'); if (!b) return;
  page.picked = page.tab === 'errors' ? page.errors.find(g => String(g.key) === b.dataset.key) : page.reports.find(r => String(r.id) === b.dataset.id);
  render(); if (matchMedia('(max-width: 900px)').matches) $('#detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
$('#detail').addEventListener('click', e => {
  const b = e.target.closest('button[data-act]'), p = page.picked; if (!b || !p) return;
  if (b.dataset.act === 'copy') void copy(page.tab === 'errors' ? copyGroup(p) : copyReport(p));
  if (b.dataset.act === 'seen') void act(() => call('seen', { key: p.key }));
  if (b.dataset.act === 'close') void act(() => call('close', { id: String(p.id) }));
});

(async () => {
  try {
    const { createClient } = await import(/* @vite-ignore */ LIB);
    page.client = createClient(SUPABASE.url, SUPABASE.key, { auth: { storage: authStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
    const { data } = await page.client.auth.getSession();
    if (!data?.session) return fail('<h2>Sign in first</h2><p class="ow-muted">Sign in to CardStashy with the owner account, then come back to this page.</p><a class="btn" href="/">Open CardStashy</a>');
    await load();
  } catch (err) {
    fail(`<h2>${err.message === 'This page is only for the owner.' ? 'Owner only' : 'Could not load the reports'}</h2><p class="ow-muted">${esc(err.message || 'Try again in a moment.')}</p>`);
  }
})();
