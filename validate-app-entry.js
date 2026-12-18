#!/usr/bin/env node

/**
 * Validate App Entry Script
 *
 * Usage: node validate-app-entry.js <app-name>
 * Example: node validate-app-entry.js dsub
 */

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

// Detect if running in CI environment
const isCI = process.env.CI === "true" || process.env.GITHUB_ACTIONS === "true";

// Minimum stars an open source app's public repository should have.
// Keep in sync with content/en/docs/developers/adding-apps.md
const MIN_REPO_STARS = 15;

// How long a closed source app must have been on a store, and how many
// ratings it must have there. Keep in sync with
// content/en/docs/developers/adding-apps.md
const MIN_STORE_AGE_MONTHS = 2;
const MIN_STORE_RATINGS = 10;
// Windows and Roku users rarely rate apps, so only the age applies on the
// Microsoft Store and the Roku Channel Store.
const MIN_AGE_ONLY_STORE_RATINGS = 0;
const STORE_RULE = `at least ${MIN_STORE_AGE_MONTHS} months on the store and at least ${MIN_STORE_RATINGS} ratings there (the Microsoft Store and the Roku Channel Store need only the age)`;

// Limits every catalog image must meet. convert-app-images.js produces
// images within them. Keep in sync with content/en/docs/developers/adding-apps.md
const MAX_IMAGE_DIMENSION = 1200;
const MAX_IMAGE_KB = 500;

const KEBAB_CASE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// Words an entry must not contain: tools that get music illegally. Matched
// anywhere in index.yaml, case-insensitive. Keep in sync with
// content/en/docs/developers/adding-apps.md
const REJECTED_WORDS = [
  "lidarr",
  "aurral",
  "octo-fiesta",
  "octofiesta",
  "allstarr",
  "musicseerr",
  "tubifarry",
  "soularr",
  "slskd",
  "soulseek",
  "dromeport",
  "spotiflac",
  "soulbeet",
  "soulsync",
  "musicgrabber",
  "musikat",
  "navidrofm",
  "deemix",
  "spotdl",
  "streamrip",
  "zotify",
  "yt-dlp",
];

// App Store pages pick the platform from the "platform" query param, and
// show the iPhone version without it. Apple only knows iphone, ipad, mac
// and tv; any other value, such as "appleTV", also falls back to iPhone.
const APPLE_STORE_HOSTS = ["apps.apple.com", "itunes.apple.com"];
const MICROSOFT_STORE_HOSTS = ["apps.microsoft.com", "www.microsoft.com"];
const APPLE_STORE_PLATFORMS = {
  ios: { allowed: ["iphone", "ipad"], required: false },
  macos: { allowed: ["mac"], required: true },
  tvos: { allowed: ["tv"], required: true },
};

// Hosts known to expose a star count, so a lookup that comes back empty there
// is a broken check rather than an unsupported forge
const KNOWN_STAR_HOSTS = ["github.com", "gitlab.com", "codeberg.org"];

const USER_AGENT = "Navidrome-App-Validator/1.0";
// Deadline for a whole request, not a per-socket idle timer
const REQUEST_TIMEOUT = 10000; // 10 seconds

// A host that resolves to nothing is worth reporting; a dropped connection is
// noise, so it is ignored the way the URL check has always ignored it
const UNREACHABLE_ERROR_CODES = ["ENOTFOUND", "ECONNREFUSED"];
const TRANSIENT_ERROR_CODES = ["ETIMEDOUT", "ECONNRESET"];

// Classify a request that produced no response. fetch reports network trouble
// as a TypeError and keeps the real code and message on the cause.
function classifyRequestError(err) {
  if (err.name === "TimeoutError") return { kind: "timeout" };

  const cause = err.cause || err;
  if (UNREACHABLE_ERROR_CODES.includes(cause.code)) {
    return { kind: "unreachable" };
  }
  if (TRANSIENT_ERROR_CODES.includes(cause.code)) return { kind: "transient" };

  return { kind: "failed", message: cause.message || err.message };
}

// Release the connection for a reply whose body will never be read. A HEAD
// reply has no body at all, hence the optional chain.
function discardBody(res) {
  return res.body?.cancel().catch(() => {});
}

// Token that lifts the anonymous GitHub API rate limit. HUGO_GITHUB_TOKEN is
// the name the site build already uses, see layouts/partials/last-updated/
function githubToken() {
  return process.env.GITHUB_TOKEN || process.env.HUGO_GITHUB_TOKEN;
}

// Run a git command, reporting only whether it succeeded
function gitSucceeds(args) {
  try {
    execFileSync("git", args, { stdio: "ignore" });
    return true;
  } catch (err) {
    return false;
  }
}

