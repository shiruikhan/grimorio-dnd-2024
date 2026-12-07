(function(){
"use strict";
const MAGIAS = window.MAGIAS || [];
const CLASSES = ["Bardo","Bruxo","Clérigo","Druida","Feiticeiro","Guardião","Mago","Paladino"];
const SCHOOL_VAR = {"Abjuração":"--abj","Adivinhação":"--adv","Encantamento":"--enc","Evocação":"--evo","Ilusão":"--ilu","Invocação":"--inv","Necromancia":"--nec","Transmutação":"--tra"};
const SCHOOL_HEX = {"Abjuração":"#2f5d8a","Adivinhação":"#6b4e9e","Encantamento":"#a83b7a","Evocação":"#9e2b25","Ilusão":"#5b3f93","Invocação":"#b5651d","Necromancia":"#3f6b3a","Transmutação":"#1f7a7a"};
function schoolHex(s){ return SCHOOL_HEX[s]||"#7a1f2b"; }

function loadSelectedClasses(){
  try{
    const arr = JSON.parse(localStorage.getItem("grim_classes")||"null");
    if(Array.isArray(arr) && arr.length) return new Set(arr.filter(c=>CLASSES.includes(c)));
  }catch(e){}
  const legacy = localStorage.getItem("grim_classe");
  return new Set([legacy && CLASSES.includes(legacy) ? legacy : "Mago"]);
}
function saveSelectedClasses(){ localStorage.setItem("grim_classes", JSON.stringify([...state.classes])); }

function loadFilters(){
  try{
    const f = JSON.parse(localStorage.getItem("grim_filters")||"null");
    if(!f || typeof f!=="object") return;
    if(Array.isArray(f.levels)) state.levels = new Set(f.levels.filter(n=>Number.isInteger(n)&&n>=0&&n<=9));
    if(typeof f.school==="string") state.school = f.school;
    state.ritual = !!f.ritual; state.conc = !!f.conc; state.material = !!f.material;
    state.known = !!f.known; state.homebrew = !!f.homebrew;
  }catch(e){}
}
function saveFilters(){
  localStorage.setItem("grim_filters", JSON.stringify({
    levels:[...state.levels], school:state.school, ritual:state.ritual,
    conc:state.conc, material:state.material, known:state.known, homebrew:state.homebrew
  }));
}

const state = {
  classes: loadSelectedClasses(),
  levels: new Set(), school:"", ritual:false, conc:false, material:false, known:false, homebrew:false,
  search:"", selected:null, grimorio:{}
};
function selectedClasses(){ return CLASSES.filter(c=>state.classes.has(c)); }
function knownUnion(){ const u=new Set(); state.classes.forEach(c=>known(c).forEach(n=>u.add(n))); return u; }

// ---- persistence ----
function loadGrim(){
  CLASSES.forEach(c=>{ try{ state.grimorio[c]=new Set(JSON.parse(localStorage.getItem("grim_"+c)||"[]")); }
    catch(e){ state.grimorio[c]=new Set(); } });
}
function saveGrim(c){ localStorage.setItem("grim_"+c, JSON.stringify([...state.grimorio[c]])); notifyGrim(); }
function known(c){ return state.grimorio[c] || (state.grimorio[c]=new Set()); }
function notifyGrim(){ document.dispatchEvent(new CustomEvent("grim:change")); }

// API mínima para a ficha (js/ficha.js) — somente leitura
window.GRIMORIO_API = {
  classe: ()=>selectedClasses()[0]||"Mago",
  magiasDoGrimorio: (c)=>{ const cls=c||selectedClasses()[0];
    return MAGIAS.filter(m=>m.classes.includes(cls)&&known(cls).has(m.nome)); }
};

// ---- helpers ----
function schoolColor(s){ return "var("+(SCHOOL_VAR[s]||"--muted")+")"; }
function materialDesc(m){
  const mt=/(?:^|,)\s*M(?:\s*\(([^)]*)\))?/.exec(m.componentes||"");
  return mt ? (mt[1]||"") : null;
}
function hasMaterial(m){ return materialDesc(m)!==null; }
function circleName(n){ return n===0?"Truques":n+"º Círculo"; }
function el(tag,cls,html){ const e=document.createElement(tag); if(cls)e.className=cls; if(html!=null)e.innerHTML=html; return e; }
function esc(s){ return (s||"").replace(/[&<>]/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[m])); }
function fmtDesc(t){
  const h=esc(t).replace(/(Usando um Espaço de Magia de Círculo Superior\.|Aprimoramento de Truque\.)/g,"<strong>$1</strong>");
  return window.GRIM_DANO ? window.GRIM_DANO.rubricar(h) : h;
}

