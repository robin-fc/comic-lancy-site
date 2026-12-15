export const shapes = {
  auto: "跟随模板",
  portrait: "证件照",
  square: "方形",
  circle: "圆形",
};
export type PhotoSettings = {
  shape: keyof typeof shapes;
  width: number;
  visible: boolean;
  zoom: number;
  rotation: number;
  x: number;
  y: number;
};
export const defaults: PhotoSettings = {
  shape: "auto",
  width: 91,
  visible: true,
  zoom: 1,
  rotation: 0,
  x: 0.5,
  y: 0.5,
};

export function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

export function readSettings(value: unknown, magic: boolean): PhotoSettings {
  if (!value || typeof value !== "object") return defaults;
  const v = value as Record<string, unknown>;
  const settings = { ...defaults, visible: v.visible !== false };
  if (typeof v.width === "number") settings.width = clamp(v.width, 64, 128);
  if (magic) {
    if (v.borderRadius === "full") settings.shape = "circle";
    else if (v.aspectRatio === "3:4") settings.shape = "portrait";
    else if (v.aspectRatio === "1:1") settings.shape = "square";
    return settings;
  }
  if (typeof v.shape === "string" && Object.hasOwn(shapes, v.shape))
    settings.shape = v.shape as PhotoSettings["shape"];
  if (typeof v.rotation === "number" && [0, 90, 180, 270].includes(v.rotation))
    settings.rotation = v.rotation;
  if (typeof v.zoom === "number") settings.zoom = clamp(v.zoom, 1, 4);
  if (typeof v.x === "number") settings.x = clamp(v.x);
  if (typeof v.y === "number") settings.y = clamp(v.y);
  return settings;
}

export async function preparePhoto(file: File) {
  if (
    !/^image\/(jpeg|png|webp)$/.test(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw Error("请选择 10 MB 以内的 JPG、PNG 或 WebP 图片。");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error("无法读取图片，请检查文件是否损坏。");
  });
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("当前浏览器无法处理图片。");
    const factor = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * factor));
    canvas.height = Math.max(1, Math.round(bitmap.height * factor));
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const src = canvas.toDataURL("image/webp", 0.9);
    if (src === "data:," || src.length > 2 * 1024 * 1024)
      throw Error("图片压缩失败，请换用较小的照片。");
    return src;
  } finally {
    bitmap.close();
  }
}
