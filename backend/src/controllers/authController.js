const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../prisma');
const { JWT_SECRET } = require('../middlewares/auth');
const { sendNotification } = require('../services/notificationService');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../services/emailService');
const { generateUniqueOrganisateurSlug } = require('../utils/slugUtils');

const generateVerificationToken = () => {
  const token = crypto.randomBytes(32).toString('hex');
  const code = String(crypto.randomInt(100000, 999999));
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // Valide 24 heures
  return { token, code, expires };
};

// SF-01: Inscription Utilisateur (avec confirmation par email)
const registerUtilisateur = async (req, res) => {
  try {
    const { nom, prenom, email, mot_de_passe, telephone } = req.body;

    if (!nom || !prenom || !email || !mot_de_passe) {
      return res.status(400).json({ erreur: 'Tous les champs obligatoires doivent être renseignés.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await prisma.utilisateur.findUnique({ where: { email: normalizedEmail } });
    if (existingUser) {
      return res.status(400).json({ erreur: 'Email déjà utilisé' });
    }

    const hashedPassword = await bcrypt.hash(mot_de_passe, 10);
    const { token: verificationToken, code: verificationCode, expires: verificationExpires } = generateVerificationToken();

    const user = await prisma.utilisateur.create({
      data: {
        nom: nom.trim(),
        prenom: prenom.trim(),
        email: normalizedEmail,
        mot_de_passe: hashedPassword,
        telephone: telephone || '',
        role: 'utilisateur',
        statut: 'actif',
        email_verified: false,
        verification_token: verificationToken,
        verification_code: verificationCode,
        verification_token_expires: verificationExpires
      }
    });

    await sendNotification({
      userId: user.id,
      message: `Bienvenue ${prenom} ! Veuillez confirmer votre adresse email pour activer votre compte.`,
      type: 'info'
    });

    const mailResult = await sendVerificationEmail({
      to: user.email,
      prenom: user.prenom,
      nom: user.nom,
      token: verificationToken,
      code: verificationCode,
      role: 'utilisateur',
      frontendUrl: req.headers.origin || null
    });

    const emailActuallySent = Boolean(mailResult.sent);
    return res.status(201).json({
      message: emailActuallySent
        ? 'Compte créé avec succès. Vérifiez votre email pour activer votre compte.'
        : 'Compte créé avec succès. L’envoi d’email est temporairement indisponible : utilisez le code ou le bouton ci-dessous pour activer votre compte immédiatement.',
      userId: user.id,
      requiresVerification: true,
      emailSent: emailActuallySent,
      emailMode: mailResult.mode,
      ...(!emailActuallySent || !['smtp', 'brevo', 'webhook'].includes(mailResult.mode) ? {
        previewUrl: mailResult.previewUrl,
        verificationUrl: mailResult.verificationUrl,
        verificationCode: !emailActuallySent || mailResult.mode === 'fallback' ? verificationCode : undefined
      } : {})
    });
  } catch (error) {
    console.error('Erreur registerUtilisateur:', error);
    return res.status(500).json({ erreur: 'Erreur serveur lors de l’inscription' });
  }
};

// SF-02: Inscription Organisateur (avec confirmation par email)
const registerOrganisateur = async (req, res) => {
  try {
    const { nom, prenom, email, mot_de_passe, nom_structure, telephone, description } = req.body;

    if (!nom || !prenom || !email || !mot_de_passe || !nom_structure) {
      return res.status(400).json({ erreur: 'Les champs nom, prénom, email, mot de passe et nom de structure sont requis.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await prisma.utilisateur.findUnique({ where: { email: normalizedEmail } });
    if (existingUser) {
      return res.status(400).json({ erreur: 'Email déjà utilisé' });
    }

    const hashedPassword = await bcrypt.hash(mot_de_passe, 10);
    const { token: verificationToken, code: verificationCode, expires: verificationExpires } = generateVerificationToken();

    // Create user and linked organisateur profile in transaction
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.utilisateur.create({
        data: {
          nom: nom.trim(),
          prenom: prenom.trim(),
          email: normalizedEmail,
          mot_de_passe: hashedPassword,
          telephone: telephone || '',
          role: 'organisateur',
          statut: 'actif',
          email_verified: false,
          verification_token: verificationToken,
          verification_code: verificationCode,
          verification_token_expires: verificationExpires
        }
      });

      const organisateurSlug = await generateUniqueOrganisateurSlug(nom_structure.trim(), tx);
      const organisateur = await tx.organisateur.create({
        data: {
          utilisateur_id: user.id,
          slug: organisateurSlug,
          nom_structure: nom_structure.trim(),
          description: description || '',
          note_moyenne: 5.0
        }
      });

      return { user, organisateur };
    });

    await sendNotification({
      userId: result.user.id,
      message: `Bienvenue ! Confirmez votre adresse email pour activer votre compte Organisateur (${nom_structure}).`,
      type: 'info'
    });

    const mailResult = await sendVerificationEmail({
      to: result.user.email,
      prenom: result.user.prenom,
      nom: result.user.nom,
      token: verificationToken,
      code: verificationCode,
      role: 'organisateur',
      frontendUrl: req.headers.origin || null
    });

    const emailActuallySent = Boolean(mailResult.sent);
    return res.status(201).json({
      message: emailActuallySent
        ? 'Compte organisateur créé avec succès. Vérifiez votre email pour l’activer.'
        : 'Compte organisateur créé avec succès. L’envoi d’email est temporairement indisponible : utilisez le code ou le bouton ci-dessous pour activer votre compte immédiatement.',
      organisateurId: result.organisateur.id,
      userId: result.user.id,
      requiresVerification: true,
      emailSent: emailActuallySent,
      emailMode: mailResult.mode,
      ...(!emailActuallySent || !['smtp', 'brevo', 'webhook'].includes(mailResult.mode) ? {
        previewUrl: mailResult.previewUrl,
        verificationUrl: mailResult.verificationUrl,
        verificationCode: !emailActuallySent || mailResult.mode === 'fallback' ? verificationCode : undefined
      } : {})
    });
  } catch (error) {
    console.error('Erreur registerOrganisateur:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la création du compte organisateur' });
  }
};

// Confirmation de l'adresse email via token
const verifyEmail = async (req, res) => {
  try {
    const token = req.params.token || req.query.token;

    if (!token) {
      return res.status(400).json({ erreur: 'Jeton de confirmation manquant.' });
    }

    const user = await prisma.utilisateur.findFirst({
      where: { verification_token: token }
    });

    if (!user) {
      return res.status(400).json({ erreur: 'Lien de confirmation invalide ou déjà utilisé.' });
    }

    if (user.verification_token_expires && new Date(user.verification_token_expires) < new Date()) {
      return res.status(400).json({
        erreur: 'Ce lien de confirmation a expiré. Veuillez demander un nouvel email de confirmation.',
        expired: true,
        email: user.email
      });
    }

    await prisma.utilisateur.update({
      where: { id: user.id },
      data: {
        email_verified: true,
        verification_token: null,
        verification_code: null,
        verification_token_expires: null
      }
    });

    await sendNotification({
      userId: user.id,
      message: 'Votre adresse email a été confirmée avec succès ! Votre compte est pleinement actif.',
      type: 'confirmation'
    });

    return res.status(200).json({
      message: 'Votre adresse email a été confirmée avec succès ! Vous pouvez maintenant vous connecter.',
      email: user.email
    });
  } catch (error) {
    console.error('Erreur verifyEmail:', error);
    return res.status(500).json({ erreur: 'Erreur serveur lors de la vérification de l’email.' });
  }
};

// Confirmation de l'adresse email via code à 6 chiffres (fonctionne même depuis un téléphone)
const verifyEmailCode = async (req, res) => {
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      return res.status(400).json({ erreur: 'Veuillez renseigner votre email et le code à 6 chiffres.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const cleanedCode = String(code).replace(/\D+/g, '');

    const user = await prisma.utilisateur.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      return res.status(404).json({ erreur: 'Aucun compte trouvé pour cette adresse email.' });
    }

    if (user.email_verified) {
      return res.status(200).json({
        message: 'Votre adresse email est déjà confirmée ! Vous pouvez vous connecter.',
        email: user.email
      });
    }

    if (!user.verification_code || user.verification_code !== cleanedCode) {
      return res.status(400).json({ erreur: 'Code de confirmation invalide. Vérifiez les 6 chiffres reçus par email.' });
    }

    if (user.verification_token_expires && new Date(user.verification_token_expires) < new Date()) {
      return res.status(400).json({
        erreur: 'Ce code de confirmation a expiré. Cliquez sur "Renvoyer l’email" pour en recevoir un nouveau.',
        expired: true
      });
    }

    await prisma.utilisateur.update({
      where: { id: user.id },
      data: {
        email_verified: true,
        verification_token: null,
        verification_code: null,
        verification_token_expires: null
      }
    });

    await sendNotification({
      userId: user.id,
      message: 'Votre adresse email a été confirmée avec succès ! Votre compte est pleinement actif.',
      type: 'confirmation'
    });

    return res.status(200).json({
      message: 'Votre adresse email a été confirmée avec succès ! Vous pouvez maintenant vous connecter.',
      email: user.email
    });
  } catch (error) {
    console.error('Erreur verifyEmailCode:', error);
    return res.status(500).json({ erreur: 'Erreur serveur lors de la vérification du code.' });
  }
};

// Renvoi de l'email de confirmation
const resendVerificationEmail = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ erreur: 'Adresse email requise.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await prisma.utilisateur.findUnique({ where: { email: normalizedEmail } });

    if (!user) {
      return res.status(404).json({ erreur: 'Aucun compte n’est associé à cette adresse email.' });
    }

    if (user.email_verified) {
      return res.status(400).json({ erreur: 'Cette adresse email est déjà confirmée. Vous pouvez vous connecter.' });
    }

    // Conserve le code/jeton existant s'il est encore valide (évite d'invalider un 1er e-mail déjà reçu)
    const now = Date.now();
    const hasValidExisting =
      Boolean(user.verification_code && user.verification_token) &&
      user.verification_token_expires &&
      new Date(user.verification_token_expires).getTime() > now + 10 * 60 * 1000;

    let verificationToken = user.verification_token;
    let verificationCode = user.verification_code;
    const verificationExpires = new Date(now + 24 * 60 * 60 * 1000);

    if (!hasValidExisting) {
      const fresh = generateVerificationToken();
      verificationToken = fresh.token;
      verificationCode = fresh.code;
    }

    await prisma.utilisateur.update({
      where: { id: user.id },
      data: {
        verification_token: verificationToken,
        verification_code: verificationCode,
        verification_token_expires: verificationExpires
      }
    });

    const mailResult = await sendVerificationEmail({
      to: user.email,
      prenom: user.prenom,
      nom: user.nom,
      token: verificationToken,
      code: verificationCode,
      role: user.role,
      frontendUrl: req.headers.origin || null
    });

    const emailActuallySent = Boolean(mailResult.sent);
    return res.status(200).json({
      message: emailActuallySent
        ? 'Un email de confirmation contenant votre code à 6 chiffres vient d’être envoyé (pensez à vérifier vos Spams / Promotions).'
        : 'L’envoi d’email est temporairement indisponible. Utilisez le code de validation directe ci-dessous pour activer votre compte immédiatement.',
      emailSent: emailActuallySent,
      emailMode: mailResult.mode,
      emailError: mailResult.error || null,
      ...(!emailActuallySent || !['smtp', 'brevo', 'webhook'].includes(mailResult.mode) ? {
        previewUrl: mailResult.previewUrl,
        verificationUrl: mailResult.verificationUrl,
        verificationCode: !emailActuallySent || mailResult.mode === 'fallback' ? verificationCode : undefined
      } : {})
    });
  } catch (error) {
    console.error('Erreur resendVerificationEmail:', error);
    return res.status(500).json({ erreur: 'Erreur lors du renvoi de l’email de confirmation.' });
  }
};

// SF-03: Connexion
const login = async (req, res) => {
  try {
    const { email, mot_de_passe } = req.body;

    if (!email || !mot_de_passe) {
      return res.status(400).json({ erreur: 'Veuillez saisir votre email et votre mot de passe' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await prisma.utilisateur.findUnique({
      where: { email: normalizedEmail },
      include: { organisateur: true }
    });

    if (!user) {
      return res.status(401).json({ erreur: 'Identifiants incorrects' });
    }

    const isMatch = await bcrypt.compare(mot_de_passe, user.mot_de_passe);
    if (!isMatch) {
      return res.status(401).json({ erreur: 'Identifiants incorrects' });
    }

    if (user.statut === 'suspendu') {
      return res.status(403).json({ erreur: 'Votre compte est actuellement suspendu. Contactez le support.' });
    }

    if (!user.email_verified) {
      return res.status(403).json({
        erreur: 'Veuillez confirmer votre adresse email avant de vous connecter.',
        needsVerification: true,
        email: user.email
      });
    }

    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.role
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.status(200).json({
      token,
      role: user.role,
      user: {
        id: user.id,
        nom: user.nom,
        prenom: user.prenom,
        email: user.email,
        telephone: user.telephone,
        photo: user.photo,
        role: user.role,
        email_verified: user.email_verified,
        organisateur: user.organisateur
      }
    });
  } catch (error) {
    console.error('Erreur login:', error);
    return res.status(500).json({ erreur: 'Erreur serveur lors de la connexion' });
  }
};

// SF-04: Demande de réinitialisation du mot de passe (envoi d'un lien temporaire par email)
const resetPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ erreur: 'Email requis' });
    }

    const user = await prisma.utilisateur.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!user) {
      return res.status(200).json({ message: 'Si cette adresse existe, un lien de réinitialisation a été envoyé.' });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // Valide 1 heure

    await prisma.utilisateur.update({
      where: { id: user.id },
      data: {
        reset_password_token: resetToken,
        reset_password_expires: resetExpires
      }
    });

    await sendNotification({
      userId: user.id,
      message: 'Une demande de réinitialisation de mot de passe a été initiée pour votre compte.',
      type: 'info'
    });

    const mailResult = await sendPasswordResetEmail({
      to: user.email,
      prenom: user.prenom,
      nom: user.nom,
      token: resetToken,
      frontendUrl: req.headers.origin || null
    });

    return res.status(200).json({
      message: 'Un lien de réinitialisation a été envoyé sur votre email (valable 1 heure).',
      emailMode: mailResult.mode,
      ...(!['smtp', 'brevo', 'webhook'].includes(mailResult.mode) ? {
        previewUrl: mailResult.previewUrl,
        resetUrl: mailResult.resetUrl
      } : {})
    });
  } catch (error) {
    console.error('Erreur resetPassword:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la réinitialisation' });
  }
};

