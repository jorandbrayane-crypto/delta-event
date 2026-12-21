const prisma = require('../prisma');
const { ensureBilletsForReservation } = require('./ticketService');
const {
  generateUniqueExcursionSlug,
  generateUniqueOrganisateurSlug
} = require('../utils/slugUtils');

// Migration automatique & non destructive des 5 excursions par défaut vers Libreville / GABON
const GABON_EXCURSIONS_MIGRATION = [
  {
    oldMatch: 'Mont Tonkpi',
    newMatch: 'Monts de Cristal',
    fullData: {
      titre: 'Randonnée aux Monts de Cristal & Cascades de Tchimbélé',
      description:
        'Partez à la découverte du Parc National des Monts de Cristal, joyau botanique du Gabon. Traversez la forêt équatoriale brumeuse, observez des orchidées rares et profitez d’une pause rafraîchissante près des cascades naturelles de Tchimbélé. Guide certifié et collation inclus.',
      lieu: 'Monts de Cristal (Estuaire)',
      point_rendez_vous: 'Rond-Point de Nzeng-Ayong, Libreville (départ minibus 4×4 à 07h15)',
      inclus_transport: true,
      inclus_repas: true,
      inclus_equipement: true,
      autres_inclus: 'Guide forestier certifié, Eau minérale, Bâtons de marche',
      conditions_annulation:
        'Annulation gratuite jusqu’à 24h avant le départ. Au-delà, aucun remboursement sauf report météo.'
    }
  },
  {
    oldMatch: 'Grand-Bassam',
    newMatch: 'Patrimoine Historique de Libreville',
    fullData: {
      titre: 'Visite Culturelle & Patrimoine Historique de Libreville',
      description:
        'Plongez dans l’histoire fascinante de la capitale gabonaise : visite du Musée National des Arts, Rites et Traditions du Gabon, découverte de l’Église Saint-Michel de Nkembo célèbre pour ses colonnes sculptées, et balade commentée sur le Bord de Mer.',
      lieu: 'Libreville',
      point_rendez_vous: 'Parvis du Musée National des Arts et Traditions (Boulevard de l’Indépendance, Libreville)',
      inclus_transport: false,
      inclus_repas: false,
      inclus_equipement: false,
      autres_inclus: 'Entrée au musée, Guide historien, Rafraîchissement',
      conditions_annulation: 'Annulation gratuite jusqu’à 48h avant la visite.'
    }
  },
  {
    oldMatch: 'Parc National du Banco',
    newMatch: 'Arboretum Raponda Walker',
    fullData: {
      titre: 'Pique-nique Écologique & Balade à l’Arboretum Raponda Walker',
      description:
        'Une journée de détente absolue au cœur du poumon vert de Libreville, en bordure du Parc National d’Akanda. Marche douce sous les grands okoumés de la forêt de la Mondah et grand pique-nique convivial avec spécialités gabonaises.',
      lieu: 'Cap Estérias (Akanda)',
      point_rendez_vous: 'Entrée principale de l’Arboretum Raponda Walker, route du Cap Estérias (Parking visiteurs)',
      inclus_transport: false,
      inclus_repas: true,
      inclus_equipement: true,
      autres_inclus: 'Pique-nique local, Nattes & glacières, Guide écologique',
      conditions_annulation:
        'Annulation gratuite jusqu’à 24h avant le départ. Report gratuit en cas de forte pluie.'
    }
  },
  {
    oldMatch: 'Yamoussoukro',
    newMatch: 'Parc National d’Akanda',
    fullData: {
      titre: 'Trek Mangrove & Sentier Côtier du Parc National d’Akanda',
      description:
        'Une immersion sportive entre forêt côtière, savanes et mangroves d’Akanda au nord de Libreville. Observation des oiseaux migrateurs, découverte des plantes médicinales traditionnelles gabonaises et panorama exceptionnel sur la baie de la Mondah.',
      lieu: 'Akanda (Libreville)',
      point_rendez_vous: 'Carrefour de la Sablière, Akanda (départ navette 4×4 à 07h45)',
      inclus_transport: true,
      inclus_repas: true,
      inclus_equipement: true,
      autres_inclus: 'Navette 4×4 A/R depuis Libreville, Trousse de secours, Collation énergétique',
      conditions_annulation:
        'Annulation gratuite jusqu’à 48h avant le trek. Non remboursable après la date limite.'
    }
  },
  {
    oldMatch: 'Assinie',
    newMatch: 'Pointe-Denis',
    fullData: {
      titre: 'Escapade Côtière & Pique-nique Sunset à Pointe-Denis',
      description:
        'Traversée en vedette rapide depuis Port-Môle à travers l’estuaire du Komo jusqu’aux plages de sable blanc de Pointe-Denis (Parc National de Pongara). Grillades de poissons frais, jeux de plage et ambiance acoustique au coucher du soleil.',
      lieu: 'Pointe-Denis (Libreville)',
      point_rendez_vous: 'Embarcadère de Port-Môle, Bord de Mer de Libreville (accueil dès 10h30)',
      inclus_transport: true,
      inclus_repas: true,
      inclus_equipement: true,
      autres_inclus: 'Traversée vedette A/R, Grillades fruits de mer, Gilets de sauvetage',
      conditions_annulation:
        'Annulation gratuite jusqu’à 48h avant l’embarquement. Remboursement intégral si météo défavorable.'
    }
  }
];

