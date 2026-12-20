'use strict';
(() => {
  const repo = 'kakidesu033-blip/frost-hunger';
  const latest = 'https://github.com/' + repo + '/releases/latest';
  const api = 'https://api.github.com/repos/' + repo + '/releases/latest';
  function resolve(release) {
    const tag = release.tag_name;
    if (release.draft !== false || release.prerelease !== false ||
        !/^v\d+\.\d+\.\d+$/.test(tag)) throw Error('Expected stable tag');
    const file = 'Frost-Hunger-' + tag.slice(1) + '.jar';
    const url = latest.slice(0, -6) + 'download/' + tag + '/' + file;
    const matches = release.assets.filter(a => a.name === file && a.state === 'uploaded' &&
      a.size > 0 && a.browser_download_url === url);
    if (matches.length !== 1) throw Error('Missing or ambiguous release JAR');
    return {file, url, name:'Frost Hunger ' + tag.slice(1)};
  }
  if (typeof document === 'undefined') {
    module.exports = {resolve, api, latest};
    return;
  }
  const links = Array.from(document.querySelectorAll('a[data-fh]'), a => ({
    a, fallback:a.textContent
  }));
  let busy = false, redirected = false, last = 0;
  function render(mod) {
    for (const {a, fallback} of links) {
      const kind = a.dataset.fh;
      a.href = mod && kind !== 'current' ? mod.url : latest;
      a.textContent = !mod ? fallback : kind === 'file' ? mod.file :
        kind === 'current' ? '配布中の正式版は ' + mod.name + ' です' :
        mod.name + ' をダウンロード（JAR）';
      if (kind === 'redirect' && mod && !redirected) {
        redirected = true;
        location.replace(mod.url);
      }
    }
  }
  async function refresh(force = false) {
    if (busy || (!force && (document.hidden || Date.now() - last < 60000))) return;
    busy = true;
    last = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(api, {cache:'no-store', credentials:'omit', signal:controller.signal});
      if (!response.ok) throw Error('Release unavailable');
      render(resolve(await response.json()));
    } catch {
      render(null);
    } finally {
      busy = false;
      clearTimeout(timer);
    }
  }
  refresh(true);
  window.addEventListener('pageshow', e => { if (e.persisted) refresh(true); });
  document.addEventListener('visibilitychange', () => refresh());
  setInterval(() => refresh(), 300000);
})();
