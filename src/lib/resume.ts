import { defaults, readSettings } from "./photo";
export const fields = {
  name: "姓名",
  title: "求职意向",
  phone: "手机号码",
  email: "电子邮箱",
  location: "所在城市",
  website: "个人主页",
};

export type Entry = {
  title: string;
  subtitle: string;
  date: string;
  text: string;
  visible: boolean;
};
export type Section = {
  kind: string;
  label: string;
  enabled: boolean;
  items: Entry[];
};
export const emptyItem: Entry = {
  title: "",
  subtitle: "",
  date: "",
  text: "",
  visible: true,
};
export const labels: Record<string, string> = {
  experience: "工作经历",
  projects: "项目经历",
  education: "教育背景",
  skills: "专业技能",
  selfEvaluation: "个人总结",
};

export const sample = {
  version: 1,
  title: "张岚的简历",
  basic: {
    name: "张岚",
    title: "高级前端工程师",
    phone: "138 0000 0000",
    email: "zhanglan@example.com",
    location: "上海",
    website: "github.com/zhanglan",
    photo: "/avatar.svg",
    photoConfig: defaults,
  },
  job: "React、TypeScript、Next.js、性能优化、组件库、数据可视化、跨团队协作",
  color: "#2258b1",
  size: 15,
  spacing: 24,
  centered: false,
  sections: [
    {
      kind: "experience",
      label: "工作经历",
      enabled: true,
      items: [
        {
          visible: true,
          title: "云帆科技（上海）有限公司",
          subtitle: "高级前端工程师",
          date: "2022.06 – 至今",
          text: "主导企业级数据分析平台的前端架构设计，基于 React 和 TypeScript 搭建可复用的业务组件库，支持 6 个产品团队。\n推进首屏性能优化，通过路由懒加载与资源分包，将加载时间从 3.2 秒缩短至 1.4 秒。\n建立前端工程规范与自动化测试流程，核心模块测试覆盖率提升至 85%。",
        },
        {
          visible: true,
          title: "星河网络科技有限公司",
          subtitle: "前端工程师",
          date: "2019.07 – 2022.05",
          text: "负责电商平台商品详情和订单模块开发，协同设计团队完成移动端体验升级。\n开发低代码活动页面搭建工具，将常规活动的上线周期从 3 天缩短至半天。",
        },
      ],
    },
    {
      kind: "projects",
      label: "项目经历",
      enabled: true,
      items: [
        {
          visible: true,
          title: "Insight 数据可视化平台",
          subtitle: "前端负责人",
          date: "2023.03 – 2024.08",
          text: "基于 Next.js 与 ECharts 实现可拖拽的数据看板，支持 20 余种图表和多维度筛选。\n设计增量渲染方案，优化大数据量场景下的交互流畅度。",
        },
      ],
    },
    {
      kind: "education",
      label: "教育背景",
      enabled: true,
      items: [
        {
          visible: true,
          title: "江南大学",
          subtitle: "计算机科学与技术 · 本科",
          date: "2015.09 – 2019.06",
          text: "",
        },
      ],
    },
    {
      kind: "skills",
      label: "专业技能",
      enabled: true,
      items: [
        {
          ...emptyItem,
          text: "熟练使用 JavaScript、TypeScript、React 和 Next.js。\n熟悉 Node.js、Vite、Webpack 和持续集成流程。",
        },
      ],
    },
    {
      kind: "selfEvaluation",
      label: "个人总结",
      enabled: true,
      items: [emptyItem],
    },
  ] as Section[],
};
export type Resume = typeof sample;

export function blank(): Resume {
  return {
    ...sample,
    title: "未命名简历",
    job: "",
    basic: {
      name: "",
      title: "",
      phone: "",
      email: "",
      website: "",
      location: "",
      photo: "",
      photoConfig: defaults,
    },
    sections: sample.sections.map((s) => ({ ...s, items: [emptyItem] })),
  };
}

export function printable(r: Resume) {
  return r.sections
    .filter((s) => s.enabled)
    .map((s) => ({
      ...s,
      items: s.items.filter(
        (i) => i.visible && (i.title || i.text || i.subtitle || i.date),
      ),
    }))
    .filter((s) => s.items.length);
}

export function markdown(r: Resume) {
  const basic = r.basic;
  return [
    "# " + (basic.name || r.title),
    basic.title,
    [basic.phone, basic.email, basic.location, basic.website]
      .filter(Boolean)
      .join(" · "),
    ...printable(r).flatMap((s) => [
      "## " + s.label,
      ...s.items.flatMap((i) => [
        i.title && "### " + i.title,
        [i.subtitle, i.date].filter(Boolean).join(" · "),
        i.text
          .split("\n")
          .filter(Boolean)
          .map((t) => "- " + t)
          .join("\n"),
      ]),
    ]),
  ]
    .filter(Boolean)
    .join("\n\n");
}