// The branch a new entry would be merged into. GITHUB_BASE_REF is set by
// GitHub Actions on pull requests; the rest covers local runs.
let cachedBaseRef;
function baseRef() {
  if (cachedBaseRef !== undefined) return cachedBaseRef;

  const candidates = [
    process.env.VALIDATE_BASE_REF,
    process.env.GITHUB_BASE_REF && `origin/${process.env.GITHUB_BASE_REF}`,
    "origin/master",
    "master",
  ].filter(Boolean);

  cachedBaseRef =
    candidates.find((ref) =>
      // Resolve the ref first: cat-file alone cannot tell a missing ref from a
      // missing path, and those two must not mean the same thing here
      gitSucceeds(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`])
    ) || null;

  return cachedBaseRef;
}

// Is this entry absent from the base branch? Rules that only bind new entries
// ask this. Whenever git cannot answer - no repo, shallow clone, unknown base
// ref - the answer is "not new", so a rule can never block an existing entry.
function isNewApp(appName) {
  const ref = baseRef();
  if (!ref) return false;

  return !gitSucceeds([
    "cat-file",
    "-e",
    `${ref}:assets/apps/${appName}/index.yaml`,
  ]);
}

// Single HTTP entry point for every check in this file. Never throws -
// validation is advisory, so a broken host must not abort the run. Returns
// { res } for any reply, or { error } when nothing came back.
async function request(
  url,
  { method = "GET", redirect = "follow", headers = {} } = {}
) {
  try {
    const res = await fetch(url, {
      method,
      redirect,
      headers: { "User-Agent": USER_AGENT, ...headers },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });
    return { res };
  } catch (err) {
    return { error: classifyRequestError(err) };
  }
}

// Status-only request. Redirects are reported rather than followed, and any
// body that does come back is dropped rather than read.
async function requestStatus(url, method) {
  const { res, error } = await request(url, { method, redirect: "manual" });
  if (res) await discardBody(res);
  return { status: res?.status, error };
}

// Fetch and parse a JSON endpoint. Never throws. Returns the status next to
// the body, so callers can tell "this host has no such API" (404, or a
// non-JSON reply) from "the lookup failed" (no answer, throttled, server
// error). A null status means nothing usable came back at all.
async function fetchJson(url) {
  const headers = { Accept: "application/json" };

  // CI runners share outbound IPs, so anonymous GitHub API calls can be
  // throttled by unrelated traffic. Authenticate whenever a token is around.
  const token = githubToken();
  if (token && url.startsWith("https://api.github.com/")) {
    headers.Authorization = `Bearer ${token}`;
  }

  const { res, error } = await request(url, { headers });
  if (error) return { status: null, json: null, error };

  if (!res.ok) {
    await discardBody(res);
    return { status: res.status, json: null };
  }

  try {
    return { status: res.status, json: await res.json() };
  } catch (err) {
    // Timing out mid-body is a failed lookup; anything else means the host
    // answered with something that is not JSON, so it lacks this API
    if (err.name === "TimeoutError") {
      return { status: null, json: null, error: classifyRequestError(err) };
    }
    return { status: res.status, json: null };
  }
}

// Fetch a page as text. Never throws. Same status contract as fetchJson.
async function fetchText(url) {
  const { res, error } = await request(url);
  if (error) return { status: null, text: null, error };

  if (!res.ok) {
    await discardBody(res);
    return { status: res.status, text: null };
  }

  try {
    return { status: res.status, text: await res.text() };
  } catch (err) {
    return { status: null, text: null, error: classifyRequestError(err) };
  }
}

// Split a repo URL into the pieces the star lookup needs, or null when it
// cannot be parsed. Deep links such as /tree/<ref>/... or /-/blob/... and a
// trailing .git are trimmed so the repository itself is left.
function parseRepoUrl(repoUrl) {
  let parsedUrl;
  try {
    parsedUrl = new URL(repoUrl);
  } catch (err) {
    return null;
  }

  return {
    host: parsedUrl.hostname.replace(/^www\./, ""),
    origin: parsedUrl.origin,
    repoPath: parsedUrl.pathname
      .replace(/\.git$/, "")
      .replace(/\/(-|tree|blob|src|commit)\/.*$/, "")
      .replace(/^\/+|\/+$/g, ""),
  };
}

// Build the API endpoints that can report a star count for a repo. GitHub
// gets a dedicated probe; any other host is tried as Gitea/Forgejo first and
// GitLab second, which covers Codeberg, self-hosted Gitea, and both
// gitlab.com and self-hosted GitLab.
function getStarProbes(repo) {
  const [owner, name] = repo.repoPath.split("/");
  if (!name) return [];

  const ownerRepo = `${owner}/${name}`;

  if (repo.host === "github.com") {
    return [
      {
        host: "api.github.com",
        url: `https://api.github.com/repos/${ownerRepo}`,
        field: "stargazers_count",
      },
    ];
  }

  return [
    {
      host: repo.host,
      url: `${repo.origin}/api/v1/repos/${ownerRepo}`,
      field: "stars_count",
    },
    {
      host: repo.host,
      // GitLab supports subgroups, so keep the full path here
      url: `${repo.origin}/api/v4/projects/${encodeURIComponent(
        repo.repoPath
      )}`,
      field: "star_count",
    },
  ];
}

