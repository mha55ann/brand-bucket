import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";

export default function setup() {
  const dir = path.dirname(process.env.DATABASE_URL!.slice(5));
  if (
    process.env.TURSO_DATABASE_URL ||
    path.dirname(dir) !== tmpdir() ||
    !path.basename(dir).startsWith("brand-bucket-tests-")
  )
    throw new Error("A disposable local database is required for tests.");
  execFileSync(process.execPath, ["node_modules/drizzle-kit/bin.cjs", "push"], { stdio: "pipe" });
  return () => rmSync(dir, { recursive: true, force: true });
}
