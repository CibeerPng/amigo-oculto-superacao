// ================== CONFIGURAÇÃO ==================
// Endereço do Realtime Database do Firebase (termina em firebaseio.com ou firebasedatabase.app)
const FIREBASE_URL = "https://amigo-oculto-superacao-default-rtdb.firebaseio.com";
const CAMINHO = "amigoOculto2026";

// Fotos na pasta "fotos". c = [centro do rosto X%, Y%, zoom] para enquadrar no círculo
const PESSOAS = [
  {nome:"Maykon",     foto:"fotos/maykon.webp",     c:[50,45,1.15]},
  {nome:"Arthur",     foto:"fotos/arthur.png",      c:[44,24,2]},
  {nome:"Elizangela", foto:"fotos/elizangela.webp", c:[54,37,2.8]},
  {nome:"Flaviane",   foto:"fotos/flaviane.png",    c:[50,42,1.15]},
  {nome:"Taynara",    foto:"fotos/taynara.webp",    c:[55,33,1.6]},
  {nome:"Thainá",     foto:"fotos/thaina.png",      c:[45,40,2.7]},
  {nome:"Thais",      foto:"fotos/thais.png",       c:[33,23,2.3]},
  {nome:"Debora",     foto:"fotos/debora.png",      c:[58,23,2.3]},
  {nome:"Tinho",      foto:"fotos/tinho.webp",      c:[30,30,3.8]},
  {nome:"Paulo",      foto:"fotos/paulo.webp",      c:[57,14,3.4]},
  {nome:"Ítalo",      foto:"fotos/italo.webp",      c:[70,34,2.3]},
  {nome:"Duda",       foto:"fotos/duda.webp",       c:[49,31,1.6]},
];
// Centraliza o rosto (ponto c) no círculo, com zoom, sem deixar bordas vazias
function enquadrar(img){
  const p = PESSOAS[+img.dataset.p]; if(!p || !p.c || !img.naturalWidth) return;
  const [fx,fy,z] = [p.c[0]/100, p.c[1]/100, p.c[2]];
  const a = img.naturalWidth / img.naturalHeight;
  let px, py, x0=0, x1=1, y0=0, y1=1;
  if(a < 1){ const H=1/a; y0=(1-H)/2; y1=y0+H; px=fx; py=y0+fy*H; }
  else     { const W=a;   x0=(1-W)/2; x1=x0+W; px=x0+fx*W; py=fy; }
  const m = .5/z;
  px = Math.min(Math.max(px, x0+m), x1-m); py = Math.min(Math.max(py, y0+m), y1-m);
  img.style.transform = `scale(${z}) translate(${(.5-px)*100}%, ${(.5-py)*100}%)`;
}
const BASE = window.BASE || "";
const DB_URL = (new URLSearchParams(location.search).get("db") || FIREBASE_URL).replace(/\/$/,"");

// ================== BANCO (Firebase REST) ==================
const k = "NataL-Superacao";
function xor(s){ let o=""; for(let i=0;i<s.length;i++) o+=String.fromCharCode(s.charCodeAt(i)^k.charCodeAt(i%k.length)); return o; }
const cifra   = arr => btoa(xor(JSON.stringify(arr)));
const decifra = s => { try{ return JSON.parse(xor(atob(s))); }catch(e){ return null; } };
// textos (com acentos/emoji) embaralhados para não ficarem legíveis no banco
const fechaTexto = t => btoa(xor(unescape(encodeURIComponent(t))));
const abreTexto  = s => { try{ return decodeURIComponent(escape(xor(atob(s)))); }catch(e){ return ""; } };

