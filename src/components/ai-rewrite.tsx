import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Sparkles } from "lucide-react";
import { aiInput, providers, readAiResult, resumeSignature, type AiEntry, type AiResult, type Provider } from "@/lib/ai";
import type { Props } from "./editor";

const storageKey = "lancy-resume-ai-session-v1";
type Config = { apiKey: string; model: string };
const defaults = {
  deepseek: { apiKey: "", model: providers.deepseek.model },
  doubao: { apiKey: "", model: providers.doubao.model },
};

export function AiRewrite({ resume, update }: Props) {
  const [provider, setProvider] = useState<Provider>("deepseek");
  const [configs, setConfigs] = useState<Record<Provider, Config>>(defaults);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<{ data: AiResult; entries: AiEntry[]; source: string; applied: string[] } | null>(null);
  const controller = useRef<AbortController | null>(null);
  const config = configs[provider];
  const input = aiInput(resume);
  const signature = resumeSignature(resume);
  const stale = !!result && result.source !== signature;

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey) || "null");
        if (saved?.provider === "deepseek" || saved?.provider === "doubao") {
          setProvider(saved.provider);
          setConfigs({
            deepseek: { apiKey: typeof saved.deepseek?.apiKey === "string" ? saved.deepseek.apiKey : "",
              model: typeof saved.deepseek?.model === "string" ? saved.deepseek.model : defaults.deepseek.model },
            doubao: { apiKey: typeof saved.doubao?.apiKey === "string" ? saved.doubao.apiKey : "",
              model: typeof saved.doubao?.model === "string" ? saved.doubao.model : "" },
          });
        }
      } catch { /* Storage may be disabled; configuration still works in memory. */ }
      setReady(true);
    });
    return () => controller.current?.abort();
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ provider, ...configs }));
    } catch { /* Do not prevent analysis when browser storage is unavailable. */ }
  }, [provider, configs, ready]);

  function configure(patch: Partial<Config>) {
    setConfigs({ ...configs, [provider]: { ...config, ...patch } });
  }

  async function analyze() {
    if (busy) return;
    setError("");
    setNotice("");
    setResult(null);
    try {
      if (!input.job) throw Error("请先填写目标岗位 JD。");
      if (!input.entries.length) throw Error("请先添加可见的简历描述。");
      if (!config.apiKey.trim() || !config.model.trim()) throw Error("请填写 API Key 和模型 ID。");
      setBusy(true);
      const abort = new AbortController();
      controller.current = abort;
      const response = await fetch("/api/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, apiKey: config.apiKey.trim(), model: config.model.trim(), input }),
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(115000)]),
      });
      const data = await response.json();
      if (!response.ok) throw Error(typeof data.error === "string" ? data.error : "分析失败，请重试。");
      setResult({ data: readAiResult(data, input.entries), entries: input.entries, source: signature, applied: [] });
    } catch (cause) {
      setError(cause instanceof Error && cause.name === "AbortError" ? "已取消分析。" :
        cause instanceof Error && cause.name === "TimeoutError" ? "分析超时，请稍后重试。" :
        cause instanceof Error ? cause.message : "网络连接失败，请稍后重试。");
    } finally {
      controller.current = null;
      setBusy(false);
    }
  }

  function apply(ids: string[]) {
    if (!result || stale) return;
    const selected = result.data.suggestions.filter((s) => ids.includes(s.id) && !result.applied.includes(s.id));
    const sections = resume.sections.map((section, s) => ({ ...section,
      items: section.items.map((item, i) => {
        const suggestion = selected.find((entry) => entry.id === `${s}:${i}`);
        return suggestion ? { ...item, text: suggestion.text } : item;
      }),
    }));
    update({ sections });
    setResult({ ...result, source: resumeSignature({ ...resume, sections }),
      applied: [...result.applied, ...selected.map((s) => s.id)] });
    setNotice(`已应用 ${selected.length} 条改写，可通过顶部「撤销」恢复。`);
  }

  return (
    <section className="panel settings ai-rewrite" aria-labelledby="ai-rewrite-title">
      <h3 id="ai-rewrite-title" className="row"><Sparkles />改写建议 · AI</h3>
      <p>结合 JD 优化原有经历的表达与重点，保留事实。先核对原文与改写，再应用到简历。</p>
      <label>AI 服务商</label>
      <div className="row ai-actions" role="group" aria-label="AI 服务商">
        {(Object.keys(providers) as Provider[]).map((id) => (
          <button key={id} disabled={busy || !ready} aria-pressed={provider === id} onClick={() => setProvider(id)}>
            {providers[id].label}
          </button>
        ))}
      </div>
      <label>
        {providers[provider].label} API Key
        <input type="password" autoComplete="off" spellCheck={false} maxLength={512}
          value={config.apiKey} disabled={busy || !ready} placeholder="输入所选服务商的 API Key"
          onChange={(event) => configure({ apiKey: event.target.value })} />
      </label>
      <label>
        {provider === "doubao" ? "豆包模型 ID / 推理接入点 ID" : "模型 ID"}
        <input value={config.model} disabled={busy || !ready} maxLength={160} spellCheck={false}
          placeholder={provider === "doubao" ? "填写已开通的模型 ID 或 ep-…" : providers.deepseek.model}
          onChange={(event) => configure({ model: event.target.value })} />
      </label>
      <p className="ai-help">
        {provider === "doubao" ? <a href="https://console.volcengine.com/ark/" target="_blank" rel="noopener noreferrer">前往火山方舟获取密钥与模型 ID</a> :
          <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noopener noreferrer">前往 DeepSeek 获取密钥</a>}
        <br />配置仅暂存于当前标签页会话，关闭后清除，不写入简历或导出文件。
      </p>
      <button disabled={busy || !ready || (!configs.deepseek.apiKey && !configs.doubao.apiKey)}
        onClick={() => { setConfigs(defaults); setNotice("已清除所有服务商的密钥与模型配置。"); }}>
        清除 AI 配置
      </button>
      <p className="ai-disclosure">点击分析后，JD、求职意向及可见条目的标题、角色、时间和描述将经本站服务器发送给所选 AI 服务商。不发送头像、联系方式和隐藏条目；本站不持久保存密钥或分析请求。调用可能消耗模型账户额度。</p>
      <div className="row ai-actions">
        <button className="primary" disabled={busy || !ready || !input.job || !input.entries.length || !config.apiKey.trim() || !config.model.trim()} onClick={analyze}>
          {busy ? <LoaderCircle className="spinning" /> : <Sparkles />}{busy ? "正在分析与改写…" : "分析并生成改写"}
        </button>
        {busy && <button onClick={() => controller.current?.abort()}>取消</button>}
      </div>
      {!input.job && <p>请先在上方填写目标岗位 JD。</p>}
      {!input.entries.length && <p>请先添加可见的简历描述。</p>}
      {error && <p role="alert" className="ai-error">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {result && <div aria-live="polite">
        <h3>岗位匹配分析</h3>
        <p>{result.data.summary}</p>
        {!!result.data.gaps.length && <><h3>尚未体现的岗位要求</h3><p>以下内容仅供核实，不会添加到简历。</p><ul>{result.data.gaps.map((gap, i) => <li key={i}>{gap}</li>)}</ul></>}
        <h3>文案改写（{result.data.suggestions.length} 条）</h3>
        <p>AI 仍可能误解原文，请核对事实、数据与贡献范围。</p>
        {stale && <p role="alert" className="ai-error">简历或 JD 已变更，请重新分析后应用，避免覆盖编辑内容。</p>}
        {!result.data.suggestions.length && <p>本次没有需要改写的条目。</p>}
        {result.data.suggestions.map((suggestion) => {
          const original = result.entries.find((entry) => entry.id === suggestion.id);
          const applied = result.applied.includes(suggestion.id);
          return <div className="ai-suggestion" key={suggestion.id}>
            <h4>{original?.section} · {original?.title || "内容描述"}</h4>
            <small>原文</small><p className="ai-copy">{original?.text}</p>
            <small>改写文案</small><p className="ai-copy ai-proposed">{suggestion.text}</p>
            <p>{suggestion.reason}</p>
            <button disabled={stale || applied} onClick={() => apply([suggestion.id])}>{applied ? "已应用" : "应用此条"}</button>
          </div>;
        })}
        {!!result.data.suggestions.length && <button className="primary" disabled={stale || result.applied.length === result.data.suggestions.length}
          onClick={() => apply(result.data.suggestions.map((s) => s.id))}>应用全部改写</button>}
      </div>}
    </section>
  );
}
