import test from "node:test";
import assert from "node:assert/strict";
import {
  demoMedia,
  fillProject,
  languagePercentages,
  newProject,
  repoDetails,
  repoFromUrl,
  websiteUrl,
} from "../src/utils/githubImport.js";
const raw = "https://raw.githubusercontent.com/tiagofdias/Aurora/HEAD/";
const blob = (path, size = 50000) => ({ type: "blob", path, size });
const repo = {
  id: 7,
  name: "LA-Driving_School",
  full_name: "tiagofdias/LA-Driving_School",
  html_url: "https://github.com/tiagofdias/LA-Driving_School",
  homepage: "example.com/demo",
  description: " A landing page. ",
  topics: ["react", "css"],
};
const details = {
  languages: [
    { name: "JavaScript", percent: 82.4 },
    { name: "CSS", percent: 17.1 },
    { name: "Other", percent: 0.5 },
  ],
  images: [`${raw}demo/1.png`],
  video: `${raw}demo/demo.mp4`,
};
async function withGitHub(routes, run) {
  const original = globalThis.fetch,
    calls = [];
  globalThis.fetch = async (url) => {
    const path = url.replace("https://api.github.com", "");
    calls.push(path);
    const { status = 200, json = {}, headers = {} } = routes[path] || {
      status: 404,
    };
    return new Response(JSON.stringify(json), { status, headers });
  };
  try {
    await run(calls);
  } finally {
    globalThis.fetch = original;
  }
}
test("language percentages match GitHub's Languages bar", () => {
  assert.deepEqual(
    languagePercentages({ CSS: 132998, JavaScript: 639171, HTML: 3628 }),
    [
      { name: "JavaScript", percent: 82.4 },
      { name: "CSS", percent: 17.1 },
      { name: "HTML", percent: 0.5 },
    ],
  );
  assert.deepEqual(languagePercentages({}), []);
  const many = languagePercentages(
    Object.fromEntries("ABCDEFGH".split("").map((name) => [name, 10])),
  );
  assert.equal(many.length, 7);
  assert.deepEqual(many.at(-1), { name: "Other", percent: 25 });
});
test("demo media comes only from the root demo folder, subfolders included", () => {
  const media = demoMedia("tiagofdias/Aurora", [
    blob("assets/logo.png"),
    blob("app/demo/other.png"),
    { type: "tree", path: "demo/images" },
    blob("demo/README.md"),
    blob("demo/preview.webp"),
    blob("demo/aurora demo.mp4"),
    blob("demo/a.webm"),
    blob("demo/images/screen 10.png"),
    blob("demo/images/screen 2.png"),
  ]);
  assert.deepEqual(media, {
    images: [
      `${raw}demo/images/screen%202.png`,
      `${raw}demo/images/screen%2010.png`,
    ],
    video: `${raw}demo/aurora%20demo.mp4`,
  });
});
test("a lone preview image is kept and Git LFS videos use the media host", () => {
  const media = demoMedia("a/b", [
    blob("Demo/preview.png"),
    blob("Demo/video.mp4", 133),
  ]);
  assert.equal(media.images.length, 1);
  assert.equal(
    media.video,
    "https://media.githubusercontent.com/media/a/b/HEAD/Demo/video.mp4",
  );
  assert.deepEqual(demoMedia("a/b", []), { images: [], video: "" });
});
test("repository and website links are recognised", () => {
  for (const url of [
    "https://github.com/tiagofdias/Aurora",
    "github.com/tiagofdias/Aurora.git",
    "https://github.com/tiagofdias/Aurora/tree/main/demo?x=1",
  ])
    assert.equal(repoFromUrl(url), "tiagofdias/Aurora");
  assert.equal(repoFromUrl("https://github.com/tiagofdias"), null);
  assert.equal(repoFromUrl("https://example.com/a/b"), null);
  assert.equal(websiteUrl("example.com/demo"), "https://example.com/demo");
  assert.equal(websiteUrl("not a site"), "");
  assert.equal(websiteUrl(null), "");
});
test("an imported project starts hidden with everything GitHub has", () => {
  const project = newProject(repo, details);
  assert.equal(project.name, "LA Driving School");
  assert.equal(project.description, "A landing page.");
  assert.equal(project.source_code_link2, "https://example.com/demo");
  assert.equal(project.enabled, false);
  assert.deepEqual(
    project.tags.map((tag) => tag.name),
    ["JavaScript", "CSS", "react"],
  );
});
test("filling an existing project keeps what GitHub does not have", () => {
  const form = {
    projectid: "manual-1",
    name: "My name",
    description: "Hand written",
    tags: [{ name: "MongoDB" }],
    images: ["data:image/png;base64,AA=="],
    demo_video_url: "https://example.com/old.mp4",
    source_code_link2: "https://example.com/old",
    order: 3,
    enabled: true,
  };
  const empty = fillProject(
    form,
    { ...repo, description: null, homepage: "" },
    { languages: [], images: [], video: "" },
  );
  for (const key of [
    "name",
    "projectid",
    "description",
    "images",
    "demo_video_url",
    "source_code_link2",
    "order",
    "enabled",
  ])
    assert.deepEqual(empty[key], form[key]);
  const full = fillProject(form, repo, details);
  assert.equal(full.name, "My name");
  assert.equal(full.description, "A landing page.");
  assert.deepEqual(full.images, details.images);
  assert.equal(full.tags[0].name, "MongoDB");
});
test("empty repositories have no media, and large ones list demo separately", async () => {
  await withGitHub(
    {
      "/repos/a/empty/languages": {},
      "/repos/a/empty/git/trees/HEAD?recursive=1": { status: 409 },
      "/repos/a/big/languages": { json: { Rust: 5 } },
      "/repos/a/big/git/trees/HEAD?recursive=1": {
        json: { truncated: true, tree: [] },
      },
      "/repos/a/big/git/trees/HEAD": {
        json: { tree: [{ type: "tree", path: "demo", sha: "abc" }] },
      },
      "/repos/a/big/git/trees/abc?recursive=1": {
        json: { tree: [blob("images/1.png")] },
      },
    },
    async () => {
      assert.deepEqual(await repoDetails("a/empty"), {
        languages: [],
        images: [],
        video: "",
      });
      assert.deepEqual((await repoDetails("a/big")).images, [
        "https://raw.githubusercontent.com/a/big/HEAD/demo/images/1.png",
      ]);
    },
  );
});
test("the hourly limit is reported instead of importing an incomplete project", async () => {
  const limited = {
    status: 403,
    headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1798400000" },
  };
  await withGitHub(
    {
      "/repos/a/b/languages": limited,
      "/repos/a/b/git/trees/HEAD?recursive=1": limited,
    },
    () => assert.rejects(repoDetails("a/b"), /hourly request limit/),
  );
});
