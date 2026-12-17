/**
 * Relais Gmail HTTPS v2 pour Delta-Events (Google Apps Script)
 * - Envoie les e-mails depuis delta0events@gmail.com via HTTPS (port 443, jamais bloqué par Render)
 * - Supporte les images QR codes embarquées directement dans Gmail (inlineImages / cid:)
 * - Supporte la pièce jointe PDF complète (Facture + Billets QR individuels)
 *
 * Déploiement :
 * 1. Ouvrir https://script.google.com avec delta0events@gmail.com
 * 2. Coller ce code dans le projet existant, Enregistrer (Ctrl+S)
 * 3. Déployer -> Gérer les déploiements -> Icône crayon (Modifier) -> Nouvelle version -> Déployer
 *    (l'URL MAIL_WEBHOOK_URL dans Render reste identique !)
 */
function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    if (data.secret !== "delta_events_2026_mail_key") {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: "Unauthorized" }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    var options = {
      to: data.to,
      subject: data.subject,
      body: data.text || "",
      htmlBody: data.htmlWithCid || data.html || "",
      name: "Delta-Events"
    };

    // Images QR codes intégrées directement dans le corps Gmail (cid:qr_ticket_1, ...)
    if (data.inlineImages && typeof data.inlineImages === "object") {
      var inlineMap = {};
      var hasInline = false;
      for (var key in data.inlineImages) {
        if (!Object.prototype.hasOwnProperty.call(data.inlineImages, key)) continue;
        var img = data.inlineImages[key];
        if (img && img.data) {
          inlineMap[key] = Utilities.newBlob(
            Utilities.base64Decode(img.data),
            img.mimeType || "image/png",
            img.name || (key + ".png")
          );
          hasInline = true;
        }
      }
      if (hasInline) {
        options.inlineImages = inlineMap;
      }
    }

    // Pièces jointes (ex: Facture_Billets_Delta-Events_<id>.pdf avec tous les QR codes)
    if (data.attachments && data.attachments.length) {
      var blobs = [];
      for (var i = 0; i < data.attachments.length; i++) {
        var att = data.attachments[i];
        if (att && att.data) {
          blobs.push(
            Utilities.newBlob(
              Utilities.base64Decode(att.data),
              att.mimeType || "application/pdf",
              att.name || "Facture_Billets_Delta-Events.pdf"
            )
          );
        }
      }
      if (blobs.length) {
        options.attachments = blobs;
      }
    }

    MailApp.sendEmail(options);

    return ContentService.createTextOutput(JSON.stringify({
      ok: true,
      v: 2,
      inlineCount: options.inlineImages ? Object.keys(options.inlineImages).length : 0,
      attachmentCount: options.attachments ? options.attachments.length : 0
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
