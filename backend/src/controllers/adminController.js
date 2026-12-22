const bcrypt = require('bcryptjs');
const prisma = require('../prisma');
const { sendNotification, emitStockUpdated, emitDashboardUpdated } = require('../services/notificationService');
const { sendExcursionCancelledEmail } = require('../services/emailService');
const { generateUniqueExcursionSlug, generateUniqueOrganisateurSlug } = require('../utils/slugUtils');

const parseBool = (val) => val === true || val === 'true' || val === '1' || val === 1;

// Vue d'ensemble complète de la plateforme pour l'administrateur
const getAdminDashboard = async (req, res) => {
  try {
    const [utilisateurs, organisateurs, excursions, reservations, avis] = await Promise.all([
      prisma.utilisateur.findMany({
        select: {
          id: true,
          nom: true,
          prenom: true,
          email: true,
          telephone: true,
          role: true,
          photo: true,
          statut: true,
          email_verified: true,
          created_at: true,
          organisateur: true,
          _count: {
            select: {
              reservations: true,
              avis: true
            }
          }
        },
        orderBy: { created_at: 'desc' }
      }),
      prisma.organisateur.findMany({
        include: {
          utilisateur: {
            select: { id: true, nom: true, prenom: true, email: true, statut: true }
          },
          _count: { select: { excursions: true, avis: true } }
        },
        orderBy: { id: 'desc' }
      }),
      prisma.excursion.findMany({
        include: {
          organisateur: {
            include: {
              utilisateur: {
                select: { id: true, nom: true, prenom: true, email: true }
              }
            }
          },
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
      }),
      prisma.reservation.findMany({
        include: {
          utilisateur: {
            select: { id: true, nom: true, prenom: true, email: true, telephone: true, photo: true }
          },
          billets: {
            orderBy: { numero_place: 'asc' }
          },
          excursion: {
            include: {
              organisateur: {
                select: { id: true, nom_structure: true }
              }
            }
          }
        },
        orderBy: { created_at: 'desc' }
      }),
      prisma.avis.findMany({
        include: {
          utilisateur: {
            select: { id: true, nom: true, prenom: true, email: true, photo: true }
          },
          organisateur: {
            select: { id: true, nom_structure: true }
          },
          excursion: {
            select: { id: true, titre: true }
          }
        },
        orderBy: { created_at: 'desc' }
      })
    ]);

    const clientsCount = utilisateurs.filter((u) => u.role === 'utilisateur').length;
    const organizersCount = utilisateurs.filter((u) => u.role === 'organisateur').length;
    const adminsCount = utilisateurs.filter((u) => u.role === 'admin').length;
    const suspendedUsersCount = utilisateurs.filter((u) => u.statut === 'suspendu').length;
    const unverifiedUsersCount = utilisateurs.filter((u) => !u.email_verified).length;

    const activeExcursionsCount = excursions.filter((e) => e.statut === 'actif').length;
    const completedExcursionsCount = excursions.filter((e) => e.statut === 'termine').length;
    const cancelledExcursionsCount = excursions.filter((e) => e.statut === 'annule').length;

    const confirmedReservationsCount = reservations.filter((r) => r.statut === 'confirmée').length;
    const completedReservationsCount = reservations.filter((r) => r.statut === 'terminée').length;
    const cancelledReservationsCount = reservations.filter((r) => r.statut === 'annulée').length;

    const totalRevenue = reservations
      .filter((r) => r.statut === 'confirmée' || r.statut === 'terminée')
      .reduce((sum, r) => sum + r.montant_total, 0);

    const averageRating = avis.length > 0
      ? parseFloat((avis.reduce((sum, a) => sum + a.note, 0) / avis.length).toFixed(2))
      : 5.0;

    return res.status(200).json({
      stats: {
        totalUsers: utilisateurs.length,
        clientsCount,
        organizersCount,
        adminsCount,
        suspendedUsersCount,
        unverifiedUsersCount,
        totalExcursions: excursions.length,
        activeExcursionsCount,
        completedExcursionsCount,
        cancelledExcursionsCount,
        totalReservations: reservations.length,
        confirmedReservationsCount,
        completedReservationsCount,
        cancelledReservationsCount,
        totalRevenue,
        totalAvis: avis.length,
        averageRating
      },
      utilisateurs,
      organisateurs,
      excursions,
      reservations,
      avis
    });
  } catch (error) {
    console.error('Erreur getAdminDashboard:', error);
    return res.status(500).json({ erreur: 'Erreur lors du chargement du tableau de bord administrateur.' });
  }
};

// Créer un compte utilisateur (client, organisateur ou admin)
const createUser = async (req, res) => {
  try {
    const { nom, prenom, email, mot_de_passe, telephone, role = 'utilisateur', nom_structure, description } = req.body;

    if (!nom || !prenom || !email || !mot_de_passe) {
      return res.status(400).json({ erreur: 'Nom, prénom, email et mot de passe sont obligatoires.' });
    }

    if (!['utilisateur', 'organisateur', 'admin'].includes(role)) {
      return res.status(400).json({ erreur: 'Rôle invalide.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await prisma.utilisateur.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return res.status(400).json({ erreur: 'Cet email est déjà utilisé.' });
    }

    const hashedPassword = await bcrypt.hash(mot_de_passe, 10);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.utilisateur.create({
        data: {
          nom: nom.trim(),
          prenom: prenom.trim(),
          email: normalizedEmail,
          mot_de_passe: hashedPassword,
          telephone: telephone || '',
          role,
          statut: 'actif',
          email_verified: true
        }
      });

      if (role === 'organisateur') {
        const structureName = (nom_structure || `${prenom} ${nom} Events`).trim();
        const organisateurSlug = await generateUniqueOrganisateurSlug(structureName, tx);
        await tx.organisateur.create({
          data: {
            utilisateur_id: user.id,
            slug: organisateurSlug,
            nom_structure: structureName,
            description: description || '',
            note_moyenne: 5.0
          }
        });
      }

      return user;
    });

    return res.status(201).json({
      message: `Compte ${role} créé avec succès.`,
      userId: created.id
    });
  } catch (error) {
    console.error('Erreur admin createUser:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la création du compte.' });
  }
};