// ---- dano (extraído do texto por js/dano.js) ----
const danoCache=new Map();
function danoDe(m){
  if(!window.GRIM_DANO) return null;
  if(!danoCache.has(m.nome)) danoCache.set(m.nome, window.GRIM_DANO.analisar(m));
  return danoCache.get(m.nome);
}
const ESCOLHA_TXT={"à escolha":"tipo à escolha","do espírito":"tipo do espírito","rolado":"tipo sorteado no dado","desencadeado":"tipo que a desencadeou"};
function tipoTxt(p){ return [p.tipo||ESCOLHA_TXT[p.escolha]||"", p.extra?"adicional":""].filter(Boolean).join(" "); }
// resumo curto para a linha da lista no modo grimório: "8d6 Ígneo"
function danoCurto(m){
  const a=danoDe(m); if(!a) return "";
  const p=a.partes[0];
  if(!p.dados) return p.nota||"";
  return p.dados+(p.tipo && !/,|\sou\s/.test(p.tipo) ? " "+p.tipo : "");
}
function danoHTML(m){
  const a=danoDe(m); if(!a) return "";
  const partes=a.partes.map(p=>
    '<span class="dn-parte">'+
      (p.dados?'<span class="dn-dados">'+esc(p.dados)+'</span>':'<span class="dn-nota">'+esc(p.nota)+'</span>')+
      (p.mod?'<span class="dn-mod">+ modificador</span>':'')+
      (tipoTxt(p)?'<span class="dn-tipo">'+esc(tipoTxt(p))+'</span>':'')+
    '</span>').join("");
  let teste="";
  if(a.teste){
    const salva=/^Salvaguarda/.test(a.teste);
    teste='<p class="dn-teste">'+esc(a.teste)+
      (a.metade?'<span>, metade do dano '+(salva?"em caso de sucesso":"se errar")+'</span>':'')+'</p>';
  }
  let escala="";
  const e=a.escala;
  if(e){
    const leg=e.legenda || (m.nivel===0
      ? (e.modo==="texto"?"Aprimoramento de truque":"Por nível de personagem")
      : (e.modo==="texto"?"Com espaço de círculo superior":"Por círculo do espaço de magia"));
    escala='<div class="dn-escala"><p class="dn-legenda">'+esc(leg)+'</p>'+
      (e.modo==="texto"
        ? '<p class="dn-texto">'+esc(e.texto)+'</p>'
        : '<ol class="dn-passos'+(e.modo==="nivel"?" dn-niveis":"")+'" style="--n:'+e.passos.length+'" aria-label="'+esc(leg)+'">'+
            e.passos.map(s=>'<li><span class="dn-r">'+esc(s.rotulo)+'</span><span class="dn-v">'+esc(s.valor)+'</span></li>').join("")+
          '</ol>')+
      '</div>';
  }
  return '<section class="dano-bloco" aria-labelledby="dnH"><h3 class="dn-h" id="dnH">Dano</h3>'+
    '<div class="dn-partes">'+partes+'</div>'+teste+escala+'</section>';
}

