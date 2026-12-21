const prisma = require('../prisma');
const { sendNotification } = require('../services/notificationService');
const { isValidPublicSlug } = require('../utils/slugUtils');

// SF-16: Notation d'un organisateur et excursion
const createAvis = async (req, res) => {
  try {
    const { excursion_id, excursion_slug, note, commentaire } = req.body;

    const noteVal = parseInt(note, 10);
    const trimmedComment = String(commentaire || '').trim();

    if ((!excursion_id && !excursion_slug) || isNaN(noteVal) || !trimmedComment) {
      return res.status(400).json({ erreur: 'Tous les champs (excursion, note 1-5, commentaire) sont obligatoires.' });
    }

    if (noteVal < 1 || noteVal > 5) {
      return res.status(400).json({ erreur: 'La note doit être comprise entre 1 et 5 étoiles.' });
    }

    // Résoudre l'excursion et dériver organisateur_id côté serveur (ne jamais faire confiance à l'organisateur_id client)
    let excursion = null;
    if (excursion_slug && isValidPublicSlug(String(excursion_slug))) {
      excursion = await prisma.excursion.findUnique({
        where: { slug: String(excursion_slug).trim() },
        select: { id: true, organisateur_id: true }
      });
    } else if (excursion_id !== undefined) {
      const parsedExcId = parseInt(excursion_id, 10);
      if (!isNaN(parsedExcId)) {
        excursion = await prisma.excursion.findUnique({
          where: { id: parsedExcId },
          select: { id: true, organisateur_id: true }
        });
      }
    }

    if (!excursion) {
      return res.status(404).json({ erreur: 'Excursion introuvable.' });
    }

    const excId = excursion.id;
    const orgaId = excursion.organisateur_id;

    // Condition SF-16: Vérifier que l'utilisateur a participé / réservé cette excursion
    const participation = await prisma.reservation.findFirst({
      where: {
        utilisateur_id: req.user.id,
        excursion_id: excId,
        statut: { in: ['confirmée', 'terminée'] }
      }
    });

    if (!participation) {
      return res.status(403).json({ erreur: 'Vous devez avoir participé à cette excursion.' });
    }

    // Vérifier si un avis a déjà été laissé par cet utilisateur pour cette excursion
    const existingAvis = await prisma.avis.findFirst({
      where: {
        utilisateur_id: req.user.id,
        excursion_id: excId
      }
    });

    if (existingAvis) {
      return res.status(400).json({ erreur: 'Vous avez déjà laissé un avis pour cette excursion.' });
    }

    const avis = await prisma.avis.create({
      data: {
        utilisateur_id: req.user.id,
        organisateur_id: orgaId,
        excursion_id: excId,
        note: noteVal,
        commentaire: trimmedComment
      }
    });

    // Mettre à jour la moyenne de l'organisateur
    const allAvisOrga = await prisma.avis.findMany({
      where: { organisateur_id: orgaId }
    });

    const sumNotes = allAvisOrga.reduce((acc, a) => acc + a.note, 0);
    const moyenne = parseFloat((sumNotes / allAvisOrga.length).toFixed(2));

    const orga = await prisma.organisateur.update({
      where: { id: orgaId },
      data: { note_moyenne: moyenne }
    });

    // Notifier l'organisateur
    await sendNotification({
      userId: orga.utilisateur_id,
      message: `${req.user.prenom} ${req.user.nom} a noté votre excursion avec ${noteVal} étoiles : "${trimmedComment.substring(0, 40)}..."`,
      type: 'info'
    });

    return res.status(201).json({
      message: 'Avis publié avec succès.',
      avis,
      note_moyenne: moyenne
    });
  } catch (error) {
    console.error('Erreur createAvis:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la publication de l’avis' });
  }
};

// SF-17: Consultation des avis par excursion (identifiée par slug public)
const getAvisByExcursion = async (req, res) => {
  try {
    const slug = String(req.params.slug || req.params.id || '').trim();
    if (!isValidPublicSlug(slug)) {
      return res.status(404).json({ erreur: 'Excursion introuvable.' });
    }

    const excursion = await prisma.excursion.findUnique({
      where: { slug },
      select: { id: true }
    });

    if (!excursion) {
      return res.status(404).json({ erreur: 'Excursion introuvable.' });
    }

    const avis = await prisma.avis.findMany({
      where: { excursion_id: excursion.id },
      select: {
        id: true,
        note: true,
        commentaire: true,
        created_at: true,
        utilisateur: {
          select: { nom: true, prenom: true, photo: true }
        }
      },
      orderBy: { created_at: 'desc' }
    });

    return res.status(200).json(avis);
  } catch (error) {
    console.error('Erreur getAvisByExcursion:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la récupération des avis' });
  }
};

module.exports = {
  createAvis,
  getAvisByExcursion
};
