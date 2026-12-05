// Page « Mes chaînes » : le fil Telegram trié par Claude, lu dans le dépôt PRIVÉ fil-maman.
// Réglages sur Vercel (jamais dans le code) :
//   FIL_CODE          le code à taper une fois sur la tablette (sans lui, la page reste fermée)
//   FIL_GITHUB_TOKEN  clé GitHub qui peut LIRE le dépôt privé (sinon GITHUB_TOKEN est essayé)
//   FIL_DEPOT         (facultatif) nom du dépôt, par défaut jouanyanou-png/fil-maman
// GET avec l'en-tête x-code -> { maj, jours: [{ jour, messages: [...] }] }
const PAR_JOUR = 50;
const NOTE_MINI = 4;

const jourParis = (iso) => new Date(iso).toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" }); // AAAA-MM-JJ

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const attendu = process.env.FIL_CODE;
  if (!attendu) return res.status(503).json({ erreur: "pas_branche" });
  if ((req.headers["x-code"] || "") !== attendu) return res.status(401).json({ erreur: "code" });

  const depot = process.env.FIL_DEPOT || "jouanyanou-png/fil-maman";
  const jeton = process.env.FIL_GITHUB_TOKEN || process.env.GITHUB_TOKEN;
  const r = await fetch(`https://api.github.com/repos/${depot}/contents/fil.json?t=${Date.now()}`, {
    headers: { Authorization: `Bearer ${jeton}`, Accept: "application/vnd.github.raw+json", "User-Agent": "tableau-de-bord-maison" },
    cache: "no-store",
  });
  if (!r.ok) return res.status(502).json({ erreur: "lecture", statut: r.status });
  const fil = await r.json();

  // Par jour : les 50 mieux notés (ses j'aime d'abord), puis du plus récent au plus ancien
  const parJour = {};
  for (const m of fil.messages || []) {
    if ((m.note ?? -1) < NOTE_MINI && !m.aime) continue;
    (parJour[jourParis(m.date)] ||= []).push(m);
  }
  const jours = Object.keys(parJour).sort().reverse().map((jour) => {
    const choisis = parJour[jour]
      .sort((a, b) => (b.note - a.note) || b.date.localeCompare(a.date))
      .slice(0, PAR_JOUR)
      .sort((a, b) => b.date.localeCompare(a.date))
      .map(({ k, canal, auteur, date, texte, resume, media, lien, aime }) => ({ k, canal, auteur, date, texte, resume, media, lien, aime }));
    return { jour, messages: choisis };
  });
  return res.status(200).json({ maj: fil.maj, jours });
}
