import "server-only";

import { authOrigin } from "./config";
import type { SendAuthMail } from "./server";

type Kind = Parameters<SendAuthMail>[0]["kind"];

const messages = {
  verify: {
    subject: "Verifica tu correo de SicoloNet",
    title: "Confirma tu dirección de correo",
    intro: "Para iniciar sesión en SicoloNet, confirma que esta dirección de correo es tuya.",
    action: "Verificar mi correo",
    notice: "Si no intentaste iniciar sesión, puedes ignorar este mensaje.",
  },
  reset: {
    subject: "Restablece tu contraseña de SicoloNet",
    title: "Elige una nueva contraseña",
    intro: "Recibimos una solicitud para restablecer la contraseña de tu cuenta de SicoloNet.",
    action: "Restablecer mi contraseña",
    notice: "Si no solicitaste este cambio, ignora el mensaje. Tu contraseña seguirá siendo la misma.",
  },
} as const;

const reminder = "Este enlace es personal y caduca. No lo compartas.";

function validateLink(kind: Kind, link: string) {
  const origin = authOrigin(process.env.BETTER_AUTH_URL, process.env.NODE_ENV);
  const invalid = "Invalid authentication link";
  if (
    typeof link !== "string" ||
    !link.startsWith(origin + "/") ||
    /[\s\\#<>"]/.test(link) ||
    !URL.canParse(link)
  ) {
    throw new Error(invalid);
  }

  const url = new URL(link);
  if (url.origin !== origin || url.username || url.password) throw new Error(invalid);

  const tokens = url.searchParams.getAll("token");
  const verify = kind === "verify" && url.pathname === "/api/auth/verify-email"
    && tokens.length === 1 && /^[A-Za-z0-9._~-]+$/.test(tokens[0]);
  const reset = kind === "reset" && tokens.length === 0
    && /^\/api\/auth\/reset-password\/[A-Za-z0-9._~-]+$/.test(url.pathname);
  if (!verify && !reset) throw new Error(invalid);

  // Keep Better Auth's original URL intact, including its encoded return path.
  const callbacks = url.searchParams.getAll("callbackURL");
  if (callbacks.length > 1) throw new Error(invalid);
  const target = callbacks[0];
  if (target) {
    if (!URL.canParse(target, origin)) throw new Error(invalid);
    const dest = new URL(target, origin);
    if (
      dest.origin !== origin || !["http:", "https:"].includes(dest.protocol) ||
      dest.username || dest.password
    ) throw new Error(invalid);
  }
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export function renderAuthMail(kind: Kind, link: string) {
  validateLink(kind, link);
  const { subject, title, intro, action, notice } = messages[kind];
  const text = [title, intro, action + "\n" + link, reminder, notice, "SicoloNet"].join("\n\n");
  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;background:#f0f5f5;color:#162f40;font-family:Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
    <tr><td align="center" style="padding:24px 12px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fff;border-top:5px solid #087568">
        <tr><td style="padding:28px 24px;text-align:left;font-size:16px;line-height:1.55">
          <p style="margin:0 0 28px;font-size:22px;font-weight:bold;color:#075e55">SicoloNet</p>
          <h1 style="margin:0 0 14px;font-size:26px;line-height:1.25">${escapeHtml(title)}</h1>
          <p style="margin:0">${escapeHtml(intro)}</p>
          <p style="margin:24px 0">
            <a href="${escapeHtml(link)}" style="display:inline-block;padding:13px 18px;border-radius:6px;background:#075e55;color:#fff;font-weight:bold;text-decoration:underline">${escapeHtml(action)}</a>
          </p>
          <p style="margin:0">${escapeHtml(reminder)}</p>
          <p style="margin:24px 0 0;padding-top:18px;border-top:1px solid #d8e4e3;color:#425565;font-size:15px">${escapeHtml(notice)}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return { subject, text, html };
}