const Banco = {
  ok(){ return !!DB_URL; },
  url(p=""){ return `${DB_URL}/${CAMINHO}${p}.json`; },
  async ler(){
    const r = await fetch(this.url(), {cache:"no-store"});
    if(!r.ok) throw new Error("Falha ao ler ("+r.status+")");
    const v = await r.json();
    if(!v || !v.par) return null;
    const par = decifra(v.par2 || v.par); // par2 = sorteio com os membros novos
    if(!Array.isArray(par) || par.length!==PESSOAS.length) return null;
    const feito = {}, desejos = {};
    if(v.feito) for(const [i,t] of Object.entries(v.feito)) if(t) feito[+i]=t;
    if(v.desejos) for(const [i,t] of Object.entries(v.desejos)){ const d = abreTexto(t); if(d) desejos[+i]=d; }
    return {id:v.id, par, feito, desejos};
  },
  async novo(){
    const ordem = embaralhar(PESSOAS.map((_,i)=>i));
    const par = new Array(PESSOAS.length);
    ordem.forEach((g,j)=>{ par[g] = ordem[(j+1)%ordem.length]; }); // ciclo único: ninguém tira a si mesmo
    // PATCH: troca o sorteio mas mantém as listas de desejos já escritas
    const st = {id: Date.now().toString(36), par: cifra(par), par2: null, feito: null};
    const r = await fetch(this.url(), {method:"PATCH", body: JSON.stringify(st)});
    if(!r.ok) throw new Error("Falha ao salvar ("+r.status+")");
  },
  async salvarDesejo(i, texto){
    texto = (texto||"").trim().slice(0, 600);
    const r = await fetch(this.url("/desejos/"+i), texto ? {method:"PUT", body: JSON.stringify(fechaTexto(texto))} : {method:"DELETE"});
    if(!r.ok) throw new Error("Falha ao salvar ("+r.status+")");
  },
  // Marca que a pessoa i sorteou. Retorna false se ela já tinha sorteado.
  async marcar(i){
    const u = this.url("/feito/"+i);
    try{
      const r = await fetch(u, {headers:{"X-Firebase-ETag":"true"}, cache:"no-store"});
      const etag = r.headers.get("ETag"); const atual = await r.json();
      if(atual) return false;
      if(etag){
        const w = await fetch(u, {method:"PUT", headers:{"if-match":etag}, body: JSON.stringify(Date.now())});
        if(w.status===412) return false;
        if(w.ok) return true;
      }
    }catch(e){ /* cai no modo simples abaixo */ }
    const w = await fetch(u, {method:"PUT", body: JSON.stringify(Date.now())});
    if(!w.ok) throw new Error("Falha ao salvar ("+w.status+")");
    return true;
  }
};

function embaralhar(a){ a=a.slice(); for(let i=a.length-1;i>0;i--){const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1); [a[i],a[j]]=[a[j],a[i]];} return a; }

// ================== VISUAL ==================
function iniciais(n){ return n.normalize("NFD").replace(/[̀-ͯ]/g,"").slice(0,1).toUpperCase(); }
function imgHTML(p){ return `<img src="${BASE+p.foto}" alt="" data-p="${PESSOAS.indexOf(p)}" onload="enquadrar(this)" onerror="this.remove()">`; }
function avatarHTML(p, cls="avatar"){ return `<div class="${cls}">${iniciais(p.nome)}${imgHTML(p)}</div>`; }
PESSOAS.forEach(p=>{ const i=new Image(); i.src=BASE+p.foto; });

function toast(t){ const el=document.getElementById("toast"); el.textContent=t; el.classList.add("on"); clearTimeout(el._t); el._t=setTimeout(()=>el.classList.remove("on"),2200); }

// Neve + luzes
(function(){
  const c = document.getElementById("neve"), x = c.getContext("2d"); let W,H,f=[];
  function tam(){ W=c.width=innerWidth; H=c.height=innerHeight; const n=Math.min(140, Math.floor(W*H/9000));
    f = Array.from({length:n},()=>({x:Math.random()*W,y:Math.random()*H,r:Math.random()*2.6+.8,v:Math.random()*.8+.3,d:Math.random()*6.28})); }
  addEventListener("resize", tam); tam();
  (function loop(){ x.clearRect(0,0,W,H); x.fillStyle="rgba(255,255,255,.85)";
    for(const q of f){ q.y+=q.v; q.d+=.01; q.x+=Math.sin(q.d)*.4; if(q.y>H){q.y=-5;q.x=Math.random()*W;}
      x.beginPath(); x.arc(q.x,q.y,q.r,0,6.28); x.fill(); }
    requestAnimationFrame(loop); })();
  document.querySelector(".luzes").innerHTML = "<span></span>".repeat(Math.max(10, Math.floor(Math.min(innerWidth,960)/40)));
})();

