const crypto = require('crypto');
const prisma = require('../prisma');
const { JWT_SECRET } = require('../middlewares/auth');
const { isOriginAllowed } = require('../config/cors');
const { isValidPublicSlug } = require('../utils/slugUtils');
const { sendNotification, emitStockUpdated, emitDashboardUpdated } = require('../services/notificationService');
const { sendReservationConfirmationEmail } = require('../services/emailService');
const { generateInvoicePdfBuffer } = require('../services/invoiceService');
const {
  createBilletsForNewReservation,
  ensureBilletsForReservation,
  extractTicketCode,
  generateTicketQrPngBuffer
} = require('../services/ticketService');

const resolveApiBaseFromReq = (req) => {
  if (process.env.RENDER_EXTERNAL_URL) return process.env.RENDER_EXTERNAL_URL.replace(/\/$/, '');
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = req.headers['x-forwarded-host'] || req.get('host');
  return host ? `${proto}://${host}` : 'http://localhost:5000';
};

const signInvoiceDownloadToken = (reservationId, utilisateurId) => {
  return crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`pdf:${reservationId}:${utilisateurId}`)
    .digest('hex')
    .slice(0, 32);
};

const verifyInvoiceDownloadToken = (reservationId, utilisateurId, providedSig) => {
  if (!providedSig || typeof providedSig !== 'string') return false;
  const expected = signInvoiceDownloadToken(reservationId, utilisateurId);
  const bufA = Buffer.from(providedSig.trim());
  const bufB = Buffer.from(expected);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const buildSignedInvoicePdfUrl = (apiBaseUrl, reservationId, utilisateurId) => {
  const base = (apiBaseUrl || process.env.RENDER_EXTERNAL_URL || 'https://delta-events-api.onrender.com').replace(/\/$/, '');
  const sig = signInvoiceDownloadToken(reservationId, utilisateurId);
  return `${base}/api/reservations/${reservationId}/facture-pdf?sig=${encodeURIComponent(sig)}`;
};

/**
 * Validation & simulation sécurisée d'une transaction Mobile Money (Gabon : Airtel Money / Moov Money)
 * - Numéro finissant par "00" -> Solde insuffisant (HTTP 402)
 * - Numéro finissant par "99" -> Transaction annulée / PIN refusé (HTTP 400)
 */
const processMobileMoneyPayment = (rawOperateur, rawTelephone) => {
  const opLower = String(rawOperateur || '').trim().toLowerCase();
  let modePaiement = null;
  let prefixCode = 'MM';

  if (opLower.includes('airtel')) {
    modePaiement = 'Airtel Money';
    prefixCode = 'AM';
  } else if (opLower.includes('moov')) {
    modePaiement = 'Moov Money';
    prefixCode = 'MM';
  } else {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_OPERATOR',
      erreur: 'Opérateur Mobile Money non reconnu. Veuillez choisir Airtel Money ou Moov Money.'
    };
  }

  const digits = String(rawTelephone || '').replace(/\D/g, '');
  // Accepter 077xxxxxx (8 ou 9 chiffres) ou +241077xxxxxx / 24177xxxxxx
  let localDigits = digits;
  if (localDigits.startsWith('241') && localDigits.length >= 11) {
    localDigits = localDigits.slice(3);
    if (!localDigits.startsWith('0')) localDigits = '0' + localDigits;
  }

  if (localDigits.length < 8 || localDigits.length > 10) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_PHONE',
      erreur: 'Veuillez saisir un numéro Mobile Money valide (ex : 077 12 34 56 ou 066 12 34 56).'
    };
  }

  if (modePaiement === 'Airtel Money' && !localDigits.startsWith('07')) {
    return {
      ok: false,
      status: 400,
      code: 'OPERATOR_MISMATCH',
      erreur: 'Un numéro Airtel Money Gabon commence par 07 (ex : 074, 076 ou 077).'
    };
  }

  if (modePaiement === 'Moov Money' && !localDigits.startsWith('06')) {
    return {
      ok: false,
      status: 400,
      code: 'OPERATOR_MISMATCH',
      erreur: 'Un numéro Moov Money Gabon commence par 06 (ex : 060, 062, 065 ou 066).'
    };
  }

  // Règle de test d'erreur 1 : numéro finissant par "00" => Solde insuffisant
  if (localDigits.endsWith('00')) {
    return {
      ok: false,
      status: 402,
      code: 'INSUFFICIENT_FUNDS',
      erreur: `Solde insuffisant sur votre compte ${modePaiement} (${localDigits}). Veuillez recharger votre compte ou utiliser un autre numéro.`
    };
  }

  // Règle de test d'erreur 2 : numéro finissant par "99" => Transaction refusée / annulée sur le téléphone
  if (localDigits.endsWith('99')) {
    return {
      ok: false,
      status: 400,
      code: 'PIN_REJECTED',
      erreur: `La validation PIN ${modePaiement} a expiré ou a été annulée sur votre téléphone. Veuillez réessayer.`
    };
  }

  const now = new Date();
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = String(crypto.randomInt(100000, 999999));
  const reference = `${prefixCode}-${ymd}-${rand}`;

  return {
    ok: true,
    modePaiement,
    telephone: localDigits,
    reference,
    datePaiement: now
  };
};

