require('dotenv').config();
const bcrypt = require('bcryptjs');
const prisma = require('../src/prisma');

async function ensureAdmin() {
  const hash = await bcrypt.hash('delta2026', 10);
  const admin = await prisma.utilisateur.upsert({
    where: { email: 'delta0events@gmail.com' },
    update: {
      role: 'admin',
      statut: 'actif',
      email_verified: true,
      mot_de_passe: hash
    },
    create: {
      nom: 'Events',
      prenom: 'Admin Delta',
      email: 'delta0events@gmail.com',
      mot_de_passe: hash,
      telephone: '+225 00 00 00 00 00',
      role: 'admin',
      statut: 'actif',
      email_verified: true
    }
  });

  console.log('✓ Compte Administrateur prêt :', admin.email, '(ID:', admin.id, ', role:', admin.role + ')');
  await prisma.$disconnect();
}

ensureAdmin().catch((err) => {
  console.error(err);
  process.exit(1);
});
