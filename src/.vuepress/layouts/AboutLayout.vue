<script lang="ts" setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import { withBase } from "vuepress/client";
import { Layout as ParentLayout } from "@theme-hope/layouts/base/index.js";
import { providePageContext } from "./pageContext.js";

providePageContext();

/* ------------------------------ 数据 ------------------------------ */

interface Pill {
  text: string;
  tone?: "green" | "rose" | "purple" | "amber";
}

const SKILL_GROUPS: { label: string; pills: Pill[] }[] = [
  {
    label: "前端",
    pills: [
      { text: "Vue 3", tone: "green" },
      { text: "React", tone: "green" },
      { text: "TypeScript", tone: "green" },
      { text: "Vite" },
      { text: "CSS Grid / Flex" },
      { text: "组件库搭建", tone: "rose" },
      { text: "前端性能优化", tone: "rose" },
      { text: "Figma 交付", tone: "amber" },
      { text: "CSP / XSS 防范", tone: "purple" },
    ],
  },
  {
    label: "后端与工程",
    pills: [
      { text: "Java", tone: "green" },
      { text: "Spring Boot", tone: "green" },
      { text: "Spring Security", tone: "green" },
      { text: "JWT / SSO / SAML" },
      { text: "SQL 调优" },
      { text: "Nginx" },
      { text: "Docker / K8s", tone: "amber" },
      { text: "Jenkins", tone: "amber" },
    ],
  },
  {
    label: "安全与合规",
    pills: [
      { text: "网关鉴权", tone: "rose" },
      { text: "数据权限", tone: "rose" },
      { text: "配置加密（Jasypt）", tone: "purple" },
      { text: "证书与 TLS", tone: "amber" },
      { text: "ELK 日志审计" },
    ],
  },
];

const EXPERIENCE = [
  {
    range: "2023 — 至今",
    role: "前端开发工程师",
    org: "某互联网公司 · 合肥",
    current: true,
    lines: [
      "负责企业内部平台的前端，主导权限、菜单与审批流的核心模块，服务 20 多个业务系统。",
      "把组件库和设计规范做了收敛，样式仓库从 8 个合到 1 个，页面交付周期缩短约三分之一。",
      "首屏由 3.2s 压到 1.1s：路由懒加载、资源分包、图片解码按需加载。",
    ],
  },
  {
    range: "2020 — 2023",
    role: "前端 / 全栈开发",
    org: "某软件公司 · 合肥",
    lines: [
      "参与电信网关类项目，前端界面之外也兼一部分后端接口，接口联调不再卡着等。",
      "梳理网关代理链路：路由重复定义、Host/SNI 固定、自签证书，线上 502 与缓存异常都收口在这里。",
      "统一鉴权落地，把用户产品与系统内部调用拆成两条路，堵住用 Senior 同事口查生产库的口子。",
    ],
  },
  {
    range: "2018 — 2020",
    role: "初级前端工程师",
    org: "某科技公司 · 合肥",
    lines: [
      "从后台管理系统起步，写表格、写表单、接「再加一个字段」的需求。",
      "这两年学会的事：先想清楚业务怎么用，再动手写。",
    ],
  },
];

const PROJECTS = [
  {
    no: "01",
    name: "企业权限中台 · 前端",
    years: "2023 — 2025",
    desc: "把角色、菜单、数据权限做成可视化配置，业务方自助即可，不必每个需求都排队。覆盖 20+ 系统，配置全程可审计。",
    tech: ["Vue 3", "TypeScript", "数据权限", "组件库"],
  },
  {
    no: "02",
    name: "GIS 网关代理与证书治理",
    years: "2022 — 2023",
    desc: "解决地图服务的跨域与证书校验：路由重复定义、Host 与 SNI 固定、自签证书，顺带把 502 / 304 的排查路径写成文档留给同事。",
    tech: ["Nginx", "TLS", "keytool", "iptables"],
  },
  {
    no: "03",
    name: "个人站「书不尽言」",
    years: "2026",
    desc: "文章列表与随想两块，依托 VuePress 与 vuepress-theme-hope，定制成极简冷调的文稿风。把写作的门槛压到「打开一个文件就能写」。",
    tech: ["VuePress 2", "vuepress-theme-hope", "自定义布局"],
  },
];

