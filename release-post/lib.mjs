// Shared helpers for the release post scripts. No npm dependencies: Node 24+ only.
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const RELEASES_DIR = "content/en/blog/releases";

// The same in every post, after "Credits". generate-post.mjs adds it, so the model never writes it.
export const SUPPORT_FOOTER = `## Support Navidrome ❤️ {#support-navidrome}

Navidrome is free and open source, and releases like this one happen thanks to the support of
some **awesome people**. Want to be one of them? You can back the project on
[Open Collective](https://opencollective.com/navidrome), or support the lead developer on
[Ko-fi](https://ko-fi.com/deluan).

Don't want to set up and run Navidrome yourself? One of our
[hosting partners](/docs/installation/managed/) can run it for you, and part of what you pay
goes to the project.`;

// The sentence that ends the narration, so listeners get the same nudge.
export const SUPPORT_NARRATION = "Navidrome is free and open source. If you enjoy it, please consider supporting the project. The links are in the post.";

// Where content is written. Tests point it at a temporary folder.
export function contentRoot() {
  return process.env.RELEASE_POST_CONTENT_ROOT || REPO_ROOT;
}

// Only stable Navidrome tags. Anything else (prereleases, odd input) is rejected early,
// because the tag ends up in paths, branch names and shell commands.
const TAG_RE = /^v(\d+)\.(\d+)\.(\d+)$/;

export function parseTag(tag) {
  const m = TAG_RE.exec(String(tag ?? "").trim());
  if (!m) throw new Error(`Not a stable Navidrome release tag: ${JSON.stringify(tag)}`);
  return { tag: m[0], major: +m[1], minor: +m[2], patch: +m[3] };
}

// The page bundle that holds the post, its narration and its audio.
export function bundleDir(tag) {
  return path.posix.join(RELEASES_DIR, parseTag(tag).tag);
}

// Branch names are "release-post/<tag>".
export function tagFromBranch(branch) {
  const prefix = "release-post/";
  if (!String(branch).startsWith(prefix)) throw new Error(`Not a release post branch: ${branch}`);
  return parseTag(branch.slice(prefix.length)).tag;
}

// The GitHub release that holds the audio and media of a post (see assets.mjs). Big files stay
// out of git this way.
export function mediaReleaseTag(tag) {
  return `blog-media-${parseTag(tag).tag}`;
}

// A file in one of those releases. The page links to these URLs, so nothing else is accepted.
export const RELEASE_ASSET_URL = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/releases\/download\/blog-media-v\d+\.\d+\.\d+\/[\w.-]+$/;

export function slugFor(tag) {
  return `navidrome-${parseTag(tag).tag.replaceAll(".", "-")}`;
}

// Text used for the audio hash. Whitespace changes alone must not cause a new (paid) recording.
export function normalizeNarration(text) {
  return String(text)
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n\n");
}

export function narrationHash(text) {
  return createHash("sha256").update(normalizeNarration(text)).digest("hex");
}

