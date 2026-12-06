// ---------- Voix : lit à voix haute les réponses de l'assistant ----------
// Voix naturelle Microsoft (Vivienne) via /api/voix, comme le tableau de bord de Yanou ; sinon la voix du navigateur.
// Sous chaque réponse : un bouton « 🔊 Écouter » (« ⏹ Arrêter » pendant la lecture). Une seule lecture à la fois.
// Si la question a été posée au micro (dictee.js met form.dataset.parle="1"), la réponse est lue toute seule.
(function(){
  const synth=window.speechSynthesis||null;

  const css=document.createElement("style");
  css.textContent=`.bulle .ecouter{display:block;margin-top:8px;font:600 17px system-ui,sans-serif!important;background:#fff!important;color:#1f2937!important;border:2px solid #cbd5e1!important;border-radius:10px!important;padding:8px 16px!important;min-height:44px;cursor:pointer;white-space:nowrap}
.bulle .ecouter.lit{background:#dc2626!important;border-color:#dc2626!important;color:#fff!important}`;
  document.head.appendChild(css);

  // la plus belle voix française disponible
  let voix=null;
  function choisirVoix(){
    const fr=synth.getVoices().filter(v=>/^fr(-|_|$)/i.test(v.lang));
    voix=fr.find(v=>/natural|online/i.test(v.name)&&/fr-FR/i.test(v.lang))
      ||fr.find(v=>/google/i.test(v.name)&&/fr-FR/i.test(v.lang))
      ||fr.find(v=>/fr-FR/i.test(v.lang))||fr[0]||null;
  }
  if(synth){ choisirVoix(); synth.addEventListener?.("voiceschanged",choisirVoix); }

  // texte prêt à dire : sans ** ni puces, un retour à la ligne = une pause
  function nettoyer(t){
    return t.replace(/\*\*|__|`|#+\s/g,"")
      .split(/\n+/).map(l=>l.replace(/^\s*([-•*–]|\d+[.)])\s+/,"").trim()).filter(Boolean)
      .map(l=>/[.!?:;…]$/.test(l)?l:l+".").join(" ");
  }

  const audio=new Audio();
  let boutonActif=null, lecture=0; // lecture : numéro de la lecture en cours (une seule à la fois)
  function arreter(){
    lecture++; audio.pause(); if(synth) synth.cancel();
    if(boutonActif){ boutonActif.classList.remove("lit"); boutonActif.textContent="🔊 Écouter"; boutonActif=null; }
  }
  async function lire(texte,bouton){
    arreter(); const moi=lecture;
    boutonActif=bouton; bouton.classList.add("lit"); bouton.textContent="⏹ Arrêter";
    const fin=()=>{ if(lecture===moi) arreter(); };
    const propre=nettoyer(texte);
    try{ // 1) voix naturelle Microsoft
      const r=await fetch("/api/voix",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({texte:propre})});
      if(!r.ok) throw new Error("voix "+r.status);
      const url=URL.createObjectURL(await r.blob()); if(lecture!==moi) return;
      audio.src=url; audio.onended=fin; audio.onerror=fin; await audio.play();
    }catch(e){ // 2) voix du navigateur
      if(lecture!==moi) return;
      if(!synth||!window.SpeechSynthesisUtterance) return fin();
      const u=new SpeechSynthesisUtterance(propre);
      u.lang="fr-FR"; u.rate=0.95; if(voix) u.voice=voix;
      u.onend=u.onerror=fin; synth.speak(u);
    }
  }

  // texte de la bulle, sans le bouton
  const texteBulle=b=>[...b.childNodes].filter(n=>!(n.classList&&n.classList.contains("ecouter"))).map(n=>n.textContent).join("").trim();
  // réponse finie : pas une attente (« … », « Je regarde les 4 météos… »)
  const finie=b=>!b.classList.contains("attente")&&!/…$/.test(texteBulle(b))&&texteBulle(b)!=="";

  function suivre(fil,form){
    let lireApres=-1; // index de bulle à partir duquel lire tout seul (question posée au micro)
    if(form) form.addEventListener("submit",()=>{
      if(form.dataset.parle==="1"){ lireApres=fil.querySelectorAll(".bulle").length; }
      delete form.dataset.parle;
    },true);
    function regarder(){
      fil.querySelectorAll(".bulle.lui").forEach(b=>{
        if(b.querySelector(".ecouter")||!finie(b)) return;
        const bouton=document.createElement("button");
        bouton.type="button"; bouton.className="ecouter"; bouton.textContent="🔊 Écouter";
        bouton.setAttribute("aria-label","Écouter la réponse à voix haute");
        bouton.onclick=()=>{ if(boutonActif===bouton) arreter(); else lire(texteBulle(b),bouton); };
        b.appendChild(bouton);
        const i=[...fil.querySelectorAll(".bulle")].indexOf(b);
        if(lireApres>=0&&i>=lireApres){ lireApres=-1; lire(texteBulle(b),bouton); }
      });
    }
    new MutationObserver(regarder).observe(fil,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["class"]});
    regarder();
  }

  const go=()=>{
    const f1=document.getElementById("fil"); if(f1) suivre(f1,document.getElementById("question"));
    const f2=document.getElementById("chatFil"); if(f2) suivre(f2,document.getElementById("chatForm"));
  };
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",go); else go();
})();