// Suspendre / Réactiver un compte
const toggleUserStatus = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant utilisateur invalide.' });
    }
    if (id === req.user.id) {
      return res.status(400).json({ erreur: 'Vous ne pouvez pas suspendre votre propre compte administrateur.' });
    }

    const user = await prisma.utilisateur.findUnique({ where: { id } });
    if (!user) {
      return res.status(404).json({ erreur: 'Utilisateur introuvable.' });
    }

    const newStatus = req.body.statut || (user.statut === 'actif' ? 'suspendu' : 'actif');
    if (!['actif', 'suspendu'].includes(newStatus)) {
      return res.status(400).json({ erreur: 'Statut invalide.' });
    }

    await prisma.utilisateur.update({
      where: { id },
      data: { statut: newStatus }
    });

    await sendNotification({
      userId: id,
      message: newStatus === 'suspendu'
        ? 'Votre compte a été suspendu par un administrateur.'
        : 'Votre compte a été réactivé par un administrateur.',
      type: newStatus === 'suspendu' ? 'annulation' : 'confirmation'
    });

    return res.status(200).json({
      message: newStatus === 'suspendu' ? 'Compte suspendu.' : 'Compte réactivé.',
      statut: newStatus
    });
  } catch (error) {
    console.error('Erreur admin toggleUserStatus:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la mise à jour du statut.' });
  }
};

