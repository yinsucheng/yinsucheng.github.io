import type { Markdown } from "vuepress/core";

/**
 * Obsidian Callout 语法支持（`> [!tip] 标题` / `> [!note]- 可折叠`）。
 *
 * 背景：Obsidian 写提示块用引用块加标记 `> [!type]`，主题（hint 容器）用 `::: type`。
 * 站点这边 `markdown.alert: true` 虽已开启，但那是 GFM 的
 * `> [!NOTE]`（输出 .markdown-alert，主题没有对应样式），
 * 且不含 Obsidian 的别名与 `-` / `+` 折叠标记。
 *
 * 做法：在 blockquote 规则之前插一条自己的块级规则，命中 `> [!type]` 时，
 * 把引用体去掉 `>` 前缀后交给 md.parse 正常解析，再套上主题 hint 容器的外壳
 * （div.hint-container.<type> + p.hint-container-title，与
 * @vuepress/plugin-markdown-hint 的输出结构一致，因此配色、图标、暗色全跟随主题）。
 * 结果：Obsidian 里写的 callout 原样发布，不必回头改成 `:::`。
 *
 * 因为规则注册在 blockquote 之前，Obsidian 小写写法与 GFM 大写写法都由本规则接管，
 * 输出统一到主题容器，不再出现「一处有样式一处没样式」。
 */

const CALLOUT_LINE = /^>\s*\[!([A-Za-z][\w-]*)\]([+-]?)[ \t]*(.*)$/;

/** Obsidian 的类型别名 → 主题 hint 容器的六个类型 */
const TYPE_MAP: Record<string, string> = {
  note: "note",
  example: "note",
  quote: "note",
  cite: "note",
  abstract: "info",
  summary: "info",
  tldr: "info",
  info: "info",
  todo: "info",
  tip: "tip",
  hint: "tip",
  success: "tip",
  check: "tip",
  done: "tip",
  important: "important",
  question: "important",
  faq: "important",
  help: "important",
  warning: "warning",
  caution: "warning",
  attention: "warning",
  failure: "caution",
  fail: "caution",
  missing: "caution",
  danger: "caution",
  error: "caution",
  bug: "caution",
};

/** 未写标题时的默认标题 */
const TITLE_MAP: Record<string, string> = {
  note: "笔记",
  info: "信息",
  tip: "提示",
  important: "重要",
  warning: "警告",
  caution: "注意",
};

const escapeHtml = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

interface CalloutMeta {
  type: string;
  titleHtml: string;
  /** 用 <details> 渲染（Obsidian 的 `-` / `+`） */
  collapsible: boolean;
  /** 折叠时默认是否展开（`+` 展开，`-` 收起） */
  open: boolean;
}

/** 块规则用到的 state 最小面，避免绑死某个 markdown-it 版本的类型别名 */
interface CalloutToken {
  markup: string;
  meta: CalloutMeta;
  level: number;
}

interface CalloutState {
  src: string;
  line: number;
  bMarks: number[];
  eMarks: number[];
  tShift: number[];
  env: Record<string, unknown>;
  tokens: unknown[];
  md: {
    parse: (source: string, env: Record<string, unknown>) => { level: number }[];
    renderInline: (source: string, env: Record<string, unknown>) => string;
  };
  push: (type: string, tag: string, nesting: number) => CalloutToken;
}

export const obsidianCalloutsPlugin =
  (options: { defaultType?: string } = {}): ((md: Markdown) => void) =>
  (md: Markdown): void => {
    const fallbackType = options.defaultType ?? "note";

    const lineText = (state: CalloutState, index: number): string =>
      state.src.slice(
        state.bMarks[index] + state.tShift[index],
        state.eMarks[index],
      );

    const rule = (
      state: CalloutState,
      startLine: number,
      endLine: number,
      silent: boolean,
    ): boolean => {
      const matched = CALLOUT_LINE.exec(lineText(state, startLine));
      if (!matched) return false;
      // 作为引用块的终止条件：只回答「这是不是 callout」，不产生 token
      if (silent) return true;

      const [, rawType, foldMark, rawTitle] = matched;
      const type = TYPE_MAP[rawType.toLowerCase()] ?? fallbackType;
      const collapsible = foldMark === "-" || foldMark === "+";

      // 引用体：只有以 `>` 开头的行才算 callout 内部。
      // 空行（不带 `>`）结束 callout——这点必须严格：
      // 一旦把「空行 + 后面还有 `>`」也当内部，紧邻其后的另一个引用块会被卷进来，
      // 而嵌套解析又会把同一段内容再产出一次 token，表现为正文重复。
      const body: string[] = [];
      let nextLine = startLine;

      while (nextLine < endLine) {
        const text = lineText(state, nextLine);
        if (!/^\s*>/.test(text)) break;
        body.push(text.replace(/^\s*>\s?/, ""));
        nextLine += 1;
      }

      state.line = nextLine;

      // 首行是标记行，正文从第二行起
      body.shift();

      const titleSource = rawTitle?.trim() || TITLE_MAP[type] || rawType;
      const meta: CalloutMeta = {
        type,
        titleHtml: state.md.renderInline(escapeHtml(titleSource), state.env),
        collapsible,
        open: foldMark === "+",
      };

      const open = state.push("obsidian_callout_open", "", 1);
      open.markup = `> [!${rawType}]`;
      open.meta = meta;

      // 正文按普通 Markdown 解析（列表、代码块、表格都能放进 callout）
      for (const token of state.md.parse(body.join("\n"), state.env)) {
        token.level += 1;
        state.tokens.push(token);
      }

      const close = state.push("obsidian_callout_close", "", -1);
      close.markup = `> [!${rawType}]`;
      close.meta = meta;

      return true;
    };

    md.block.ruler.before(
      "blockquote",
      "obsidianCallout",
      // 规则只用到上面声明的那几个字段，注册处按 ruler 的签名转型
      rule as unknown as Parameters<typeof md.block.ruler.before>[2],
      { alt: ["paragraph", "reference", "blockquote", "list"] },
    );

    const renderOpen = (tokens: CalloutToken[], index: number): string => {
      const { type, titleHtml, collapsible, open } = tokens[index].meta;

      // 折叠版严格照主题 details 容器的写法（class 里只有 details、标题不放
      // hint-container-title）：主题给 .hint-container.details summary:before
      // 配了折叠箭头，又给 .hint-container.<type> > .hint-container-title:before
      // 配了类型图标，两者落到同一个伪元素上会互相盖掉。类型只留在 data-type 上。
      return collapsible
        ? `<details class="hint-container details" data-type="${type}"${open ? " open" : ""}><summary>${titleHtml}</summary>\n`
        : `<div class="hint-container ${type}">\n<p class="hint-container-title">${titleHtml}</p>\n`;
    };

    const renderClose = (tokens: CalloutToken[], index: number): string =>
      tokens[index].meta.collapsible ? "</details>\n" : "</div>\n";

    md.renderer.rules.obsidian_callout_open =
      renderOpen as unknown as typeof md.renderer.rules.obsidian_callout_open;
    md.renderer.rules.obsidian_callout_close =
      renderClose as unknown as typeof md.renderer.rules.obsidian_callout_close;
  };
