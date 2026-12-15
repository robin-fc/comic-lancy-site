import type { Resume } from "./resume";

export const providers = {
  deepseek: {
    label: "DeepSeek",
    endpoint: "https://api.deepseek.com/chat/completions",
    model: "deepseek-flash",
  },
  doubao: {
    label: "豆包（火山方舟）",
    endpoint: "https://ark.cn-beijing.volces.com/api/v3/chat/completions",
    model: "",
  },
};
export type Provider = keyof typeof providers;
export type AiEntry = {
  id: string;
  section: string;
  title: string;
  subtitle: string;
  date: string;
  text: string;
};
export type AiInput = { job: string; target: string; entries: AiEntry[] };
export type Suggestion = { id: string; text: string; reason: string };
export type AiResult = { summary: string; gaps: string[]; suggestions: Suggestion[] };

export function aiInput(resume: Resume): AiInput {
  return {
    job: resume.job.trim(),
    target: resume.basic.title,
    entries: resume.sections.flatMap((section, s) =>
      section.enabled ? section.items.flatMap((item, i) =>
        item.visible && item.text.trim() ? [{
          id: `${s}:${i}`,
          section: section.label,
          title: item.title,
          subtitle: item.subtitle,
          date: item.date,
          text: item.text,
        }] : [],
      ) : [],
    ),
  };
}

export function resumeSignature(resume: Resume) {
  return JSON.stringify({ job: resume.job, target: resume.basic.title, sections: resume.sections });
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validText(value: unknown, max: number, empty = false): value is string {
  return typeof value === "string" && value.length <= max && (empty || !!value.trim());
}

export function readAiInput(value: unknown): AiInput {
  if (!isRecord(value) || !validText(value.job, 20000) ||
    !validText(value.target, 500, true) || !Array.isArray(value.entries) ||
    !value.entries.length || value.entries.length > 100) {
    throw Error("请填写 JD 和可见的简历内容（JD 最多 2 万字，条目最多 100 项）。");
  }
  const ids = new Set<string>();
  const entries = value.entries.map((entry) => {
    if (!isRecord(entry) || !validText(entry.id, 20) || !/^\d+:\d+$/.test(entry.id) ||
      ids.has(entry.id) || !validText(entry.section, 500, true) ||
      !validText(entry.title, 500, true) || !validText(entry.subtitle, 500, true) ||
      !validText(entry.date, 500, true) || !validText(entry.text, 12000)) {
      throw Error("简历条目格式无效或内容过长，请精简后重试。");
    }
    ids.add(entry.id);
    return { id: entry.id, section: entry.section, title: entry.title,
      subtitle: entry.subtitle, date: entry.date, text: entry.text };
  });
  return { job: value.job, target: value.target, entries };
}

export function readAiResult(value: unknown, entries: AiEntry[]): AiResult {
  if (!isRecord(value) || !validText(value.summary, 4000) ||
    !Array.isArray(value.gaps) || value.gaps.length > 30 ||
    !value.gaps.every((gap) => validText(gap, 2000)) ||
    !Array.isArray(value.suggestions) || value.suggestions.length > entries.length) {
    throw Error("AI 返回格式不完整，请重新分析。");
  }
  const ids = new Set<string>();
  const suggestions = value.suggestions.map((suggestion) => {
    if (!isRecord(suggestion) || !validText(suggestion.id, 20) ||
      ids.has(suggestion.id) || !entries.some((entry) => entry.id === suggestion.id) ||
      !validText(suggestion.text, 16000) || !validText(suggestion.reason, 2000)) {
      throw Error("AI 返回了无效的改写条目，请重新分析。");
    }
    ids.add(suggestion.id);
    return { id: suggestion.id, text: suggestion.text.trim(), reason: suggestion.reason.trim() };
  }).filter((suggestion) => suggestion.text !== entries.find((entry) => entry.id === suggestion.id)?.text);
  return { summary: value.summary, gaps: value.gaps as string[], suggestions };
}
