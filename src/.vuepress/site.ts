/**
 * 站点常量：只放需要在多个配置文件间共享、且必须与部署域名保持一致的值。
 *
 * 目前只有 HOSTNAME 一项，但它同时被三方使用：
 *   - config.ts  → 主题 hostname（SEO / sitemap / feed 的绝对地址）
 *   - navbar.ts  → RSS 链接必须写成完整 URL，原因见下方 NAV 说明
 *   - feed       → 生成 atom.xml 里 <link> 的绝对地址
 *
 * 绑定自定义域名时只改这里。
 */

/** 末尾必须带斜杠：主题与 feed 插件的拼接都按「目录」语义处理 */
export const HOSTNAME = "https://yinsucheng.github.io/";

/**
 * 静态文件（非页面）在导航栏里的链接必须写成完整 URL。
 *
 * 原因：vuepress 的 isLinkExternal 判定为
 *   isLinkWithProtocol(link) || (link.startsWith("/") && !link.startsWith(base) && ...)
 * 而站点 base 就是 "/"，所以 "/atom.xml" 这类以 / 开头的地址一律被判成「站内页面」，
 * 随后 inferRoutePath() 会补上 .html 后缀，渲染成 href="/atom.xml.html" → 404。
 * 只有带协议的地址才会走 isLinkWithProtocol 分支，被渲染成普通 <a>。
 *
 * 本地 dev 想验证 feed 内容，直接开 http://localhost:8080/atom.xml 即可，
 * 不必依赖导航栏那一项。
 */
export const atomUrl = `${HOSTNAME}atom.xml`;
