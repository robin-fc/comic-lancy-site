import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";

// Compile the real handlers in memory and stub only the external model transport.
const require = createRequire(import.meta.url);
function load(file, overrides = {}) {
  const output = ts.transpileModule(readFileSync(new URL(file, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const compiled = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${output}\n})`)(
    (name) => overrides[name] || require(name), compiled, compiled.exports,
  );
  return compiled.exports;
}
const ai = load("../src/lib/ai.ts");
const { POST } = load("../src/app/api/rewrite/route.ts", { "@/lib/ai": ai });
const entry = { id: "0:0", section: "工作经历", title: "公司", subtitle: "前端工程师", date: "2024", text: "使用 React 开发组件库，支持 6 个团队。" };
const input = { job: "React 组件库", target: "前端工程师", entries: [entry] };
const result = { summary: "已有组件库经验", gaps: ["未体现自动化测试经验"], suggestions: [{ id: "0:0", text: "基于 React 开发面向 6 个团队的组件库。", reason: "突出已有组件库经验" }] };
const request = (patch = {}, headers = {}) => new Request("http://localhost:3000/api/rewrite", {
  method: "POST", headers: { "Content-Type": "application/json", ...headers },
  body: JSON.stringify({ provider: "deepseek", apiKey: "test-key-only", model: "test-model", input, ...patch }),
});

test("只发送可见描述，排除联系方式、头像、隐藏内容", () => {
  const resume = { job: input.job, basic: { title: input.target, name: "私密姓名", phone: "私密电话", photo: "data:photo" }, sections: [
    { label: "经历", enabled: true, items: [{ ...entry, visible: true }, { ...entry, visible: false, text: "隐藏条目" }] },
    { label: "隐藏模块", enabled: false, items: [{ ...entry, visible: true }] },
  ] };
  const serialized = JSON.stringify(ai.aiInput(resume));
  assert.equal(ai.aiInput(resume).entries.length, 1);
  for (const secret of ["私密姓名", "私密电话", "data:photo", "隐藏条目", "隐藏模块"]) assert.ok(!serialized.includes(secret));
});

test("拒绝重复或未知条目、空文案和超长输入", () => {
  assert.throws(() => ai.readAiInput({ ...input, job: " " }));
  assert.throws(() => ai.readAiInput({ ...input, entries: [entry, entry] }));
  assert.throws(() => ai.readAiInput({ ...input, job: "a".repeat(20001) }));
  assert.throws(() => ai.readAiResult({ ...result, suggestions: [{ ...result.suggestions[0], id: "9:9" }] }, [entry]));
  assert.throws(() => ai.readAiResult({ ...result, suggestions: [{ ...result.suggestions[0], text: " " }] }, [entry]));
  assert.equal(ai.readAiResult({ ...result, suggestions: [{ ...result.suggestions[0], text: entry.text }] }, [entry]).suggestions.length, 0);
});

test("输入与跨站请求在调用模型前被拒绝", async () => {
  assert.equal((await POST(request({ provider: "other" }))).status, 400);
  assert.equal((await POST(request({ apiKey: "" }))).status, 400);
  assert.equal((await POST(request({ model: "" }))).status, 400);
  assert.equal((await POST(request({}, { origin: "https://other.example" }))).status, 403);
  assert.equal((await POST(new Request("http://localhost:3000/api/rewrite", { method: "POST", body: "bad-json" }))).status, 400);
  assert.equal((await POST(request({ extra: "a".repeat(200001) }))).status, 413);
});

test("两家服务商的真实请求格式、响应校验与失败处理", async () => {
  const originalFetch = globalThis.fetch;
  try {
    for (const provider of ["deepseek", "doubao"]) {
      globalThis.fetch = async (url, options) => {
        assert.equal(url, ai.providers[provider].endpoint);
        assert.equal(options.headers.Authorization, "Bearer test-key-only");
        assert.equal(options.redirect, "error");
        assert.equal(options.cache, "no-store");
        const body = JSON.parse(options.body);
        assert.equal(body.model, "test-model");
        assert.deepEqual(JSON.parse(body.messages[1].content), input);
        assert.match(body.messages[0].content, /不得编造/);
        assert.equal(body.response_format?.type, provider === "deepseek" ? "json_object" : undefined);
        return Response.json({ choices: [{ message: { content: "```json\n" + JSON.stringify(result) + "\n```" }, finish_reason: "stop" }] });
      };
      const response = await POST(request({ provider }));
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.deepEqual(await response.json(), result);
    }
    for (const status of [400, 401, 402, 403, 404, 429, 500]) {
      globalThis.fetch = async () => new Response("secret upstream error", { status });
      const response = await POST(request());
      assert.equal(response.status, 502);
      assert.ok(!(await response.text()).includes("secret upstream error"));
    }
    for (const choice of [
      { message: { content: "bad-json" }, finish_reason: "stop" },
      { message: { content: JSON.stringify(result) }, finish_reason: "length" },
      { message: { content: JSON.stringify({ ...result, suggestions: [{ ...result.suggestions[0], id: "99:0" }] }) }, finish_reason: "stop" },
      { message: { content: " " }, finish_reason: "stop" },
    ]) {
      globalThis.fetch = async () => Response.json({ choices: [choice] });
      assert.equal((await POST(request())).status, 502);
    }
    globalThis.fetch = async () => { throw Error("transport failure"); };
    assert.equal((await POST(request())).status, 502);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
