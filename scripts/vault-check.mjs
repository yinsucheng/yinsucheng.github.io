#!/usr/bin/env node
/**
 * 笔记体检（Obsidian 图谱健康度 + 未解析链接的命令行版）。
 *
 *   npm run vault:check            断链即失败（exit 1），其余只提示
 *   npm run vault:check -- --strict 任何一类问题都算失败
 *   npm run vault:check -- --json  机器可读输出（给 CI 摘要用）
 *
 * 为什么单独写脚本而不开主题自带的 linksCheck：
 * linksCheck 只在构建期、只查「已经渲染成 <a> 的站内链接」，看不到 Obsidian 的
 * [[wikilink]]，也算不出孤岛、标签漂移这类「图谱质量」问题。
 * 两边口径一致：内容范围与 config.ts 的 GRAPH_SCOPE 相同（posts / notes / thoughts）。
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "src");

/** 参与图谱的内容目录，与 config.ts 的 GRAPH_SCOPE 保持一致 */
const CONTENT_DIRS = ["posts", "notes", "thoughts"];

const KIND_OF = (relPath) => {
  if (relPath.startsWith("notes/")) return "笔记";
  if (relPath.startsWith("thoughts/")) return "随想";
  if (relPath.startsWith("posts/")) return "文章";
  return "其他";
};

/** 该类型标签不该出现在 tag 里（类型由目录决定，见 config.ts 的 blog.type） */
const TYPE_LIKE_TAGS = new Set(["原子笔记", "笔记", "文章", "随想", "draft", "草稿"]);

const args = new Set(process.argv.slice(2));
const STRICT = args.has("--strict");
const AS_JSON = args.has("--json");

const paint = (code, text) => (AS_JSON ? text : `\u001b[${code}m${text}\u001b[0m`);
const red = (text) => paint("31", text);
const yellow = (text) => paint("33", text);
const dim = (text) => paint("2", text);
const bold = (text) => paint("1", text);

/* ------------------------------- 收集 md 文件 ------------------------------- */

const walk = (dir, out = []) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === ".vuepress" || entry.name === "node_modules") continue;
      walk(full, out);
    } else if (entry.name.endsWith(".md")) {
      out.push(full);
    }
  }
  return out;
};

/* ------------------------------ frontmatter 解析 ----------------------------- */

/**
 * 只需要本项目用到的 YAML 子集：
 *   key: value / key: [a, b] / key: 换行后接 "  - item"
 * 不引第三方 YAML：解析失败宁可显式报错，也不要静默把笔记读成空。
 */
const parseFrontmatter = (source, relPath) => {
  const lines = source.split(/\r?\n/);
  if (lines[0]?.trim() !== "---") return { data: {}, bodyStart: 0 };

  const end = lines.findIndex((line, index) => index > 0 && line.trim() === "---");
  if (end === -1) throw new Error(`${relPath}: frontmatter 没有闭合`);

  const data = {};
  let listKey = null;

  for (const line of lines.slice(1, end)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;

    const item = /^\s*-\s+(.*)$/.exec(line);
    if (item && listKey) {
      data[listKey].push(unquote(item[1]));
      continue;
    }

    const pair = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (!pair) continue;

    const [, key, rawValue] = pair;
    const value = rawValue.trim();

    if (!value) {
      listKey = key;
      data[key] = [];
      continue;
    }

    listKey = null;
    if (value.startsWith("[") && value.endsWith("]"))
      data[key] = value
        .slice(1, -1)
        .split(",")
        .map((part) => unquote(part.trim()))
        .filter(Boolean);
    else data[key] = unquote(value);
  }

  return { data, bodyStart: end + 1 };
};

