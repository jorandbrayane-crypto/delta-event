const nodemailer = require('nodemailer');
const { generateTicketQrPngBuffer } = require('./ticketService');

let cachedTestTransporter = null;
let smtpPortBlocked = false;

const SMTP_TIMEOUTS = {
  connectionTimeout: 3500,
  greetingTimeout: 3500,
  socketTimeout: 6000
};

const parseSender = () => {
  const raw = process.env.BREVO_SENDER_EMAIL || process.env.SMTP_FROM || process.env.SMTP_USER || 'Delta-Events <delta0events@gmail.com>';
  const match = raw.match(/^(.*?)\s*<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].trim().replace(/^"|"$/g, '') || 'Delta-Events',
      email: match[2].trim()
    };
  }
  return {
    name: process.env.BREVO_SENDER_NAME || 'Delta-Events',
    email: raw.trim()
  };
};

/**
 * Envoi via Google Apps Script Web App (HTTPS port 443 — 100 % gratuit, sans SMS, utilise directement Gmail)
 * Supporte les pièces jointes (PDF Facture + Billets QR) et les images embarquées (inlineImages CID)
 * avec compatibilité descendante si le script distant est encore en v1.
 */
const sendViaMailWebhook = async ({ to, subject, text, html, htmlWithCid = null, attachments = [] }) => {
  const webhookUrl = process.env.MAIL_WEBHOOK_URL;
  if (!webhookUrl) return null;

  const inlineImages = {};
  const regularAttachments = [];

  if (Array.isArray(attachments)) {
    for (const att of attachments) {
      if (!att || !att.content) continue;
      const b64 = Buffer.isBuffer(att.content)
        ? att.content.toString('base64')
        : Buffer.from(att.content).toString('base64');

      if (att.cid) {
        inlineImages[att.cid] = {
          name: att.filename || `${att.cid}.png`,
          mimeType: att.contentType || 'image/png',
          data: b64
        };
      } else if (att.filename) {
        regularAttachments.push({
          name: att.filename,
          mimeType: att.contentType || 'application/octet-stream',
          data: b64
        });
      }
    }
  }

  const hasInlineImages = Object.keys(inlineImages).length > 0;
  const payload = {
    secret: process.env.MAIL_WEBHOOK_SECRET || '',
    to,
    subject,
    text,
    html,
    ...(htmlWithCid && hasInlineImages ? { htmlWithCid } : {}),
    ...(hasInlineImages ? { inlineImages } : {}),
    ...(regularAttachments.length > 0 ? { attachments: regularAttachments } : {})
  };

  const attemptSend = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);

    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        redirect: 'follow',
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      const rawText = await response.text().catch(() => '');
      let parsed = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = {};
      }

      if (!response.ok || parsed.ok === false) {
        throw new Error(`MailWebhook HTTP ${response.status}: ${parsed.error || rawText.slice(0, 200)}`);
      }

      return parsed;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await attemptSend();
  } catch (firstErr) {
    // 1 relance automatique après 1,2s (utile si cold start Google Apps Script)
    await new Promise((r) => setTimeout(r, 1200));
    return await attemptSend();
  }
};

/**
 * Envoi via l'API HTTP Brevo (port 443 HTTPS — jamais bloqué sur Render gratuit)
 */
const sendViaBrevoApi = async ({ to, subject, text, html, attachments = [] }) => {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) return null;

  const sender = parseSender();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  const payload = {
    sender,
    to: [{ email: to }],
    subject,
    htmlContent: html,
    textContent: text
  };

  if (Array.isArray(attachments) && attachments.length > 0) {
    const fileAtts = attachments.filter((att) => att && att.filename && att.content && !att.cid);
    if (fileAtts.length > 0) {
      payload.attachment = fileAtts.map((att) => ({
        name: att.filename,
        content: Buffer.isBuffer(att.content)
          ? att.content.toString('base64')
          : Buffer.from(att.content).toString('base64')
      }));
    }
  }

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      throw new Error(`Brevo HTTP ${response.status}: ${errBody}`);
    }

    return await response.json().catch(() => ({}));
  } finally {
    clearTimeout(timer);
  }
};

const getEtherealTransporter = async () => {
  if (!cachedTestTransporter) {
    const testAccount = await nodemailer.createTestAccount();
    cachedTestTransporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      ...SMTP_TIMEOUTS,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass
      }
    });
  }
  return cachedTestTransporter;
};