// Explain why a probe could not answer, or return null when the host simply
// does not speak that API and the next probe should be tried. A 404 or a
// non-JSON reply means "wrong forge"; a timeout, throttle, or server error
// means the check itself is broken and must not pass silently.
function probeFailure(host, status, error) {
  // Reuse the vocabulary validateUrl already reports network trouble with
  if (error) {
    if (error.kind === "timeout") return `${host} request timed out`;
    if (error.kind === "unreachable") return `${host} appears unreachable`;
    if (error.kind === "transient") return `${host} dropped the connection`;
    return `${host} lookup failed: ${error.message}`;
  }

  if (status === 401) return `${host} rejected the token (401)`;
  if (status === 403 || status === 429) {
    return host === "api.github.com"
      ? `${host} rate limit reached, set GITHUB_TOKEN to raise it`
      : `${host} refused the request (${status})`;
  }
  if (status >= 500) return `${host} returned ${status}`;

  return null;
}

// Same rule the site renders with, see layouts/partials/app-card.html
function isOpenSource(data) {
  return Boolean(data.repoUrl) && data.isOpenSource !== false;
}

// Turn a store link into the lookup the age and ratings check needs, or null
// for a store that has no lookup here (TestFlight, Huawei, Garmin, ...).
// parse reads { releasedAt, ratings } from the reply, and returns null when it
// cannot; unreadable says what that null means for this store.
function parseStoreUrl(store) {
  let url;
  try {
    url = new URL(store);
  } catch (err) {
    return null;
  }

  if (APPLE_STORE_HOSTS.includes(url.hostname)) {
    // The id is the last path segment. A slug such as "id3-tag-player" is not.
    const id = url.pathname
      .split("/")
      .filter(Boolean)
      .pop()
      ?.match(/^id(\d+)$/)?.[1];
    if (!id) return null;
    // Ratings belong to one storefront. Without a country in the link, the
    // page and the lookup both default to the US one.
    const country =
      url.pathname.match(/^\/([a-z]{2})\//i)?.[1].toLowerCase() || "us";
    return {
      store: "App Store",
      key: `apple:${country}:${id}`,
      lookupUrl: `https://itunes.apple.com/lookup?id=${id}&country=${country}`,
      json: true,
      parse: parseAppleLookup,
      missing: `App Store has no such app in the "${country}" storefront (put the country the app is sold in into the link)`,
      unreadable: "the App Store reply has changed, and this script cannot read it",
    };
  }

  if (url.hostname === "play.google.com") {
    const id = url.searchParams.get("id");
    if (!id) return null;
    return {
      store: "Google Play",
      key: `play:${id}`,
      lookupUrl: `https://play.google.com/store/apps/details?id=${encodeURIComponent(
        id
      )}&hl=en&gl=US`,
      json: false,
      parse: parsePlayPage,
      unreadable: "the Google Play page has changed, and this script cannot read it",
    };
  }

  if (MICROSOFT_STORE_HOSTS.includes(url.hostname)) {
    // Links end in the product id: /detail/<id>, or /store/apps/<id> and
    // /p/<name>/<id> on the older microsoft.com pages. Store apps have
    // 12-character ids, and Win32 apps have 14-character ids that start with XP.
    const id = url.pathname
      .split("/")
      .filter(Boolean)
      .pop()
      ?.toUpperCase();
    if (!id || !/^([0-9A-Z]{12}|XP[0-9A-Z]{12})$/.test(id)) return null;
    return {
      store: "Microsoft Store",
      key: `microsoft:${id}`,
      // Not a documented API, but the one the Store app and winget use
      lookupUrl: `https://storeedgefd.dsx.mp.microsoft.com/v9.0/products/${id}?market=US&locale=en-us&deviceFamily=Windows.Desktop`,
      json: true,
      parse: parseMicrosoftProduct,
      minRatings: MIN_AGE_ONLY_STORE_RATINGS,
      unreadable: "the Microsoft Store reply has changed, and this script cannot read it",
    };
  }

  if (url.hostname === "channelstore.roku.com") {
    // Links are /details/<id>/<name>, where the id is two 32-digit hex numbers
    // joined by a colon. The lookup refuses the short numeric ids of old links.
    const id = url.pathname
      .replace(/%3A/gi, ":")
      .match(/\/details\/([0-9a-f]{32}:[0-9a-f]{32})(?:\/|$)/i)?.[1]
      .toLowerCase();
    if (!id) return null;
    return {
      store: "Roku Channel Store",
      key: `roku:${id}`,
      // Not a documented API, but the one the store's own pages use. It
      // answers 500 for an unknown id, so a dead link only gets a warning.
      lookupUrl: `https://channelstore.roku.com/api/v6/channels/detailsunion/${id}`,
      json: true,
      parse: parseRokuChannel,
      minRatings: MIN_AGE_ONLY_STORE_RATINGS,
      unreadable: "the Roku Channel Store reply has changed, and this script cannot read it",
    };
  }

  return null;
}

// Read the first release date and the rating count from a Microsoft Store
// product reply. Returns null when the reply has no product in it. Win32 (XP)
// apps have no release date in it, so their releasedAt is null.
function parseMicrosoftProduct(json) {
  const product = json?.Payload;
  if (!product || typeof product.RatingCount !== "number") return null;
  const releasedAt = product.ReleaseDateUtc
    ? new Date(product.ReleaseDateUtc)
    : null;
  return {
    releasedAt: releasedAt && !isNaN(releasedAt) ? releasedAt : null,
    ratings: product.RatingCount,
  };
}

// Read the first release date and the rating count from a Roku Channel Store
// reply. Returns null when the reply has no channel in it. An update
// moves modifiedDate and leaves publishedDate alone.
function parseRokuChannel(json) {
  const channel = json?.details;
  if (!channel || typeof channel.starRatingCount !== "number") return null;
  // The dates are in UTC, but do not say so
  const releasedAt = channel.publishedDate
    ? new Date(`${channel.publishedDate}Z`)
    : null;
  return {
    releasedAt: releasedAt && !isNaN(releasedAt) ? releasedAt : null,
    ratings: channel.starRatingCount,
  };
}

// Read the first release date and the rating count from an iTunes lookup
// reply. Returns { missing: true } when the storefront has no such app, and
// null when the reply cannot be read.
function parseAppleLookup(json) {
  if (!Array.isArray(json?.results)) return null;
  const app = json.results[0];
  if (!app) return { missing: true };
  const releasedAt = app.releaseDate ? new Date(app.releaseDate) : null;
  return {
    releasedAt: releasedAt && !isNaN(releasedAt) ? releasedAt : null,
    ratings: typeof app.userRatingCount === "number" ? app.userRatingCount : 0,
  };
}

// Read the first release date and the rating count from a Google Play app
// page. Play has no public API, so this reads the data block the page embeds
// for itself (ds:5). Returns null when that block is missing or has moved.
function parsePlayPage(html) {
  const match = html.match(
    /AF_initDataCallback\(\{key: 'ds:5',[\s\S]*?data:([\s\S]*?), sideChannel: \{\}\}\);<\/script/
  );
  if (!match) return null;

  let app;
  try {
    app = JSON.parse(match[1])?.[1]?.[2];
  } catch (err) {
    return null;
  }
  if (!Array.isArray(app)) return null;

  const seconds = app[10]?.[1]?.[0];
  // An app nobody has rated has no rating block at all
  const ratings = app[51]?.[2]?.[1];
  return {
    releasedAt: typeof seconds === "number" ? new Date(seconds * 1000) : null,
    ratings: typeof ratings === "number" ? ratings : 0,
  };
}

// The same day and time some months earlier, moved back to the last day of
// that month when it is shorter: 2 months before April 30 is February 28, not
// March 2 as a plain setUTCMonth gives. UTC, so daylight saving cannot move it.
function monthsBefore(date, months) {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() - months);
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)
  ).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

