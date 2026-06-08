
const D = window.STUDY_DATA;
const app = document.getElementById('app');

// Banco local do site: tudo fica salvo no navegador do aluno.
// Não depende de internet, login ou servidor.
const storeKey = 'cfo_pmdf_2026_local_database_v2';
const legacyKey = 'cfo_pmdf_2026_progress_v1';
const defaultState = {
  version: 2,
  topics: {},
  answers: {},
  notes: '',
  lastView: 'dashboard',
  quizSubject: 'Todas',
  essayDrafts: {},
  studyLog: [],
  lastSavedAt: null
};

function canUseLocalStorage(){
  try { localStorage.setItem('__cfo_test__','1'); localStorage.removeItem('__cfo_test__'); return true; }
  catch(e){ return false; }
}
const storageOk = canUseLocalStorage();
function readDB(){
  if(!storageOk) return {...defaultState};
  try{
    const raw = localStorage.getItem(storeKey) || localStorage.getItem(legacyKey);
    if(!raw) return {...defaultState};
    return {...defaultState, ...JSON.parse(raw)};
  }catch(e){ return {...defaultState}; }
}
const state = readDB();
function save(){
  state.lastSavedAt = new Date().toISOString();
  if(storageOk) localStorage.setItem(storeKey, JSON.stringify(state));
  updateGlobalProgress();
  updateStorageStatus();
}
function updateStorageStatus(){
  const el = document.getElementById('storageStatus');
  if(!el) return;
  if(!storageOk){ el.textContent = 'LocalStorage indisponível. Abra fora do modo anônimo.'; return; }
  const dt = state.lastSavedAt ? new Date(state.lastSavedAt).toLocaleString('pt-BR') : 'ainda não salvo';
  el.textContent = 'Salvo localmente: ' + dt;
}
function exportProgress(){
  const blob = new Blob([JSON.stringify(state,null,2)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'progresso-cfo-pmdf-2026.json';
  a.click();
  URL.revokeObjectURL(a.href);
}
function importProgress(file){
  const reader = new FileReader();
  reader.onload = () => {
    try{
      const imported = JSON.parse(reader.result);
      Object.assign(state, {...defaultState, ...imported, lastSavedAt:new Date().toISOString()});
      save();
      alert('Progresso importado com sucesso.');
      setView(state.lastView || 'dashboard');
    }catch(e){ alert('Arquivo inválido.'); }
  };
  reader.readAsText(file);
}
function resetProgress(){
  if(!confirm('Apagar todas as marcações, questões e rascunhos salvos neste navegador?')) return;
  Object.keys(state).forEach(k=>delete state[k]);
  Object.assign(state, {...defaultState, lastSavedAt:new Date().toISOString()});
  save();
  setView('dashboard');
}
window.addEventListener('beforeunload', save);
let currentQuiz = 0, currentFlash = 0, timer = 25*60, interval = null;
function pct(n,d){return d?Math.round((n/d)*100):0}
function updateGlobalProgress(){
  const total = D.subjects.reduce((a,s)=>a+s.topics.length,0);
  const done = Object.values(state.topics).filter(Boolean).length;
  const p = pct(done,total);
  document.getElementById('globalProgress').style.width = p+'%';
  document.getElementById('globalText').textContent = `${p}% concluído (${done}/${total} tópicos)`;
}
function setView(view){state.lastView=view; save(); document.querySelectorAll('.nav').forEach(b=>b.classList.toggle('active', b.dataset.view===view)); window.scrollTo(0,0); views[view]();}
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>setView(b.dataset.view));
function installStoragePanel(){
  const side = document.querySelector('.sidebar');
  if(!side || document.getElementById('storageBox')) return;
  const box = document.createElement('div');
  box.className = 'mini-card storage-box';
  box.id = 'storageBox';
  box.innerHTML = `<strong>Banco local</strong><p class="muted tiny" id="storageStatus">Verificando...</p><button class="ghost small" id="exportBtn">Exportar backup</button><label class="ghost small import-label">Importar backup<input id="importBtn" type="file" accept="application/json" hidden></label><button class="ghost small danger" id="resetBtn">Zerar progresso</button>`;
  side.appendChild(box);
  document.getElementById('exportBtn').onclick = exportProgress;
  document.getElementById('importBtn').onchange = e => e.target.files[0] && importProgress(e.target.files[0]);
  document.getElementById('resetBtn').onclick = resetProgress;
  updateStorageStatus();
}
installStoragePanel();
document.getElementById('themeToggle').onclick=()=>{document.body.classList.toggle('dark'); state.theme=document.body.classList.contains('dark')?'dark':'light'; save();};
if(state.theme==='dark' || (storageOk && localStorage.getItem('theme')==='dark')) document.body.classList.add('dark');
document.getElementById('search').addEventListener('input', e=> renderMaterias(e.target.value));

const views={
  dashboard(){
    app.innerHTML = document.getElementById('tpl-dashboard').innerHTML;
    document.getElementById('qtdQuestoes').textContent = D.questions.length;
    document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>setView(b.dataset.jump));
    const high = D.subjects.filter(s=>/Alta|Altissima/.test(s.priority)).length;
    const doneQ = Object.keys(state.answers).length;
    document.getElementById('dashboardCards').innerHTML = `
      <article class="card"><h3>📚 ${D.subjects.length} matérias</h3><p class="muted">Conteúdo organizado por edital, prioridade e tópicos Pareto.</p></article>
      <article class="card"><h3>🔥 ${high} matérias prioritárias</h3><p class="muted">Português, direitos principais, RLM, legislação e processo penal no foco.</p></article>
      <article class="card"><h3>✅ ${doneQ}/${D.questions.length} questões feitas</h3><p class="muted">Use o simulado para medir evolução e revisar erros.</p></article>`;
  },
  materias(){renderMaterias(document.getElementById('search').value)},
  plano(){
    app.innerHTML = `<h1>Plano semanal de revisão</h1><p class="muted">Siga o ciclo, marque tópicos nas matérias e refaça questões erradas.</p><table class="plan-table"><thead><tr><th>Dia</th><th>Foco</th><th>Tópicos</th><th>Entrega mínima</th></tr></thead><tbody>${D.plan.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  },
  quiz(){renderQuiz()},
  flashcards(){renderFlashcards()},
  redacao(){renderRedacao()},
  timer(){renderTimer()}
}
function renderMaterias(q=''){
  const query=q.toLowerCase().trim();
  const list=D.subjects.filter(s=>!query || (s.displayName+' '+s.area+' '+s.topics.join(' ')+' '+s.pareto.join(' ')+' '+s.articles.join(' ')).toLowerCase().includes(query));
  app.innerHTML = `<h1>Matérias da apostila</h1><p class="muted">Clique em uma matéria para revisar teoria, tópicos Pareto, lei seca e checklist.</p><div class="subject-list">${list.map(s=>subjectCard(s)).join('')}</div>`;
  document.querySelectorAll('.subject-card').forEach(c=>c.onclick=()=>openSubject(c.dataset.slug));
}
function subjectCard(s){
  const done=s.topics.filter(t=>state.topics[`${s.slug}:${t}`]).length;
  const p=pct(done,s.topics.length);
  return `<article class="card subject-card" data-slug="${s.slug}"><span class="badge">${s.area}</span><h3>${s.displayName}</h3><p class="muted">Prioridade: <strong>${s.priority}</strong></p><div class="progress"><span style="width:${p}%"></span></div><small>${done}/${s.topics.length} tópicos dominados</small><p>${s.pareto.slice(0,3).map(x=>`<span class="pill">${x}</span>`).join(' ')}</p></article>`;
}
function openSubject(slug){
  const s=D.subjects.find(x=>x.slug===slug);
  app.innerHTML = `<button class="ghost" id="back">← Voltar</button><section class="subject-page"><span class="badge">${s.area}</span><h1>${s.displayName}</h1><p><strong>Prioridade:</strong> ${s.priority}</p><h2>Pareto recursivo</h2><p>${s.pareto.map(x=>`<span class="pill">${x}</span>`).join(' ')}</p><h2>Resumo essencial</h2>${s.summary.map(p=>`<p>${p}</p>`).join('')}<h2>Lei seca e normas</h2><ul class="list">${s.articles.map(a=>`<li>${a}</li>`).join('')}</ul><h2>Checklist do edital</h2><div>${s.topics.map(t=>`<label class="topic"><input type="checkbox" data-topic="${encodeURIComponent(t)}" ${state.topics[`${s.slug}:${t}`]?'checked':''}> <span>${t}</span></label>`).join('')}</div><h2>Pegadinhas prováveis</h2><ul class="list"><li>Alternativas com “sempre”, “nunca” e “somente” pedem cautela.</li><li>Compare regra, exceção e jurisprudência em tabela.</li><li>Depois de errar questão, volte ao tópico e escreva a causa do erro.</li></ul></section>`;
  document.getElementById('back').onclick=()=>setView('materias');
  document.querySelectorAll('[data-topic]').forEach(ch=>ch.onchange=e=>{const t=decodeURIComponent(e.target.dataset.topic); state.topics[`${s.slug}:${t}`]=e.target.checked; save();});
}
function renderQuiz(){
  const subjects = ['Todas',...D.subjects.map(s=>s.displayName)];
  const current = D.questions[currentQuiz] || D.questions[0];
  app.innerHTML = `<h1>Caderno de questões</h1><div class="quiz-toolbar"><select id="quizSubject">${subjects.map(s=>`<option ${s===state.quizSubject?'selected':''}>${s}</option>`).join('')}</select><input id="quizSearch" placeholder="Filtrar por tópico"><button class="btn secondary" id="randomQ">Aleatória</button></div><div id="quizArea"></div>`;
  document.getElementById('quizSubject').onchange=e=>{state.quizSubject=e.target.value; currentQuiz=0; save(); drawQuestion();};
  document.getElementById('quizSearch').oninput=()=>{currentQuiz=0; drawQuestion();};
  document.getElementById('randomQ').onclick=()=>{const qs=filteredQuestions(); currentQuiz=Math.floor(Math.random()*qs.length); drawQuestion();};
  drawQuestion();
}
function filteredQuestions(){
  const subj=document.getElementById('quizSubject')?.value || 'Todas'; const query=(document.getElementById('quizSearch')?.value||'').toLowerCase();
  return D.questions.filter(q=>(subj==='Todas'||q.subject===subj) && (!query || (q.topic+' '+q.stem).toLowerCase().includes(query)));
}
function drawQuestion(){
  const qs=filteredQuestions(); if(!qs.length){document.getElementById('quizArea').innerHTML='<div class="empty">Nenhuma questão encontrada.</div>'; return;}
  if(currentQuiz>=qs.length) currentQuiz=0; const q=qs[currentQuiz]; const marked=state.answers[q.id];
  document.getElementById('quizArea').innerHTML = `<article class="quiz-card"><p class="muted">Questão ${currentQuiz+1} de ${qs.length} • ${q.subject} • ${q.topic}</p><h2>${q.id}. ${q.stem}</h2>${q.options.map((o,i)=>{const l='ABCDE'[i]; let cls='option'; if(marked){if(l===q.answer) cls+=' correct'; else if(l===marked) cls+=' wrong';} return `<button class="${cls}" data-opt="${l}"><strong>${l})</strong> ${o}</button>`}).join('')}${marked?`<div class="comment"><strong>Gabarito: ${q.answer}</strong><br>${q.comment}</div>`:''}<div class="hero-actions"><button class="btn secondary" id="prevQ">Anterior</button><button class="btn" id="nextQ">Próxima</button></div></article>`;
  document.querySelectorAll('[data-opt]').forEach(b=>b.onclick=e=>{state.answers[q.id]=e.currentTarget.dataset.opt; save(); drawQuestion();});
  document.getElementById('prevQ').onclick=()=>{currentQuiz=(currentQuiz-1+qs.length)%qs.length; drawQuestion();};
  document.getElementById('nextQ').onclick=()=>{currentQuiz=(currentQuiz+1)%qs.length; drawQuestion();};
}
function renderFlashcards(){
  const cards=D.subjects.flatMap(s=>s.pareto.map(p=>({front:s.displayName,back:p})));
  const c=cards[currentFlash%cards.length];
  app.innerHTML = `<h1>Flashcards Pareto</h1><p class="muted">Clique no cartão para virar. Use para revisar os tópicos de maior retorno.</p><div class="flashcard" id="flash"><div><span class="badge">${currentFlash+1}/${cards.length}</span><strong>${c.front}</strong><p class="muted">Clique para ver o tópico-chave</p></div></div><div class="hero-actions"><button class="btn secondary" id="prevF">Anterior</button><button class="btn" id="nextF">Próximo</button></div>`;
  let flipped=false; document.getElementById('flash').onclick=()=>{flipped=!flipped; document.getElementById('flash').innerHTML=flipped?`<div><span class="badge">Tópico Pareto</span><strong>${c.back}</strong><p class="muted">Explique em voz alta, cite regra e exceção.</p></div>`:`<div><span class="badge">${currentFlash+1}/${cards.length}</span><strong>${c.front}</strong><p class="muted">Clique para ver o tópico-chave</p></div>`};
  document.getElementById('prevF').onclick=()=>{currentFlash=(currentFlash-1+cards.length)%cards.length; renderFlashcards();};
  document.getElementById('nextF').onclick=()=>{currentFlash=(currentFlash+1)%cards.length; renderFlashcards();};
}
function renderRedacao(){
  app.innerHTML = `<h1>Treino de discursiva</h1><section class="grid two"><article class="card"><h3>Temas prováveis</h3><ol class="list">${D.themes.map(t=>`<li>${t}</li>`).join('')}</ol></article><article class="card"><h3>Estrutura 30 linhas</h3><p><strong>Introdução:</strong> tese objetiva.</p><p><strong>Desenvolvimento 1:</strong> conceito + base legal.</p><p><strong>Desenvolvimento 2:</strong> aplicação policial/militar + exceções/jurisprudência.</p><p><strong>Conclusão:</strong> fechamento técnico.</p></article></section><section class="card redacao-box"><h3>Rascunho</h3><textarea id="essay" placeholder="Digite sua resposta discursiva aqui..."></textarea><div class="counter"><span id="words">0 palavras</span><span id="lines">0 linhas aproximadas</span></div><button class="btn" id="saveEssay">Salvar rascunho</button></section>`;
  const ta=document.getElementById('essay'); ta.value=state.notes||''; const count=()=>{const w=ta.value.trim()?ta.value.trim().split(/\s+/).length:0; document.getElementById('words').textContent=w+' palavras'; document.getElementById('lines').textContent=Math.ceil(w/10)+' linhas aproximadas';}; ta.oninput=count; count(); document.getElementById('saveEssay').onclick=()=>{state.notes=ta.value; save(); alert('Rascunho salvo neste navegador.');};
}
function renderTimer(){
  app.innerHTML = `<h1>Pomodoro de estudo</h1><section class="timer-card"><p class="muted">Ciclo recomendado: 25 min teoria + 15 min questões + 5 min caderno de erros.</p><div class="time" id="time">25:00</div><div class="timer-actions"><button class="btn" id="startT">Iniciar</button><button class="btn secondary" id="pauseT">Pausar</button><button class="ghost" id="resetT">Resetar</button></div></section>`;
  drawTime(); document.getElementById('startT').onclick=()=>{if(interval) return; interval=setInterval(()=>{timer=Math.max(0,timer-1); drawTime(); if(timer===0){clearInterval(interval); interval=null; alert('Sessão concluída! Registre seus erros e faça revisão.');}},1000)}; document.getElementById('pauseT').onclick=()=>{clearInterval(interval); interval=null}; document.getElementById('resetT').onclick=()=>{clearInterval(interval); interval=null; timer=25*60; drawTime();};
}
function drawTime(){const m=String(Math.floor(timer/60)).padStart(2,'0'); const s=String(timer%60).padStart(2,'0'); const el=document.getElementById('time'); if(el) el.textContent=`${m}:${s}`;}
updateGlobalProgress(); updateStorageStatus(); setView(state.lastView || 'dashboard');
