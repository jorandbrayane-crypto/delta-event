const prisma = require('../prisma');
const { sendNotification, emitStockUpdated, emitDashboardUpdated } = require('../services/notificationService');
const { sendExcursionCancelledEmail, sendExcursionReminderEmail } = require('../services/emailService');
const { isValidPublicSlug, generateUniqueExcursionSlug } = require('../utils/slugUtils');
const { ensureResourceSlugs } = require('../services/bootstrapService');

const parseBool = (val) => val === true || val === 'true' || val === '1' || val === 1;

// SF-10: Recherche d'excursions (Public)
const rechercheExcursions = async (req, res) => {
  try {
    const { type, lieu, date, difficulte } = req.query;

    const whereClause = {
      statut: 'actif'
    };

    if (type && type !== 'tous') {
      whereClause.type = type;
    }

    if (lieu && lieu.trim() !== '') {
      whereClause.lieu = {
        contains: lieu.trim()
      };
    }

    if (difficulte && difficulte !== 'tous') {
      whereClause.difficulte = difficulte;
    }

    if (date) {
      const searchDate = new Date(date);
      if (!isNaN(searchDate.getTime())) {
        const startOfDay = new Date(searchDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(searchDate);
        endOfDay.setHours(23, 59, 59, 999);

        whereClause.date_excursion = {
          gte: startOfDay,
          lte: endOfDay
        };
      }
    }

    const findExcursions = () =>
      prisma.excursion.findMany({
        where: whereClause,
        include: {
          organisateur: {
            include: {
              utilisateur: {
                select: { nom: true, prenom: true, photo: true }
              }
            }
          },
          avis: {
            select: { note: true }
          }
        },
        orderBy: {
          date_excursion: 'asc'
        }
      });

    let excursions = await findExcursions();

    if (excursions.some((exc) => !exc.slug || !exc.organisateur?.slug)) {
      await ensureResourceSlugs();
      excursions = await findExcursions();
    }

    // Formater la réponse pour coller au contrat d'interface SF-10
    const resultats = excursions.map((exc) => {
      const avgAvis = exc.avis.length > 0
        ? (exc.avis.reduce((acc, a) => acc + a.note, 0) / exc.avis.length).toFixed(1)
        : (exc.organisateur.note_moyenne || 5.0).toFixed(1);

      return {
        excursion_id: exc.id,
        id: exc.id,
        slug: exc.slug,
        titre: exc.titre,
        type: exc.type,
        description: exc.description,
        lieu: exc.lieu,
        prix: exc.prix,
        places_restantes: exc.nb_places_restantes,
        nb_places_total: exc.nb_places_total,
        date_excursion: exc.date_excursion,
        date_limite_annulation: exc.date_limite_annulation,
        heure_debut: exc.heure_debut,
        duree_minutes: exc.duree_minutes,
        difficulte: exc.difficulte,
        photo: exc.photo,
        point_rendez_vous: exc.point_rendez_vous,
        inclus_transport: exc.inclus_transport,
        inclus_repas: exc.inclus_repas,
        inclus_equipement: exc.inclus_equipement,
        autres_inclus: exc.autres_inclus,
        conditions_annulation: exc.conditions_annulation,
        organisateur: exc.organisateur.nom_structure || `${exc.organisateur.utilisateur.prenom} ${exc.organisateur.utilisateur.nom}`,
        organisateur_id: exc.organisateur_id,
        organisateur_slug: exc.organisateur.slug,
        note_moyenne: parseFloat(avgAvis)
      };
    });

    return res.status(200).json({ resultats });
  } catch (error) {
    console.error('Erreur rechercheExcursions:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la recherche des excursions' });
  }
};