// ---- top UI ----
function buildClasses(){
  const nav=document.getElementById("classes"); nav.innerHTML="";
  CLASSES.forEach(c=>{
    const b=el("button",state.classes.has(c)?"active":"",c);
    b.setAttribute("aria-pressed",state.classes.has(c));
    b.title="Multiclasse: clique para adicionar/remover esta classe do filtro";
    b.onclick=()=>{
      if(state.classes.has(c)){
        if(state.classes.size===1) return; // mantém sempre ao menos uma classe selecionada
        state.classes.delete(c);
      } else state.classes.add(c);
      state.selected=null; saveSelectedClasses();
      closeDetail(); buildClasses(); render(); document.getElementById("detailPane").innerHTML=emptyHTML(); notifyGrim();
    };
    nav.appendChild(b);
  });
}
function buildLevelFilter(){
  const box=document.getElementById("levelFilter"); box.innerHTML="";
  const tk=el("button","tk","Truques"); tk.dataset.lv="0"; box.appendChild(tk);
  for(let i=1;i<=9;i++){ const b=el("button",null,i+"º"); b.dataset.lv=i; box.appendChild(b); }
  box.querySelectorAll("button").forEach(b=>{
    const lv=+b.dataset.lv, on=state.levels.has(lv);
    b.setAttribute("aria-label","Filtrar por "+circleName(lv));
    b.setAttribute("aria-pressed",on);
    if(on) b.classList.add("active");
    b.onclick=()=>{ const marcado=!state.levels.has(lv);
      if(marcado) state.levels.add(lv); else state.levels.delete(lv);
      b.classList.toggle("active",marcado); b.setAttribute("aria-pressed",marcado);
      saveFilters(); render(); }; });
}
function buildSchoolFilter(){
  const sel=document.getElementById("schoolFilter");
  Object.keys(SCHOOL_VAR).forEach(s=>{ const o=el("option",null,s); o.value=s; sel.appendChild(o); });
  sel.value=state.school;
  sel.onchange=()=>{ state.school=sel.value; saveFilters(); render(); };
}

// ---- filtering ----
function classSpells(){ return MAGIAS.filter(m=>m.classes.some(c=>state.classes.has(c))); }
function filtered(){
  const q=state.search.trim().toLowerCase();
  const ku=knownUnion();
  return classSpells().filter(m=>{
    if(state.levels.size && !state.levels.has(m.nivel)) return false;
    if(state.school && m.escola!==state.school) return false;
    if(state.ritual && !m.ritual) return false;
    if(state.conc && !m.concentracao) return false;
    if(state.material && !hasMaterial(m)) return false;
    if(state.known && !ku.has(m.nome)) return false;
    if(state.homebrew && !m.homebrew) return false;
    if(q && !m.nome.toLowerCase().includes(q)) return false;
    return true;
  });
}

