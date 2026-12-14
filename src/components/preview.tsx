import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  BriefcaseBusiness,
  FolderOpen,
  GraduationCap,
  CodeXml,
  UserRound,
  FileText,
  Phone,
  Mail,
  MapPin,
  Link2,
  Minus,
  Plus,
  Maximize,
  Scan,
  Minimize,
  type LucideIcon,
} from "lucide-react";
import { printable, type Resume } from "@/lib/resume";

const icons: Record<string, LucideIcon> = {
  experience: BriefcaseBusiness,
  projects: FolderOpen,
  education: GraduationCap,
  skills: CodeXml,
  selfEvaluation: UserRound,
};
export function sectionIcon(kind: string) {
  return Object.hasOwn(icons, kind) ? icons[kind] : FileText;
}

export function Portrait({ src }: { src: string }) {
  return (
    <div
      className="portrait"
      role="img"
      aria-label="简历头像"
      style={{ backgroundImage: 'url("' + src + '")' }}
    />
  );
}

export function Preview({
  resume: r,
  full,
  toggle,
}: {
  resume: Resume;
  full: boolean;
  toggle: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(0.85);
  const [zoom, setZoom] = useState<number>();
  useEffect(() => {
    const el = container.current!;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth)
        setFit(
          Math.min(
            1,
            (el.clientWidth - (el.clientWidth < 560 ? 24 : 72)) / 794,
          ),
        );
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const scale = zoom ?? fit;
  const b = r.basic;
  return (
    <section className="preview">
      <div className="tools">
        <strong>
          <i />
          实时预览
        </strong>
        <div className="row">
          <button
            title="缩小"
            disabled={scale <= 0.3}
            onClick={() => setZoom(Math.max(0.3, scale - 0.1))}
          >
            <Minus />
          </button>
          <button title="恢复 100%" onClick={() => setZoom(1)}>
            {Math.round(scale * 100)}%
          </button>
          <button
            title="放大"
            disabled={scale >= 1.6}
            onClick={() => setZoom(Math.min(1.6, scale + 0.1))}
          >
            <Plus />
          </button>
          <span className="divider" />
          <button title="适应宽度" onClick={() => setZoom(undefined)}>
            <Scan />
          </button>
          <button title={full ? "退出全屏预览" : "全屏预览"} onClick={toggle}>
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
      <div className="canvas" ref={container}>
        <article
          className={r.centered ? "centered" : ""}
          style={
            {
              zoom: scale,
              "--ink": r.color,
              "--space": r.spacing + "px",
              fontSize: r.size,
            } as CSSProperties
          }
        >
          <header>
            {b.photo && <Portrait src={b.photo} />}
            <h1>{b.name}</h1>
            <div className="role">{b.title}</div>
            <div className="contacts">
              {b.phone && (
                <span>
                  <Phone />
                  {b.phone}
                </span>
              )}
              {b.email && (
                <span>
                  <Mail />
                  {b.email}
                </span>
              )}
              {b.location && (
                <span>
                  <MapPin />
                  {b.location}
                </span>
              )}
              {b.website && (
                <span>
                  <Link2 />
                  {b.website}
                </span>
              )}
            </div>
          </header>
          {printable(r).map((s, index) => {
            const Icon = sectionIcon(s.kind);
            return (
              <section key={index}>
                <h2>
                  <Icon />
                  {s.label}
                </h2>
                {s.items.map((item, j) => (
                  <div className="entry" key={j}>
                    <div className="heading">
                      <b>{item.title}</b>
                      <time>{item.date}</time>
                    </div>
                    {item.subtitle && <strong>{item.subtitle}</strong>}
                    {item.text && (
                      <ul>
                        {item.text
                          .split("\n")
                          .filter(Boolean)
                          .map((line, k) => (
                            <li key={k}>{line.replace(/^[-•]\s*/, "")}</li>
                          ))}
                      </ul>
                    )}
                  </div>
                ))}
              </section>
            );
          })}
        </article>
      </div>
    </section>
  );
}