const STATS = [
  { num: "7 年", label: "从业时间" },
  { num: "20+", label: "参与项目" },
  { num: "12 篇", label: "公开文章" },
];

const CONTACTS = [
  { icon: "mail", label: "EMAIL", value: "yinsucheng@qq.com" },
  { icon: "github", label: "GITHUB", value: "github.com/yinsucheng" },
  { icon: "chat", label: "WECHAT", value: "与邮箱相同" },
  { icon: "pin", label: "LOCATION", value: "合肥 · 安徽省" },
];

const SECTIONS = [
  { id: "ab-about", text: "关于" },
  { id: "ab-skills", text: "技能" },
  { id: "ab-exp", text: "经历" },
  { id: "ab-proj", text: "项目" },
  { id: "ab-self", text: "自述" },
  { id: "ab-contact", text: "联系" },
];

/* ------------------------------ 交互 ------------------------------ */

const activeSection = ref("ab-about");
const toastText = ref("");
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let observer: IntersectionObserver | null = null;

const showToast = (text: string): void => {
  toastText.value = text;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastText.value = "";
  }, 1800);
};

const copyText = async (text: string): Promise<void> => {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  showToast("已复制");
};

onMounted(() => {
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) activeSection.value = entry.target.id;
    },
    { rootMargin: "-25% 0px -65% 0px" },
  );
  for (const section of SECTIONS) {
    const el = document.getElementById(section.id);
    if (el) observer.observe(el);
  }
});

onBeforeUnmount(() => {
  observer?.disconnect();
  if (toastTimer) clearTimeout(toastTimer);
});
</script>

