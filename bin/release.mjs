#!/usr/bin/env node
/**
 * One-command release: bump the version everywhere, update the changelog,
 * commit, tag, and push. Pushing the tag triggers .github/workflows/release.yml,
 * which packages the plugin, creates the GitHub Release, and publishes to the
 * private Composer repo.
 *
 * Usage:
 *   node bin/release.mjs patch|minor|major     Bump from the current version
 *   node bin/release.mjs 2.3.0                 Set an explicit version
 *   node bin/release.mjs patch --dry-run       Show what would change, touch nothing
 *   node bin/release.mjs patch --no-push       Commit + tag but don't push
 */

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const noPush = args.includes("--no-push");
const bumpArg = args.find((a) => !a.startsWith("--"));

if (!bumpArg) {
	console.error("Usage: node bin/release.mjs patch|minor|major|<x.y.z> [--dry-run] [--no-push]");
	process.exit(1);
}

function git(gitArgs, { capture = true } = {}) {
	return execFileSync("git", gitArgs, {
		cwd: ROOT,
		encoding: "utf8",
		stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
	});
}

// ---- Preflight -------------------------------------------------------------

const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]).trim();
if (branch !== "main") {
	console.error(`Releases must be cut from main (currently on ${branch}).`);
	process.exit(1);
}
if (!dryRun && git(["status", "--porcelain"]).trim() !== "") {
	console.error("Working tree is not clean — commit or stash first.");
	process.exit(1);
}

// ---- Compute the new version ----------------------------------------------

const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const current = pkg.version;
let next;
if (/^\d+\.\d+\.\d+$/.test(bumpArg)) {
	next = bumpArg;
} else {
	const [maj, min, pat] = current.split(".").map(Number);
	next = {
		major: `${maj + 1}.0.0`,
		minor: `${maj}.${min + 1}.0`,
		patch: `${maj}.${min}.${pat + 1}`,
	}[bumpArg];
	if (!next) {
		console.error(`Unknown bump type "${bumpArg}" (expected patch, minor, major, or x.y.z).`);
		process.exit(1);
	}
}

console.log(`Releasing ${current} -> ${next}${dryRun ? " (dry run)" : ""}`);

// ---- Collect changelog entries since the last tag --------------------------

let subjects = [];
try {
	subjects = git(["log", `v${current}..HEAD`, "--no-merges", "--pretty=%s"])
		.trim()
		.split("\n")
		.filter(Boolean)
		.filter((s) => !s.startsWith("chore(release)"));
} catch {
	// No v<current> tag — leave the changelog entry as a placeholder.
}
const changelogBody =
	subjects.length > 0
		? subjects.map((s) => `* ${s}`).join("\n")
		: "* (describe changes here)";

// ---- Apply edits ------------------------------------------------------------

/** Replace exactly `count` regex matches in a file, or abort. */
function patchFile(relPath, replacements) {
	const path = join(ROOT, relPath);
	let content = readFileSync(path, "utf8");
	for (const [pattern, replacement] of replacements) {
		const matches = content.match(pattern);
		if (!matches) {
			console.error(`Pattern not found in ${relPath}: ${pattern}`);
			process.exit(1);
		}
		content = content.replace(pattern, replacement);
	}
	if (!dryRun) writeFileSync(path, content);
	console.log(`  updated ${relPath}`);
}

patchFile("glidepress-slider.php", [
	[/^( \* Version:\s*)[\d.]+$/m, `$1${next}`],
	[/(define\(\s*'GLIDEPRESS_SLIDER_VERSION',\s*')[\d.]+('\s*\);)/, `$1${next}$2`],
]);

patchFile("readme.txt", [
	[/^(Stable tag:\s*)[\d.]+$/m, `$1${next}`],
	[/^== Changelog ==$/m, `== Changelog ==\n\n= ${next} =\n${changelogBody}`],
]);

patchFile("src/blocks/slider/block.json", [[/("version":\s*")[\d.]+(")/, `$1${next}$2`]]);
patchFile("src/blocks/slide/block.json", [[/("version":\s*")[\d.]+(")/, `$1${next}$2`]]);
patchFile("src/blocks/query/block.json", [[/("version":\s*")[\d.]+(")/, `$1${next}$2`]]);

if (!dryRun) {
	execFileSync("npm", ["version", next, "--no-git-tag-version"], {
		cwd: ROOT,
		shell: process.platform === "win32",
		stdio: "inherit",
	});
}
console.log("  updated package.json, package-lock.json");

if (dryRun) {
	console.log(`\nDry run - no commit made. Changelog entry would be:\n\n= ${next} =\n${changelogBody}`);
	process.exit(0);
}

// ---- Commit, tag, push ------------------------------------------------------

git(["add", "glidepress-slider.php", "readme.txt", "package.json", "package-lock.json",
	"src/blocks/slider/block.json", "src/blocks/slide/block.json", "src/blocks/query/block.json"]);
git(["commit", "-m", `chore(release): bump version to ${next}`], { capture: false });
// Annotated, not lightweight: `git push --follow-tags` below only pushes
// annotated tags, so a lightweight tag would be left behind and the release
// workflow (triggered by the pushed tag) would never run.
git(["tag", "-a", `v${next}`, "-m", `v${next}`]);

if (noPush) {
	console.log(`\nTagged v${next}. Push when ready:\n  git push origin main --follow-tags`);
} else {
	git(["push", "origin", "main", "--follow-tags"], { capture: false });
	console.log(`\nPushed v${next}. CI will package, create the GitHub Release, and publish to the Composer repo.`);
	console.log("Watch it: gh run watch");
}
