const API=window.AZMOON_CONFIG.API_BASE;
const $=id=>document.getElementById(id);
const msg=(s,err=false)=>{$('msg').textContent=s;$('msg').className='notice '+(err?'error':'success')};
let token=null, examData=null, answers={}, timerId=null, submitting=false;
const params=new URLSearchParams(location.search);
const examInput=$('exam'); if(params.get('exam')) examInput.value=params.get('exam');
function showExam(data){
  examData=data; $('login').classList.add('hidden');
  const box=document.querySelector('.grid');
  box.innerHTML=`<article class="card"><div class="row"><div><h2>${esc(data.title)}</h2><p class="sub">نام دانش‌آموز: ${esc(data.studentName)}</p></div><span class="timer" id="timer">${data.duration?'در حال آماده‌سازی تایمر':'بدون محدودیت زمانی'}</span></div><div id="questions"></div><div id="submitMsg" class="notice hidden"></div><button class="btn" id="submitExam">ثبت نهایی پاسخ‌ها</button></article>`;
  const q=$('questions');
  data.questions.forEach((item,i)=>{
    const el=document.createElement('div');el.className='qbox';
    el.innerHTML=`<div class="qtitle">${i+1}. ${esc(item.text)}</div>`+item.options.map((o,j)=>`<label class="option"><input type="radio" name="q${i}" value="${j}"><span>${esc(o)}</span></label>`).join('');
    el.querySelectorAll('input').forEach(inp=>inp.addEventListener('change',()=>{answers[item.id]=Number(inp.value);el.querySelectorAll('.option').forEach(x=>x.classList.remove('selected'));inp.closest('.option').classList.add('selected');saveSession()}));
    q.appendChild(el);
  });
  $('submitExam').onclick=submitExam;
  if(data.duration){
    const end=Number(data.deadline);
    if(!Number.isFinite(end)||end<=0){
      $('timer').textContent='خطای زمان‌بندی';
      $('submitMsg').textContent='زمان آزمون از سرور دریافت نشد. با معلم تماس بگیر.';
      $('submitMsg').className='notice error';
      $('submitExam').disabled=true;
    } else tick(end);
  }
}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function saveSession(){if(examData)sessionStorage.setItem('az_session_'+examData.examId,JSON.stringify({token,answers,examData}))}
async function login(){
 const examId=$('exam').value.trim(),code=$('code').value.trim();if(!examId||!code)return msg('شناسه آزمون و کد دانش‌آموز را وارد کن.',true);
 $('login').disabled=true;
 try{
  const r=await fetch(API+'/api/student/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({examId,code})});const d=await r.json();if(!r.ok)throw Error(d.error||'ورود انجام نشد');
  token=d.token;answers={};sessionStorage.removeItem('az_session_'+examId);showExam(d);saveSession();
 }catch(e){msg(e.message,true)}finally{$('login').disabled=false}
}
async function submitExam(){
 if(!token||submitting)return;
 submitting=true;const b=$('submitExam');b.disabled=true;
 try{
  const r=await fetch(API+'/api/student/submit',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({answers})});
  const d=await r.json();if(!r.ok)throw Error(d.error||'ثبت پاسخ‌ها ناموفق بود');
  sessionStorage.removeItem('az_session_'+examData.examId);
  document.querySelector('.grid').innerHTML=`<article class="card" style="text-align:center;padding:42px 22px"><div class="logo" style="margin:0 auto 18px">✓</div><h2>آزمون با موفقیت ثبت شد</h2><p class="sub">${esc(d.studentName)} عزیز، نتیجه آزمونت آماده است.</p><div style="font-size:clamp(48px,12vw,76px);font-weight:900;color:#536dfe;margin:20px">${Number(d.score).toFixed(2)}<small style="font-size:20px"> / ${Number(d.totalPoints??20).toLocaleString("fa-IR")}</small></div><p class="muted">پاسخ‌های درست: ${d.correct} از ${d.total}</p><div class="notice success">آفرین! تلاش تو ثبت شد. نتیجه برای معلم هم ارسال شده است.</div></article>`;
 }catch(e){
  const m=$('submitMsg');m.textContent=e.message+' — پاسخ‌ها در همین صفحه نگه داشته شده‌اند؛ دوباره تلاش کن.';m.className='notice error';
  b.disabled=false;submitting=false;
 }
}
function tick(end){
 clearInterval(timerId);
 const update=()=>{
  const left=Math.max(0,Math.ceil((end-Date.now())/1000));
  const el=$('timer');if(!el)return;
  el.textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');
  if(left<=0){
   clearInterval(timerId);
   document.querySelectorAll('#questions input').forEach(x=>x.disabled=true);
   $('submitMsg').textContent='زمان آزمون تمام شد؛ پاسخ‌ها در حال ثبت خودکار هستند.';
   $('submitMsg').className='notice';
   submitExam();
  }
 };
 update();timerId=setInterval(update,500);
}
$('login').addEventListener('click',login);
const examId=examInput.value.trim();
if(examId){
 const raw=sessionStorage.getItem('az_session_'+examId);
 if(raw){
  try{
   const s=JSON.parse(raw);
   if(!s.token||!s.examData||!Array.isArray(s.examData.questions))throw Error('bad session');
   token=s.token;answers=s.answers||{};showExam(s.examData);
   s.examData.questions.forEach((q,i)=>{
    if(answers[q.id]!==undefined){
     const inp=document.querySelector(`input[name="q${i}"][value="${answers[q.id]}"]`);
     if(inp){inp.checked=true;inp.closest('.option').classList.add('selected')}
    }
   });
  }catch{sessionStorage.removeItem('az_session_'+examId)}
 }
}