/**
 * Retourne un transporteur Nodemailer :
 * - SMTP réel si SMTP_USER et SMTP_PASS sont renseignés dans .env
 * - Compte de test Ethereal (automatique et gratuit) sinon
 */
const getTransporter = async () => {
  const hasRealSmtp = Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

  if (hasRealSmtp) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_SECURE === 'true',
      ...SMTP_TIMEOUTS,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
    return { transporter, mode: 'smtp' };
  }

  return { transporter: await getEtherealTransporter(), mode: 'ethereal' };
};

const normalizeFrontendUrl = (raw) => {
  if (!raw || typeof raw !== 'string') return '';
  let cleaned = raw.trim().replace(/\/$/, '');
  // Corrige automatiquement l'éventuelle faute de frappe "delta-events.netlify.app" -> "delta-event.netlify.app"
  cleaned = cleaned.replace(/^https?:\/\/delta-events\.netlify\.app$/i, 'https://delta-event.netlify.app');
  return cleaned;
};

const getFrontendUrl = (originOverride = null) => {
  if (originOverride && /^https?:\/\/[^/\s]+$/i.test(originOverride.trim())) {
    return normalizeFrontendUrl(originOverride);
  }
  const envUrl = normalizeFrontendUrl(process.env.FRONTEND_URL);
  if (envUrl) return envUrl;
  return process.env.RENDER === 'true' ? 'https://delta-event.netlify.app' : 'http://localhost:3000';
};
const getFromAddress = () => process.env.SMTP_FROM || process.env.SMTP_USER || 'Delta-Events <delta0events@gmail.com>';

const wrapHtmlTemplate = ({ title, subtitle, bodyHtml, headerGradient = 'linear-gradient(135deg,#047857,#10b981)' }) => `
<!DOCTYPE html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title} - Delta-Events</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f8fafc;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 8px 24px rgba(15,23,42,0.06);">
            <tr>
              <td style="background:${headerGradient};padding:26px 32px;text-align:center;">
                <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:800;letter-spacing:0.5px;">DELTA-EVENTS</h1>
                <p style="margin:6px 0 0;color:#ecfdf5;font-size:13px;">${subtitle || "Plateforme d'Excursions & Randonnées Plein Air"}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="background-color:#f8fafc;padding:16px 32px;text-align:center;border-top:1px solid #e2e8f0;">
                <p style="margin:0;font-size:11px;color:#94a3b8;">
                  © 2026 Delta-Events (delta0events@gmail.com) — Tous droits réservés.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`;

