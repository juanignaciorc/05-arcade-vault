// PostToolUse hook (Write|Edit): removes extra whitespace and runs ESLint --fix
// and Prettier on the file Claude just touched. Exit code 2 sends stderr back
// to Claude.

import { isUtf8 } from "node:buffer";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PRETTIER = "prettier/bin/prettier.cjs";
const LINTABLE = /\.[cm]?[jt]sx?$/i;
const SKIPPED_DIRS = new Set(["node_modules", ".git"]);

// Prettier keeps trailing spaces inside CSS comments. Other formats it supports
// are left to it, since theirs can be meaningful (e.g. Markdown line breaks).
const STYLE_PARSERS = new Set(["css", "scss", "less"]);
// Trailing whitespace is part of the content in these formats.
const KEEP_WHITESPACE = /\.(diff|patch|snap)$/i;

const root = realpathSync.native(
  process.env.CLAUDE_PROJECT_DIR ??
    fileURLToPath(new URL("../..", import.meta.url)),
);

/** Returns the real path of the file, or null if the hook must skip it. */
function resolveTarget(filePath) {
  if (!filePath) return null;

  const absolute = path.resolve(root, filePath);
  if (!existsSync(absolute)) return null;

  const target = realpathSync.native(absolute);
  const relative = path.relative(root, target);
  const segments = relative.split(path.sep);

  // On Windows, path.relative() is absolute when the drives differ.
  if (!relative || segments[0] === ".." || path.isAbsolute(relative)) {
    return null;
  }
  return segments.some((s) => SKIPPED_DIRS.has(s)) ? null : target;
}

/** Runs a local package binary without a shell, so any path is safe. */
function run(bin, args) {
  const script = path.join(root, "node_modules", bin);
  if (!existsSync(script)) {
    return { ok: false, output: `Missing ${bin}. Run \`npm install\`.` };
  }

  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: root,
    encoding: "utf8",
    windowsHide: true,
  });
  const output = [result.error?.message, result.stdout, result.stderr]
    .filter(Boolean)
    .join("\n")
    .trim();

  return { ok: result.status === 0, output };
}

/**
 * Removes trailing whitespace where Prettier doesn't. Respects .gitignore and
 * .prettierignore, and skips binary files.
 */
function trimWhitespace(target) {
  if (KEEP_WHITESPACE.test(target)) return;

  const info = run(PRETTIER, ["--file-info", target]);
  if (!info.ok) return; // The Prettier step below reports the problem.

  const { ignored, inferredParser } = JSON.parse(info.output);
  if (ignored || (inferredParser && !STYLE_PARSERS.has(inferredParser))) return;

  const bytes = readFileSync(target);
  if (!isUtf8(bytes) || bytes.includes(0)) return;

  const before = bytes.toString("utf8");
  const after = before
    // Keeps escaped spaces ("\ "), which are meaningful in .gitignore.
    .replace(/(?<![\\ \t])[ \t]+(?=\r?\n|$)/g, "")
    // Keeps at most one line break at the end of the file.
    .replace(/(?<!\n|\r)(\r?\n)(?:\r?\n)+$/, "$1");
  if (after !== before) writeFileSync(target, after);
}

const input = JSON.parse(readFileSync(0, "utf8"));
const target = resolveTarget(input.tool_input?.file_path);

if (target) {
  const errors = [];
  let warnings = "";

  if (LINTABLE.test(target)) {
    const eslint = run("eslint/bin/eslint.js", [
      "--fix",
      "--no-warn-ignored",
      // Also cleans comments, but never touches template literals.
      "--rule",
      "no-trailing-spaces: error",
      "--",
      target,
    ]);
    if (eslint.ok) warnings = eslint.output;
    else errors.push(`ESLint:\n${eslint.output}`);
  } else {
    trimWhitespace(target);
  }

  // Prettier goes last so its output is the final format.
  const prettier = run(PRETTIER, [
    "--write",
    "--ignore-unknown",
    "--log-level=warn",
    "--no-color",
    "--",
    target,
  ]);
  if (!prettier.ok) errors.push(`Prettier:\n${prettier.output}`);

  if (errors.length > 0) {
    if (warnings) errors.push(`ESLint warnings:\n${warnings}`);
    console.error(errors.join("\n\n"));
    process.exitCode = 2;
  } else if (warnings) {
    console.log(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PostToolUse",
          additionalContext: `ESLint warnings:\n${warnings}`,
        },
      }),
    );
  }
}
