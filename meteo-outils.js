// Outils météo partagés par la page Météo et le tableau de bord
const JOURS=["Dim.","Lun.","Mar.","Mer.","Jeu.","Ven.","Sam."];
function meteo(c){
  if(c==0) return ["☀️","Grand soleil"];
  if(c<=2) return ["🌤️","Plutôt beau"];
  if(c==3) return ["☁️","Gris"];
  if(c==45) return ["🌫️","Brouillard"];
  if(c==48) return ["🌫️","Ciel voilé"];
  if(c>=51&&c<=57) return ["🌦️","Bruine"];
  if(c==80) return ["🌦️","Averses"];
  if(c==61) return ["🌦️","Petite pluie"];
  if(c==81) return ["🌧️","Averses"];
  if(c==63) return ["🌧️","Pluie"];
  if(c==82) return ["🌧️","Fortes averses"];
  if(c==65||c==66||c==67) return ["🌧️","Forte pluie"];
  if(c>=71&&c<=77||c==85||c==86) return ["❄️","Neige"];
  if(c>=95) return ["⛈️","Orage"];
  return ["❓","Inconnu"];
}
const r1=x=>Math.round(x);

// Icônes météo dessinées (style choisi par Yanou le 05/12/2026) : soleil à rayons en pointes,
// nuage gris arrondi et brillant. Mêmes icônes jour et nuit.
const DEFS_ICONES=`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<radialGradient id="gSol" cx="38%" cy="32%" r="72%"><stop offset="0" stop-color="#fff27a"/><stop offset=".55" stop-color="#ffd000"/><stop offset="1" stop-color="#ff9500"/></radialGradient>
<linearGradient id="gRayon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe03a"/><stop offset="1" stop-color="#ffbe00"/></linearGradient>
<linearGradient id="gNuage" gradientUnits="userSpaceOnUse" x1="0" y1="7" x2="0" y2="24"><stop offset="0" stop-color="#f1f2f3"/><stop offset=".5" stop-color="#b3b6ba"/><stop offset="1" stop-color="#6e737a"/></linearGradient>
<linearGradient id="gNuageClair" gradientUnits="userSpaceOnUse" x1="0" y1="7" x2="0" y2="24"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c3c7cc"/></linearGradient>
<linearGradient id="gNuageSombre" gradientUnits="userSpaceOnUse" x1="0" y1="7" x2="0" y2="24"><stop offset="0" stop-color="#b9bcc0"/><stop offset=".5" stop-color="#7c8188"/><stop offset="1" stop-color="#454a51"/></linearGradient>
</defs></svg>`;
function icone(code,heure){
  // beau temps : images fournies par Yanou (05/12/2026), dossier icones/
  const img={0:"soleil",1:"soleil-petit-nuage",2:"soleil-nuage",45:"soleil-brume",48:"soleil-brume"}[code];
  if(img){const nom=meteo(code)[1];return `<img src="/icones/${img}.png" width="34" height="28" style="object-fit:contain;vertical-align:middle" alt="${nom}" title="${nom}">`;}
  // soleil : disque dégradé avec reflet, liseré clair, 8 rayons en triangles arrondis
  const soleil=(x,y,r)=>{
    const rayons=[0,45,90,135,180,225,270,315].map(a=>{const t=a*Math.PI/180,c=Math.cos(t),s=Math.sin(t),b=r+1.5,p=r+6,l=2.5;
      const f=v=>v.toFixed(2);
      return `<path d="M${f(x+c*b-s*l)} ${f(y+s*b+c*l)} L${f(x+c*p)} ${f(y+s*p)} L${f(x+c*b+s*l)} ${f(y+s*b-c*l)}z"/>`}).join("");
    return `<g fill="url(#gRayon)" stroke="#f5b000" stroke-width=".8" stroke-linejoin="round">${rayons}</g><circle cx="${x}" cy="${y}" r="${r+.7}" fill="#fffbe2"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#gSol)" stroke="#f08c00" stroke-width=".6"/><ellipse cx="${x-r*.35}" cy="${y-r*.4}" rx="${r*.35}" ry="${r*.22}" fill="#fff" opacity=".55" transform="rotate(-30 ${x-r*.35} ${y-r*.4})"/>`;
  };
  // nuage : bosses rondes ; dessiné 2 fois (contour puis fond) pour n'avoir que le bord extérieur
  const formeNuage=`<circle cx="10" cy="18" r="5"/><circle cx="16.5" cy="13" r="6.5"/><circle cx="24" cy="14" r="5.5"/><circle cx="28.5" cy="19" r="4.5"/><rect x="9" y="16" width="20" height="7.5" rx="3.5"/>`;
  const nuage=(dx,dy,sc,g="gNuage")=>`<g transform="translate(${dx} ${dy}) scale(${sc})"><g fill="#5b6068" stroke="#5b6068" stroke-width="1.4">${formeNuage}</g><g fill="url(#${g})">${formeNuage}</g><ellipse cx="15" cy="11" rx="3.5" ry="1.6" fill="#fff" opacity=".6"/></g>`;
  // pluie : gouttes bleues penchées
  const pluie=(n,y0)=>Array.from({length:n},(_,k)=>{const x=9+k*(18/Math.max(1,n-1));return `<line x1="${x+1.4}" y1="${y0}" x2="${x-.6}" y2="${y0+4.5}" stroke="#1e6fd9" stroke-width="2.2" stroke-linecap="round"/>`}).join("");
  const flocons=y0=>[[10,y0],[18,y0+2],[26,y0]].map(([x,y])=>`<g stroke="#2a6db3" stroke-width="1.6" stroke-linecap="round"><line x1="${x-3}" y1="${y}" x2="${x+3}" y2="${y}"/><line x1="${x-1.5}" y1="${y-2.6}" x2="${x+1.5}" y2="${y+2.6}"/><line x1="${x-1.5}" y1="${y+2.6}" x2="${x+1.5}" y2="${y-2.6}"/></g>`).join("");
  const eclair=`<path d="M20 17 l-4.5 6.5 h3.4 l-2.4 5.5 7-8 h-3.6 l2.6-4z" fill="#ffd000" stroke="#d97a00" stroke-width="1" stroke-linejoin="round"/>`;
  let d;
  if(code==0) d=soleil(18,15,7.5);
  else if(code==1) d=soleil(16,13,7)+nuage(12,10,.55,"gNuageClair");
  else if(code==2) d=soleil(13,12,7)+nuage(5,5,.82);
  else if(code==3) d=nuage(-1,-1,1.05);
  else if(code==45||code==48) d=soleil(18,12.5,5.8)+[[5,29,19.5],[9,32,24],[4,27,28]].map(([x1,x2,y])=>`<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#4f555c" stroke-width="3.8" stroke-linecap="round"/><line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#d3d7dc" stroke-width="2.2" stroke-linecap="round"/>`).join("");
  else if(code>=51&&code<=57) d=nuage(0,-5,1)+pluie(2,21);
  else if(code==61) d=nuage(0,-5,1)+pluie(2,21);
  else if(code==63) d=nuage(0,-5,1)+pluie(3,21);
  else if(code==65||code==66||code==67) d=nuage(0,-5,1,"gNuageSombre")+pluie(4,21);
  else if(code>=80&&code<=82) d=soleil(24,10,5.5)+nuage(-2,-4,.9,code==82?"gNuageSombre":"gNuage")+pluie(code==80?2:code==81?3:4,20);
  else if((code>=71&&code<=77)||code==85||code==86) d=nuage(0,-5,1,"gNuageClair")+flocons(24);
  else if(code>=95) d=nuage(0,-6,1,"gNuageSombre")+eclair;
  else d=nuage(0,0,1);
  const nom=meteo(code)[1];
  return `<svg width="34" height="28" viewBox="0 0 36 30" role="img" aria-label="${nom}"><title>${nom}</title>${d}</svg>`;
}

