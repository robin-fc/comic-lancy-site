"use client";

import { useEffect, useRef, useState } from "react";
import {
  FileText,
  Palette,
  Sparkles,
  Undo2,
  Redo2,
  CloudCheck,
  Download,
  Upload,
  ChevronDown,
  Pencil,
  Info,
  Eye,
  FilePlus2,
} from "lucide-react";
import { Editor, Design, Diagnosis } from "@/components/editor";
import { Preview } from "@/components/preview";
import {
  sample,
  blank,
  parseResume,
  markdown,
  type Resume,
} from "@/lib/resume";

const storageKey = "lancy-resume-v1";
const upstream = "https://github.com/JOYCEQL/magic-resume";
const tabs = [
  { label: "内容", Icon: FileText, Panel: Editor },
  { label: "样式", Icon: Palette, Panel: Design },
  { label: "诊断", Icon: Sparkles, Panel: Diagnosis },
];
type History = { past: Resume[]; current: Resume; future: Resume[] };

export default function Home() {
  const [history, setHistory] = useState<History>({
    past: [],
    current: sample,
    future: [],
  });
  const { past, current: r, future } = history;
  const [status, setStatus] = useState("加载中");
  const [tab, setTab] = useState(0);
  const [full, setFull] = useState(false);
  const [menu, setMenu] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const info = useRef<HTMLDialogElement>(null);
  const Panel = tabs[tab].Panel;
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved)
          setHistory({ past: [], current: parseResume(saved), future: [] });
        setStatus(saved ? "已保存至本地" : "示例简历");
      } catch {
        setStatus("读取失败，修改将覆盖本地草稿");
      }
    });
  }, []);
  function save(next: History) {
    setHistory(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next.current));
      setStatus("已保存至本地");
    } catch {
      setStatus("保存失败，请导出备份");
    }
  }
  function update(changes: Partial<Resume>) {
    save({
      past: [...past.slice(-49), r],
      current: { ...r, ...changes },
      future: [],
    });
  }
  function replace(next: Resume) {
    if (!confirm("替换当前简历？如需保留，请先导出 JSON 备份。")) return;
    update(next);
    setTab(0);
    setFull(false);
  }
  function download(json: boolean) {
    const url = URL.createObjectURL(
      new Blob([json ? JSON.stringify(r, null, 2) : markdown(r)], {
        type: json ? "application/json" : "text/markdown",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = (r.title || "简历") + (json ? ".json" : ".md");
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMenu(false);
  }
  return (
    <main
      className={full ? "full" : ""}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !info.current?.open) {
          setMenu(false);
          setFull(false);
        }
      }}
    >
      <header className="top">
        <div className="brand">
          <span>
            <FileText />
          </span>
          Lancy Resume
        </div>
        <span className="divider" />
        <label className="title">
          <input
            aria-label="简历名称"
            placeholder="未命名简历"
            value={r.title}
            onChange={(e) => update({ title: e.target.value })}
          />
          <Pencil />
        </label>
        <small className="status">
          <CloudCheck />
          {status}
        </small>
        <div className="actions row">
          <button
            title="撤销"
            disabled={!past.length}
            onClick={() =>
              save({
                past: past.slice(0, -1),
                current: past.at(-1)!,
                future: [r, ...future],
              })
            }
          >
            <Undo2 />
          </button>
          <button
            title="重做"
            disabled={!future.length}
            onClick={() =>
              save({
                past: [...past, r],
                current: future[0],
                future: future.slice(1),
              })
            }
          >
            <Redo2 />
          </button>
          <span className="divider" />
          <button title="新建空白简历" onClick={() => replace(blank())}>
            <FilePlus2 />
          </button>
          <button
            title="导入 JSON 或纯文本"
            onClick={() => file.current?.click()}
          >
            <Upload />
            <span>导入</span>
          </button>
          <input
            type="file"
            hidden
            ref={file}
            accept=".json,.txt,.md"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                if (f.size > 8 * 1024 * 1024) throw Error();
                const source = await f.text();
                if (/\.json$/i.test(f.name)) replace(parseResume(source));
                else if (/\.(txt|md)$/i.test(f.name) && source.trim()) {
                  const next = blank();
                  next.title = f.name.replace(/\.[^.]+$/, "");
                  next.sections.at(-1)!.items = [
                    {
                      title: "",
                      subtitle: "",
                      date: "",
                      text: source,
                      visible: true,
                    },
                  ];
                  replace(next);
                } else throw Error();
              } catch {
                alert(
                  "导入失败。请选择 8 MB 内的 Lancy / Magic Resume JSON 或 TXT、Markdown 文本。",
                );
              }
            }}
          />
          <button
            className="primary"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <Download />
            导出
            <ChevronDown />
          </button>
          {menu && (
            <>
              <div className="veil" onClick={() => setMenu(false)} />
              <div className="menu">
                <button
                  onClick={() => {
                    setMenu(false);
                    window.print();
                  }}
                >
                  打印 / 另存为 PDF
                </button>
                <button onClick={() => download(true)}>JSON 完整备份</button>
                <button onClick={() => download(false)}>Markdown 文本</button>
              </div>
            </>
          )}
        </div>
      </header>
      <nav>
        {tabs.map(({ label, Icon }, i) => (
          <button
            key={label}
            aria-pressed={!full && tab === i}
            onClick={() => {
              setFull(false);
              setTab(i);
            }}
          >
            <Icon />
            {label}
          </button>
        ))}
        <button
          className="mobile"
          aria-pressed={full}
          onClick={() => setFull(true)}
        >
          <Eye />
          预览
        </button>
        <button title="使用说明" onClick={() => info.current?.showModal()}>
          <Info />
          关于
        </button>
      </nav>
      <aside key={tab}>
        <Panel resume={r} update={update} />
      </aside>
      <Preview resume={r} full={full} toggle={() => setFull(!full)} />
      <footer className="credits">
        <span>
          参考{" "}
          <a href={upstream} target="_blank" rel="noopener noreferrer">
            Magic Resume
          </a>
          <span className="credit-detail">
            {" "}
            · Siyue（JOYCEQL） · 仅限个人非商业使用
          </span>
        </span>
        <a href="/license.txt" target="_blank" rel="noopener noreferrer">
          许可证全文
        </a>
        <button onClick={() => info.current?.showModal()}>二次开发说明</button>
      </footer>
      <dialog ref={info} aria-labelledby="about-title">
        <h3 id="about-title">关于 Lancy Resume</h3>
        <p>
          本站参考了 Siyue（JOYCEQL）开发的{" "}
          <a href={upstream} target="_blank" rel="noopener noreferrer">
            Magic Resume 原项目仓库
          </a>
          中的编辑流程和简历数据结构。
        </p>
        <h4>二次开发说明</h4>
        <p>
          Lancy Resume 使用 Next.js 重构编辑器和移动端预览，适配 Magic Resume 的
          JSON 导入，并整合岗位关键词匹配、ATS 检查和 AI 简历改写。
        </p>
        <h4>许可证与授权</h4>
        <p>
          原项目采用 Apache License 2.0
          并附加商业使用限制。本站仅供个人非商业使用。 商业使用前须
          <a href="mailto:18806723365@163.com">联系原作者</a>取得授权。
          <a href="/license.txt" target="_blank" rel="noopener noreferrer">
            查看许可证全文
          </a>
        </p>
        <h4>使用说明</h4>
        <p>
          仅在当前浏览器保存一份草稿。JSON
          备份包含头像、隐藏内容和目标岗位，请妥善保管。
        </p>
        <p>
          支持导入 Magic Resume
          常用文本字段，富文本将转换为纯文本，部分图片、扩展字段与样式会省略。TXT
          和 Markdown 原文会放入个人总结。
        </p>
        <p>关键词与 ATS 检查基于本地规则。AI 改写需配置自己的豆包或 DeepSeek 密钥，点击分析时会经本站服务器向所选服务商发送 JD 和可见简历条目。密钥仅暂存于当前标签页会话，不包含在导出文件中。导出 PDF 时请选择 A4 纸张并关闭页眉页脚。</p>
        <button className="primary" onClick={() => info.current?.close()}>
          知道了
        </button>
      </dialog>
    </main>
  );
}
