import assert from "node:assert/strict";
import { test } from "node:test";
import { pinMedia, tagWords } from "../lib/library.mjs";

test("tagWords keeps meaningful words, drops stop words and numbers", () => {
  assert.deepEqual(tagWords("Fist Punch and Arm on Green Screen Footage 4K", "free PNG 2024"), ["fist", "punch", "arm"]);
});

test("pinMedia derives the 720p MP4 next to an HLS playlist", () => {
  const p = pinMedia({ id: 1, title: "t", images: { orig: { url: "https://i.pinimg.com/originals/a/b.jpg" } }, videos: { video_list: { V_HLSV3_MOBILE: { url: "https://v1.pinimg.com/videos/iht/hls/89/50/1b/abc.m3u8" } } } });
  assert.equal(p.video.mp4, "https://v1.pinimg.com/videos/iht/720p/89/50/1b/abc.mp4");
  assert.equal(p.image, "https://i.pinimg.com/originals/a/b.jpg");
});

test("relevance: adjectives alone are not relevant, the head noun is", async () => {
  const { relevanceOf } = await import("../lib/library.mjs");
  assert.equal(relevanceOf(["white", "cap"], "white ceramic toilet"), false);
  assert.equal(relevanceOf(["toilet"], "white ceramic toilet"), true);
  assert.equal(relevanceOf(["pose-pinch"], "pose"), false);
});