// SF-11: Consultation des détails d'une excursion (Public — uniquement par slug non prévisible)
const getExcursionById = async (req, res) => {
  try {
    const slug = String(req.params.slug || req.params.id || '').trim();
    if (!isValidPublicSlug(slug)) {
      return res.status(404).json({ erreur: 'Excursion non trouvée' });
    }

    const excursion = await prisma.excursion.findUnique({
      where: { slug },
      include: {
        organisateur: {
          include: {
            utilisateur: {
              select: { nom: true, prenom: true, photo: true }
            }
          }
        },
        avis: {
          select: {
            id: true,
            utilisateur_id: true,
            note: true,
            commentaire: true,
            created_at: true,
            utilisateur: {
              select: { nom: true, prenom: true, photo: true }
            }
          },
          orderBy: { created_at: 'desc' }
        }
      }
    });

    if (!excursion) {
      return res.status(404).json({ erreur: 'Excursion non trouvée' });
    }

    // Si l'utilisateur est connecté, récupérer uniquement SA propre réservation active éventuelle
    let maReservation = null;
    if (req.user?.id) {
      maReservation = await prisma.reservation.findFirst({
        where: {
          utilisateur_id: req.user.id,
          excursion_id: excursion.id,
          statut: { not: 'annulée' }
        },
        include: {
          billets: {
            select: { id: true, numero_place: true, code_unique: true, statut: true, date_scan: true },
            orderBy: { numero_place: 'asc' }
          }
        },
        orderBy: { created_at: 'desc' }
      });
    }

    const dejaNote = Boolean(req.user?.id && excursion.avis.some((a) => a.utilisateur_id === req.user.id));
    const publicAvis = excursion.avis.map(({ utilisateur_id, ...rest }) => rest);

    return res.status(200).json({
      ...excursion,
      avis: publicAvis,
      deja_note: dejaNote,
      ma_reservation: maReservation
    });
  } catch (error) {
    console.error('Erreur getExcursionById:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la récupération de l’excursion' });
  }
};

// SF-06: Création d'une excursion (Organisateur)
const createExcursion = async (req, res) => {
  try {
    const {
      titre,
      type,
      description,
      lieu,
      duree,
      difficulte,
      date,
      heure,
      nb_places,
      prix,
      photo,
      date_limite_annulation,
      point_rendez_vous,
      inclus_transport,
      inclus_repas,
      inclus_equipement,
      autres_inclus,
      conditions_annulation
    } = req.body;

    if (!titre || !type || !description || !lieu || !date || !nb_places || prix === undefined) {
      return res.status(400).json({ erreur: 'Le champ lieu est obligatoire et tous les champs clés doivent être remplis' });
    }

    if (!req.user.organisateurId) {
      return res.status(403).json({ erreur: 'Compte organisateur non configuré' });
    }

    const places = parseInt(nb_places, 10);
    const parsedPrix = parseFloat(prix);
    const parsedDuree = duree ? parseInt(duree, 10) : 180;
    const dateExcursion = new Date(date);

    // Date limite d'annulation (SF-14) : fournie par l'organisateur ou par défaut J-1 (24h avant)
    let deadlineAnnulation = date_limite_annulation ? new Date(date_limite_annulation) : null;
    if (!deadlineAnnulation || isNaN(deadlineAnnulation.getTime())) {
      deadlineAnnulation = new Date(dateExcursion.getTime() - 24 * 60 * 60 * 1000);
    }

    let photoUrl = photo;
    if (req.file) {
      photoUrl = `/uploads/${req.file.filename}`;
    }

    const slug = await generateUniqueExcursionSlug(titre);

    const excursion = await prisma.excursion.create({
      data: {
        slug,
        organisateur_id: req.user.organisateurId,
        titre,
        type: type.toLowerCase(),
        description,
        lieu,
        duree_minutes: parsedDuree,
        difficulte: difficulte ? difficulte.toLowerCase() : 'facile',
        date_excursion: dateExcursion,
        date_limite_annulation: deadlineAnnulation,
        heure_debut: heure || '08:00',
        nb_places_total: places,
        nb_places_restantes: places,
        prix: parsedPrix,
        photo: photoUrl || null,
        point_rendez_vous: point_rendez_vous ? point_rendez_vous.trim() : null,
        inclus_transport: parseBool(inclus_transport),
        inclus_repas: parseBool(inclus_repas),
        inclus_equipement: parseBool(inclus_equipement),
        autres_inclus: autres_inclus ? autres_inclus.trim() : null,
        conditions_annulation: conditions_annulation ? conditions_annulation.trim() : null,
        statut: 'actif'
      }
    });

    emitStockUpdated({
      excursionId: excursion.id,
      excursionSlug: excursion.slug,
      nb_places_restantes: excursion.nb_places_restantes,
      nb_places_total: excursion.nb_places_total,
      statut: excursion.statut,
      reason: 'excursion_created'
    });
    emitDashboardUpdated({
      type: 'excursion_created',
      message: `Nouvelle excursion créée : "${excursion.titre}" (${excursion.nb_places_total} places)`,
      excursionId: excursion.id
    }, req.user.organisateurId);

    return res.status(201).json({
      message: 'Excursion créée.',
      excursion_id: excursion.id,
      excursion
    });
  } catch (error) {
    console.error('Erreur createExcursion:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la création de l’excursion' });
  }
};