<template>
  <ParentLayout>
    <div class="ab-layout">
      <!-- 左侧目录 -->
      <aside class="ab-toc" aria-label="页面目录">
        <p class="ab-toc-title">目录</p>
        <a
          v-for="section in SECTIONS"
          :key="section.id"
          :href="`#${section.id}`"
          class="ab-toc-link"
          :class="{ active: activeSection === section.id }"
        >
          {{ section.text }}
        </a>
        <p class="ab-toc-updated">最后更新<br>2026.12.25</p>
      </aside>

      <main class="ab-main">
        <!-- 关于 -->
        <section id="ab-about" class="ab-hero">
          <img class="ab-avatar" :src="withBase('/logo.png')" alt="书言">
          <div class="ab-hero-body">
            <div class="ab-name-row">
              <h1 class="ab-name">书言</h1>
              <span class="ab-name-divider" aria-hidden="true"></span>
              <span class="ab-role">前端开发工程师 · 全栈背景</span>
            </div>

            <p class="ab-lede">
              做企业级系统的前端，也顺手把后端的活接一部分。习惯把界面做得<strong>简单</strong>一点，动手之前先<strong>把逻辑想清楚</strong>。
            </p>
            <p class="ab-lede">
              接需求时不急着写代码，会先确认清楚，<strong>不给后面留坑</strong>。
            </p>

            <p class="ab-presence">
              <span class="ab-dot" aria-hidden="true"></span>
              坐标合肥 · 下班后回消息较快 · 老家安庆 · 不爱闲聊，技术相关随时来
            </p>

            <div class="ab-actions">
              <button class="ab-btn ab-btn-solid" type="button" @click="showToast('简历整理中，敬请期待')">
                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                  <path d="M12 4v10m0 0-4-4m4 4 4-4M5 19h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                下载简历 PDF
              </button>
              <button class="ab-btn" type="button" @click="copyText('yinsucheng@qq.com')">
                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                  <path d="M4 6h16v12H4z" fill="none" stroke="currentColor" stroke-width="2" />
                  <path d="m4 7 8 6 8-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                复制邮箱
              </button>
            </div>
          </div>
        </section>

        <!-- 01 技能 -->
        <section id="ab-skills" class="ab-sec">
          <div class="ab-sec-head">
            <span class="ab-sec-no">01</span>
            <h2>技能</h2>
            <span class="ab-sec-hint">按使用频率排序，不是熟练度</span>
          </div>

          <div v-for="group in SKILL_GROUPS" :key="group.label" class="ab-group">
            <p class="ab-group-label">{{ group.label }}</p>
            <div class="ab-pills">
              <span
                v-for="pill in group.pills"
                :key="pill.text"
                class="ab-pill"
                :class="pill.tone ? `is-${pill.tone}` : ''"
              >
                {{ pill.text }}
              </span>
            </div>
          </div>
        </section>

        <!-- 02 经历 -->
        <section id="ab-exp" class="ab-sec">
          <div class="ab-sec-head">
            <span class="ab-sec-no">02</span>
            <h2>经历</h2>
            <span class="ab-sec-hint">以下为示例内容，可直接替换</span>
          </div>

          <div class="ab-timeline">
            <div
              v-for="item in EXPERIENCE"
              :key="item.range"
              class="ab-tl-item"
              :class="{ 'is-current': item.current }"
            >
              <p class="ab-tl-range">{{ item.range }}</p>
              <p class="ab-tl-title">
                <strong>{{ item.role }}</strong>
                <span>{{ item.org }}</span>
              </p>
              <p v-for="line in item.lines" :key="line" class="ab-tl-line">
                {{ line }}
              </p>
            </div>
          </div>
        </section>

        <!-- 03 项目 -->
        <section id="ab-proj" class="ab-sec">
          <div class="ab-sec-head">
            <span class="ab-sec-no">03</span>
            <h2>项目</h2>
            <span class="ab-sec-hint">挑三个有代表性的</span>
          </div>

          <div v-for="project in PROJECTS" :key="project.no" class="ab-proj">
            <p class="ab-proj-head">
              <span class="ab-proj-no">{{ project.no }}</span>
              <strong>{{ project.name }}</strong>
              <span class="ab-proj-years">{{ project.years }}</span>
            </p>
            <p class="ab-proj-desc">{{ project.desc }}</p>
            <div class="ab-proj-tech">
              <span v-for="tech in project.tech" :key="tech" class="ab-tech">
                {{ tech }}
              </span>
            </div>
          </div>
        </section>

        <!-- 04 一点自述 -->
        <section id="ab-self" class="ab-sec">
          <div class="ab-sec-head">
            <span class="ab-sec-no">04</span>
            <h2>一点自述</h2>
            <span class="ab-sec-hint">不是简历上的那种话</span>
          </div>

          <div class="ab-stats">
            <div v-for="stat in STATS" :key="stat.label" class="ab-stat">
              <span class="ab-stat-num">{{ stat.num }}</span>
              <span class="ab-stat-label">{{ stat.label }}</span>
            </div>
          </div>

          <p class="ab-self-p">
                性格随和，偏安静。社交场合话不多，但该说的会说，不太会来事儿，更愿意把精力放在事情本身。
          </p>
          <p class="ab-self-p">
            做事信一句话：<strong>先把事情做完，再谈做好</strong>。上线前的架构都不叫架构，定下来的规范别轻易改。<strong>踩过的坑写成笔记</strong>，因为下次掉进同一个坑的概率，比三个月后的自己再踩一次还高。
          </p>
          <p class="ab-self-p">
            业余时间：追剧、做饭、打游戏，偶尔去公园走走。不抽烟不喝酒，作息还算规律。
          </p>
          <p class="ab-self-p">
            写作是为了<strong><u>写下来的，才算数</u></strong>。
          </p>
        </section>

        <!-- 05 联系 -->
        <section id="ab-contact" class="ab-sec">
          <div class="ab-sec-head">
            <span class="ab-sec-no">05</span>
            <h2>联系</h2>
            <span class="ab-sec-hint">点击可复制</span>
          </div>

          <div class="ab-contact-grid">
            <button
              v-for="contact in CONTACTS"
              :key="contact.label"
              class="ab-contact"
              type="button"
              @click="copyText(contact.value)"
            >
              <svg v-if="contact.icon === 'mail'" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <path d="M4 6h16v12H4z" fill="none" stroke="currentColor" stroke-width="1.8" />
                <path d="m4 7 8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
              <svg v-else-if="contact.icon === 'github'" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12 12 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
              <svg v-else-if="contact.icon === 'chat'" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <path d="M21 12a8 8 0 0 1-8 8c-1.2 0-2.4-.2-3.4-.7L4 21l1.7-5.1A8 8 0 1 1 21 12Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
              </svg>
              <svg v-else viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <path d="M12 21s-7-5.6-7-11a7 7 0 1 1 14 0c0 5.4-7 11-7 11Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
                <circle cx="12" cy="10" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8" />
              </svg>
              <span class="ab-contact-body">
                <span class="ab-contact-label">{{ contact.label }}</span>
                <span class="ab-contact-value">{{ contact.value }}</span>
              </span>
            </button>
          </div>
        </section>
      </main>
    </div>

    <!-- 复制提示 -->
    <Transition name="ab-fade">
      <div v-if="toastText" class="ab-toast" role="status">{{ toastText }}</div>
    </Transition>
  </ParentLayout>
