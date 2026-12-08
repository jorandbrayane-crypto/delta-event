const PDFDocument = require('pdfkit');
const { generateTicketQrPngBuffer } = require('./ticketService');

const formatMoney = (val) => {
  const num = Math.round(Number(val || 0));
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' FCFA';
};

const formatDateFr = (dateVal, withTime = false) => {
  if (!dateVal) return '—';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '—';
  const opts = withTime
    ? { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' };
  return d.toLocaleDateString('fr-FR', opts);
};

/**
 * Génère un reçu / facture PDF professionnel Delta-Events (Buffer) via PDFKit,
 * complété par les billets individuels d'embarquement avec QR code unique (1 par participant).
 */
const generateInvoicePdfBuffer = async (reservation, frontendUrl = null) => {
  const billets = Array.isArray(reservation.billets)
    ? [...reservation.billets].sort((a, b) => a.numero_place - b.numero_place)
    : [];

  // Pré-génération asynchrone des QR codes PNG en mémoire pour chaque participant
  const qrBuffers = await Promise.all(
    billets.map((b) => generateTicketQrPngBuffer(b.code_unique, frontendUrl).catch(() => null))
  );

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 45,
        info: {
          Title: `Facture & Billets Delta-Events #${reservation.id}`,
          Author: 'Delta-Events — Libreville, GABON',
          Subject: `Reçu de paiement et billets QR #${reservation.id}`
        }
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const exc = reservation.excursion || {};
      const user = reservation.utilisateur || {};
      const orga = exc.organisateur || {};
      const year = new Date(reservation.date_paiement || reservation.created_at || Date.now()).getFullYear();
      const invoiceNum = `FAC-${year}-${String(reservation.id).padStart(4, '0')}`;
      const statusRaw = reservation.statut_paiement || 'en_attente';
      const isPaid = statusRaw === 'payé';
      const isRefunded = statusRaw === 'remboursé';
      const rdvText = exc.point_rendez_vous || `${exc.lieu || 'Lieu communiqué par le guide'}`;
      const clientFullName = `${user.prenom || ''} ${user.nom || ''}`.trim() || 'Client Delta-Events';

      // ==================== PAGE 1 : REÇU & FACTURE ====================
      // 1. Bandeau en-tête
      doc.rect(0, 0, doc.page.width, 118).fill('#064e3b');
      doc.rect(0, 118, doc.page.width, 4).fill('#fbbf24');

      // Logo géométrique vectoriel Delta-Events
      const lx = 45;
      const ly = 26;
      doc.roundedRect(lx, ly, 48, 48, 11).fill('#10b981');
      doc.circle(lx + 34, ly + 14, 4.5).fill('#fbbf24');
      doc.polygon([lx + 24, ly + 10], [lx + 10, ly + 37], [lx + 20, ly + 37], [lx + 25, ly + 28]).fill('#ffffff');
      doc.polygon([lx + 24, ly + 10], [lx + 25, ly + 28], [lx + 30, ly + 37], [lx + 39, ly + 37]).fill('#a7f3d0');

      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(20).text('DELTA-EVENTS', 105, 28);
      doc.fillColor('#a7f3d0').font('Helvetica').fontSize(9.5)
        .text("Plateforme d'Excursions & Activités de Plein Air", 105, 53);
      doc.fillColor('#d1fae5').font('Helvetica').fontSize(8.5)
        .text('Libreville - GABON  |  delta0events@gmail.com  |  delta-event.netlify.app', 105, 68);

      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(13)
        .text('REÇU & FACTURE', 360, 26, { width: 190, align: 'right' });
      doc.fillColor('#fde68a').font('Helvetica-Bold').fontSize(10.5)
        .text(invoiceNum, 360, 44, { width: 190, align: 'right' });
      doc.fillColor('#d1fae5').font('Helvetica').fontSize(8.5)
        .text(`Émis le ${formatDateFr(reservation.date_paiement || reservation.created_at, true)}`, 340, 61, { width: 210, align: 'right' });

      const badgeText = isPaid ? 'STATUT : PAYÉ' : isRefunded ? 'STATUT : REMBOURSÉ' : 'STATUT : EN ATTENTE';
      const badgeColor = isPaid ? '#10b981' : isRefunded ? '#0284c7' : '#d97706';
      doc.roundedRect(425, 81, 125, 22, 11).fill(badgeColor);
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(8.5)
        .text(badgeText, 425, 87, { width: 125, align: 'center' });

      // 2. Blocs Client & Paiement
      let y = 142;

      doc.roundedRect(45, y, 245, 92, 10).fillAndStroke('#f8fafc', '#e2e8f0');
      doc.fillColor('#047857').font('Helvetica-Bold').fontSize(8.5)
        .text('FACTURÉ À (CLIENT)', 58, y + 12);
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(11)
        .text(clientFullName, 58, y + 28, { width: 220 });
      doc.fillColor('#475569').font('Helvetica').fontSize(9)
        .text(`Email : ${user.email || '—'}`, 58, y + 46, { width: 220 })
        .text(`Téléphone : ${user.telephone || reservation.telephone_paiement || '—'}`, 58, y + 61, { width: 220 })
        .text(`Réservation N° : #${reservation.id}`, 58, y + 75, { width: 220 });

      doc.roundedRect(305, y, 245, 92, 10).fillAndStroke('#ecfdf5', '#a7f3d0');
      doc.fillColor('#065f46').font('Helvetica-Bold').fontSize(8.5)
        .text('DÉTAILS DU RÈGLEMENT', 318, y + 12);
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(10.5)
        .text(reservation.mode_paiement || 'Paiement en ligne', 318, y + 28, { width: 220 });
      doc.fillColor('#334155').font('Helvetica').fontSize(9)
        .text(`Numéro débité : ${reservation.telephone_paiement || '—'}`, 318, y + 46, { width: 220 })
        .text(`Réf. transaction : ${reservation.reference_transaction || 'En attente'}`, 318, y + 61, { width: 220 })
        .text(`Date règlement : ${formatDateFr(reservation.date_paiement || reservation.created_at, true)}`, 318, y + 75, { width: 220 });

      // 3. Détails de l'excursion
      y += 110;
      doc.roundedRect(45, y, 505, 118, 10).fillAndStroke('#ffffff', '#cbd5e1');
      doc.fillColor('#1e3a8a').font('Helvetica-Bold').fontSize(9)
        .text("DÉTAILS DE L'EXCURSION RÉSERVÉE", 58, y + 12);

      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(12.5)
        .text(exc.titre || 'Excursion Delta-Events', 58, y + 28, { width: 480 });

      doc.fillColor('#475569').font('Helvetica').fontSize(9)
        .text(`Organisateur : ${orga.nom_structure || 'Partenaire certifié Delta-Events'}`, 58, y + 48, { width: 235 })
        .text(`Lieu : ${exc.lieu || '—'}`, 305, y + 48, { width: 235 })
        .text(`Date : ${formatDateFr(exc.date_excursion)}`, 58, y + 64, { width: 235 })
        .text(`Heure de départ : ${exc.heure_debut || '08:00'}`, 305, y + 64, { width: 235 });

      doc.fillColor('#065f46').font('Helvetica-Bold').fontSize(9)
        .text(`Point de rendez-vous : ${rdvText}`, 58, y + 82, { width: 480 });

      const inclusList = [];
      if (exc.inclus_transport) inclusList.push('Transport');
      if (exc.inclus_repas) inclusList.push('Repas / Collation');
      if (exc.inclus_equipement) inclusList.push('Équipement');
      if (exc.autres_inclus) inclusList.push(exc.autres_inclus);
      const inclusStr = inclusList.length > 0 ? inclusList.join(' • ') : 'Encadrement par guide certifié';
      doc.fillColor('#334155').font('Helvetica').fontSize(8.5)
        .text(`Inclus dans le tarif : ${inclusStr}`, 58, y + 98, { width: 480 });

      // 4. Tableau de facturation
      y += 136;
      doc.roundedRect(45, y, 505, 26, 6).fill('#0f172a');
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(9)
        .text('Désignation', 58, y + 8, { width: 245 })
        .text('Qté', 310, y + 8, { width: 45, align: 'center' })
        .text('Prix unitaire', 360, y + 8, { width: 85, align: 'right' })
        .text('Total', 450, y + 8, { width: 88, align: 'right' });

      y += 30;
      const unitPrice = exc.prix ?? (reservation.nb_places ? reservation.montant_total / reservation.nb_places : reservation.montant_total);

      doc.rect(45, y, 505, 34).fill('#ffffff');
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(9.5)
        .text(exc.titre || 'Réservation Excursion', 58, y + 7, { width: 245, height: 13, lineBreak: false, ellipsis: true });
      doc.fillColor('#64748b').font('Helvetica').fontSize(8)
        .text('Place(s) participant — Tarif unitaire', 58, y + 21, { width: 245, lineBreak: false });
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(9.5)
        .text(String(reservation.nb_places || 1), 310, y + 11, { width: 45, align: 'center' })
        .text(formatMoney(unitPrice), 360, y + 11, { width: 85, align: 'right' })
        .text(formatMoney(reservation.montant_total), 450, y + 11, { width: 88, align: 'right' });
      doc.moveTo(45, y + 34).lineTo(550, y + 34).strokeColor('#e2e8f0').lineWidth(1).stroke();

      y += 34;
      doc.rect(45, y, 505, 28).fill('#f8fafc');
      doc.fillColor('#475569').font('Helvetica').fontSize(9)
        .text('Frais de service & transaction Mobile Money', 58, y + 9, { width: 245 })
        .text('1', 310, y + 9, { width: 45, align: 'center' })
        .text('0 FCFA', 360, y + 9, { width: 85, align: 'right' });
      doc.fillColor('#059669').font('Helvetica-Bold').fontSize(9)
        .text('Gratuit', 450, y + 9, { width: 88, align: 'right' });
      doc.moveTo(45, y + 28).lineTo(550, y + 28).strokeColor('#cbd5e1').lineWidth(1).stroke();

      y += 38;
      doc.roundedRect(310, y, 240, 44, 10).fill('#064e3b');
      doc.fillColor('#a7f3d0').font('Helvetica-Bold').fontSize(8.5)
        .text(isPaid ? 'MONTANT TOTAL RÉGLÉ (TTC)' : 'MONTANT TOTAL (TTC)', 324, y + 9);
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(16)
        .text(formatMoney(reservation.montant_total), 324, y + 22, { width: 212, align: 'right' });

      doc.roundedRect(45, y, 245, 44, 10).fillAndStroke('#f8fafc', '#cbd5e1');
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(8.5)
        .text('JUSTIFICATIF & BILLETS QR INCLUS', 58, y + 9);
      doc.fillColor('#475569').font('Helvetica').fontSize(8)
        .text(
          billets.length > 0
            ? `${billets.length} billet(s) individuel(s) avec QR code joint(s) en page suivante.`
            : 'Présentez ce reçu (PDF ou imprimé) au guide le jour du départ.',
          58,
          y + 22,
          { width: 220 }
        );

      // 5. Conditions d'annulation
      y += 62;
      const cancelPolicy =
        exc.conditions_annulation ||
        (exc.date_limite_annulation
          ? `Annulation gratuite possible jusqu'au ${formatDateFr(exc.date_limite_annulation)}. Passé ce délai, la réservation n'est plus annulable.`
          : 'Annulation gratuite possible jusqu’à 24h avant le départ.');

      doc.roundedRect(45, y, 505, 58, 8).fillAndStroke('#fffbeb', '#fde68a');
      doc.fillColor('#92400e').font('Helvetica-Bold').fontSize(8.5)
        .text("CONDITIONS D'ANNULATION & INFORMATIONS PRATIQUES", 58, y + 10);
      doc.fillColor('#78350f').font('Helvetica').fontSize(8.5)
        .text(cancelPolicy, 58, y + 24, { width: 480 });

      // 6. Pied de page Page 1
      doc.moveTo(45, 748).lineTo(550, 748).strokeColor('#e2e8f0').lineWidth(1).stroke();
      doc.fillColor('#64748b').font('Helvetica').fontSize(8)
        .text(
          `Delta-Events — Libreville, GABON • Contact : delta0events@gmail.com • Facture ${invoiceNum}`,
          45,
          758,
          { width: 505, align: 'center', lineBreak: false }
        )
        .text(
          'Merci de votre confiance et excellente excursion avec Delta-Events !',
          45,
          772,
          { width: 505, align: 'center', lineBreak: false }
        );

      // ==================== PAGES SUIVANTES : BILLETS QR INDIVIDUELS ====================
      if (billets.length > 0) {
        const cardsPerPage = 3;

        for (let idx = 0; idx < billets.length; idx++) {
          const slot = idx % cardsPerPage;
          if (slot === 0) {
            doc.addPage({ size: 'A4', margin: 45 });

            // En-tête compact de la page des billets
            doc.rect(0, 0, doc.page.width, 74).fill('#064e3b');
            doc.rect(0, 74, doc.page.width, 3).fill('#fbbf24');
            doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(15)
              .text("BILLETS INDIVIDUELS D'EMBARQUEMENT (QR CODE)", 45, 20);
            doc.fillColor('#a7f3d0').font('Helvetica').fontSize(9)
              .text(
                `Réservation #${reservation.id} • Facture ${invoiceNum} • 1 QR code unique à présenter par participant au point de rendez-vous`,
                45,
                43,
                { width: 505 }
              );

            // Pied de page billets
            doc.moveTo(45, 756).lineTo(550, 756).strokeColor('#e2e8f0').lineWidth(1).stroke();
            doc.fillColor('#64748b').font('Helvetica').fontSize(8)
              .text(
                `Delta-Events — Libreville, GABON • Chaque QR code est à usage unique et vérifié par l'organisateur au départ.`,
                45,
                766,
                { width: 505, align: 'center', lineBreak: false }
              );
          }

          const billet = billets[idx];
          const qrBuf = qrBuffers[idx];
          const cardY = 98 + slot * 212;
          const cardH = 192;

          // Conteneur carte billet
          doc.roundedRect(45, cardY, 505, cardH, 12).fillAndStroke('#ffffff', '#cbd5e1');
          // Bandeau vertical gauche émeraude
          doc.roundedRect(45, cardY, 10, cardH, 6).fill('#059669');
          // Trait de séparation vertical pointillé entre infos et QR code
          doc.save();
          doc.moveTo(395, cardY + 14).lineTo(395, cardY + cardH - 14)
            .dash(4, { space: 4 }).strokeColor('#cbd5e1').lineWidth(1).stroke();
          doc.restore();

          // En-tête billet (badge participant + statut)
          doc.roundedRect(68, cardY + 14, 130, 20, 10).fill('#ecfdf5');
          doc.fillColor('#047857').font('Helvetica-Bold').fontSize(8.5)
            .text(`PARTICIPANT ${billet.numero_place} / ${billets.length}`, 68, cardY + 19, { width: 130, align: 'center' });

          const bStatusLabel =
            billet.statut === 'utilisé' ? 'SCANNÉ / UTILISÉ' : billet.statut === 'annulé' ? 'ANNULÉ' : 'BILLET VALIDE';
          const bStatusBg =
            billet.statut === 'utilisé' ? '#0284c7' : billet.statut === 'annulé' ? '#dc2626' : '#059669';
          doc.roundedRect(208, cardY + 14, 110, 20, 10).fill(bStatusBg);
          doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(8)
            .text(bStatusLabel, 208, cardY + 19, { width: 110, align: 'center' });

          // Titre excursion + infos clés
          doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(12)
            .text(exc.titre || 'Excursion Delta-Events', 68, cardY + 42, { width: 315, ellipsis: true });

          doc.fillColor('#334155').font('Helvetica').fontSize(8.5)
            .text(`Titulaire : ${clientFullName}`, 68, cardY + 63, { width: 315 })
            .text(`Date : ${formatDateFr(exc.date_excursion)}  •  Départ : ${exc.heure_debut || '08:00'}`, 68, cardY + 78, { width: 315 })
            .text(`Lieu : ${exc.lieu || 'Libreville, GABON'}`, 68, cardY + 93, { width: 315 });

          doc.fillColor('#065f46').font('Helvetica-Bold').fontSize(8.5)
            .text(`Point de RDV : ${rdvText}`, 68, cardY + 109, { width: 315, height: 26, ellipsis: true });

          // Encadré code unique vérifiable
          doc.roundedRect(68, cardY + 142, 310, 34, 8).fillAndStroke('#f8fafc', '#e2e8f0');
          doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(7)
            .text('CODE BILLET UNIQUE (VÉRIFIABLE AU POINT DE RENDEZ-VOUS)', 78, cardY + 148, { width: 290 });
          doc.fillColor('#0f172a').font('Courier-Bold').fontSize(12)
            .text(billet.code_unique, 78, cardY + 159, { width: 290 });

          // Zone QR code à droite
          if (qrBuf) {
            doc.image(qrBuf, 412, cardY + 20, { width: 122, height: 122 });
          } else {
            doc.roundedRect(412, cardY + 20, 122, 122, 6).strokeColor('#cbd5e1').stroke();
          }

          doc.fillColor('#475569').font('Helvetica-Bold').fontSize(7.5)
            .text('À SCANNER PAR', 406, cardY + 148, { width: 134, align: 'center', lineBreak: false })
            .text("L'ORGANISATEUR", 406, cardY + 159, { width: 134, align: 'center', lineBreak: false });
          doc.fillColor('#059669').font('Helvetica').fontSize(7)
            .text(`Place #${billet.numero_place}`, 406, cardY + 172, { width: 134, align: 'center', lineBreak: false });
        }
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
};

module.exports = { generateInvoicePdfBuffer };
