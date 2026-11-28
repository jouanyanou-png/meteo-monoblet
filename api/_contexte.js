// Les données du tableau de bord (météo des 4 sites, cours, actualités) en texte court,
// lues sur GitHub où le robot les met à jour toutes les heures. Partagé par /api/chat et /api/mcp.
const BASE = "https://raw.githubusercontent.com/jouanyanou-png/meteo-monoblet/main/";
const NOMS = { meteociel: "Meteociel", meteofrance: "Météo-France", agricole: "Météo Agricole", languedoc: "Météo Languedoc (Le Vigan)" };
const JOURS = ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"];
const ONCE_PAR_KG = 32.1507;

async function lire(fichier) {
  const r = await fetch(BASE + fichier + "?t=" + Date.now());
  if (!r.ok) throw new Error(fichier + " illisible");
  const t = await r.text();
  return JSON.parse(t.slice(t.indexOf("=") + 1).trim().replace(/;$/, ""));
}

export async function texteMeteo(nbLignes = 40) {
  const D = await lire("donnees.js");
  let s = `Prévisions des 4 sites, lues à ${D.maj.replace("T", " ")} (par tranches de 3 h).\n`;
  for (const [id, nom] of Object.entries(NOMS)) {
    const src = D.sources[id] || {};
    if (!src.lignes) { s += `\n## ${nom} : non lu\n`; continue; }
    s += `\n## ${nom}\njour heure | temp °C | pluie sur 3h | vent moyen/rafales km/h | ciel\n`;
    for (const l of src.lignes.slice(0, nbLignes)) {
      const d = new Date(l.t + ":00");
      const pluie = l.pluie != null ? `${l.pluie} mm` : (l.pluie_txt || "?");
      s += `${JOURS[d.getDay()]} ${d.getDate()} ${String(d.getHours()).padStart(2, "0")}h | ${l.temp != null ? Math.round(l.temp) : "?"} | ${pluie} | ${l.moy ?? "?"}/${l.raf ?? l.raf_txt ?? "?"} | ${l.ciel || ""}\n`;
    }
  }
  return s;
}

const pct = (a, b) => (a && b ? ((a / b - 1) * 100).toFixed(2).replace(".", ",") + " % depuis la veille" : "");
export async function texteCours() {
  const B = await lire("bourse.js");
  const taux = B.eurusd && B.eurusd.prix;
  const L = [`Cours lus à ${B.maj.replace("T", " ")} (affichage seulement, pas de conseil d'investissement).`];
  if (B.or && taux) L.push(`Or : ${Math.round(B.or.prix / taux)} € l'once (${pct(B.or.prix, B.or.veille)})`);
  if (B.argent && taux) L.push(`Argent : ${Math.round(B.argent.prix / taux * ONCE_PAR_KG)} € le kilo (${pct(B.argent.prix, B.argent.veille)})`);
  if (B.djt) L.push(`DJT (action Trump Media) : ${B.djt.prix} $ (${pct(B.djt.prix, B.djt.veille)})`);
  for (const [nom, c] of Object.entries(B.cryptos || {})) {
    const an = c.an || [], v = an.length ? an[an.length - 1][1] : null;
    if (v != null) L.push(`${nom} : ${Number(v).toLocaleString("fr-FR", { maximumFractionDigits: 4 })} € (cours du jour, en euros)`);
  }
  return L.join("\n");
}

export async function texteActus() {
  const B = await lire("bourse.js");
  const liste = (A) => (A || []).slice(0, 8).map((a) => `- ${a.titre} (${a.source}, ${String(a.date || "").slice(0, 10)}) ${a.lien || ""}`).join("\n");
  return `Actualités Media Trump (veille de ${String(B.actus_maj || B.maj).replace("T", " ")}) :\n${liste(B.actus)}\n\nActualités générales (franceinfo) :\n${liste(B.actus_fr)}`;
}

export async function toutLeContexte() {
  const [m, c, a] = await Promise.allSettled([texteMeteo(), texteCours(), texteActus()]);
  const val = (x, nom) => (x.status === "fulfilled" ? x.value : `(${nom} : pas pu être lu)`);
  return `# MÉTÉO\n${val(m, "météo")}\n\n# COURS\n${val(c, "cours")}\n\n# ACTUALITÉS\n${val(a, "actualités")}`;
}