// SF-04: Confirmation de la réinitialisation avec nouveau mot de passe
const confirmResetPassword = async (req, res) => {
  try {
    const { token, nouveau_mot_de_passe } = req.body;

    if (!token || !nouveau_mot_de_passe) {
      return res.status(400).json({ erreur: 'Jeton et nouveau mot de passe requis.' });
    }

    if (nouveau_mot_de_passe.length < 6) {
      return res.status(400).json({ erreur: 'Le mot de passe doit contenir au moins 6 caractères.' });
    }

    const user = await prisma.utilisateur.findFirst({
      where: { reset_password_token: token }
    });

    if (!user) {
      return res.status(400).json({ erreur: 'Lien de réinitialisation invalide ou déjà utilisé.' });
    }

    if (user.reset_password_expires && new Date(user.reset_password_expires) < new Date()) {
      return res.status(400).json({ erreur: 'Ce lien de réinitialisation a expiré. Veuillez en demander un nouveau.' });
    }

    const hashedPassword = await bcrypt.hash(nouveau_mot_de_passe, 10);

    await prisma.utilisateur.update({
      where: { id: user.id },
      data: {
        mot_de_passe: hashedPassword,
        reset_password_token: null,
        reset_password_expires: null
      }
    });

    await sendNotification({
      userId: user.id,
      message: 'Votre mot de passe a été modifié avec succès.',
      type: 'confirmation'
    });

    return res.status(200).json({
      message: 'Votre mot de passe a été réinitialisé avec succès. Vous pouvez maintenant vous connecter.'
    });
  } catch (error) {
    console.error('Erreur confirmResetPassword:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la mise à jour du mot de passe.' });
  }
};

