const API=window.AZMOON_CONFIG.API_BASE;
const $=id=>document.getElementById(id);
const key=decodeURIComponent(location.hash.slice(1));
let exams=[],selected='',questions=[],students=[],previewAnswers={};

function esc(s){
 return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function fmt(n){
 return Number(n||0).toLocaleString('fa-IR',{maximumFractionDigits:2});
}
function note(s,err=false){
 $('globalMsg').textContent=s;
 $('globalMsg').className='notice '+(err?'error':'success');
}
async function api(path,body={}){
 const r=await fetch(API+path,{
  method:'POST',
  headers:{'Content-Type':'application/json','X-Teacher-Key':key},
  body:JSON.stringify(body)
 });
 const d=await r.json();
 if(!r.ok)throw Error(d.error||'خطا در ارتباط با سرور');
 return d;
}
function current(){return exams.find(x=>x.id===selected)}
function scoreSum(){return questions.reduce((a,q)=>a+Number(q.points||0),0)}
function scoreMatches(){
 const e=current();
 return !!e&&questions.length>0&&Math.round(scoreSum()*100)===Math.round(Number(e.totalPoints)*100);
}
function updateExamInfo(){
 const e=current();
 $('examSelect').value=selected;
 const active=!!e;
 ['copyExam','reloadExam','saveExam','archiveExam','addQuestion','refreshQuestions','startPreview'].forEach(id=>$(id).disabled=!active);
 $('examInfo').textContent=e?
  `شناسه: ${e.id} | تعداد سؤال: ${e.questionCount} | مدت: ${e.duration?e.duration+' دقیقه':'بدون محدودیت'} | نمره کل: ${fmt(e.totalPoints)}`:
  'ابتدا یک آزمون بسازید یا انتخاب کنید.';
 $('editExamTitle').value=e?.title||'';
 $('editDuration').value=e?.duration||'';
 $('editTotalPoints').value=e?.totalPoints??'';
 $('totalPointsView').textContent=e?fmt(e.totalPoints):'—';
 $('questionCountView').textContent=fmt(questions.length);
 $('questionPointsView').textContent=fmt(scoreSum());
 const status=$('scoreStatus');
 if(!e)status.textContent='ابتدا یک آزمون انتخاب کنید.';
 else if(!questions.length){
  status.textContent='هنوز سؤالی ثبت نشده است.';
  status.className='notice score-warning';
 }else if(scoreMatches()){
  status.textContent='مجموع امتیاز سؤال‌ها با نمره کل برابر است. آزمون از نظر امتیازدهی آماده است.';
  status.className='notice score-good';
 }else{
  status.textContent=`مغایرت امتیاز: مجموع سؤال‌ها ${fmt(scoreSum())} است اما نمره کل ${fmt(e.totalPoints)} است. دانش‌آموزان نمی‌توانند وارد این آزمون شوند.`;
  status.className='notice score-warning';
 }
}
async function loadExams(){
 const d=await api('/api/teacher/exams');
 exams=d.exams||[];
 $('examSelect').innerHTML=exams.length?
  exams.map(e=>`<option value="${esc(e.id)}">${esc(e.title)}</option>`).join(''):
  '<option value="">هنوز آزمون فعالی وجود ندارد</option>';
 if(!exams.some(e=>e.id===selected))selected=exams[0]?.id||'';
 $('examSelect').value=selected;
 if(selected){
  await loadQuestions();
  await loadResults();
 }else{
  questions=[];
  renderQuestions();
  updateExamInfo();
  $('previewArea').innerHTML='<div class="notice">ابتدا یک آزمون انتخاب کنید.</div>';
 }
}
async function loadQuestions(){
 if(!selected)return;
 const d=await api('/api/teacher/questions',{examId:selected});
 questions=d.questions||[];
 const e=exams.find(x=>x.id===selected);
 if(e){
  e.totalPoints=Number(d.exam.total_points??e.totalPoints);
  e.title=d.exam.title;
 }
 updateExamInfo();
 renderQuestions();
}
function renderQuestions(){
 const box=$('questionsList');
 if(!selected){
  box.innerHTML='<div class="notice">ابتدا یک آزمون انتخاب کنید.</div>';
  updateExamInfo();
  return;
 }
 if(!questions.length){
  box.innerHTML='<div class="notice">هنوز سؤالی برای این آزمون ثبت نشده است.</div>';
  updateExamInfo();
  return;
 }
 box.innerHTML=questions.map((q,i)=>`
  <div class="question-card">
   <div class="row">
    <h3>سؤال ${fmt(i+1)} ـ ${fmt(q.points)} امتیاز</h3>
    <span class="small">ترتیب ${fmt(q.sortOrder||i+1)}</span>
   </div>
   <p>${esc(q.text)}</p>
   <div class="question-options">
    ${q.options.map((o,j)=>`<div class="question-option ${j===Number(q.correct)?'correct':''}">${j+1}. ${esc(o)} ${j===Number(q.correct)?'✓':''}</div>`).join('')}
   </div>
   <div class="actions">
    <button class="btn secondary" data-edit-question="${esc(q.id)}">ویرایش سؤال</button>
    <button class="btn danger" data-delete-question="${esc(q.id)}">حذف سؤال</button>
   </div>
  </div>`).join('');
 box.querySelectorAll('[data-edit-question]').forEach(b=>b.onclick=()=>editQuestion(b.dataset.editQuestion));
 box.querySelectorAll('[data-delete-question]').forEach(b=>b.onclick=()=>deleteQuestion(b.dataset.deleteQuestion));
 updateExamInfo();
}
function editQuestion(id){
 const q=questions.find(x=>x.id===id);
 if(!q)return;
 $('editQuestionId').value=q.id;
 $('editQuestionText').value=q.text;
 q.options.forEach((v,i)=>$('editO'+i).value=v);
 $('editCorrect').value=q.correct;
 $('editPoints').value=q.points;
 $('questionEditor').classList.remove('hidden');
 $('questionEditor').scrollIntoView({behavior:'smooth',block:'center'});
}
$('cancelQuestionEdit').onclick=()=>$('questionEditor').classList.add('hidden');
$('saveQuestion').onclick=async()=>{
 try{
  const id=$('editQuestionId').value;
  const text=$('editQuestionText').value.trim();
  const options=[0,1,2,3].map(i=>$('editO'+i).value.trim());
  const correct=Number($('editCorrect').value);
  const points=Number($('editPoints').value);
  if(!text||options.some(x=>!x))throw Error('متن سؤال و هر چهار گزینه را کامل کنید.');
  if(!Number.isFinite(points)||points<=0)throw Error('امتیاز سؤال معتبر نیست.');
  if(current()?.attemptCount>0&&!confirm('برای این آزمون نتیجه ثبت شده است. تغییر سؤال ممکن است با سوابق قبلی هماهنگ نباشد. ادامه می‌دهید؟'))return;
  await api('/api/teacher/update-question',{id,text,options,correct,points});
  $('questionEditor').classList.add('hidden');
  await loadQuestions();
  await loadExams();
  note('سؤال ویرایش شد.');
 }catch(e){note(e.message,true)}
};
async function deleteQuestion(id){
 const q=questions.find(x=>x.id===id);
 if(!q)return;
 const warning=current()?.attemptCount>0?
  'برای این آزمون نتیجه ثبت شده است. حذف سؤال روی نتایج ثبت‌شده قبلی اثری ندارد، اما ساختار آزمون تغییر می‌کند. حذف شود؟':
  'این سؤال حذف شود؟';
 if(!confirm(warning))return;
 try{
  await api('/api/teacher/delete-question',{id});
  await loadQuestions();
  await loadExams();
  note('سؤال حذف شد.');
 }catch(e){note(e.message,true)}
}
$('examSelect').onchange=async()=>{
 selected=$('examSelect').value;
 try{
  await loadQuestions();
  await loadResults();
  $('previewArea').innerHTML='<div class="notice">برای مشاهده پیش‌نمایش روی «شروع پیش‌نمایش» بزنید.</div>';
 }catch(e){note(e.message,true)}
};
$('createExam').onclick=async()=>{
 try{
  const title=$('examTitle').value.trim();
  const duration=$('duration').value;
  const totalPoints=Number($('newTotalPoints').value);
  if(!title)throw Error('عنوان آزمون را وارد کنید.');
  if(!Number.isFinite(totalPoints)||totalPoints<=0)throw Error('نمره کل معتبر نیست.');
  const d=await api('/api/teacher/create-exam',{title,duration:duration?Number(duration):null,totalPoints});
  selected=d.examId;
  $('examTitle').value='';
  $('duration').value='';
  await loadExams();
  note('آزمون ساخته شد. حالا سؤال‌های آن را اضافه کنید.');
 }catch(e){note(e.message,true)}
};
$('saveExam').onclick=async()=>{
 try{
  const title=$('editExamTitle').value.trim();
  const duration=$('editDuration').value;
  const totalPoints=Number($('editTotalPoints').value);
  if(!title)throw Error('عنوان آزمون لازم است.');
  if(!Number.isFinite(totalPoints)||totalPoints<=0)throw Error('نمره کل معتبر نیست.');
  if(current()?.attemptCount>0&&!confirm('این آزمون نتیجه ثبت‌شده دارد. تغییر مشخصات آزمون را ادامه می‌دهید؟'))return;
  await api('/api/teacher/update-exam',{examId:selected,title,duration:duration?Number(duration):null,totalPoints});
  await loadExams();
  note('مشخصات آزمون ذخیره شد.');
 }catch(e){note(e.message,true)}
};
$('archiveExam').onclick=async()=>{
 if(!selected)return;
 if(!confirm('این آزمون بایگانی شود؟ دیگر در فهرست فعال و دسترسی دانش‌آموزان نمایش داده نمی‌شود؛ نتایج و سوابق حفظ خواهند شد.'))return;
 try{
  await api('/api/teacher/archive-exam',{examId:selected});
  selected='';
  await loadExams();
  note('آزمون با حفظ نتایج بایگانی شد.');
 }catch(e){note(e.message,true)}
};
$('addQuestion').onclick=async()=>{
 try{
  const text=$('questionText').value.trim();
  const options=[0,1,2,3].map(i=>$('o'+i).value.trim());
  const points=Number($('points').value);
  if(!selected)throw Error('ابتدا آزمون را انتخاب کنید.');
  if(!text||options.some(x=>!x))throw Error('متن سؤال و چهار گزینه را کامل کنید.');
  if(!Number.isFinite(points)||points<=0)throw Error('امتیاز سؤال معتبر نیست.');
  await api('/api/teacher/add-question',{examId:selected,text,options,correct:Number($('correct').value),points});
  $('questionText').value='';
  [0,1,2,3].forEach(i=>$('o'+i).value='');
  await loadQuestions();
  await loadExams();
  note('سؤال ثبت شد. وضعیت مجموع امتیازها را بررسی کنید.');
 }catch(e){note(e.message,true)}
};
$('copyExam').onclick=async()=>{
 const url=location.origin+location.pathname.replace(/teacher\.html.*$/,'index.html')+'?exam='+encodeURIComponent(selected);
 try{await navigator.clipboard.writeText(url);note('لینک آزمون کپی شد.')}
 catch{note(url)}
};
$('reloadExam').onclick=async()=>{
 try{await loadExams();note('اطلاعات آزمون به‌روزرسانی شد.')}
 catch(e){note(e.message,true)}
};
$('refreshQuestions').onclick=async()=>{
 try{await loadQuestions();note('سؤال‌ها به‌روزرسانی شدند.')}
 catch(e){note(e.message,true)}
};

function startPreview(){
 if(!questions.length)return note('این آزمون هنوز سؤالی ندارد.',true);
 previewAnswers={};
 $('previewArea').innerHTML=`
  <div class="notice">پیش‌نمایش آزمایشی: پاسخ‌ها فقط در همین صفحه بررسی می‌شوند و هیچ نتیجه‌ای ثبت نخواهد شد.</div>
  <h3>${esc(current()?.title||'آزمون')}</h3>
  <div id="previewQuestions"></div>
  <div class="actions">
   <button class="btn" id="checkPreview">بررسی پاسخ‌های آزمایشی</button>
   <button class="btn secondary" id="resetPreview">پاک کردن پاسخ‌ها</button>
  </div>
  <div id="previewResult"></div>`;
 const host=$('previewQuestions');
 questions.forEach((q,i)=>{
  const div=document.createElement('div');
  div.className='question-card';
  div.innerHTML=`<h3>سؤال ${i+1} ـ ${fmt(q.points)} امتیاز</h3><p>${esc(q.text)}</p>`+
   q.options.map((o,j)=>`<label class="preview-choice"><input type="radio" name="preview-${i}" value="${j}"><span>${esc(o)}</span></label>`).join('');
  div.querySelectorAll('input').forEach(inp=>inp.onchange=()=>previewAnswers[q.id]=Number(inp.value));
  host.appendChild(div);
 });
 $('checkPreview').onclick=()=>{
  let earned=0,answered=0,correct=0;
  questions.forEach(q=>{
   if(previewAnswers[q.id]!==undefined){
    answered++;
    if(previewAnswers[q.id]===Number(q.correct)){earned+=Number(q.points);correct++;}
   }
  });
  $('previewResult').innerHTML=`<div class="notice success">پاسخ داده‌شده: ${answered} از ${questions.length}<br>پاسخ صحیح: ${correct}<br>نمره آزمایشی: <b>${fmt(earned)} از ${fmt(current()?.totalPoints)}</b><br><span class="small">این نمره فقط آزمایشی است و ذخیره نشده است.</span></div>`;
 };
 $('resetPreview').onclick=startPreview;
}
$('startPreview').onclick=startPreview;

$('addStudent').onclick=async()=>{
 try{
  const name=$('studentName').value.trim(),code=$('studentCode').value.trim();
  if(!name||!code)throw Error('نام و کد ورود را وارد کنید.');
  const d=await api('/api/teacher/add-student',{name,code});
  $('studentAdded').innerHTML=`<b>دانش‌آموز ${esc(d.name)} با موفقیت ثبت شد.</b><br>کد ورود اختصاصی ثبت شد.`;
  $('studentAdded').className='notice success';
  $('studentName').value='';$('studentCode').value='';
  await loadStudents();
  note('دانش‌آموز به دفتر دائمی اضافه شد.');
 }catch(e){note(e.message,true)}
};
async function loadStudents(){
 try{
  const d=await api('/api/teacher/students');
  students=d.students||[];
  $('students').innerHTML=students.length?students.map(x=>`
   <tr>
    <td>${esc(x.name)}</td><td>${fmt(x.examCount)}</td><td>${fmt(x.attemptCount)}</td>
    <td>${new Date(x.createdAt).toLocaleDateString('fa-IR')}</td>
    <td><button class="btn secondary" data-edit-student="${esc(x.id)}">ویرایش</button>
    <button class="btn danger" data-archive-student="${esc(x.id)}">بایگانی</button></td>
   </tr>`).join(''):'<tr><td colspan="5" class="muted">هنوز دانش‌آموز فعالی ثبت نشده است.</td></tr>';
  $('students').querySelectorAll('[data-edit-student]').forEach(b=>b.onclick=()=>editStudent(b.dataset.editStudent));
  $('students').querySelectorAll('[data-archive-student]').forEach(b=>b.onclick=()=>archiveStudent(b.dataset.archiveStudent));
 }catch(e){
  $('students').innerHTML=`<tr><td colspan="5" class="muted">${esc(e.message)}</td></tr>`;
 }
}
function editStudent(id){
 const s=students.find(x=>x.id===id);
 if(!s)return;
 $('editStudentId').value=s.id;
 $('editStudentName').value=s.name;
 $('editStudentCode').value='';
 $('studentEditor').classList.remove('hidden');
 $('studentEditor').scrollIntoView({behavior:'smooth',block:'center'});
}
$('cancelStudentEdit').onclick=()=>$('studentEditor').classList.add('hidden');
$('saveStudent').onclick=async()=>{
 try{
  const id=$('editStudentId').value;
  const name=$('editStudentName').value.trim();
  const code=$('editStudentCode').value.trim();
  if(!name||!code)throw Error('نام و کد جدید را وارد کنید.');
  if(!confirm('کد ورود قبلی با کد جدید جایگزین می‌شود. ادامه می‌دهید؟'))return;
  await api('/api/teacher/update-student',{id,name,code});
  $('studentEditor').classList.add('hidden');
  await loadStudents();
  note('اطلاعات دانش‌آموز به‌روزرسانی شد.');
 }catch(e){note(e.message,true)}
};
async function archiveStudent(id){
 const s=students.find(x=>x.id===id);
 if(!s)return;
 if(!confirm(`دانش‌آموز «${s.name}» بایگانی شود؟ ورودهای آینده مسدود می‌شوند، اما سوابق و نتایج قبلی باقی می‌مانند.`))return;
 try{
  await api('/api/teacher/archive-student',{id});
  await loadStudents();
  note('دانش‌آموز با حفظ سوابق بایگانی شد.');
 }catch(e){note(e.message,true)}
}
async function loadResults(){
 if(!selected){
  $('results').innerHTML='<tr><td colspan="3" class="muted">آزمونی انتخاب نشده است.</td></tr>';
  $('countResults').textContent='۰';$('avgResult').textContent='—';$('topResult').textContent='—';
  return;
 }
 try{
  const d=await api('/api/teacher/results',{examId:selected}),rows=d.results||[];
  const total=Number(current()?.totalPoints||0);
  $('countResults').textContent=fmt(rows.length);
  $('avgResult').textContent=rows.length?fmt(rows.reduce((a,x)=>a+Number(x.score),0)/rows.length)+' / '+fmt(total):'—';
  $('topResult').textContent=rows.length?fmt(Math.max(...rows.map(x=>Number(x.score))))+' / '+fmt(total):'—';
  $('results').innerHTML=rows.length?rows.map(x=>`
   <tr><td>${esc(x.name)}</td><td><b>${fmt(x.score)} / ${fmt(total)}</b></td>
   <td>${new Date(x.submittedAt).toLocaleString('fa-IR')}</td></tr>`).join(''):
   '<tr><td colspan="3" class="muted">هنوز نتیجه‌ای ثبت نشده است.</td></tr>';
 }catch(e){note(e.message,true)}
}
$('refreshStudents').onclick=loadStudents;
$('refreshResults').onclick=loadResults;

(async()=>{
 if(!key){note('کلید اختصاصی در لینک پنل وجود ندارد. لینک کامل معلم را باز کنید.',true);return;}
 try{
  await loadExams();
  await loadStudents();
 }catch(e){note(e.message,true)}
})();
