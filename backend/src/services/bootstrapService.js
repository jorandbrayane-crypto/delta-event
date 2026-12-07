const prisma = require('../prisma');

const DEFAULT_PRACTICAL_DETAILS = [
  {
    titreMatch: 'Mont Tonkpi',
    data: {
      point_rendez_vous: 'Entrée principale des Cascades de Man (15 min avant le départ)',
      inclus_transport: true,
      inclus_repas: true,
      inclus_equipement: true,
      autres_inclus: 'Guide de montagne certifié, Eau minérale, Bâtons de marche',
      conditions_annulation: 'Annulation gratuite jusqu’à 24h avant le départ. Au-delà, aucun remboursement sauf report météo.'
    }
  },
  {
    titreMatch: 'Grand-Bassam',
    data: {
      point_rendez_vous: 'Parvis du Musée National du Costume, Quartier France',
      inclus_transport: false,
      inclus_repas: false,
      inclus_equipement: false,
      autres_inclus: 'Entrée au musée, Guide historien, Rafraîchissement',
      conditions_annulation: 'Annulation gratuite jusqu’à 48h avant la visite.'
    }
  },
  {
    titreMatch: 'Parc National du Banco',
    data: {
      point_rendez_vous: 'Portail principal du Parc National du Banco (Parking visiteurs)',
      inclus_transport: false,
      inclus_repas: true,
      inclus_equipement: true,
      autres_inclus: 'Pique-nique local, Nattes & glacières, Guide écologique',
      conditions_annulation: 'Annulation gratuite jusqu’à 24h avant le départ. Report gratuit en cas de forte pluie.'
    }
  },
  {
    titreMatch: 'Yamoussoukro',
    data: {
      point_rendez_vous: 'Place Jean-Paul II (départ navette 4×4 à 07h45)',
      inclus_transport: true,
      inclus_repas: true,
      inclus_equipement: true,
      autres_inclus: 'Navette 4×4 A/R, Trousse de secours, Collation énergétique',
      conditions_annulation: 'Annulation gratuite jusqu’à 48h avant le trek. Non remboursable après la date limite.'
    }
  },
  {
    titreMatch: 'Assinie',
    data: {
      point_rendez_vous: 'Embarcadère d’Assinie-Mafia (accueil dès 10h30)',
      inclus_transport: true,
      inclus_repas: true,
      inclus_equipement: true,
      autres_inclus: 'Pirogue motorisée A/R, Grillades fruits de mer, Gilets de sauvetage',
      conditions_annulation: 'Annulation gratuite jusqu’à 48h avant l’embarquement. Remboursement intégral si météo défavorable.'
    }
  }
];

/**
 * Enrichit automatiquement (une seule fois, sans écraser les modifications) les excursions
 * existantes dont les détails pratiques (point de rendez-vous / conditions) sont encore vides.
 */
const ensureExcursionPracticalDetails = async () => {
  try {
    for (const item of DEFAULT_PRACTICAL_DETAILS) {
      await prisma.excursion.updateMany({
        where: {
          titre: { contains: item.titreMatch },
          point_rendez_vous: null
        },
        data: item.data
      });
    }
  } catch (err) {
    console.warn('[BOOTSTRAP] Impossible de vérifier les détails pratiques par défaut :', err.message);
  }
};

module.exports = { ensureExcursionPracticalDetails };