// SF-13: Réservation d'une excursion (Client) — avec paiement Mobile Money intégré
// Règle métier : Vérification atomique de la disponibilité en temps réel
const createReservation = async (req, res) => {
  try {
    const { excursion_id, excursion_slug, nb_places, mode_paiement, telephone_paiement } = req.body;
    const placesDemandees = parseInt(nb_places, 10);

    if ((!excursion_id && !excursion_slug) || !placesDemandees || placesDemandees <= 0) {
      return res.status(400).json({ erreur: 'Nombre de places invalide ou excursion non spécifiée' });
    }

    let excursionId = null;
    if (excursion_slug && isValidPublicSlug(String(excursion_slug))) {
      const targetExc = await prisma.excursion.findUnique({
        where: { slug: String(excursion_slug).trim() },
        select: { id: true }
      });
      if (!targetExc) {
        return res.status(404).json({ erreur: 'Excursion non trouvée ou non disponible' });
      }
      excursionId = targetExc.id;
    } else {
      excursionId = parseInt(excursion_id, 10);
      if (isNaN(excursionId)) {
        return res.status(400).json({ erreur: 'Identifiant d’excursion invalide' });
      }
    }

    // Contrôle anti-doublon AVANT tout paiement : un même compte ne peut pas réserver deux fois la même excursion active
    const existingActiveReservation = await prisma.reservation.findFirst({
      where: {
        utilisateur_id: req.user.id,
        excursion_id: excursionId,
        statut: { not: 'annulée' }
      },
      include: {
        billets: {
          select: { id: true, numero_place: true, code_unique: true, statut: true },
          orderBy: { numero_place: 'asc' }
        }
      },
      orderBy: { created_at: 'desc' }
    });

    if (existingActiveReservation) {
      return res.status(409).json({
        code: 'ALREADY_BOOKED',
        erreur: `Vous avez déjà une réservation confirmée (#${existingActiveReservation.id}) pour cette excursion.`,
        reservation: existingActiveReservation
      });
    }

    // Si paiement Mobile Money fourni, valider la transaction AVANT de bloquer les places
    let paymentInfo = null;
    if (mode_paiement || telephone_paiement) {
      const paymentResult = processMobileMoneyPayment(mode_paiement, telephone_paiement);
      if (!paymentResult.ok) {
        return res.status(paymentResult.status).json({
          erreur: paymentResult.erreur,
          code: paymentResult.code,
          statut_paiement: 'échoué'
        });
      }
      paymentInfo = paymentResult;
    }

    // Transaction atomique allégée pour garantir la cohérence des places restantes et la création en lot des billets
    const txResult = await prisma.$transaction(
      async (tx) => {
        const excursion = await tx.excursion.findUnique({
          where: { id: excursionId },
          select: {
            id: true,
            slug: true,
            titre: true,
            prix: true,
            statut: true,
            nb_places_total: true,
            nb_places_restantes: true,
            organisateur_id: true
          }
        });

        if (!excursion || excursion.statut !== 'actif') {
          const notFoundErr = new Error('Excursion non trouvée ou non disponible');
          notFoundErr.code = 'EXCURSION_UNAVAILABLE';
          throw notFoundErr;
        }

        // Double vérification atomique dans la transaction (protège contre les requêtes simultanées / double-clic)
        const duplicateInTx = await tx.reservation.findFirst({
          where: {
            utilisateur_id: req.user.id,
            excursion_id: excursionId,
            statut: { not: 'annulée' }
          },
          select: { id: true }
        });

        if (duplicateInTx) {
          const dupErr = new Error(`Vous avez déjà une réservation confirmée (#${duplicateInTx.id}) pour cette excursion.`);
          dupErr.code = 'ALREADY_BOOKED';
          dupErr.existingReservationId = duplicateInTx.id;
          throw dupErr;
        }

        if (excursion.nb_places_restantes < placesDemandees) {
          const error = new Error('Plus assez de places disponibles');
          error.code = 'NOT_ENOUGH_PLACES';
          throw error;
        }

        const montantTotal = excursion.prix * placesDemandees;

        // Décrément atomique des places avec garde-fou anti-surréservation
        const updatedExcursion = await tx.excursion.update({
          where: { id: excursionId },
          data: {
            nb_places_restantes: { decrement: placesDemandees }
          },
          select: {
            id: true,
            slug: true,
            nb_places_total: true,
            nb_places_restantes: true,
            statut: true
          }
        });

        if (updatedExcursion.nb_places_restantes < 0) {
          const error = new Error('Plus assez de places disponibles');
          error.code = 'NOT_ENOUGH_PLACES';
          throw error;
        }

        // Créer la réservation (statut_paiement = "payé" si Mobile Money validé) sans jointures lourdes dans la transaction
        const createdReservation = await tx.reservation.create({
          data: {
            utilisateur_id: req.user.id,
            excursion_id: excursionId,
            nb_places: placesDemandees,
            montant_total: montantTotal,
            statut: 'confirmée',
            statut_paiement: paymentInfo ? 'payé' : 'en_attente',
            mode_paiement: paymentInfo ? paymentInfo.modePaiement : null,
            telephone_paiement: paymentInfo ? paymentInfo.telephone : null,
            reference_transaction: paymentInfo ? paymentInfo.reference : null,
            date_paiement: paymentInfo ? paymentInfo.datePaiement : null
          },
          select: {
            id: true,
            nb_places: true,
            statut: true,
            statut_paiement: true,
            mode_paiement: true,
            telephone_paiement: true,
            reference_transaction: true,
            date_paiement: true,
            created_at: true
          }
        });

        // Insérer en une seule requête SQL (createMany) les N billets QR individuels dans la même transaction atomique
        await createBilletsForNewReservation(createdReservation, tx);

        return {
          reservationId: createdReservation.id,
          updatedExcursion,
          montantTotal,
          excursionTitre: excursion.titre,
          organisateurId: excursion.organisateur_id
        };
      },
      { maxWait: 10000, timeout: 20000 }
    );

    // Hydratation complète hors transaction (évite les jointures multiples dans la fenêtre de verrouillage SQL)
    const fullReservation = await prisma.reservation.findUnique({
      where: { id: txResult.reservationId },
      include: {
        utilisateur: {
          select: { id: true, nom: true, prenom: true, email: true, telephone: true }
        },
        billets: {
          orderBy: { numero_place: 'asc' }
        },
        excursion: {
          include: {
            organisateur: {
              select: {
                id: true,
                slug: true,
                utilisateur_id: true,
                nom_structure: true,
                note_moyenne: true
              }
            }
          }
        }
      }
    });

    const organizerUserId = fullReservation?.excursion?.organisateur?.utilisateur_id || null;
    const publicOrganisateur = fullReservation?.excursion?.organisateur
      ? {
          id: fullReservation.excursion.organisateur.id,
          slug: fullReservation.excursion.organisateur.slug,
          nom_structure: fullReservation.excursion.organisateur.nom_structure,
          note_moyenne: fullReservation.excursion.organisateur.note_moyenne
        }
      : null;

    const publicExcursion = fullReservation?.excursion
      ? { ...fullReservation.excursion, organisateur: publicOrganisateur }
      : null;
    const publicReservation = fullReservation
      ? { ...fullReservation, excursion: publicExcursion }
      : null;

    const billets = fullReservation?.billets || [];
    const excursionTitre = publicExcursion?.titre || txResult.excursionTitre;

    // Mise à jour en temps réel du stock (catalogue & fiche) et des tableaux de bord (Admin & Organisateur)
    emitStockUpdated({
      excursionId: txResult.updatedExcursion.id,
      excursionSlug: txResult.updatedExcursion.slug,
      nb_places_restantes: txResult.updatedExcursion.nb_places_restantes,
      nb_places_total: txResult.updatedExcursion.nb_places_total,
      statut: txResult.updatedExcursion.statut,
      reason: 'reservation_created'
    });

    emitDashboardUpdated(
      {
        type: 'reservation_created',
        message: `Nouvelle réservation${paymentInfo ? ' payée (' + paymentInfo.modePaiement + ')' : ''} : ${req.user.prenom} ${req.user.nom} — ${placesDemandees} place(s) sur "${excursionTitre}" (+${txResult.montantTotal.toLocaleString('fr-FR')} FCFA)`,
        reservationId: txResult.reservationId,
        excursionId: txResult.updatedExcursion.id,
        montant: txResult.montantTotal,
        nb_places: placesDemandees,
        nb_places_restantes: txResult.updatedExcursion.nb_places_restantes,
        statut: 'confirmée',
        statut_paiement: publicReservation?.statut_paiement || (paymentInfo ? 'payé' : 'en_attente'),
        mode_paiement: paymentInfo?.modePaiement || null
      },
      txResult.organisateurId
    );

    // Envoyer les notifications (in-app + email SF-18 avec facture PDF en pièce jointe)
    const paySuffix = paymentInfo
      ? ` Paiement ${paymentInfo.modePaiement} validé (Réf. ${paymentInfo.reference}).`
      : '';

    await sendNotification({
      userId: req.user.id,
      message: `Votre réservation pour "${excursionTitre}" (${placesDemandees} place(s)) est confirmée ! Montant : ${txResult.montantTotal.toLocaleString('fr-FR')} FCFA.${paySuffix}`,
      type: 'confirmation'
    });

    let emailResult = { sent: false, mode: 'none' };
    if (req.user.email && publicReservation) {
      const originUrl = req.headers.origin || null;
      const apiBaseUrl = resolveApiBaseFromReq(req);
      try {
        let pdfBuffer = null;
        try {
          pdfBuffer = await generateInvoicePdfBuffer(publicReservation, originUrl);
        } catch (pdfErr) {
          console.error('Erreur génération PDF email:', pdfErr.message);
        }
        const pdfDownloadUrl = buildSignedInvoicePdfUrl(apiBaseUrl, publicReservation.id, req.user.id);
        emailResult = await sendReservationConfirmationEmail({
          to: req.user.email,
          prenom: req.user.prenom,
          nom: req.user.nom,
          excursion: publicExcursion,
          nbPlaces: placesDemandees,
          montantTotal: txResult.montantTotal,
          reservationId: publicReservation.id,
          modePaiement: paymentInfo?.modePaiement || null,
          telephonePaiement: paymentInfo?.telephone || null,
          referenceTransaction: paymentInfo?.reference || null,
          datePaiement: paymentInfo?.datePaiement || publicReservation.created_at,
          pdfBuffer,
          pdfDownloadUrl,
          billets,
          frontendUrl: originUrl,
          apiBaseUrl
        });
      } catch (err) {
        console.error('Erreur envoi email réservation:', err.message);
        emailResult = { sent: false, mode: 'error', error: err.message };
      }
    }

    if (organizerUserId) {
      await sendNotification({
        userId: organizerUserId,
        message: `Nouvelle réservation${paymentInfo ? ' payée (' + paymentInfo.modePaiement + ')' : ''} : ${req.user.prenom} ${req.user.nom} a réservé ${placesDemandees} place(s) pour "${excursionTitre}".`,
        type: 'info'
      });
    }

    return res.status(201).json({
      reservation_id: txResult.reservationId,
      statut: 'confirmée',
      statut_paiement: publicReservation?.statut_paiement || (paymentInfo ? 'payé' : 'en_attente'),
      mode_paiement: publicReservation?.mode_paiement || null,
      telephone_paiement: publicReservation?.telephone_paiement || null,
      reference_transaction: publicReservation?.reference_transaction || null,
      date_paiement: publicReservation?.date_paiement || null,
      montant_total: txResult.montantTotal,
      nb_places_restantes: txResult.updatedExcursion.nb_places_restantes,
      billets,
      emailSent: Boolean(emailResult?.sent),
      emailMode: emailResult?.mode || 'none',
      emailTo: req.user.email || null,
      emailError: emailResult?.error || null,
      reservation: publicReservation,
      excursion: publicExcursion
    });
  } catch (error) {
    if (error.code === 'ALREADY_BOOKED') {
      let existingReservation = error.existingReservation || null;
      if (!existingReservation && error.existingReservationId) {
        try {
          existingReservation = await prisma.reservation.findUnique({
            where: { id: error.existingReservationId },
            include: {
              billets: {
                select: { id: true, numero_place: true, code_unique: true, statut: true },
                orderBy: { numero_place: 'asc' }
              }
            }
          });
        } catch (_) {
          existingReservation = null;
        }
      }
      return res.status(409).json({
        code: 'ALREADY_BOOKED',
        erreur: error.message,
        reservation: existingReservation
      });
    }
    if (error.code === 'NOT_ENOUGH_PLACES') {
      return res.status(409).json({ erreur: 'Plus assez de places disponibles' });
    }
    if (error.code === 'EXCURSION_UNAVAILABLE') {
      return res.status(404).json({ erreur: 'Excursion non trouvée ou non disponible' });
    }
    console.error('Erreur createReservation:', error);
    return res.status(500).json({
      erreur: 'Le serveur met plus de temps que prévu à valider la réservation. Veuillez réessayer dans quelques instants.'
    });
  }
};