// Changer le rôle d'un utilisateur
const updateUserRole = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant utilisateur invalide.' });
    }
    const { role, nom_structure } = req.body;

    if (id === req.user.id) {
      return res.status(400).json({ erreur: 'Vous ne pouvez pas modifier votre propre rôle administrateur.' });
    }

    if (!['utilisateur', 'organisateur', 'admin'].includes(role)) {
      return res.status(400).json({ erreur: 'Rôle invalide (utilisateur, organisateur ou admin).' });
    }

    const user = await prisma.utilisateur.findUnique({
      where: { id },
      include: { organisateur: true }
    });

    if (!user) {
      return res.status(404).json({ erreur: 'Utilisateur introuvable.' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.utilisateur.update({
        where: { id },
        data: { role }
      });

      if (role === 'organisateur' && !user.organisateur) {
        const structureName = (nom_structure || `${user.prenom} ${user.nom} Excursions`).trim();
        const organisateurSlug = await generateUniqueOrganisateurSlug(structureName, tx);
        await tx.organisateur.create({
          data: {
            utilisateur_id: id,
            slug: organisateurSlug,
            nom_structure: structureName,
            description: '',
            note_moyenne: 5.0
          }
        });
      }
    });

    await sendNotification({
      userId: id,
      message: `Votre rôle sur Delta-Events a été mis à jour : ${role}.`,
      type: 'info'
    });

    return res.status(200).json({ message: `Rôle mis à jour vers "${role}".` });
  } catch (error) {
    console.error('Erreur admin updateUserRole:', error);
    return res.status(500).json({ erreur: 'Erreur lors du changement de rôle.' });
  }
};

// Valider manuellement l'email d'un utilisateur
const verifyUserEmail = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant utilisateur invalide.' });
    }
    const user = await prisma.utilisateur.findUnique({ where: { id } });
    if (!user) {
      return res.status(404).json({ erreur: 'Utilisateur introuvable.' });
    }

    await prisma.utilisateur.update({
      where: { id },
      data: {
        email_verified: true,
        verification_token: null,
        verification_code: null,
        verification_token_expires: null
      }
    });

    await sendNotification({
      userId: id,
      message: 'Votre adresse email a été validée par un administrateur. Votre compte est actif !',
      type: 'confirmation'
    });

    return res.status(200).json({ message: 'Adresse email validée avec succès.' });
  } catch (error) {
    console.error('Erreur admin verifyUserEmail:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la validation de l’email.' });
  }
};

// Supprimer un compte utilisateur
const deleteUser = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant utilisateur invalide.' });
    }
    if (id === req.user.id) {
      return res.status(400).json({ erreur: 'Vous ne pouvez pas supprimer votre propre compte administrateur.' });
    }

    const user = await prisma.utilisateur.findUnique({ where: { id } });
    if (!user) {
      return res.status(404).json({ erreur: 'Utilisateur introuvable.' });
    }

    await prisma.utilisateur.delete({ where: { id } });
    return res.status(200).json({ message: 'Compte utilisateur supprimé définitivement.' });
  } catch (error) {
    console.error('Erreur admin deleteUser:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la suppression du compte.' });
  }
};

// Créer une excursion au nom d'un organisateur
const createExcursion = async (req, res) => {
  try {
    const {
      organisateur_id,
      titre,
      type,
      description,
      lieu,
      duree,
      difficulte,
      date,
      date_limite_annulation,
      heure,
      nb_places,
      prix,
      photo,
      point_rendez_vous,
      inclus_transport,
      inclus_repas,
      inclus_equipement,
      autres_inclus,
      conditions_annulation
    } = req.body;

    if (!organisateur_id || !titre || !type || !description || !lieu || !date || !nb_places || prix === undefined) {
      return res.status(400).json({ erreur: 'Veuillez remplir tous les champs obligatoires (dont l’organisateur).' });
    }

    const orgaId = parseInt(organisateur_id, 10);
    const orga = await prisma.organisateur.findUnique({ where: { id: orgaId } });
    if (!orga) {
      return res.status(404).json({ erreur: 'Organisateur sélectionné introuvable.' });
    }

    const places = parseInt(nb_places, 10);
    const parsedPrix = parseFloat(prix);
    const parsedDuree = duree ? parseInt(duree, 10) : 180;
    const dateExcursion = new Date(date);

    let deadlineAnnulation = date_limite_annulation ? new Date(date_limite_annulation) : null;
    if (!deadlineAnnulation || isNaN(deadlineAnnulation.getTime())) {
      deadlineAnnulation = new Date(dateExcursion.getTime() - 24 * 60 * 60 * 1000);
    }

    let photoUrl = photo || null;
    if (req.file) {
      photoUrl = `/uploads/${req.file.filename}`;
    }

    const slug = await generateUniqueExcursionSlug(titre);

    const excursion = await prisma.excursion.create({
      data: {
        slug,
        organisateur_id: orgaId,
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
        photo: photoUrl,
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
      message: `Nouvelle excursion publiée : "${excursion.titre}" (${excursion.nb_places_total} places)`,
      excursionId: excursion.id
    }, orgaId);

    return res.status(201).json({
      message: 'Excursion créée par l’administrateur.',
      excursion_id: excursion.id,
      excursion
    });
  } catch (error) {
    console.error('Erreur admin createExcursion:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la création de l’excursion.' });
  }
};

