// ---------- Dictée vocale gratuite (reconnaissance de la voix intégrée à Chrome / Edge) ----------
// Ajoute un bouton micro dans chaque formulaire listé : on parle, le texte s'écrit, puis la question part toute seule.
(function(){
  const Reco=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Reco) return; // navigateur sans dictée (ex. Firefox) : pas de bouton

  const css=document.createElement("style");
  css.textContent=`form.avecMicro{flex-wrap:wrap}
form .micro{order:-1;flex:1 0 100%;font:600 18px system-ui,sans-serif!important;background:#fff!important;color:#1f2937!important;border:2px solid #cbd5e1!important;border-radius:10px;padding:12px!important;cursor:pointer}
form .micro.ecoute{background:#dc2626!important;border-color:#dc2626!important;color:#fff!important;animation:microPulse 1.2s infinite}
@keyframes microPulse{50%{opacity:.75}}`;
  document.head.appendChild(css);

  function brancher(form){
    const champ=form.querySelector("input"), envoyer=form.querySelector("button:not(.micro)");
    if(!champ||!envoyer) return;
    const bouton=document.createElement("button");
    bouton.type="button"; bouton.className="micro"; bouton.textContent="🎤 Parler au lieu d'écrire";
    bouton.setAttribute("aria-label","Dire ma question à voix haute");
    form.insertBefore(bouton,envoyer); form.classList.add("avecMicro");

    const indice=champ.placeholder;
    let reco=null, texte="", souci="";

    function fin(){
      reco=null; bouton.classList.remove("ecoute"); bouton.textContent="🎤 Parler au lieu d'écrire";
      champ.placeholder=souci||indice;
      if(texte.trim()){ champ.value=texte.trim(); form.requestSubmit(); }
      texte=""; souci="";
    }

    bouton.onclick=()=>{
      if(reco){ reco.stop(); return; } // deuxième clic : on arrête et on envoie
      reco=new Reco(); reco.lang="fr-FR"; reco.interimResults=true; reco.continuous=false;
      texte=""; champ.value="";
      bouton.classList.add("ecoute"); bouton.textContent="⏹ J'ai fini de parler"; champ.placeholder="Je t'écoute, parle…";
      reco.onresult=e=>{ texte=[...e.results].map(r=>r[0].transcript).join(""); champ.value=texte; };
      reco.onerror=e=>{
        texte=""; champ.value="";
        if(e.error==="not-allowed"||e.error==="service-not-allowed") souci="Micro bloqué : clique sur le cadenas à gauche de l'adresse et autorise le micro.";
        else if(e.error==="no-speech") souci="Je n'ai rien entendu. Réessaie en parlant plus fort.";
        else if(e.error==="audio-capture") souci="Aucun micro trouvé sur cet ordinateur.";
        else if(e.error==="network") souci="La dictée a besoin d'internet. Vérifie la connexion.";
      };
      reco.onend=fin;
      try{ reco.start(); }catch(err){ fin(); }
    };
  }

  const go=()=>document.querySelectorAll("form#question, form#chatForm").forEach(brancher);
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",go); else go();
})();
