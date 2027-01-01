"""Lit les 4 sites meteo pour Monoblet et ecrit donnees.js (lu par meteo.html).

Lance toutes les heures par la GitHub Action .github/workflows/meteo.yml.
Chaque site est lu comme un visiteur normal (quelques pages, une fois par heure).

Chaque site donne ses previsions a sa facon (toutes les heures, par moment de la
journee, ou par jour). Pour pouvoir comparer, tout est remis sur la meme grille :
une ligne toutes les 3 heures (01h, 04h, 07h ... 22h), aussi loin que le site prevoit.
Les lignes que le site ne donne pas telles quelles sont estimees et marquees "estime".
"""
import datetime as dt
import html
import json
import re
import sys
import traceback
import urllib.request
from pathlib import Path

DOSSIER = Path(__file__).resolve().parent
SORTIE = DOSSIER / "donnees.js"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"

URL_METEOCIEL = "https://www.meteociel.fr/previsions/10265/monoblet.htm"
URL_METEOCIEL_TEND = "https://www.meteociel.fr/tendances/10265/monoblet.htm"
URL_AGRICOLE_H = "https://www.lameteoagricole.net/meteo-heure-par-heure/monoblet-30170.html"
URL_AGRICOLE_J = "https://www.lameteoagricole.net/previsions-meteo-agricole/Monoblet-30170.html"
URL_MF = "https://meteofrance.com/previsions-meteo-france/monoblet/30170"
URL_LANGUEDOC = "https://www.meteolanguedoc.com/previsions-meteo/{date}/{periode}"
VILLE_LANGUEDOC = "ALÈS"  # ville la plus proche de Monoblet sur leur carte (21 km ; Le Vigan 23 km, plus venté)

ROSE = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"]
H = dt.timedelta(hours=1)


# ------------------------------------------------------------------ outils
def dir_en_degres(txt):
    if not txt:
        return None
    t = txt.strip().upper().replace("W", "O")
    return ROSE.index(t) * 22.5 if t in ROSE else None


# du plus calme au plus fort, pour garder le ciel le plus marque sur 3h
FORCE_CIEL = [0, 1, 48, 2, 3, 45, 51, 61, 80, 63, 81, 65, 82, 71, 95]


def code_ciel(txt):
    """Texte du ciel (n'importe quel site) -> code meteo commun pour l'icone."""
    t = (txt or "").lower()
    if "orage" in t or "grêle" in t:
        return 95
    if "neige" in t or "flocon" in t:
        return 71
    if "bruine" in t:
        return 51
    if "averse" in t:
        return 82 if "fort" in t else 80
    if "pluie" in t or "pluvieux" in t:
        if "fort" in t:
            return 65
        if "faible" in t or "possible" in t:
            return 61
        return 63
    if "brouillard" in t or "brume" in t:
        return 45
    if "couvert" in t or "très nuageu" in t:
        return 3
    if "voilé" in t or "voile" in t:
        return 48  # ciel voilé : même dessin que la brume (comme Meteociel)
    if "peu nuageu" in t:
        return 1
    if "nuageux" in t and not re.search(r"partiel|assez|ciel", t):
        return 3  # "Nuageux" tout court : plus de nuages que de soleil
    if "nuage" in t or "éclaircie" in t or "eclaircie" in t or "mitigé" in t or "partiel" in t:
        return 2
    if "soleil" in t or "ensoleill" in t or "clair" in t or "beau" in t:
        return 0
    return 3


def lire(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "fr-FR,fr;q=0.9"})
    with urllib.request.urlopen(req, timeout=30) as r:
        brut = r.read()
        cs = r.headers.get_content_charset()
    if not cs:
        m = re.search(rb'charset=["\']?([\w-]+)', brut[:3000])
        cs = m.group(1).decode() if m else "utf-8"
    try:
        return brut.decode(cs)
    except (UnicodeDecodeError, LookupError):
        return brut.decode("cp1252", errors="replace")


def texte(fragment):
    t = re.sub(r"<[^>]+>", " ", fragment)
    return re.sub(r"\s+", " ", html.unescape(t)).strip()


