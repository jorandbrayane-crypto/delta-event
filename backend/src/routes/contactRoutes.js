const express = require('express');
const router = express.Router();
const prisma = require('../prisma');
const { sendContactMessageEmail } = require('../services/emailService');
const { sendNotification } = require('../services/notificationService');

// POST /api/contact — Formulaire de contact public Delta-Events
router.post('/', async (req, res) => {
  try {
    const nom = String(req.body?.nom || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const telephone = String(req.body?.telephone || '').trim();
    const sujet = String(req.body?.sujet || '').trim();
    const message = String(req.body?.message || '').trim();

    if (!nom || !email || !sujet || !message) {
      return res.status(400).json({ erreur: 'Veuillez renseigner votre nom, e-mail, sujet et message.' });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ erreur: 'Veuillez saisir une adresse e-mail valide.' });
    }

    if (message.length < 10) {
      return res.status(400).json({ erreur: 'Votre message doit contenir au moins 10 caractères.' });
    }

    // 1. Notifier en temps réel les administrateurs dans l'application (cloche + Socket.io)
    try {
      const admins = await prisma.utilisateur.findMany({
        where: { role: 'admin' },
        select: { id: true }
      });
      const preview = message.length > 110 ? `${message.slice(0, 107)}...` : message;
      await Promise.all(
        admins.map((admin) =>
          sendNotification({
            userId: admin.id,
            message: `[Contact] ${sujet} — ${nom} (${email}) : "${preview}"`,
            type: 'info'
          })
        )
      );
    } catch (notifErr) {
      console.error('Erreur notification admin contact:', notifErr.message);
    }

    // 2. Envoyer l'e-mail vers delta0events@gmail.com via le service résilient
    const mailResult = await sendContactMessageEmail({
      nom,
      email,
      telephone,
      sujet,
      message
    });

    return res.status(200).json({
      message: 'Merci ! Votre message a bien été envoyé à notre équipe à Libreville. Nous vous répondrons très rapidement.',
      emailSent: Boolean(mailResult?.sent),
      emailMode: mailResult?.mode || 'fallback'
    });
  } catch (error) {
    console.error('Erreur POST /api/contact:', error);
    return res.status(500).json({ erreur: 'Impossible d’envoyer votre message pour le moment. Réessayez ou écrivez à delta0events@gmail.com.' });
  }
});

module.exports = router;