// Paiement Mobile Money pour une réservation existante en attente
const payExistingReservation = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant de réservation invalide.' });
    }
    const { mode_paiement, telephone_paiement } = req.body;

    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: {
        excursion: {
          include: {
            organisateur: { include: { utilisateur: true } }
          }
        }
      }
    });

    if (!reservation) {
      return res.status(404).json({ erreur: 'Réservation introuvable.' });
    }

    if (reservation.utilisateur_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ erreur: 'Action non autorisée.' });
    }

    if (reservation.statut === 'annulée') {
      return res.status(400).json({ erreur: 'Impossible de payer une réservation annulée.' });
    }

    if (reservation.statut_paiement === 'payé') {
      return res.status(400).json({ erreur: 'Cette réservation est déjà payée.' });
    }

    const paymentResult = processMobileMoneyPayment(mode_paiement, telephone_paiement);
    if (!paymentResult.ok) {
      return res.status(paymentResult.status).json({
        erreur: paymentResult.erreur,
        code: paymentResult.code,
        statut_paiement: 'échoué'
      });
    }

    const updated = await prisma.reservation.update({
      where: { id },
      data: {
        statut_paiement: 'payé',
        mode_paiement: paymentResult.modePaiement,
        telephone_paiement: paymentResult.telephone,
        reference_transaction: paymentResult.reference,
        date_paiement: paymentResult.datePaiement
      },
      include: {
        utilisateur: {
          select: { id: true, nom: true, prenom: true, email: true, telephone: true }
        },
        excursion: {
          include: {
            organisateur: {
              select: { id: true, slug: true, nom_structure: true, note_moyenne: true }
            }
          }
        }
      }
    });

    // S'assurer que les billets QR individuels existent pour cette réservation
    const billets = await ensureBilletsForReservation(updated);
    updated.billets = billets;

    // Mise à jour temps réel du tableau de bord Admin & Organisateur + stock
    emitStockUpdated({
      excursionId: reservation.excursion_id,
      excursionSlug: reservation.excursion.slug,
      nb_places_restantes: reservation.excursion.nb_places_restantes,
      nb_places_total: reservation.excursion.nb_places_total,
      statut: reservation.excursion.statut,
      reason: 'reservation_paid'
    });

    emitDashboardUpdated(
      {
        type: 'reservation_paid',
        message: `Paiement ${paymentResult.modePaiement} confirmé pour #${updated.id} (${updated.montant_total.toLocaleString('fr-FR')} FCFA) — "${reservation.excursion.titre}"`,
        reservationId: updated.id,
        excursionId: reservation.excursion_id,
        montant: updated.montant_total,
        statut_paiement: 'payé',
        mode_paiement: paymentResult.modePaiement
      },
      reservation.excursion.organisateur_id
    );

    await sendNotification({
      userId: updated.utilisateur_id,
      message: `Paiement de ${updated.montant_total.toLocaleString('fr-FR')} FCFA confirmé via ${paymentResult.modePaiement} (Réf. ${paymentResult.reference}) pour "${reservation.excursion.titre}".`,
      type: 'confirmation'
    });

    let emailResult = { sent: false, mode: 'none' };
    const targetEmail = updated.utilisateur?.email || req.user.email;
    if (targetEmail) {
      const originUrl = req.headers.origin || null;
      const apiBaseUrl = resolveApiBaseFromReq(req);
      try {
        let pdfBuffer = null;
        try {
          pdfBuffer = await generateInvoicePdfBuffer(updated, originUrl);
        } catch (pdfErr) {
          console.error('Erreur génération PDF email paiement:', pdfErr.message);
        }
        const pdfDownloadUrl = buildSignedInvoicePdfUrl(apiBaseUrl, updated.id, updated.utilisateur_id);
        emailResult = await sendReservationConfirmationEmail({
          to: targetEmail,
          prenom: updated.utilisateur?.prenom || req.user.prenom,
          nom: updated.utilisateur?.nom || req.user.nom,
          excursion: updated.excursion,
          nbPlaces: updated.nb_places,
          montantTotal: updated.montant_total,
          reservationId: updated.id,
          modePaiement: paymentResult.modePaiement,
          telephonePaiement: paymentResult.telephone,
          referenceTransaction: paymentResult.reference,
          datePaiement: paymentResult.datePaiement,
          pdfBuffer,
          pdfDownloadUrl,
          billets,
          frontendUrl: originUrl,
          apiBaseUrl
        });
      } catch (err) {
        console.error('Erreur envoi email paiement:', err.message);
        emailResult = { sent: false, mode: 'error', error: err.message };
      }
    }

    if (reservation.excursion.organisateur?.utilisateur_id) {
      await sendNotification({
        userId: reservation.excursion.organisateur.utilisateur_id,
        message: `${req.user.prenom} ${req.user.nom} a réglé sa réservation #${updated.id} (${updated.montant_total.toLocaleString('fr-FR')} FCFA) via ${paymentResult.modePaiement}.`,
        type: 'info'
      });
    }

    return res.status(200).json({
      message: 'Paiement Mobile Money confirmé avec succès.',
      reservation_id: updated.id,
      statut_paiement: updated.statut_paiement,
      mode_paiement: updated.mode_paiement,
      telephone_paiement: updated.telephone_paiement,
      reference_transaction: updated.reference_transaction,
      date_paiement: updated.date_paiement,
      billets,
      emailSent: Boolean(emailResult?.sent),
      emailMode: emailResult?.mode || 'none',
      emailTo: targetEmail || null,
      emailError: emailResult?.error || null,
      reservation: updated
    });
  } catch (error) {
    console.error('Erreur payExistingReservation:', error);
    return res.status(500).json({ erreur: 'Erreur lors du traitement du paiement.' });
  }
};