// ---- render list ----
function spellClasses(m){ return m.classes.filter(c=>state.classes.has(c)); }
function render(){
  updateCount();
  const pane=document.getElementById("listPane"); pane.innerHTML="";
  const list=filtered();
  if(!list.length){ pane.appendChild(el("div","empty-list","Nenhuma magia encontrada com esses filtros.")); return; }
  const ku=knownUnion();
  const multi=state.classes.size>1;
  const byLv={}; list.forEach(m=>{ (byLv[m.nivel]=byLv[m.nivel]||[]).push(m); });
  Object.keys(byLv).map(Number).sort((a,b)=>a-b).forEach(lv=>{
    const arr=byLv[lv].sort((a,b)=>a.nome.localeCompare(b.nome,"pt"));
    const g=el("div","circle-group");
    const kc=arr.filter(m=>ku.has(m.nome)).length;
    g.appendChild(el("div","circle-head","<span>"+circleName(lv)+"</span><span class='n'>"+kc+"/"+arr.length+"</span>"));
    arr.forEach(m=>{
      const row=el("div","spell-row"+(state.selected===m.nome?" sel":""));
      const on=ku.has(m.nome);
      const star=el("span","star"+(on?" on":""),on?"★":"☆"); star.title="Adicionar/remover do grimório";
      star.setAttribute("role","button"); star.setAttribute("aria-pressed",on);
      star.setAttribute("aria-label",(on?"Remover do grimório: ":"Adicionar ao grimório: ")+m.nome); star.tabIndex=0;
      const toggleStar=(e)=>{ e.stopPropagation(); toggleKnown(m); };
      star.onclick=toggleStar;
      star.onkeydown=(e)=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); toggleStar(e); } };
      const main=el("div","row-main");
      main.appendChild(el("span","nm",esc(m.nome)));
      const dc=danoCurto(m);
      main.appendChild(el("span","row-meta",(dc?"<span class='rm-dano'>"+esc(dc)+"</span>":"")+
        "<span>"+esc(m.tempo)+"</span><span>"+esc(m.alcance)+"</span>"+(m.concentracao?"<span>Concentração</span>":"")));
      const tags=el("span","tags");
      if(multi) tags.appendChild(el("span","mini","·"+spellClasses(m).map(c=>c.slice(0,3)).join("/")));
      if(m.ritual) tags.appendChild(el("span","mini","R"));
      if(m.concentracao) tags.appendChild(el("span","mini","C"));
      if(hasMaterial(m)){ const mat=el("span","mini mat","M"); const md=materialDesc(m);
        mat.title="Componente material"+(md?": "+md:""); tags.appendChild(mat); }
      if(m.homebrew){ const hb=el("span","mini hb","HB"); hb.title="Homebrew — fora do Livro do Jogador 2024"; tags.appendChild(hb); }
      // medalhão: miniatura da ilustração com anel na cor da escola; sem arte, só o ponto da escola
      const art=artSlug(m);
      const med=el("span","medalha"+(art?"":" sem"),art?'<img src="img/magias/mini/'+art+'.webp" alt="" width="32" height="32" loading="lazy" decoding="async">':"");
      med.style.setProperty("--sc",schoolColor(m.escola)); med.title=m.escola;
      row.append(star,med,main,tags);
      row.onclick=()=>{ state.selected=m.nome; showDetail(m);
        document.querySelectorAll(".spell-row").forEach(r=>r.classList.remove("sel")); row.classList.add("sel"); };
      g.appendChild(row);
    });
    pane.appendChild(g);
  });
}
function toggleKnown(m){
  const cs=spellClasses(m);
  if(!cs.length) return;
  const target=!cs.some(c=>known(c).has(m.nome));
  cs.forEach(c=>{ const k=known(c); if(target) k.add(m.nome); else k.delete(m.nome); });
  cs.forEach(saveGrim);
  render();
  updateDetailToggles();
}
function updateCount(){ document.getElementById("knownCount").textContent = knownUnion().size+" no grimório"; }

