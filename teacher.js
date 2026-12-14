const API=window.AZMOON_CONFIG.API_BASE, $=id=>document.getElementById(id);
const key=decodeURIComponent(location.hash.slice(1));
let exams=[], selected='';
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function note(s,err=false){$('globalMsg').textContent=s;$('globalMsg').className='notice '+(err?'error':'success')}
async function api(path,body={}){
 const r=await fetch(API+path,{method:'POST',headers:{'Content-Type':'application/json','X-Teacher-Key':key},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(d.error||'خطا در ارتباط با سرور');return d;
}
function current(){return exams.find(x=>x.id===selected)}
async function loadExams(){
 const d=await api('/api/teacher/exams');exams=d.exams;
 $('examSelect').innerHTML=exams.length?exams.map(e=>`<option value="${e.id}">${esc(e.title)}</option>`).join(''):'<option value="">هنوز آزمونی ساخته نشده</option>';
 if(selected&&exams.some(e=>e.id===selected))$('examSelect').value=selected;else selected=exams[0]?.id||'';
 updateExamInfo();if(selected)loadResults();
}
function updateExamInfo(){const e=current();$('examSelect').value=selected;$('examInfo').textContent=e?`شناسه آزمون: ${e.id} | تعداد سؤال: ${e.questionCount} | مدت: ${e.duration?e.duration+' دقیقه':'بدون محدودیت'}`:'ابتدا آزمون بسازید.';$('copyExam').disabled=!e}
$('examSelect').addEventListener('change',()=>{selected=$('examSelect').value;updateExamInfo();loadResults()});
$('createExam').onclick=async()=>{try{const title=$('examTitle').value.trim(),duration=$('duration').value;if(!title)throw Error('عنوان آزمون را وارد کنید.');const d=await api('/api/teacher/create-exam',{title,duration:duration?Number(duration):null});selected=d.examId;await loadExams();note('آزمون ساخته شد. حالا سؤال‌ها را اضافه کنید.')}catch(e){note(e.message,true)}};
$('addQuestion').onclick=async()=>{try{const options=[0,1,2,3].map(i=>$('o'+i).value.trim()),text=$('questionText').value.trim();if(!selected)throw Error('ابتدا آزمون را انتخاب کنید.');if(!text||options.some(x=>!x))throw Error('متن سؤال و هر چهار گزینه را کامل کنید.');await api('/api/teacher/add-question',{examId:selected,text,options,correct:Number($('correct').value),points:Number($('points').value)});$('questionText').value='';[0,1,2,3].forEach(i=>$('o'+i).value='');await loadExams();note('سؤال با موفقیت ثبت شد.')}catch(e){note(e.message,true)}};
$('addStudent').onclick=async()=>{
 try{
  const name=$('studentName').value.trim();if(!name)throw Error('نام دانش‌آموز را وارد کنید.');
  const d=await api('/api/teacher/add-student',{name});
  $('studentAdded').innerHTML=`<b>دانش‌آموز ثبت شد: ${esc(d.name)}</b><br>کد اختصاصی: <strong dir="ltr" style="font-size:1.2em;letter-spacing:2px">${esc(d.code)}</strong><br><span>این کد را همین حالا یادداشت و فقط به همین دانش‌آموز تحویل بده؛ بعداً دوباره نمایش داده نمی‌شود.</span><div class="actions"><button type="button" class="btn secondary" id="copyStudentCode">کپی کد</button></div>`;
  $('studentAdded').className='notice success';
  $('copyStudentCode').onclick=async()=>{try{await navigator.clipboard.writeText(d.code);note('کد دانش‌آموز کپی شد.')}catch{note('کپی خودکار ممکن نشد؛ کد را دستی یادداشت کن.',true)}};
  $('studentName').value='';await loadStudents();note('دانش‌آموز به دفتر دائمی اضافه شد.');
 }catch(e){note(e.message,true)}
};
$('copyExam').onclick=async()=>{const url=location.origin+location.pathname.replace(/teacher\.html.*$/,'index.html')+'?exam='+selected;try{await navigator.clipboard.writeText(url);note('لینک آزمون کپی شد.')}catch{note(url)}};
async function loadStudents(){
 try{
  const d=await api('/api/teacher/students'),rows=d.students;
  $('students').innerHTML=rows.length?rows.map(x=>`<tr><td>${esc(x.name)}</td><td>${Number(x.examCount)}</td><td>${Number(x.attemptCount)}</td><td>${new Date(x.createdAt).toLocaleDateString('fa-IR')}</td></tr>`).join(''):'<tr><td colspan="4" class="muted">هنوز دانش‌آموزی ثبت نشده است.</td></tr>';
 }catch(e){$('students').innerHTML=`<tr><td colspan="4" class="muted">${esc(e.message)}</td></tr>`}
}
async function loadResults(){
 if(!selected)return;
 try{
  const d=await api('/api/teacher/results',{examId:selected}),rows=d.results;
  $('countResults').textContent=rows.length;$('avgResult').textContent=rows.length?(rows.reduce((a,x)=>a+x.score,0)/rows.length).toFixed(2):'—';
  $('topResult').textContent=rows.length?Math.max(...rows.map(x=>x.score)).toFixed(2):'—';
  $('results').innerHTML=rows.length?rows.map(x=>`<tr><td>${esc(x.name)}</td><td><b>${Number(x.score).toFixed(2)} / ۲۰</b></td><td>${new Date(x.submittedAt).toLocaleString('fa-IR')}</td></tr>`).join(''):'<tr><td colspan="3" class="muted">هنوز نتیجه‌ای ثبت نشده است.</td></tr>';
 }catch(e){note(e.message,true)}
}
$('refreshResults').onclick=loadResults;
$('refreshStudents').onclick=loadStudents;
(async()=>{if(!key){note('کلید اختصاصی در لینک پنل وجود ندارد. لینک کامل معلم را باز کنید.',true);return}try{await loadExams();await loadStudents()}catch(e){note(e.message,true)}})();
