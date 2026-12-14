import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const dynamic = "force-static";

export async function GET() {
  const license = await readFile(join(process.cwd(), "LICENSE"), "utf8");
  return new Response(license, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
