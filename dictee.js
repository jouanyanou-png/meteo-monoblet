// ---------- Dictée vocale gratuite (reconnaissance de la voix intégrée à Chrome / Edge) ----------
// Ajoute un bouton micro dans chaque formulaire listé : on parle, le texte s'écrit, on envoie avec ➤.
(function(){
  const Reco=window.SpeechRecognition||window.webkitSpeechRecognition;


  const css=document.createElement("style");
  css.textContent=`form .micro{flex:none;width:50px;height:50px;padding:0!important;font-size:22px!important;background:#fff!important;color:#1f2937!important;border:2px solid #cbd5e1!important;border-radius:12px!important;cursor:pointer}
form .micro.ecoute{background:#dc2626!important;border-color:#dc2626!important;color:#fff!important;animation:microPulse 1.2s infinite}
@keyframes microPulse{50%{opacity:.75}}`;
  document.head.appendChild(css);

  function brancher(form){
    const champ=form.querySelector("textarea,input"), envoyer=form.querySelector("button:not(.micro)");
    if(!champ||!envoyer) return;
    // La zone de texte grandit avec ce qu'on dit ou écrit ; Entrée envoie, Maj+Entrée va à la ligne
    const grandir=()=>{ if(champ.tagName!=="TEXTAREA") return; champ.style.height="auto"; champ.style.height=champ.scrollHeight+4+"px"; champ.scrollTop=champ.scrollHeight; };
    champ.addEventListener("input",grandir);
    champ.addEventListener("keydown",e=>{ if(e.key==="Enter"&&!e.shiftKey&&champ.tagName==="TEXTAREA"){ e.preventDefault(); form.requestSubmit(); } });
    form.addEventListener("submit",()=>setTimeout(grandir,0));
    if(!Reco) return; // navigateur sans dictée (ex. Firefox) : pas de bouton micro
    const bouton=document.createElement("button");
    bouton.type="button"; bouton.className="micro"; bouton.textContent="🎤"; bouton.title="Parler au lieu d'écrire";
    bouton.setAttribute("aria-label","Dire ma question à voix haute");
    form.insertBefore(bouton,envoyer);

    const indice=champ.placeholder;
    // Le micro écoute jusqu'à ce qu'on appuie : ⏹ coupe (le texte reste), ➤ envoie. Un silence n'envoie rien.
    let reco=null, actif=false, base="", souci="";

    function remettre(){
      bouton.classList.remove("ecoute"); bouton.textContent="🎤"; bouton.title="Parler au lieu d'écrire";
      champ.placeholder=souci||indice; souci="";
    }
    function arreter(){ actif=false; if(reco){ const r=reco; reco=null; try{ r.abort(); }catch(e){} } remettre(); }

    function ecouter(){
      reco=new Reco(); reco.lang="fr-FR"; reco.interimResults=true; reco.continuous=true;
      const r=reco;
      r.onresult=e=>{ if(r!==reco) return;
        const dit=[...e.results].map(x=>x[0].transcript).join("").trim();
        champ.value=(base+" "+dit).trim(); grandir(); };
      r.onerror=e=>{
        if(e.error==="not-allowed"||e.error==="service-not-allowed") souci="Micro bloqué : clique sur le cadenas à gauche de l'adresse et autorise le micro.";
        else if(e.error==="audio-capture") souci="Aucun micro trouvé sur cet ordinateur.";
        else if(e.error==="network") souci="La dictée a besoin d'internet. Vérifie la connexion.";
        else return; // silence ou coupure : on continue d'écouter
        actif=false;
      };
      r.onend=()=>{ if(r!==reco) return;
        base=champ.value;                       // on garde ce qui a été dit
        if(actif){ try{ ecouter(); }catch(e){ arreter(); } } // Chrome coupe après un silence : on relance
        else { reco=null; remettre(); }
      };
      r.start();
    }

    bouton.onclick=()=>{
      if(actif){ actif=false; if(reco) reco.stop(); return; } // ⏹ : on coupe, le texte reste dans le champ
      actif=true; base=champ.value.trim(); form.dataset.parle="1"; // voix.js lira la réponse
      bouton.classList.add("ecoute"); bouton.textContent="⏹"; bouton.title="Couper le micro"; champ.placeholder="Je t'écoute, parle… puis appuie sur ➤";
      try{ ecouter(); }catch(err){ arreter(); }
    };
    form.addEventListener("submit",()=>{ if(actif||reco) arreter(); }); // ➤ : coupe le micro, la question part
  }

  const go=()=>document.querySelectorAll("form#question, form#chatForm").forEach(brancher);
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",go); else go();
})();