const unquote = (value) => value.replace(/^["']|["']$/g, "").trim();

/* -------------------------------- 链接提取 -------------------------------- */

/** 去掉围栏代码块与行内代码，免得把示例里的假链接当真（搭建教程里就有） */
const stripCode = (text) =>
  text
    .replace(/^```[\s\S]*?^```/gm, (block) => block.replace(/[^\n]/g, " "))
    .replace(/`[^`\n]*`/g, (inline) => " ".repeat(inline.length));

const LINK_RE = /(!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g;
const WIKILINK_RE = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g;

const collectLinks = (body) => {
  const cleaned = stripCode(body);
  const links = [];

  LINK_RE.lastIndex = 0;
  let matched = LINK_RE.exec(cleaned);
  while (matched) {
    const [, isImage, , target] = matched;
    const line = cleaned.slice(0, matched.index).split("\n").length;
    links.push({ raw: target, line, image: isImage === "!" });
    matched = LINK_RE.exec(cleaned);
  }

  const wikilinks = [];
  WIKILINK_RE.lastIndex = 0;
  matched = WIKILINK_RE.exec(cleaned);
  while (matched) {
    wikilinks.push({ raw: matched[1], line: cleaned.slice(0, matched.index).split("\n").length });
    matched = WIKILINK_RE.exec(cleaned);
  }

  return { links, wikilinks };
};

const isExternal = (target) =>
  /^[a-z][a-z\d+\-.]*:/i.test(target) || target.startsWith("//") || target.startsWith("mailto:");

/** 站内链接 → 源文件路径（解析不到返回 null） */
const resolveTarget = (rawTarget, fromRel) => {
  const bare = rawTarget.split(/[?#]/)[0];
  if (!bare) return null;

  const posix = bare.replace(/\\/g, "/");
  const candidates = [];

  if (posix.startsWith("/")) {
    const base = posix.replace(/^\//, "");
    candidates.push(base, `${base}index.md`, base.replace(/\.md$/, ""), `${base.replace(/\/$/, "")}.md`);
  } else if (posix.startsWith(".")) {
    const dir = path.posix.dirname(fromRel);
    const joined = path.posix.join(dir, posix);
    candidates.push(joined, `${joined}index.md`, joined.replace(/\.md$/, ""), `${joined.replace(/\/$/, "")}.md`);
  } else {
    return null;
  }

  for (const candidate of candidates) {
    if (!candidate) continue;
    const full = path.join(SRC, candidate);
    if (fs.existsSync(full) && fs.statSync(full).isFile())
      return path.relative(SRC, full).replace(/\\/g, "/");
  }

  return null;
};

/* --------------------------------- 主流程 --------------------------------- */

const files = walk(SRC).map((full) => path.relative(SRC, full).replace(/\\/g, "/"));
const pages = [];

for (const rel of files) {
  const source = fs.readFileSync(path.join(SRC, rel), "utf8");
  const { data, bodyStart } = parseFrontmatter(source, rel);
  const bodyLines = source.split(/\r?\n/).slice(bodyStart);
  const body = bodyLines.join("\n");
  const { links, wikilinks } = collectLinks(body);
  const kind = KIND_OF(rel);

  pages.push({
    rel,
    kind,
    isContent: CONTENT_DIRS.some((dir) => rel.startsWith(`${dir}/`)),
    data,
    body,
    links,
    wikilinks,
    heading: /^#\s+(.+)$/m.exec(body)?.[1]?.trim() ?? "",
  });
}

const contentPages = pages.filter((page) => page.isContent);

const byFile = new Map(contentPages.map((page) => [page.rel, page]));
const inbound = new Map(contentPages.map((page) => [page.rel, new Set()]));
const outbound = new Map(contentPages.map((page) => [page.rel, new Set()]));

const broken = [];
const wikilinks = [];

for (const page of contentPages) {
  for (const link of page.links) {
    if (isExternal(link.raw) || link.raw.startsWith("#")) continue;

    const target = resolveTarget(link.raw, page.rel);
    if (!target) {
      broken.push({ from: page.rel, line: link.line, target: link.raw, image: link.image });
      continue;
    }
    if (link.image) continue;

    const targetPage = byFile.get(target);
    if (!targetPage || targetPage.rel === page.rel) continue;

    outbound.get(page.rel).add(target);
    inbound.get(target).add(page.rel);
  }

  for (const item of page.wikilinks) wikilinks.push({ from: page.rel, line: item.line, target: item.raw });
}

/* -------------------------------- 各类检查 -------------------------------- */

const orphans = contentPages.filter((page) => (inbound.get(page.rel)?.size ?? 0) === 0);
const deadEnds = contentPages.filter((page) => (outbound.get(page.rel)?.size ?? 0) === 0);

const tagUsage = new Map();
for (const page of contentPages) {
  const raw = page.data.tag ?? page.data.tags;
  const tags = Array.isArray(raw) ? raw : raw ? [raw] : [];
  for (const tag of tags) {
    const entry = tagUsage.get(tag) ?? { count: 0, files: [] };
    entry.count += 1;
    entry.files.push(page.rel);
    tagUsage.set(tag, entry);
  }
}

const caseClash = [];
const seenLower = new Map();
for (const tag of tagUsage.keys()) {
  const lower = tag.toLowerCase();
  if (seenLower.has(lower) && seenLower.get(lower) !== tag)
    caseClash.push(`${seenLower.get(lower)} / ${tag}`);
  else seenLower.set(lower, tag);
}

const typeLike = [...tagUsage.keys()].filter((tag) => TYPE_LIKE_TAGS.has(tag));
const thinTags = [...tagUsage.entries()].filter(([, entry]) => entry.count === 1).map(([tag]) => tag);

const today = new Date();
const future = [];
const frontmatterIssues = [];

for (const page of contentPages) {
  const missing = [];
  const requireList =
    page.kind === "随想" ? ["title", "date", "tag"] : ["title", "date", "category", "tag", "excerpt"];

  for (const key of requireList) {
    const value = page.data[key] ?? page.data[`${key}s`];
    if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0))
      missing.push(key);
  }
  if (missing.length) frontmatterIssues.push(`${page.rel} 缺 ${missing.join("、")}`);

  const rawDate = page.data.date;
  if (rawDate) {
    const parsed = new Date(String(rawDate));
    if (Number.isNaN(parsed.getTime())) frontmatterIssues.push(`${page.rel} 的 date 不是日期`);
    else if (parsed.getTime() > today.getTime() + 86400000)
      future.push(`${page.rel} 的 date 是 ${rawDate}（未来）`);
  }

  const filename = page.rel.split("/").pop();
  if (!/^[\w.\-]+\.md$/.test(filename)) frontmatterIssues.push(`${page.rel} 文件名不是 kebab 风格`);

  if (!page.heading && !page.data.excerpt)
    frontmatterIssues.push(`${page.rel} 既没有一级标题也没有 excerpt`);
}

const titles = new Map();
const dupTitles = [];
for (const page of contentPages) {
  const title = page.data.title ?? page.heading;
  if (!title) continue;
  if (titles.has(title)) dupTitles.push(`${title}：${titles.get(title)} / ${page.rel}`);
  else titles.set(title, page.rel);
}

/* --------------------------------- 输出 ---------------------------------- */

const report = {
  summary: {
    files: pages.length,
    content: contentPages.length,
    links: [...outbound.values()].reduce((sum, set) => sum + set.size, 0),
    broken: broken.length,
    orphans: orphans.length,
    deadEnds: deadEnds.length,
    tags: tagUsage.size,
    thinTags: thinTags.length,
  },
  broken,
  orphans: orphans.map((page) => page.rel),
  deadEnds: deadEnds.map((page) => page.rel),
  wikilinks,
  caseClash,
  typeLike,
  thinTags,
  frontmatterIssues: [...frontmatterIssues, ...future, ...dupTitles],
};

if (AS_JSON) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(
    bold(`\n笔记体检 · ${report.summary.content} 篇正文 / ${report.summary.links} 条站内链接`),
  );

  const section = (title, lines, level) => {
    if (!lines.length) return;
    console.log(`\n${level === "error" ? red(title) : yellow(title)}`);
    for (const line of lines) console.log(`  ${level === "error" ? red(line) : line}`);
  };

  section(
    `断链（${broken.length}）— 站内链接找不到文件`,
    broken.map((item) => `${item.from}:${item.line} → ${item.target}${item.image ? "（图片）" : ""}`),
    "error",
  );

  section(
    `Obsidian 式 [[wikilink]]（${wikilinks.length}）— VuePress 不解析，会原样输出`,
    wikilinks.map((item) => `${item.from}:${item.line} → [[${item.target}]]，改成 [标题](./${item.target}.md)`),
    "error",
  );

  section(
    `孤岛（${orphans.length}）— 没有任何入链`,
    orphans.map((page) => `${page.rel}（${page.kind}）← 在同主题长文里补一条「详见」`),
  );

  section(`零出链（${deadEnds.length}）— 没有链向任何正文页`, deadEnds.map((page) => page.rel));

  section(`大小写撞名标签（${caseClash.length}）`, caseClash, "error");
  section(
    `类型词混进 tag（${typeLike.length}）— 类型由目录决定，见 config.ts 的 blog.type`,
    typeLike.map((tag) => `#${tag}（${tagUsage.get(tag).count} 篇：${tagUsage.get(tag).files.slice(0, 3).join(", ")}）`),
  );
  section(`只用过一次的标签（${thinTags.length}）`, thinTags.map((tag) => `#${tag}`));

  section(
    `frontmatter（${report.frontmatterIssues.length}）`,
    report.frontmatterIssues,
  );

  if (!broken.length && !wikilinks.length && !caseClash.length)
    console.log(dim("\n关键指标通过：没有断链、没有 wikilink、标签没有撞名。\n"));
  else console.log("");
}

const hasError = broken.length > 0 || wikilinks.length > 0 || caseClash.length > 0;
const warnings =
  orphans.length + deadEnds.length + typeLike.length + thinTags.length + report.frontmatterIssues.length;

process.exit(hasError || (STRICT && warnings > 0) ? 1 : 0);
