/**
 * Private Composer repository for glidepress/glidepress-slider.
 *
 * Routes (all require HTTP basic auth; the password is the access token):
 *   GET /packages.json                        Composer metadata for all published versions
 *   GET /dist/glidepress-slider-<ver>.zip     Dist archive for one version
 *
 * KV schema (binding REPO):
 *   token:<token>  -> JSON { "label": "..." }   access tokens
 *   versions       -> JSON [ { "version", "sha1", "time" }, ... ]
 *   dist:<version> -> zip binary
 */

const PACKAGE = "glidepress/glidepress-slider";

async function authorize(request, env) {
	const header = request.headers.get("Authorization") || "";
	const [scheme, encoded] = header.split(" ");
	if (scheme !== "Basic" || !encoded) return null;
	let decoded;
	try {
		decoded = atob(encoded);
	} catch {
		return null;
	}
	// Username is ignored; the token is the basic-auth password.
	const token = decoded.slice(decoded.indexOf(":") + 1);
	if (!token) return null;
	return env.REPO.get(`token:${token}`, "json");
}

function unauthorized() {
	return new Response("Unauthorized", {
		status: 401,
		headers: { "WWW-Authenticate": 'Basic realm="glidepress-composer"' },
	});
}

export default {
	async fetch(request, env) {
		if (request.method !== "GET") {
			return new Response("Method not allowed", { status: 405 });
		}

		const url = new URL(request.url);
		const auth = await authorize(request, env);
		if (!auth) return unauthorized();

		if (url.pathname === "/packages.json") {
			const versions = (await env.REPO.get("versions", "json")) || [];
			const releases = versions.map((v) => ({
				name: PACKAGE,
				version: v.version,
				type: "wordpress-plugin",
				require: { php: ">=7.4" },
				dist: {
					type: "zip",
					url: `${url.origin}/dist/glidepress-slider-${v.version}.zip`,
					shasum: v.sha1,
				},
				time: v.time,
			}));
			return new Response(
				JSON.stringify({ packages: { [PACKAGE]: releases } }),
				{
					headers: {
						"Content-Type": "application/json",
						"Cache-Control": "no-store",
					},
				}
			);
		}

		const match = url.pathname.match(
			/^\/dist\/glidepress-slider-([\w.-]+)\.zip$/
		);
		if (match) {
			const zip = await env.REPO.get(`dist:${match[1]}`, "stream");
			if (!zip) return new Response("Not found", { status: 404 });
			return new Response(zip, {
				headers: {
					"Content-Type": "application/zip",
					"Cache-Control": "private, max-age=31536000, immutable",
				},
			});
		}

		return new Response("Not found", { status: 404 });
	},
};