const dispatchEmail = async ({ to, subject, text, html, htmlWithCid = null, attachments = [], logTag = 'EMAIL', fallbackUrl = null }) => {
  let lastUpstreamError = null;

  // 1. Priorité 1 : Webhook HTTPS Google Apps Script (utilise directement delta0events@gmail.com sur port 443)
  if (process.env.MAIL_WEBHOOK_URL) {
    try {
      const webhookResp = await sendViaMailWebhook({ to, subject, text, html, htmlWithCid, attachments });
      console.log(`[${logTag}] Envoyé à ${to} (mode: webhook-gmail${webhookResp?.v >= 2 ? '-v2' : ''})`);
      return { sent: true, mode: 'webhook', previewUrl: null, fallbackUrl };
    } catch (webhookErr) {
      lastUpstreamError = webhookErr.message;
      console.error(`[${logTag}] Échec MailWebhook vers ${to} :`, webhookErr.message);
    }
  }

  // 2. Priorité 2 : API HTTP Brevo (HTTPS port 443 — compatible Render gratuit)
  if (process.env.BREVO_API_KEY) {
    try {
      await sendViaBrevoApi({ to, subject, text, html, attachments });
      console.log(`[${logTag}] Envoyé à ${to} (mode: brevo-http)`);
      return { sent: true, mode: 'brevo', previewUrl: null, fallbackUrl };
    } catch (brevoErr) {
      lastUpstreamError = brevoErr.message;
      console.error(`[${logTag}] Échec API Brevo vers ${to} :`, brevoErr.message);
    }
  }

  // Si les ports SMTP sortants sont déjà détectés comme bloqués par l'hébergeur (ex: Render Free)
  if (smtpPortBlocked) {
    if (fallbackUrl) console.log(`[${logTag}] SMTP bloqué, lien direct : ${fallbackUrl}`);
    return {
      sent: false,
      mode: 'fallback',
      error: lastUpstreamError || 'SMTP port blocked on host',
      previewUrl: null,
      fallbackUrl
    };
  }

  const mailPayload = {
    from: getFromAddress(),
    to,
    subject,
    text,
    html: htmlWithCid || html,
    ...(Array.isArray(attachments) && attachments.length > 0 ? { attachments } : {})
  };

  try {
    const { transporter, mode } = await getTransporter();
    const info = await transporter.sendMail(mailPayload);

    const previewUrl = mode === 'ethereal' ? nodemailer.getTestMessageUrl(info) : null;
    console.log(`[${logTag}] Envoyé à ${to} (mode: ${mode})`);
    if (previewUrl) console.log(`[${logTag}] Aperçu Ethereal : ${previewUrl}`);
    if (fallbackUrl) console.log(`[${logTag}] Lien direct : ${fallbackUrl}`);

    return { sent: true, mode, previewUrl, fallbackUrl };
  } catch (error) {
    console.error(`[${logTag}] Échec SMTP vers ${to} :`, error.message);

    // Sur Render gratuit, les ports 25/465/587 sortants expirent (ETIMEDOUT) :
    // inutile de bloquer aussi sur Ethereal (également sur le port 587).
    const isPortTimeout =
      error.code === 'ETIMEDOUT' ||
      error.code === 'ESOCKET' ||
      error.code === 'ECONNREFUSED' ||
      /timeout/i.test(error.message || '');

    if (isPortTimeout && process.env.RENDER === 'true') {
      smtpPortBlocked = true;
      console.warn(`[${logTag}] Ports SMTP bloqués sur Render Free — bascule instantanée en mode secours.`);
      if (fallbackUrl) console.log(`[${logTag}] Lien de secours : ${fallbackUrl}`);
      return { sent: false, mode: 'fallback', error: lastUpstreamError || error.message, previewUrl: null, fallbackUrl };
    }

    // Sinon (ex: erreur identifiants SMTP en local), bascule sur Ethereal avec timeout court
    try {
      const ethereal = await getEtherealTransporter();
      const info = await ethereal.sendMail(mailPayload);
      const previewUrl = nodemailer.getTestMessageUrl(info);
      console.log(`[${logTag}] Bascule automatique Ethereal réussie : ${previewUrl}`);
      if (fallbackUrl) console.log(`[${logTag}] Lien direct : ${fallbackUrl}`);
      return {
        sent: true,
        mode: 'ethereal',
        smtpError: error.message,
        previewUrl,
        fallbackUrl
      };
    } catch (etherealErr) {
      if (fallbackUrl) console.log(`[${logTag}] Lien de secours : ${fallbackUrl}`);
      return { sent: false, mode: 'fallback', error: lastUpstreamError || error.message, previewUrl: null, fallbackUrl };
    }
  }
};

/**
 * 1. Email de confirmation d'inscription (SF-01 / SF-02)
 */
const sendVerificationEmail = async ({ to, prenom, nom, token, code, role = 'utilisateur', frontendUrl = null }) => {
  const verificationUrl = `${getFrontendUrl(frontendUrl)}/verifier-email/${token}`;
  const roleLabel = role === 'organisateur' ? 'Organisateur Partenaire' : 'Client';

  const codeBlock = code
    ? `
    <div style="text-align:center;margin:24px 0;padding:20px;background-color:#ecfdf5;border:2px dashed #10b981;border-radius:16px;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;color:#065f46;text-transform:uppercase;letter-spacing:1px;">
        Votre code de confirmation à 6 chiffres
      </p>
      <div style="font-size:34px;font-weight:900;letter-spacing:8px;color:#047857;font-family:'Courier New',Courier,monospace;">
        ${code}
      </div>
      <p style="margin:8px 0 0;font-size:12px;color:#047857;">
        Saisissez ce code directement sur le site <strong>Delta-Events</strong> (pratique si vous lisez cet email sur téléphone).
      </p>
    </div>
    `
    : '';

  const bodyHtml = `
    <h2 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Bienvenue ${prenom} ${nom} !</h2>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#475569;">
      Merci pour votre inscription en tant que <strong>${roleLabel}</strong> sur <strong>Delta-Events</strong>.
      Pour activer votre compte, saisissez le code ci-dessous sur le site ou cliquez sur le bouton de confirmation :
    </p>
    ${codeBlock}
    <div style="text-align:center;margin:24px 0;">
      <a href="${verificationUrl}" style="display:inline-block;background-color:#059669;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:14px 28px;border-radius:12px;">
        Confirmer mon adresse email
      </a>
    </div>
    <p style="margin:0 0 10px;font-size:12px;color:#64748b;">
      Code et lien valables <strong>24 heures</strong> :
    </p>
    <p style="margin:0 0 16px;font-size:12px;word-break:break-all;background-color:#f1f5f9;padding:10px 12px;border-radius:8px;color:#0f766e;">
      ${verificationUrl}
    </p>
  `;

  const result = await dispatchEmail({
    to,
    subject: `Votre code Delta-Events : ${code || 'Confirmez votre inscription'}`,
    text: `Bonjour ${prenom} ${nom},\n\nVotre code de confirmation Delta-Events est : ${code || ''}\n\nOu confirmez via ce lien (valable 24h) :\n${verificationUrl}`,
    html: wrapHtmlTemplate({ title: 'Confirmation d’inscription', bodyHtml }),
    logTag: 'EMAIL-VERIFY',
    fallbackUrl: verificationUrl
  });

  return { ...result, verificationUrl };
};

