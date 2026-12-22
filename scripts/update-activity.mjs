#!/usr/bin/env node
/**
 * Refreshes the "近期高频更新的仓库" table in README.md.
 *
 * - Lists the owner's public, non-fork repositories and measures default-branch
 *   commit activity over the last 30 and 90 days.
 * - Ranks by 30-day commits, then 90-day commits, then 30-day active days.
 * - Writes the result between the ACTIVITY markers in README.md.
 *
 * Local run:  GITHUB_TOKEN=$(gh auth token) node scripts/update-activity.mjs
 * CI run:     see .github/workflows/update-activity.yml
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const README = path.join(ROOT, 'README.md');
const OWNER = process.env.PROFILE_OWNER || 'Sinosaurus';
const PROFILE_REPO = process.env.PROFILE_REPO || OWNER;
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const API = 'https://api.github.com';
const TZ = 'Asia/Shanghai';

const TOP_N = 5;
const DAY_MS = 86_400_000;
const SHORT_DAYS = 30;
const LONG_DAYS = 90;

const START = '<!-- ACTIVITY:START -->';
const END = '<!-- ACTIVITY:END -->';

/**
 * Hand-written copy for the projects. Numbers are never stored here — they are
 * always computed from the GitHub API. A repository without an entry still
 * gets a row, using its GitHub description and homepage.
 */
const CATALOG = {
  topokit: {
    name: 'TopoKit',
    blurb: '面向万级节点的 Vue 3 企业级拓扑引擎：零 DOM 内核，WebGL2 / Canvas2D 双渲染，微内核插件与 CRDT 协同',
    links: [
      ['Playground', 'https://sinosaurus.github.io/topokit/playground/'],
      ['文档', 'https://sinosaurus.github.io/topokit/'],
    ],
  },
  'vitepress-theme-nova': {
    name: 'Nova Theme',
    blurb: '可组合的 VitePress 2 主题：Mermaid / 图片预览、Vue 组件演示与在线编辑，支持全宽布局和导航标签',
    links: [
      ['文档与演示', 'https://sinosaurus.github.io/vitepress-theme-nova/'],
      ['npm', 'https://www.npmjs.com/package/vitepress-theme-nova'],
    ],
  },
  DirTap: {
    name: 'DirTap · 顺手开',
    blurb: '原生 macOS Finder 扩展：右键用 Terminal、VS Code、iTerm2 等任意应用打开文件夹',
    links: [
      ['文档', 'https://sinosaurus.github.io/DirTap/'],
      ['下载', 'https://github.com/Sinosaurus/DirTap/releases/latest'],
    ],
  },
  hermes: {
    name: 'Hermes',
    blurb: 'npm 离线迁移 CLI：收集依赖闭包、恢复安装树，并批量导入内网 npm 私服',
    links: [
      ['文档', 'https://sinosaurus.github.io/hermes/'],
      ['npm', 'https://www.npmjs.com/package/@nova-cbb/hermes'],
    ],
  },
  'vitepress-plugin-mermaid-image-preview': {
    name: 'Mermaid Image Preview',
    blurb: '为 VitePress 文档提供 Mermaid 图表渲染与图片点击预览',
    links: [],
  },
};

function headers() {
  const h = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'sinosaurus-profile-activity',
  };
  if (TOKEN) h.Authorization = `Bearer ${TOKEN}`;
  return h;
}

async function api(url) {
  const res = await fetch(url, { headers: headers() });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 200);
    throw new Error(`GitHub API ${res.status} ${res.statusText} for ${url}\n${body}`);
  }
  return { data: await res.json(), next: /rel="next"/.test(res.headers.get('link') || '') };
}

async function listRepos() {
  const repos = [];
  for (let page = 1; page <= 5; page++) {
    const url = `${API}/users/${OWNER}/repos?type=owner&sort=pushed&direction=desc&per_page=100&page=${page}`;
    const { data, next } = await api(url);
    repos.push(...data);
    if (!next || data.length < 100) break;
  }
  // Only public repos are listed by /users/:owner/repos. Never feature the
  // profile repository itself, and skip forks and archived repositories.
  return repos.filter(
    (r) => !r.fork && !r.archived && r.name !== PROFILE_REPO && r.name !== `${OWNER}.github.io`,
  );
}

async function listCommits(repo, since) {
  const commits = [];
  for (let page = 1; page <= 10; page++) {
    const url =
      `${API}/repos/${OWNER}/${repo.name}/commits?sha=${encodeURIComponent(repo.default_branch)}` +
      `&since=${encodeURIComponent(since.toISOString())}&until=${encodeURIComponent(new Date().toISOString())}` +
      `&per_page=100&page=${page}`;
    const { data, next } = await api(url);
    commits.push(...data);
    if (!next || data.length < 100) break;
  }
  return commits;
}

const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function localDay(date) {
  return dayFormatter.format(date); // YYYY-MM-DD in Asia/Shanghai
}

function commitDate(commit) {
  const raw = commit?.commit?.author?.date ?? commit?.commit?.committer?.date;
  return raw ? new Date(raw) : null;
}