function str(value: unknown) {
  return typeof value === "string" ? value : "";
}
function plain(value: unknown) {
  const html = str(value);
  if (!/<[a-z]/i.test(html)) return html;
  const template = document.createElement("template");
  template.innerHTML = html.replace(/<br\s*\/?>|<\/(p|li|div|h[1-6])>/gi, "\n");
  return template.content.textContent?.replace(/\n+/g, "\n").trim() || "";
}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("简历结构不正确");
  return value as Record<string, unknown>;
}
function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw Error("缺少简历条目");
  return value;
}
export function parseResume(source: string): Resume {
  const data = record(JSON.parse(source));
  const basic = record(data.basic);
  const r = blank();
  r.title = str(data.title) || r.title;
  for (const key of Object.keys(fields) as (keyof typeof fields)[])
    r.basic[key] = str(basic[key]);
  const photo = str(basic.photo);
  if (
    photo === "/avatar.svg" ||
    /^data:image\/(png|jpe?g|webp);base64,[a-z0-9+/]+=*$/i.test(photo)
  )
    r.basic.photo = photo;
  const magic = !Array.isArray(data.sections);
  r.basic.photoConfig = readSettings(basic.photoConfig, magic);
  if (!magic && data.version !== 1) throw Error("不支持的备份版本");
  const style = magic ? record(data.globalSettings ?? {}) : data;
  const color = str(magic ? style.themeColor : style.color);
  if (/^#[a-f0-9]{6}$/i.test(color)) r.color = color;
  const size = Number(magic ? style.baseFontSize : style.size);
  if (size >= 12 && size <= 18) r.size = size;
  if (!magic) {
    if (!Object.keys(fields).every((key) => typeof basic[key] === "string"))
      throw Error("基本信息不完整");
    r.job = str(data.job);
    r.centered = data.centered === true;
    if (
      typeof data.spacing === "number" &&
      data.spacing >= 12 &&
      data.spacing <= 36
    )
      r.spacing = data.spacing;
    r.sections = list(data.sections).map((raw) => {
      const s = record(raw);
      return {
        kind: str(s.kind),
        label: str(s.label),
        enabled: s.enabled !== false,
        items: list(s.items).map((raw) => {
          const i = record(raw);
          return {
            title: str(i.title),
            subtitle: str(i.subtitle),
            date: str(i.date),
            text: str(i.text),
            visible: i.visible !== false,
          };
        }),
      };
    });
    return r;
  }
  if (!Array.isArray(data.experience) && !Array.isArray(data.education))
    throw Error("无法识别简历");
  const menu = list(data.menuSections ?? [])
    .map(record)
    .sort((a, b) => Number(a.order) - Number(b.order));
  const custom = record(data.customData ?? {});
  const kinds = new Set([
    ...menu.map((s) => str(s.id)),
    ...Object.keys(labels),
    ...Object.keys(custom),
    "publications",
  ]);
  r.sections = [];
  for (const kind of kinds) {
    const config = menu.find((s) => s.id === kind);
    const prose = kind === "skills" || kind === "selfEvaluation";
    const rows = custom[kind] ?? data[kind];
    if (!prose && !Array.isArray(rows) && !Object.hasOwn(labels, kind))
      continue;
    const items = prose
      ? [
          {
            ...emptyItem,
            text: plain(
              kind === "skills"
                ? data.skillContent
                : data.selfEvaluationContent,
            ),
          },
        ]
      : list(rows ?? [])
          .map((raw) => {
            const i = record(raw);
            return {
              title: str(i.company ?? i.name ?? i.school ?? i.title),
              subtitle:
                str(i.position ?? i.role ?? i.subtitle) ||
                [i.major, i.degree, i.authors, i.venue]
                  .map(str)
                  .filter(Boolean)
                  .join(" · "),
              date:
                str(i.date ?? i.dateRange) ||
                [i.startDate, i.endDate].map(str).filter(Boolean).join(" – "),
              text: [plain(i.details ?? i.description), str(i.link)]
                .filter(Boolean)
                .join("\n"),
              visible: i.visible !== false,
            };
          })
          .filter((i) => i.title || i.text || i.subtitle || i.date);
    if (items.length || Object.hasOwn(labels, kind))
      r.sections.push({
        kind,
        label: str(config?.title) || labels[kind] || "其他经历",
        enabled: config ? config.enabled !== false : menu.length === 0,
        items: items.length ? items : [emptyItem],
      });
  }
  return r;
}