def nombre(txt):
    m = re.search(r"-?\d+(?:[.,]\d+)?", txt or "")
    return float(m.group(0).replace(",", ".")) if m else None


def date_du_jour(num):
    """Numero du jour (ex. 28) -> la date qui porte ce numero, a partir d'avant-hier.
    (apres minuit, Meteociel montre encore les dernieres heures de la veille :
    sans cette marge, le "5" de la veille devenait le 5 du mois suivant)"""
    d = dt.date.today() - dt.timedelta(days=2)
    while d.day != num:
        d += dt.timedelta(days=1)
    return d


def a_heure(d, h):
    return dt.datetime.combine(d, dt.time()) + h * H


# Chaque site rend 3 sortes de donnees :
#   points   : valeurs a une heure precise  {t, temp, dir, moy, raf, pluie, hum, ciel, pas}
#              (pas = nombre d'heures couvertes par "pluie")
#   periodes : valeurs sur un moment        {debut, fin, temp, dir, moy, raf, ciel}
#   jours    : valeurs sur une journee      {date, tmin, tmax, dir, moy, raf, ciel}


# ---------------------------------------------------------------- Meteociel
def table_meteociel(url):
    s = lire(url)
    i = s.find("<td rowspan=2>Jour</td>")
    table = s[i:s.find("</table>", i)]
    pas = 6 if "sur 6h" in table else 3
    points, jour = [], None
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", table, re.S):
        cells = re.findall(r"<td([^>]*)>(.*?)</td>", tr, re.S)
        if not cells or not re.search(r"\d\d:\d\d", tr):
            continue
        if "rowspan" in cells[0][0]:
            jour = date_du_jour(int(re.search(r"<br>(\d+)", cells[0][1]).group(1)))
            cells = cells[1:]
        heure = int(texte(cells[0][1])[:2])
        cells = [c for c in cells if "wndchill" not in c[0]]
        _, temp, dirc, moy, raf, pluie, hum, _pres, ciel = cells[:9]
        deg = re.search(r":\s*(\d+)", dirc[1])
        alt = re.search(r'alt="([^"]+)"', ciel[1])
        points.append({
            "t": a_heure(jour, heure), "temp": nombre(texte(temp[1])),
            "dir": float(deg.group(1)) if deg else None,
            "moy": nombre(texte(moy[1])), "raf": nombre(texte(raf[1])),
            "pluie": nombre(texte(pluie[1])) or 0.0, "hum": nombre(texte(hum[1])),
            "ciel": alt.group(1).strip() if alt else "", "pas": pas,
        })
    return points


# Secours quand Meteociel bloque le robot (erreur 429 "trafic automatise de bots", depuis le 06/12/2026) :
# le meme modele que Meteociel (GFS americain), lu chez Open-Meteo (service gratuit fait pour ca), sur 10 jours.
URL_GFS = ("https://api.open-meteo.com/v1/forecast?latitude=43.995&longitude=3.889&models=gfs_seamless"
           "&hourly=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,"
           "wind_direction_10m,wind_gusts_10m,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high&timezone=Europe%2FParis&forecast_days=10")
TEXTE_WMO = {0: "ensoleillé", 1: "peu nuageux", 2: "éclaircies", 3: "couvert", 45: "brouillard", 48: "brouillard",
             51: "bruine", 53: "bruine", 55: "bruine", 56: "bruine", 57: "bruine", 61: "pluie faible", 63: "pluie",
             65: "pluie forte", 66: "pluie", 67: "pluie forte", 71: "neige", 73: "neige", 75: "neige", 77: "neige",
             80: "averses", 81: "averses", 82: "averses fortes", 85: "neige", 86: "neige",
             95: "orage", 96: "orage", 99: "orage"}


