import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";

const compose = ["compose", "-p", "sicolonet-mailpit", "-f", "compose.mailpit.yaml"];
const options = { encoding: "utf8", timeout: 15000 };
const docker = (...args) => execFileSync("docker", args, options).trim();

function checkContainer() {
  const id = docker(...compose, "ps", "-q", "mailpit");
  assert.match(id, /^[a-f0-9]{64}$/, "Expected one running Mailpit container");
  const [container] = JSON.parse(docker("inspect", id));
  assert.equal(container.State.Health?.Status, "healthy");
  const ports = container.NetworkSettings.Ports;
  for (const port of ["1025", "8025"]) {
    assert.deepEqual(ports[port + "/tcp"], [{ HostIp: "127.0.0.1", HostPort: port }]);
  }
  assert.equal(Object.values(ports).filter(Boolean).length, 2);
  assert.ok(
    Object.hasOwn(container.HostConfig.Tmpfs ?? {}, "/tmp") ||
    container.Mounts.some((m) => m.Type === "tmpfs" && m.Destination === "/tmp"),
    "Expected temporary storage at /tmp",
  );
  const env = container.Config.Env;
  assert.ok(env.includes("MP_DATABASE=/tmp/mailpit.db"));
  assert.ok(env.includes("MP_SMTP_ALLOWED_RECIPIENTS=@example[.]test$"));
  assert.ok(env.includes("MP_SMTP_RELAY_ALL=false"));
  assert.ok(!env.some((line) => /^MP_SMTP_(RELAY_CONFIG|RELAY_MATCHING|FORWARD_CONFIG)=/.test(line)));
  console.log("PASS M01-010 - local ports, temporary storage and SMTP settings");
}

function curl(args, input) {
  return execFileSync(process.platform === "win32" ? "curl.exe" : "curl", [
    "--disable", "--noproxy", "*", "--max-time", "10", "--silent", "--show-error",
    "--fail", ...args,
  ], { ...options, input });
}

function list() {
  return JSON.parse(curl(["http://127.0.0.1:8025/api/v1/messages"]));
}

async function deliver() {
  const subject = "M01-010 " + randomUUID();
  const from = "sender@example.test";
  const to = "staff@example.test";
  curl([
    "smtp://127.0.0.1:1025", "--mail-from", from, "--mail-rcpt", to, "--upload-file", "-",
  ], [
    "From: " + from, "To: " + to, "Subject: " + subject,
    "Date: " + new Date().toUTCString(), "", "SicoloNet local SMTP test.", "",
  ].join("\r\n"));

  for (let i = 0; i < 20; i++) {
    const message = list().messages.find((item) => item.Subject === subject);
    if (message) {
      assert.ok(message.From.Address === from && message.To.length === 1 && message.To[0].Address === to);
      console.log("PASS M01-010 - synthetic SMTP message visible in Mailpit");
      return;
    }
    await wait(250);
  }
  throw new Error("Synthetic message not found");
}

const mode = process.argv[2];
if (mode === "--offline") {
  const id = docker(...compose, "ps", "-a", "-q", "mailpit");
  assert.match(id, /^[a-f0-9]{64}$/, "Expected one stopped Mailpit container");
  assert.equal(docker("inspect", "--format", "{{.State.Status}}", id), "exited");
} else {
  checkContainer();
}
if (mode === "--auth" || mode === "--offline") {
  assert.equal(process.argv.length, 3);
  const { checkAuth } = await import("./auth.mjs");
  try {
    await checkAuth(mode === "--offline", (path) =>
      JSON.parse(curl(["http://127.0.0.1:8025/api/v1/" + path])));
  } catch {
    // Assertions and child process errors may contain the message or its recipient.
    throw new Error("M01-012 failed during " + mode);
  }
} else if (mode === "--empty") {
  assert.equal(list().total, 0, "Expected an empty inbox");
  console.log("PASS M01-010 - empty inbox");
} else {
  assert.equal(process.argv.length, 2, "Expected no arguments, --empty, --auth or --offline");
  await deliver();
}
