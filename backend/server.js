require("dotenv").config();
const express = require("express");
const path = require("path");
const bcrypt = require("bcrypt");
const session = require("express-session");
const db = require("./core/db");

const app = express();
const PORT = process.env.PORT || 3554;

app.use(
  session({
    secret: process.env.SESSION_SECRET || "campusconnect_secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      maxAge: 1000 * 60 * 60 * 24,
    },
  }),
);

app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));

app.get("/api/sectors", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM Sector ORDER BY name");
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Impossible de joindre la base de données" });
  }
});

app.post("/api/createUser", async (req, res) => {
  try {
    const data = req.body;
    const [existing] = await db.query("SELECT idUser FROM User_ WHERE email = ?", [data.email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: "Cet email est déjà utilisé" });
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);

    let idWorkplace = null;
    const wpName = data.role === "recruiter" ? data.company : data.school;
    if (wpName) {
      const [wpRows] = await db.query("SELECT idWorkplace FROM Workplace WHERE nom = ? LIMIT 1", [wpName]);
      if (wpRows.length > 0) {
        idWorkplace = wpRows[0].idWorkplace;
      } else {
        const [wpResult] = await db.query(
          "INSERT INTO Workplace (nom, website, adress, idSector) VALUES (?, ?, ?, ?)",
          [wpName, data.website || null, data.city || null, data.sector]
        );
        idWorkplace = wpResult.insertId;
      }
    }

    await db.query(
      `INSERT INTO User_ (familyName, firstName, email, password, city, cityInsee, cityLat, cityLon, portfolioLink, idRole, idSector, idWorkplace, telephone, fonction, studyLevel) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        data.familyName,
        data.firstName,
        data.email,
        hashedPassword,
        data.city,
        data.cityInsee || null,
        data.cityLat || null,
        data.cityLon || null,
        data.portfolio || null,
        data.role === "student" ? 1 : 2,
        data.sector,
        idWorkplace,
        data.phone || null,
        data.jobTitle || null,
        data.level || null,
      ]
    );

    res.status(201).json({ message: "userCreated" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erreur lors de la création du compte" });
  }
});

app.post("/api/loginUser", async (req, res) => {
  try {
    const data = req.body;
    const [userRequest] = await db.query(
      `SELECT u.*, w.nom AS company, w.website, s.name AS sectorName
       FROM User_ u
       LEFT JOIN Workplace w ON u.idWorkplace = w.idWorkplace
       LEFT JOIN Sector s ON u.idSector = s.idSector
       WHERE u.email = ?`,
      [data.email]
    );

    if (userRequest.length !== 1) {
      return res.status(401).json({ error: "Email ou mot de passe incorrect" });
    }

    const userData = userRequest[0];
    const isPasswordValid = await bcrypt.compare(data.password, userData.password);
    if (!isPasswordValid) {
      return res.status(401).json({ error: "Email ou mot de passe incorrect" });
    }

    delete userData.password;
    req.session.user = userData;
    res.status(200).json(userData);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

app.get("/api/whoami", (req, res) => {
  if (req.session.user) res.json(req.session.user);
  else res.status(401).send();
});

app.put("/api/users/me", async (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({ error: "Non connecté" });
    }

    const data = req.body;
    const userId = req.session.user.idUser;
    let idWorkplace = req.session.user.idWorkplace;

    const wpName = req.session.user.idRole === 2 ? data.company : data.school;
    if (wpName) {
      const [wpRows] = await db.query("SELECT idWorkplace FROM Workplace WHERE nom = ? LIMIT 1", [wpName]);
      if (wpRows.length > 0) {
        idWorkplace = wpRows[0].idWorkplace;
        if (data.website) {
          await db.query("UPDATE Workplace SET website = ? WHERE idWorkplace = ?", [data.website, idWorkplace]);
        }
      } else {
        const [wpResult] = await db.query(
          "INSERT INTO Workplace (nom, website, adress, idSector) VALUES (?, ?, ?, ?)",
          [wpName, data.website || null, data.city || null, data.idSector || req.session.user.idSector]
        );
        idWorkplace = wpResult.insertId;
      }
    }

    if (data.password && data.password.trim() !== "") {
      const hashedPassword = await bcrypt.hash(data.password, 10);
      await db.query(
        `UPDATE User_ SET familyName = ?, firstName = ?, email = ?, password = ?, city = ?, cityInsee = ?, cityLat = ?, cityLon = ?, portfolioLink = ?, telephone = ?, fonction = ?, studyLevel = ?, idSector = ?, idWorkplace = ? WHERE idUser = ?`,
        [
          data.familyName,
          data.firstName,
          data.email,
          hashedPassword,
          data.city,
          data.cityInsee || null,
          data.cityLat || null,
          data.cityLon || null,
          data.portfolioLink || null,
          data.telephone || null,
          data.fonction || null,
          data.studyLevel || null,
          data.idSector,
          idWorkplace,
          userId,
        ]
      );
    } else {
      await db.query(
        `UPDATE User_ SET familyName = ?, firstName = ?, email = ?, city = ?, cityInsee = ?, cityLat = ?, cityLon = ?, portfolioLink = ?, telephone = ?, fonction = ?, studyLevel = ?, idSector = ?, idWorkplace = ? WHERE idUser = ?`,
        [
          data.familyName,
          data.firstName,
          data.email,
          data.city,
          data.cityInsee || null,
          data.cityLat || null,
          data.cityLon || null,
          data.portfolioLink || null,
          data.telephone || null,
          data.fonction || null,
          data.studyLevel || null,
          data.idSector,
          idWorkplace,
          userId,
        ]
      );
    }

    const [updatedRows] = await db.query(
      `SELECT u.*, w.nom AS company, w.website, s.name AS sectorName
       FROM User_ u
       LEFT JOIN Workplace w ON u.idWorkplace = w.idWorkplace
       LEFT JOIN Sector s ON u.idSector = s.idSector
       WHERE u.idUser = ?`,
      [userId]
    );

    const updatedUser = updatedRows[0];
    delete updatedUser.password;
    req.session.user = updatedUser;
    res.json(updatedUser);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de la mise à jour du profil" });
  }
});

app.get("/api/logoutUser", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.status(200).send();
  });
});

app.get("/api/offres", async (req, res) => {
  try {
    const currentUserId = req.session.user ? req.session.user.idUser : 0;
    const params = [currentUserId];
    let whereClause = "";
    if (req.query.mine === "1") {
      if (!req.session.user) {
        return res.status(401).json({ error: "Non connecté" });
      }
      whereClause = "WHERE o.idUser = ?";
      params.push(req.session.user.idUser);
    }

    const [rows] = await db.query(
      `SELECT o.idOffre, o.job, o.description, o.city, o.cityInsee, o.cityLat, o.cityLon, o.duration, o.remuneration, o.rythme, o.idSector, o.idContrat, o.idWorkplace, o.idUser,
              c.typeContrat, s.name AS sectorName, w.nom AS entreprise, w.website,
              COUNT(f.idUser) AS likes,
              MAX(CASE WHEN f.idUser = ? THEN 1 ELSE 0 END) AS isFavorite
       FROM Offres o
       JOIN Contrat c ON o.idContrat = c.idContrat
       JOIN Sector s ON o.idSector = s.idSector
       JOIN Workplace w ON o.idWorkplace = w.idWorkplace
       LEFT JOIN favorise f ON o.idOffre = f.idOffre
       ${whereClause}
       GROUP BY o.idOffre
       ORDER BY o.idOffre DESC`,
      params
    );

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Impossible de récupérer les offres" });
  }
});

app.get("/api/offres/:id", async (req, res) => {
  try {
    const currentUserId = req.session.user ? req.session.user.idUser : 0;
    const [rows] = await db.query(
      `SELECT o.idOffre, o.job, o.description, o.city, o.cityInsee, o.cityLat, o.cityLon, o.duration, o.remuneration, o.rythme, o.idSector, o.idContrat, o.idWorkplace, o.idUser,
              c.typeContrat, s.name AS sectorName, w.nom AS entreprise, w.website,
              COUNT(f.idUser) AS likes,
              MAX(CASE WHEN f.idUser = ? THEN 1 ELSE 0 END) AS isFavorite
       FROM Offres o
       JOIN Contrat c ON o.idContrat = c.idContrat
       JOIN Sector s ON o.idSector = s.idSector
       JOIN Workplace w ON o.idWorkplace = w.idWorkplace
       LEFT JOIN favorise f ON o.idOffre = f.idOffre
       WHERE o.idOffre = ?
       GROUP BY o.idOffre`,
      [currentUserId, req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Offre introuvable" });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Impossible de récupérer l'offre" });
  }
});

app.post("/api/offres", async (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({ error: "Connexion requise pour publier une offre" });
    }

    const { job, description, city, cityInsee, cityLat, cityLon, duration, remuneration, rythme, idSector, idContrat, company, website } = req.body;
    if (!job || !description || !city || !idSector || !idContrat || !company) {
      return res.status(400).json({ error: "Champs obligatoires manquants" });
    }

    let idWorkplace;
    const [wpRows] = await db.query("SELECT idWorkplace, website FROM Workplace WHERE nom = ? LIMIT 1", [company]);
    if (wpRows.length > 0) {
      idWorkplace = wpRows[0].idWorkplace;
      if (website && !wpRows[0].website) {
        await db.query("UPDATE Workplace SET website = ? WHERE idWorkplace = ?", [website, idWorkplace]);
      }
    } else {
      const [wpResult] = await db.query(
        "INSERT INTO Workplace (nom, website, adress, idSector) VALUES (?, ?, ?, ?)",
        [company, website || null, city, idSector]
      );
      idWorkplace = wpResult.insertId;
    }

    const [result] = await db.query(
      "INSERT INTO Offres (job, description, city, cityInsee, cityLat, cityLon, duration, remuneration, rythme, idSector, idContrat, idWorkplace, idUser) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        job,
        description,
        city,
        cityInsee || null,
        cityLat || null,
        cityLon || null,
        duration || null,
        remuneration || null,
        rythme || null,
        idSector,
        idContrat,
        idWorkplace,
        req.session.user.idUser,
      ]
    );

    res.status(201).json({ message: "Offre créée", idOffre: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de la création de l'offre" });
  }
});

app.put("/api/offres/:id", async (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({ error: "Non connecté" });
    }

    const [existing] = await db.query("SELECT idUser, idWorkplace FROM Offres WHERE idOffre = ?", [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: "Offre introuvable" });
    }
    if (existing[0].idUser !== req.session.user.idUser && req.session.user.idRole !== 3) {
      return res.status(403).json({ error: "Action non autorisée" });
    }

    const { job, description, city, cityInsee, cityLat, cityLon, duration, remuneration, rythme, idSector, idContrat, company, website } = req.body;
    let idWorkplace = existing[0].idWorkplace;
    if (company) {
      const [wpRows] = await db.query("SELECT idWorkplace FROM Workplace WHERE nom = ? LIMIT 1", [company]);
      if (wpRows.length > 0) {
        idWorkplace = wpRows[0].idWorkplace;
        if (website !== undefined) {
          await db.query("UPDATE Workplace SET website = ? WHERE idWorkplace = ?", [website || null, idWorkplace]);
        }
      } else {
        const [wpResult] = await db.query(
          "INSERT INTO Workplace (nom, website, adress, idSector) VALUES (?, ?, ?, ?)",
          [company, website || null, city, idSector]
        );
        idWorkplace = wpResult.insertId;
      }
    }

    await db.query(
      "UPDATE Offres SET job = ?, description = ?, city = ?, cityInsee = ?, cityLat = ?, cityLon = ?, duration = ?, remuneration = ?, rythme = ?, idSector = ?, idContrat = ?, idWorkplace = ? WHERE idOffre = ?",
      [
        job,
        description,
        city,
        cityInsee || null,
        cityLat || null,
        cityLon || null,
        duration || null,
        remuneration || null,
        rythme || null,
        idSector,
        idContrat,
        idWorkplace,
        req.params.id,
      ]
    );

    res.json({ message: "Offre mise à jour" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de la modification" });
  }
});

app.delete("/api/offres/:id", async (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({ error: "Non connecté" });
    }

    const [existing] = await db.query("SELECT idUser FROM Offres WHERE idOffre = ?", [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: "Offre introuvable" });
    }
    if (existing[0].idUser !== req.session.user.idUser && req.session.user.idRole !== 3) {
      return res.status(403).json({ error: "Action non autorisée" });
    }

    await db.query("DELETE FROM Offres WHERE idOffre = ?", [req.params.id]);
    res.json({ message: "Offre supprimée" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de la suppression" });
  }
});

app.get("/api/favoris", async (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({ error: "Non connecté" });
    }

    const [rows] = await db.query(
      `SELECT o.idOffre, o.job, o.description, o.city, o.cityInsee, o.cityLat, o.cityLon, o.duration, o.remuneration, o.rythme, o.idSector, o.idContrat, o.idWorkplace, o.idUser,
              c.typeContrat, s.name AS sectorName, w.nom AS entreprise, w.website,
              (SELECT COUNT(*) FROM favorise f2 WHERE f2.idOffre = o.idOffre) AS likes,
              1 AS isFavorite
       FROM favorise f
       JOIN Offres o ON f.idOffre = o.idOffre
       JOIN Contrat c ON o.idContrat = c.idContrat
       JOIN Sector s ON o.idSector = s.idSector
       JOIN Workplace w ON o.idWorkplace = w.idWorkplace
       WHERE f.idUser = ?
       ORDER BY o.idOffre DESC`,
      [req.session.user.idUser]
    );

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Impossible de récupérer les favoris" });
  }
});

app.post("/api/favoris/:idOffre", async (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({ error: "Non connecté" });
    }

    await db.query(
      "INSERT IGNORE INTO favorise (idUser, idOffre) VALUES (?, ?)",
      [req.session.user.idUser, req.params.idOffre]
    );
    res.status(201).json({ message: "Ajouté aux favoris" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de l'ajout aux favoris" });
  }
});

app.delete("/api/favoris/:idOffre", async (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({ error: "Non connecté" });
    }

    await db.query(
      "DELETE FROM favorise WHERE idUser = ? AND idOffre = ?",
      [req.session.user.idUser, req.params.idOffre]
    );
    res.json({ message: "Retiré des favoris" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de la suppression du favori" });
  }
});

app.listen(PORT);
