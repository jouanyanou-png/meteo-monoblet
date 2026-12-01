// Page Musiques : la liste des musiques YouTube préférées, gardée en ligne dans musiques.json (dépôt GitHub).
// Réglage sur Vercel (jamais dans le code) : GITHUB_TOKEN, une clé qui peut écrire dans le dépôt.
//   GET                               -> { musiques: [...] }
//   POST { action:"ajouter", lien, dossier } -> ajoute (titre trouvé tout seul)
//   POST { action:"deplacer", id, dossier }  -> change de dossier
//   POST { action:"retirer", id }     -> retire
//   POST { action:"remettre", musique, position } -> annule un retrait
const DEPOT = "jouanyanou-png/meteo-monoblet";
const FICHIER = "musiques.json";
const API = `https://api.github.com/repos/${DEPOT}/contents/${FICHIER}`;
const entetes = () => ({
  Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
  Accept: "application/vnd.github+json",
  "User-Agent": "tableau-de-bord-maison",
});

// Trouve l'identifiant de la vidéo dans tous les genres de liens YouTube
export function idYoutube(lien) {
  const s = String(lien || "").trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  let u;
  try { u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s); } catch { return null; }
  const hote = u.hostname.replace(/^(www|m|music)\./, "");
  let id = null;
  if (hote === "youtu.be") id = u.pathname.slice(1, 12);
  else if (hote === "youtube.com" || hote === "youtube-nocookie.com") {
    id = u.searchParams.get("v");
    if (!id) { const m = u.pathname.match(/\/(?:shorts|embed|live|v)\/([\w-]{11})/); if (m) id = m[1]; }
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

async function lire() {
  const r = await fetch(API + "?t=" + Date.now(), { headers: entetes(), cache: "no-store" });
  if (r.status === 404) return { liste: [], sha: null };
  if (!r.ok) throw new Error("lecture " + r.status);
  const d = await r.json();
  return { liste: JSON.parse(Buffer.from(d.content, "base64").toString("utf8")), sha: d.sha };
}

async function ecrire(liste, sha, message) {
  const corps = { message, content: Buffer.from(JSON.stringify(liste, null, 1) + "\n", "utf8").toString("base64") };
  if (sha) corps.sha = sha;
  const r = await fetch(API, { method: "PUT", headers: { ...entetes(), "Content-Type": "application/json" }, body: JSON.stringify(corps) });
  if (r.status === 409 || r.status === 422) return false; // quelqu'un a écrit en même temps : on recommence
  if (!r.ok) throw new Error("écriture " + r.status);
  return true;
}

// Lire, changer, écrire ; recommence si le fichier a bougé entre-temps
async function changer(fn, message) {
  for (let essai = 0; essai < 4; essai++) {
    const { liste, sha } = await lire();
    const resultat = fn(liste);
    if (resultat === null) return liste;
    if (await ecrire(resultat, sha, message)) return resultat;
  }
  throw new Error("conflit");
}

async function titreDe(id) {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`);
    if (!r.ok) return null;
    const d = await r.json();
    return { titre: String(d.title || "").slice(0, 200), auteur: String(d.author_name || "").slice(0, 100) };
  } catch { return null; }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.GITHUB_TOKEN) return res.status(503).json({ erreur: "La liste n'est pas encore branchée." });
  try {
    if (req.method === "GET") return res.status(200).json({ musiques: (await lire()).liste });
    if (req.method !== "POST") return res.status(405).json({ erreur: "Méthode non acceptée." });

    const { action, lien, id, musique, position } = req.body || {};
    const dossier = String((req.body || {}).dossier || "Musique").trim().slice(0, 40) || "Musique";

    if (action === "ajouter") {
      const vid = idYoutube(lien);
      if (!vid) return res.status(400).json({ erreur: "Ce n'est pas un lien YouTube. Copie le lien de la vidéo puis colle-le ici." });
      const infos = await titreDe(vid);
      if (!infos) return res.status(400).json({ erreur: "Cette vidéo YouTube est introuvable ou privée." });
      let deja = false;
      const liste = await changer((L) => {
        if (L.some((m) => m.id === vid)) { deja = true; return null; }
        return [{ id: vid, titre: infos.titre, auteur: infos.auteur, dossier, ajout: new Date().toISOString() }, ...L].slice(0, 500);
      }, "Musiques : ajout");
      return res.status(200).json({ musiques: liste, deja, ajoutee: vid });
    }

    if (action === "deplacer") {
      const liste = await changer((L) => (L.some((m) => m.id === id) ? L.map((m) => (m.id === id ? { ...m, dossier } : m)) : null), "Musiques : dossier");
      return res.status(200).json({ musiques: liste });
    }

    if (action === "retirer") {
      const liste = await changer((L) => (L.some((m) => m.id === id) ? L.filter((m) => m.id !== id) : null), "Musiques : retrait");
      return res.status(200).json({ musiques: liste });
    }

    if (action === "remettre" && musique && /^[\w-]{11}$/.test(musique.id)) {
      const m = { id: musique.id, titre: String(musique.titre || "").slice(0, 200), auteur: String(musique.auteur || "").slice(0, 100), dossier: String(musique.dossier || "Musique").slice(0, 40), ajout: String(musique.ajout || new Date().toISOString()).slice(0, 30) };
      const liste = await changer((L) => {
        if (L.some((x) => x.id === m.id)) return null;
        const C = [...L]; C.splice(Math.max(0, Math.min(Number(position) || 0, C.length)), 0, m); return C;
      }, "Musiques : remise");
      return res.status(200).json({ musiques: liste });
    }

    return res.status(400).json({ erreur: "Demande inconnue." });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ erreur: "La liste n'a pas pu être enregistrée. Réessaie dans un moment." });
  }
}