def ciel_comme_meteociel(h, i):
    """Ciel calcule depuis les nuages, a la facon de Meteociel (clair, peu nuageux, mitige, couvert, voile).
    Le code meteo d'Open-Meteo dessinait « couvert » ou « bruine » la ou Meteociel montre peu de nuages."""
    code = h["weather_code"][i]
    pluie = h["precipitation"][i] or 0
    if code in (45, 48) or code >= 71 or (code >= 61 and pluie >= 0.1):
        return TEXTE_WMO.get(code, "couvert")  # brouillard, vraie pluie, neige, orage
    tot = h["cloud_cover"][i] or 0
    bas_moyen = max(h["cloud_cover_low"][i] or 0, h["cloud_cover_mid"][i] or 0)
    if bas_moyen < 30 and (h["cloud_cover_high"][i] or 0) >= 50:
        return "voilé"  # seulement des nuages tres hauts : Meteociel dessine un soleil voile
    if tot < 10:
        return "ciel clair"
    if tot < 40:
        return "peu nuageux"
    if tot < 75:
        return "mitigé"
    return "couvert"


def gfs_openmeteo():
    h = json.loads(lire(URL_GFS))["hourly"]
    rond = lambda v: None if v is None else round(v)
    points = []
    for i, t in enumerate(h["time"]):
        points.append({
            "t": dt.datetime.fromisoformat(t), "temp": h["temperature_2m"][i],
            "dir": h["wind_direction_10m"][i], "moy": rond(h["wind_speed_10m"][i]), "raf": rond(h["wind_gusts_10m"][i]),
            "pluie": h["precipitation"][i] or 0.0, "hum": rond(h["relative_humidity_2m"][i]),
            "ciel": ciel_comme_meteociel(h, i), "pas": 1,
        })
    return {"points": points, "lieu": "secours GFS (Open-Meteo)"}


def meteociel():
    points = table_meteociel(URL_METEOCIEL)
    try:
        fin = max(p["t"] for p in points)
        points += [p for p in table_meteociel(URL_METEOCIEL_TEND) if p["t"] > fin]
    except Exception:
        traceback.print_exc()
    return {"points": points}


# ---------------------------------------------------------- Meteo Agricole
# Numero du dessin du site -> notre icone la plus ressemblante (la nuit : soleil a la place de la lune).
# Le texte ne suffit pas : « Nuageux » y est dessine avec du soleil, « Ciel couvert et averses » sans soleil.
DESSINS_AGRICOLE = {9: 61, 11: 61, 12: 63, 40: 63, 39: 80, 26: 3, 27: 2, 28: 2, 29: 2, 30: 2,
                    31: 0, 32: 0, 33: 1, 34: 1}


def dessin_agricole(cellule):
    m = re.search(r"/Weather/numbers/(\d+)\.svg", cellule)
    return DESSINS_AGRICOLE.get(int(m.group(1))) if m else None  # None : on se sert du texte


