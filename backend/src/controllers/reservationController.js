const crypto = require('crypto');
const prisma = require('../prisma');
const { sendNotification } = require('../services/notificationService');
const { sendReservationConfirmationEmail } = require('../services/emailService');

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
    const { excursion_id, nb_places, mode_paiement, telephone_paiement } = req.body;
    const placesDemandees = parseInt(nb_places, 10);

    if (!excursion_id || !placesDemandees || placesDemandees <= 0) {
      return res.status(400).json({ erreur: 'Nombre de places invalide ou excursion non spécifiée' });
    }

    const excursionId = parseInt(excursion_id, 10);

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

    // Transaction atomique pour garantir la cohérence des places restantes
    const resultat = await prisma.$transaction(async (tx) => {
      const excursion = await tx.excursion.findUnique({
        where: { id: excursionId },
        include: {
          organisateur: {
            include: { utilisateur: true }
          }
        }
      });

      if (!excursion || excursion.statut !== 'actif') {
        throw new Error('Excursion non trouvée ou non disponible');
      }

      if (excursion.nb_places_restantes < placesDemandees) {
        const error = new Error('Plus assez de places disponibles');
        error.code = 'NOT_ENOUGH_PLACES';
        throw error;
      }

      const montantTotal = excursion.prix * placesDemandees;

      // Décrémenter les places
      await tx.excursion.update({
        where: { id: excursionId },
        data: {
          nb_places_restantes: excursion.nb_places_restantes - placesDemandees
        }
      });

      // Créer la réservation (statut_paiement = "payé" si Mobile Money validé)
      const reservation = await tx.reservation.create({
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
        include: {
          excursion: {
            include: {
              organisateur: {
                select: { id: true, nom_structure: true, note_moyenne: true }
              }
            }
          }
        }
      });

      return { reservation, excursion, montantTotal };
    });

    // Envoyer les notifications (in-app + email SF-18)
    const paySuffix = paymentInfo
      ? ` Paiement ${paymentInfo.modePaiement} validé (Réf. ${paymentInfo.reference}).`
      : '';

    await sendNotification({
      userId: req.user.id,
      message: `Votre réservation pour "${resultat.excursion.titre}" (${placesDemandees} place(s)) est confirmée ! Montant : ${resultat.montantTotal.toLocaleString('fr-FR')} FCFA.${paySuffix}`,
      type: 'confirmation'
    });

    if (req.user.email) {
      sendReservationConfirmationEmail({
        to: req.user.email,
        prenom: req.user.prenom,
        excursion: resultat.excursion,
        nbPlaces: placesDemandees,
        montantTotal: resultat.montantTotal,
        reservationId: resultat.reservation.id,
        modePaiement: paymentInfo?.modePaiement || null,
        referenceTransaction: paymentInfo?.reference || null
      }).catch(() => {});
    }

    if (resultat.excursion.organisateur && resultat.excursion.organisateur.utilisateur_id) {
      await sendNotification({
        userId: resultat.excursion.organisateur.utilisateur_id,
        message: `Nouvelle réservation${paymentInfo ? ' payée (' + paymentInfo.modePaiement + ')' : ''} : ${req.user.prenom} ${req.user.nom} a réservé ${placesDemandees} place(s) pour "${resultat.excursion.titre}".`,
        type: 'info'
      });
    }

    return res.status(201).json({
      reservation_id: resultat.reservation.id,
      statut: 'confirmée',
      statut_paiement: resultat.reservation.statut_paiement,
      mode_paiement: resultat.reservation.mode_paiement,
      telephone_paiement: resultat.reservation.telephone_paiement,
      reference_transaction: resultat.reservation.reference_transaction,
      date_paiement: resultat.reservation.date_paiement,
      montant_total: resultat.montantTotal,
      reservation: resultat.reservation,
      excursion: resultat.reservation.excursion
    });
  } catch (error) {
    if (error.code === 'NOT_ENOUGH_PLACES') {
      return res.status(409).json({ erreur: 'Plus assez de places disponibles' });
    }
    console.error('Erreur createReservation:', error);
    return res.status(500).json({ erreur: error.message || 'Erreur lors de la réservation' });
  }
};

// Paiement Mobile Money pour une réservation existante en attente
const payExistingReservation = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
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
        excursion: {
          include: {
            organisateur: {
              select: { id: true, nom_structure: true, note_moyenne: true }
            }
          }
        }
      }
    });

    await sendNotification({
      userId: req.user.id,
      message: `Paiement de ${updated.montant_total.toLocaleString('fr-FR')} FCFA confirmé via ${paymentResult.modePaiement} (Réf. ${paymentResult.reference}) pour "${reservation.excursion.titre}".`,
      type: 'confirmation'
    });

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
      reservation: updated
    });
  } catch (error) {
    console.error('Erreur payExistingReservation:', error);
    return res.status(500).json({ erreur: 'Erreur lors du traitement du paiement.' });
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
        excursion: {
          include: {
            organisateur: {
              select: { id: true, nom_structure: true, note_moyenne: true }
            }
          }
        }
      }
    });

    if (!reservation) {
      return res.status(404).json({ erreur: 'Réservation introuvable.' });
    }

    if (reservation.utilisateur_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ erreur: 'Accès non autorisé à ce reçu.' });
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

    // Transaction pour réincrémenter les places
    await prisma.$transaction(async (tx) => {
      await tx.reservation.update({
        where: { id },
        data: {
          statut: 'annulée',
          ...(wasPaid ? { statut_paiement: 'remboursé' } : {})
        }
      });

      await tx.excursion.update({
        where: { id: reservation.excursion_id },
        data: {
          nb_places_restantes: {
            increment: reservation.nb_places
          }
        }
      });
    });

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
        excursion: {
          include: {
            organisateur: {
              select: {
                id: true,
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

    return res.status(200).json(reservations);
  } catch (error) {
    console.error('Erreur getMyReservations:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la récupération des réservations' });
  }
};

module.exports = {
  createReservation,
  payExistingReservation,
  getReservationById,
  cancelReservation,
  getMyReservations
};