function measure(commits, since30, since90) {
  const days30 = new Set();
  const days90 = new Set();
  let c30 = 0;
  let c90 = 0;
  let last = 0;
  for (const commit of commits) {
    const d = commitDate(commit);
    if (!d) continue;
    const time = d.getTime();
    if (time >= since90.getTime()) {
      c90++;
      days90.add(localDay(d));
      if (time > last) last = time;
    }
    if (time >= since30.getTime()) {
      c30++;
      days30.add(localDay(d));
    }
  }
  return { c30, c90, d30: days30.size, d90: days90.size, last };
}

/**
 * Marks a short label as unbreakable so table cells never wrap in the middle
 * of a metric or link label. Word joiners are written as HTML entities to keep
 * the generated Markdown source readable.
 */
function noBreak(text) {
  return [...text].map((ch) => (ch === ' ' ? '&nbsp;' : ch)).join('&#8288;');
}

function linksFor(links) {
  return links.map(([label, url]) => `[${noBreak(label)}](${url})`).join('&nbsp;·&nbsp;');
}

function rowFor(repo, stats) {
  const copy = CATALOG[repo.name] ?? {
    name: repo.name,
    blurb: repo.description || '（暂无简介）',
    links: repo.homepage ? [['主页', repo.homepage]] : [],
  };
  const meta = [repo.language && noBreak(repo.language), linksFor(copy.links)].filter(Boolean).join('<br>');
  const project = meta
    ? `**[${noBreak(copy.name)}](${repo.html_url})**<br><sub>${meta}</sub>`
    : `**[${noBreak(copy.name)}](${repo.html_url})**`;
  const count = (n, bold) => `${bold ? `**${n}**` : n}&nbsp;${noBreak('次提交')}`;
  const days = (n) => `${noBreak('活跃')}&nbsp;${n}&nbsp;天`;
  const short = `${count(stats.c30, true)}<br><sub>${days(stats.d30)}</sub>`;
  const long = `${count(stats.c90, false)}<br><sub>${days(stats.d90)}</sub>`;
  return `| ${project} | ${copy.blurb} | ${short} | ${long} |`;
}

function renderBlock(ranked, updatedOn) {
  const lines = [
    START,
    '<!-- 此区块由 scripts/update-activity.mjs 自动生成，请勿手动编辑。 -->',
  ];
  if (ranked.length === 0) {
    lines.push('_最近 30 天没有公开仓库的提交记录。_');
  } else {
    lines.push('| 项目 | 简介 | 近&nbsp;30&nbsp;天 | 近&nbsp;90&nbsp;天 |');
    lines.push('|:--|:--|--:|--:|');
    for (const { repo, stats } of ranked) lines.push(rowFor(repo, stats));
  }
  lines.push('');
  lines.push(
    `<sub>数据统计截至 ${updatedOn}（${TZ}）；按默认分支近 30 天提交数排序，并列时比较近 90 天提交数与活跃天数。活跃天数指当天至少有一次提交。仅统计公开、非 fork、未归档的仓库，由 GitHub Actions 每周一自动刷新。</sub>`,
  );
  lines.push(END);
  return lines.join('\n');
}

async function main() {
  const now = new Date();
  const since30 = new Date(now.getTime() - SHORT_DAYS * DAY_MS);
  const since90 = new Date(now.getTime() - LONG_DAYS * DAY_MS);
  const updatedOn = localDay(now);

  const repos = await listRepos();
  const candidates = repos.filter((r) => new Date(r.pushed_at).getTime() >= since30.getTime());

  const measured = [];
  for (const repo of candidates) {
    const commits = await listCommits(repo, since90);
    const stats = measure(commits, since30, since90);
    if (stats.c30 > 0) measured.push({ repo, stats });
  }

  measured.sort(
    (a, b) =>
      b.stats.c30 - a.stats.c30 ||
      b.stats.c90 - a.stats.c90 ||
      b.stats.d30 - a.stats.d30 ||
      b.stats.last - a.stats.last,
  );
  const ranked = measured.slice(0, TOP_N);

  const readme = await readFile(README, 'utf8');
  const start = readme.indexOf(START);
  const end = readme.indexOf(END);
  if (start === -1 || end === -1 || end < start) {
    throw new Error(`README.md must contain ${START} ... ${END} markers.`);
  }

  const block = renderBlock(ranked, updatedOn);
  const next = readme.slice(0, start) + block + readme.slice(end + END.length);
  if (next !== readme) {
    await writeFile(README, next);
    console.log('README.md updated.');
  } else {
    console.log('README.md already up to date.');
  }

  console.log(`\nPeriod: ${since30.toISOString()} → ${now.toISOString()} (30d), ${since90.toISOString()} → now (90d)`);
  console.log(`Scanned ${repos.length} public repos, ${candidates.length} pushed in the last ${SHORT_DAYS} days.`);
  ranked.forEach(({ repo, stats }, i) => {
    console.log(
      `  #${i + 1} ${repo.name}: ${stats.c30} commits/${stats.d30} days (30d) · ${stats.c90}/${stats.d90} (90d)`,
    );
  });
}

await main();