// Renvoi explicite de l'e-mail de confirmation avec billets QR individuels (SF-30 / SF-31)
const resendReservationEmail = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant de réservation invalide.' });
    }

    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: {
        utilisateur: {
          select: { id: true, nom: true, prenom: true, email: true, telephone: true }
        },
        billets: {
          orderBy: { numero_place: 'asc' }
        },
        excursion: {
          include: {
            organisateur: {
              select: { id: true, slug: true, nom_structure: true, note_moyenne: true }
            }
          }
        }
      }
    });

    if (!reservation) {
      return res.status(404).json({ erreur: 'Réservation introuvable.' });
    }

    const isOwner = reservation.utilisateur_id === req.user.id;
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ erreur: 'Accès non autorisé.' });
    }

    const targetEmail = reservation.utilisateur?.email;
    if (!targetEmail) {
      return res.status(400).json({ erreur: "Aucune adresse e-mail associée à ce compte." });
    }

    const billets = await ensureBilletsForReservation(reservation);
    reservation.billets = billets;

    const originUrl = req.headers.origin || null;
    const apiBaseUrl = resolveApiBaseFromReq(req);

    let pdfBuffer = null;
    try {
      pdfBuffer = await generateInvoicePdfBuffer(reservation, originUrl);
    } catch (pdfErr) {
      console.error('Erreur génération PDF renvoi email:', pdfErr.message);
    }
    const pdfDownloadUrl = buildSignedInvoicePdfUrl(apiBaseUrl, reservation.id, reservation.utilisateur_id);

    const mailResult = await sendReservationConfirmationEmail({
      to: targetEmail,
      prenom: reservation.utilisateur.prenom,
      nom: reservation.utilisateur.nom,
      excursion: reservation.excursion,
      nbPlaces: reservation.nb_places,
      montantTotal: reservation.montant_total,
      reservationId: reservation.id,
      modePaiement: reservation.mode_paiement || null,
      telephonePaiement: reservation.telephone_paiement || null,
      referenceTransaction: reservation.reference_transaction || null,
      datePaiement: reservation.date_paiement || reservation.created_at,
      pdfBuffer,
      pdfDownloadUrl,
      billets,
      frontendUrl: originUrl,
      apiBaseUrl
    });

    return res.status(200).json({
      message: mailResult.sent
        ? `Billets QR et reçu renvoyés à ${targetEmail} (pensez à vérifier vos Spams / Promotions).`
        : `Envoi e-mail temporairement indisponible (${mailResult.error || 'service mail'}). Téléchargez directement votre facture & billets PDF ci-dessous.`,
      emailSent: Boolean(mailResult.sent),
      emailMode: mailResult.mode,
      emailTo: targetEmail,
      emailError: mailResult.error || null
    });
  } catch (error) {
    console.error('Erreur resendReservationEmail:', error);
    return res.status(500).json({ erreur: "Erreur lors du renvoi de l'e-mail." });
  }
};

