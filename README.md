# 🏕️ Delta-Events — Plateforme de Réservation d'Activités & Excursions de Plein Air

> **Projet de Soutenance — Licence 3 Informatique (L3)**  
> Conforme au Dossier d'Analyse Fonctionnelle, Conception UML & Architecture Full-Stack JavaScript fourni dans le document `Analyse_Fonctionnelle_Application_Excursions_L3.pdf`.  
> **Email officiel :** `delta0events@gmail.com`

---

## 🏛️ Architecture Technique (Full-Stack JS 3-Tiers)

Conformément au point 3 du cahier des charges :

- **Frontend (Client Web SPA) :**
  - **React 18** avec **Vite** (outillage ultra-rapide)
  - **Tailwind CSS** (design responsive, mobile-first, moderne)
  - **React Router v6** (routage avec gardes d'authentification et isolation des rôles)
  - **Lucide React** (icônes modernes)
  - **Axios / API Fetch client** avec injection automatique du token `Bearer JWT`

- **Backend (Serveur API REST Stateless) :**
  - **Node.js (LTS)** & **Express.js**
  - **Prisma ORM** avec transactions atomiques pour la réservation de places
  - **JSON Web Token (JWT)** & **bcryptjs** (sécurité, hachage irréversible avec sel)
  - **Socket.io** (notifications temps réel in-app)
  - **Multer** (gestion des photos de profils et d'excursions)

- **Base de Données :**
  - **SQLite** par défaut (immédiat, zéro installation requise, base pré-remplie `dev.db`)
  - **MySQL / MariaDB ready** : script de migration complet fourni dans `backend/database_mysql_dump.sql`

---

## 📋 Matrice de Conformité des Spécifications (SF-01 à SF-18)

| Spécification | Intitulé Métier | Statut | Détail de l'implémentation |
|---|---|:---:|---|
| **SF-01** | Inscription Utilisateur | ✅ | `POST /api/auth/register/utilisateur`, mot de passe haché bcrypt, notification bienvenue |
| **SF-02** | Inscription Organisateur | ✅ | `POST /api/auth/register/organisateur`, création du compte pro lié à la structure |
| **SF-03** | Connexion / Déconnexion | ✅ | `POST /api/auth/login`, émission token JWT 7j, gestion des rôles |
| **SF-04** | Réinitialisation mot de passe | ✅ | `POST /api/auth/reset-password`, envoi du lien / notification de reset |
| **SF-05** | Modification du profil | ✅ | `PUT /api/auth/profile`, mise à jour nom, tél, photo avatar, mot de passe |
| **SF-06** | Création d'excursion | ✅ | `POST /api/organisateur/excursions`, type, difficulté, prix, lieu, places |
| **SF-07** | Modification d'excursion | ✅ | `PUT /api/organisateur/excursions/:id`, **verrouillé avec 409 si réservations existantes** |
| **SF-08** | Annulation d'excursion | ✅ | `PATCH /api/organisateur/excursions/:id/annuler`, **notification auto des participants** |
| **SF-09** | Tableau de bord Organisateur | ✅ | `GET /api/organisateur/dashboard`, stats (participants, CA total, sorties actives) |
| **SF-10** | Recherche d'excursions | ✅ | `GET /api/excursions/recherche`, filtres combinés type, lieu, date, difficulté |
| **SF-11** | Consultation de fiche | ✅ | `GET /api/excursions/:id`, fiche complète, profil guide, places restantes temps réel |
| **SF-12** | Profil public Organisateur | ✅ | `GET /api/organisateurs/:id`, note moyenne, avis certifiés, sorties proposées |
| **SF-13** | Réservation en temps réel | ✅ | `POST /api/reservations`, **transaction atomique**, décrémentation instantanée |
| **SF-14** | Annulation réservation | ✅ | `PATCH /api/reservations/:id/annuler`, réincrémentation des places, notification |
| **SF-15** | Historique réservations | ✅ | `GET /api/reservations/mes-reservations`, listing client trié par statut |
| **SF-16** | Notation & Avis | ✅ | `POST /api/avis`, réservé aux participants certifiés, recalcul note moyenne orga |
| **SF-17** | Consultation des avis | ✅ | Affichage sur la fiche de l'excursion et sur le profil de l'organisateur |
| **SF-18** | Notifications in-app & cloche | ✅ | Cloche interactive avec badge non-lu, marquage comme lu instantané |

---

## 👥 Comptes de Démonstration (Pour la Soutenance)

Pour présenter rapidement l'application sans taper de formulaire, un bouton **"Démo 1-Clic"** est disponible directement dans la barre de navigation du site :

1. **Compte Client (Utilisateur) :**
   - **Email :** `jean.koffi@example.com`
   - **Mot de passe :** `password123`
   - **Nom :** Jean Koffi (possède déjà des réservations actives et historiques)

2. **Compte Organisateur Pro :**
   - **Email :** `toure@aventure-nature.ci`
   - **Mot de passe :** `password123`
   - **Structure :** *Nature & Découvertes Aventure* (possède des excursions et des inscrits)

---

## 🚀 Démarrage Rapide

### Option 1 : Double-clic Windows
Double-cliquez simplement sur le fichier **`start.bat`** à la racine du projet.

### Option 2 : En ligne de commande
Depuis la racine du projet :
```bash
npm run dev
```

- **Application Web (Frontend) :** [http://localhost:3000](http://localhost:3000)
- **API REST (Backend) :** [http://localhost:5000](http://localhost:5000)

---

## 🧪 Tests Automatisés de l'API

Pour exécuter la suite de tests validant l'ensemble des contrats d'interface :
```bash
cd backend
node test-api.js
```
*(Tous les tests s'exécutent avec des requêtes réelles et affichent les résultats conformes).*

---

## 🗄️ Utilisation avec MySQL (Optionnel)

Si vous souhaitez basculer sur un serveur MySQL local :
1. Importez le fichier SQL `backend/database_mysql_dump.sql` dans votre phpMyAdmin ou client MySQL.
2. Dans `backend/.env`, modifiez la ligne :
   ```env
   DATABASE_URL="mysql://root:mot_de_passe@localhost:3306/excursions_db"
   ```
3. Dans `backend/prisma/schema.prisma`, changez `provider = "sqlite"` par `provider = "mysql"`.
4. Lancez `npx prisma db push` puis `node prisma/seed.js`.