/**
 * 2. Email de réinitialisation du mot de passe (SF-04)
 */
const sendPasswordResetEmail = async ({ to, prenom, nom, token, frontendUrl = null }) => {
  const resetUrl = `${getFrontendUrl(frontendUrl)}/reinitialiser-mot-de-passe/${token}`;

  const bodyHtml = `
    <h2 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Réinitialisation de votre mot de passe</h2>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#475569;">
      Bonjour <strong>${prenom} ${nom}</strong>, vous avez demandé la réinitialisation du mot de passe de votre compte Delta-Events.
      Cliquez sur le bouton ci-dessous pour choisir un nouveau mot de passe :
    </p>
    <div style="text-align:center;margin:28px 0;">
      <a href="${resetUrl}" style="display:inline-block;background-color:#0f172a;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:14px 28px;border-radius:12px;">
        Choisir un nouveau mot de passe
      </a>
    </div>
    <p style="margin:0 0 10px;font-size:12px;color:#64748b;">
      Ce lien expire dans <strong>1 heure</strong>. Si vous n'êtes pas à l'origine de cette demande, ignorez simplement cet email.
    </p>
    <p style="margin:0;font-size:12px;word-break:break-all;background-color:#f1f5f9;padding:10px 12px;border-radius:8px;color:#334155;">
      ${resetUrl}
    </p>
  `;

  const result = await dispatchEmail({
    to,
    subject: 'Réinitialisation de votre mot de passe — Delta-Events',
    text: `Bonjour ${prenom} ${nom},\n\nRéinitialisez votre mot de passe Delta-Events via ce lien (valable 1 heure) :\n${resetUrl}`,
    html: wrapHtmlTemplate({
      title: 'Réinitialisation mot de passe',
      subtitle: 'Sécurité de votre compte',
      bodyHtml,
      headerGradient: 'linear-gradient(135deg,#0f172a,#334155)'
    }),
    logTag: 'EMAIL-RESET',
    fallbackUrl: resetUrl
  });

  return { ...result, resetUrl };
};

/**
 * 3. Email de confirmation de réservation avec récapitulatif complet, billets QR individuels & facture PDF (SF-13 / SF-18 / SF-30 / SF-31)
 */