// Modifier n'importe quelle excursion
const updateExcursion = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant d’excursion invalide.' });
    }
    const {
      titre,
      type,
      description,
      lieu,
      prix,
      nb_places,
      date,
      date_limite_annulation,
      heure,
      duree,
      difficulte,
      statut,
      photo,
      point_rendez_vous,
      inclus_transport,
      inclus_repas,
      inclus_equipement,
      autres_inclus,
      conditions_annulation
    } = req.body;

    const existing = await prisma.excursion.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ erreur: 'Excursion introuvable.' });
    }

    const updateData = {};
    if (titre) updateData.titre = titre;
    if (type) updateData.type = type.toLowerCase();
    if (description !== undefined) updateData.description = description;
    if (lieu) updateData.lieu = lieu;
    if (prix !== undefined) updateData.prix = parseFloat(prix);
    if (nb_places !== undefined) {
      const newTotal = parseInt(nb_places, 10);
      const booked = existing.nb_places_total - existing.nb_places_restantes;
      updateData.nb_places_total = newTotal;
      updateData.nb_places_restantes = Math.max(0, newTotal - booked);
    }
    if (date) updateData.date_excursion = new Date(date);
    if (date_limite_annulation) updateData.date_limite_annulation = new Date(date_limite_annulation);
    if (heure) updateData.heure_debut = heure;
    if (duree) updateData.duree_minutes = parseInt(duree, 10);
    if (difficulte) updateData.difficulte = difficulte.toLowerCase();
    if (statut && ['actif', 'annule', 'termine'].includes(statut)) updateData.statut = statut;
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
      message: `Excursion mise à jour : "${updated.titre}" (${updated.nb_places_restantes}/${updated.nb_places_total} places restantes)`,
      excursionId: updated.id
    }, updated.organisateur_id);

    return res.status(200).json({
      message: 'Excursion mise à jour avec succès.',
      excursion: updated
    });
  } catch (error) {
    console.error('Erreur admin updateExcursion:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la mise à jour de l’excursion.' });
  }
};

// Annuler n'importe quelle excursion + notifier participants
const cancelExcursion = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant d’excursion invalide.' });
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
      return res.status(404).json({ erreur: 'Excursion introuvable.' });
    }

    await prisma.$transaction([
      prisma.excursion.update({ where: { id }, data: { statut: 'annule' } }),
      prisma.reservation.updateMany({
        where: { excursion_id: id, statut: 'confirmée' },
        data: { statut: 'annulée' }
      }),
      prisma.billet.updateMany({
        where: { reservation: { excursion_id: id } },
        data: { statut: 'annulé' }
      })
    ]);

    for (const resv of excursion.reservations) {
      await sendNotification({
        userId: resv.utilisateur_id,
        message: `L'excursion "${excursion.titre}" a été annulée par l'administration.`,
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
      message: `Excursion annulée : "${excursion.titre}"`,
      excursionId: excursion.id
    }, excursion.organisateur_id);

    return res.status(200).json({ message: 'Excursion annulée et participants notifiés.' });
  } catch (error) {
    console.error('Erreur admin cancelExcursion:', error);
    return res.status(500).json({ erreur: 'Erreur lors de l’annulation.' });
  }
};