// List why a store listing falls short of the closed source rule. An empty
// list means it meets it.
function storeShortfalls(
  { releasedAt, ratings, minRatings = MIN_STORE_RATINGS },
  now = new Date()
) {
  const problems = [];

  // An unknown release date is not a shortfall: the caller asks for a check
  // by hand instead, since the listing might be old enough
  const cutoff = monthsBefore(now, MIN_STORE_AGE_MONTHS);
  if (releasedAt && releasedAt > cutoff) {
    problems.push(
      `it was released on ${releasedAt.toISOString().slice(0, 10)}, less than ${MIN_STORE_AGE_MONTHS} months ago`
    );
  }

  if (ratings < minRatings) {
    problems.push(
      `it has ${ratings} rating(s), below the minimum of ${minRatings}`
    );
  }

  return problems;
}

// Color codes for terminal output (disabled in CI)
const colors = isCI
  ? {
      reset: "",
      red: "",
      green: "",
      yellow: "",
      blue: "",
      cyan: "",
    }
  : {
      reset: "\x1b[0m",
      red: "\x1b[31m",
      green: "\x1b[32m",
      yellow: "\x1b[33m",
      blue: "\x1b[34m",
      cyan: "\x1b[36m",
    };

class AppValidator {
  constructor(appName, options = {}) {
    this.appName = appName;
    this.appDir = path.join(process.cwd(), "assets", "apps", appName);
    this.yamlPath = path.join(this.appDir, "index.yaml");
    this.schemaPath = path.join(
      process.cwd(),
      "assets",
      "apps",
      "app-schema.json"
    );
    this.errors = [];
    this.warnings = [];
    this.quiet = options.quiet || false;
  }

  log(message, color = "reset") {
    if (isCI) {
      // In CI, just output plain text
      console.log(message);
    } else {
      console.log(`${colors[color]}${message}${colors.reset}`);
    }
  }

  addError(message) {
    this.errors.push(message);
  }

  addWarning(message) {
    this.warnings.push(message);
  }

  // Check if app directory exists
  checkDirectory() {
    if (!fs.existsSync(this.appDir)) {
      this.addError(`App directory not found: ${this.appDir}`);
      return false;
    }

    // The rule binds new entries, so older folders named before it existed
    // only get a warning
    if (!KEBAB_CASE.test(this.appName)) {
      const message = `Folder name "${this.appName}" is not kebab-case (e.g. my-awesome-app)`;
      if (isNewApp(this.appName)) {
        this.addError(message);
      } else {
        this.addWarning(`${message} (existing entry, not blocking)`);
      }
    }
    return true;
  }

  // Check if index.yaml exists and is valid YAML
  async validateYaml() {
    if (!fs.existsSync(this.yamlPath)) {
      this.addError("index.yaml file not found");
      return null;
    }

    try {
      const yaml = require("js-yaml");
      const content = fs.readFileSync(this.yamlPath, "utf8");
      const data = yaml.load(content);
      return data;
    } catch (err) {
      this.addError(`Invalid YAML syntax: ${err.message}`);
      return null;
    }
  }

