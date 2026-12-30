// Personal content lives only in content.enc, locked with a word only she knows.
(() => {
  const base = new URL('..', document.currentScript.src);
  const KEY = 'twenty.word';
  const norm = w => String(w).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').replace(/y/g, 'i').replace(/(.)\1+/gu, '$1');
  let file, content, linkMsg = '';
  const LINK = 'twenty.link', grab = t => (/[#?&]k=([\w-]{16,})/.exec(t) || [])[1];
  const ls = { get(k) { try { return localStorage.getItem(k) } catch { return null } }, set(k, v) { try { localStorage.setItem(k, v) } catch {} } };
  let link = grab(location.hash) || grab(location.search) || ls.get(LINK) || '';
  if (link) ls.set(LINK, link);
  // Safari keeps a home-screen copy's storage apart, so let the saved address carry the link key
  if (link && location.pathname.includes('/app/') && /Safari/.test(navigator.userAgent) && !/Chrome|Chromium|Android/.test(navigator.userAgent)) {
    document.querySelector('link[rel=manifest]')?.remove();
    const u = new URL(location.href); if (!u.searchParams.get('k')) { u.searchParams.set('k', link); history.replaceState(null, '', u); }
  }
  const needs = () => globalThis.PUBLIC?.needsLink && !link;
  async function load() {
    if (!file) file = fetch(new URL('content.enc', base)).then(r => { if (!r.ok) throw new Error('content.enc missing'); return r.arrayBuffer(); }).catch(e => { file = null; throw e; });
    return new Uint8Array(await file);
  }
  // returns the content object, or null when the word is wrong. Throws only on network failure.
  async function unlock(word) {
    linkMsg = '';
    const pasted = grab(String(word)); if (pasted) { link = pasted; ls.set(LINK, link); linkMsg = 'Got the link. Now the word.'; return null; }
    if (needs()) { linkMsg = 'Open this from the full link you were sent, or paste that link here first.'; return null; }
    const b = await load();
    const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(norm(word) + (link && globalThis.PUBLIC?.needsLink ? '|' + link : '')), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b.slice(0, 16), iterations: 600000 }, raw, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    try {
      const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(16, 28) }, key, b.slice(28));
      content = JSON.parse(new TextDecoder().decode(out)); ls.set(KEY, norm(word)); return content;
    } catch { return null; }
  }
  // content if this browser was unlocked before, else null
  async function resume() { if (content) return content; const w = ls.get(KEY); return w ? unlock(w) : null; }
  globalThis.Gift = { unlock, resume, preload: load, store: ls, linkSay: () => linkMsg };
})();
