const PDFDocument = require('pdfkit');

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
 * Génère un reçu / facture PDF professionnel Delta-Events (Buffer) via PDFKit.
 * Fonctionne 100% en mémoire (compatible local Windows et Render Linux gratuit).
 */
const generateInvoicePdfBuffer = (reservation) => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 45,
        info: {
          Title: `Facture Delta-Events #${reservation.id}`,
          Author: 'Delta-Events — Libreville, GABON',
          Subject: `Reçu de réservation et paiement #${reservation.id}`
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

      // ==================== 1. BANDEAU EN-TÊTE ====================
      doc.rect(0, 0, doc.page.width, 118).fill('#064e3b');
      doc.rect(0, 118, doc.page.width, 4).fill('#fbbf24');

      // Logo géométrique vectoriel Delta-Events
      const lx = 45;
      const ly = 26;
      doc.roundedRect(lx, ly, 48, 48, 11).fill('#10b981');
      doc.circle(lx + 34, ly + 14, 4.5).fill('#fbbf24');
      doc.polygon([lx + 24, ly + 10], [lx + 10, ly + 37], [lx + 20, ly + 37], [lx + 25, ly + 28]).fill('#ffffff');
      doc.polygon([lx + 24, ly + 10], [lx + 25, ly + 28], [lx + 30, ly + 37], [lx + 39, ly + 37]).fill('#a7f3d0');

      // Nom marque + localisation
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(20).text('DELTA-EVENTS', 105, 28);
      doc.fillColor('#a7f3d0').font('Helvetica').fontSize(9.5)
        .text("Plateforme d'Excursions & Activités de Plein Air", 105, 53);
      doc.fillColor('#d1fae5').font('Helvetica').fontSize(8.5)
        .text('Libreville - GABON  |  delta0events@gmail.com  |  delta-event.netlify.app', 105, 68);

      // Bloc titre facture à droite
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(13)
        .text('REÇU & FACTURE', 360, 26, { width: 190, align: 'right' });
      doc.fillColor('#fde68a').font('Helvetica-Bold').fontSize(10.5)
        .text(invoiceNum, 360, 44, { width: 190, align: 'right' });
      doc.fillColor('#d1fae5').font('Helvetica').fontSize(8.5)
        .text(`Émis le ${formatDateFr(reservation.date_paiement || reservation.created_at, true)}`, 340, 61, { width: 210, align: 'right' });

      // Badge statut (PAYÉ / REMBOURSÉ / EN ATTENTE)
      const badgeText = isPaid ? 'STATUT : PAYÉ' : isRefunded ? 'STATUT : REMBOURSÉ' : 'STATUT : EN ATTENTE';
      const badgeColor = isPaid ? '#10b981' : isRefunded ? '#0284c7' : '#d97706';
      doc.roundedRect(425, 81, 125, 22, 11).fill(badgeColor);
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(8.5)
        .text(badgeText, 425, 87, { width: 125, align: 'center' });

      // ==================== 2. BLOCS CLIENT & PAIEMENT ====================
      let y = 142;

      // Carte Client (gauche)
      doc.roundedRect(45, y, 245, 92, 10).fillAndStroke('#f8fafc', '#e2e8f0');
      doc.fillColor('#047857').font('Helvetica-Bold').fontSize(8.5)
        .text('FACTURÉ À (CLIENT)', 58, y + 12);
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(11)
        .text(`${user.prenom || ''} ${user.nom || ''}`.trim() || 'Client Delta-Events', 58, y + 28, { width: 220 });
      doc.fillColor('#475569').font('Helvetica').fontSize(9)
        .text(`Email : ${user.email || '—'}`, 58, y + 46, { width: 220 })
        .text(`Téléphone : ${user.telephone || reservation.telephone_paiement || '—'}`, 58, y + 61, { width: 220 })
        .text(`Réservation N° : #${reservation.id}`, 58, y + 75, { width: 220 });

      // Carte Paiement Mobile Money (droite)
      doc.roundedRect(305, y, 245, 92, 10).fillAndStroke('#ecfdf5', '#a7f3d0');
      doc.fillColor('#065f46').font('Helvetica-Bold').fontSize(8.5)
        .text('DÉTAILS DU RÈGLEMENT', 318, y + 12);
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(10.5)
        .text(reservation.mode_paiement || 'Paiement en ligne', 318, y + 28, { width: 220 });
      doc.fillColor('#334155').font('Helvetica').fontSize(9)
        .text(`Numéro débité : ${reservation.telephone_paiement || '—'}`, 318, y + 46, { width: 220 })
        .text(`Réf. transaction : ${reservation.reference_transaction || 'En attente'}`, 318, y + 61, { width: 220 })
        .text(`Date règlement : ${formatDateFr(reservation.date_paiement || reservation.created_at, true)}`, 318, y + 75, { width: 220 });

      // ==================== 3. DÉTAILS DE L'EXCURSION ====================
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

      const rdvText = exc.point_rendez_vous || `${exc.lieu || 'Lieu communiqué par le guide'}`;
      doc.fillColor('#065f46').font('Helvetica-Bold').fontSize(9)
        .text(`Point de rendez-vous : ${rdvText}`, 58, y + 82, { width: 480 });

      // Inclus
      const inclusList = [];
      if (exc.inclus_transport) inclusList.push('Transport');
      if (exc.inclus_repas) inclusList.push('Repas / Collation');
      if (exc.inclus_equipement) inclusList.push('Équipement');
      if (exc.autres_inclus) inclusList.push(exc.autres_inclus);
      const inclusStr = inclusList.length > 0 ? inclusList.join(' • ') : 'Encadrement par guide certifié';
      doc.fillColor('#334155').font('Helvetica').fontSize(8.5)
        .text(`Inclus dans le tarif : ${inclusStr}`, 58, y + 98, { width: 480 });

      // ==================== 4. TABLEAU DE FACTURATION ====================
      y += 136;

      // En-tête tableau
      doc.roundedRect(45, y, 505, 26, 6).fill('#0f172a');
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(9)
        .text('Désignation', 58, y + 8, { width: 245 })
        .text('Qté', 310, y + 8, { width: 45, align: 'center' })
        .text('Prix unitaire', 360, y + 8, { width: 85, align: 'right' })
        .text('Total', 450, y + 8, { width: 88, align: 'right' });

      y += 30;
      const unitPrice = exc.prix ?? (reservation.nb_places ? reservation.montant_total / reservation.nb_places : reservation.montant_total);

      // Ligne 1 : Places excursion
      doc.rect(45, y, 505, 34).fill('#ffffff');
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(9.5)
        .text(exc.titre || 'Réservation Excursion', 58, y + 7, { width: 245, ellipsis: true });
      doc.fillColor('#64748b').font('Helvetica').fontSize(8)
        .text(`Place(s) participant — Tarif unitaire`, 58, y + 20, { width: 245 });
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(9.5)
        .text(String(reservation.nb_places || 1), 310, y + 11, { width: 45, align: 'center' })
        .text(formatMoney(unitPrice), 360, y + 11, { width: 85, align: 'right' })
        .text(formatMoney(reservation.montant_total), 450, y + 11, { width: 88, align: 'right' });
      doc.moveTo(45, y + 34).lineTo(550, y + 34).strokeColor('#e2e8f0').lineWidth(1).stroke();

      // Ligne 2 : Frais de dossier / Mobile Money
      y += 34;
      doc.rect(45, y, 505, 28).fill('#f8fafc');
      doc.fillColor('#475569').font('Helvetica').fontSize(9)
        .text('Frais de service & transaction Mobile Money', 58, y + 9, { width: 245 })
        .text('1', 310, y + 9, { width: 45, align: 'center' })
        .text('0 FCFA', 360, y + 9, { width: 85, align: 'right' });
      doc.fillColor('#059669').font('Helvetica-Bold').fontSize(9)
        .text('Gratuit', 450, y + 9, { width: 88, align: 'right' });
      doc.moveTo(45, y + 28).lineTo(550, y + 28).strokeColor('#cbd5e1').lineWidth(1).stroke();

      // Bloc Total Net
      y += 38;
      doc.roundedRect(310, y, 240, 44, 10).fill('#064e3b');
      doc.fillColor('#a7f3d0').font('Helvetica-Bold').fontSize(8.5)
        .text(isPaid ? 'MONTANT TOTAL RÉGLÉ (TTC)' : 'MONTANT TOTAL (TTC)', 324, y + 9);
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(16)
        .text(formatMoney(reservation.montant_total), 324, y + 22, { width: 212, align: 'right' });

      // Cachet officiel à gauche du bloc total
      doc.roundedRect(45, y, 245, 44, 10).fillAndStroke('#f8fafc', '#cbd5e1');
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(8.5)
        .text('JUSTIFICATIF ÉLECTRONIQUE CERTIFIÉ', 58, y + 9);
      doc.fillColor('#475569').font('Helvetica').fontSize(8)
        .text(`Présentez ce reçu (PDF ou imprimé) au guide le jour du départ.`, 58, y + 22, { width: 220 });

      // ==================== 5. CONDITIONS D'ANNULATION ====================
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

      // ==================== 6. PIED DE PAGE ====================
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

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
};

module.exports = { generateInvoicePdfBuffer };