  // Validate against JSON Schema
  async validateSchema(data) {
    if (!data) return;

    try {
      const Ajv = require("ajv");
      const addFormats = require("ajv-formats");

      const ajv = new Ajv({ allErrors: true, strict: false });
      addFormats(ajv);

      const schema = JSON.parse(fs.readFileSync(this.schemaPath, "utf8"));
      const validate = ajv.compile(schema);
      const valid = validate(data);

      if (!valid) {
        validate.errors.forEach((err) => {
          const field = err.instancePath || "root";
          const message = err.message;
          const detail = err.params ? JSON.stringify(err.params) : "";
          this.addError(
            `Schema validation: ${field} ${message} ${detail}`.trim()
          );
        });
      }
    } catch (err) {
      this.addError(`Schema validation failed: ${err.message}`);
    }
  }

  // Check that image files exist and meet the catalog limits
  async validateImages(data) {
    if (!data || !data.screenshots) return;

    const images = [];
    if (data.screenshots.thumbnail) {
      images.push({ file: data.screenshots.thumbnail, label: "Thumbnail image" });
    }
    if (Array.isArray(data.screenshots.gallery)) {
      data.screenshots.gallery.forEach((file) =>
        images.push({ file, label: "Gallery image" })
      );
    }

    for (const image of images) {
      await this.validateImage(image);
    }
  }

  async validateImage({ file, label }) {
    const fullPath = path.join(this.appDir, file);
    if (!fs.existsSync(fullPath)) {
      this.addError(`${label} not found: ${file}`);
      return;
    }

    const sharp = require("sharp");
    let metadata;
    try {
      metadata = await sharp(fullPath).metadata();
    } catch (err) {
      this.addError(`${label} ${file} is not a readable image: ${err.message}`);
      return;
    }

    // Everything convert-app-images.js fixes goes into one error, with the
    // command that fixes it
    const problems = [];
    if (metadata.format !== "webp") {
      problems.push(`is ${metadata.format}, not WebP`);
    } else if (path.extname(file).toLowerCase() !== ".webp") {
      problems.push("is WebP but its name does not end in .webp");
    }

    const { width, height } = metadata;
    if (Math.max(width, height) > MAX_IMAGE_DIMENSION) {
      problems.push(
        `is ${width}x${height}px (maximum: ${MAX_IMAGE_DIMENSION}px on the longest side)`
      );
    }

    const sizeInKB = fs.statSync(fullPath).size / 1024;
    if (sizeInKB > MAX_IMAGE_KB) {
      problems.push(
        `is ${Math.round(sizeInKB)}KB (maximum: ${MAX_IMAGE_KB}KB)`
      );
    }

    if (problems.length > 0) {
      this.addError(
        `${label} ${file} ${problems.join(", ")}. Fix with: npm run convert:images ${this.appName}`
      );
    }
  }

  // Check that index.yaml does not mention a tool that gets music illegally
  validateRejectedWords() {
    let content;
    try {
      content = fs.readFileSync(this.yamlPath, "utf8").toLowerCase();
    } catch {
      return; // validateYaml already reported it
    }

    const found = REJECTED_WORDS.filter((word) => content.includes(word));
    if (found.length === 0) return;

    const message = `index.yaml mentions ${found.map((w) => `"${w}"`).join(", ")}. Entries must not mention piracy or tools that get music illegally`;
    if (isNewApp(this.appName)) {
      this.addError(message);
    } else {
      this.addWarning(`${message} (existing entry, not blocking)`);
    }
  }

  // Check for image files in the app folder that are not referenced in index.yaml
  validateDanglingImages(data) {
    if (!data) return;

    // Collect all images referenced by the entry
    const referenced = new Set();
    if (data.screenshots) {
      if (data.screenshots.thumbnail) {
        referenced.add(data.screenshots.thumbnail);
      }
      if (Array.isArray(data.screenshots.gallery)) {
        data.screenshots.gallery.forEach((img) => referenced.add(img));
      }
    }

    const imageExtensions = [".png", ".webp", ".jpg", ".jpeg"];

    let files;
    try {
      files = fs.readdirSync(this.appDir, { withFileTypes: true });
    } catch (err) {
      this.addError(`Unable to read app directory: ${err.message}`);
      return;
    }

    files.forEach((dirent) => {
      if (!dirent.isFile()) return;
      const ext = path.extname(dirent.name).toLowerCase();
      if (!imageExtensions.includes(ext)) return;
      if (!referenced.has(dirent.name)) {
        this.addError(
          `Dangling image not referenced in index.yaml: ${dirent.name}`
        );
      }
    });
  }

