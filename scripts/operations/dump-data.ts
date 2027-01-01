import { spawn } from "node:child_process";
import { once } from "node:events";
import type { Environment } from "./acceptance-policy";
import { requireCondition } from "./guards";

const sequencePrefix = "SELECT pg_catalog.setval(";
// A setval statement contains two PostgreSQL identifiers and two scalar values.
// COPY rows may contain binary assets rendered as much larger single lines.
const inspectedPrefixLength = 1024;
const authCopy = /^COPY "?pubquiz"?\."?(users|teams)"?\s*\(/;

export async function inspectDumpData(chunks: AsyncIterable<string>) {
  const sequences: string[] = [];
  let prefix = "";
  let truncated = false;
  let inCopy = false;

  function inspectLine() {
    const line = prefix.replace(/\r$/, "");
    if (inCopy) {
      if (!truncated && line === "\\.") inCopy = false;
    } else {
      requireCondition(!authCopy.test(line), "AUTH_TABLE_DATA_IN_DUMP");
      if (line.startsWith("COPY ")) inCopy = true;
      if (line.startsWith(sequencePrefix)) {
        requireCondition(!truncated, "SEQUENCE_EVIDENCE_INCOMPLETE");
        sequences.push(line);
      }
    }
    prefix = "";
    truncated = false;
  }

  for await (const chunk of chunks) {
    let start = 0;
    while (start < chunk.length) {
      const newline = chunk.indexOf("\n", start);
      const end = newline === -1 ? chunk.length : newline;
      const limit = start + inspectedPrefixLength - prefix.length;
      prefix += chunk.slice(start, Math.min(end, limit));
      truncated ||= end > limit;
      if (newline !== -1) inspectLine();
      start = end + 1;
    }
  }
  if (prefix) inspectLine();
  requireCondition(!inCopy, "DUMP_DATA_INCOMPLETE");
  return sequences;
}

export async function readDumpSequences(archive: string, env: Environment) {
  const child = spawn("pg_restore", ["--section=data", "--no-owner", "--no-acl", "--file=-", archive], {
    env: { NODE_ENV: "production", ...env },
    stdio: ["ignore", "pipe", "ignore"],
    timeout: 900000,
    windowsHide: true,
  });
  const closed = once(child, "close").then(([code]) => code, () => null);
  try {
    const sequences = await inspectDumpData(child.stdout.setEncoding("utf8"));
    requireCondition(await closed === 0, "PG_RESTORE_FAILED_DETAILS_WITHHELD");
    return sequences;
  } catch (error) {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await closed;
    throw error;
  }
}