// Téléchargement de la facture / reçu officiel PDF (SF-30)
const downloadInvoicePdf = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant de réservation invalide.' });
    }

    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: {
        utilisateur: {
          select: { id: true, nom: true, prenom: true, email: true, telephone: true }
        },
        excursion: {
          include: {
            organisateur: {
              select: { id: true, slug: true, nom_structure: true, note_moyenne: true }
            }
          }
        }
      }
    });

    if (!reservation) {
      return res.status(404).json({ erreur: 'Réservation introuvable.' });
    }

    const hasValidSig = verifyInvoiceDownloadToken(reservation.id, reservation.utilisateur_id, req.query.sig);

    if (!hasValidSig) {
      if (!req.user) {
        return res.status(401).json({ erreur: 'Vous devez être connecté pour télécharger cette facture.' });
      }
      const isOwner = reservation.utilisateur_id === req.user.id;
      const isAdmin = req.user.role === 'admin';
      const isOrganizer = req.user.organisateurId && reservation.excursion?.organisateur_id === req.user.organisateurId;

      if (!isOwner && !isAdmin && !isOrganizer) {
        return res.status(403).json({ erreur: 'Accès non autorisé à cette facture.' });
      }
    }

    reservation.billets = await ensureBilletsForReservation(reservation);
    const pdfBuffer = await generateInvoicePdfBuffer(reservation, req.headers.origin || null);
    const filename = `Facture_Billets_Delta-Events_${reservation.id}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    return res.status(200).send(pdfBuffer);
  } catch (error) {
    console.error('Erreur downloadInvoicePdf:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la génération de la facture PDF.' });
  }
};

// Consultation d'une réservation / reçu de paiement
const getReservationById = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant de réservation invalide.' });
    }

    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: {
        utilisateur: {
          select: { id: true, nom: true, prenom: true, email: true, telephone: true }
        },
        billets: {
          orderBy: { numero_place: 'asc' }
        },
        excursion: {
          include: {
            organisateur: {
              select: { id: true, slug: true, nom_structure: true, note_moyenne: true }
            }
          }
        }
      }
    });

    if (!reservation) {
      return res.status(404).json({ erreur: 'Réservation introuvable.' });
    }

    const isOwner = reservation.utilisateur_id === req.user.id;
    const isAdmin = req.user.role === 'admin';
    const isOrganizer = req.user.organisateurId && reservation.excursion?.organisateur_id === req.user.organisateurId;

    if (!isOwner && !isAdmin && !isOrganizer) {
      return res.status(403).json({ erreur: 'Accès non autorisé à ce reçu.' });
    }

    // Garantir que les N billets individuels (1 par participant) existent même pour d'anciennes réservations
    if (!reservation.billets || reservation.billets.length < reservation.nb_places) {
      reservation.billets = await ensureBilletsForReservation(reservation);
    }

    return res.status(200).json(reservation);
  } catch (error) {
    console.error('Erreur getReservationById:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la récupération du reçu.' });
  }
};

// SF-14: Annulation d'une réservation (Client)
const cancelReservation = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant de réservation invalide.' });
    }

    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: {
        excursion: {
          include: {
            organisateur: {
              include: { utilisateur: true }
            }
          }
        }
      }
    });

    if (!reservation) {
      return res.status(404).json({ erreur: 'Réservation non trouvée' });
    }

    if (reservation.utilisateur_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ erreur: 'Action non autorisée' });
    }

    if (reservation.statut === 'annulée') {
      return res.status(400).json({ erreur: 'Cette réservation est déjà annulée' });
    }

    if (reservation.statut === 'terminée') {
      return res.status(400).json({ erreur: 'Impossible d’annuler une excursion déjà terminée' });
    }

    // Règle métier SF-14 : vérification de la date limite d'annulation définie par l'organisateur
    const deadline = reservation.excursion.date_limite_annulation
      ? new Date(reservation.excursion.date_limite_annulation)
      : new Date(reservation.excursion.date_excursion);

    if (new Date() > deadline) {
      return res.status(403).json({ erreur: "Délai d'annulation dépassé" });
    }

    const wasPaid = reservation.statut_paiement === 'payé';

    // Transaction pour réincrémenter les places et invalider les billets QR associés
    const updatedExcursion = await prisma.$transaction(
      async (tx) => {
        await tx.reservation.update({
          where: { id },
          data: {
            statut: 'annulée',
            ...(wasPaid ? { statut_paiement: 'remboursé' } : {})
          }
        });

        await tx.billet.updateMany({
          where: { reservation_id: id },
          data: { statut: 'annulé' }
        });

        return tx.excursion.update({
          where: { id: reservation.excursion_id },
          data: {
            nb_places_restantes: {
              increment: reservation.nb_places
            }
          }
        });
      },
      { maxWait: 10000, timeout: 20000 }
    );

    // Mise à jour temps réel du stock et des tableaux de bord Admin & Organisateur
    emitStockUpdated({
      excursionId: updatedExcursion.id,
      excursionSlug: updatedExcursion.slug,
      nb_places_restantes: updatedExcursion.nb_places_restantes,
      nb_places_total: updatedExcursion.nb_places_total,
      statut: updatedExcursion.statut,
      reason: 'reservation_cancelled'
    });

    emitDashboardUpdated(
      {
        type: 'reservation_cancelled',
        message: `Annulation réservation #${id} par ${req.user.prenom} ${req.user.nom} (+${reservation.nb_places} place(s) libérée(s) sur "${reservation.excursion.titre}")`,
        reservationId: id,
        excursionId: updatedExcursion.id,
        nb_places: reservation.nb_places,
        nb_places_restantes: updatedExcursion.nb_places_restantes,
        statut: 'annulée',
        statut_paiement: wasPaid ? 'remboursé' : reservation.statut_paiement
      },
      reservation.excursion.organisateur_id
    );

    // Notifier le client
    await sendNotification({
      userId: req.user.id,
      message: `Votre réservation pour "${reservation.excursion.titre}" a été annulée.${wasPaid ? ` Un remboursement ${reservation.mode_paiement || 'Mobile Money'} de ${reservation.montant_total.toLocaleString('fr-FR')} FCFA a été déclenché.` : ''}`,
      type: 'annulation'
    });

    // Notifier l'organisateur
    if (reservation.excursion.organisateur) {
      await sendNotification({
        userId: reservation.excursion.organisateur.utilisateur_id,
        message: `${req.user.prenom} ${req.user.nom} a annulé sa réservation de ${reservation.nb_places} place(s) pour "${reservation.excursion.titre}".`,
        type: 'info'
      });
    }

    return res.status(200).json({
      message: wasPaid
        ? 'Réservation annulée et remboursement Mobile Money déclenché.'
        : 'Réservation annulée avec succès.'
    });
  } catch (error) {
    console.error('Erreur cancelReservation:', error);
    return res.status(500).json({ erreur: 'Erreur lors de l’annulation de la réservation' });
  }
};