// SF-07: Modification d'une excursion (Organisateur)
// Règle métier : modifiable tant qu'AUCUNE réservation n'a été effectuée!
const updateExcursion = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant d’excursion invalide' });
    }
    const {
      titre,
      description,
      lieu,
      prix,
      nb_places,
      date,
      heure,
      duree,
      difficulte,
      photo,
      date_limite_annulation,
      point_rendez_vous,
      inclus_transport,
      inclus_repas,
      inclus_equipement,
      autres_inclus,
      conditions_annulation
    } = req.body;

    const excursion = await prisma.excursion.findUnique({
      where: { id },
      include: {
        reservations: {
          where: { statut: { in: ['confirmée', 'terminee'] } }
        }
      }
    });

    if (!excursion) {
      return res.status(404).json({ erreur: 'Excursion introuvable' });
    }

    if (excursion.organisateur_id !== req.user.organisateurId) {
      return res.status(403).json({ erreur: 'Non autorisé à modifier cette excursion' });
    }

    // Condition impérative SF-07 : aucune réservation
    if (excursion.reservations.length > 0) {
      return res.status(409).json({ erreur: 'Impossible de modifier : des réservations existent déjà' });
    }

    const updateData = {};
    if (titre) updateData.titre = titre;
    if (description !== undefined) updateData.description = description;
    if (lieu) updateData.lieu = lieu;
    if (prix !== undefined) updateData.prix = parseFloat(prix);
    if (nb_places !== undefined) {
      const places = parseInt(nb_places, 10);
      updateData.nb_places_total = places;
      updateData.nb_places_restantes = places;
    }
    if (date) updateData.date_excursion = new Date(date);
    if (date_limite_annulation) updateData.date_limite_annulation = new Date(date_limite_annulation);
    if (heure) updateData.heure_debut = heure;
    if (duree) updateData.duree_minutes = parseInt(duree, 10);
    if (difficulte) updateData.difficulte = difficulte;
    if (photo) updateData.photo = photo;
    if (req.file) updateData.photo = `/uploads/${req.file.filename}`;
    if (point_rendez_vous !== undefined) updateData.point_rendez_vous = point_rendez_vous ? point_rendez_vous.trim() : null;
    if (inclus_transport !== undefined) updateData.inclus_transport = parseBool(inclus_transport);
    if (inclus_repas !== undefined) updateData.inclus_repas = parseBool(inclus_repas);
    if (inclus_equipement !== undefined) updateData.inclus_equipement = parseBool(inclus_equipement);
    if (autres_inclus !== undefined) updateData.autres_inclus = autres_inclus ? autres_inclus.trim() : null;
    if (conditions_annulation !== undefined) updateData.conditions_annulation = conditions_annulation ? conditions_annulation.trim() : null;

    const updated = await prisma.excursion.update({
      where: { id },
      data: updateData
    });

    emitStockUpdated({
      excursionId: updated.id,
      excursionSlug: updated.slug,
      nb_places_restantes: updated.nb_places_restantes,
      nb_places_total: updated.nb_places_total,
      statut: updated.statut,
      reason: 'excursion_updated'
    });
    emitDashboardUpdated({
      type: 'excursion_updated',
      message: `Excursion modifiée : "${updated.titre}"`,
      excursionId: updated.id
    }, req.user.organisateurId);

    return res.status(200).json({
      message: 'Excursion mise à jour avec succès.',
      excursion: updated
    });
  } catch (error) {
    console.error('Erreur updateExcursion:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la modification de l’excursion' });
  }
};

// SF-08: Annulation d'une excursion (Organisateur)
// Règle métier : les participants ayant réservé en sont automatiquement notifiés
const cancelExcursion = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant d’excursion invalide' });
    }

    const excursion = await prisma.excursion.findUnique({
      where: { id },
      include: {
        reservations: {
          where: { statut: 'confirmée' },
          include: { utilisateur: true }
        }
      }
    });

    if (!excursion) {
      return res.status(404).json({ erreur: 'Excursion introuvable ou non autorisée' });
    }

    if (excursion.organisateur_id !== req.user.organisateurId) {
      return res.status(403).json({ erreur: 'Excursion introuvable ou non autorisée' });
    }

    // Passer l'excursion en statut 'annule'
    await prisma.excursion.update({
      where: { id },
      data: { statut: 'annule' }
    });

    // Passer toutes les réservations confirmées en 'annulée' et invalider leurs billets QR
    await prisma.reservation.updateMany({
      where: { excursion_id: id, statut: 'confirmée' },
      data: { statut: 'annulée' }
    });
    await prisma.billet.updateMany({
      where: { reservation: { excursion_id: id } },
      data: { statut: 'annulé' }
    });

    // Notifier chaque participant (in-app Socket.io + email Nodemailer)
    for (const resv of excursion.reservations) {
      await sendNotification({
        userId: resv.utilisateur_id,
        message: `L'excursion "${excursion.titre}" prévue le ${new Date(excursion.date_excursion).toLocaleDateString('fr-FR')} a malheureusement été annulée par l'organisateur.`,
        type: 'annulation'
      });

      if (resv.utilisateur?.email) {
        sendExcursionCancelledEmail({
          to: resv.utilisateur.email,
          prenom: resv.utilisateur.prenom,
          excursion
        }).catch(() => {});
      }
    }

    emitStockUpdated({
      excursionId: excursion.id,
      excursionSlug: excursion.slug,
      nb_places_restantes: excursion.nb_places_restantes,
      nb_places_total: excursion.nb_places_total,
      statut: 'annule',
      reason: 'excursion_cancelled'
    });
    emitDashboardUpdated({
      type: 'excursion_cancelled',
      message: `Excursion annulée par l'organisateur : "${excursion.titre}"`,
      excursionId: excursion.id
    }, req.user.organisateurId);

    return res.status(200).json({
      message: 'Excursion annulée. Les participants ont été notifiés.'
    });
  } catch (error) {
    console.error('Erreur cancelExcursion:', error);
    return res.status(500).json({ erreur: 'Erreur lors de l’annulation de l’excursion' });
  }
};