</template>

<style lang="scss" scoped>
$serif: var(--font-serif);
$mono: var(--font-mono);

.ab-layout {
  /* 宽度取自全站统一外壳（见 styles/index.scss）：上限 --shell-w、
     左右留白 --shell-pad 随视口自适应，与其他页面对齐同一条边缘 */
  box-sizing: border-box;
  display: flex;
  gap: 3rem;
  width: 100%;
  max-width: var(--shell-w);
  margin: 0 auto;
  padding-block: calc(var(--navbar-height, 3.5rem) + 2.4rem) 4rem;
  padding-inline: var(--shell-pad);
}

/* ---------------- 左侧目录 ---------------- */

.ab-toc {
  position: sticky;
  top: calc(var(--navbar-height, 3.5rem) + 2rem);
  flex: none;
  align-self: flex-start;
  width: 9rem;
  font-size: 0.84rem;
}

.ab-toc-title {
  margin: 0 0 0.7rem;
  font-size: 0.76rem;
  letter-spacing: 0.14em;
  opacity: 0.45;
}

.ab-toc-link {
  display: block;
  padding: 0.28rem 0;
  color: var(--vp-c-text);
  opacity: 0.65;
  transition: color 0.25s ease, opacity 0.25s ease;

  &:hover {
    color: var(--vp-c-accent);
    opacity: 1;
  }

  &.active {
    color: var(--vp-c-accent);
    font-weight: 600;
    opacity: 1;
  }
}

.ab-toc-updated {
  margin: 1.6rem 0 0;
  font-family: $mono;
  font-size: 0.72rem;
  line-height: 1.7;
  opacity: 0.4;
}

/* ---------------- 主体 ---------------- */

.ab-main {
  flex: 1;
  min-width: 0;
}

.ab-hero {
  display: flex;
  gap: 1.4rem;
}

.ab-avatar {
  flex: none;
  width: 84px;
  height: 84px;
  border-radius: 50%;
  object-fit: cover;
}

// scoped 只给末级选择器加哈希，祖先用原生属性选择器即可穿透
html[data-theme="dark"] .ab-avatar {
  filter: invert(1);
}

.ab-name-row {
  display: flex;
  align-items: center;
  gap: 0.9rem;
}

.ab-name {
  margin: 0;
  padding: 0;
  border: none;
  font-family: $serif;
  font-size: 1.9rem;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: 0.04em;
}