// Clôturer n'importe quelle excursion
const completeExcursion = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant d’excursion invalide.' });
    }
    const excursion = await prisma.excursion.findUnique({
      where: { id },
      include: { reservations: { where: { statut: 'confirmée' } } }
    });

    if (!excursion) {
      return res.status(404).json({ erreur: 'Excursion introuvable.' });
    }

    await prisma.$transaction([
      prisma.excursion.update({ where: { id }, data: { statut: 'termine' } }),
      prisma.reservation.updateMany({
        where: { excursion_id: id, statut: 'confirmée' },
        data: { statut: 'terminée' }
      })
    ]);

    for (const resv of excursion.reservations) {
      await sendNotification({
        userId: resv.utilisateur_id,
        message: `L'excursion "${excursion.titre}" est terminée ! Vous pouvez laisser un avis sur l'organisateur.`,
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
    }, excursion.organisateur_id);

    return res.status(200).json({ message: 'Excursion marquée comme terminée.' });
  } catch (error) {
    console.error('Erreur admin completeExcursion:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la clôture.' });
  }
};

// Supprimer définitivement une excursion
const deleteExcursion = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant d’excursion invalide.' });
    }
    await prisma.excursion.delete({ where: { id } });
    return res.status(200).json({ message: 'Excursion supprimée définitivement.' });
  } catch (error) {
    console.error('Erreur admin deleteExcursion:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la suppression de l’excursion.' });
  }
};

// Modifier le statut d'une réservation client (avec ajustement atomique des places)
const updateReservationStatus = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant de réservation invalide.' });
    }
    const { statut } = req.body;

    if (!['confirmée', 'annulée', 'terminée'].includes(statut)) {
      return res.status(400).json({ erreur: 'Statut de réservation invalide.' });
    }

    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: { excursion: true }
    });

    if (!reservation) {
      return res.status(404).json({ erreur: 'Réservation introuvable.' });
    }

    const updatedExc = await prisma.$transaction(async (tx) => {
      let excResult = reservation.excursion;
      // Si passage de confirmée -> annulée : on rend les places
      if (reservation.statut === 'confirmée' && statut === 'annulée') {
        excResult = await tx.excursion.update({
          where: { id: reservation.excursion_id },
          data: { nb_places_restantes: { increment: reservation.nb_places } }
        });
      }
      // Si passage de annulée -> confirmée : on vérifie et décrémente
      if (reservation.statut === 'annulée' && statut === 'confirmée') {
        const exc = await tx.excursion.findUnique({ where: { id: reservation.excursion_id } });
        if (!exc || exc.nb_places_restantes < reservation.nb_places) {
          const placesErr = new Error('Plus assez de places disponibles pour reconfirmer cette réservation.');
          placesErr.code = 'NOT_ENOUGH_PLACES';
          throw placesErr;
        }
        excResult = await tx.excursion.update({
          where: { id: reservation.excursion_id },
          data: { nb_places_restantes: { decrement: reservation.nb_places } }
        });
      }

      await tx.reservation.update({
        where: { id },
        data: { statut }
      });

      if (statut === 'annulée') {
        await tx.billet.updateMany({
          where: { reservation_id: id },
          data: { statut: 'annulé' }
        });
      } else if (reservation.statut === 'annulée' && statut === 'confirmée') {
        await tx.billet.updateMany({
          where: { reservation_id: id, statut: 'annulé' },
          data: { statut: 'valide' }
        });
      }
      return excResult;
    });

    emitStockUpdated({
      excursionId: updatedExc.id,
      excursionSlug: updatedExc.slug,
      nb_places_restantes: updatedExc.nb_places_restantes,
      nb_places_total: updatedExc.nb_places_total,
      statut: updatedExc.statut,
      reason: 'admin_reservation_updated'
    });
    emitDashboardUpdated({
      type: 'reservation_status_updated',
      message: `Réservation #${id} passée en "${statut}" (${reservation.excursion.titre})`,
      reservationId: id,
      excursionId: updatedExc.id,
      statut
    }, updatedExc.organisateur_id);

    await sendNotification({
      userId: reservation.utilisateur_id,
      message: `Le statut de votre réservation #${id} pour "${reservation.excursion.titre}" a été mis à jour : ${statut}.`,
      type: statut === 'annulée' ? 'annulation' : 'confirmation'
    });

    return res.status(200).json({ message: `Réservation passée en "${statut}".` });
  } catch (error) {
    if (error.code === 'NOT_ENOUGH_PLACES') {
      return res.status(409).json({ erreur: error.message });
    }
    console.error('Erreur admin updateReservationStatus:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la mise à jour de la réservation.' });
  }
};

