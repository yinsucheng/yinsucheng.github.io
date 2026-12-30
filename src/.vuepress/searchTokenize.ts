/**
 * 中文检索分词（给 slimsearch 的 indexOptions.tokenize 用）。
 *
 * 为什么需要：SlimSearch 默认按「非 word 字符」切词，一整句中文会变成一个超长
 * token，于是搜「居中」搜不到「……居中对齐完全指南……」这种命中；而搜索引擎
 * 常用的中文方案（分词库 / 词典）要么加依赖要么加构建时间。
 *
 * 这里用零依赖的「单字 + 相邻二字」：单字保证不漏，二字词组（"居中"、"盒模型"）
 * 覆盖绝大多数真实查询长度。索引体积会大一些，但索引本来就在 worker 里按需加载，
 * 几十篇的量完全无感。
 */

const CJK_RUN = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+/g;
const LATIN = /[a-z0-9][a-z0-9+#._-]*/g;

export const cjkTokenize = (text: string): string[] => {
  const normalized = text.toLowerCase();
  const terms: string[] = [];

  // 西文按整词（CSS、grid、auto-fit 这类要保持完整）
  terms.push(...(normalized.match(LATIN) ?? []));

  for (const run of normalized.match(CJK_RUN) ?? []) {
    const chars = [...run];
    terms.push(...chars);
    for (let index = 0; index + 1 < chars.length; index += 1)
      terms.push(`${chars[index]}${chars[index + 1]}`);
  }

  return terms;
};
