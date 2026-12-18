import test, { before } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "kq-auth-test-"));
process.env.KQ_DATA_DIR = dataDir;

let auth;
before(async () => {
  auth = await import("../src/auth.js");
});

test("registrasi menolak kata sandi di bawah 8 karakter", () => {
  assert.throws(
    () => auth.registerUser({
      username: "shortpw",
      email: "short@example.com",
      password: "1234567",
    }),
    (error) => error.field === "password",
  );
});

test("registrasi, login, dan sesi bekerja dengan token hash", () => {
  const registered = auth.registerUser({
    username: "Test User",
    email: "User@Example.com",
    password: "password8",
    displayName: "Tester",
  });
  assert.equal(registered.user.username, "Test User");
  assert.equal(registered.user.hash, undefined);
  assert.ok(registered.token);

  const stored = JSON.parse(fs.readFileSync(path.join(dataDir, "users.json"), "utf-8"));
  const hashedKey = crypto.createHash("sha256").update(registered.token).digest("hex");
  assert.ok(stored.sessions[hashedKey], "sesi harus tersimpan sebagai hash");
  assert.equal(stored.sessions[registered.token], undefined);

  assert.equal(auth.getUserByToken(registered.token).username, "Test User");

  const loggedIn = auth.loginUser({ identifier: "test user", password: "password8" });
  assert.equal(loggedIn.user.email, "user@example.com");

  assert.throws(
    () => auth.loginUser({ identifier: "Test User", password: "password   " }),
    /Invalid username\/email or password\./,
  );

  assert.equal(auth.logoutUser(loggedIn.token), true);
  assert.equal(auth.getUserByToken(loggedIn.token), null);
});

test("sinkronisasi menyimpan dislikes dan artis tersembunyi", () => {
  const registered = auth.registerUser({
    username: "syncuser",
    email: "sync@example.com",
    password: "password9",
  });
  const result = auth.syncUserData(registered.user.id, {
    dislikes: [{ id: 555, artistId: 777, title: "Nope" }],
    hiddenArtists: [{ artistId: 888, artist: "Hidden Band" }],
  });
  assert.equal(result.data.dislikes.length, 1);
  assert.equal(result.data.hiddenArtists[0].artistId, 888);
});
