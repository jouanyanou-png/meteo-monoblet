// Voix naturelle Microsoft (Vivienne), comme le tableau de bord de Yanou : renvoie un MP3 du texte.
// Module msedge-tts : gratuit, non officiel (la voix « Lecture à voix haute » d'Edge). Si elle tombe,
// la page se rabat sur la voix du navigateur.
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

const VOIX = "fr-FR-VivienneMultilingualNeural";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ erreur: "POST seulement" });
  const texte = String((req.body || {}).texte || "").trim().slice(0, 2000);
  if (!texte) return res.status(400).json({ erreur: "texte vide" });
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(VOIX, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(texte, { rate: "-5%" });
    const morceaux = [];
    for await (const m of audioStream) morceaux.push(m);
    const mp3 = Buffer.concat(morceaux);
    if (!mp3.length) throw new Error("audio vide");
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).send(mp3);
  } catch (e) {
    console.error(e);
    return res.status(502).json({ erreur: "voix indisponible" });
  } finally {
    try { tts.close(); } catch {}
  }
}
