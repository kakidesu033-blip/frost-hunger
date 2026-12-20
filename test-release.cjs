'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {resolve, api, latest} = require('./docs/latest-mod.js');
const release = JSON.parse(fs.readFileSync(0, 'utf8'));
const base = 'https://github.com/kakidesu033-blip/frost-hunger/releases/';
assert.equal(api, 'https://api.github.com/repos/kakidesu033-blip/frost-hunger/releases/latest');
assert.equal(latest, base + 'latest');
const src = fs.readFileSync('docs/latest-mod.js', 'utf8');
function check(r, version) {
  const links = ['download','file','current','redirect'].map(fh => ({dataset:{fh},textContent:'fallback'}));
  let redirect;
  vm.runInNewContext(src, {
    document:{querySelectorAll: () => links, addEventListener() {}},
    window:{addEventListener() {}}, location:{replace(url){redirect=url;}},
    fetch: async url => ({ok:url === api, json:async () => r}),
    AbortController, setTimeout, clearTimeout, setInterval() {}
  }, {timeout:2000});
  setImmediate(() => {
    const file = 'Frost-Hunger-' + version + '.jar';
    const url = version ? base + 'download/v' + version + '/' + file : latest;
    assert.deepEqual(links.map(a=>a.href),[url,url,latest,url]);
    assert.equal(redirect, version ? url : undefined);
    assert.equal(links[1].textContent, version ? file : 'fallback');
    if (version) assert.ok(links[0].textContent.includes(version));
  });
}
check(release,release.tag_name.slice(1));
const future = {tag_name:'v12.34.56',draft:false,prerelease:false,assets:[{
  name:'Frost-Hunger-12.34.56.jar',state:'uploaded',size:100,
  browser_download_url:base+'download/v12.34.56/Frost-Hunger-12.34.56.jar'}]};
check(future,'12.34.56');
for (const change of [{draft:true},{prerelease:true},{assets:[]},{tag_name:'v12.34.57'},
    {assets:[...future.assets,...future.assets]},
    {assets:[{...future.assets[0],browser_download_url:'https://example.org/'}]}]) {
  const invalid = {...future,...change};
  assert.throws(()=>resolve(invalid));
  check(invalid);
}
