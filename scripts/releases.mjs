import { execFileSync } from 'node:child_process';
import { writeFileSync, renameSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
export function matches(version, range) {
  if (!stable.test(version) || typeof range !== 'string' || range.length >= 200) return false;
  return range
    .trim()
    .split(/\s+/)
    .every((term) => {
      const [, op = '=', target] = /^(>=|<=|=|>|<)?([\d.]+)$/.exec(term) ?? [];
      if (!stable.test(target)) return false;
      const right = target.split('.').map(BigInt);
      const diff =
        version
          .split('.')
          .map((v, i) => BigInt(v) - right[i])
          .find((v) => v !== 0n) ?? 0n;
      return { '>': diff > 0, '<': diff < 0, '>=': diff >= 0, '<=': diff <= 0, '=': diff === 0n }[
        op
      ];
    });
}
function gh(...args) {
  return JSON.parse(
    execFileSync('gh', args, { encoding: 'utf8', timeout: 45000, maxBuffer: 8000000 }),
  );
}
function read(component) {
  const repo = 'databk/rustdesk-console' + (component === 'web' ? '-web' : '');
  const api = 'repos/' + repo;
  const releases = gh('api', api + '/releases?per_page=20')
    .filter(
      (r) =>
        !r.draft && !r.prerelease && stable.test(r.tag_name.replace(/^v/, '')) && r.published_at,
    )
    .slice(0, 6);
  const latest = releases[0],
    tag = latest.tag_name;
  const m = gh('release', 'download', tag, '--repo', repo, '-p', 'update-manifest.json', '-O', '-');
  const ref = gh('api', api + '/git/ref/tags/' + tag).object;
  const sha = ref.type === 'tag' ? gh('api', api + '/git/tags/' + ref.sha).object.sha : ref.sha;
  if (
    m.repository !== repo ||
    m.component !== component ||
    m.schemaVersion !== 1 ||
    m.releaseId !== latest.id ||
    m.tag !== tag ||
    m.version !== tag.replace(/^v/, '') ||
    m.publishedAt !== latest.published_at ||
    sha !== m.sourceCommit ||
    !m.artifacts?.some((a) => a.kind === 'oci')
  )
    throw Error('Incomplete or inconsistent release: ' + repo);
  const assets = latest.assets
    .filter(
      (a) =>
        a.state === 'uploaded' &&
        a.size > 0 &&
        /^[\w.-]+$/.test(a.name) &&
        a.name !== 'update-manifest.json',
    )
    .map((a) => {
      const hash = a.digest?.match(/^sha256:([a-f0-9]{64})$/)?.[1];
      const entry = m.artifacts.find((item) => item.kind === 'archive' && item.name === a.name);
      if (
        entry &&
        (entry.size !== a.size ||
          entry.url !== a.browser_download_url ||
          (hash && hash !== entry.sha256))
      )
        throw Error('Asset mismatch ' + a.name);
      return { name: a.name, bytes: a.size, sha256: hash ?? entry?.sha256 ?? '' };
    });
  if (
    !assets.length ||
    m.artifacts.some((a) => a.kind === 'archive' && !assets.some((b) => b.name === a.name))
  )
    throw Error('Missing archive');
  return {
    component,
    repo,
    version: m.version,
    tag,
    peer: m.peerVersionRange,
    protocol: [m.updaterProtocol, m.maintenanceProtocol, m.bundleFormat],
    assets,
    history: releases.map((r) => ({
      tag: r.tag_name,
      date: r.published_at.slice(0, 10),
      notes: (r.body ?? '')
        .split(/\r?\n/)
        .filter((l) => /^[-*] /.test(l))
        .slice(0, 5)
        .map((l) =>
          l
            .slice(2)
            .replace(/\(\[.*?\]\(https:.*$/, '')
            .replace(/\*\*/g, '')
            .trim()
            .slice(0, 210),
        ),
    })),
  };
}
export function compatible(a, b) {
  return (
    [a, b].every((x) => x.protocol?.length === 3 && x.protocol.every((v) => v === 1)) &&
    matches(a.version, b.peer) &&
    matches(b.version, a.peer)
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const backend = read('backend'),
    web = read('web');
  const pair = compatible(backend, web);
  const path = 'src/data/releases.json';
  writeFileSync(path + '.tmp', JSON.stringify({ backend, web, pair }, null, 2) + '\n');
  renameSync(path + '.tmp', path);
  console.log(backend.version, web.version, { pair });
}
