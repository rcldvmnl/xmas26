import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CONFIG } from "../src/config.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function collectStrings(value, out = []) {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, out));
  else if (value && typeof value === "object") {
    Object.values(value).forEach((v) => collectStrings(v, out));
  }
  return out;
}

describe("CONFIG schema", () => {
  it("contains required personalization fields for Bela", () => {
    assert.equal(CONFIG.recipientName, "Bela");
    assert.equal(CONFIG.fullName, "Isabela La Sangre");
    assert.ok(CONFIG.senderName.trim().length > 0);
    assert.ok(CONFIG.bannerMessage.includes("B E L A"));
    assert.equal(typeof CONFIG.showCodePanel, "boolean");
  });

  it("uses strictly relative paths for GitHub Pages subpath compatibility", () => {
    assert.ok(CONFIG.audio.mp3Path.startsWith("./"));
    for (const photo of CONFIG.photos) {
      assert.ok(
        photo.src.startsWith("./"),
        `photo.src should start with ./, got ${photo.src}`
      );
      assert.ok(!photo.src.startsWith("/"), "no absolute root paths");
    }
  });

  it("points to real photo and audio files that exist on disk", () => {
    assert.equal(CONFIG.photos.length, 6);
    for (const photo of CONFIG.photos) {
      const fullPath = path.join(ROOT, photo.src.replace(/^\.\//, ""));
      assert.ok(fs.existsSync(fullPath), `missing photo file: ${photo.src}`);
    }
    const audioPath = path.join(ROOT, CONFIG.audio.mp3Path.replace(/^\.\//, ""));
    assert.ok(fs.existsSync(audioPath), `missing audio file: ${CONFIG.audio.mp3Path}`);
  });

  it("contains zero em-dashes in all user-facing config copy", () => {
    const allStrings = collectStrings(CONFIG);
    for (const s of allStrings) {
      assert.ok(!s.includes("\u2014"), `found em-dash in: ${s}`);
    }
  });

  it("defines song sync offsets and multi-paragraph letter", () => {
    assert.equal(typeof CONFIG.audio.startOffset, "number");
    assert.ok(CONFIG.audio.startOffset > 30);
    assert.equal(typeof CONFIG.audio.loopStart, "number");
    assert.ok(CONFIG.audio.loopStart > CONFIG.audio.startOffset);
    assert.ok(Array.isArray(CONFIG.letter.paragraphs));
    assert.ok(CONFIG.letter.paragraphs.length >= 3);
  });
});