const SOURCES=[["meteociel","Meteociel"],["meteofrance","Météo-France"],["agricole","Météo Agricole"],["languedoc","Météo Languedoc"]];

// ---------- Moyenne des 4 météos ----------
// pluie sans mm (Météo-France, Météo Languedoc) : quantité approchée sur 1h
const MM_NIVEAU={"sec":0,"faible":0.2,"modérée":0.7,"forte":1.7,"orage":1.7,"neige":0.3};
// Ciel de la moyenne (règle choisie par Yanou le 08/12/2026) : pas de vote, une vraie moyenne.
// - nuages : note par site (soleil 0, petit nuage 1, gros nuage avec soleil 2, tout gris 3 ; brouillard ou pluie comptent 3),
//   moyenne arrondie -> image la plus proche
// - brouillard, pluie, neige, orage : affichés seulement si au moins 2 sites l'annoncent
const estPluie=c=>(c>=51&&c<=67)||(c>=80&&c<=82), estNeige=c=>(c>=71&&c<=77)||c==85||c==86, estOrage=c=>c>=95;
const estBrume=c=>c==45||c==48;
function cielMoyen(L,mmMoyen){
  const codes=L.map(x=>x.code).filter(c=>c!=null);
  if(!codes.length) return 3;
  const n=f=>codes.filter(f).length;
  if(n(estOrage)>=2) return 95;
  if(n(estNeige)>=2) return 71;
  const pl=codes.filter(estPluie);
  if(pl.length>=2){
    // force de la pluie : millimètres moyens des sites qui annoncent de la pluie
    const mm=mmMoyen??0, averses=pl.filter(c=>c>=80).length*2>pl.length;
    if(averses) return mm<1?80:mm<3?81:82;
    return mm<1?61:mm<3?63:65;
  }
  if(n(estBrume)>=2) return 45;
  const note=c=>c==0?0:c==1?1:c==2?2:3;
  const m=codes.reduce((s,c)=>s+note(c),0)/codes.length;
  return [0,1,2,3][Math.round(m)];
}
function moyenneLignes(D,liste){
  const parHeure={};
  for(const [id] of (liste||SOURCES)){
    for(const l of ((D.sources[id]||{}).lignes||[])){
      (parHeure[l.t]=parHeure[l.t]||[]).push({id,...l});
    }
  }
  const lignes=[];
  for(const t of Object.keys(parHeure).sort()){
    const L=parHeure[t].filter(x=>x.temp!=null);
    if(L.length<2) continue;                       // au moins 2 sites
    const moy=a=>{const v=a.filter(x=>x!=null&&!isNaN(x)); return v.length?v.reduce((s,x)=>s+x,0)/v.length:null;};
    const temps=L.map(x=>x.temp);
    const pluies=L.map(x=>x.pluie!=null?x.pluie:(MM_NIVEAU[x.pluie_txt]??null));
    const rafs=L.map(x=>x.raf!=null?x.raf:(x.id!=="languedoc"&&x.moy!=null?x.moy*1.5:null));  // Météo Languedoc : pas de rafales
    // direction : moyenne sur le cercle
    const dirs=L.map(x=>x.dir).filter(x=>x!=null);
    let dir=null;
    if(dirs.length){const sx=dirs.reduce((s,d)=>s+Math.sin(d*Math.PI/180),0), cx=dirs.reduce((s,d)=>s+Math.cos(d*Math.PI/180),0); dir=(Math.atan2(sx,cx)*180/Math.PI+360)%360;}
    // ciel moyen (millimètres moyens des seuls sites qui annoncent de la pluie)
    const mmPluvieux=moy(L.filter(x=>estPluie(x.code)).map(x=>x.pluie!=null?x.pluie:(MM_NIVEAU[x.pluie_txt]??null)));
    const code=cielMoyen(L,mmPluvieux);
    // accord entre les sites
    const ecartT=Math.max(...temps)-Math.min(...temps);
    const pv=pluies.filter(x=>x!=null), pleut=pv.filter(x=>x>=0.3).length, sec=pv.length-pleut;
    const desaccordPluie=Math.min(pleut,sec);     // nombre de sites qui disent le contraire de la majorité
    const accord= ecartT<=3&&desaccordPluie==0 ? "oui" : ecartT<=5&&desaccordPluie<=1 ? "plutôt" : "non";
    lignes.push({t,temp:moy(temps),moy:moy(L.map(x=>x.moy)),raf:moy(rafs),pluie:moy(pluies),dir,code,
      n:L.length,accord,detail:`Températures : ${temps.map(Math.round).join(" / ")} °C · ${pleut} météo(s) annoncent de la pluie, ${sec} du sec`});
  }
  return lignes;
}