def agricole():
    # heure par heure : page principale (2 jours) + page "j3" (le 3e jour en entier)
    pages = [lire(URL_AGRICOLE_H)]
    try:
        pages.append(lire(URL_AGRICOLE_H.replace(".html", "-j3.html")))
    except Exception as e:
        print("agricole j3 non lu :", e, file=sys.stderr)
    cellules = []
    for s in pages:
        thead = s[s.find("<thead"):s.find("</thead>")]
        tetes = re.findall(r'<span class="fs-5 mb-2[^"]*">(\d+)</span>\s*<span class="fs-5\s+mt-1 mb-2">(\d+)h</span>', thead)
        tbody = s[s.find("<tbody"):s.find("</tbody>")]
        cellules += list(zip(tetes, re.split(r"<td[^>]*>", tbody)[1:]))
    points, vus = [], set()
    for (jour, h), c in cellules:
        if (jour, h) in vus:
            continue
        vus.add((jour, h))
        t = texte(c)
        ciel = re.search(r'alt="([^"]+)"', c)
        vents = re.findall(r"(\d+)\s*km/h", t)
        dirm = re.search(r"Direction du vent : (\w+)", t)
        tm = re.search(r"Température (-?\d+)", t)
        pm = re.search(r"Précipitations : ([\d.,]+)", t)
        hm = re.search(r"(\d+) % Humidité", t)
        points.append({
            "t": a_heure(date_du_jour(int(jour)), int(h)),
            "temp": float(tm.group(1)) if tm else None,
            "dir": dir_en_degres(dirm.group(1)) if dirm else None,
            "moy": float(vents[0]) if vents else None, "raf": float(vents[1]) if len(vents) > 1 else None,
            "pluie": float(pm.group(1).replace(",", ".")) if pm else 0.0,
            "hum": float(hm.group(1)) if hm else None,
            "ciel": ciel.group(1) if ciel else "", "code": dessin_agricole(c), "pas": 1,
        })
    # par jour (10 jours)
    s = lire(URL_AGRICOLE_J)
    thead = s[s.find("<thead"):s.find("</thead>")]
    nums = re.findall(r'<span class="fs-5\s+mt-1 mb-1">(\d+)</span>', thead)
    tbody = s[s.find("<tbody"):s.find("</tbody>")]
    jours = []
    for num, c in zip(nums, re.split(r"<td[^>]*>", tbody)[1:]):
        t = texte(c)
        ciel = re.search(r'alt="([^"]+)"', c)
        tmax = re.search(r"Température maxi (-?\d+)", t)
        tmin = re.search(r"min (-?\d+)", t)
        vents = re.findall(r"(\d+)\s*km/h", t)
        dirm = re.search(r"Direction du vent : (\w+)", t)
        if not tmax:
            continue
        pj = re.search(r"Précipitations : ([\d.,]+)(?: à ([\d.,]+))? ?mm", t)
        pluie_jour = None
        if pj:
            lo = float(pj.group(1).replace(",", "."))
            hi = float(pj.group(2).replace(",", ".")) if pj.group(2) else lo
            pluie_jour = (lo + hi) / 2
        jours.append({
            "pluie_jour": pluie_jour,
            "date": date_du_jour(int(num)), "tmin": float(tmin.group(1)) if tmin else None, "tmax": float(tmax.group(1)),
            "dir": dir_en_degres(dirm.group(1)) if dirm else None,
            "moy": float(vents[0]) if vents else None, "raf": float(vents[1]) if len(vents) > 1 else None,
            "ciel": ciel.group(1) if ciel else "", "code": dessin_agricole(c),
        })
    return {"points": points, "jours": jours}


def completer_heures_passees(lignes, points, anciennes):
    """Le site efface les heures passees. Sans elles, la ligne passee etait inventee avec la meteo de la
    journee entiere, et la pluie sur 3 h de la ligne en cours etait incomplete : on reprend notre lecture d'avant."""
    if not points:
        return lignes
    debut = min(p["t"] for p in points)
    avant = {l["t"]: l for l in anciennes if not l.get("estime")}
    resultat = []
    for l in lignes:
        t, vieille = dt.datetime.fromisoformat(l["t"]), avant.get(l["t"])
        if t < debut:
            if vieille:
                resultat.append(vieille)
            continue
        if t - 2 * H < debut and vieille and vieille.get("pluie") is not None:
            l = dict(l, pluie=vieille["pluie"])
        resultat.append(l)
    return resultat


# ------------------------------------------------------------- Meteo-France
PERIODES_MF = {"matin": (6, 12), "après-midi": (12, 18), "soirée": (18, 24), "nuit": (24, 30)}


def periodes_mf(s):
    periodes = []
    for bloc in re.split(r'<li class="day">', s)[1:]:
        h4 = re.search(r"<h4[^>]*>(.*?)</h4>", bloc, re.S)
        if not h4:
            continue
        d = date_du_jour(int(re.search(r"(\d+)", texte(h4.group(1))).group(1)))
        for it in re.findall(r'<li class="period_item[^"]*"[^>]*>(.*?)</li>', bloc, re.S):
            per = re.search(r'<div class="period">(.*?)</div>', it, re.S)
            nom = texte(per.group(1)).lower() if per else ""
            if nom not in PERIODES_MF:
                continue
            h0, h1 = PERIODES_MF[nom]
            ciel = re.search(r'class="weather_temp".*?alt="([^"]+)"', it, re.S)
            temp = re.search(r'class="weather_temp".*?<p>\s*(-?\d+)', it, re.S)
            dirv = re.search(r'alt="Vent (\w+)"', it)
            moy = re.search(r"<strong>(\d+)</strong>", it)
            raf = re.search(r'rafales_speed[^>]*>(\d+)', it)
            periodes.append({
                "debut": a_heure(d, h0), "fin": a_heure(d, h1),
                "temp": float(temp.group(1)) if temp else None,
                "dir": dir_en_degres(dirv.group(1)) if dirv else None,
                "moy": float(moy.group(1)) if moy else None, "raf": float(raf.group(1)) if raf else None,
                "ciel": ciel.group(1) if ciel else "",
            })
    return periodes


