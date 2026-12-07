# CampusConnect

> **Projet scolaire — Projet Transversal EPSI Lille (B1)**  
> Application web de mise en relation entre **étudiants** à la recherche d'un stage ou d'une alternance et **entreprises partenaires / recruteurs**.  
> Le sujet officiel du projet est disponible directement dans ce dépôt : [Support-epsi-lille-2627-b1-support-projet-transversal.pdf](./Support-epsi-lille-2627-b1-support-projet-transversal.pdf).

---

## Stack technique

- **Front-End** : HTML5, CSS3, JavaScript (Vanilla)
- **Back-End** : Node.js, Express (`express-session`, `bcrypt`, `dotenv`)
- **Base de données** : MariaDB / MySQL (`mysql2/promise`)
- **APIs externes** :
  - [API Géo du gouvernement (`geo.api.gouv.fr`)](https://geo.api.gouv.fr/adresse) : autocomplétion des communes françaises, récupération du code INSEE et des coordonnées GPS pour le calcul de distance.
  - **Google Favicons API** : affichage automatique des logos d'entreprises à partir de leur nom de domaine.

---

## Structure du projet

```text
campusconnect/
├── backend/
│   ├── core/
│   │   └── db.js               # Pool de connexion MariaDB (mysql2/promise)
│   ├── .env.example            # Exemple de variables d'environnement
│   ├── package.json
│   └── server.js               # Serveur Express + API REST
├── public/
│   ├── assets/
│   │   ├── css/styles.css      # Design system (mode clair & mode sombre)
│   │   └── js/app.js           # Logique client, filtres, favoris, API Géo
│   ├── index.html              # Landing page
│   ├── connexion.html          # Connexion & popup mot de passe oublié
│   ├── inscription.html        # Inscription Étudiant / Recruteur
│   ├── offres.html             # Liste des offres & filtres multicritères
│   ├── detail-offre.html       # Détail d'une annonce
│   ├── favoris.html            # Offres favorites (vue Étudiant)
│   ├── recruteur-offres.html   # Gestion des offres publiées (vue Recruteur)
│   ├── creer-annonce.html      # Création & édition d'une annonce
│   └── profil.html             # Consultation et modification du profil
├── .gitignore
└── Support-epsi-lille-2627-b1-support-projet-transversal.pdf
```

---

## Prérequis

- **Node.js** (v18+ recommandé) et **npm**
- **MariaDB** ou **MySQL**

---

## Installation & Lancement

### 1. Cloner le dépôt
```bash
git clone https://github.com/b4l0z/campusconnect.git
cd campusconnect
```

### 2. Installer les dépendances Back-End
```bash
cd backend
npm install
```

### 3. Configurer la base de données MariaDB
Créer une base de données `epsi_campusconnect` avec les 7 tables du modèle (`Role`, `Sector`, `Contrat`, `Workplace`, `User_`, `Offres`, `favorise`) et peupler les tables de référence (`Role` : `student`, `recruiter`, `admin` ; `Contrat` : `Alternance`, `Stage` ; `Sector` : les 64 secteurs d'activité).

```sql
CREATE DATABASE IF NOT EXISTS epsi_campusconnect;
USE epsi_campusconnect;

CREATE TABLE Role (
   idRole INT AUTO_INCREMENT,
   type VARCHAR(50) NOT NULL,
   PRIMARY KEY(idRole)
);

CREATE TABLE Sector (
   idSector INT AUTO_INCREMENT,
   name VARCHAR(120) NOT NULL,
   PRIMARY KEY(idSector)
);

CREATE TABLE Contrat (
   idContrat INT AUTO_INCREMENT,
   typeContrat VARCHAR(50) NOT NULL,
   PRIMARY KEY(idContrat)
);

CREATE TABLE Workplace (
   idWorkplace INT AUTO_INCREMENT,
   nom VARCHAR(100) NOT NULL,
   website VARCHAR(255),
   adress VARCHAR(255),
   idSector INT NOT NULL,
   PRIMARY KEY(idWorkplace),
   FOREIGN KEY(idSector) REFERENCES Sector(idSector)
);

CREATE TABLE User_ (
   idUser INT AUTO_INCREMENT,
   familyName VARCHAR(80) NOT NULL,
   firstName VARCHAR(80) NOT NULL,
   email VARCHAR(150) NOT NULL UNIQUE,
   password VARCHAR(255) NOT NULL,
   city VARCHAR(100),
   cityInsee VARCHAR(10),
   cityLat DOUBLE,
   cityLon DOUBLE,
   portfolioLink VARCHAR(255),
   telephone VARCHAR(30),
   fonction VARCHAR(100),
   studyLevel VARCHAR(50),
   idRole INT NOT NULL,
   idSector INT NOT NULL,
   idWorkplace INT NULL DEFAULT NULL,
   PRIMARY KEY(idUser),
   FOREIGN KEY(idRole) REFERENCES Role(idRole),
   FOREIGN KEY(idSector) REFERENCES Sector(idSector),
   FOREIGN KEY(idWorkplace) REFERENCES Workplace(idWorkplace)
);

CREATE TABLE Offres (
   idOffre INT AUTO_INCREMENT,
   job VARCHAR(150) NOT NULL,
   description TEXT NOT NULL,
   city VARCHAR(100) NOT NULL,
   cityInsee VARCHAR(10),
   cityLat DOUBLE,
   cityLon DOUBLE,
   duration VARCHAR(50),
   remuneration VARCHAR(120),
   rythme VARCHAR(100),
   idSector INT NOT NULL,
   idContrat INT NOT NULL,
   idWorkplace INT NOT NULL,
   idUser INT NOT NULL,
   PRIMARY KEY(idOffre),
   FOREIGN KEY(idSector) REFERENCES Sector(idSector),
   FOREIGN KEY(idContrat) REFERENCES Contrat(idContrat),
   FOREIGN KEY(idWorkplace) REFERENCES Workplace(idWorkplace),
   FOREIGN KEY(idUser) REFERENCES User_(idUser)
);

CREATE TABLE favorise (
   idUser INT,
   idOffre INT,
   PRIMARY KEY(idUser, idOffre),
   FOREIGN KEY(idUser) REFERENCES User_(idUser) ON DELETE CASCADE,
   FOREIGN KEY(idOffre) REFERENCES Offres(idOffre) ON DELETE CASCADE
);
```

### 4. Configurer les variables d'environnement
Copier le fichier d'exemple `backend/.env.example` vers `backend/.env` et renseigner vos identifiants :
```bash
cp .env.example .env
```

```env
PORT=3554
DB_HOST=localhost
DB_USER=votre_utilisateur_sql
DB_PASSWORD=votre_mot_de_passe_sql
DB_NAME=epsi_campusconnect
SESSION_SECRET=changez_ce_secret
```

### 5. Démarrer le serveur
```bash
node server.js
```
L'application est accessible sur **`http://localhost:3554`**.

---

## Routes API principales

| Méthode | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/sectors` | Liste des secteurs d'activité |
| `POST` | `/api/createUser` | Inscription Étudiant / Recruteur (mot de passe haché via `bcrypt`) |
| `POST` | `/api/loginUser` | Connexion (cookie de session `HttpOnly`) |
| `GET` | `/api/whoami` | Retourne l'utilisateur actuellement connecté |
| `PUT` | `/api/users/me` | Met à jour le profil de l'utilisateur connecté |
| `GET` | `/api/logoutUser` | Déconnexion et destruction de la session |
| `GET` | `/api/offres` | Liste des offres (`?mine=1` pour les offres du recruteur connecté) |
| `GET` | `/api/offres/:id` | Détail d'une offre |
| `POST` | `/api/offres` | Création d'une offre |
| `PUT` | `/api/offres/:id` | Modification d'une offre (propriétaire ou admin) |
| `DELETE` | `/api/offres/:id` | Suppression d'une offre (propriétaire ou admin) |
| `GET` | `/api/favoris` | Liste des offres favorites de l'utilisateur connecté |
| `POST` | `/api/favoris/:idOffre` | Ajout d'une offre en favori |
| `DELETE` | `/api/favoris/:idOffre` | Retrait d'une offre des favoris |

---

## Fonctionnalités réalisées & périmètre MVP

- **Authentification & Profils** : inscription séparée Étudiant / Recruteur, hachage `bcrypt`, sessions `HttpOnly`, édition complète du profil.
- **CRUD complet des offres** : création (avec rémunération, rythme d'alternance, ville INSEE, favicon), consultation détaillée, modification et suppression avec confirmation.
- **Recherche & Filtres** : recherche par mot-clé, contrat, secteur, et filtrage géographique par commune (code INSEE) + rayon en kilomètres (formule Haversine).
- **Favoris persistants** : sauvegarde en base de données (`favorise`) et compteurs dynamiques.
- **Interface** : responsive, mode clair / mode sombre, popups modales d'erreur et de confirmation.
- **Hors périmètre MVP** : upload serveur des CV/LM (PDF), envoi réel d'e-mails pour la réinitialisation de mot de passe, et interface graphique dédiée au rôle administrateur.
