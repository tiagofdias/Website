// Reads everything the portfolio needs from a public GitHub repository. Calls run
// in the owner's browser, so they use GitHub's public limit of 60 requests an
// hour: one for the repository list, then two for each project read.
const API = "https://api.github.com";
export const GITHUB_OWNER = "tiagofdias";
export const NO_DESCRIPTION = "Project description not yet supplied.";
const IMAGE = /\.(png|jpe?g|webp|gif|avif|svg)$/i;
const VIDEO = /\.(mp4|webm)$/i;
const MAX_LANGUAGES = 6;

async function github(path, missing) {
  let response;
  try {
    response = await fetch(`${API}${path}`, {
      headers: { Accept: "application/vnd.github+json" },
    });
  } catch {
    throw new Error("GitHub could not be reached. Check your connection.");
  }
  if (response.ok) return response.json();
  // 409 is GitHub's answer for a repository without any commits.
  if (missing !== undefined && [404, 409].includes(response.status))
    return missing;
  if (
    response.status === 429 ||
    (response.status === 403 &&
      response.headers.get("x-ratelimit-remaining") === "0")
  ) {
    const reset = Number(response.headers.get("x-ratelimit-reset")) * 1000;
    const time = reset
      ? `after ${new Date(reset).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
      : "in an hour";
    throw new Error(`GitHub's hourly request limit is used up. Try ${time}.`);
  }
  if (response.status === 404)
    throw new Error("This repository does not exist or is private.");
  throw new Error(`GitHub could not be read (${response.status}).`);
}

export function repoFromUrl(value) {
  const match =
    /^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#].*)?$/i.exec(
      (value || "").trim(),
    );
  return match ? `${match[1]}/${match[2]}` : null;
}

export function websiteUrl(value) {
  const text = (value || "").trim();
  if (!text) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return url.hostname.includes(".") ? url.href : "";
  } catch {
    return "";
  }
}

// GitHub reports bytes per language. Match the percentages on its Languages bar.
export function languagePercentages(bytes) {
  const rows = Object.entries(bytes || {}).sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((sum, [, size]) => sum + size, 0);
  if (!total) return [];
  const percent = (size) => Math.round((size / total) * 1000) / 10;
  const named = rows
    .slice(0, MAX_LANGUAGES)
    .map(([name, size]) => ({ name, percent: percent(size) }))
    .filter((language) => language.percent > 0);
  const other = percent(
    rows.slice(named.length).reduce((sum, [, size]) => sum + size, 0),
  );
  return other > 0 ? [...named, { name: "Other", percent: other }] : named;
}

export function demoMedia(fullName, files) {
  const byName = (a, b) =>
    a.path.localeCompare(b.path, "en", { numeric: true, sensitivity: "base" });
  const demo = files
    .filter((file) => file.type === "blob" && /^demo\//i.test(file.path))
    .sort(byName);
  const url = ({ path, size }) => {
    const encoded = path.split("/").map(encodeURIComponent).join("/");
    // A file this small is a Git LFS pointer. The real one is on another host.
    return VIDEO.test(path) && size < 1024
      ? `https://media.githubusercontent.com/media/${fullName}/HEAD/${encoded}`
      : `https://raw.githubusercontent.com/${fullName}/HEAD/${encoded}`;
  };
  const images = demo.filter((file) => IMAGE.test(file.path));
  // "preview" is the animated copy of the video that a README shows.
  const screenshots = images.filter(
    (file) => !/(^|\/)preview\.\w+$/i.test(file.path),
  );
  const videos = demo.filter((file) => VIDEO.test(file.path));
  const video =
    videos.find((file) => /\.mp4$/i.test(file.path)) || videos[0];
  return {
    images: (screenshots.length ? screenshots : images).map(url),
    video: video ? url(video) : "",
  };
}

async function demoFiles(fullName) {
  const none = { tree: [] };
  const root = await github(
    `/repos/${fullName}/git/trees/HEAD?recursive=1`,
    none,
  );
  if (!root.truncated) return root.tree;
  // Very large repositories are cut short, so list the demo folder by itself.
  const top = await github(`/repos/${fullName}/git/trees/HEAD`, none);
  const folder = top.tree.find(
    (entry) => entry.type === "tree" && /^demo$/i.test(entry.path),
  );
  if (!folder) return [];
  const demo = await github(
    `/repos/${fullName}/git/trees/${folder.sha}?recursive=1`,
    none,
  );
  return demo.tree.map((entry) => ({
    ...entry,
    path: `${folder.path}/${entry.path}`,
  }));
}

export const listRepos = () =>
  github(`/users/${GITHUB_OWNER}/repos?per_page=100&sort=updated`);
export const getRepo = (fullName) => github(`/repos/${fullName}`);

export async function repoDetails(fullName) {
  const [languages, files] = await Promise.all([
    github(`/repos/${fullName}/languages`, {}),
    demoFiles(fullName),
  ]);
  return {
    languages: languagePercentages(languages),
    ...demoMedia(fullName, files),
  };
}

export function mergeTags(...groups) {
  const seen = new Set();
  return groups.flat().filter((tag) => {
    const key = tag.name?.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const languageTags = (languages) =>
  languages
    .filter(({ name }) => name !== "Other")
    .map(({ name }) => ({ name }));

export function newProject(repo, details) {
  return {
    projectid: String(repo.id),
    name: repo.name.replace(/[-_]+/g, " ").trim() || repo.name,
    description: repo.description?.trim() || NO_DESCRIPTION,
    source_code_link: repo.html_url,
    source_code_link2: websiteUrl(repo.homepage),
    tags: mergeTags(
      languageTags(details.languages),
      (repo.topics || []).map((name) => ({ name })),
    ),
    code_languages: details.languages,
    images: details.images,
    demo_video_url: details.video,
    enabled: false,
  };
}

// Refreshes a draft. Whatever GitHub does not have keeps its current value.
export function fillProject(form, repo, details) {
  const found = newProject(repo, details);
  return {
    ...form,
    projectid: form.projectid || found.projectid,
    name: form.name?.trim() ? form.name : found.name,
    description:
      found.description === NO_DESCRIPTION
        ? form.description || ""
        : found.description,
    source_code_link: found.source_code_link,
    source_code_link2: found.source_code_link2 || form.source_code_link2 || "",
    tags: mergeTags(form.tags || [], found.tags),
    code_languages: found.code_languages.length
      ? found.code_languages
      : form.code_languages || [],
    images: found.images.length ? found.images : form.images || [],
    demo_video_url: found.demo_video_url || form.demo_video_url || "",
  };
}

export function detailsSummary(repo, { languages, images, video }) {
  return [
    websiteUrl(repo.homepage) ? "Website" : "No website",
    repo.description?.trim() ? "About" : "No About text",
    images.length
      ? `${images.length} screenshot${images.length === 1 ? "" : "s"}`
      : "No screenshots",
    video ? "Demo video" : "No demo video",
    languages
      .slice(0, 3)
      .map(({ name, percent }) => `${name} ${percent}%`)
      .join(", ") || "No languages",
  ].join(" · ");
}