// SF-09 / SF-16: Clôturer une excursion (passer en statut "terminé" & réservations en "terminée")
const completeExcursion = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant d’excursion invalide' });
    }

    const excursion = await prisma.excursion.findUnique({
      where: { id },
      include: {
        reservations: {
          where: { statut: 'confirmée' }
        }
      }
    });

    if (!excursion) {
      return res.status(404).json({ erreur: 'Excursion introuvable' });
    }

    if (excursion.organisateur_id !== req.user.organisateurId) {
      return res.status(403).json({ erreur: 'Non autorisé à clôturer cette excursion' });
    }

    if (excursion.statut !== 'actif') {
      return res.status(400).json({ erreur: 'Seule une excursion active peut être marquée comme terminée.' });
    }

    await prisma.$transaction([
      prisma.excursion.update({
        where: { id },
        data: { statut: 'termine' }
      }),
      prisma.reservation.updateMany({
        where: { excursion_id: id, statut: 'confirmée' },
        data: { statut: 'terminée' }
      })
    ]);

    for (const resv of excursion.reservations) {
      await sendNotification({
        userId: resv.utilisateur_id,
        message: `Merci d'avoir participé à "${excursion.titre}" ! Vous pouvez maintenant noter l'organisateur depuis votre historique.`,
        type: 'info'
      });
    }

    emitStockUpdated({
      excursionId: excursion.id,
      excursionSlug: excursion.slug,
      nb_places_restantes: excursion.nb_places_restantes,
      nb_places_total: excursion.nb_places_total,
      statut: 'termine',
      reason: 'excursion_completed'
    });
    emitDashboardUpdated({
      type: 'excursion_completed',
      message: `Excursion clôturée : "${excursion.titre}"`,
      excursionId: excursion.id
    }, req.user.organisateurId);

    return res.status(200).json({
      message: 'Excursion clôturée avec succès. Les participants peuvent désormais laisser un avis.'
    });
  } catch (error) {
    console.error('Erreur completeExcursion:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la clôture de l’excursion' });
  }
};

// SF-18: Envoyer un rappel J-1 manuel aux participants (en complément du cron automatique)
const sendExcursionReminder = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant d’excursion invalide' });
    }

    const excursion = await prisma.excursion.findUnique({
      where: { id },
      include: {
        reservations: {
          where: { statut: 'confirmée' },
          include: { utilisateur: true }
        }
      }
    });

    if (!excursion) {
      return res.status(404).json({ erreur: 'Excursion introuvable' });
    }

    if (excursion.organisateur_id !== req.user.organisateurId) {
      return res.status(403).json({ erreur: 'Non autorisé à envoyer des rappels pour cette excursion' });
    }

    if (excursion.reservations.length === 0) {
      return res.status(400).json({ erreur: 'Aucun participant confirmé à notifier pour cette excursion.' });
    }

    let previewUrl = null;
    for (const resv of excursion.reservations) {
      await sendNotification({
        userId: resv.utilisateur_id,
        message: `Rappel J-1 : votre excursion "${excursion.titre}" aura lieu le ${new Date(excursion.date_excursion).toLocaleDateString('fr-FR')} à ${excursion.heure_debut} (${excursion.lieu}).`,
        type: 'rappel'
      });

      if (resv.utilisateur?.email) {
        const mailRes = await sendExcursionReminderEmail({
          to: resv.utilisateur.email,
          prenom: resv.utilisateur.prenom,
          excursion,
          nbPlaces: resv.nb_places
        });
        if (!previewUrl && mailRes?.previewUrl) {
          previewUrl = mailRes.previewUrl;
        }
      }
    }

    await prisma.excursion.update({
      where: { id },
      data: { rappel_envoye: true }
    });

    return res.status(200).json({
      message: `Rappel envoyé à ${excursion.reservations.length} participant(s) (in-app + email).`,
      count: excursion.reservations.length,
      ...(previewUrl ? { previewUrl } : {})
    });
  } catch (error) {
    console.error('Erreur sendExcursionReminder:', error);
    return res.status(500).json({ erreur: 'Erreur lors de l’envoi des rappels' });
  }
};