def ciel_par_heure_mf(pg):
    """Onglet « Par heure » : on clique chaque heure et on lit le nom du dessin affiché en grand.
    (Les petits dessins sont peints dans une image, illisibles directement.)"""
    heures = {}
    try:
        pg.click("#msc_ph")
        pg.wait_for_timeout(2500)
        d, avant = dt.date.today(), None
        for it in pg.query_selector_all("#atmogramme_time_picker li.period_item.hour"):
            m = re.search(r"(\d+)\s*H", it.inner_text())
            if not m:
                continue  # « En direct »
            h = int(m.group(1))
            if avant is not None and h < avant:
                d += dt.timedelta(days=1)
            avant = h
            it.click(force=True)
            pg.wait_for_timeout(250)
            alts = pg.evaluate("[...document.querySelectorAll('#atmogramme img')].map(e=>e.alt).filter(a=>a && !a.startsWith('Vent'))")
            if alts:
                heures[a_heure(d, h)] = alts[0]
        pg.click("#msc_today")
        pg.wait_for_timeout(1500)
    except Exception:
        traceback.print_exc()
    return heures


def meteofrance():
    """Page « v3 » de Météo-France (depuis le 10/12/2026) : une carte par jour (15 jours),
    et pour aujourd'hui et demain une barre d'heures ; cliquer une heure affiche son détail en grand."""
    from playwright.sync_api import sync_playwright
    entier = lambda txt: int(re.search(r"-?\d+", txt).group(0)) if txt and re.search(r"-?\d+", txt) else None
    lire_heure = ("() => { const h = document.querySelector('.mf-hero'); if (!h) return null;"
                  " const q = s => h.querySelector(s)?.textContent.trim() || '';"
                  " return {ciel: q('.mf-hero__desc'), temp: q('.mf-hero__value'), texte: h.innerText}; }")
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(locale="fr-FR", user_agent=UA)
        pg.goto(URL_MF, wait_until="domcontentloaded", timeout=90000)
        pg.wait_for_selector(".mf-day-carousel__card", timeout=60000)
        try:  # fenetre des cookies : on refuse, sinon on la retire de la page
            pg.click("#didomi-notice-disagree-button, .didomi-continue-without-agreeing", timeout=3000)
        except Exception:
            pass
        pg.evaluate("document.getElementById('didomi-host')?.remove(); document.body.style.overflow='auto'")
        cartes = pg.inner_html(".mf-day-carousel__track")
        jours = []
        for it in re.findall(r'<li class="mf-day-carousel__item">(.*?)</li>', cartes, re.S):
            dom = re.search(r'__dom">(\d+)', it)
            tmin = re.search(r'__t-min">(-?\d+)', it)
            tmax = re.search(r'__t-max">(-?\d+)', it)
            if not (dom and tmin and tmax):
                continue
            ciel = re.search(r'class="mf-day-carousel__weather"[^>]*alt="([^"]*)"', it)
            dirv = re.search(r'wind-arrow"[^>]*alt="(\d+)"', it)
            moy = re.search(r'wind-speed">(\d+)', it)
            raf = re.search(r'__gust">(\d+)', it)
            jours.append({
                "date": date_du_jour(int(dom.group(1))), "tmin": float(tmin.group(1)), "tmax": float(tmax.group(1)),
                "dir": float(dirv.group(1)) if dirv else None,
                "moy": float(moy.group(1)) if moy else None, "raf": float(raf.group(1)) if raf else None,
                "ciel": ciel.group(1) if ciel else "",
            })
        # heure par heure : aujourd'hui et demain (cartes 1 et 2)
        periodes = []
        for i, jour in enumerate(jours[:2]):
            pg.query_selector_all(".mf-day-carousel__card")[i].click()
            pg.wait_for_timeout(1500)
            for pill in pg.query_selector_all(".mf-hourly-rail__pill"):
                txt = pill.inner_text()
                m = re.match(r"\s*(\d+)\s*H", txt)
                if m:
                    heure = int(m.group(1))
                elif i == 0 and txt.strip().startswith("Maintenant"):
                    heure = dt.datetime.now().hour  # case « Maintenant » = l'heure en cours
                else:
                    continue
                pill.click(force=True)
                pg.wait_for_timeout(250)
                d = pg.evaluate(lire_heure)
                if not d or entier(d["temp"]) is None:
                    continue
                vent = re.search(r"Vent\s*(\d+)", d["texte"])
                raf = re.search(r"Rafales\s*(\d+)", d["texte"])
                t = a_heure(jour["date"], heure)
                periodes.append({"debut": t, "fin": t + H, "temp": float(entier(d["temp"])), "dir": jour["dir"],
                                 "moy": float(vent.group(1)) if vent else None,
                                 "raf": float(raf.group(1)) if raf else None, "ciel": d["ciel"]})
        b.close()
    if not jours:
        raise ValueError("Météo-France : aucune carte de jour lue (page encore changée ?)")
    # grille de 3 h : on garde l'heure de la grille (1h, 4h, 7h...) et la plus forte rafale des 3 heures autour
    par_t = {p["debut"]: p for p in periodes}
    grille = []
    for t, p in sorted(par_t.items()):
        if t.hour % 3 != 1:
            continue
        rafs = [par_t[t + k * H]["raf"] for k in (-1, 0, 1) if t + k * H in par_t and par_t[t + k * H]["raf"] is not None]
        grille.append(dict(p, raf=max(rafs) if rafs else None))
    return {"periodes": grille, "jours": jours}