// Supprimer une réservation
const deleteReservation = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant de réservation invalide.' });
    }
    const reservation = await prisma.reservation.findUnique({ where: { id } });
    if (!reservation) {
      return res.status(404).json({ erreur: 'Réservation introuvable.' });
    }

    const updatedExc = await prisma.$transaction(async (tx) => {
      let excResult = null;
      if (reservation.statut === 'confirmée') {
        excResult = await tx.excursion.update({
          where: { id: reservation.excursion_id },
          data: { nb_places_restantes: { increment: reservation.nb_places } }
        });
      }
      await tx.reservation.delete({ where: { id } });
      return excResult;
    });

    if (updatedExc) {
      emitStockUpdated({
        excursionId: updatedExc.id,
        excursionSlug: updatedExc.slug,
        nb_places_restantes: updatedExc.nb_places_restantes,
        nb_places_total: updatedExc.nb_places_total,
        statut: updatedExc.statut,
        reason: 'admin_reservation_deleted'
      });
      emitDashboardUpdated({
        type: 'reservation_deleted',
        message: `Réservation #${id} supprimée (+${reservation.nb_places} place(s) libérée(s))`,
        reservationId: id,
        excursionId: updatedExc.id
      }, updatedExc.organisateur_id);
    } else {
      emitDashboardUpdated({
        type: 'reservation_deleted',
        message: `Réservation #${id} supprimée`,
        reservationId: id
      });
    }

    return res.status(200).json({ message: 'Réservation supprimée.' });
  } catch (error) {
    console.error('Erreur admin deleteReservation:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la suppression de la réservation.' });
  }
};

// Supprimer un avis et recalculer la moyenne de l'organisateur
const deleteAvis = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ erreur: 'Identifiant d’avis invalide.' });
    }
    const avis = await prisma.avis.findUnique({ where: { id } });
    if (!avis) {
      return res.status(404).json({ erreur: 'Avis introuvable.' });
    }

    const orgaId = avis.organisateur_id;
    await prisma.avis.delete({ where: { id } });

    const remaining = await prisma.avis.findMany({ where: { organisateur_id: orgaId } });
    const newAvg = remaining.length > 0
      ? parseFloat((remaining.reduce((sum, a) => sum + a.note, 0) / remaining.length).toFixed(2))
      : 5.0;

    await prisma.organisateur.update({
      where: { id: orgaId },
      data: { note_moyenne: newAvg }
    });

    return res.status(200).json({ message: 'Avis supprimé et note moyenne recalculée.' });
  } catch (error) {
    console.error('Erreur admin deleteAvis:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la suppression de l’avis.' });
  }
};

// Envoyer une annonce globale (notification in-app temps réel)
const broadcastNotification = async (req, res) => {
  try {
    const { cible = 'tous', message, type = 'info' } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ erreur: 'Veuillez saisir un message.' });
    }

    const where = cible === 'tous' ? {} : { role: cible };
    const users = await prisma.utilisateur.findMany({
      where,
      select: { id: true }
    });

    for (const u of users) {
      await sendNotification({
        userId: u.id,
        message: message.trim(),
        type
      });
    }

    return res.status(200).json({
      message: `Annonce envoyée à ${users.length} utilisateur(s).`,
      count: users.length
    });
  } catch (error) {
    console.error('Erreur admin broadcastNotification:', error);
    return res.status(500).json({ erreur: 'Erreur lors de l’envoi de l’annonce.' });
  }
};

module.exports = {
  getAdminDashboard,
  createUser,
  toggleUserStatus,
  updateUserRole,
  verifyUserEmail,
  deleteUser,
  createExcursion,
  updateExcursion,
  cancelExcursion,
  completeExcursion,
  deleteExcursion,
  updateReservationStatus,
  deleteReservation,
  deleteAvis,
  broadcastNotification
};