// Modal de sorteio (injetado)
document.body.insertAdjacentHTML("beforeend", `
<div class="modal" id="modal" role="dialog" aria-modal="true">
  <div class="cartao">
    <button class="fechar" id="btnFechar" aria-label="Fechar">✕</button>
    <p class="ola">Olá, <b id="mNome"></b>! 🎄</p>
    <div class="roleta" id="roleta"><span class="presente">🎁</span></div>
    <p class="resultado-txt" id="mTxt"></p>
    <div class="resultado-nome" id="mResultado"></div>
    <div class="desejo" id="mDesejo" hidden>
      <h3>🎁 Lista de desejos de <span id="mDesejoNome"></span></h3>
      <p id="mDesejoTxt"></p>
    </div>
    <div id="mMeu" hidden></div>
    <div style="margin-top:14px">
      <button class="botao" id="btnSortear">✨ Sortear!</button>
      <button class="botao" id="btnPronto" hidden>🤫 Pronto, fechar</button>
    </div>
  </div>
</div>
<button class="som" id="btnSom" title="Som">🔔</button>
<div class="toast" id="toast"></div>`);

const $ = id => document.getElementById(id);
let girando = false, atual = null;
function pintarRoleta(p){ $("roleta").innerHTML = iniciais(p.nome) + imgHTML(p); }

// abre o modal. antesDeSortear(): async, retorna true para continuar (ex.: grava no banco)
function abrirSorteio({giver, receiver, antesDeSortear, depois, jaRevelado}){
  atual = {giver, receiver, antesDeSortear, depois};
  $("mDesejo").hidden = true; $("mMeu").hidden = true;
  $("mNome").textContent = PESSOAS[giver].nome;
  $("roleta").innerHTML = '<span class="presente">🎁</span>'; $("roleta").classList.remove("revelado");
  $("mTxt").textContent = jaRevelado ? "Quer ver de novo quem você tirou?" : "Pronto para descobrir quem você tirou?";
  $("mResultado").textContent = "";
  $("btnSortear").hidden = false; $("btnSortear").textContent = jaRevelado ? "👀 Mostrar" : "✨ Sortear!";
  $("btnPronto").hidden = true; $("btnFechar").hidden = false;
  $("modal").classList.add("aberto");
}
$("btnFechar").onclick = ()=>{ if(!girando) $("modal").classList.remove("aberto"); };
$("btnPronto").onclick = ()=>{ $("modal").classList.remove("aberto"); atual?.depois?.(); };
$("btnSortear").onclick = async ()=>{
  if(girando) return; girando = true;
  $("btnSortear").hidden = true; $("btnFechar").hidden = true;
  $("mTxt").textContent = "Sorteando... 🥁";
  if(atual.antesDeSortear){
    let ok = false;
    try{ ok = await atual.antesDeSortear(); }catch(e){ toast("Sem conexão. Tente de novo."); }
    if(!ok){ girando = false; $("modal").classList.remove("aberto"); atual?.depois?.(); return; }
  }
  const outros = PESSOAS.map((_,i)=>i).filter(i=>i!==atual.giver);
  let passo=0, atraso=60, ult=-1;
  (function gira(){
    let q; do{ q = outros[Math.floor(Math.random()*outros.length)]; }while(q===ult);
    ult = q; pintarRoleta(PESSOAS[q]); tick();
    $("mResultado").textContent = PESSOAS[q].nome; $("mResultado").style.opacity = .45;
    passo++; atraso *= 1.09;
    if(passo < 26) setTimeout(gira, atraso); else setTimeout(revelar, 350);
  })();
};
function revelar(){
  const p = PESSOAS[atual.receiver];
  pintarRoleta(p);
  const r = $("roleta"); r.classList.remove("revelado"); void r.offsetWidth; r.classList.add("revelado");
  $("mTxt").textContent = "Você tirou...";
  $("mResultado").textContent = p.nome + "! 🎉"; $("mResultado").style.opacity = 1;
  festa(); jingle();
  girando = false; $("btnPronto").hidden = false;
  mostrarDesejos();
}
async function mostrarDesejos(){
  const {giver, receiver} = atual;
  let st = null; try{ st = await Banco.ler(); }catch(e){}
  if(!st || atual.giver !== giver) return;
  $("mDesejoNome").textContent = PESSOAS[receiver].nome;
  const d = st.desejos[receiver];
  $("mDesejoTxt").textContent = d || `${PESSOAS[receiver].nome} ainda não escreveu a lista. Volte neste link mais tarde para ver! 😉`;
  $("mDesejoTxt").classList.toggle("vazio", !d);
  $("mDesejo").hidden = false;
  montarEditor($("mMeu"), giver, st.desejos[giver] || "");
  $("mMeu").hidden = false;
}
// Editor da própria lista de desejos (só quem tirou a pessoa consegue ver o texto)
function montarEditor(box, i, texto){
  box.className = "desejo meu";
  box.innerHTML = `<h3>✍️ A sua lista de desejos</h3>
    <p class="mini-dica">Escreva o que você gostaria de ganhar. Só quem tirou você vai ver. 🤫</p>
    <textarea maxlength="600" rows="4" placeholder="Ex.: perfume, livro, chocolate... Roupa tamanho M, calçado 37"></textarea>
    <div class="linha-salvar"><span class="cont"></span><button class="mini salvar">💾 Salvar minha lista</button></div>`;
  const ta = box.querySelector("textarea"), cont = box.querySelector(".cont"), bt = box.querySelector(".salvar");
  ta.value = texto;
  const conta = ()=>{ cont.textContent = ta.value.length + "/600"; };
  ta.oninput = conta; conta();
  bt.onclick = async ()=>{
    bt.disabled = true; bt.textContent = "Salvando...";
    try{ await Banco.salvarDesejo(i, ta.value); toast(ta.value.trim() ? "Lista salva! 🎁" : "Lista apagada."); }
    catch(e){ toast("Não consegui salvar. Tente de novo."); }
    bt.disabled = false; bt.textContent = "💾 Salvar minha lista";
  };
}
function festa(){
  if(typeof confetti!=="function") return;
  const cores = ["#5B120C","#D1A488","#A8826A","#ffffff","#ffd36b","#1f6b4a","#ff5a4e"];
  confetti({particleCount:160, spread:90, origin:{y:.6}, colors:cores, zIndex:100});
  const fim = Date.now()+2600;
  (function frame(){
    confetti({particleCount:5, angle:60, spread:60, origin:{x:0,y:.7}, colors:cores, zIndex:100});
    confetti({particleCount:5, angle:120, spread:60, origin:{x:1,y:.7}, colors:cores, zIndex:100});
    if(Date.now()<fim) requestAnimationFrame(frame);
  })();
  setTimeout(()=>confetti({particleCount:80, spread:360, startVelocity:30, origin:{y:.35}, shapes:["star"], colors:["#ffd36b","#D1A488","#fff"], zIndex:100}), 700);
}