// Couleurs reprises du code de Meteociel (valeurs brutes, pas arrondies)
function couleurTemp(t){
  const pal=[[-99,"#CC99FF"],[-3,"#9999FF"],[-1,"#99CCFF"],[1,"#66FFFF"],[3,"#66FF99"],[5,"#66FF66"],[7,"#66FF00"],[9,"#BFFA0E"],[11,"#FFFF09"],[13,"#FFD700"],[15,"#FFB000"],[17,"#FF9900"],[20,"#FF6600"],[25,"#FF3300"],[30,"#CC0000"]];
  let c=pal[0][1]; for(const [s,col] of pal) if(t>=s) c=col; return c;
}
function couleurMoy(v){v=v??0;
  if(v<2.5) return "#FFFFFF"; if(v<7.5) return "#97E6FF"; if(v<12.5) return "#33CCFF"; if(v<20) return "#0099FF"; if(v<30) return "#00FF99"; if(v<40) return "#FFFF09"; return "#FF9900";}
function couleurRaf(v){v=v??0;
  if(v<2.5) return "#FFFFFF"; if(v<10) return "#97E6FF"; if(v<22.5) return "#33CCFF"; if(v<32.5) return "#0099FF"; if(v<45) return "#00FF99"; if(v<60) return "#FFFF09"; return "#FF9900";}
