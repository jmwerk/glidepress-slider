#!/usr/bin/env node
/**
 * Publish plugin releases to the private Composer repo (Cloudflare Worker + KV).
 *
 * Usage:
 *   node bin/publish-composer.mjs publish        Upload dist/glidepress-slider-<version>.zip
 *                                                and register the version (run bin/package.sh first)
 *   node bin/publish-composer.mjs token <label>  Create a new access token
 *   node bin/publish-composer.mjs list           Show published versions
 *
 * Requires wrangler auth: `npx wrangler login` (or CLOUDFLARE_API_TOKEN).
 */

import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const NAMESPACE_ID = "aa76fbd3fc1d46949e678aa4ff87512d";
// Exact, because it runs holding the Cloudflare API token: an unpinned npx
// fetches whatever is newest at release time. Not a devDependency, since it
// brings a ~100 MB runtime binary that every CI npm ci would then download.
const WRANGLER = "wrangler@4.170.0";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function wrangler(args, { capture = false } = {}) {
	return execFileSync("npx", ["--yes", WRANGLER, ...args], {
		cwd: ROOT,
		shell: process.platform === "win32",
		stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
		encoding: "utf8",
	});
}

function kvGet(key) {
	try {
		return wrangler(
			["kv", "key", "get", key, `--namespace-id=${NAMESPACE_ID}`, "--remote"],
			{ capture: true }
		);
	} catch {
		return null; // key does not exist yet
	}
}

function kvPutFile(key, filePath) {
	wrangler([
		"kv", "key", "put", key,
		`--path=${filePath}`,
		`--namespace-id=${NAMESPACE_ID}`,
		"--remote",
	]);
}

function kvPutJson(key, value) {
	const tmp = mkdtempSync(join(tmpdir(), "gp-composer-"));
	const file = join(tmp, "value.json");
	try {
		writeFileSync(file, JSON.stringify(value));
		kvPutFile(key, file);
	} finally {
		rmSync(tmp, { recursive: true, force: true });
	}
}

function pluginVersion() {
	const header = readFileSync(join(ROOT, "glidepress-slider.php"), "utf8");
	const match = header.match(/^\s\*\sVersion:\s*(.+)$/m);
	if (!match) throw new Error("Could not read Version from glidepress-slider.php");
	return match[1].trim();
}

/**
 * Extracts this version's section from readme.txt's == Changelog == (the
 * "= X.Y.Z =" block) for the site's public /changelog page. The site renders
 * a line as a bullet only when it starts with "- " or "* ", so readme.txt's
 * indented continuation lines are unwrapped back onto their bullet. Returns
 * null when the version has no section.
 */
function releaseNotes(version) {
	const readme = readFileSync(join(ROOT, "readme.txt"), "utf8");
	const changelog = readme.split(/^== Changelog ==\s*$/m)[1];
	if (!changelog) return null;
	// Split into [preamble, version, body, version, body, ...].
	const sections = changelog.split(/^= (.+?) =\s*$/m);
	const idx = sections.findIndex((s, i) => i % 2 === 1 && s.trim() === version);
	if (idx === -1) return null;
	const lines = [];
	for (const raw of sections[idx + 1].split("\n")) {
		const line = raw.trimEnd();
		if (/^\s+\S/.test(line) && lines.length && lines[lines.length - 1] !== "") {
			lines[lines.length - 1] += ` ${line.trim()}`; // wrapped continuation
		} else {
			lines.push(line.trim() === "" ? "" : line);
		}
	}
	return lines.join("\n").trim() || null;
}

function publish() {
	const version = pluginVersion();
	const zip = join(ROOT, "dist", `glidepress-slider-${version}.zip`);
	if (!existsSync(zip)) {
		console.error(`Missing ${zip} — run bin/package.sh first.`);
		process.exit(1);
	}

	const sha1 = createHash("sha1").update(readFileSync(zip)).digest("hex");

	console.log(`Uploading glidepress-slider-${version}.zip (sha1 ${sha1})...`);
	kvPutFile(`dist:${version}`, zip);

	const versions = JSON.parse(kvGet("versions") || "[]").filter(
		(v) => v.version !== version
	);
	const notes = releaseNotes(version);
	if (!notes) {
		console.warn(`No readme.txt changelog section for ${version} — publishing without notes.`);
	}
	versions.push({ version, sha1, time: new Date().toISOString(), ...(notes ? { notes } : {}) });
	versions.sort((a, b) =>
		a.version.localeCompare(b.version, undefined, { numeric: true })
	);
	kvPutJson("versions", versions);

	console.log(`Published ${version}. Available versions: ${versions.map((v) => v.version).join(", ")}`);
}

function createToken(label) {
	if (!label) {
		console.error("Usage: node bin/publish-composer.mjs token <label>");
		process.exit(1);
	}
	const token = `gp_${randomBytes(24).toString("hex")}`;
	kvPutJson(`token:${token}`, { label, created: new Date().toISOString() });
	console.log(`Token for "${label}" (store it now — it is not retrievable later):\n\n  ${token}\n`);
}

const [, , command, ...args] = process.argv;
switch (command) {
	case "publish":
	case undefined:
		publish();
		break;
	case "token":
		createToken(args[0]);
		break;
	case "list":
		console.log(kvGet("versions") || "[]");
		break;
	default:
		console.error(`Unknown command: ${command}`);
		process.exit(1);
}