// Som
let som = true, ctx = null;
function ac(){ if(!ctx){ try{ ctx = new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} } return ctx; }
function nota(f,t,d,v=.18,tipo="triangle"){ const c=ac(); if(!c) return; const o=c.createOscillator(), g=c.createGain(); o.type=tipo; o.frequency.value=f;
  g.gain.setValueAtTime(0,c.currentTime+t); g.gain.linearRampToValueAtTime(v,c.currentTime+t+.01); g.gain.exponentialRampToValueAtTime(.001,c.currentTime+t+d);
  o.connect(g).connect(c.destination); o.start(c.currentTime+t); o.stop(c.currentTime+t+d+.05); }
function tick(){ if(som) nota(1200+Math.random()*400,0,.06,.08,"square"); }
function jingle(){ if(!som) return; const E=659,G=784,C=523,D=587,b=.18; let t=0;
  [[E,1],[E,1],[E,2],[E,1],[E,1],[E,2],[E,1],[G,1],[C,1.5],[D,.5],[E,4]].forEach(([f,d])=>{ nota(f,t,b*d*.95); nota(f*2,t,b*d*.6,.04,"sine"); t+=b*d; }); }
$("btnSom").onclick = e=>{ som=!som; e.currentTarget.textContent = som?"🔔":"🔕"; if(som){ ac(); tick(); } };

// Grade de pessoas
function gradeHTML(st, rotuloFeito="✓ já sorteou"){
  return PESSOAS.map((p,i)=>{
    const ok = !!st.feito[i];
    return `<button class="pessoa" data-i="${i}" ${ok?"disabled":""}>${ok?`<span class="ok">${rotuloFeito}</span>`:""}${avatarHTML(p)}<div class="nome">${p.nome}</div></button>`;
  }).join("");
}
