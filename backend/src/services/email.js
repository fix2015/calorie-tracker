/**
 * Transactional email through Resend's HTTP API. On only when both RESEND_API_KEY and EMAIL_FROM are set;
 * the EMAIL_FROM domain must be verified in Resend, otherwise every send is refused with a 403.
 */
const emailConfigured = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

async function sendEmail({ to, subject, text, html }) {
  if (!emailConfigured()) throw new Error('Email is not configured');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [to],
      ...(process.env.EMAIL_REPLY_TO && { reply_to: process.env.EMAIL_REPLY_TO }),
      subject, text, html,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text().catch(() => '')).slice(0, 300)}`);
}

// subject, body, button, footer
const RESET_COPY = {
  en: ['Reset your Calorize password', 'Someone asked to reset the password for your Calorize account. Use the button below to choose a new one. The link works once and expires in 1 hour.', 'Choose a new password', "If this wasn't you, ignore this email. Your password stays the same."],
  uk: ['Скидання пароля Calorize', 'Хтось попросив скинути пароль вашого акаунта Calorize. Натисніть кнопку нижче, щоб вибрати новий. Посилання діє один раз і протягом 1 години.', 'Вибрати новий пароль', 'Якщо це були не ви, не зважайте на цей лист. Пароль залишиться без змін.'],
  es: ['Restablece tu contraseña de Calorize', 'Alguien ha pedido restablecer la contraseña de tu cuenta de Calorize. Usa el botón para elegir una nueva. El enlace sirve una sola vez y caduca en 1 hora.', 'Elegir una contraseña nueva', 'Si no has sido tú, ignora este correo. Tu contraseña no cambiará.'],
  fr: ['Réinitialisez votre mot de passe Calorize', "Quelqu'un a demandé à réinitialiser le mot de passe de votre compte Calorize. Utilisez le bouton ci-dessous pour en choisir un nouveau. Le lien fonctionne une seule fois et expire dans 1 heure.", 'Choisir un nouveau mot de passe', "Si ce n'était pas vous, ignorez cet e-mail. Votre mot de passe reste inchangé."],
  de: ['Setze dein Calorize-Passwort zurück', 'Jemand möchte das Passwort deines Calorize-Kontos zurücksetzen. Wähle über den Button ein neues. Der Link funktioniert einmal und läuft nach 1 Stunde ab.', 'Neues Passwort wählen', 'Warst du das nicht, ignoriere diese E-Mail. Dein Passwort bleibt unverändert.'],
  pl: ['Zresetuj hasło do Calorize', 'Ktoś poprosił o zresetowanie hasła do Twojego konta Calorize. Użyj przycisku poniżej, aby wybrać nowe. Link działa raz i wygasa po 1 godzinie.', 'Wybierz nowe hasło', 'Jeśli to nie Ty, zignoruj tę wiadomość. Hasło pozostanie bez zmian.'],
};

/** `link` is built by us (no user input), so the template needs no escaping. */
function passwordResetEmail(language, link) {
  const lang = Object.hasOwn(RESET_COPY, language) ? language : 'en';
  const [subject, body, button, footer] = RESET_COPY[lang];
  return {
    subject,
    text: `${body}\n\n${link}\n\n${footer}`,
    html: `<!doctype html><html lang="${lang}"><body style="margin:0;padding:32px 16px;background:#D6F0C4;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#17351F">
<div style="max-width:440px;margin:0 auto;padding:32px;background:#fff;border-radius:20px">
<p style="margin:0 0 20px;font-size:18px;font-weight:700">Calorize</p>
<h1 style="margin:0 0 12px;font-size:24px;line-height:1.2">${subject}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:1.5">${body}</p>
<a href="${link}" style="display:inline-block;padding:14px 26px;border-radius:999px;background:#15803D;color:#fff;font-size:16px;font-weight:600;text-decoration:none">${button}</a>
<p style="margin:24px 0 0;font-size:14px;line-height:1.5;color:#3D5745">${footer}</p>
</div></body></html>`,
  };
}

module.exports = { emailConfigured, sendEmail, passwordResetEmail };