  // Validate URL (checks if it's reachable)
  async validateUrl(url, description) {
    if (!url) return;

    // Basic URL format check
    try {
      new URL(url);
    } catch (err) {
      this.addError(`Invalid URL format for ${description}: ${url}`);
      return;
    }

    // HEAD is enough to prove a URL resolves, and is cheaper than GET
    let { status, error } = await requestStatus(url, "HEAD");

    // Retry with GET if the server doesn't support HEAD
    if (status === 405) {
      ({ status, error } = await requestStatus(url, "GET"));
      // Only a timeout on the retry is worth reporting
      if (error && error.kind !== "timeout") return;
    }

    if (error) {
      if (error.kind === "timeout") {
        this.addWarning(`${description} request timed out: ${url}`);
      } else if (error.kind === "unreachable") {
        this.addWarning(`${description} appears unreachable: ${url}`);
      } else if (error.kind === "failed") {
        this.addWarning(`${description} validation failed: ${error.message}`);
      }
      // "transient" stays quiet on purpose: a dropped connection says more
      // about the network than about the URL. validateRepoStars is stricter,
      // because a star lookup that fails quietly would look like a clean pass.
      return;
    }

    // A redirect still proves the URL resolves, so only 4xx/5xx is a problem
    if (status >= 400) {
      this.addWarning(`${description} returned status ${status}: ${url}`);
    }
  }

  // Validate all URLs in the app data
  async validateUrls(data) {
    if (!data) return;

    const urlChecks = [];

    // For a closed source app, validateStoreListings already fetches each
    // Google Play page and reports a missing app. A second request to the
    // same page only spends Play's rate limit, so skip it here.
    const playLookups = new Set();
    if (!isOpenSource(data) && data.platforms) {
      for (const platform of Object.values(data.platforms)) {
        const listing = parseStoreUrl(platform?.store);
        if (listing?.store === "Google Play") playLookups.add(listing.key);
      }
    }
    // Only a link to the page the lookup fetches can skip its own check:
    // https://play.google.com/store/apps/details. Any other origin (http, a
    // port) or path still gets checked, even with the same app id.
    const lookedUp = (url) => {
      let parsed;
      try {
        parsed = new URL(url);
      } catch (err) {
        return false;
      }
      if (
        parsed.origin !== "https://play.google.com" ||
        parsed.pathname !== "/store/apps/details"
      ) {
        return false;
      }
      return playLookups.has(parseStoreUrl(url)?.key);
    };

    // Main app URL
    if (data.url && !lookedUp(data.url)) {
      urlChecks.push(this.validateUrl(data.url, "App URL"));
    }

    // Repository URL
    if (data.repoUrl) {
      urlChecks.push(this.validateUrl(data.repoUrl, "Repository URL"));
    }

    // Platform store URLs
    if (data.platforms) {
      ["android", "ios", "macos"].forEach((platform) => {
        if (
          data.platforms[platform] &&
          typeof data.platforms[platform] === "object"
        ) {
          const store = data.platforms[platform].store;
          if (store && !lookedUp(store)) {
            urlChecks.push(
              this.validateUrl(
                data.platforms[platform].store,
                `${platform} store URL`
              )
            );
          }
        }
      });
    }

    await Promise.all(urlChecks);
  }

  // Check that each App Store link opens the page for its own platform
  validateAppleStoreUrls(data) {
    if (!data || !data.platforms) return;

    // The rule binds new entries, so older links only get a warning
    const report = (message) =>
      isNewApp(this.appName)
        ? this.addError(message)
        : this.addWarning(`${message} (existing entry, not blocking)`);

    for (const [platform, rule] of Object.entries(APPLE_STORE_PLATFORMS)) {
      const store = data.platforms[platform]?.store;
      if (typeof store !== "string") continue;

      let url;
      try {
        url = new URL(store);
      } catch (err) {
        continue; // validateUrl already reports a malformed URL
      }
      if (!APPLE_STORE_HOSTS.includes(url.hostname)) continue;

      const value = url.searchParams.get("platform");
      const expected = rule.allowed.map((v) => `?platform=${v}`).join(" or ");
      if (value === null) {
        if (rule.required) {
          report(
            `${platform} store URL must include ${expected}, or it can open the iPhone page: ${store}`
          );
        }
      } else if (!rule.allowed.includes(value)) {
        report(
          `${platform} store URL has ?platform=${value}, but it must be ${expected}: ${store}`
        );
      }
    }
  }

  // Warn when an open source app's public repository has too few stars.
  // Hosts without a usable star API (cgit, tangled, ...) are skipped silently.
  async validateRepoStars(data) {
    if (!data || !isOpenSource(data)) return;

    const repo = parseRepoUrl(data.repoUrl);
    if (!repo) return; // validateUrl already reports a malformed repoUrl

    let failure = null;

    for (const probe of getStarProbes(repo)) {
      const { status, json, error } = await fetchJson(probe.url);
      const stars = json?.[probe.field];

      if (typeof stars === "number") {
        if (stars < MIN_REPO_STARS) {
          // The rule binds new entries. An app already on the base branch
          // keeps a warning, so the rule cannot block a PR that merely
          // touches it - its star count can drop long after it was merged.
          if (isNewApp(this.appName)) {
            this.addError(
              `Repository has ${stars} star(s), below the required minimum of ${MIN_REPO_STARS}: ${data.repoUrl}`
            );
          } else {
            this.addWarning(
              `Repository has ${stars} star(s), below the minimum of ${MIN_REPO_STARS} (existing entry, not blocking): ${data.repoUrl}`
            );
          }
        }
        return;
      }

      failure ??= probeFailure(probe.host, status, error);
    }

    // Keeping quiet here would make a broken lookup look like a clean pass, so
    // say so - but only when the host was supposed to be able to answer
    if (!failure && !KNOWN_STAR_HOSTS.includes(repo.host)) return;

    const reason = failure ? ` - ${failure}` : "";
    this.addWarning(
      `Could not verify the star count (minimum ${MIN_REPO_STARS}): ${data.repoUrl}${reason}`
    );
  }