const sendReservationConfirmationEmail = async ({
  to,
  prenom,
  nom = '',
  excursion,
  nbPlaces,
  montantTotal,
  reservationId,
  modePaiement = null,
  telephonePaiement = null,
  referenceTransaction = null,
  datePaiement = null,
  pdfBuffer = null,
  pdfDownloadUrl = null,
  billets = [],
  frontendUrl = null,
  apiBaseUrl = null
}) => {
  const dateStr = new Date(excursion.date_excursion).toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
  const year = new Date(datePaiement || Date.now()).getFullYear();
  const invoiceNumber = `FAC-${year}-${String(reservationId).padStart(4, '0')}`;
  const resolvedFrontend = getFrontendUrl(frontendUrl);
  const detailUrl = `${resolvedFrontend}/confirmation-paiement/${reservationId}`;
  const unitPrice = excursion.prix ?? (nbPlaces ? montantTotal / nbPlaces : montantTotal);

  const sortedBillets = Array.isArray(billets)
    ? [...billets].sort((a, b) => a.numero_place - b.numero_place)
    : [];

  // URL API publique (évite localhost dans un e-mail distant si envoyé via webhook/Brevo)
  const rawApiBase = (apiBaseUrl || process.env.RENDER_EXTERNAL_URL || 'https://delta-events-api.onrender.com').replace(/\/$/, '');
  const publicApiBase =
    /^http:\/\/localhost\b|^http:\/\/127\.0\.0\.1\b/i.test(rawApiBase) && (process.env.MAIL_WEBHOOK_URL || process.env.BREVO_API_KEY)
      ? (process.env.RENDER_EXTERNAL_URL || 'https://delta-events-api.onrender.com').replace(/\/$/, '')
      : rawApiBase;

  // Toujours générer les QR codes PNG (logo Delta-Events centré) pour l'intégration CID directe dans Gmail & SMTP
  const qrInlineAttachments = [];
  if (sortedBillets.length > 0) {
    for (const billet of sortedBillets) {
      try {
        const qrBuf = await generateTicketQrPngBuffer(billet.code_unique, resolvedFrontend);
        qrInlineAttachments.push({
          filename: `QR_${billet.code_unique}.png`,
          content: qrBuf,
          contentType: 'image/png',
          cid: `qr_ticket_${billet.numero_place}`
        });
      } catch (qrErr) {
        console.error('Erreur génération QR inline email:', qrErr.message);
      }
    }
  }

  const inclusItems = [];
  if (excursion.inclus_transport) inclusItems.push('Transport');
  if (excursion.inclus_repas) inclusItems.push('Repas / Collation');
  if (excursion.inclus_equipement) inclusItems.push('Équipement');
  if (excursion.autres_inclus) inclusItems.push(excursion.autres_inclus);
  const inclusText = inclusItems.length > 0 ? inclusItems.join(' • ') : 'Encadrement par guide certifié';

  const paymentBlock = modePaiement
    ? `
      <div style="background-color:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:14px 16px;margin-bottom:18px;font-size:13px;line-height:1.65;color:#065f46;">
        <div style="font-weight:800;text-transform:uppercase;font-size:11px;letter-spacing:0.6px;margin-bottom:4px;">Paiement Mobile Money confirmé</div>
        <div><strong>Facture N° :</strong> ${invoiceNumber}</div>
        <div><strong>Opérateur :</strong> ${modePaiement}${telephonePaiement ? ` (${telephonePaiement})` : ''}</div>
        ${referenceTransaction ? `<div><strong>Réf. transaction :</strong> <span style="font-family:'Courier New',monospace;font-weight:700;">${referenceTransaction}</span></div>` : ''}
      </div>
    `
    : '';

  const rdvRow = excursion.point_rendez_vous
    ? `<tr><td style="padding:6px 0;color:#64748b;width:42%;">Point de rendez-vous</td><td style="padding:6px 0;color:#065f46;font-weight:700;">${excursion.point_rendez_vous}</td></tr>`
    : '';

  const buildTicketsHtml = (useCid) => (sortedBillets.length > 0
    ? `
      <div style="margin:22px 0;">
        <div style="font-size:11px;font-weight:800;color:#047857;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:10px;">
          Vos billets individuels (${sortedBillets.length} QR code${sortedBillets.length > 1 ? 's' : ''} unique${sortedBillets.length > 1 ? 's' : ''})
        </div>
        <p style="margin:0 0 12px;font-size:12.5px;color:#475569;line-height:1.5;">
          Chaque participant dispose de son propre QR code à présenter à l'organisateur au point de rendez-vous (<strong>${excursion.point_rendez_vous || excursion.lieu}</strong>) — également inclus dans la facture PDF jointe :
        </p>
        ${sortedBillets.map((billet) => {
          const qrSrc = useCid
            ? `cid:qr_ticket_${billet.numero_place}`
            : `${publicApiBase}/api/reservations/billets/${encodeURIComponent(billet.code_unique)}/qr.png?v=3`;
          const verifyUrl = `${resolvedFrontend}/verifier-billet/${encodeURIComponent(billet.code_unique)}`;
          return `
            <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #cbd5e1;border-left:5px solid #059669;border-radius:12px;margin-bottom:12px;background-color:#ffffff;">
              <tr>
                <td style="padding:14px 16px;vertical-align:middle;">
                  <div style="display:inline-block;background-color:#ecfdf5;color:#047857;font-size:10px;font-weight:800;padding:3px 9px;border-radius:999px;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:6px;">
                    Participant ${billet.numero_place} / ${sortedBillets.length}
                  </div>
                  <div style="font-size:13px;font-weight:800;color:#0f172a;margin-bottom:4px;">
                    ${excursion.titre}
                  </div>
                  <div style="font-size:11px;color:#64748b;margin-bottom:8px;">
                    Code billet unique :
                  </div>
                  <div style="font-family:'Courier New',Courier,monospace;font-size:14px;font-weight:900;color:#0f172a;background-color:#f1f5f9;padding:6px 10px;border-radius:8px;display:inline-block;letter-spacing:0.5px;">
                    ${billet.code_unique}
                  </div>
                  <div style="margin-top:8px;">
                    <a href="${verifyUrl}" style="font-size:11px;color:#059669;font-weight:700;text-decoration:none;">
                      Ouvrir ce billet vérifiable →
                    </a>
                  </div>
                </td>
                <td width="150" style="padding:12px;text-align:center;vertical-align:middle;border-left:1px dashed #cbd5e1;">
                  <img src="${qrSrc}" alt="QR Code ${billet.code_unique}" width="132" height="132" style="display:block;margin:0 auto;border-radius:8px;border:1px solid #e2e8f0;" />
                  <div style="font-size:9px;color:#64748b;font-weight:700;margin-top:4px;text-transform:uppercase;">
                    À scanner au départ
                  </div>
                </td>
              </tr>
            </table>
          `;
        }).join('')}
      </div>
    `
    : '');

  const resolvedPdfUrl = pdfDownloadUrl || detailUrl;

  const buildBodyHtml = (useCid) => `
    <h2 style="margin:0 0 10px;font-size:21px;color:#0f172a;">Réservation confirmée</h2>
    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#475569;">
      Bonjour <strong>${prenom}${nom ? ' ' + nom : ''}</strong>, merci pour votre confiance ! Voici le récapitulatif complet de votre commande <strong>#${reservationId}</strong> (${invoiceNumber}) ainsi que vos billets QR individuels :
    </p>
    ${paymentBlock}
    <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:18px;margin-bottom:20px;">
      <div style="font-size:11px;font-weight:800;color:#047857;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:10px;">
        Récapitulatif de votre excursion
      </div>
      <table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;border-collapse:collapse;">
        <tr><td style="padding:6px 0;color:#64748b;width:42%;">Excursion</td><td style="padding:6px 0;color:#0f172a;font-weight:700;">${excursion.titre}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Lieu</td><td style="padding:6px 0;color:#0f172a;font-weight:600;">${excursion.lieu}</td></tr>
        ${rdvRow}
        <tr><td style="padding:6px 0;color:#64748b;">Date &amp; Heure</td><td style="padding:6px 0;color:#0f172a;font-weight:600;">${dateStr} à ${excursion.heure_debut}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Inclus dans le tarif</td><td style="padding:6px 0;color:#334155;">${inclusText}</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;border-top:1px solid #e2e8f0;">Places réservées</td><td style="padding:6px 0;color:#0f172a;font-weight:700;border-top:1px solid #e2e8f0;">${nbPlaces} × ${Number(unitPrice).toLocaleString('fr-FR')} FCFA</td></tr>
        <tr><td style="padding:6px 0;color:#64748b;">Frais de service</td><td style="padding:6px 0;color:#059669;font-weight:700;">Gratuit (0 FCFA)</td></tr>
        <tr><td style="padding:10px 0 0;color:#0f172a;font-weight:800;font-size:14px;border-top:2px solid #cbd5e1;">Montant total</td><td style="padding:10px 0 0;color:#059669;font-weight:900;font-size:16px;border-top:2px solid #cbd5e1;">${Number(montantTotal).toLocaleString('fr-FR')} FCFA</td></tr>
      </table>
    </div>
    ${buildTicketsHtml(useCid)}
    <p style="margin:0 0 18px;font-size:12.5px;line-height:1.55;color:#475569;">
      Votre facture officielle <strong>${invoiceNumber}</strong> et <strong>l'ensemble de vos billets QR individuels</strong> sont regroupés dans le document PDF${pdfBuffer ? ' joint à cet e-mail et' : ''} téléchargeable directement ci-dessous :
    </p>
    <div style="text-align:center;margin-bottom:12px;">
      <a href="${resolvedPdfUrl}" style="display:inline-block;background-color:#059669;color:#ffffff;text-decoration:none;font-weight:800;font-size:14px;padding:13px 26px;border-radius:12px;">
        Télécharger le PDF (Facture + Billets QR)
      </a>
    </div>
    <div style="text-align:center;">
      <a href="${detailUrl}" style="display:inline-block;background-color:#0f172a;color:#ffffff;text-decoration:none;font-weight:700;font-size:12.5px;padding:10px 20px;border-radius:10px;">
        Ouvrir mon reçu et mes QR codes en ligne
      </a>
    </div>
  `;

  const attachments = [
    ...(pdfBuffer
      ? [{
          filename: `Facture_Billets_Delta-Events_${reservationId}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf'
        }]
      : []),
    ...qrInlineAttachments
  ];

  const ticketCodesText = sortedBillets.length > 0
    ? `\n\nVos codes billets individuels (1 par participant) :\n${sortedBillets.map((b) => `- Participant ${b.numero_place}/${sortedBillets.length} : ${b.code_unique}`).join('\n')}`
    : '';

  const htmlHttp = wrapHtmlTemplate({
    title: `Billets QR & Facture ${invoiceNumber}`,
    subtitle: 'Reçu de commande & Billets électroniques vérifiables',
    bodyHtml: buildBodyHtml(false)
  });

  const htmlWithCid = qrInlineAttachments.length > 0
    ? wrapHtmlTemplate({
        title: `Billets QR & Facture ${invoiceNumber}`,
        subtitle: 'Reçu de commande & Billets électroniques vérifiables',
        bodyHtml: buildBodyHtml(true)
      })
    : htmlHttp;

  return dispatchEmail({
    to,
    subject: `Vos billets QR & Facture ${invoiceNumber} : ${excursion.titre}`,
    text: `Bonjour ${prenom},\n\nVotre réservation #${reservationId} (${invoiceNumber}) pour "${excursion.titre}" (${nbPlaces} place(s), ${Number(montantTotal).toLocaleString('fr-FR')} FCFA) le ${dateStr} à ${excursion.heure_debut} est confirmée${modePaiement ? ` et payée via ${modePaiement} (Réf. ${referenceTransaction || ''})` : ''}.\nPoint de rendez-vous : ${excursion.point_rendez_vous || excursion.lieu}\nInclus : ${inclusText}${ticketCodesText}\n\nTéléchargez votre facture PDF avec tous vos QR codes ici : ${resolvedPdfUrl}\nOu consultez votre reçu en ligne : ${detailUrl}`,
    html: htmlHttp,
    htmlWithCid,
    attachments,
    logTag: 'EMAIL-BOOKING',
    fallbackUrl: detailUrl
  });
};

/**
 * 4. Email d'annulation d'excursion par l'organisateur (SF-08 / SF-18)
 */
const sendExcursionCancelledEmail = async ({ to, prenom, excursion }) => {
  const dateStr = new Date(excursion.date_excursion).toLocaleDateString('fr-FR', {
    day: 'numeric', month: 'long', year: 'numeric'
  });

  const bodyHtml = `
    <h2 style="margin:0 0 12px;font-size:20px;color:#b91c1c;">Excursion annulée par l'organisateur</h2>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#475569;">
      Bonjour <strong>${prenom}</strong>, nous sommes désolés de vous informer que l'excursion suivante a été annulée :
    </p>
    <div style="background-color:#fef2f2;border:1px solid #fecaca;border-radius:14px;padding:18px;margin-bottom:20px;font-size:13px;line-height:1.7;color:#7f1d1d;">
      <div><strong>Excursion :</strong> ${excursion.titre}</div>
      <div><strong>Date prévue :</strong> ${dateStr} à ${excursion.heure_debut}</div>
      <div><strong>Lieu :</strong> ${excursion.lieu}</div>
    </div>
    <p style="margin:0;font-size:13px;color:#64748b;">
      Votre réservation a automatiquement été annulée. N'hésitez pas à découvrir nos autres sorties disponibles sur Delta-Events.
    </p>
  `;

  return dispatchEmail({
    to,
    subject: `Annulation de l'excursion : ${excursion.titre}`,
    text: `Bonjour ${prenom}, l'excursion "${excursion.titre}" prévue le ${dateStr} à ${excursion.lieu} a été annulée par l'organisateur.`,
    html: wrapHtmlTemplate({
      title: 'Annulation d’excursion',
      bodyHtml,
      headerGradient: 'linear-gradient(135deg,#991b1b,#dc2626)'
    }),
    logTag: 'EMAIL-CANCEL'
  });
};

/**
 * 5. Email de rappel J-1 avant l'excursion (SF-18)
 */
const sendExcursionReminderEmail = async ({ to, prenom, excursion, nbPlaces }) => {
  const dateStr = new Date(excursion.date_excursion).toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
  const detailUrl = `${getFrontendUrl()}/excursions/${excursion.slug || excursion.id}`;

  const bodyHtml = `
    <h2 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Rappel J-1 : votre sortie a lieu demain</h2>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#475569;">
      Bonjour <strong>${prenom}</strong>, préparez vos affaires ! Votre excursion est prévue pour demain :
    </p>
    <div style="background-color:#fffbeb;border:1px solid #fde68a;border-radius:14px;padding:18px;margin-bottom:20px;font-size:13px;line-height:1.7;color:#78350f;">
      <div><strong>Excursion :</strong> ${excursion.titre}</div>
      <div><strong>Date &amp; Heure de départ :</strong> ${dateStr} à ${excursion.heure_debut}</div>
      <div><strong>Lieu :</strong> ${excursion.lieu}</div>
      <div><strong>Nombre de places :</strong> ${nbPlaces}</div>
    </div>
    <div style="text-align:center;">
      <a href="${detailUrl}" style="display:inline-block;background-color:#d97706;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:12px;">
        Revoir la fiche de l'excursion
      </a>
    </div>
  `;

  return dispatchEmail({
    to,
    subject: `Rappel J-1 : ${excursion.titre} demain à ${excursion.heure_debut}`,
    text: `Bonjour ${prenom}, rappel J-1 : votre excursion "${excursion.titre}" a lieu demain (${dateStr}) à ${excursion.heure_debut} à ${excursion.lieu} (${nbPlaces} place(s)).`,
    html: wrapHtmlTemplate({
      title: 'Rappel J-1',
      subtitle: 'Votre aventure approche !',
      bodyHtml,
      headerGradient: 'linear-gradient(135deg,#b45309,#f59e0b)'
    }),
    logTag: 'EMAIL-REMINDER'
  });
};

/**
 * 6. Message envoyé depuis la page Contactez-nous
 */
const sendContactMessageEmail = async ({ nom, email, telephone = '', sujet, message }) => {
  const supportEmail = process.env.CONTACT_EMAIL || 'delta0events@gmail.com';
  const escapeHtml = (str) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const safeNom = escapeHtml(nom);
  const safeEmail = escapeHtml(email);
  const safeTel = escapeHtml(telephone);
  const safeSujet = escapeHtml(sujet);
  const safeMessage = escapeHtml(message).replace(/\n/g, '<br/>');

  const bodyHtml = `
    <h2 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Nouveau message de contact</h2>
    <p style="margin:0 0 16px;font-size:13.5px;color:#475569;line-height:1.6;">
      Un visiteur vient d'envoyer une demande depuis la page <strong>Contactez-nous</strong> de <strong>Delta-Events</strong> :
    </p>
    <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:16px 18px;margin-bottom:18px;font-size:13px;line-height:1.7;color:#334155;">
      <div><strong>Nom :</strong> ${safeNom}</div>
      <div><strong>E-mail :</strong> <a href="mailto:${safeEmail}" style="color:#059669;text-decoration:none;font-weight:700;">${safeEmail}</a></div>
      ${safeTel ? `<div><strong>Téléphone :</strong> ${safeTel}</div>` : ''}
      <div><strong>Sujet :</strong> ${safeSujet}</div>
    </div>
    <div style="background-color:#ecfdf5;border-left:4px solid #059669;border-radius:10px;padding:16px;font-size:13.5px;line-height:1.65;color:#0f172a;">
      ${safeMessage}
    </div>
  `;

  return dispatchEmail({
    to: supportEmail,
    subject: `[Contact Delta-Events] ${sujet} — ${nom}`,
    text: `Nouveau message de contact Delta-Events\n\nNom : ${nom}\nEmail : ${email}\nTéléphone : ${telephone || 'Non renseigné'}\nSujet : ${sujet}\n\nMessage :\n${message}`,
    html: wrapHtmlTemplate({
      title: 'Message de contact',
      subtitle: 'Support Client & Partenariats — Libreville, GABON',
      bodyHtml
    }),
    logTag: 'EMAIL-CONTACT'
  });
};

module.exports = {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendReservationConfirmationEmail,
  sendExcursionCancelledEmail,
  sendExcursionReminderEmail,
  sendContactMessageEmail
};