function couleurPluie(mm){
  if(mm<0.1) return null; if(mm<0.4) return "#aaffff"; if(mm<0.7) return "#88d8d8"; if(mm<1.2) return "#55cccc"; return "#0050aa";}  // mm en 1 heure
function couleurHum(h){
  if(h<50) return "#aaaab0"; if(h<65) return "#a0a0a0"; if(h<75) return "#959595"; if(h<85) return "#909090"; if(h<95) return "#858585"; return "#808080";}
const texteSur=c=>["#0050aa","#CC0000"].includes(c)?"#ffffff":"#000066";
function fleche(dir){ // flèche noire, 16 directions comme Meteociel, pointe là où va le vent
  const a=Math.round((dir??0)/22.5)*22.5;
  return `<svg width="18" height="18" viewBox="0 0 18 18" style="transform:rotate(${a}deg)"><path d="M9 17 L3.5 10.5 H7 V1 H11 V10.5 H14.5 Z" fill="#000"/></svg>`;
}
const COULEUR_ACCORD={"oui":"#66FF66","plutôt":"#FFFF09","non":"#FF9900"};
function tableMoyenne(L,total){
  const parJour={}; L.forEach(l=>{const j=l.t.slice(0,10); parJour[j]=(parJour[j]||0)+1;});
  const v5r=x=>x==null?"--":Math.round(x/5)*5;
  let c=`<table class="mc"><thead><tr class="tete"><td rowspan="2">Jour</td><td rowspan="2">Heure</td><td rowspan="2">Temp.</td><td colspan="3">Vent km/h</td><td rowspan="2">Pluie<br>sur 1h</td><td rowspan="2">Temps</td><td rowspan="2">D'accord ?</td></tr>
    <tr class="tete"><td>dir.</td><td>moy.</td><td>raf.</td></tr></thead><tbody>`;
  let prec="", n=-1;
  L.forEach(x=>{
    const t=new Date(x.t), j=x.t.slice(0,10), nouveau=j!==prec; prec=j; if(nouveau) n++;
    const ct=couleurTemp(x.temp), cm=couleurMoy(x.moy), cr=couleurRaf(x.raf), cp=x.pluie==null?null:couleurPluie(x.pluie);
    c+=`<tr style="background:${n%2?"#DDEEFF":"#CCFFFF"}">`;
    if(nouveau) c+=`<td class="jour" rowspan="${parJour[j]}"><span>${JOURS[t.getDay()].replace(".","")}<br>${t.getDate()}</span></td>`;
    c+=`<td>${String(t.getHours()).padStart(2,"0")}:00</td>`+
      `<td class="c" style="background:${ct};color:${texteSur(ct)}">${Math.round(x.temp)} °C</td>`+
      (x.dir==null?`<td class="c">--</td>`:`<td class="c dir" style="background:${cm}">${fleche(x.dir)}</td>`)+
      `<td class="c" style="background:${x.moy==null?"transparent":cm}">${v5r(x.moy)}</td>`+
      `<td class="c" style="background:${x.raf==null?"transparent":cr}">${v5r(x.raf)}</td>`+
      (cp?`<td class="c" style="background:${cp};color:${texteSur(cp)}">${x.pluie.toFixed(1)} mm</td>`:`<td class="c">--</td>`)+
      `<td class="ico">${icone(x.code,t.getHours())}</td>`+
      `<td class="c" style="background:${COULEUR_ACCORD[x.accord]};font-weight:bold" title="${x.detail}">${x.accord}</td></tr>`;
  });
  return c+`</tbody></table>`;
}