  // A closed source app must have one store listing that is old enough and
  // has enough ratings. Only the App Store, Google Play, the Microsoft Store
  // and the Roku Channel Store count, because only they can be looked up.
  // Links to other stores (TestFlight is a beta, not a store) cannot make an
  // app pass.
  async validateStoreListings(data) {
    if (!data || !data.platforms || isOpenSource(data)) return;

    // The rule binds new entries, so older ones only get a warning
    const report = (message) =>
      isNewApp(this.appName)
        ? this.addError(message)
        : this.addWarning(`${message} (existing entry, not blocking)`);

    const stores = Object.values(data.platforms)
      .map((platform) => platform?.store)
      .filter((store) => typeof store === "string");

    if (stores.length === 0) {
      report(
        "Closed source apps must be published on an app store, but no store link was found"
      );
      return;
    }

    // iPhone and Mac links often point to the same listing, so look each up once
    const listings = new Map();
    for (const store of stores) {
      const listing = parseStoreUrl(store);
      if (listing && !listings.has(listing.key)) {
        listings.set(listing.key, { ...listing, url: store });
      }
    }

    if (listings.size === 0) {
      report(
        `Closed source apps must be on the App Store, Google Play, the Microsoft Store or the Roku Channel Store, so their age and ratings can be checked. Found only: ${stores.join(
          ", "
        )}`
      );
      return;
    }

    // Look up every listing, even after one passes: validateUrls skips the
    // Google Play links this fetches, so this is their only check
    const results = await Promise.all(
      [...listings.values()].map(async (listing) => ({
        listing,
        result: await this.lookUpListing(listing),
      }))
    );

    let passed = false;
    const shortfalls = [];
    // Lookups that could not answer. One of them might be the listing that
    // passes, so they turn a failing verdict into a warning. A store that
    // says the app does not exist is an answer, not one of these: otherwise a
    // dead link would be an easy way around the rule.
    const failures = [];
    const deadLinks = [];
    for (const { listing, result } of results) {
      if (result.failure) {
        failures.push(`${listing.url} - ${result.failure}`);
        continue;
      }
      if (result.missing) {
        const reason = `${listing.url} - ${listing.missing || `${listing.store} has no such app`}`;
        shortfalls.push(reason);
        deadLinks.push(reason);
        continue;
      }
      const problems = storeShortfalls({
        ...result,
        minRatings: listing.minRatings,
      });
      if (problems.length > 0) {
        shortfalls.push(`${listing.url} - ${problems.join(", ")}`);
      } else if (!result.releasedAt) {
        failures.push(
          `${listing.url} - the store does not give its release date, so check its age by hand`
        );
      } else {
        passed = true;
      }
    }

    // One good listing is enough, but a link that does not load is still
    // worth a warning, as the URL check would have given
    if (passed) {
      for (const problem of [...deadLinks, ...failures]) {
        this.addWarning(`Store listing could not be loaded: ${problem}`);
      }
      return;
    }

    if (failures.length > 0) {
      this.addWarning(
        `Could not verify that a store listing has ${STORE_RULE}: ${[
          ...failures,
          ...shortfalls,
        ].join("; ")}`
      );
      return;
    }

    report(
      `Closed source apps need ${STORE_RULE}. No store listing meets this: ${shortfalls.join(
        "; "
      )}`
    );
  }

  // Look up one store listing. Returns { releasedAt, ratings }, { missing }
  // when the store has no such app, or { failure } when it could not answer.
  async lookUpListing(listing) {
    const host = new URL(listing.lookupUrl).hostname;
    const { status, json, text, error } = listing.json
      ? await fetchJson(listing.lookupUrl)
      : await fetchText(listing.lookupUrl);

    if (status === 404) return { missing: true };
    const body = listing.json ? json : text;
    if (!body) {
      // A 200 without a body here is a reply fetchJson could not parse
      if (status >= 200 && status < 300) return { failure: listing.unreadable };
      return {
        failure:
          probeFailure(host, status, error) || `${host} returned ${status}`,
      };
    }
    return listing.parse(body) || { failure: listing.unreadable };
  }

  // Main validation method
  async validate() {
    if (!this.quiet) {
      if (isCI) {
        console.log(`App: ${this.appName}`);
      } else {
        this.log(
          `\nValidating app: ${colors.cyan}${this.appName}${colors.reset}\n`
        );
      }
    }

    // Check directory
    if (!this.checkDirectory()) {
      return this.printResults();
    }

    // Validate YAML
    const data = await this.validateYaml();

    // Validate against schema
    await this.validateSchema(data);

    // Check for piracy tools
    this.validateRejectedWords();

    // Validate images
    await this.validateImages(data);

    // Check for dangling (unreferenced) images
    this.validateDanglingImages(data);

    // Check that App Store links select the right platform
    this.validateAppleStoreUrls(data);

    // Validate URLs
    if (!isCI && !this.quiet) {
      this.log("Checking URLs (this may take a moment)...", "blue");
    }
    // These only read data and append messages, so they can run together
    await Promise.all([
      this.validateUrls(data),
      this.validateRepoStars(data),
      this.validateStoreListings(data),
    ]);

    return this.printResults();
  }

