(() => {
  const repo = 'kakidesu033-blip/frost-hunger';
  const releases = 'https://github.com/' + repo + '/releases/';
  const links = Array.from(document.querySelectorAll('a[data-fh]'), a => ({
    a, fallback: a.textContent
  }));
  let lastCheck = 0, checking = false;
  function render(asset) {
    const name = asset?.name.replace(/\.jar$/i, '').replace(/^frost[-_]hunger[-_]/i, 'Frost Hunger ');
    for (const {a, fallback} of links) {
      const kind = a.dataset.fh;
      a.href = asset && kind !== 'current' ? asset.browser_download_url : releases + 'latest';
      a.textContent = !asset ? fallback : kind === 'file' ? asset.name :
        kind === 'current' ? '配布中の正式版は ' + name + ' です' : name + ' をダウンロード（JAR）';
    }
  }
  async function refresh(force = false) {
    if (checking || document.hidden || (!force && Date.now() - lastCheck < 60000)) return;
    checking = true;
    lastCheck = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch('https://api.github.com/repos/' + repo + '/releases/latest',
        {cache:'no-store', credentials:'omit', signal:controller.signal});
      if (!response.ok) throw Error('Release unavailable');
      const release = await response.json();
      if (release.draft || release.prerelease || !release.tag_name) throw Error('Not a stable release');
      const prefix = releases + 'download/' + encodeURIComponent(release.tag_name) + '/';
      const jars = release.assets.filter(x => x.state === 'uploaded' &&
        /^frost[-_]hunger[-_]v?\d[\w.+-]*\.jar$/i.test(x.name) &&
        !/[-_.](sources?|dev|javadoc|tests?|debug|slim)[-_.]/i.test(x.name) &&
        x.browser_download_url === prefix + x.name);
      const version = release.tag_name.replace(/^v/i, '');
      const exact = jars.filter(x => x.name === 'Frost-Hunger-' + version + '.jar');
      render(exact.length === 1 ? exact[0] : jars.length === 1 ? jars[0] : null);
    } catch {
      render(null);
    } finally {
      clearTimeout(timer);
      checking = false;
    }
  }
  refresh();
  window.addEventListener('pageshow', e => { if (e.persisted) refresh(true); });
  document.addEventListener('visibilitychange', () => refresh());
  setInterval(() => refresh(), 300000);
})();