// SF-09: Tableau de bord de l'organisateur
const getOrganisateurDashboard = async (req, res) => {
  try {
    if (!req.user.organisateurId) {
      return res.status(403).json({ erreur: 'Compte organisateur requis' });
    }

    const organisateurId = req.user.organisateurId;

    // Toutes les excursions de l'organisateur
    const excursions = await prisma.excursion.findMany({
      where: { organisateur_id: organisateurId },
      include: {
        reservations: {
          include: {
            utilisateur: {
              select: { id: true, nom: true, prenom: true, email: true, telephone: true, photo: true }
            },
            billets: {
              orderBy: { numero_place: 'asc' }
            }
          }
        },
        avis: true
      },
      orderBy: { created_at: 'desc' }
    });

    const activeExcursions = excursions.filter(e => e.statut === 'actif');
    const pastOrCancelled = excursions.filter(e => e.statut !== 'actif');

    let totalParticipants = 0;
    let totalRevenu = 0;

    excursions.forEach(exc => {
      exc.reservations.forEach(r => {
        if (r.statut === 'confirmée' || r.statut === 'terminée') {
          totalParticipants += r.nb_places;
          totalRevenu += r.montant_total;
        }
      });
    });

    return res.status(200).json({
      stats: {
        totalExcursions: excursions.length,
        activeExcursionsCount: activeExcursions.length,
        totalParticipants,
        totalRevenu
      },
      activeExcursions,
      historique: pastOrCancelled,
      allExcursions: excursions
    });
  } catch (error) {
    console.error('Erreur getOrganisateurDashboard:', error);
    return res.status(500).json({ erreur: 'Erreur lors du chargement du tableau de bord' });
  }
};

// SF-12: Consultation du profil public d'un organisateur (uniquement par slug non prévisible)
const getOrganisateurPublicProfile = async (req, res) => {
  try {
    const slug = String(req.params.slug || req.params.id || '').trim();
    if (!isValidPublicSlug(slug)) {
      return res.status(404).json({ erreur: 'Organisateur non trouvé' });
    }

    const organisateur = await prisma.organisateur.findUnique({
      where: { slug },
      include: {
        utilisateur: {
          select: { nom: true, prenom: true, photo: true, telephone: true }
        },
        excursions: {
          where: { statut: 'actif' },
          orderBy: { date_excursion: 'asc' }
        },
        avis: {
          select: {
            id: true,
            note: true,
            commentaire: true,
            created_at: true,
            utilisateur: {
              select: { nom: true, prenom: true, photo: true }
            },
            excursion: {
              select: { titre: true, slug: true }
            }
          },
          orderBy: { created_at: 'desc' }
        }
      }
    });

    if (!organisateur) {
      return res.status(404).json({ erreur: 'Organisateur non trouvé' });
    }

    // Calcul note moyenne précise
    const totalNotes = organisateur.avis.reduce((sum, a) => sum + a.note, 0);
    const noteMoyenne = organisateur.avis.length > 0
      ? (totalNotes / organisateur.avis.length).toFixed(1)
      : organisateur.note_moyenne.toFixed(1);

    return res.status(200).json({
      id: organisateur.id,
      slug: organisateur.slug,
      nom_structure: organisateur.nom_structure,
      description: organisateur.description,
      note_moyenne: parseFloat(noteMoyenne),
      total_avis: organisateur.avis.length,
      utilisateur: organisateur.utilisateur,
      excursions: organisateur.excursions,
      avis: organisateur.avis
    });
  } catch (error) {
    console.error('Erreur getOrganisateurPublicProfile:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la récupération du profil organisateur' });
  }
};

module.exports = {
  rechercheExcursions,
  getExcursionById,
  createExcursion,
  updateExcursion,
  cancelExcursion,
  completeExcursion,
  sendExcursionReminder,
  getOrganisateurDashboard,
  getOrganisateurPublicProfile
};