// ---- detail ----
function emptyHTML(){ return '<div class="empty"><p>Selecione uma magia na lista para ler a descrição completa.</p></div>'; }
function closeDetail(){
  if(!document.body.classList.contains("detail-open")) return;
  document.body.classList.remove("detail-open");
  if(history.state && history.state.grimDetail) history.back();
}
window.addEventListener("popstate",e=>{
  if(!(e.state && e.state.grimDetail)) document.body.classList.remove("detail-open");
});
// nome do arquivo da ilustração (img/magias/<slug>.webp) — mesmo slug de tools/gerar-imagens.py
function spellSlug(nome){
  return nome.normalize("NFKD").replace(/[^\x00-\x7f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
}
// só as magias listadas em data/imagens.js têm arte: as demais não fazem requisição nenhuma
const ARTE=new Set(window.MAGIAS_ARTE||[]);
function artSlug(m){ const s=spellSlug(m.nome); return ARTE.has(s)?s:""; }
function showDetail(m){
  const pane=document.getElementById("detailPane");
  const wasOpen=document.body.classList.contains("detail-open");
  document.body.classList.add("detail-open");
  if(!wasOpen) history.pushState({grimDetail:true},"",location.href);
  const on=knownUnion().has(m.nome);
  const art=artSlug(m);
  const lvlTxt = m.nivel===0 ? "Truque de "+m.escola : m.escola+" de "+m.nivel+"º círculo";
  let badges="";
  if(m.homebrew) badges+='<span class="badge hb" title="Fora do Livro do Jogador 2024">Homebrew</span>';
  if(m.ritual) badges+='<span class="badge rit">Ritual</span>';
  if(m.concentracao) badges+='<span class="badge con">Concentração</span>';
  if(hasMaterial(m)) badges+='<span class="badge mat">Material</span>';
  pane.innerHTML =
    // barra fixa do celular: voltar, nome (orientação quando a descrição é longa) e a estrela,
    // para marcar no grimório sem rolar até o fim do texto
    '<div class="detail-bar">'+
      '<button class="detail-back" id="dback">‹ Voltar</button>'+
      '<span class="detail-bar-nm">'+esc(m.nome)+'</span>'+
      '<button class="detail-bar-star'+(on?" on":"")+'" id="dbarstar" aria-pressed="'+on+'"'+
        ' aria-label="'+(on?"Remover do grimório":"Adicionar ao grimório")+'">'+(on?"★":"☆")+'</button>'+
    '</div>'+
    // frontispício: a ilustração ocupa o painel de ponta a ponta e o título assenta no esmaecimento
    (art?'<figure class="frontis"><img src="img/magias/'+art+'.webp" alt="" width="512" height="384" decoding="async"'+
      ' onload="this.parentNode.classList.add(\'pronta\')"></figure>':'')+
    '<article class="detail'+(art?' com-arte':'')+'" style="--sc:'+schoolColor(m.escola)+'">'+
    '<div class="lvl-school">'+esc(lvlTxt)+'</div>'+
    '<h2>'+esc(m.nome)+'</h2>'+
    (badges?'<div class="badges">'+badges+'</div>':'')+
    '<dl class="props">'+
      '<dt>Conjuração</dt><dd>'+esc(m.tempo)+'</dd>'+
      '<dt>Alcance</dt><dd>'+esc(m.alcance)+'</dd>'+
      '<dt>Componentes</dt><dd>'+esc(m.componentes)+'</dd>'+
      '<dt>Duração</dt><dd>'+esc(m.duracao)+'</dd>'+
    '</dl>'+
    danoHTML(m)+
    '<div class="desc">'+fmtDesc(m.descricao)+'</div>'+
    '<div class="classlist">Classes: '+esc(m.classes.join(", "))+'</div>'+
    '<button class="detailbtn'+(on?" on":"")+'" id="dbtn">'+(on?"★ No grimório — remover":"☆ Adicionar ao grimório")+'</button></article>';
  pane.scrollTop=0; // nova magia começa pelo frontispício, não no meio do texto da anterior
  document.getElementById("dbtn").onclick=()=>toggleKnown(m);
  const bs=document.getElementById("dbarstar"); if(bs) bs.onclick=()=>toggleKnown(m);
  const bk=document.getElementById("dback"); if(bk) bk.onclick=closeDetail;
}
// atualiza só os dois botões de estrela do detalhe, sem redesenhar o painel —
// redesenhar jogaria a leitura de volta ao topo (uma magia longa tem ~3 telas)
function updateDetailToggles(){
  if(!state.selected) return;
  const on=knownUnion().has(state.selected);
  const bar=document.getElementById("dbarstar");
  if(bar){
    bar.textContent=on?"★":"☆";
    bar.classList.toggle("on",on);
    bar.setAttribute("aria-pressed",on);
    bar.setAttribute("aria-label",on?"Remover do grimório":"Adicionar ao grimório");
  }
  const btn=document.getElementById("dbtn");
  if(btn){
    btn.classList.toggle("on",on);
    btn.textContent=on?"★ No grimório — remover":"☆ Adicionar ao grimório";
  }
}

// ---- EXPORTAR PDF (somente magias selecionadas da classe atual) ----
const PRINT_CSS = `
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fff}
body{font-family:"Georgia","Times New Roman",serif;color:#241c10;
  -webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{position:relative;width:210mm;height:297mm;overflow:hidden;break-after:page;page-break-after:always}
.page:last-child{break-after:auto;page-break-after:auto}
.grid{position:absolute;left:8mm;top:8mm;width:194mm;height:281mm;
  display:grid;grid-template-columns:repeat(2,1fr);grid-template-rows:repeat(2,1fr)}
.slot{position:relative;padding:0}
.cmark{position:absolute;background:#000}
.card{display:flex;flex-direction:column;width:100%;height:100%;overflow:hidden;
  border:1.1px solid var(--c);border-radius:5px;background:#f7f1e1}
.card .ttl{flex:0 0 auto;background:var(--c);color:#f6eed8;display:flex;justify-content:space-between;
  align-items:center;padding:3px 9px}
.card .ttl .nm{font-weight:bold;font-size:12px;text-transform:uppercase;letter-spacing:.3px;line-height:1.15}
.card .ttl .lv{flex:0 0 auto;margin-left:6px;width:17px;height:17px;border-radius:50%;background:#f6eed8;
  color:var(--c);font-size:10px;font-weight:bold;text-align:center;line-height:17px}
.card .grid2{flex:0 0 auto;display:grid;grid-template-columns:1fr 1fr}
.card .cell{padding:2px 9px;border-top:1px solid #d9cba5;border-right:1px solid #d9cba5}
.card .cell:nth-child(2n){border-right:none}
.card .cell .lbl{display:block;font-size:7.5px;text-transform:uppercase;letter-spacing:.4px;color:var(--c);font-weight:bold}
.card .cell .val{display:block;font-size:9.5px;color:#241c10;line-height:1.2}
.card .d{flex:1 1 auto;overflow:hidden;font-size:10.5px;line-height:1.4;white-space:pre-wrap;
  text-align:justify;padding:5px 9px;border-top:1px solid #d9cba5;margin:0}
.card .d strong{color:#6b4f1d}
.card .d .dano{color:#9a3412}
.card .d .dano b{font-weight:bold}
.card .foot{flex:0 0 auto;display:flex;justify-content:space-between;font-size:8px;color:#7a6a45;
  padding:2px 9px 3px;border-top:1px solid #d9cba5;font-style:italic}
@page{size:A4;margin:0}
`;
function cropMarks(){
  const L=4, t=0.25, M=8, W=210, H=297, CX=105, CY=148.5;
  const xs=[M,CX,W-M], ys=[M,CY,H-M];
  let h="";
  xs.forEach(x=>{
    h+='<div class="cmark" style="left:'+(x-t/2)+'mm;top:'+(M-L)+'mm;width:'+t+'mm;height:'+L+'mm"></div>';
    h+='<div class="cmark" style="left:'+(x-t/2)+'mm;top:'+(H-M)+'mm;width:'+t+'mm;height:'+L+'mm"></div>';
  });
  ys.forEach(y=>{
    h+='<div class="cmark" style="top:'+(y-t/2)+'mm;left:'+(M-L)+'mm;height:'+t+'mm;width:'+L+'mm"></div>';
    h+='<div class="cmark" style="top:'+(y-t/2)+'mm;left:'+(W-M)+'mm;height:'+t+'mm;width:'+L+'mm"></div>';
  });
  return h;
}
function cardHTML(m,clsLabel){
  const c=schoolHex(m.escola);
  const lvBadge=m.nivel===0?"T":m.nivel;
  const foot=(m.nivel===0?"Truque":m.nivel+"º Círculo")+" · "+m.escola+
    (m.ritual?" · Ritual":"")+(m.concentracao?" · Concentração":"")+(m.homebrew?" · Homebrew":"");
  return '<div class="card" style="--c:'+c+'">'+
    '<div class="ttl"><span class="nm">'+esc(m.nome)+'</span><span class="lv">'+lvBadge+'</span></div>'+
    '<div class="grid2">'+
      '<div class="cell"><span class="lbl">Tempo de Conjuração</span><span class="val">'+esc(m.tempo)+'</span></div>'+
      '<div class="cell"><span class="lbl">Alcance</span><span class="val">'+esc(m.alcance)+'</span></div>'+
      '<div class="cell"><span class="lbl">Componentes</span><span class="val">'+esc(m.componentes)+'</span></div>'+
      '<div class="cell"><span class="lbl">Duração</span><span class="val">'+esc(m.duracao)+'</span></div>'+
    '</div>'+
    '<div class="d">'+fmtDesc(m.descricao)+'</div>'+
    '<div class="foot"><span>'+esc(clsLabel)+'</span><span>'+esc(foot)+'</span></div>'+
  '</div>';
}
function buildExportDoc(classesArr){
  // uma magia conhecida em mais de uma classe selecionada aparece uma única vez,
  // com o rodapé listando todas as classes pelas quais ela é conhecida
  const byName=new Map();
  classesArr.forEach(c=>{
    const k=known(c);
    MAGIAS.forEach(m=>{
      if(!m.classes.includes(c) || !k.has(m.nome)) return;
      if(!byName.has(m.nome)) byName.set(m.nome,{m,classes:[]});
      byName.get(m.nome).classes.push(c);
    });
  });
  const spells=[...byName.values()].sort((a,b)=> a.m.nivel-b.m.nivel || a.m.nome.localeCompare(b.m.nome,"pt"));
  if(!spells.length) return null;
  const PER=4; let pages="";
  for(let i=0;i<spells.length;i+=PER){
    const chunk=spells.slice(i,i+PER);
    let slots="";
    for(let j=0;j<PER;j++){
      slots+='<div class="slot">'+(chunk[j]?cardHTML(chunk[j].m,chunk[j].classes.join(" / ")):"")+'</div>';
    }
    pages+='<div class="page">'+cropMarks()+'<div class="grid">'+slots+'</div></div>';
  }
  const fit='document.querySelectorAll(".card .d").forEach(function(d){var fs=parseFloat(getComputedStyle(d).fontSize);var g=0;while(d.scrollHeight>d.clientHeight+0.5&&fs>6&&g<80){fs-=0.4;d.style.fontSize=fs+"px";d.style.lineHeight="1.3";g++;}});';
  return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">'+
    '<title>Cartas de '+esc(classesArr.join(" / "))+' — D&D 2024</title><style>'+PRINT_CSS+'</style></head><body>'+
    pages+
    '<scr'+'ipt>window.onload=function(){'+fit+'setTimeout(function(){window.focus();window.print();},400);};</scr'+'ipt>'+
    '</body></html>';
}
function exportPDF(){
  const cls=selectedClasses();
  const doc=buildExportDoc(cls);
  if(!doc){ alert("O grimório de "+cls.join(" / ")+" está vazio.\nMarque magias com a estrela (★) antes de exportar."); return; }
  const w=window.open("","_blank");
  if(!w){ alert("Não foi possível abrir a janela de exportação.\nPermita pop-ups para este arquivo e tente de novo."); return; }
  w.document.open(); w.document.write(doc); w.document.close();
  // Na janela que abrir, escolha a impressora \"Salvar como PDF\".
}

// ---- export / import grimório (.json) ----
function exportGrim(){
  const data={versao:1,classes:selectedClasses(),gerado:new Date().toISOString(),
    grimorio:Object.fromEntries(CLASSES.map(c=>[c,[...known(c)]]))};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob);
  a.download="grimorio-dnd-backup.json"; a.click(); URL.revokeObjectURL(a.href);
}
function importGrim(file){
  const r=new FileReader();
  // valida tudo antes de gravar: um arquivo estranho não pode deixar o grimório pela metade
  r.onload=()=>{
    let d;
    try{ d=JSON.parse(r.result); }
    catch(e){ alert("Arquivo inválido: não é um JSON."); return; }
    const g = d && typeof d==="object" ? d.grimorio : null;
    if(!g || typeof g!=="object"){ alert("Arquivo inválido: não parece um backup do Grimório."); return; }
    const validas = CLASSES.filter(c=>Array.isArray(g[c]));
    if(!validas.length){ alert("Arquivo inválido: nenhuma classe reconhecida no backup."); return; }
    validas.forEach(c=>{ state.grimorio[c]=new Set(g[c].filter(n=>typeof n==="string")); saveGrim(c); });
    render(); alert("Grimório restaurado: "+validas.join(", ")+".");
  };
  r.onerror=()=>alert("Não foi possível ler o arquivo.");
  r.readAsText(file);
}

// ---- filtros: contador (badge do drawer mobile) ----
function updateFilterCount(){
  const n=(state.school?1:0)+state.ritual+state.conc+state.material+state.known+state.homebrew;
  const badge=document.getElementById("filterCount");
  badge.textContent=n; badge.hidden=!n;
}

// ---- init ----
function init(){
  loadGrim(); loadFilters();
  buildClasses(); buildLevelFilter(); buildSchoolFilter();
  const search=document.getElementById("search"), searchClear=document.getElementById("searchClear");
  search.value=state.search;
  const updateSearchClear=()=>{ searchClear.hidden=!search.value; };
  search.oninput=e=>{ state.search=e.target.value; updateSearchClear(); render(); };
  searchClear.onclick=()=>{ search.value=""; state.search=""; updateSearchClear(); render(); search.focus(); };
  updateSearchClear();

  const fRitual=document.getElementById("fRitual"), fConc=document.getElementById("fConc"),
    fMaterial=document.getElementById("fMaterial"), fKnown=document.getElementById("fKnown"),
    fHomebrew=document.getElementById("fHomebrew");
  fRitual.checked=state.ritual; fConc.checked=state.conc; fMaterial.checked=state.material;
  fKnown.checked=state.known; fHomebrew.checked=state.homebrew;
  document.body.classList.toggle("grim-mode",state.known);
  fRitual.onchange=e=>{ state.ritual=e.target.checked; saveFilters(); updateFilterCount(); render(); };
  fConc.onchange=e=>{ state.conc=e.target.checked; saveFilters(); updateFilterCount(); render(); };
  fMaterial.onchange=e=>{ state.material=e.target.checked; saveFilters(); updateFilterCount(); render(); };
  fKnown.onchange=e=>{ state.known=e.target.checked; saveFilters(); updateFilterCount();
    document.body.classList.toggle("grim-mode",e.target.checked); render(); };
  fHomebrew.onchange=e=>{ state.homebrew=e.target.checked; saveFilters(); updateFilterCount(); render(); };
  updateFilterCount();

  const btnFilters=document.getElementById("btnFilters"), filterPanel=document.getElementById("filterPanel");
  btnFilters.onclick=()=>{ const open=filterPanel.classList.toggle("open"); btnFilters.setAttribute("aria-expanded",open); };

  // menu ⋯ das ações de mesa (exportar, backup, restaurar, limpar)
  const btnMore=document.getElementById("btnMore"), grimMore=document.getElementById("grimMore");
  const fecharMore=()=>{ grimMore.classList.remove("open"); btnMore.setAttribute("aria-expanded","false"); };
  btnMore.onclick=e=>{ e.stopPropagation();
    const aberto=grimMore.classList.toggle("open"); btnMore.setAttribute("aria-expanded",aberto); };
  grimMore.onclick=fecharMore;            // escolheu uma ação → fecha
  document.addEventListener("click",e=>{ // tocou fora → fecha
    if(!grimMore.contains(e.target) && e.target!==btnMore) fecharMore(); });

  document.getElementById("btnPrint").onclick=exportPDF;
  document.getElementById("btnExport").onclick=exportGrim;
  document.getElementById("btnImport").onclick=()=>document.getElementById("importFile").click();
  document.getElementById("importFile").onchange=e=>{ if(e.target.files[0]) importGrim(e.target.files[0]); e.target.value=""; };
  document.getElementById("btnClear").onclick=()=>{
    const cls=selectedClasses();
    if(confirm("Limpar todas as magias do grimório de "+cls.join(" / ")+"?")){
      cls.forEach(c=>{ state.grimorio[c]=new Set(); saveGrim(c); }); closeDetail(); render();
      document.getElementById("detailPane").innerHTML=emptyHTML(); } };
  document.getElementById("detailPane").innerHTML=emptyHTML();
  render();
}
document.addEventListener("DOMContentLoaded",init);
})();
