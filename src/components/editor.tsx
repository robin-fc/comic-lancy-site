import { useState } from "react";
import {
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  ChevronDown,
  UserRound,
  Plus,
  Trash2,
  Upload,
  Check,
  CircleDashed,
} from "lucide-react";
import {
  emptyItem,
  fields,
  markdown,
  printable,
  type Resume,
  type Section,
} from "@/lib/resume";
import { Portrait, sectionIcon } from "./preview";

export type Props = {
  resume: Resume;
  update: (changes: Partial<Resume>) => void;
};
function move<T>(items: T[], index: number, offset: number) {
  const next = items.slice();
  next.splice(index + offset, 0, ...next.splice(index, 1));
  return next;
}

function Controls({
  index,
  count,
  onMove,
  visible,
  toggle,
  remove,
}: {
  index: number;
  count: number;
  onMove: (offset: number) => void;
  visible: boolean;
  toggle: () => void;
  remove: () => void;
}) {
  return (
    <div className="row">
      <button title="上移" disabled={!index} onClick={() => onMove(-1)}>
        <ArrowUp />
      </button>
      <button
        title="下移"
        disabled={index === count - 1}
        onClick={() => onMove(1)}
      >
        <ArrowDown />
      </button>
      <button title={visible ? "隐藏" : "显示"} onClick={toggle}>
        {visible ? <Eye /> : <EyeOff />}
      </button>
      <button title="删除" onClick={remove}>
        <Trash2 />
      </button>
    </div>
  );
}

