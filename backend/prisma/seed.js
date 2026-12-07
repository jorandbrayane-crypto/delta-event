const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('--- Nettoyage de la base de données ---');
  await prisma.notification.deleteMany();
  await prisma.avis.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.excursion.deleteMany();
  await prisma.organisateur.deleteMany();
  await prisma.utilisateur.deleteMany();

  const passwordHash = await bcrypt.hash('password123', 10);
  const adminPasswordHash = await bcrypt.hash('delta2026', 10);

  console.log('--- Création des utilisateurs ---');
  // Administrateur principal Delta-Events
  await prisma.utilisateur.create({
    data: {
      nom: 'Events',
      prenom: 'Admin Delta',
      email: 'delta0events@gmail.com',
      mot_de_passe: adminPasswordHash,
      telephone: '+225 00 00 00 00 00',
      role: 'admin',
      statut: 'actif',
      email_verified: true
    }
  });
  // Client 1
  const client1 = await prisma.utilisateur.create({
    data: {
      nom: 'Koffi',
      prenom: 'Jean',
      email: 'jean.koffi@example.com',
      mot_de_passe: passwordHash,
      telephone: '+225 07 00 11 22 33',
      role: 'utilisateur',
      photo: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=300&q=80',
      statut: 'actif',
      email_verified: true
    }
  });

  // Client 2
  const client2 = await prisma.utilisateur.create({
    data: {
      nom: 'Diallo',
      prenom: 'Aminata',
      email: 'aminata.diallo@example.com',
      mot_de_passe: passwordHash,
      telephone: '+225 05 44 55 66 77',
      role: 'utilisateur',
      photo: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=300&q=80',
      statut: 'actif',
      email_verified: true
    }
  });

  // Organisateur 1
  const userOrga1 = await prisma.utilisateur.create({
    data: {
      nom: 'Touré',
      prenom: 'Kouassi',
      email: 'toure@aventure-nature.ci',
      mot_de_passe: passwordHash,
      telephone: '+225 01 22 33 44 55',
      role: 'organisateur',
      photo: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=300&q=80',
      statut: 'actif',
      email_verified: true
    }
  });

  const orga1 = await prisma.organisateur.create({
    data: {
      utilisateur_id: userOrga1.id,
      nom_structure: 'Nature & Découvertes Aventure',
      description: 'Guides professionnels certifiés de montagne et de tourisme d’aventure. Nous organisons des randonnées mémorables et des expéditions au cœur de la faune et de la flore.',
      note_moyenne: 4.8
    }
  });

  // Organisateur 2
  const userOrga2 = await prisma.utilisateur.create({
    data: {
      nom: 'Yao',
      prenom: 'Estelle',
      email: 'estelle@evasion-ivoire.ci',
      mot_de_passe: passwordHash,
      telephone: '+225 07 99 88 77 66',
      role: 'organisateur',
      photo: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=300&q=80',
      statut: 'actif',
      email_verified: true
    }
  });

  const orga2 = await prisma.organisateur.create({
    data: {
      utilisateur_id: userOrga2.id,
      nom_structure: 'Évasion & Patrimoine Tours',
      description: 'Agence passionnée par les sites culturels historiques, les visites guidées architecturales et les pique-niques conviviaux en famille ou entre amis.',
      note_moyenne: 4.9
    }
  });

  console.log('--- Création des excursions ---');
  // Excursion 1
  const exc1 = await prisma.excursion.create({
    data: {
      organisateur_id: orga1.id,
      titre: 'Ascension du Mont Tonkpi & Cascades Sauvages',
      type: 'randonnee',
      description: 'Partez à la conquête du Mont Tonkpi culminant à plus de 1 100 mètres. Découvrez les plantations de caféiers, la brume matinale féerique et la baignade revitalisante dans les cascades naturelles de Man. Guide et collation inclus.',
      lieu: 'Man',
      date_excursion: new Date('2026-12-15T07:30:00Z'),
      heure_debut: '07:30',
      duree_minutes: 360,
      difficulte: 'moyen',
      nb_places_total: 20,
      nb_places_restantes: 16,
      prix: 15000,
      photo: 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=900&q=80',
      point_rendez_vous: 'Entrée principale des Cascades de Man (15 min avant le départ)',
      inclus_transport: true,
      inclus_repas: true,
      inclus_equipement: true,
      autres_inclus: 'Guide de montagne certifié, Eau minérale, Bâtons de marche',
      conditions_annulation: 'Annulation gratuite jusqu’à 24h avant le départ. Au-delà, aucun remboursement sauf report météo.',
      date_limite_annulation: new Date('2026-12-14T07:30:00Z'),
      statut: 'actif'
    }
  });

  // Excursion 2
  const exc2 = await prisma.excursion.create({
    data: {
      organisateur_id: orga2.id,
      titre: 'Visite Historique et Patrimoine Colonial de Grand-Bassam',
      type: 'visite',
      description: 'Plongez dans l’histoire fascinante de l’ancienne capitale coloniale classée au patrimoine mondial de l’UNESCO. Visite du Musée national du costume, des anciennes bâtisses coloniales et balade sur le front de mer.',
      lieu: 'Grand-Bassam',
      date_excursion: new Date('2026-11-30T09:00:00Z'),
      heure_debut: '09:00',
      duree_minutes: 240,
      difficulte: 'facile',
      nb_places_total: 30,
      nb_places_restantes: 26,
      prix: 8000,
      photo: 'https://images.unsplash.com/photo-1518684079-3c830dcef090?auto=format&fit=crop&w=900&q=80',
      point_rendez_vous: 'Parvis du Musée National du Costume, Quartier France',
      inclus_transport: false,
      inclus_repas: false,
      inclus_equipement: false,
      autres_inclus: 'Entrée au musée, Guide historien, Rafraîchissement',
      conditions_annulation: 'Annulation gratuite jusqu’à 48h avant la visite.',
      date_limite_annulation: new Date('2026-11-28T09:00:00Z'),
      statut: 'actif'
    }
  });

  // Excursion 3
  const exc3 = await prisma.excursion.create({
    data: {
      organisateur_id: orga2.id,
      titre: 'Pique-nique Écologique & Balade au Parc National du Banco',
      type: 'picnic',
      description: 'Une journée de détente absolue au cœur du poumon vert de la métropole. Marche douce sous la canopée géante, observation des poissons-chats sacrés et grand pique-nique convivial avec mets locaux.',
      lieu: 'Abidjan',
      date_excursion: new Date('2026-12-05T10:00:00Z'),
      heure_debut: '10:00',
      duree_minutes: 300,
      difficulte: 'facile',
      nb_places_total: 25,
      nb_places_restantes: 22,
      prix: 6000,
      photo: 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=900&q=80',
      point_rendez_vous: 'Portail principal du Parc National du Banco (Parking visiteurs)',
      inclus_transport: false,
      inclus_repas: true,
      inclus_equipement: true,
      autres_inclus: 'Pique-nique local, Nattes & glacières, Guide écologique',
      conditions_annulation: 'Annulation gratuite jusqu’à 24h avant le départ. Report gratuit en cas de forte pluie.',
      date_limite_annulation: new Date('2026-12-04T10:00:00Z'),
      statut: 'actif'
    }
  });

  // Excursion 4
  const exc4 = await prisma.excursion.create({
    data: {
      organisateur_id: orga1.id,
      titre: 'Trek Botanique & Rochers Sacrés de Yamoussoukro',
      type: 'randonnee',
      description: 'Une immersion sportive sur les crêtes rocheuses entourant Yamoussoukro. Vue panoramique à 360 degrés sur la savane arborée, découverte des plantes médicinales traditionnelles et coucher de soleil inoubliable.',
      lieu: 'Yamoussoukro',
      date_excursion: new Date('2026-12-10T08:00:00Z'),
      heure_debut: '08:00',
      duree_minutes: 240,
      difficulte: 'difficile',
      nb_places_total: 15,
      nb_places_restantes: 15,
      prix: 12000,
      photo: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80',
      point_rendez_vous: 'Place Jean-Paul II (départ navette 4×4 à 07h45)',
      inclus_transport: true,
      inclus_repas: true,
      inclus_equipement: true,
      autres_inclus: 'Navette 4×4 A/R, Trousse de secours, Collation énergétique',
      conditions_annulation: 'Annulation gratuite jusqu’à 48h avant le trek. Non remboursable après la date limite.',
      date_limite_annulation: new Date('2026-12-08T08:00:00Z'),
      statut: 'actif'
    }
  });

  // Excursion 5
  const exc5 = await prisma.excursion.create({
    data: {
      organisateur_id: orga2.id,
      titre: 'Escapade Côtière et Pique-nique Sunset à Assinie',
      type: 'picnic',
      description: 'Traversée en pirogue à moteur le long de la lagune Aby jusqu’à l’embouchure entre lagune et océan. Repas de fruits de mer grillés, jeux de plage et ambiance musicale acoustique au coucher du soleil.',
      lieu: 'Assinie',
      date_excursion: new Date('2026-12-20T11:00:00Z'),
      heure_debut: '11:00',
      duree_minutes: 420,
      difficulte: 'facile',
      nb_places_total: 40,
      nb_places_restantes: 40,
      prix: 18000,
      photo: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80',
      point_rendez_vous: 'Embarcadère d’Assinie-Mafia (accueil dès 10h30)',
      inclus_transport: true,
      inclus_repas: true,
      inclus_equipement: true,
      autres_inclus: 'Pirogue motorisée A/R, Grillades fruits de mer, Gilets de sauvetage',
      conditions_annulation: 'Annulation gratuite jusqu’à 48h avant l’embarquement. Remboursement intégral si météo défavorable.',
      date_limite_annulation: new Date('2026-12-18T11:00:00Z'),
      statut: 'actif'
    }
  });

  console.log('--- Création des réservations de démonstration ---');
  // Réservation 1
  const res1 = await prisma.reservation.create({
    data: {
      utilisateur_id: client1.id,
      excursion_id: exc1.id,
      nb_places: 2,
      montant_total: 30000,
      statut: 'confirmée'
    }
  });

  // Réservation 2
  const res2 = await prisma.reservation.create({
    data: {
      utilisateur_id: client2.id,
      excursion_id: exc1.id,
      nb_places: 2,
      montant_total: 30000,
      statut: 'confirmée'
    }
  });

  // Réservation 3
  const res3 = await prisma.reservation.create({
    data: {
      utilisateur_id: client1.id,
      excursion_id: exc2.id,
      nb_places: 4,
      montant_total: 32000,
      statut: 'confirmée'
    }
  });

  // Réservation 4
  const res4 = await prisma.reservation.create({
    data: {
      utilisateur_id: client2.id,
      excursion_id: exc3.id,
      nb_places: 3,
      montant_total: 18000,
      statut: 'confirmée'
    }
  });

  console.log('--- Création des avis de démonstration ---');
  await prisma.avis.create({
    data: {
      utilisateur_id: client1.id,
      organisateur_id: orga1.id,
      excursion_id: exc1.id,
      note: 5,
      commentaire: 'Une expérience extraordinaire ! Le guide Kouassi maîtrise parfaitement le sentier et la faune. La baignade aux cascades était magique.'
    }
  });

  await prisma.avis.create({
    data: {
      utilisateur_id: client2.id,
      organisateur_id: orga1.id,
      excursion_id: exc1.id,
      note: 4,
      commentaire: 'Superbe randonnée, paysages à couper le souffle. Prévoir de très bonnes chaussures de marche car la montée est sportive !'
    }
  });

  await prisma.avis.create({
    data: {
      utilisateur_id: client1.id,
      organisateur_id: orga2.id,
      excursion_id: exc2.id,
      note: 5,
      commentaire: 'Très belle immersion culturelle dans Grand-Bassam. Les explications historiques étaient captivantes pour toute la famille.'
    }
  });

  console.log('--- Création des notifications de démonstration ---');
  await prisma.notification.create({
    data: {
      utilisateur_id: client1.id,
      message: 'Votre réservation pour "Ascension du Mont Tonkpi" a été confirmée avec succès.',
      type: 'confirmation',
      lu: false
    }
  });

  await prisma.notification.create({
    data: {
      utilisateur_id: userOrga1.id,
      message: 'Koffi Jean a réservé 2 places pour votre excursion "Ascension du Mont Tonkpi".',
      type: 'info',
      lu: false
    }
  });

  console.log('--- Données de démonstration insérées avec succès ! ---');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
