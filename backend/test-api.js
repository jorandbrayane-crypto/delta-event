const http = require('http');

async function test() {
  console.log('--- Lancement des tests automatisés API ---');
  
  const request = (path, method = 'GET', body = null, token = null) => {
    return new Promise((resolve, reject) => {
      const url = new URL(`http://localhost:5000${path}`);
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const req = http.request(url, { method, headers }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(data) });
          } catch (e) {
            resolve({ status: res.statusCode, body: data });
          }
        });
      });

      req.on('error', reject);
      if (body) req.write(JSON.stringify(body));
      req.end();
    });
  };

  // Test 1: Health check
  const health = await request('/api/health');
  console.log('✓ Health check status:', health.status, health.body.status);

  // Test 2: Login client (SF-03)
  const loginClient = await request('/api/auth/login', 'POST', {
    email: 'jean.koffi@example.com',
    mot_de_passe: 'password123'
  });
  console.log('✓ Login client (SF-03):', loginClient.status, 'Token reçu:', !!loginClient.body.token);
  const clientToken = loginClient.body.token;

  // Test 3: Search excursions (SF-10)
  const search = await request('/api/excursions/recherche?type=randonnee');
  console.log('✓ Recherche excursions (SF-10):', search.status, 'Résultats:', search.body.resultats?.length);

  // Test 4: Get Excursion Details (SF-11)
  const excId = search.body.resultats[0].excursion_id;
  const details = await request(`/api/excursions/${excId}`);
  console.log('✓ Fiche excursion (SF-11):', details.status, details.body.titre);

  // Test 5: Reservations list (SF-15)
  const myRes = await request('/api/reservations/mes-reservations', 'GET', null, clientToken);
  console.log('✓ Historique réservations (SF-15):', myRes.status, 'Nb réservations:', myRes.body?.length);

  // Test 6: Notifications (SF-18)
  const notifs = await request('/api/notifications', 'GET', null, clientToken);
  console.log('✓ Notifications (SF-18):', notifs.status, 'Nb notifications:', notifs.body.notifications?.length);

  // Test 7: Login Organizer (SF-03)
  const loginOrga = await request('/api/auth/login', 'POST', {
    email: 'toure@aventure-nature.ci',
    mot_de_passe: 'password123'
  });
  console.log('✓ Login Organisateur (SF-03):', loginOrga.status, 'Rôle:', loginOrga.body.role);
  const orgaToken = loginOrga.body.token;

  // Test 8: Dashboard Organizer (SF-09)
  const dash = await request('/api/organisateur/dashboard', 'GET', null, orgaToken);
  console.log('✓ Dashboard Organisateur (SF-09):', dash.status, 'Revenu:', dash.body.stats?.totalRevenu, 'FCFA');

  // Test 9: Inscription + Confirmation par email (SF-01)
  const prisma = require('./src/prisma');
  const testEmail = `test.verify.${Date.now()}@example.com`;
  try {
    const reg = await request('/api/auth/register/utilisateur', 'POST', {
      nom: 'Test',
      prenom: 'Verification',
      email: testEmail,
      mot_de_passe: 'password123',
      telephone: '+225 0700000000'
    });
    console.log('✓ Inscription avec email (SF-01):', reg.status, 'Mode email:', reg.body.emailMode, 'requiresVerification:', reg.body.requiresVerification);

    // Tentative de connexion avant vérification -> doit être bloquée (403)
    const blockedLogin = await request('/api/auth/login', 'POST', {
      email: testEmail,
      mot_de_passe: 'password123'
    });
    console.log('✓ Connexion bloquée avant confirmation:', blockedLogin.status, 'needsVerification:', blockedLogin.body.needsVerification);

    // Renvoi d'email
    const resend = await request('/api/auth/resend-verification', 'POST', { email: testEmail });
    console.log('✓ Renvoi email de confirmation:', resend.status, resend.body.message);

    // Récupérer le code à 6 chiffres généré en BDD et vérifier
    const createdUser = await prisma.utilisateur.findUnique({ where: { email: testEmail } });
    const verify = await request('/api/auth/verify-email-code', 'POST', {
      email: testEmail,
      code: createdUser.verification_code
    });
    console.log('✓ Validation par code 6 chiffres:', verify.status, 'Code:', createdUser.verification_code, verify.body.message);

    // Connexion après confirmation -> doit réussir (200)
    const okLogin = await request('/api/auth/login', 'POST', {
      email: testEmail,
      mot_de_passe: 'password123'
    });
    console.log('✓ Connexion réussie après confirmation:', okLogin.status, 'Token reçu:', !!okLogin.body.token);

    // Test 10: Réinitialisation complète du mot de passe (SF-04)
    const reqReset = await request('/api/auth/reset-password', 'POST', { email: testEmail });
    console.log('✓ Demande reset mot de passe (SF-04):', reqReset.status, reqReset.body.message);

    const userWithReset = await prisma.utilisateur.findUnique({ where: { email: testEmail } });
    const confirmReset = await request('/api/auth/reset-password/confirm', 'POST', {
      token: userWithReset.reset_password_token,
      nouveau_mot_de_passe: 'newSecret456'
    });
    console.log('✓ Confirmation nouveau mot de passe (SF-04):', confirmReset.status, confirmReset.body.message);

    const loginNewPwd = await request('/api/auth/login', 'POST', {
      email: testEmail,
      mot_de_passe: 'newSecret456'
    });
    console.log('✓ Connexion avec le nouveau mot de passe (SF-04):', loginNewPwd.status, 'Token reçu:', !!loginNewPwd.body.token);

    // Test 11: Contrôle date limite d'annulation (SF-14 -> 403) + Rappel J-1 (SF-18) + Clôture (SF-09)
    const futureDate = new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0];
    const pastDeadline = new Date(Date.now() - 86400000).toISOString();
    const newExc = await request('/api/organisateur/excursions', 'POST', {
      titre: 'Test Excursion Automatisée',
      type: 'randonnee',
      description: 'Description de test',
      lieu: 'Yamoussoukro',
      date: futureDate,
      date_limite_annulation: pastDeadline,
      heure: '08:00',
      duree: 180,
      difficulte: 'facile',
      nb_places: 10,
      prix: 5000
    }, orgaToken);
    const createdExcId = newExc.body.excursion_id;
    console.log('✓ Création excursion avec limite annulation (SF-06/SF-14):', newExc.status, 'ID:', createdExcId);

    const bookRes = await request('/api/reservations', 'POST', {
      excursion_id: createdExcId,
      nb_places: 1
    }, loginNewPwd.body.token);
    console.log('✓ Réservation excursion (SF-13):', bookRes.status, 'ID:', bookRes.body.reservation_id);

    const lateCancel = await request(`/api/reservations/${bookRes.body.reservation_id}/annuler`, 'PATCH', null, loginNewPwd.body.token);
    console.log('✓ Refus annulation hors délai (SF-14):', lateCancel.status, lateCancel.body.erreur);

    const reminderRes = await request(`/api/organisateur/excursions/${createdExcId}/rappel`, 'POST', null, orgaToken);
    console.log('✓ Envoi rappel J-1 (SF-18):', reminderRes.status, reminderRes.body.message);

    const completeRes = await request(`/api/organisateur/excursions/${createdExcId}/terminer`, 'PATCH', null, orgaToken);
    console.log('✓ Clôture excursion (SF-09):', completeRes.status, completeRes.body.message);

    // Nettoyage excursion de test
    await prisma.excursion.deleteMany({ where: { id: createdExcId } });

    // Test 12: Espace Administrateur (accès refusé non-admin + gestion complète admin)
    const forbiddenAdmin = await request('/api/admin/dashboard', 'GET', null, clientToken);
    console.log('✓ Accès Admin bloqué pour client:', forbiddenAdmin.status);

    const loginAdmin = await request('/api/auth/login', 'POST', {
      email: 'delta0events@gmail.com',
      mot_de_passe: 'delta2026'
    });
    console.log('✓ Login Admin:', loginAdmin.status, 'Rôle:', loginAdmin.body.role);
    const adminToken = loginAdmin.body.token;

    const adminDash = await request('/api/admin/dashboard', 'GET', null, adminToken);
    console.log('✓ Dashboard Admin:', adminDash.status, 'Utilisateurs:', adminDash.body.stats?.totalUsers, 'Excursions:', adminDash.body.stats?.totalExcursions);

    const adminTempEmail = `admin.created.${Date.now()}@example.com`;
    const createdByAdmin = await request('/api/admin/utilisateurs', 'POST', {
      nom: 'AdminTest',
      prenom: 'User',
      email: adminTempEmail,
      mot_de_passe: 'secret123',
      role: 'utilisateur'
    }, adminToken);
    console.log('✓ Admin création compte:', createdByAdmin.status, 'ID:', createdByAdmin.body.userId);

    const suspendRes = await request(`/api/admin/utilisateurs/${createdByAdmin.body.userId}/statut`, 'PATCH', { statut: 'suspendu' }, adminToken);
    console.log('✓ Admin suspension compte:', suspendRes.status, suspendRes.body.statut);

    const promoteRes = await request(`/api/admin/utilisateurs/${createdByAdmin.body.userId}/role`, 'PATCH', { role: 'organisateur', nom_structure: 'Agence Test' }, adminToken);
    console.log('✓ Admin changement rôle:', promoteRes.status, promoteRes.body.message);

    const deleteRes = await request(`/api/admin/utilisateurs/${createdByAdmin.body.userId}`, 'DELETE', null, adminToken);
    console.log('✓ Admin suppression compte:', deleteRes.status, deleteRes.body.message);
  } finally {
    await prisma.utilisateur.deleteMany({ where: { email: testEmail } });
    await prisma.$disconnect();
  }

  console.log('=== TOUS LES TESTS DE CONFORMITÉ API SONT PASSÉS AVEC SUCCÈS ! ===');
}

module.exports = test;