// SF-15: Historique des réservations (Client)
const getMyReservations = async (req, res) => {
  try {
    const reservations = await prisma.reservation.findMany({
      where: { utilisateur_id: req.user.id },
      include: {
        billets: {
          orderBy: { numero_place: 'asc' }
        },
        excursion: {
          include: {
            organisateur: {
              select: {
                id: true,
                slug: true,
                nom_structure: true,
                note_moyenne: true
              }
            },
            avis: {
              where: { utilisateur_id: req.user.id }
            }
          }
        }
      },
      orderBy: { created_at: 'desc' }
    });

    // Backfill silencieux si d'anciennes réservations n'avaient pas encore de billets QR
    for (const r of reservations) {
      if (!r.billets || r.billets.length < r.nb_places) {
        r.billets = await ensureBilletsForReservation(r);
      }
    }

    return res.status(200).json(reservations);
  } catch (error) {
    console.error('Erreur getMyReservations:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la récupération des réservations' });
  }
};

// SF-31: Image PNG du QR code d'un billet individuel (utilisable dans les e-mails Gmail & PDF)
const getTicketQrImage = async (req, res) => {
  try {
    const code = extractTicketCode(req.params.code);
    if (!code) {
      return res.status(400).json({ erreur: 'Code billet invalide.' });
    }

    const billet = await prisma.billet.findUnique({
      where: { code_unique: code },
      select: { id: true, code_unique: true }
    });

    if (!billet) {
      return res.status(404).json({ erreur: 'Billet introuvable.' });
    }

    const pngBuffer = await generateTicketQrPngBuffer(billet.code_unique);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    const reqOrigin = req.headers.origin;
    if (reqOrigin && isOriginAllowed(reqOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', reqOrigin);
    }
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    return res.status(200).send(pngBuffer);
  } catch (error) {
    console.error('Erreur getTicketQrImage:', error);
    return res.status(500).json({ erreur: 'Impossible de générer le QR code.' });
  }
};

// SF-31: Consultation / vérification d'un billet individuel via son code unique ou QR code
// Utilise optionalAuth (req.user) pour débloquer les informations complètes uniquement pour le client propriétaire, l'organisateur ou l'admin
const verifyTicketByCode = async (req, res) => {
  try {
    const code = extractTicketCode(req.params.code);
    if (!code) {
      return res.status(400).json({ erreur: 'Code de billet manquant ou invalide.' });
    }

    const billet = await prisma.billet.findUnique({
      where: { code_unique: code },
      include: {
        reservation: {
          include: {
            utilisateur: {
              select: { id: true, nom: true, prenom: true, email: true, telephone: true }
            },
            billets: {
              select: { id: true, statut: true }
            },
            excursion: {
              include: {
                organisateur: {
                  select: { id: true, slug: true, nom_structure: true }
                }
              }
            }
          }
        }
      }
    });

    if (!billet) {
      return res.status(404).json({
        valide: false,
        code: 'TICKET_NOT_FOUND',
        erreur: 'Ce billet est introuvable ou non reconnu par Delta-Events.'
      });
    }

    const viewer = req.user || null;
    const resv = billet.reservation;
    const exc = resv.excursion;
    const isAdmin = viewer?.role === 'admin';
    const isOwnerOrganizer = viewer?.role === 'organisateur' && viewer.organisateurId === exc.organisateur_id;
    const isClientOwner = viewer?.id === resv.utilisateur_id;
    const canCheckIn = Boolean(isAdmin || isOwnerOrganizer);
    const isCancelled = billet.statut === 'annulé' || resv.statut === 'annulée' || exc.statut === 'annule';
    const alreadyScanned = billet.statut === 'utilisé';

    // Masquer les données sensibles si consultation publique anonyme (non connecté)
    const clientDisplay = canCheckIn || isClientOwner
      ? `${resv.utilisateur?.prenom || ''} ${resv.utilisateur?.nom || ''}`.trim()
      : `${resv.utilisateur?.prenom || 'Participant'} ${(resv.utilisateur?.nom || '')[0] ? resv.utilisateur.nom[0] + '.' : ''}`.trim();

    return res.status(200).json({
      valide: !isCancelled,
      canCheckIn,
      alreadyScanned,
      isCancelled,
      billet: {
        id: billet.id,
        code_unique: billet.code_unique,
        numero_place: billet.numero_place,
        total_places: resv.nb_places,
        statut: isCancelled ? 'annulé' : billet.statut,
        date_scan: billet.date_scan
      },
      reservation: {
        id: resv.id,
        statut: resv.statut,
        statut_paiement: resv.statut_paiement,
        mode_paiement: resv.mode_paiement,
        reference_transaction: resv.reference_transaction,
        montant_total: resv.montant_total,
        nb_places: resv.nb_places,
        client_nom: clientDisplay,
        ...(canCheckIn || isClientOwner
          ? {
              client_email: resv.utilisateur?.email,
              client_telephone: resv.utilisateur?.telephone || resv.telephone_paiement
            }
          : {})
      },
      excursion: {
        id: exc.id,
        slug: exc.slug,
        titre: exc.titre,
        lieu: exc.lieu,
        point_rendez_vous: exc.point_rendez_vous,
        date_excursion: exc.date_excursion,
        heure_debut: exc.heure_debut,
        statut: exc.statut,
        organisateur: exc.organisateur?.nom_structure,
        organisateur_slug: exc.organisateur?.slug
      }
    });
  } catch (error) {
    console.error('Erreur verifyTicketByCode:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la vérification du billet.' });
  }
};

