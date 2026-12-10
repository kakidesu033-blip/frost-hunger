"use strict";

function releaseRepository() {
  const override = document.querySelector('meta[name="release-repository"]').content.trim();
  const owner = location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i)?.[1];
  const project = location.pathname.split("/").filter(Boolean)[0];
  const repo = override || (owner ? owner + "/" + (project && !project.includes(".html") ? project : location.hostname) : "");
  return /^[\w.-]+\/[\w.-]+$/.test(repo) ? repo : "";
}

function noteText(body) {
  const lines = (body || "").split(/\r?\n/).map(line => line.trim());
  return lines.filter(line => line && !line.startsWith("#") && !line.startsWith("<!--"))
    .slice(0, 4).map(line => line.replace(/^[-*]\s+/, "・")).join("\n");
}

async function loadReleases() {
  const repo = releaseRepository();
  if (!repo) return;
  const api = "https://api.github.com/repos/" + repo + "/releases";
  const releases = "https://github.com/" + repo + "/releases";
  const status = document.getElementById("distribution");
  const links = document.getElementById("links");
  function link(label, url, primary) {
    const anchor = document.createElement("a");
    anchor.textContent = label;
    anchor.href = url;
    if (primary) anchor.className = "button";
    return anchor;
  }
  links.append(link("GitHub Releases", releases, false));
  let latest;
  try {
    const response = await fetch(api + "/latest");
    if (response.status !== 404) {
      if (!response.ok) throw new Error("unavailable");
      latest = await response.json();
      const zip = latest.assets.find(asset => /^Frost-Hunger-(?:v?\d+[.\w-]*|latest)\.zip$/i.test(asset.name));
      status.textContent = zip ? "最新の正式版 " + latest.tag_name : "配布ZIPを準備中です。";
      if (zip) links.prepend(link(latest.tag_name + " をダウンロード（ZIP）", zip.browser_download_url, true));
    }
  } catch {
    status.textContent = "最新の配布状況は GitHub Releases で確認できます。";
  }
  let entries = latest ? [latest] : [];
  try {
    const response = await fetch(api + "?per_page=10");
    if (response.ok) {
      const recent = (await response.json()).filter(r => !r.prerelease && !r.draft && r.id !== latest?.id);
      entries = entries.concat(recent);
    }
  } catch { /* The latest release still has a readable note. */ }
  const published = document.getElementById("published");
  for (const release of entries.slice(0, 5)) {
    const row = document.createElement("article");
    const text = document.createElement("p");
    text.textContent = noteText(release.body) || "この版の詳細はリリースページで確認できます。";
    row.append(link(release.tag_name, release.html_url, false), text);
    published.append(row);
  }
}

loadReleases();
