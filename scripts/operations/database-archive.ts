import { createHash } from "node:crypto";
import { open, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { DATABASE_PART_BYTES, MAX_DATABASE_PARTS, databasePartName } from "./bridge/lib/contract";
import { requireCondition } from "./guards";
import { verifyArtifact, type Artifact } from "./private-artifacts";

export type DatabaseArchive = { bytes: number; sha256: string; parts: string[] };

export async function splitDatabaseArchive(directory: string): Promise<DatabaseArchive | undefined> {
  const path = join(directory, "database.dump");
  const { size } = await stat(path);
  requireCondition(size > 0 && size <= DATABASE_PART_BYTES * MAX_DATABASE_PARTS, "DATABASE_ARCHIVE_SIZE_LIMIT");
  if (size <= DATABASE_PART_BYTES) return undefined;
  const source = await open(path, "r");
  const hash = createHash("sha256");
  const parts: string[] = [];
  try {
    let position = 0;
    while (position < size) {
      const bytes = Buffer.alloc(Math.min(DATABASE_PART_BYTES, size - position));
      let offset = 0;
      while (offset < bytes.length) {
        const { bytesRead } = await source.read(bytes, offset, bytes.length - offset, position + offset);
        requireCondition(bytesRead > 0, "DATABASE_ARCHIVE_TRUNCATED");
        offset += bytesRead;
      }
      const name = databasePartName(parts.length + 1);
      await writeFile(join(directory, name), bytes, { mode: 0o600, flag: "wx" });
      hash.update(bytes);
      parts.push(name);
      position += bytes.length;
    }
    requireCondition((await source.stat()).size === size, "DATABASE_ARCHIVE_SIZE_CHANGED");
    return { bytes: size, sha256: hash.digest("hex"), parts };
  } finally { await source.close(); }
}

export function validateDatabaseArchive(archive: DatabaseArchive | undefined, artifacts: Artifact[]) {
  const parts = artifacts.filter(artifact => artifact.name.startsWith("database-part-"));
  const single = artifacts.filter(artifact => artifact.name === "database.dump");
  if (archive === undefined) {
    requireCondition(single.length === 1 && parts.length === 0, "MANIFEST_DATABASE_ARCHIVE_INVALID");
    return;
  }
  requireCondition(archive && Number.isSafeInteger(archive.bytes) && archive.bytes > DATABASE_PART_BYTES &&
    archive.bytes <= DATABASE_PART_BYTES * MAX_DATABASE_PARTS && /^[a-f0-9]{64}$/.test(archive.sha256) &&
    Array.isArray(archive.parts) && archive.parts.length === Math.ceil(archive.bytes / DATABASE_PART_BYTES) &&
    parts.length === archive.parts.length && single.length === 0, "MANIFEST_DATABASE_ARCHIVE_INVALID");
  for (const [index, name] of archive.parts.entries()) {
    const artifact = parts.find(part => part.name === name);
    requireCondition(name === databasePartName(index + 1) && artifact &&
      artifact.bytes === Math.min(DATABASE_PART_BYTES, archive.bytes - index * DATABASE_PART_BYTES) &&
      /^[a-f0-9]{64}$/.test(artifact.sha256), "MANIFEST_DATABASE_ARCHIVE_INVALID");
  }
}

export async function reassembleDatabaseArchive(directory: string, archive: DatabaseArchive | undefined, artifacts: Artifact[]) {
  validateDatabaseArchive(archive, artifacts);
  if (!archive) return;
  const output = await open(join(directory, "database.dump"), "wx", 0o600);
  const hash = createHash("sha256");
  let size = 0;
  try {
    for (const name of archive.parts) {
      const artifact = artifacts.find(item => item.name === name)!;
      const bytes = await readFile(join(directory, name));
      verifyArtifact(bytes, artifact);
      await output.writeFile(bytes);
      hash.update(bytes);
      size += bytes.length;
    }
    requireCondition(size === archive.bytes && hash.digest("hex") === archive.sha256, "DATABASE_ARCHIVE_CHECKSUM_MISMATCH");
  } finally { await output.close(); }
}