// SF-31: Scan / validation d'embarquement (Check-in) d'un billet par l'organisateur ou l'administrateur
const scanTicket = async (req, res) => {
  try {
    if (req.user.role !== 'organisateur' && req.user.role !== 'admin') {
      return res.status(403).json({
        code: 'FORBIDDEN',
        erreur: 'Seuls les organisateurs et administrateurs peuvent scanner les billets.'
      });
    }

    const rawCode = req.body.code || req.body.code_unique || req.body.qrData || '';
    const code = extractTicketCode(rawCode);
    if (!code) {
      return res.status(400).json({
        code: 'INVALID_CODE',
        erreur: 'Veuillez scanner un QR code valide ou saisir un code de billet (ex : DE-2026-0013-P1-XXXX).'
      });
    }

    const billet = await prisma.billet.findUnique({
      where: { code_unique: code },
      include: {
        reservation: {
          include: {
            utilisateur: {
              select: { id: true, nom: true, prenom: true, email: true, telephone: true }
            },
            excursion: {
              include: {
                organisateur: {
                  select: { id: true, nom_structure: true, utilisateur_id: true }
                }
              }
            }
          }
        }
      }
    });

    if (!billet) {
      return res.status(404).json({
        code: 'TICKET_NOT_FOUND',
        erreur: `Billet "${code}" introuvable. Ce QR code n'est pas reconnu par Delta-Events.`
      });
    }

    const resv = billet.reservation;
    const exc = resv.excursion;

    if (req.user.role === 'organisateur' && exc.organisateur_id !== req.user.organisateurId) {
      return res.status(403).json({
        code: 'WRONG_ORGANIZER',
        erreur: `Ce billet concerne "${exc.titre}", géré par ${exc.organisateur?.nom_structure || 'un autre organisateur'}.`
      });
    }

    const summary = {
      code_unique: billet.code_unique,
      numero_place: billet.numero_place,
      total_places: resv.nb_places,
      reservation_id: resv.id,
      client_nom: `${resv.utilisateur?.prenom || ''} ${resv.utilisateur?.nom || ''}`.trim(),
      client_email: resv.utilisateur?.email,
      client_telephone: resv.utilisateur?.telephone || resv.telephone_paiement,
      statut_paiement: resv.statut_paiement,
      mode_paiement: resv.mode_paiement,
      excursion_id: exc.id,
      excursion_titre: exc.titre,
      excursion_lieu: exc.lieu,
      point_rendez_vous: exc.point_rendez_vous,
      date_excursion: exc.date_excursion,
      heure_debut: exc.heure_debut
    };

    if (billet.statut === 'annulé' || resv.statut === 'annulée' || exc.statut === 'annule') {
      return res.status(409).json({
        code: 'TICKET_CANCELLED',
        erreur: 'Embarquement refusé : ce billet ou cette réservation a été annulé(e).',
        billet: { ...summary, statut: 'annulé', date_scan: billet.date_scan }
      });
    }

    if (billet.statut === 'utilisé') {
      const scanTimeStr = billet.date_scan
        ? new Date(billet.date_scan).toLocaleString('fr-FR', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
          })
        : 'précédemment';
      return res.status(409).json({
        code: 'ALREADY_SCANNED',
        erreur: `Doublon détecté : ce billet (Participant ${billet.numero_place}/${resv.nb_places}) a déjà été scanné le ${scanTimeStr}.`,
        billet: { ...summary, statut: 'utilisé', date_scan: billet.date_scan }
      });
    }

    const now = new Date();
    const updatedBillet = await prisma.billet.update({
      where: { id: billet.id },
      data: {
        statut: 'utilisé',
        date_scan: now,
        scanne_par_id: req.user.id
      }
    });

    // Statistiques d'embarquement en direct sur cette excursion
    const [checkedInCount, totalValidCount] = await Promise.all([
      prisma.billet.count({
        where: {
          statut: 'utilisé',
          reservation: { excursion_id: exc.id, statut: { not: 'annulée' } }
        }
      }),
      prisma.billet.count({
        where: {
          statut: { in: ['valide', 'utilisé'] },
          reservation: { excursion_id: exc.id, statut: { not: 'annulée' } }
        }
      })
    ]);

    // Notification client + mise à jour temps réel Admin & Organisateur
    await sendNotification({
      userId: resv.utilisateur_id,
      message: `Embarquement validé — Votre billet Participant ${billet.numero_place}/${resv.nb_places} (${billet.code_unique}) pour "${exc.titre}" a été scanné au point de rendez-vous.`,
      type: 'confirmation'
    });

    emitDashboardUpdated(
      {
        type: 'ticket_scanned',
        message: `Check-in QR validé : ${summary.client_nom} (Participant ${billet.numero_place}/${resv.nb_places}) sur "${exc.titre}" (${checkedInCount}/${totalValidCount} embarqués)`,
        reservationId: resv.id,
        excursionId: exc.id,
        billetCode: billet.code_unique
      },
      exc.organisateur_id
    );

    return res.status(200).json({
      code: 'CHECKIN_SUCCESS',
      message: `Ticket validé avec succès ! ${summary.client_nom} — Participant ${billet.numero_place}/${resv.nb_places}.`,
      billet: {
        ...summary,
        id: updatedBillet.id,
        statut: updatedBillet.statut,
        date_scan: updatedBillet.date_scan
      },
      progress: {
        checkedIn: checkedInCount,
        total: totalValidCount
      }
    });
  } catch (error) {
    console.error('Erreur scanTicket:', error);
    return res.status(500).json({ erreur: 'Erreur lors du scan du billet.' });
  }
};

module.exports = {
  createReservation,
  payExistingReservation,
  resendReservationEmail,
  downloadInvoicePdf,
  getReservationById,
  cancelReservation,
  getMyReservations,
  getTicketQrImage,
  verifyTicketByCode,
  scanTicket
};