# ---------------------------------------------------------- Meteo Languedoc
PERIODES_ML = {"matin": (6, 12), "apres-midi": (12, 21), "nuit": (21, 30)}


def languedoc():
    periodes = []
    for k in range(7):
        d = dt.date.today() + dt.timedelta(days=k)
        trouve = False
        for per, (h0, h1) in PERIODES_ML.items():
            try:
                s = lire(URL_LANGUEDOC.format(date=d.isoformat(), periode=per))
            except Exception:
                continue
            t = texte(re.sub(r"<script.*?</script>|<style.*?</style>", "", s, flags=re.S))
            if f"Bulletin du {d.day:02d}/{d.month:02d}" not in t:
                continue  # le site renvoie un autre jour quand celui-ci n'existe pas
            m = re.search(VILLE_LANGUEDOC + r" Ciel : (.*?) Température : (-?\d+)\s*°C Vent : (\d+)\s*km/h (\w+)", t)
            if not m:
                continue
            trouve = True
            periodes.append({
                "debut": a_heure(d, h0), "fin": a_heure(d, h1), "temp": float(m.group(2)),
                "dir": dir_en_degres(m.group(4)), "moy": float(m.group(3)), "raf": None, "ciel": m.group(1),
            })
        if not trouve and k > 0:
            break
    return {"periodes": periodes, "lieu": "Alès"}


