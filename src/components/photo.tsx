import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Upload, UserRound, RotateCw, Trash2 } from "lucide-react";
import {
  clamp,
  defaults,
  preparePhoto,
  shapes,
  type PhotoSettings,
} from "@/lib/photo";
import type { Resume } from "@/lib/resume";

type Photo = Pick<Resume["basic"], "photo" | "photoConfig">;
type Props = Photo & { centered: boolean };

function aspect(config: PhotoSettings, centered: boolean) {
  if (config.shape === "portrait") return 0.75;
  if (config.shape === "auto" && !centered) return 7 / 8;
  return 1;
}

export function Portrait({
  photo,
  photoConfig: c,
  centered,
  width = c.width,
}: { width?: number } & Props) {
  const ratio = aspect(c, centered);
  const round = c.shape === "circle" || (c.shape === "auto" && centered);
  const sideways = c.rotation % 180 !== 0;
  // Object position is in the unrotated image's coordinates.
  const [x, y] =
    c.rotation === 90
      ? [c.y, 1 - c.x]
      : c.rotation === 180
        ? [1 - c.x, 1 - c.y]
        : c.rotation === 270
          ? [1 - c.y, c.x]
          : [c.x, c.y];
  const origin = x * 100 + "% " + y * 100 + "%";
  return (
    <div
      className="portrait"
      style={{
        width,
        height: width / ratio,
        borderRadius: round ? "50%" : c.shape === "auto" ? 7 : 0,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: sideways ? width / ratio : width,
          height: sideways ? width : width / ratio,
          transform: "translate(-50%, -50%) rotate(" + c.rotation + "deg)",
        }}
      >
        <Image
          src={photo}
          alt="简历头像"
          fill
          unoptimized
          loading="eager"
          draggable={false}
          style={{
            objectFit: "cover",
            objectPosition: origin,
            transformOrigin: origin,
            transform: "scale(" + c.zoom + ")",
          }}
        />
      </div>
    </div>
  );
}

function CropDialog({
  photo,
  photoConfig,
  centered,
  apply,
  close,
}: Props & { apply: (value: Photo) => void; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    dx: number;
    dy: number;
  } | null>(null);
  const [c, set] = useState(photoConfig);
  const ratio = aspect(c, centered);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      className="crop"
      ref={dialog}
      aria-labelledby="crop-title"
      onClose={close}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="line">
        <h3 id="crop-title">调整头像</h3>
        <button onClick={() => set({ ...defaults, visible: c.visible })}>
          重置
        </button>
      </div>
      <div className="stage">
        <div
          className="frame"
          tabIndex={0}
          role="group"
          aria-label="拖动照片或使用方向键调整位置"
          onKeyDown={(e) => {
            if (
              !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
                e.key,
              )
            )
              return;
            e.preventDefault();
            set({
              ...c,
              x: clamp(
                c.x +
                  (e.key === "ArrowLeft"
                    ? 0.03
                    : e.key === "ArrowRight"
                      ? -0.03
                      : 0),
              ),
              y: clamp(
                c.y +
                  (e.key === "ArrowUp"
                    ? 0.03
                    : e.key === "ArrowDown"
                      ? -0.03
                      : 0),
              ),
            });
          }}
          onPointerDown={(e) => {
            const el = e.currentTarget;
            const img = el.querySelector("img");
            if (!img?.naturalWidth || !e.isPrimary) return;
            const sideways = c.rotation % 180 !== 0;
            const w = sideways ? img.naturalHeight : img.naturalWidth;
            const h = sideways ? img.naturalWidth : img.naturalHeight;
            const box = el.getBoundingClientRect();
            const scale = Math.max(box.width / w, box.height / h) * c.zoom;
            const dx = w * scale - box.width,
              dy = h * scale - box.height;
            drag.current = {
              id: e.pointerId,
              x: e.clientX + c.x * dx,
              y: e.clientY + c.y * dy,
              dx,
              dy,
            };
            el.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || d.id !== e.pointerId) return;
            set({
              ...c,
              x: d.dx > 0.5 ? clamp((d.x - e.clientX) / d.dx) : c.x,
              y: d.dy > 0.5 ? clamp((d.y - e.clientY) / d.dy) : c.y,
            });
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
        >
          <Portrait
            photo={photo}
            photoConfig={c}
            centered={centered}
            width={204 * ratio}
          />
        </div>
      </div>
      <div className="line">
        <small>拖动照片调整位置</small>
        <button
          onClick={() =>
            set({ ...c, rotation: (c.rotation + 90) % 360, x: 1 - c.y, y: c.x })
          }
        >
          <RotateCw />
          旋转
        </button>
      </div>
      <div className="shapes">
        {(Object.keys(shapes) as PhotoSettings["shape"][]).map((shape) => (
          <button
            key={shape}
            aria-pressed={c.shape === shape}
            onClick={() => set({ ...c, shape })}
          >
            {shapes[shape]}
          </button>
        ))}
      </div>
      <label>
        缩放
        <input
          type="range"
          min="1"
          max="4"
          step=".01"
          value={c.zoom}
          onChange={(e) => set({ ...c, zoom: +e.target.value })}
        />
        <span>{Math.round(c.zoom * 100)}%</span>
      </label>
      <label>
        宽度
        <input
          type="range"
          min="64"
          max="128"
          value={c.width}
          onChange={(e) => set({ ...c, width: +e.target.value })}
        />
        <span>{c.width} px</span>
      </label>
      <small>本地保留完整取景范围，之后可重新调整。</small>
      <div className="row">
        <button onClick={close}>取消</button>
        <button
          className="primary"
          onClick={() => apply({ photo, photoConfig: c })}
        >
          应用头像
        </button>
      </div>
    </dialog>
  );
}

