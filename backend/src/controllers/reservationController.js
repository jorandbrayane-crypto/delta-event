const prisma = require('../prisma');
const { sendNotification } = require('../services/notificationService');
const { sendReservationConfirmationEmail } = require('../services/emailService');

// SF-13: Réservation d'une excursion (Client)
// Règle métier : Vérification atomique de la disponibilité en temps réel
const createReservation = async (req, res) => {
  try {
    const { excursion_id, nb_places } = req.body;
    const placesDemandees = parseInt(nb_places, 10);

    if (!excursion_id || !placesDemandees || placesDemandees <= 0) {
      return res.status(400).json({ erreur: 'Nombre de places invalide ou excursion non spécifiée' });
    }

    const excursionId = parseInt(excursion_id, 10);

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
      const updatedExcursion = await tx.excursion.update({
        where: { id: excursionId },
        data: {
          nb_places_restantes: excursion.nb_places_restantes - placesDemandees
        }
      });

      // Créer la réservation
      const reservation = await tx.reservation.create({
        data: {
          utilisateur_id: req.user.id,
          excursion_id: excursionId,
          nb_places: placesDemandees,
          montant_total: montantTotal,
          statut: 'confirmée'
        },
        include: {
          excursion: true
        }
      });

      return { reservation, excursion, montantTotal };
    });

    // Envoyer les notifications (in-app + email SF-18)
    await sendNotification({
      userId: req.user.id,
      message: `Votre réservation pour "${resultat.excursion.titre}" (${placesDemandees} place(s)) est confirmée ! Montant : ${resultat.montantTotal} FCFA.`,
      type: 'confirmation'
    });

    if (req.user.email) {
      sendReservationConfirmationEmail({
        to: req.user.email,
        prenom: req.user.prenom,
        excursion: resultat.excursion,
        nbPlaces: placesDemandees,
        montantTotal: resultat.montantTotal,
        reservationId: resultat.reservation.id
      }).catch(() => {});
    }

    if (resultat.excursion.organisateur && resultat.excursion.organisateur.utilisateur_id) {
      await sendNotification({
        userId: resultat.excursion.organisateur.utilisateur_id,
        message: `Nouvelle réservation : ${req.user.prenom} ${req.user.nom} a réservé ${placesDemandees} place(s) pour "${resultat.excursion.titre}".`,
        type: 'info'
      });
    }

    return res.status(201).json({
      reservation_id: resultat.reservation.id,
      statut: 'confirmée',
      montant_total: resultat.montantTotal,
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

    // Transaction pour réincrémenter les places
    await prisma.$transaction(async (tx) => {
      await tx.reservation.update({
        where: { id },
        data: { statut: 'annulée' }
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
      message: `Votre réservation pour "${reservation.excursion.titre}" a été annulée.`,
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
      message: 'Réservation annulée avec succès.'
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
  cancelReservation,
  getMyReservations
};
