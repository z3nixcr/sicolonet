import "server-only";

import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";

import { authOrigin } from "./config";
import { renderAuthMail } from "./mail";
import type { SendAuthMail } from "./server";

const sender = "sender@example.test";

function mime(email: string, message: ReturnType<typeof renderAuthMail>) {
  const boundary = "sicolonet-" + randomUUID();
  const part = (type: string, body: string) => [
    "--" + boundary,
    "Content-Type: text/" + type + "; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(body.replace(/\r?\n/g, "\r\n")).toString("base64").match(/.{1,76}/g)?.join("\r\n"),
  ];

  return [
    "From: SicoloNet <" + sender + ">",
    "To: " + email,
    "Date: " + new Date().toUTCString(),
    "Subject: =?UTF-8?B?" + Buffer.from(message.subject).toString("base64") + "?=",
    "MIME-Version: 1.0",
    'Content-Type: multipart/alternative; boundary="' + boundary + '"',
    "",
    ...part("plain", message.text),
    ...part("html", message.html),
    "--" + boundary + "--",
    "",
  ].join("\r\n");
}

// Explicitly injected into createAuth for local use only. Never fall back to another channel.
export const sendMailpit: SendAuthMail = async ({ kind, email, url }) => {
  const mode = process.env.NODE_ENV;
  if (mode !== "development" && mode !== "test") throw new Error("Mailpit disabled");
  const origin = authOrigin(process.env.BETTER_AUTH_URL, mode);
  const local = ["localhost", "127.0.0.1"].includes(new URL(origin).hostname);
  if (!local && origin !== "https://auth.example.test") {
    throw new Error("Invalid Mailpit origin");
  }
  if (typeof email !== "string" || email.length > 64 + "@example.test".length ||
      !/^[a-z0-9][a-z0-9_+-]*(?:\.[a-z0-9_+-]+)*@example\.test$/i.test(email)) {
    throw new Error("Invalid Mailpit recipient");
  }
  const input = mime(email, renderAuthMail(kind, url));

  await new Promise<void>((resolve, reject) => {
    const fail = () => reject(new Error("SMTP process failed"));
    const child = spawn(process.platform === "win32" ? "curl.exe" : "curl", [
      "--disable", "--noproxy", "*", "--proto", "=smtp", "--silent",
      "--connect-timeout", "3", "--max-time", "10",
      "smtp://127.0.0.1:1025", "--mail-from", sender, "--mail-rcpt", email,
      "--upload-file", "-",
    ], {
      stdio: ["pipe", "ignore", "ignore"],
      windowsHide: true,
      timeout: 12000,
      env: { NODE_ENV: mode, PATH: process.env.PATH, SystemRoot: process.env.SystemRoot },
    });
    child.once("error", fail);
    child.once("close", (code) => code === 0 ? resolve() : fail());
    child.stdin.once("error", fail);
    child.stdin.end(input);
  }).catch(() => {
    throw new Error("Local mail delivery failed");
  });
};
