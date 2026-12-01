import { readdir, readFile, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SUPPORTED_EXTENSIONS = new Set([".astro", ".md", ".mdx"]);
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

const [fromVersion = "1.2.0", toVersion = "1.1.4"] = process.argv.slice(2);

if (!VERSION_PATTERN.test(fromVersion) || !VERSION_PATTERN.test(toVersion)) {
  console.error("Both versions must use semantic version format, for example: 1.2.0 1.1.4");
  process.exit(1);
}

if (fromVersion === toVersion) {
  console.log(`No changes needed: ${fromVersion} is already the target version.`);
  process.exit(0);
}

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const contentRoot = join(projectRoot, "src");
const escapedVersion = fromVersion.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const versionRegex = new RegExp(`(?<!\\d)${escapedVersion}(?!\\d)`, "g");

async function getFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory() ? getFiles(path) : [path];
    }),
  );

  return files.flat();
}

const files = (await getFiles(contentRoot)).filter((file) =>
  SUPPORTED_EXTENSIONS.has(extname(file).toLowerCase()),
);

let changedFiles = 0;
let replacements = 0;

for (const file of files) {
  const content = await readFile(file, "utf8");
  const matches = content.match(versionRegex)?.length ?? 0;

  if (matches === 0) {
    continue;
  }

  await writeFile(file, content.replace(versionRegex, toVersion), "utf8");
  changedFiles += 1;
  replacements += matches;
}

console.log(
  `Updated Testform references from ${fromVersion} to ${toVersion}: ` +
    `${replacements} replacement(s) in ${changedFiles} file(s).`,
);