# ------------------------------------------------- mise sur la grille de 3h
def uniformiser(points=(), periodes=(), jours=(), rafales_cachees_si_faibles=False, sans_rafales=False, ciel_exact=False):
    points = sorted(points, key=lambda p: p["t"])
    exacts = {p["t"]: p for p in points}
    # reperes de temperature pour estimer entre deux valeurs connues
    reperes = [(p["t"], p["temp"]) for p in points if p["temp"] is not None]
    reperes += [((p["debut"] + (p["fin"] - p["debut"]) / 2), p["temp"]) for p in periodes if p["temp"] is not None]
    for j in jours:
        reperes += [(a_heure(j["date"], 6), j["tmin"]), (a_heure(j["date"], 15), j["tmax"])]
    reperes = sorted(dict(reperes).items())
    if not reperes:
        return []
    fin_donnees = max([reperes[-1][0]] + [p["fin"] for p in periodes] + [a_heure(j["date"], 24) for j in jours])

    t = dt.datetime.now().replace(minute=0, second=0, microsecond=0) - 2 * H
    while t.hour % 3 != 1:
        t += H
    lignes = []
    while t < fin_donnees:
        ligne = None
        if t in exacts and exacts[t]["pas"] == 3:
            p = exacts[t]
            ligne = {k: p[k] for k in ("temp", "dir", "moy", "raf", "pluie", "hum", "ciel")}
            ligne["estime"] = False
        elif t in exacts:  # pas de 1h (pluie a cumuler) ou de 6h (pluie a partager)
            p = exacts[t]
            ligne = {k: p[k] for k in ("temp", "dir", "moy", "raf", "hum", "ciel")}
            if p["pas"] == 1:
                if ciel_exact:  # le dessin de l'heure affichee, comme sur le site
                    ligne["code"] = p.get("code")
                else:
                    autour = [exacts[t + k * H]["ciel"] for k in (-1, 0, 1) if t + k * H in exacts]
                    ligne["ciel"] = max(autour, key=lambda c: (FORCE_CIEL.index(code_ciel(c)), c == p["ciel"]))
                ligne["pluie"] = round(sum(exacts[t - k * H]["pluie"] for k in range(3) if t - k * H in exacts), 1)
                ligne["estime"] = False
            else:
                ligne["pluie"] = round(p["pluie"] / 2, 1)
                ligne["estime"] = p["pluie"] > 0
        else:
            ligne = {"pluie": None, "hum": None, "estime": True}
            source = next((p for p in periodes if p["debut"] <= t < p["fin"]), None)
            if source is None:
                source = next((j for j in jours if j["date"] == t.date()), None)
            if source is None:  # point le plus proche dans les 6h (ex. tendances Meteociel toutes les 6h)
                proches = [p for p in points if abs((p["t"] - t).total_seconds()) <= 3 * 3600]
                if proches:
                    source = min(proches, key=lambda p: abs((p["t"] - t).total_seconds()))
                    suivant = next((p for p in points if p["t"] > t and p["pas"] == 6), None)
                    if suivant and suivant["t"] - t == 3 * H:
                        ligne["pluie"] = round(suivant["pluie"] / 2, 1)
                    ligne["hum"] = source.get("hum")
            if source is None:
                t += 3 * H
                continue
            for k in ("dir", "moy", "raf", "ciel", "code"):
                ligne[k] = source.get(k)
            if ligne["pluie"] is None and source.get("pluie_jour") is not None:
                ligne["pluie"] = round(source["pluie_jour"] / 8, 1)  # total du jour partage sur 8 lignes de 3h
            # temperature : celle que le site affiche pour cette periode (matin, apres-midi...) ;
            # sinon ligne droite entre les deux reperes autour
            if source in periodes and source.get("temp") is not None:
                ligne["temp"] = source["temp"]
                ligne["estime"] = False
                avant = apres = None
            else:
                avant = [r for r in reperes if r[0] <= t]
                apres = [r for r in reperes if r[0] > t]
            if avant is None:
                pass
            elif avant and apres and (apres[0][0] - avant[-1][0]) <= 30 * H:
                (t0, v0), (t1, v1) = avant[-1], apres[0]
                ligne["temp"] = round(v0 + (v1 - v0) * (t - t0) / (t1 - t0), 1)
            else:
                ligne["temp"] = (avant[-1] if avant else apres[0])[1]
        ligne["t"] = t.isoformat(timespec="minutes")
        if ligne.get("code") is None:
            ligne["code"] = code_ciel(ligne.get("ciel"))
        if ligne.get("pluie") is None:
            # le site ne donne pas de mm : on ecrit le niveau de pluie lu dans son ciel
            c = ligne["code"]
            ligne["pluie_txt"] = ("orage" if c >= 95 else "forte" if c in (65, 82) else "modérée" if c in (63, 81)
                                  else "faible" if c in (51, 61, 80) else "neige" if c == 71 else "sec")
        if ligne.get("hum") is None:
            # pas d'humidite sur ce site : niveau deduit du ciel
            c = ligne["code"]
            niveaux = ["sec", "moyen", "humide", "très humide"]
            n = 3 if c >= 45 else 2 if c == 3 else 1 if c in (1, 2) else 0
            if t.hour < 9 or t.hour >= 19:
                n = min(3, n + 1)  # la nuit l'air est plus humide
            ligne["hum_txt"] = niveaux[n]
        if ligne.get("raf") is None and not sans_rafales:  # sans_rafales : le site n'en donne pas, on n'invente rien
            if rafales_cachees_si_faibles:
                ligne["raf_txt"] = "faibles"  # Meteo-France n'affiche les rafales que quand elles sont fortes
            elif ligne.get("moy") is not None:
                ligne["raf"] = round(ligne["moy"] * 1.5 / 5) * 5  # rafales estimees : 1,5 x le vent moyen
                ligne["estime"] = True
        lignes.append(ligne)
        t += 3 * H
    return lignes


