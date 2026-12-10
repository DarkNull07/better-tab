// "A new version is out": once a day BetterTab asks GitHub for the latest release and, when it's
// newer than the version installed, the new tab shows a small notice with What's new and Download.
// It can only tell you: an extension loaded with "Load unpacked" isn't updated by the browser.
//
// The only request is to api.github.com (public, no sign-in), and it sends nothing about you.
// Versions compare by their numbers: manifest "1.0.0" vs a release tagged "v1" or "v1.0.0".
//
// Releases come from github.com/DarkNull07/better-tab. Pushing a tag like v1.2.0 there builds
// BetterTab.zip and publishes the release by itself (.github/workflows/release.yml). If a tag has
// no release yet, the newest tag is used, with GitHub's zip of that tag as the download.
import * as store from './store.js';
import { note } from './quiet-errors.js';

export const REPO = 'DarkNull07/better-tab';
export const REPO_URL = `https://github.com/${REPO}`;
const API = `https://api.github.com/repos/${REPO}`;
const KEY = 'upd:last';            // { at, latest } — the last check, so it runs once a day
const DISMISSED = 'upd:dismissed'; // the version whose notice you closed
const DAY = 24 * 60 * 60 * 1000;

/** The installed version, from the manifest. */
export async function currentVersion() {
  try { if (globalThis.chrome?.runtime?.getManifest) return chrome.runtime.getManifest().version; } catch { /* not an extension page */ }
  try { return (await (await fetch('manifest.json', { cache: 'no-store' })).json()).version; } catch { return '0'; }
}

const parts = (v) => String(v || '').replace(/^v/i, '').split(/[.-]/).map((n) => parseInt(n, 10) || 0);
/** > 0 when a is newer than b. "v1" equals "1.0.0". */
export function compareVersions(a, b) {
  const x = parts(a), y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length, 3); i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d;
  }
  return 0;
}

async function gh(path, signal) {
  const r = await fetch(API + path, { headers: { Accept: 'application/vnd.github+json' }, credentials: 'omit', cache: 'no-store', signal });
  if (!r.ok) { const e = new Error(`GitHub ${path} ${r.status}`); e.status = r.status; throw e; }
  return r.json();
}

async function latestRelease() {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10000);
  try {
    let rel = null;
    try { rel = await gh('/releases/latest', ctrl.signal); } catch (e) { if (e.status !== 404) throw e; }
    if (rel) {
      const zip = (rel.assets || []).find((a) => /\.zip$/i.test(a.name))?.browser_download_url;
      return { version: String(rel.tag_name || '').replace(/^v/i, ''), title: rel.name || rel.tag_name, notes: rel.html_url, download: zip || rel.zipball_url || rel.html_url, at: Date.now() };
    }
    // No release published yet: the highest version tag, downloaded as GitHub's zip of that tag.
    const tags = (await gh('/tags?per_page=30', ctrl.signal)).filter((x) => /^v?\d+(\.\d+)*$/i.test(x.name));
    if (!tags.length) return null;
    tags.sort((a, b) => compareVersions(b.name, a.name));
    const tag = tags[0].name;
    return {
      version: tag.replace(/^v/i, ''), title: `BetterTab ${tag.replace(/^v/i, '')}`,
      notes: `${REPO_URL}/releases/tag/${encodeURIComponent(tag)}`,
      download: `https://codeload.github.com/${REPO}/zip/refs/tags/${encodeURIComponent(tag)}`,
      at: Date.now(),
    };
  } finally {
    clearTimeout(t);
  }
}

/**
 * The newer release, or null when you're up to date (or it's switched off / dismissed).
 * Asks GitHub at most once a day unless force is set (Settings → About → Check now).
 */
export async function checkForUpdate({ force = false, ignoreDismissed = false } = {}) {
  const got = await store.get([KEY, DISMISSED]);
  let latest = got[KEY]?.latest || null;
  if (force || !got[KEY] || Date.now() - got[KEY].at > DAY) {
    try {
      latest = await latestRelease();
      await store.set({ [KEY]: { at: Date.now(), latest } });
    } catch (e) {
      note('update check failed', e);
      if (force) throw e;
    }
  }
  if (!latest?.version) return null;
  const mine = await currentVersion();
  if (compareVersions(latest.version, mine) <= 0) return null;
  if (!ignoreDismissed && got[DISMISSED] === latest.version) return null;
  return latest;
}

export const dismissUpdate = (version) => store.set({ [DISMISSED]: version });
