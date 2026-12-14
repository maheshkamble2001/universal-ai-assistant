import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import request from "supertest";
import { createServerStorageRouter } from "./createServerStorageRouter.js";

test("server browse and fetch APIs isolate files by authenticated user", async () => {
  const rootPath = await fs.mkdtemp(path.join(os.tmpdir(), "uaa-user-storage-route-"));
  try {
    const userRoot = path.join(rootPath, "users", "7", "images", "original");
    await fs.mkdir(userRoot, { recursive: true });
    await fs.writeFile(path.join(userRoot, "private.txt"), "user seven only");
    const fileId = createHash("sha256").update("images/original/private.txt").digest("hex");
    const app = express();
    app.use("/api/storage", createServerStorageRouter({
      rootPath,
      authenticate: (req, _res, next) => { req.auth = { userId: Number(req.headers["x-user-id"]) }; next(); },
    }));
    const ownList = await request(app).get("/api/storage/browse").set("x-user-id", "7");
    assert.equal(ownList.status, 200);
    assert.equal(ownList.body.items.length, 1);
    const ownFile = await request(app).get("/api/storage/files/" + fileId + "/content").set("x-user-id", "7");
    assert.equal(ownFile.status, 200);
    assert.equal(ownFile.text, "user seven only");
    const otherFile = await request(app).get("/api/storage/files/" + fileId + "/content").set("x-user-id", "8");
    assert.equal(otherFile.status, 404);
    const otherList = await request(app).get("/api/storage/browse").set("x-user-id", "8");
    assert.equal(otherList.status, 200);
    assert.equal(otherList.body.items.length, 0);
  } finally {
    await fs.rm(rootPath, { recursive: true, force: true });
  }
});