def main():
    resultat = {"maj": dt.datetime.now().isoformat(timespec="minutes"), "sources": {}}
    # lecture precedente : si un site rate, on garde sa derniere bonne lecture
    try:
        t = SORTIE.read_text(encoding="utf-8")
        avant = json.loads(t[t.index("=") + 1:].strip().rstrip(";"))
    except Exception:
        avant = {"sources": {}}
    for nom, f in [("meteociel", meteociel), ("meteofrance", meteofrance), ("agricole", agricole), ("languedoc", languedoc)]:
        secours = False
        try:
            try:
                brut = f()
            except Exception as e1:
                if nom == "meteociel":  # site qui filtre les robots : on n'insiste pas, on prend le meme modele ailleurs
                    print(f"{nom}: non lu ({e1}), secours GFS Open-Meteo", file=sys.stderr)
                    brut = gfs_openmeteo()
                    secours = True
                else:
                    print(f"{nom}: 1er essai rate ({e1}), on reessaie", file=sys.stderr)
                    brut = f()
            lignes = uniformiser(brut.get("points", ()), brut.get("periodes", ()), brut.get("jours", ()),
                                 rafales_cachees_si_faibles=(nom == "meteofrance"),
                                 sans_rafales=(nom == "languedoc"), ciel_exact=(nom == "agricole"))
            if nom == "agricole":
                lignes = completer_heures_passees(lignes, brut["points"],
                                                  avant.get("sources", {}).get(nom, {}).get("lignes", []))
            # "lu" : heure de la derniere lecture reussie (voyant vert/orange/rouge de la page meteo)
            resultat["sources"][nom] = {"lignes": lignes, "lieu": brut.get("lieu"), "lu": resultat["maj"]}
            if secours:
                resultat["sources"][nom]["secours"] = True
            jours = len({l["t"][:10] for l in lignes})
            print(f"{nom}: {len(lignes)} lignes, {jours} jours")
        except Exception as e:
            traceback.print_exc()
            resultat["sources"][nom] = {"erreur": f"{type(e).__name__}: {e}"}
            print(f"{nom}: ERREUR {e}", file=sys.stderr)
            vieux = avant.get("sources", {}).get(nom, {})
            if vieux.get("lignes"):
                limite = (dt.datetime.now() - dt.timedelta(hours=3)).isoformat(timespec="minutes")
                garde = [l for l in vieux["lignes"] if l["t"] >= limite]
                if garde:
                    lu = vieux.get("lu") or vieux.get("ancien") or avant.get("maj")
                    resultat["sources"][nom] = {"lignes": garde, "lieu": vieux.get("lieu"), "ancien": lu, "lu": lu,
                                                "erreur": resultat["sources"][nom]["erreur"]}
                    print(f"{nom}: on garde la lecture de {resultat['sources'][nom]['ancien']}")
    js = "window.DONNEES = " + json.dumps(resultat, ensure_ascii=False).replace("<", "\\u003c") + ";\n"
    SORTIE.write_text(js, encoding="utf-8")
    print("Ecrit :", SORTIE)


if __name__ == "__main__":
    main()
