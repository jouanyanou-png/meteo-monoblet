// Vérifie le mot de passe du tableau de bord (utilisé par le terminal maison). Ne coûte rien.
export default function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  const attendu = process.env.ASSISTANT_MOT_DE_PASSE;
  if (!attendu) return res.status(503).json({ ok: false });
  const { mot_de_passe } = req.body || {};
  return mot_de_passe === attendu ? res.status(200).json({ ok: true }) : res.status(401).json({ ok: false });
}