export function Editor({ resume: r, update }: Props) {
  const b = r.basic;
  const basic = (patch: Partial<typeof b>) =>
    update({ basic: { ...b, ...patch } });
  const [expanded, setExpanded] = useState(true);
  const [open, setOpen] = useState(0);
  const sections = r.sections;
  function patch(index: number, changes: Partial<Section>) {
    update({
      sections: sections.map((s, i) =>
        index === i ? { ...s, ...changes } : s,
      ),
    });
  }
  return (
    <>
      <div className="panel">
        <button
          className="summary"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <UserRound />
          基本信息
          <ChevronDown />
        </button>
        {expanded && (
          <div className="body">
            <div className="photo">
              {b.photo ? <Portrait src={b.photo} /> : <UserRound />}
              <div>
                <div className="row">
                  <label className="upload">
                    <Upload />
                    {b.photo ? "更换头像" : "上传头像"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        if (
                          !/^image\/(png|jpeg|webp)$/.test(file.type) ||
                          file.size > 1024 * 1024
                        )
                          return alert(
                            "请上传 1 MB 以内的 JPG、PNG 或 WebP 图片",
                          );
                        const reader = new FileReader();
                        reader.onload = () =>
                          basic({ photo: String(reader.result) });
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                  {b.photo && (
                    <button onClick={() => basic({ photo: "" })}>移除</button>
                  )}
                </div>
                <small>支持 JPG、PNG、WebP，最大 1 MB</small>
              </div>
            </div>
            <div className="grid">
              {(Object.keys(fields) as (keyof typeof fields)[]).map((key) => (
                <label key={key}>
                  {fields[key]}
                  <input
                    value={b[key]}
                    onChange={(e) => basic({ [key]: e.target.value })}
                  />
                </label>
              ))}
            </div>
          </div>
        )}
      </div>
      {sections.map((s, index) => {
        const Icon = sectionIcon(s.kind);
        const active = index === open;
        const items = s.items;
        const prose = ["skills", "selfEvaluation"].includes(s.kind);
        const names =
          s.kind === "education"
            ? ["学校名称", "专业 / 学历"]
            : s.kind === "projects"
              ? ["项目名称", "担任角色"]
              : s.kind === "experience"
                ? ["公司名称", "职位名称"]
                : ["标题", "副标题"];
        return (
          <div className="panel" key={index}>
            <div className="line">
              <button
                className="summary"
                aria-expanded={active}
                onClick={() => setOpen(active ? -1 : index)}
              >
                <Icon />
                {s.label || "未命名模块"}
                <ChevronDown />
              </button>
              <Controls
                index={index}
                count={sections.length}
                visible={s.enabled}
                toggle={() => patch(index, { enabled: !s.enabled })}
                onMove={(delta) => {
                  update({ sections: move(sections, index, delta) });
                  setOpen(index + delta);
                }}
                remove={() => {
                  if (confirm("删除整个模块及其内容？")) {
                    update({
                      sections: sections.filter((_, i) => i !== index),
                    });
                    setOpen(-1);
                  }
                }}
              />
            </div>
            {active && (
              <div className="body">
                {items.map((item, j) => {
                  const edit = (changes: Partial<typeof item>) =>
                    patch(index, {
                      items: items.map((v, k) =>
                        k === j ? { ...v, ...changes } : v,
                      ),
                    });
                  return (
                    <div className="item" key={j}>
                      {!prose && (
                        <>
                          <div className="line">
                            <b>{item.title || "新增条目"}</b>
                            <Controls
                              index={j}
                              count={items.length}
                              visible={item.visible}
                              toggle={() => edit({ visible: !item.visible })}
                              onMove={(delta) =>
                                patch(index, { items: move(items, j, delta) })
                              }
                              remove={() =>
                                patch(index, {
                                  items: items.filter((_, k) => k !== j),
                                })
                              }
                            />
                          </div>
                          <div className="grid">
                            <label>
                              {names[0]}
                              <input
                                value={item.title}
                                onChange={(e) =>
                                  edit({ title: e.target.value })
                                }
                              />
                            </label>
                            <label>
                              {names[1]}
                              <input
                                value={item.subtitle}
                                onChange={(e) =>
                                  edit({ subtitle: e.target.value })
                                }
                              />
                            </label>
                          </div>
                          <label>
                            起止时间
                            <input
                              value={item.date}
                              onChange={(e) => edit({ date: e.target.value })}
                            />
                          </label>
                        </>
                      )}
                      <label>
                        内容描述（每行一条）
                        <textarea
                          rows={5}
                          value={item.text}
                          onChange={(e) => edit({ text: e.target.value })}
                        />
                      </label>
                    </div>
                  );
                })}
                {!prose && (
                  <button
                    className="add"
                    onClick={() =>
                      patch(index, { items: [...items, emptyItem] })
                    }
                  >
                    <Plus />
                    添加条目
                  </button>
                )}
                <label>
                  模块标题
                  <input
                    value={s.label}
                    onChange={(e) => patch(index, { label: e.target.value })}
                  />
                </label>
              </div>
            )}
          </div>
        );
      })}
      <button
        className="add"
        onClick={() => {
          setOpen(sections.length);
          update({
            sections: [
              ...sections,
              {
                kind: "custom",
                label: "自定义模块",
                enabled: true,
                items: [emptyItem],
              },
            ],
          });
        }}
      >
        <Plus />
        添加模块
      </button>
    </>
  );
}

export function Design({ resume: r, update }: Props) {
  return (
    <div className="panel settings">
      <h3>简历样式</h3>
      <label>排版模板</label>
      <div className="row">
        {["经典左对齐", "简约居中"].map((name, i) => (
          <button
            key={name}
            aria-pressed={r.centered === !!i}
            onClick={() => update({ centered: !!i })}
          >
            {name}
          </button>
        ))}
      </div>
      <label>主题色</label>
      <div className="row colors">
        {["#2258b1", "#222b38", "#097968", "#8047ad", "#ba552c"].map(
          (color) => (
            <button
              title={color}
              key={color}
              style={{ background: color }}
              onClick={() => update({ color })}
            >
              {r.color === color && <Check />}
            </button>
          ),
        )}
        <input
          type="color"
          aria-label="自定义颜色"
          value={r.color}
          onChange={(e) => update({ color: e.target.value })}
        />
      </div>
      <label>
        正文字号 · {r.size}px
        <input
          type="range"
          min="12"
          max="18"
          value={r.size}
          onChange={(e) => update({ size: +e.target.value })}
        />
      </label>
      <label>
        模块间距 · {r.spacing}px
        <input
          type="range"
          min="12"
          max="36"
          value={r.spacing}
          onChange={(e) => update({ spacing: +e.target.value })}
        />
      </label>
    </div>
  );
}

export function Diagnosis({ resume: r, update }: Props) {
  const keywords = [
    ...new Set(
      r.job
        .toLowerCase()
        .split(/[\s,，。；;：:、！?（）()]+/)
        .filter(
          (t) => t.length > 1 && !["岗位", "要求", "负责", "经验"].includes(t),
        ),
    ),
  ];
  const text = markdown(r).toLowerCase();
  const missing = keywords.filter((k) => !text.includes(k));
  const lines = printable(r)
    .flatMap((s) => s.items.flatMap((i) => i.text.split("\n")))
    .filter(Boolean);
  const metric = /\d+(?:\.\d+)?\s*(%|％|倍|万|秒|人|天|个|小时|元)/;
  const checks = [
    {
      name: "邮箱和电话",
      ok:
        /\S+@\S+\.\S+/.test(r.basic.email) &&
        r.basic.phone.replace(/\D/g, "").length >= 7,
    },
    { name: "量化结果", ok: lines.some((t) => metric.test(t)) },
    { name: "岗位关键词覆盖过半", ok: missing.length < keywords.length / 2 },
    { name: "经历分条描述", ok: lines.length >= 2 },
  ];
  return (
    <div className="panel settings">
      <h3>岗位匹配 · 本地分析</h3>
      <label>
        目标岗位 JD（用顿号分隔关键词）
        <textarea
          rows={5}
          value={r.job}
          onChange={(e) => update({ job: e.target.value })}
        />
      </label>
      {keywords.length > 0 && (
        <>
          <h3>
            关键词覆盖率{" "}
            {Math.round(100 * (1 - missing.length / keywords.length))}%
          </h3>
          <p>
            {missing.length
              ? "待补充：" + missing.join("、")
              : "已覆盖全部关键词"}
          </p>
        </>
      )}
      <h3>ATS 检查</h3>
      {checks.map((c) => (
        <p className="row" key={c.name}>
          {c.ok ? <Check /> : <CircleDashed />}
          {c.name} · {c.ok ? "通过" : "待补充"}
        </p>
      ))}
      <h3>改写建议</h3>
      {lines.length === 0 && <p>添加经历后查看建议。</p>}
      {lines.slice(0, 4).map((t, i) => (
        <p key={i}>
          「{t}」<br />
          {metric.test(t)
            ? "可将成果提前，补充你的具体贡献和衡量周期。"
            : "建议改为「通过 [具体方法]，" +
              t.replace(/[。.]$/, "") +
              "，使 [业务指标] 从 [基线] 变为 [实际结果]」。"}
        </p>
      ))}
    </div>
  );
}
