const cron = require('node-cron');
const prisma = require('../prisma');
const { sendNotification } = require('./notificationService');
const { sendExcursionReminderEmail } = require('./emailService');

/**
 * Envoie les rappels J-1 (email + notification in-app) pour toutes les excursions de demain
 * qui n'ont pas encore reçu de rappel (SF-18).
 */
const sendTomorrowReminders = async () => {
  const now = new Date();
  const tomorrowStart = new Date(now);
  tomorrowStart.setDate(now.getDate() + 1);
  tomorrowStart.setHours(0, 0, 0, 0);

  const tomorrowEnd = new Date(tomorrowStart);
  tomorrowEnd.setHours(23, 59, 59, 999);

  const excursions = await prisma.excursion.findMany({
    where: {
      statut: 'actif',
      rappel_envoye: false,
      date_excursion: {
        gte: tomorrowStart,
        lte: tomorrowEnd
      }
    },
    include: {
      reservations: {
        where: { statut: 'confirmée' },
        include: { utilisateur: true }
      }
    }
  });

  let notificationsSent = 0;

  for (const exc of excursions) {
    for (const resv of exc.reservations) {
      await sendNotification({
        userId: resv.utilisateur_id,
        message: `Rappel J-1 : votre excursion "${exc.titre}" a lieu demain à ${exc.heure_debut} (${exc.lieu}).`,
        type: 'rappel'
      });

      if (resv.utilisateur?.email) {
        await sendExcursionReminderEmail({
          to: resv.utilisateur.email,
          prenom: resv.utilisateur.prenom,
          excursion: exc,
          nbPlaces: resv.nb_places
        });
      }
      notificationsSent++;
    }

    await prisma.excursion.update({
      where: { id: exc.id },
      data: { rappel_envoye: true }
    });
  }

  return {
    excursionsProcessed: excursions.length,
    notificationsSent
  };
};

/**
 * Clôture automatiquement les excursions dont la date est passée :
 * excursion.statut -> 'termine' et reservations confirmées -> 'terminée'
 */
const completePastExcursions = async () => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const pastExcursions = await prisma.excursion.findMany({
    where: {
      statut: 'actif',
      date_excursion: { lt: startOfToday }
    },
    select: { id: true }
  });

  if (pastExcursions.length === 0) return { completedExcursions: 0 };

  const ids = pastExcursions.map((e) => e.id);

  await prisma.$transaction([
    prisma.excursion.updateMany({
      where: { id: { in: ids } },
      data: { statut: 'termine' }
    }),
    prisma.reservation.updateMany({
      where: { excursion_id: { in: ids }, statut: 'confirmée' },
      data: { statut: 'terminée' }
    })
  ]);

  return { completedExcursions: ids.length };
};

/**
 * Exécute la maintenance quotidienne complète (clôture + rappels J-1)
 */
const runDailyMaintenance = async () => {
  try {
    const completed = await completePastExcursions();
    const reminders = await sendTomorrowReminders();
    console.log(
      `[CRON] Maintenance exécutée — Excursions clôturées: ${completed.completedExcursions}, Rappels J-1 envoyés: ${reminders.notificationsSent}`
    );
    return { ...completed, ...reminders };
  } catch (error) {
    console.error('[CRON] Erreur lors de la maintenance quotidienne:', error);
    return { error: error.message };
  }
};

/**
 * Démarre le planificateur node-cron (tous les jours à 08h00)
 */
const startCronJobs = () => {
  // Tâche quotidienne à 08h00 (SF-18)
  cron.schedule('0 8 * * *', () => {
    runDailyMaintenance();
  });

  // Vérification initiale 3 secondes après le démarrage du serveur
  setTimeout(() => {
    runDailyMaintenance();
  }, 3000);

  console.log(' Planificateur node-cron (rappels J-1 & clôture auto) actif');
};

module.exports = {
  startCronJobs,
  runDailyMaintenance,
  sendTomorrowReminders,
  completePastExcursions
};