.ab-name-divider {
  width: 1px;
  height: 1.7rem;
  background: var(--vp-c-border);
}

.ab-role {
  font-size: 0.9rem;
  opacity: 0.6;
}

.ab-lede {
  max-width: 36rem;
  margin: 0.8rem 0 0;
  font-size: 0.95rem;
  line-height: 1.95;
  opacity: 0.82;

  strong {
    opacity: 1;
  }
}

.ab-hero-body > .ab-lede:first-of-type {
  margin-top: 1.1rem;
}

.ab-presence {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin: 1rem 0 0;
  font-size: 0.83rem;
  opacity: 0.6;
}

.ab-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #3f8f6f;
}

.ab-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
  margin-top: 1.3rem;
}

.ab-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 1.15rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 8px;
  background: transparent;
  color: var(--vp-c-text);
  font-size: 0.86rem;
  cursor: pointer;
  transition: all 0.25s ease;

  &:hover {
    border-color: var(--vp-c-accent);
    color: var(--vp-c-accent);
  }
}

.ab-btn-solid {
  background: var(--vp-c-accent-bg);
  border-color: var(--vp-c-accent-bg);
  color: #fff;

  &:hover {
    color: #fff;
    opacity: 0.88;
  }
}

/* ---------------- 区块 ---------------- */

.ab-sec {
  margin-top: 2.6rem;
  padding-top: 2.2rem;
  border-top: 1px solid var(--vp-c-border);
}

.ab-sec-head {
  display: flex;
  align-items: baseline;
  gap: 0.9rem;
  margin-bottom: 1.4rem;

  h2 {
    margin: 0;
    padding: 0;
    border: none;
    font-family: $serif;
    font-size: 1.25rem;
    font-weight: 700;
    letter-spacing: 0.04em;
  }
}

.ab-sec-no {
  font-family: $mono;
  font-size: 0.76rem;
  color: var(--vp-c-accent);
  opacity: 0.75;
}

.ab-sec-hint {
  margin-left: auto;
  font-size: 0.76rem;
  opacity: 0.45;
}

/* 技能 */

.ab-group {
  margin-bottom: 1.1rem;
}

.ab-group-label {
  margin: 0 0 0.6rem;
  font-size: 0.82rem;
  opacity: 0.55;
}

.ab-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.ab-pill {
  padding: 0.3rem 0.8rem;
  border-radius: 6px;
  background: color-mix(in srgb, var(--vp-c-text) 7%, transparent);
  font-size: 0.83rem;

  &.is-green {
    background: rgba(63, 143, 111, 0.12);
    color: #357a5e;
  }

  &.is-rose {
    background: rgba(192, 91, 121, 0.12);
    color: #ab4f6c;
  }

  &.is-purple {
    background: rgba(122, 111, 208, 0.13);
    color: #655ab8;
  }

  &.is-amber {
    background: rgba(201, 151, 31, 0.14);
    color: #94731c;
  }
}

