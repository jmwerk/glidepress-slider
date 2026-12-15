#!/usr/bin/env node
/**
 * One-command release: bump the version everywhere, update the changelog,
 * commit, tag, and push. Pushing the tag triggers .github/workflows/release.yml,
 * which packages the plugin, creates the GitHub Release, and deploys to the
 * WordPress.org plugin directory.
 *
 * The release commit is then merged back into dev, so dev's version and changelog
 * (and the `<version>-dev.<run>` builds stamped from them) start from this release.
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

// ---- The release notes: CHANGELOG.md's Unreleased entry -------------------

// Written by hand before releasing (docs/contributing/releasing.md). It moves under the
// new version's heading, and readme.txt gets the same entry in WordPress.org's format.
const changelog = readFileSync(join(ROOT, "CHANGELOG.md"), "utf8").replace(/\r\n/g, "\n");
const notes = (changelog.match(/^## Unreleased\n([\s\S]*?)(?=^## )/m)?.[1] ?? "").trim();
if (!/^- /m.test(notes)) {
	console.error('Write the release notes under "## Unreleased" in CHANGELOG.md first.');
	process.exit(1);
}

/**
 * CHANGELOG.md's Markdown as readme.txt bullets: "**Added**" then "- item" becomes
 * "* Added: item", with continuation lines joined on; anything else is left out.
 */
function readmeEntry(markdown) {
	const out = [];
	let group = "";
	for (const line of markdown.split("\n")) {
		const heading = line.match(/^\*\*(.+)\*\*$/);
		if (heading) {
			group = heading[1];
		} else if (line.startsWith("- ")) {
			out.push(`* ${group ? `${group}: ` : ""}${line.slice(2)}`);
		} else if (/^\s+\S/.test(line) && out.length) {
			out[out.length - 1] += ` ${line.trim()}`;
		}
	}
	return out.join("\n");
}
const changelogBody = readmeEntry(notes);

/**
 * readme.txt's changelog cut to the newest `count` versions, which is all the
 * WordPress.org listing should carry; the website keeps the full history.
 */
function keepLatestReadmeEntries(section, count = 2) {
	const [head, ...entries] = section.split(/^(?== [\d.]+ =$)/m);
	return head + entries.slice(0, count).join("");
}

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
	[/^== Changelog ==\n[\s\S]*?(?=^The \[full changelog\]|^== )/m, (section) => keepLatestReadmeEntries(section)],
]);

patchFile("src/blocks/slider/block.json", [[/("version":\s*")[\d.]+(")/, `$1${next}$2`]]);
patchFile("src/blocks/slide/block.json", [[/("version":\s*")[\d.]+(")/, `$1${next}$2`]]);
patchFile("src/blocks/query/block.json", [[/("version":\s*")[\d.]+(")/, `$1${next}$2`]]);
patchFile("src/blocks/overlay/block.json", [[/("version":\s*")[\d.]+(")/, `$1${next}$2`]]);
patchFile("CHANGELOG.md", [[/^## Unreleased\r?\n/m, `## Unreleased\n\n## ${next}\n`]]);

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
	"src/blocks/slider/block.json", "src/blocks/slide/block.json", "src/blocks/query/block.json",
	"src/blocks/overlay/block.json", "CHANGELOG.md"]);
git(["commit", "-m", `chore(release): bump version to ${next}`], { capture: false });
// Annotated, not lightweight: `git push --follow-tags` below only pushes
// annotated tags, so a lightweight tag would be left behind and the release
// workflow (triggered by the pushed tag) would never run.
git(["tag", "-a", `v${next}`, "-m", `v${next}`]);

if (noPush) {
	console.log(`\nTagged v${next}. Push when ready, then merge it into dev:\n  git push origin main --follow-tags\n  git switch dev && git merge main && git push origin dev`);
} else {
	git(["push", "origin", "main", "--follow-tags"], { capture: false });
	console.log(`\nPushed v${next}. Once CI passes on it, release.yml creates the GitHub Release and deploys to WordPress.org.`);
	console.log("Watch it: gh run watch");
	mergeBackIntoDev();
}

// ---- Back into dev -----------------------------------------------------------

/**
 * Merge the release into dev. Left to a person, with the steps printed, when
 * it conflicts or when dev's CHANGELOG.md has moved on since the release was
 * cut: git then merges cleanly but files dev's newer entries under the new
 * version's heading instead of Unreleased. The release itself is already out.
 */
function mergeBackIntoDev() {
	const steps = `  git switch dev && git pull\n  git merge main   # then move entries newer than v${next} back under Unreleased\n  git push origin dev && git switch main`;
	try {
		git(["fetch", "origin", "dev"]);
		const base = git(["merge-base", "main", "origin/dev"]).trim();
		if (git(["diff", "--name-only", base, "origin/dev", "--", "CHANGELOG.md"]).trim() !== "") {
			console.error(`\ndev has changelog entries newer than v${next}; merge it into dev by hand:\n${steps}`);
			return;
		}
		const hasLocalDev = git(["branch", "--list", "dev"]).trim() !== "";
		git(hasLocalDev ? ["switch", "dev"] : ["switch", "--create", "dev", "--track", "origin/dev"]);
		git(["merge", "--ff-only", "origin/dev"]);
	} catch {
		git(["switch", "main"]);
		console.error(`\nCould not bring dev up to date. Merge v${next} into it by hand:\n${steps}`);
		return;
	}
	try {
		git(["merge", "--no-edit", "-m", `chore(release): merge v${next} back into dev`, "main"]);
	} catch {
		git(["merge", "--abort"]);
		git(["switch", "main"]);
		console.error(`\nMerging v${next} into dev conflicts. Finish it by hand:\n${steps}`);
		return;
	}
	git(["push", "origin", "dev"], { capture: false });
	git(["switch", "main"]);
	console.log(`Merged v${next} back into dev.`);
}
