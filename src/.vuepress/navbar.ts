import type { NavbarOptions } from "vuepress-theme-hope";

import { atomUrl } from "./site.js";

export const navbar: NavbarOptions = [
  { text: "首页", link: "/" },
  { text: "文章", link: "/article/" },
  { text: "摄影", link: "/category/%E6%91%84%E5%BD%B1/" },
  { text: "随想", link: "/thought/" },
  { text: "分类", link: "/category/" },
  { text: "标签", link: "/tag/" },
  { text: "时间轴", link: "/timeline/" },
  { text: "关于", link: "/about/" },
  // 必须是完整 URL：写成 /atom.xml 会被 vuepress 当作站内页面补成 .html（见 site.ts）
  { text: "RSS", icon: "rss", link: atomUrl },
];
