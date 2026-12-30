import type { NavbarOptions } from "vuepress-theme-hope";

export const navbar: NavbarOptions = [
  { text: "首页", link: "/" },
  { text: "文章", link: "/article/" },
  // 原子笔记归档：范围由目录决定（见 config.ts 的 blog.type），
  // 不再靠 frontmatter 里的「原子笔记」标签
  { text: "原子笔记", link: "/atom/" },
  { text: "随想", link: "/thought/" },
  { text: "分类", link: "/category/" },
  { text: "标签", link: "/tag/" },
  { text: "时间轴", link: "/timeline/" },
  // 图谱与仪表盘是「工具」，收进二级菜单，正文类入口保持一排
  {
    text: "笔记室",
    children: [
      { text: "关系图", link: "/graph/" },
      { text: "仪表盘", link: "/dashboard/" },
    ],
  },
  { text: "关于", link: "/about/" },
];