/**
 * 1) Aligne automatiquement (de façon idempotente et sans perdre aucune réservation/avis)
 *    les données de démonstration existantes sur Libreville - GABON (lieux, titres, RDV, +241).
 * 2) Complète les détails pratiques s'ils sont encore vides.
 */
const ensureExcursionPracticalDetails = async () => {
  try {
    // 1. Localisation des excursions de démonstration (XAMPP local & Aiven Cloud)
    for (const item of GABON_EXCURSIONS_MIGRATION) {
      await prisma.excursion.updateMany({
        where: { titre: { contains: item.oldMatch } },
        data: item.fullData
      });

      await prisma.excursion.updateMany({
        where: {
          titre: { contains: item.newMatch },
          point_rendez_vous: null
        },
        data: {
          point_rendez_vous: item.fullData.point_rendez_vous,
          inclus_transport: item.fullData.inclus_transport,
          inclus_repas: item.fullData.inclus_repas,
          inclus_equipement: item.fullData.inclus_equipement,
          autres_inclus: item.fullData.autres_inclus,
          conditions_annulation: item.fullData.conditions_annulation
        }
      });
    }

    // 1b. Assurer que les 2 excursions de Libreville & Cap Estérias restent actives pour les démos
    await prisma.excursion.updateMany({
      where: {
        titre: { contains: 'Patrimoine Historique de Libreville' },
        date_excursion: { lt: new Date('2026-12-10T00:00:00Z') }
      },
      data: {
        date_excursion: new Date('2026-12-18T09:00:00Z'),
        date_limite_annulation: new Date('2026-12-16T09:00:00Z'),
        statut: 'actif'
      }
    });
    await prisma.excursion.updateMany({
      where: {
        titre: { contains: 'Arboretum Raponda Walker' },
        date_excursion: { lt: new Date('2026-12-10T00:00:00Z') }
      },
      data: {
        date_excursion: new Date('2026-12-19T10:00:00Z'),
        date_limite_annulation: new Date('2026-12-18T10:00:00Z'),
        statut: 'actif'
      }
    });

    // 2. Conversion des numéros de téléphone de démo +225 -> indicatif Gabon +241
    const phoneMigrations = [
      { oldPhone: '+225 00 00 00 00 00', newPhone: '+241 077 00 00 00' },
      { oldPhone: '+225 07 00 11 22 33', newPhone: '+241 077 11 22 33' },
      { oldPhone: '+225 05 44 55 66 77', newPhone: '+241 066 44 55 66' },
      { oldPhone: '+225 01 22 33 44 55', newPhone: '+241 074 22 33 44' },
      { oldPhone: '+225 07 99 88 77 66', newPhone: '+241 062 99 88 77' }
    ];
    for (const p of phoneMigrations) {
      await prisma.utilisateur.updateMany({
        where: { telephone: p.oldPhone },
        data: { telephone: p.newPhone }
      });
    }

    // 3. Mise à jour des domaines d'e-mails organisateurs de démo .ci -> .ga (si non déjà existants)
    const emailMigrations = [
      { oldEmail: 'toure@aventure-nature.ci', newEmail: 'ndong@gabon-aventure.ga', nom: 'Ndong', prenom: 'Patrick' },
      { oldEmail: 'estelle@evasion-ivoire.ci', newEmail: 'mba@evasion-libreville.ga', nom: 'Mba', prenom: 'Estelle' }
    ];
    for (const em of emailMigrations) {
      const targetExists = await prisma.utilisateur.findUnique({ where: { email: em.newEmail } });
      if (!targetExists) {
        await prisma.utilisateur.updateMany({
          where: { email: em.oldEmail },
          data: { email: em.newEmail, nom: em.nom, prenom: em.prenom }
        });
      }
    }

    // 4. Mise à jour des anciens avis & notifications de démo mentionnant Grand-Bassam / Mont Tonkpi / Kouassi
    await prisma.avis.updateMany({
      where: { commentaire: { contains: 'Grand-Bassam' } },
      data: {
        commentaire:
          'Très belle immersion culturelle au cœur de Libreville. Les explications historiques au Musée National étaient captivantes pour toute la famille.'
      }
    });

    await prisma.avis.updateMany({
      where: { commentaire: { contains: 'Kouassi' } },
      data: {
        commentaire:
          'Une expérience extraordinaire ! Le guide Patrick maîtrise parfaitement les sentiers des Monts de Cristal et la faune gabonaise. La pause aux cascades était magique.'
      }
    });

    await prisma.notification.updateMany({
      where: { message: { contains: 'Mont Tonkpi' } },
      data: {
        message: 'Votre réservation pour "Randonnée aux Monts de Cristal & Cascades de Tchimbélé" a été confirmée avec succès.'
      }
    });

    // 5. Génération idempotente des billets QR individuels pour toutes les réservations existantes
    const existingReservations = await prisma.reservation.findMany({
      select: { id: true, nb_places: true, statut: true, date_paiement: true, created_at: true }
    });
    for (const resv of existingReservations) {
      await ensureBilletsForReservation(resv);
    }

    // 6. Génération idempotente des slugs lisibles aléatoires pour tous les organisateurs et excursions
    await ensureResourceSlugs();
  } catch (err) {
    console.warn('[BOOTSTRAP] Impossible de vérifier la localisation Gabon / détails pratiques :', err.message);
  }
};

/**
 * Assure que chaque organisateur et chaque excursion possède un slug public unique non prévisible.
 */
const ensureResourceSlugs = async () => {
  const organisateursSansSlug = await prisma.organisateur.findMany({
    where: {
      OR: [{ slug: null }, { slug: '' }]
    },
    select: { id: true, nom_structure: true }
  });

  for (const orga of organisateursSansSlug) {
    const slug = await generateUniqueOrganisateurSlug(orga.nom_structure);
    await prisma.organisateur.update({
      where: { id: orga.id },
      data: { slug }
    });
  }

  const excursionsSansSlug = await prisma.excursion.findMany({
    where: {
      OR: [{ slug: null }, { slug: '' }]
    },
    select: { id: true, titre: true }
  });

  for (const exc of excursionsSansSlug) {
    const slug = await generateUniqueExcursionSlug(exc.titre);
    await prisma.excursion.update({
      where: { id: exc.id },
      data: { slug }
    });
  }
};

module.exports = { ensureExcursionPracticalDetails, ensureResourceSlugs };
