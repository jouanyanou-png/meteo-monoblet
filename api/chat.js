// Assistant du tableau de bord avec le vrai Claude (clé API, payé à la question).
// Réglages sur Vercel (jamais dans le code) :
//   ANTHROPIC_API_KEY       la clé API Claude
//   ASSISTANT_MOT_DE_PASSE  (facultatif) mot de passe à taper une fois ; sans lui, limiter la dépense sur la clé
import Anthropic from "@anthropic-ai/sdk";
import { toutLeContexte } from "./_contexte.js";

const client = new Anthropic();

const CONSIGNES = `Tu es l'assistant du tableau de bord d'une maison à Monoblet (Gard, 30170), dans les Cévennes.
La personne qui te parle utilise ce tableau de bord pour la météo, l'actualité et suivre quelques cours (or, argent, DJT, cryptos).
Tu as ci-dessous les données du tableau de bord : les prévisions de 4 sites météo, les cours, et les actualités.
Météo Languedoc parle du Vigan, un peu plus loin : son vent est souvent plus fort qu'à Monoblet.

Comment répondre :
- En français simple, phrases courtes, 2 à 4 phrases. Commence par la réponse directe.
- Météo : donne le jour et le moment concrets ; si les sites ne sont pas d'accord, dis-le en une phrase.
- Cours : donne seulement les chiffres. Ne donne jamais de conseil d'achat ou de vente.
- Base-toi sur les données ci-dessous. Si la réponse n'y est pas, dis-le simplement.
- Pas de titres, pas de tableaux, pas de liens.`;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ erreur: "POST seulement" });
  const attendu = process.env.ASSISTANT_MOT_DE_PASSE;
  if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ erreur: "pas_branche" });
  const { question, historique, mot_de_passe } = req.body || {};
  if (attendu && mot_de_passe !== attendu) return res.status(401).json({ erreur: "mot_de_passe" });
  if (typeof question !== "string" || !question.trim() || question.length > 600)
    return res.status(400).json({ erreur: "Question vide ou trop longue." });

  try {
    const contexte = await toutLeContexte();
    const maintenant = new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
    // les derniers échanges seulement, pour garder le fil sans coûter cher
    const avant = (Array.isArray(historique) ? historique : []).slice(-6)
      .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.length < 2000);

    const reponse = await client.messages.create({
      model: "claude-haiku-5-5",
      max_tokens: 4000,
      output_config: { effort: "low" },
      system: [
        { type: "text", text: CONSIGNES },
        { type: "text", text: contexte, cache_control: { type: "ephemeral" } },
      ],
      messages: [...avant, { role: "user", content: `(Nous sommes ${maintenant}.)\n${question.trim()}` }],
    });

    if (reponse.stop_reason === "refusal")
      return res.status(200).json({ reponse: "Je ne peux pas répondre à cette question. Essaie de la poser autrement." });
    const texte = reponse.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
    return res.status(200).json({ reponse: texte || "Je n'ai pas de réponse, essaie de reformuler." });
  } catch (e) {
    console.error(e);
    if (e instanceof Anthropic.AuthenticationError) return res.status(503).json({ erreur: "pas_branche" });
    return res.status(500).json({ erreur: "L'assistant n'a pas pu répondre. Réessaie dans un moment." });
  }
}