html[data-theme="dark"] {
  .ab-pill {
    &.is-green { color: #6fbf9c; }
    &.is-rose { color: #e59ab0; }
    &.is-purple { color: #a79df0; }
    &.is-amber { color: #d8b25e; }
  }
}

/* 经历 */

.ab-timeline {
  padding-left: 1.4rem;
  border-left: 1px solid var(--vp-c-border);
}

.ab-tl-item {
  position: relative;
  margin-bottom: 1.7rem;

  &::before {
    position: absolute;
    top: 0.4rem;
    left: -1.83rem;
    width: 8px;
    height: 8px;
    border: 1px solid var(--vp-c-accent);
    border-radius: 50%;
    background: var(--vp-c-bg);
    content: "";
  }

  &.is-current::before {
    background: var(--vp-c-accent);
  }
}

.ab-tl-range {
  margin: 0;
  font-family: $mono;
  font-size: 0.76rem;
  opacity: 0.5;
}

.ab-tl-title {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.6rem;
  margin: 0.35rem 0 0;

  strong {
    font-size: 0.98rem;
    font-weight: 600;
  }

  span {
    font-size: 0.83rem;
    opacity: 0.55;
  }
}

.ab-tl-line {
  max-width: 38rem;
  margin: 0.4rem 0 0;
  font-size: 0.88rem;
  line-height: 1.85;
  opacity: 0.75;
}

/* 项目 */

.ab-proj {
  margin-bottom: 1.6rem;
}

.ab-proj-head {
  display: flex;
  align-items: baseline;
  gap: 0.7rem;
  margin: 0;

  strong {
    font-size: 0.98rem;
    font-weight: 600;
  }
}

.ab-proj-no {
  font-family: $mono;
  font-size: 0.76rem;
  color: var(--vp-c-accent);
  opacity: 0.75;
}

.ab-proj-years {
  margin-left: auto;
  font-family: $mono;
  font-size: 0.76rem;
  opacity: 0.5;
}

.ab-proj-desc {
  max-width: 38rem;
  margin: 0.4rem 0 0;
  font-size: 0.88rem;
  line-height: 1.85;
  opacity: 0.75;
}

.ab-proj-tech {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-top: 0.6rem;
}

.ab-tech {
  padding: 0.14rem 0.55rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 4px;
  font-family: $mono;
  font-size: 0.74rem;
  opacity: 0.7;
}

/* 自述 */

.ab-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.8rem;
  margin-bottom: 1.3rem;
}

.ab-stat {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 1rem 1.1rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 8px;
  background: var(--vp-c-bg-alt);
}

.ab-stat-num {
  color: var(--vp-c-accent);
  font-size: 1.35rem;
  font-weight: 600;
}

.ab-stat-label {
  font-size: 0.78rem;
  opacity: 0.55;
}

.ab-self-p {
  max-width: 38rem;
  margin: 0 0 0.9rem;
  font-size: 0.9rem;
  line-height: 1.95;
  opacity: 0.8;

  strong {
    opacity: 1;
  }

  u {
    text-decoration-thickness: 1px;
    text-underline-offset: 3px;
  }
}

/* 联系 */

.ab-contact-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.8rem;
}

.ab-contact {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 0.95rem 1.05rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 8px;
  background: transparent;
  color: var(--vp-c-text);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.25s ease;

  svg {
    flex: none;
    opacity: 0.5;
  }

  &:hover {
    border-color: var(--vp-c-accent);
  }
}

.ab-contact-body {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.ab-contact-label {
  font-family: $mono;
  font-size: 0.68rem;
  letter-spacing: 0.14em;
  opacity: 0.45;
}

.ab-contact-value {
  font-size: 0.9rem;
  overflow-wrap: anywhere;
}

/* 浮动元素 */

.ab-toast {
  position: fixed;
  bottom: 2rem;
  left: 50%;
  z-index: 200;
  padding: 0.5rem 1.15rem;
  border-radius: 999px;
  background: #1b1e22;
  color: #fdfdfc;
  font-size: 0.8rem;
  transform: translateX(-50%);
}

.ab-fade-enter-active,
.ab-fade-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}

.ab-fade-enter-from,
.ab-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, 8px);
}

/* ---------------- 响应式 ---------------- */

@media (max-width: 1023px) {
  .ab-layout {
    /* 左右留白继续由 --shell-pad 负责，这里只收纵向 */
    padding-block: calc(var(--navbar-height, 3.5rem) + 1.4rem) 3rem;
  }

  .ab-toc {
    display: none;
  }
}

@media (max-width: 559px) {
  .ab-hero {
    flex-direction: column;
    gap: 1rem;
  }

  .ab-name-row {
    flex-wrap: wrap;
    gap: 0.6rem;
  }

  .ab-contact-grid {
    grid-template-columns: 1fr;
  }
}
</style>
