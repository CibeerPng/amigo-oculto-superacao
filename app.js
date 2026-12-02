// ================== CONFIGURAÇÃO ==================
// Endereço do Realtime Database do Firebase (termina em firebaseio.com ou firebasedatabase.app)
const FIREBASE_URL = "https://amigo-oculto-superacao-default-rtdb.firebaseio.com";
const CAMINHO = "amigoOculto2026";

// Fotos: salve na pasta "fotos" com o nome indicado (ex.: fotos/maykon.jpg)
const PESSOAS = [
  {nome:"Maykon",     foto:"fotos/maykon.jpg"},
  {nome:"Arthur",     foto:"fotos/arthur.jpg"},
  {nome:"Elizangela", foto:"fotos/elizangela.jpg"},
  {nome:"Flaviane",   foto:"fotos/flaviane.jpg"},
  {nome:"Taynara",    foto:"fotos/taynara.jpg"},
  {nome:"Thainá",     foto:"fotos/thaina.jpg"},
  {nome:"Thais",      foto:"fotos/thais.jpg"},
  {nome:"Debora",     foto:"fotos/debora.jpg"},
  {nome:"Tinho",      foto:"fotos/tinho.jpg"},
  {nome:"Paulo",      foto:"fotos/paulo.jpg"},
];
const BASE = window.BASE || "";
const DB_URL = (new URLSearchParams(location.search).get("db") || FIREBASE_URL).replace(/\/$/,"");

// ================== BANCO (Firebase REST) ==================
const k = "NataL-Superacao";
function xor(s){ let o=""; for(let i=0;i<s.length;i++) o+=String.fromCharCode(s.charCodeAt(i)^k.charCodeAt(i%k.length)); return o; }
const cifra   = arr => btoa(xor(JSON.stringify(arr)));
const decifra = s => { try{ return JSON.parse(xor(atob(s))); }catch(e){ return null; } };

const Banco = {
  ok(){ return !!DB_URL; },
  url(p=""){ return `${DB_URL}/${CAMINHO}${p}.json`; },
  async ler(){
    const r = await fetch(this.url(), {cache:"no-store"});
    if(!r.ok) throw new Error("Falha ao ler ("+r.status+")");
    const v = await r.json();
    if(!v || !v.par) return null;
    const par = decifra(v.par);
    if(!Array.isArray(par) || par.length!==PESSOAS.length) return null;
    const feito = {};
    if(v.feito) for(const [i,t] of Object.entries(v.feito)) if(t) feito[+i]=t;
    return {id:v.id, par, feito};
  },
  async novo(){
    const ordem = embaralhar(PESSOAS.map((_,i)=>i));
    const par = new Array(PESSOAS.length);
    ordem.forEach((g,j)=>{ par[g] = ordem[(j+1)%ordem.length]; }); // ciclo único: ninguém tira a si mesmo
    const st = {id: Date.now().toString(36), par: cifra(par), feito: null};
    const r = await fetch(this.url(), {method:"PUT", body: JSON.stringify(st)});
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
function avatarHTML(p, cls="avatar"){ return `<div class="${cls}">${iniciais(p.nome)}<img src="${BASE+p.foto}" alt="" onerror="this.remove()"></div>`; }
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
function pintarRoleta(p){ $("roleta").innerHTML = iniciais(p.nome) + `<img src="${BASE+p.foto}" alt="" onerror="this.remove()">`; }

// abre o modal. antesDeSortear(): async, retorna true para continuar (ex.: grava no banco)
function abrirSorteio({giver, receiver, antesDeSortear, depois, jaRevelado}){
  atual = {giver, receiver, antesDeSortear, depois};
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
