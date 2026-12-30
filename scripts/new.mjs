#!/usr/bin/env node
/**
 * 新建笔记脚手架（Obsidian Templater 的零依赖版）。
 *
 *   npm run new -- note css-containment "CSS 包含块"
 *   npm run new -- post  2026-review
 *   npm run new -- thought 周末想到的事
 *
 * 三类对应三个目录与三套骨架（src/.vuepress/templates/）：
 *   note   → src/notes/     原子笔记：一个概念一张卡片，靠链接串起来
 *   post   → src/posts/     长文 / MOC：统摄若干原子笔记
 *   thought→ src/thoughts/  随想：文件名带日期，等于日记流水
 *
 * 存在的意义只有一个：让「开写」的成本低于「先想清楚放哪儿」。
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const TEMPLATE_DIR = path.join(ROOT, "src", ".vuepress", "templates");

const KINDS = {
  note: { dir: "notes", label: "原子笔记", datedFilename: false },
  post: { dir: "posts", label: "长文 / MOC", datedFilename: false },
  thought: { dir: "thoughts", label: "随想", datedFilename: true },
};

const [kind, slugFromArg, ...titleParts] = process.argv.slice(2);

const fail = (message) => {
  console.error(`\n\u001b[31m${message}\u001b[0m\n`);
  console.error(
    [
      "用法：npm run new -- <note|post|thought> <文件名> [标题]",
      "例如：npm run new -- note css-containment \"CSS 包含块\"",
      "",
    ].join("\n"),
  );
  process.exit(1);
};

if (!kind || !KINDS[kind])
  fail(`未知类型「${kind ?? "(空)"}」，可选：${Object.keys(KINDS).join(" / ")}`);

const slug = (slugFromArg ?? "").trim();
if (!slug) fail("缺少文件名。");
if (!/^[a-z0-9][a-z0-9-]*$/.test(slug))
  fail(`文件名「${slug}」要用 kebab 风格：小写字母、数字与连字符（URL 里也好看）。`);

const today = new Date();
const date = `${today.getFullYear()}-${`${today.getMonth() + 1}`.padStart(2, "0")}-${`${today.getDate()}`.padStart(2, "0")}`;
const title = titleParts.join(" ").trim() || slug;

const config = KINDS[kind];
const filename = config.datedFilename ? `${date}-${slug}.md` : `${slug}.md`;
const target = path.join(ROOT, "src", config.dir, filename);
const template = path.join(TEMPLATE_DIR, `${kind}.md`);

if (!fs.existsSync(template)) fail(`模板缺失：src/.vuepress/templates/${kind}.md`);
if (fs.existsSync(target)) fail(`已存在：src/${config.dir}/${filename}`);

const content = fs
  .readFileSync(template, "utf8")
  .replaceAll("{{title}}", title)
  .replaceAll("{{date}}", date)
  .replaceAll("{{slug}}", slug);

fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, content, "utf8");

const route = `/${config.dir}/${filename.replace(/\.md$/, ".html")}`;

console.log(`\n已创建（${config.label}）：src/${config.dir}/${filename}`);
console.log(`标题：${title} · 日期：${date}`);
console.log(`\n下一步：
  1. 写正文（note 记得留「一句话」小节，将来能被长文 @include 复用）
  2. 顺手补一条出链：同主题的原子笔记，或统摄它的长文
  3. npm run dev 预览：http://localhost:8080${route}
  4. 提交前 npm run vault:check 体检
\n`);