// SF-05: Récupération du profil
const getProfile = async (req, res) => {
  try {
    const user = await prisma.utilisateur.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        nom: true,
        prenom: true,
        email: true,
        telephone: true,
        photo: true,
        role: true,
        statut: true,
        email_verified: true,
        created_at: true,
        organisateur: true
      }
    });

    return res.status(200).json(user);
  } catch (error) {
    console.error('Erreur getProfile:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la récupération du profil' });
  }
};

// SF-05: Modification du profil
const updateProfile = async (req, res) => {
  try {
    const { nom, prenom, telephone, mot_de_passe, nom_structure, description } = req.body;
    const updateData = {};

    if (nom) updateData.nom = nom;
    if (prenom) updateData.prenom = prenom;
    if (telephone !== undefined) updateData.telephone = telephone;

    if (mot_de_passe && mot_de_passe.trim() !== '') {
      updateData.mot_de_passe = await bcrypt.hash(mot_de_passe, 10);
    }

    if (req.file) {
      updateData.photo = `/uploads/${req.file.filename}`;
    }

    const updatedUser = await prisma.utilisateur.update({
      where: { id: req.user.id },
      data: updateData,
      include: { organisateur: true }
    });

    if (req.user.role === 'organisateur' && (nom_structure || description)) {
      await prisma.organisateur.update({
        where: { utilisateur_id: req.user.id },
        data: {
          ...(nom_structure ? { nom_structure } : {}),
          ...(description !== undefined ? { description } : {})
        }
      });
    }

    return res.status(200).json({
      message: 'Profil mis à jour avec succès.',
      user: {
        id: updatedUser.id,
        nom: updatedUser.nom,
        prenom: updatedUser.prenom,
        email: updatedUser.email,
        telephone: updatedUser.telephone,
        photo: updatedUser.photo,
        role: updatedUser.role,
        email_verified: updatedUser.email_verified,
        organisateur: updatedUser.organisateur
      }
    });
  } catch (error) {
    console.error('Erreur updateProfile:', error);
    return res.status(500).json({ erreur: 'Erreur lors de la mise à jour du profil' });
  }
};

module.exports = {
  registerUtilisateur,
  registerOrganisateur,
  verifyEmail,
  verifyEmailCode,
  resendVerificationEmail,
  login,
  resetPassword,
  confirmResetPassword,
  getProfile,
  updateProfile
};
