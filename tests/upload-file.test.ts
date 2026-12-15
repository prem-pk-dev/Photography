import {test} from "node:test";
import assert from "node:assert/strict";
import {acceptFiles, normalizeUploadFile, photoUploadTypes, uploadFacingError} from "../src/uploadFile.ts";

test("Android-style generic MIME for photos and videos is recovered from an allowed extension", async () => {
  const file = new File(["photo"], "Wedding.JPG", {type: "application/octet-stream", lastModified: 1});
  const photo = normalizeUploadFile(file);
  assert.equal(photo.type, "image/jpeg");
  assert.equal(photo.lastModified, 1);
  assert.equal(await photo.text(), "photo");
  assert.equal(normalizeUploadFile(new File(["video"], "Film.MP4")).type, "video/mp4");
  assert.equal(normalizeUploadFile(new File(["photo"], "image.jpg", {type:"image/pjpeg"})).type, "image/jpeg");
  assert.equal(normalizeUploadFile(new File(["unknown"], "bad.exe")).type, "");
  assert.equal(normalizeUploadFile(new File(["unknown"], "bad.constructor")).type, "");
  assert.equal(normalizeUploadFile(new File(["unknown"], "bad.jpg", {type:"application/pdf"})).type, "application/pdf");
});

test("photo picker exposes extensions and upload failures have actionable messages", () => {
  assert.ok(acceptFiles(photoUploadTypes).includes(".jpg"));
  assert.ok(!acceptFiles(photoUploadTypes).includes(".mp4"));
  assert.match(uploadFacingError(undefined, 413), /20 MiB/);
  assert.match(uploadFacingError(undefined, 401), /Sign in/);
  assert.match(uploadFacingError("file_signature_mismatch"), /contents/);
});

test("category quota conflict gives a distinct photo limit message", () => {
  const message = uploadFacingError("category_image_limit", 409);
  assert.match(message, /10 gallery photos/);
  assert.match(message, /Replace an existing photo/);
});
