import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test, { after } from "node:test";

const load = createRequire(import.meta.url);
const { renderAuthMail } = load("../../src/lib/auth/mail.ts");
const origin = "https://auth.example.test";
const verify = origin + "/api/auth/verify-email?token=sample.token";
const reset = origin + "/api/auth/reset-password/sample-id";
const previous = process.env.BETTER_AUTH_URL;
process.env.BETTER_AUTH_URL = origin;

after(() => {
  if (previous === undefined) delete process.env.BETTER_AUTH_URL;
  else process.env.BETTER_AUTH_URL = previous;
});

for (const [kind, link, subject, action] of [
  ["verify", verify + "&callbackURL=%2F", "Verifica tu correo de SicoloNet", "Verificar mi correo"],
  ["reset", reset + "?callbackURL=", "Restablece tu contraseña de SicoloNet", "Restablecer mi contraseña"],
]) {
  test(kind + " renders one original link in each Spanish format", () => {
    const mail = renderAuthMail(kind, link);
    assert.deepEqual(Object.keys(mail).sort(), ["html", "subject", "text"]);
    assert.equal(mail.subject, subject);
    assert.ok(mail.text.includes(action + "\n" + link + "\n"));
    assert.equal(mail.text.match(/https?:\/\//g)?.length, 1);
    assert.doesNotMatch(mail.text, /<[^>]+>/);
    assert.match(mail.html, /<html lang="es">/);
    assert.match(mail.html, /<meta name="viewport"/);
    const anchors = [...mail.html.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)];
    assert.equal(anchors.length, 1);
    assert.equal(anchors[0][1], link.replaceAll("&", "&amp;"));
    assert.equal(anchors[0][2], action);
    assert.doesNotMatch(mail.html, /<(?:img|script|iframe|link|form)\b|url\s*\(|@import/i);
    for (const body of [mail.html, mail.text]) {
      assert.ok(body.includes("No lo compartas."));
      assert.equal(body.match(/sample\.token|sample-id/g)?.length, 1);
    }
  });
}

function rejected(kind, link) {
  assert.throws(() => renderAuthMail(kind, link), { message: "Invalid authentication link" });
}

test("rejects other origins, credentials, malformed links and fragments", () => {
  for (const link of [
    "", "not a URL", "/api/auth/verify-email?token=sample",
    verify.replace("https:", "http:"), verify.replace(origin, origin + ":8443"),
    verify.replace(origin, origin + ".invalid"), verify.replace("//", "//user:secret@"),
    verify + "#fragment", verify + "\r\nHeader: value", verify + '"><img src=x>',
  ]) rejected("verify", link);
});

test("requires the right action and a single nonempty token", () => {
  rejected("verify", reset);
  rejected("reset", verify);
  rejected("invite", verify);
  rejected("verify", verify + "&token=other");
  rejected("verify", origin + "/api/auth/verify-email?token=");
  rejected("reset", reset + "/extra");
  rejected("reset", reset + "?token=other");
});

test("rejects ambiguous or off-site return destinations", () => {
  for (const target of ["https://other.example.test", "//other.example.test", "javascript:void(0)"]) {
    rejected("reset", reset + "?callbackURL=" + encodeURIComponent(target));
  }
  rejected("verify", verify + "&callbackURL=%2F&callbackURL=%2F");
});

test("preserves nested query parameters and escapes the HTML attribute", () => {
  const link = verify + "&callbackURL=" + encodeURIComponent("/cuenta?x=1&y='dos'");
  const { html, text } = renderAuthMail("verify", link);
  assert.ok(text.includes(link));
  assert.ok(html.includes(link.replaceAll("&", "&amp;").replaceAll("'", "&#39;")));
});
