const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const {
  generateUniqueExcursionSlug,
  generateUniqueOrganisateurSlug
} = require('../src/utils/slugUtils');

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

  console.log('--- Création des utilisateurs (Libreville - GABON) ---');
  // Administrateur principal Delta-Events
  await prisma.utilisateur.create({
    data: {
      nom: 'Events',
      prenom: 'Admin Delta',
      email: 'delta0events@gmail.com',
      mot_de_passe: adminPasswordHash,
      telephone: '+241 077 00 00 00',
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
      telephone: '+241 077 11 22 33',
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
      telephone: '+241 066 44 55 66',
      role: 'utilisateur',
      photo: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=300&q=80',
      statut: 'actif',
      email_verified: true
    }
  });

  // Organisateur 1
  const userOrga1 = await prisma.utilisateur.create({
    data: {
      nom: 'Ndong',
      prenom: 'Patrick',
      email: 'ndong@gabon-aventure.ga',
      mot_de_passe: passwordHash,
      telephone: '+241 074 22 33 44',
      role: 'organisateur',
      photo: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=300&q=80',
      statut: 'actif',
      email_verified: true
    }
  });

  const orga1 = await prisma.organisateur.create({
    data: {
      utilisateur_id: userOrga1.id,
      slug: await generateUniqueOrganisateurSlug('Nature & Découvertes Aventure', prisma),
      nom_structure: 'Nature & Découvertes Aventure',
      description: 'Guides professionnels certifiés d’écotourisme et d’aventure basés à Libreville. Nous organisons des randonnées mémorables dans les parcs nationaux du Gabon au cœur de la faune et de la flore équatoriale.',
      note_moyenne: 4.8
    }
  });

  // Organisateur 2
  const userOrga2 = await prisma.utilisateur.create({
    data: {
      nom: 'Mba',
      prenom: 'Estelle',
      email: 'mba@evasion-libreville.ga',
      mot_de_passe: passwordHash,
      telephone: '+241 062 99 88 77',
      role: 'organisateur',
      photo: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=300&q=80',
      statut: 'actif',
      email_verified: true
    }
  });

  const orga2 = await prisma.organisateur.create({
    data: {
      utilisateur_id: userOrga2.id,
      slug: await generateUniqueOrganisateurSlug('Évasion & Patrimoine Tours', prisma),
      nom_structure: 'Évasion & Patrimoine Tours',
      description: 'Agence gabonaise passionnée par le patrimoine culturel de Libreville, les escapades côtières vers Pointe-Denis et les pique-niques conviviaux en famille ou entre amis.',
      note_moyenne: 4.9
    }
  });

  console.log('--- Création des excursions (Libreville & GABON) ---');
  // Excursion 1
  const exc1 = await prisma.excursion.create({
    data: {
      organisateur_id: orga1.id,
      slug: await generateUniqueExcursionSlug('Randonnée aux Monts de Cristal & Cascades de Tchimbélé', prisma),
      titre: 'Randonnée aux Monts de Cristal & Cascades de Tchimbélé',
      type: 'randonnee',
      description: 'Partez à la découverte du Parc National des Monts de Cristal, joyau botanique du Gabon. Traversez la forêt équatoriale brumeuse, observez des orchidées rares et profitez d’une pause rafraîchissante près des cascades naturelles de Tchimbélé. Guide certifié et collation inclus.',
      lieu: 'Monts de Cristal (Estuaire)',
      date_excursion: new Date('2026-12-15T07:30:00Z'),
      heure_debut: '07:30',
      duree_minutes: 360,
      difficulte: 'moyen',
      nb_places_total: 20,
      nb_places_restantes: 16,
      prix: 15000,
      photo: 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=900&q=80',
      point_rendez_vous: 'Rond-Point de Nzeng-Ayong, Libreville (départ minibus 4×4 à 07h15)',
      inclus_transport: true,
      inclus_repas: true,
      inclus_equipement: true,
      autres_inclus: 'Guide forestier certifié, Eau minérale, Bâtons de marche',
      conditions_annulation: 'Annulation gratuite jusqu’à 24h avant le départ. Au-delà, aucun remboursement sauf report météo.',
      date_limite_annulation: new Date('2026-12-14T07:30:00Z'),
      statut: 'actif'
    }
  });

  // Excursion 2
  const exc2 = await prisma.excursion.create({
    data: {
      organisateur_id: orga2.id,
      slug: await generateUniqueExcursionSlug('Visite Culturelle & Patrimoine Historique de Libreville', prisma),
      titre: 'Visite Culturelle & Patrimoine Historique de Libreville',
      type: 'visite',
      description: 'Plongez dans l’histoire fascinante de la capitale gabonaise : visite du Musée National des Arts, Rites et Traditions du Gabon, découverte de l’Église Saint-Michel de Nkembo célèbre pour ses colonnes sculptées, et balade commentée sur le Bord de Mer.',
      lieu: 'Libreville',
      date_excursion: new Date('2026-12-18T09:00:00Z'),
      heure_debut: '09:00',
      duree_minutes: 240,
      difficulte: 'facile',
      nb_places_total: 30,
      nb_places_restantes: 26,
      prix: 8000,
      photo: 'https://images.unsplash.com/photo-1518684079-3c830dcef090?auto=format&fit=crop&w=900&q=80',
      point_rendez_vous: 'Parvis du Musée National des Arts et Traditions (Boulevard de l’Indépendance, Libreville)',
      inclus_transport: false,
      inclus_repas: false,
      inclus_equipement: false,
      autres_inclus: 'Entrée au musée, Guide historien, Rafraîchissement',
      conditions_annulation: 'Annulation gratuite jusqu’à 48h avant la visite.',
      date_limite_annulation: new Date('2026-12-16T09:00:00Z'),
      statut: 'actif'
    }
  });

  // Excursion 3
  const exc3 = await prisma.excursion.create({
    data: {
      organisateur_id: orga2.id,
      slug: await generateUniqueExcursionSlug('Pique-nique Écologique & Balade à l’Arboretum Raponda Walker', prisma),
      titre: 'Pique-nique Écologique & Balade à l’Arboretum Raponda Walker',
      type: 'picnic',
      description: 'Une journée de détente absolue au cœur du poumon vert de Libreville, en bordure du Parc National d’Akanda. Marche douce sous les grands okoumés de la forêt de la Mondah et grand pique-nique convivial avec spécialités gabonaises.',
      lieu: 'Cap Estérias (Akanda)',
      date_excursion: new Date('2026-12-19T10:00:00Z'),
      heure_debut: '10:00',
      duree_minutes: 300,
      difficulte: 'facile',
      nb_places_total: 25,
      nb_places_restantes: 22,
      prix: 6000,
      photo: 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=900&q=80',
      point_rendez_vous: 'Entrée principale de l’Arboretum Raponda Walker, route du Cap Estérias (Parking visiteurs)',
      inclus_transport: false,
      inclus_repas: true,
      inclus_equipement: true,
      autres_inclus: 'Pique-nique local, Nattes & glacières, Guide écologique',
      conditions_annulation: 'Annulation gratuite jusqu’à 24h avant le départ. Report gratuit en cas de forte pluie.',
      date_limite_annulation: new Date('2026-12-18T10:00:00Z'),
      statut: 'actif'
    }
  });

  // Excursion 4
  const exc4 = await prisma.excursion.create({
    data: {
      organisateur_id: orga1.id,
      slug: await generateUniqueExcursionSlug('Trek Mangrove & Sentier Côtier du Parc National d’Akanda', prisma),
      titre: 'Trek Mangrove & Sentier Côtier du Parc National d’Akanda',
      type: 'randonnee',
      description: 'Une immersion sportive entre forêt côtière, savanes et mangroves d’Akanda au nord de Libreville. Observation des oiseaux migrateurs, découverte des plantes médicinales traditionnelles gabonaises et panorama exceptionnel sur la baie de la Mondah.',
      lieu: 'Akanda (Libreville)',
      date_excursion: new Date('2026-12-21T08:00:00Z'),
      heure_debut: '08:00',
      duree_minutes: 240,
      difficulte: 'difficile',
      nb_places_total: 15,
      nb_places_restantes: 15,
      prix: 12000,
      photo: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80',
      point_rendez_vous: 'Carrefour de la Sablière, Akanda (départ navette 4×4 à 07h45)',
      inclus_transport: true,
      inclus_repas: true,
      inclus_equipement: true,
      autres_inclus: 'Navette 4×4 A/R depuis Libreville, Trousse de secours, Collation énergétique',
      conditions_annulation: 'Annulation gratuite jusqu’à 48h avant le trek. Non remboursable après la date limite.',
      date_limite_annulation: new Date('2026-12-19T08:00:00Z'),
      statut: 'actif'
    }
  });

  // Excursion 5
  const exc5 = await prisma.excursion.create({
    data: {
      organisateur_id: orga2.id,
      slug: await generateUniqueExcursionSlug('Escapade Côtière & Pique-nique Sunset à Pointe-Denis', prisma),
      titre: 'Escapade Côtière & Pique-nique Sunset à Pointe-Denis',
      type: 'picnic',
      description: 'Traversée en vedette rapide depuis Port-Môle à travers l’estuaire du Komo jusqu’aux plages de sable blanc de Pointe-Denis (Parc National de Pongara). Grillades de poissons frais, jeux de plage et ambiance acoustique au coucher du soleil.',
      lieu: 'Pointe-Denis (Libreville)',
      date_excursion: new Date('2026-12-26T11:00:00Z'),
      heure_debut: '11:00',
      duree_minutes: 420,
      difficulte: 'facile',
      nb_places_total: 40,
      nb_places_restantes: 40,
      prix: 18000,
      photo: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80',
      point_rendez_vous: 'Embarcadère de Port-Môle, Bord de Mer de Libreville (accueil dès 10h30)',
      inclus_transport: true,
      inclus_repas: true,
      inclus_equipement: true,
      autres_inclus: 'Traversée vedette A/R, Grillades fruits de mer, Gilets de sauvetage',
      conditions_annulation: 'Annulation gratuite jusqu’à 48h avant l’embarquement. Remboursement intégral si météo défavorable.',
      date_limite_annulation: new Date('2026-12-24T11:00:00Z'),
      statut: 'actif'
    }
  });

  console.log('--- Création des réservations de démonstration ---');
  await prisma.reservation.create({
    data: {
      utilisateur_id: client1.id,
      excursion_id: exc1.id,
      nb_places: 2,
      montant_total: 30000,
      statut: 'confirmée'
    }
  });

  await prisma.reservation.create({
    data: {
      utilisateur_id: client2.id,
      excursion_id: exc1.id,
      nb_places: 2,
      montant_total: 30000,
      statut: 'confirmée'
    }
  });

  await prisma.reservation.create({
    data: {
      utilisateur_id: client1.id,
      excursion_id: exc2.id,
      nb_places: 4,
      montant_total: 32000,
      statut: 'confirmée'
    }
  });

  await prisma.reservation.create({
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
      commentaire: 'Une expérience extraordinaire ! Le guide Patrick maîtrise parfaitement les sentiers des Monts de Cristal et la faune gabonaise. La pause aux cascades était magique.'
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
      commentaire: 'Très belle immersion culturelle au cœur de Libreville. Les explications historiques au Musée National étaient captivantes pour toute la famille.'
    }
  });

  console.log('--- Création des notifications de démonstration ---');
  await prisma.notification.create({
    data: {
      utilisateur_id: client1.id,
      message: 'Votre réservation pour "Randonnée aux Monts de Cristal & Cascades de Tchimbélé" a été confirmée avec succès.',
      type: 'confirmation',
      lu: false
    }
  });

  await prisma.notification.create({
    data: {
      utilisateur_id: userOrga1.id,
      message: 'Jean Koffi a réservé 2 places pour votre excursion "Randonnée aux Monts de Cristal & Cascades de Tchimbélé".',
      type: 'info',
      lu: false
    }
  });

  console.log('--- Données Libreville - GABON insérées avec succès ! ---');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