export function PhotoEditor({
  photo,
  photoConfig,
  centered,
  onChange,
}: Props & { onChange: (value: Photo) => void }) {
  const [draft, setDraft] = useState<Photo>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const visibility = photoConfig.visible ? "隐藏头像" : "显示头像";
  return (
    <div className="photo">
      {photo ? (
        <Portrait
          photo={photo}
          photoConfig={photoConfig}
          centered={centered}
          width={62}
        />
      ) : (
        <UserRound />
      )}
      <div>
        <div className="row">
          <label className="upload">
            <Upload />
            {busy ? "处理中" : photo ? "更换头像" : "上传头像"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setBusy(true);
                setError("");
                try {
                  setDraft({
                    photo: await preparePhoto(file),
                    photoConfig: {
                      ...defaults,
                      width: photoConfig.width,
                      shape: photoConfig.shape,
                    },
                  });
                } catch (err) {
                  setError(
                    err instanceof Error
                      ? err.message
                      : "无法处理图片，请重新选择。",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>
          {photo && (
            <>
              <button
                disabled={busy}
                onClick={() => {
                  setError("");
                  setDraft({ photo, photoConfig });
                }}
              >
                调整
              </button>
              <button
                disabled={busy}
                aria-label={visibility}
                title={visibility}
                onClick={() =>
                  onChange({
                    photo,
                    photoConfig: {
                      ...photoConfig,
                      visible: !photoConfig.visible,
                    },
                  })
                }
              >
                {photoConfig.visible ? <Eye /> : <EyeOff />}
              </button>
              <button
                disabled={busy}
                aria-label="移除头像"
                title="移除头像"
                onClick={() => {
                  setError("");
                  onChange({ photo: "", photoConfig: defaults });
                }}
              >
                <Trash2 />
              </button>
            </>
          )}
        </div>
        {error ? (
          <small role="alert">{error}</small>
        ) : (
          <small>
            {photo && !photoConfig.visible
              ? "头像已隐藏，仍保留在 JSON 备份中"
              : "JPG、PNG、WebP · 最大 10 MB"}
          </small>
        )}
      </div>
      {draft && (
        <CropDialog
          {...draft}
          centered={centered}
          apply={(value) => {
            onChange(value);
            setDraft(undefined);
          }}
          close={() => setDraft(undefined)}
        />
      )}
    </div>
  );
}
