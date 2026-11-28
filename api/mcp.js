// Connecteur (MCP) : ouvre le tableau de bord au Claude de la personne, dans son abonnement.
// À ajouter dans Claude > Réglages > Connecteurs : https://meteo-monoblet.vercel.app/api/mcp
// Lecture seule : météo, cours, actualités (ce sont déjà des données publiques du site).
import { texteMeteo, texteCours, texteActus } from "./_contexte.js";

const VIDE = { type: "object", properties: {}, additionalProperties: false };
const OUTILS = [
  { name: "lire_meteo", description: "Prévisions météo à Monoblet (Gard) des 4 sites (Meteociel, Météo-France, Météo Agricole, Météo Languedoc), par tranches de 3 heures sur plusieurs jours.", inputSchema: VIDE, annotations: { readOnlyHint: true } },
  { name: "lire_cours", description: "Cours suivis sur le tableau de bord : or, argent, action DJT et cryptos (bitcoin, ripple, solana, dogecoin, ethereum, usd-coin). Affichage seulement.", inputSchema: VIDE, annotations: { readOnlyHint: true } },
  { name: "lire_actualites", description: "Les 8 dernières actualités Media Trump (veille de 8h) et les 8 dernières actualités générales (franceinfo) du tableau de bord.", inputSchema: VIDE, annotations: { readOnlyHint: true } },
];
const FAIRE = { lire_meteo: () => texteMeteo(64), lire_cours: texteCours, lire_actualites: texteActus };

const ok = (id, result) => ({ jsonrpc: "2.0", id, result });
const ko = (id, code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });

async function traiter(m) {
  if (!m || m.jsonrpc !== "2.0" || typeof m.method !== "string") return ko(m?.id ?? null, -32600, "Requête invalide");
  if (m.id === undefined) return null; // notification : pas de réponse
  switch (m.method) {
    case "initialize":
      return ok(m.id, {
        protocolVersion: m.params?.protocolVersion || "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "tableau-de-bord-maison", version: "1.0.0" },
        instructions: "Tableau de bord d'une maison à Monoblet : météo des 4 sites, cours suivis, actualités. Réponds en français simple. Pour les cours, donne seulement les chiffres, jamais de conseil d'investissement.",
      });
    case "ping":
      return ok(m.id, {});
    case "tools/list":
      return ok(m.id, { tools: OUTILS });
    case "tools/call": {
      const f = FAIRE[m.params?.name];
      if (!f) return ko(m.id, -32602, "Outil inconnu");
      try { return ok(m.id, { content: [{ type: "text", text: await f() }] }); }
      catch (e) { return ok(m.id, { content: [{ type: "text", text: "Données pas lisibles pour le moment : " + e.message }], isError: true }); }
    }
    default:
      return ko(m.id, -32601, "Méthode inconnue");
  }
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "content-type, mcp-protocol-version, mcp-session-id, authorization");
  res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).end(); }
  let corps = req.body;
  if (typeof corps === "string") {
    try { corps = JSON.parse(corps); } catch { return res.status(400).json(ko(null, -32700, "JSON illisible")); }
  }
  if (Array.isArray(corps)) {
    const r = (await Promise.all(corps.map(traiter))).filter(Boolean);
    return r.length ? res.status(200).json(r) : res.status(202).end();
  }
  const r = await traiter(corps);
  return r ? res.status(200).json(r) : res.status(202).end();
}