// Splits narration into chunks of at most maxChars, on paragraph and then sentence borders.
export function chunkText(text, maxChars) {
  const pieces = [];
  for (const para of normalizeNarration(text).split("\n\n")) {
    if (para.length <= maxChars) {
      pieces.push(para);
      continue;
    }
    let current = "";
    // Split after sentence punctuation that is followed by a space, so "0.65.0" stays whole.
    for (const sentence of para.split(/(?<=[.!?]["')\]]*)\s+/)) {
      const s = sentence.trim();
      if (s.length > maxChars) throw new Error(`A sentence is longer than ${maxChars} characters`);
      if (current && current.length + 1 + s.length > maxChars) {
        pieces.push(current);
        current = s;
      } else {
        current = current ? `${current} ${s}` : s;
      }
    }
    if (current) pieces.push(current);
  }
  // Merge small neighbours so we make as few API calls as possible.
  const chunks = [];
  for (const p of pieces) {
    const last = chunks.at(-1);
    if (last !== undefined && last.length + 2 + p.length <= maxChars) chunks[chunks.length - 1] = `${last}\n\n${p}`;
    else chunks.push(p);
  }
  return chunks;
}

function words(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

// Word-level similarity (0..1) between the script and what the voice model says it read.
// Used to catch a realtime model that improvises instead of reading the script.
export function wordSimilarity(a, b) {
  const x = words(a);
  const y = words(b);
  if (!x.length && !y.length) return 1;
  if (!x.length || !y.length) return 0;
  let prev = new Array(y.length + 1).fill(0);
  for (let i = 1; i <= x.length; i++) {
    const cur = new Array(y.length + 1).fill(0);
    for (let j = 1; j <= y.length; j++) {
      cur[j] = x[i - 1] === y[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    }
    prev = cur;
  }
  return (2 * prev[y.length]) / (x.length + y.length);
}

// The front matter keys renderIndex writes. Keys such as url, aliases, layout or outputs change
// where and how the page is published, so a post may not add them.
const FRONT_MATTER_KEYS = new Set(["title", "linkTitle", "date", "description", "slug", "author", "release", "release_url", "build"]);

export function splitPost(indexMd) {
  const text = String(indexMd).replace(/\r\n/g, "\n");
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  return m ? { frontMatter: m[1], body: text.slice(m[0].length) } : null;
}

export function checkFrontMatter(frontMatter) {
  const problems = [];
  let key = null;
  let unpublished = false;
  for (const line of frontMatter.split("\n")) {
    if (!line.trim() || /^\s*#/.test(line)) continue;
    const top = /^([^\s#][^:]*):(.*)$/.exec(line);
    if (top) {
      key = top[1].trim();
      if (!FRONT_MATTER_KEYS.has(key)) problems.push(`front matter has a key it must not have: ${key}`);
      else if (key === "build" && top[2].trim()) problems.push("front matter build must be a block with only publishResources: false");
    } else if (/^\s/.test(line) && key) {
      // Only build has nested keys, and only this one.
      if (key !== "build") continue;
      if (/^\s+publishResources:\s*false\s*(#.*)?$/.test(line)) unpublished = true;
      else problems.push(`front matter build has a setting it must not have: ${line.trim()}`);
    } else {
      problems.push(`front matter has a line that is not a key: ${line.trim()}`);
    }
  }
  if (!unpublished) problems.push("front matter lost build.publishResources: false");
  // YAML turns escapes such as \u003c or \x3c into "<" after this check reads the text. Only the
  // escapes that yamlString writes for text are allowed. YAML tags (!!binary) and aliases are
  // other ways to hide a value, and renderIndex writes none.
  const escapes = [...frontMatter.matchAll(/\\(.)/gs)].map((x) => x[1]).filter((c) => !`"\\/nrt`.includes(c));
  if (escapes.length) problems.push(`front matter has escapes it must not have: ${escapes.map((c) => `\\${c}`).join(", ")}`);
  if (/^(?:[^\s#][^:]*:)?\s*[!&*]/m.test(frontMatter)) problems.push("front matter has a YAML tag, anchor or alias");
  return problems;
}

// A screenshot or video in a post: one line, an id from media.json and plain alt text. The
// shortcode escapes the alt text, and this form keeps quotes, tags and other shortcodes out.
export const MEDIA_LINE = /^\{\{< release-media id="([a-z0-9-]{1,40})" alt="([^"<>{}\\\n]{1,200})" >\}\}$/;

// The media lines of a post body. Lines that name release-media but do not have the exact
// form go to bad.
export function mediaRefs(body) {
  const refs = [];
  const bad = [];
  for (const line of String(body).replace(/\r\n/g, "\n").split("\n")) {
    if (!line.includes("release-media")) continue;
    const m = MEDIA_LINE.exec(line);
    if (m) refs.push({ id: m[1], alt: m[2] });
    else bad.push(line.trim());
  }
  return { refs, bad };
}

// Removes media lines that are malformed or name an id that is not in ids. Returns the new
// body and the lines it removed.
export function dropBadMedia(body, ids) {
  const dropped = [];
  const kept = String(body)
    .split("\n")
    .filter((line) => {
      if (!line.includes("release-media")) return true;
      const m = MEDIA_LINE.exec(line);
      if (m && ids.has(m[1])) return true;
      dropped.push(line.trim());
      return false;
    });
  return { body: kept.join("\n").replace(/\n{3,}/g, "\n\n"), dropped };
}

// Link destinations that are not a web, mail or site link. goldmark's unsafe mode writes a
// destination as it is, so a "javascript:" link would run when clicked. Hugo's link render hook
// catches these today; this check does not depend on it.
export function badLinks(markdown) {
  const dests = [...String(markdown).matchAll(/\]\(\s*<?([^)\s>]*)|^ {0,3}\[[^\]\n]+\]:[ \t]*<?([^\s>]*)/gm)].map((m) => m[1] ?? m[2]);
  // Any colon or entity counts: "&#106;avascript:", "javascript&#58;" and "javascript\\:" all
  // become a javascript: link.
  return dests.filter((d) => /[:&]/.test(d) && !/^(https?:\/\/|mailto:)/i.test(d));
}

// Checks a post's index.md before it is committed or published. Returns a list of problems.
// mediaIds is the set of media ids that have a file, or null when the post has no media.json.
export function checkPost(indexMd, mediaIds = null) {
  const post = splitPost(indexMd);
  if (!post) return ["index.md has no front matter"];
  const { body } = post;
  const problems = checkFrontMatter(post.frontMatter);
  // Docsy renders the description as Markdown, so the front matter is checked too.
  if (hasRawHtml(post.frontMatter)) problems.push("front matter has raw HTML");
  if (hasRawHtml(body)) problems.push("index.md has raw HTML");
  // Any shortcode opening counts here, complete or not.
  const shortcodes = [...body.matchAll(/\{\{[<%]\s*\/?\s*([\w/-]+)/g)].map((x) => x[1]);
  const others = shortcodes.filter((n) => n !== "release-audio" && n !== "release-media");
  if (others.length) problems.push(`index.md has shortcodes other than release-audio and release-media: ${others.join(", ")}`);
  const media = mediaRefs(body);
  for (const line of media.bad) problems.push(`index.md has a release-media line in the wrong form: ${line}`);
  const unknown = media.refs.map((r) => r.id).filter((id) => !mediaIds?.has(id));
  if (unknown.length) problems.push(`index.md shows media that is not in media/ or uploaded: ${[...new Set(unknown)].join(", ")}`);
  const links = [...badLinks(body), ...badLinks(post.frontMatter)];
  if (links.length) problems.push(`index.md has links that are not http, https or mailto: ${[...new Set(links)].join(", ")}`);
  // Images come only from media/, through release-media.
  if (/!\[[^\]\n]*\]\s*[([]/.test(body)) problems.push("index.md has a Markdown image. Use release-media instead.");
  // The player needs the complete shortcode, not only its opening.
  if (!/\{\{<\s*release-audio\s*>\}\}/.test(body)) problems.push("index.md lost the {{< release-audio >}} line");
  if (!body.includes(SUPPORT_FOOTER)) problems.push('index.md lost or changed the "Support Navidrome" section');
  return problems;
}

// The site renders Markdown with goldmark's unsafe mode, so HTML in a post goes to the page as is.
// Model output and review edits must not add any. This check does not try to find code spans or
// fences: a regex cannot follow CommonMark closely enough, and each gap is a way to put HTML on
// the page. So it rejects anything that looks like a tag, even inside code. Only URL and email
// autolinks are allowed. An autolink cannot hold "<", so "<https://a<script>" is not one.
export function hasRawHtml(markdown) {
  const text = String(markdown).replace(/<(?:https?:\/\/|mailto:)[^<>\s]*>/gi, "");
  return /<\/?[a-z!?]/i.test(text);
}

// Fenced code: up to 3 spaces of indent, and it runs to the end when it is not closed. A backtick
// fence has no backtick after it on the same line, or it is a code span.
const FENCE = String.raw`^ {0,3}(?<fence>\`{3,}(?=[^\`\n]*$)|~{3,})[\s\S]*?(?:^ {0,3}\k<fence>[\`~]*[ \t]*$|(?![\s\S]))`;
// A code span closes only with a backtick run of the same length, in the same paragraph.
const CODE_SPAN = String.raw`(?<![\`\\])(?<ticks>\`+)(?!\`)(?:(?!\n[ \t]*\n)[\s\S])*?(?<!\`)\k<ticks>(?!\`)`;

// Parts of Markdown where an @ must stay as it is: fenced code, code spans, inline and
// reference links, link definitions, autolinks, URLs and media lines.
const NO_LINK = [
  FENCE,
  String.raw`^\{\{< release-media [^\n]*$`,
  CODE_SPAN,
  String.raw`!?\[[^\]\n]*\](?:\([^)\n]*\)|\[[^\]\n]*\])`,
  String.raw`^ {0,3}\[[^\]\n]+\]:[^\n]*$`,
  String.raw`<[^>\s]+>`,
  String.raw`https?:\/\/[^\s)>\]]+`,
].join("|");
// A GitHub login: letters, digits and single inner hyphens, 39 characters at most. It must not
// be part of an email ("a@b.c"), a path, a team ("@org/team") or a bot ("@dependabot[bot]").
const HANDLE = String.raw`(?<![\w@./\`\[-])@(?<login>[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38})(?![\w/-]|\[bot\])`;

// Turns each bare "@handle" into a link to that GitHub profile.
export function linkHandles(markdown) {
  return String(markdown).replace(new RegExp(`${NO_LINK}|${HANDLE}`, "gm"), (...args) => {
    const { login } = args.at(-1);
    return login ? `[@${login}](https://github.com/${login})` : args[0];
  });
}

// Same as linkHandles, for a whole index.md. The front matter is left as it is.
export function linkHandlesInPost(indexMd) {
  const m = /^---\r?\n[\s\S]*?\r?\n---\r?\n/.exec(indexMd);
  return m ? m[0] + linkHandles(indexMd.slice(m[0].length)) : linkHandles(indexMd);
}

// The written part of a post: no front matter, no audio player line, no footer that the page adds.
export function postBody(indexMd) {
  const post = splitPost(indexMd);
  return (post ? post.body : String(indexMd))
    .replace(/^\{\{<\s*release-audio\s*>\}\}[ \t]*\n?/m, "")
    // Media ids belong to their own post. The next post must not copy them.
    .replace(/^\{\{< release-media [^\n]*(?:\n[ \t]*(?=\n))?\n?/gm, "")
    // The page adds the footer itself. A model that sees it in the example would copy it.
    .replace(/^## Support Navidrome[^\n]*\n[\s\S]*?(?=^## |^For technical details|(?![\s\S]))/m, "")
    .replace(/\n+(?:For technical details, [^\n]*\n)?\[?[^\n]*full release notes on GitHub\]\([^)]*\)\.?\s*$/, "\n")
    .trim();
}

// Finds the most recent existing release post, and returns its body to use as a style example.
export function latestPost(excludeTag) {
  const root = path.join(contentRoot(), RELEASES_DIR);
  if (!existsSync(root)) return null;
  const candidates = readdirSync(root)
    .filter((d) => d !== excludeTag && TAG_RE.test(d) && statSync(path.join(root, d)).isDirectory())
    .filter((d) => existsSync(path.join(root, d, "index.md")))
    .sort((a, b) => {
      const pa = parseTag(a);
      const pb = parseTag(b);
      return pb.major - pa.major || pb.minor - pa.minor || pb.patch - pa.patch;
    });
  if (!candidates.length) return null;
  return postBody(readFileSync(path.join(root, candidates[0], "index.md"), "utf8"));
}

export function yamlString(s) {
  return JSON.stringify(String(s));
}

export function env(name, fallback) {
  const v = process.env[name];
  return v === undefined || v === "" ? fallback : v;
}

export function apiBase() {
  return env("OPENAI_BASE_URL", "https://api.openai.com/v1").replace(/\/+$/, "");
}

export function requireKey() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY is not set. Add it as a repository secret (see release-post/README.md).");
  return key;
}

// Usage is logged per step (post, audio, revise).
// Prices change, so we report tokens and characters, not money. The OpenAI project dashboard
// for each key is the source of truth for cost and for which credits were applied.
export function recordUsage(entry) {
  const line = { bucket: "generation", at: new Date().toISOString(), ...entry };
  console.log(`usage: ${JSON.stringify(line)}`);
  if (process.env.RELEASE_POST_USAGE_FILE) appendFileSync(process.env.RELEASE_POST_USAGE_FILE, `${JSON.stringify(line)}\n`);
}

export function readUsage(file) {
  if (!file || !existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}

export function usageMarkdown(entries) {
  if (!entries.length) return "_No API usage recorded._";
  const rows = entries.map((e) => {
    const tokens = e.usage ? `in ${e.usage.input_tokens ?? "?"} / out ${e.usage.output_tokens ?? "?"}` : "n/a";
    return `| ${e.bucket} | ${e.step} | \`${e.model}\` | ${tokens} | ${e.characters ?? ""} |`;
  });
  return ["| Bucket | Step | Model | Tokens | Characters |", "| --- | --- | --- | --- | --- |", ...rows].join("\n");
}
