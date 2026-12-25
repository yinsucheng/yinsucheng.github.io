import type { NavbarOptions } from "vuepress-theme-hope";

export const navbar: NavbarOptions = [
  { text: "首页", link: "/" },
  {
    text: "文章",
    children: [
      { text: "全部文章", link: "/article/" },
      { text: "技术文章", link: "/category/技术/" },
      { text: "原子笔记", link: "/category/原子笔记/" },
      { text: "随想", link: "/category/随想/" },
    ],
  },
  {
    text: "笔记",
    link: "/category/原子笔记/",
    icon: "note",
  },
  {
    text: "随想",
    link: "/category/随想/",
    icon: "write",
  },
  { text: "分类", link: "/category/" },
  { text: "标签", link: "/tag/" },
  { text: "时间轴", link: "/timeline/" },
  { text: "关于", link: "/about/" },
];