  // Print validation results
  printResults() {
    if (this.errors.length === 0 && this.warnings.length === 0) {
      if (!this.quiet) {
        if (isCI) {
          console.log("Status: PASSED ✅");
        } else {
          console.log("");
          this.log(
            "✅ Validation passed! No errors or warnings found.",
            "green"
          );
        }
      }
      return 0;
    }

    if (isCI) {
      console.log("Status: FAILED ❌\n");
    }

    if (this.errors.length > 0) {
      if (isCI) {
        console.log(`Errors (${this.errors.length}):`);
        this.errors.forEach((error, index) => {
          console.log(`  ${index + 1}. ${error}`);
        });
      } else {
        this.log(`\n❌ Found ${this.errors.length} error(s):`, "red");
        this.errors.forEach((error, index) => {
          this.log(`  ${index + 1}. ${error}`, "red");
        });
      }
    }

    if (this.warnings.length > 0) {
      if (isCI) {
        console.log(`\nWarnings (${this.warnings.length}):`);
        this.warnings.forEach((warning, index) => {
          console.log(`  ${index + 1}. ${warning}`);
        });
      } else {
        this.log(`\n⚠️  Found ${this.warnings.length} warning(s):`, "yellow");
        this.warnings.forEach((warning, index) => {
          this.log(`  ${index + 1}. ${warning}`, "yellow");
        });
      }
    }

    console.log("");
    return this.errors.length > 0 ? 1 : 0;
  }
}

// Main execution
async function main() {
  // Parse arguments
  const args = process.argv.slice(2);
  const quiet = args.includes("-q") || args.includes("--quiet");
  const appName = args.find((arg) => !arg.startsWith("-"));

  // Check for required dependencies
  const requiredModules = ["js-yaml", "ajv", "ajv-formats", "sharp"];
  const missingModules = [];

  for (const mod of requiredModules) {
    try {
      require.resolve(mod);
    } catch (e) {
      missingModules.push(mod);
    }
  }

  if (missingModules.length > 0) {
    console.error(
      `${colors.red}Error: Missing required dependencies${colors.reset}`
    );
    console.log(`\nPlease install the following packages:`);
    console.log(`  npm install ${missingModules.join(" ")}\n`);
    process.exit(1);
  }

  // If no app name provided, validate all apps
  if (!appName) {
    const appsDir = path.join(process.cwd(), "assets", "apps");

    if (!fs.existsSync(appsDir)) {
      console.error(
        `${colors.red}Error: Apps directory not found: ${appsDir}${colors.reset}`
      );
      process.exit(1);
    }

    const appDirs = fs
      .readdirSync(appsDir, { withFileTypes: true })
      .filter((dirent) => dirent.isDirectory() && dirent.name !== "_template")
      .map((dirent) => dirent.name)
      .sort();

    if (appDirs.length === 0) {
      console.log("No app entries found to validate");
      process.exit(0);
    }

    // One GitHub API call per app busts the 60/hour anonymous limit, which
    // would turn every star check into an "unverified" warning. Say it once
    // here rather than once per app.
    if (!githubToken()) {
      console.log(
        `${colors.yellow}Note:${colors.reset} checking every app needs a GitHub token.`
      );
      console.log(
        "Without one the anonymous API limit runs out and star counts stay unverified."
      );
      console.log("  export GITHUB_TOKEN=$(gh auth token)\n");
    }

    if (!quiet) {
      console.log(`Validating ${appDirs.length} app(s)...\n`);
    }

    let totalErrors = 0;
    let failedApps = [];

    for (const app of appDirs) {
      const validator = new AppValidator(app, { quiet });
      const exitCode = await validator.validate();

      if (exitCode !== 0) {
        totalErrors++;
        failedApps.push(app);
      }

      // Add separator between apps (except for last one) when not quiet
      if (!quiet && app !== appDirs[appDirs.length - 1]) {
        console.log("\n" + "=".repeat(60) + "\n");
      }
    }

    console.log("\n" + "=".repeat(60));
    console.log("\nValidation Summary:");
    console.log(`  Total apps: ${appDirs.length}`);
    console.log(`  Passed: ${appDirs.length - totalErrors}`);
    console.log(`  Failed: ${totalErrors}`);

    if (failedApps.length > 0) {
      console.log(`\nFailed apps: ${failedApps.join(", ")}`);
    }

    process.exit(totalErrors > 0 ? 1 : 0);
  }

  // Single app validation
  const validator = new AppValidator(appName, { quiet });
  const exitCode = await validator.validate();
  process.exit(exitCode);
}

main().catch((err) => {
  console.error(`${colors.red}Unexpected error: ${err.message}${colors.reset}`);
  process.exit(1);
});
