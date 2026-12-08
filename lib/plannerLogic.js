import { initPeople } from "./peopleLogic";

// All calculations and saving for the planner screen.
// Monthly flow: salary -> EMIs and bills come off the top -> save a share of what is left -> the rest is split into Needs and Accessories.
export function initPlanner(opts){
// The offline copy is kept per user, so two people on one phone never see each other's numbers.
var KEY="budget-planner-v1:"+opts.uid, MODE_KEY="budget-planner-mode";
try{localStorage.removeItem("budget-planner-v1")}catch(e){}
var COLORS=["#8F82FF","#22C7B8","#FF9F7A","#F472B6","#60A5FA","#FBBF24","#34D399","#C084FC","#FB7185","#2DD4BF","#A3E635","#F59E0B"];
var NEEDS_SHARE=0.625; // of what is left after bills and savings: 50/30 in the 50/30/20 rule
var $=function(id){return document.getElementById(id)};
var inr=function(n){var v=Math.round(n);return (v<0?"-":"")+"₹"+Math.abs(v).toLocaleString("en-IN")};
var num=function(v){var n=parseFloat(v);return isFinite(n)&&n>0?n:0};
var ym=function(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")};
var uid=function(){return "c"+Date.now().toString(36)+Math.random().toString(36).slice(2,6)};
var pad=function(n){return String(n).padStart(2,"0")};
var today=new Date(), cur=ym(today), chartMode="planned";
function dkey(d){return ym(d)+"-"+pad(d.getDate())}
function dmy(k){return k?k.slice(8,10)+"/"+k.slice(5,7)+"/"+k.slice(0,4):""} // "2026-12-08" -> "08/12/2026"
// Date fields always read dd/mm/yyyy: the real date input stays (it opens the phone's picker)
// but its own text is hidden, and a dd/mm/yyyy copy is drawn on top of it.
function dateBox(inp){
  var show=inp.parentNode.querySelector(".date-show"),pv=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value");
  function paint(){show.textContent=dmy(pv.get.call(inp))||"dd/mm/yyyy";show.classList.toggle("empty",!pv.get.call(inp))}
  Object.defineProperty(inp,"value",{configurable:true,get:function(){return pv.get.call(inp)},set:function(v){pv.set.call(inp,v);paint()}});
  inp.addEventListener("input",paint);inp.addEventListener("change",paint);
  inp.addEventListener("click",function(){try{inp.showPicker()}catch(e){}});
  paint();
}
document.querySelectorAll(".date-in input").forEach(dateBox);
function dim(key){return new Date(+key.slice(0,4),+key.slice(5),0).getDate()}
function ordinal(n){var s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0])}
function roundTo100(n){return Math.round(n/100)*100}
function rateTarget(base,t){return roundTo100(Math.max(base,0)*t/100)}

function emptyMonth(){return {salary:0,extra:0,rate:20,goal:0,bills:[],spends:[]}}
// "sample" here only means nothing has been saved on this device yet, so the copy on the server wins.
var state={v:2,sample:true,updatedAt:0,months:{}};
try{var raw=localStorage.getItem(KEY);if(raw){var p=JSON.parse(raw);if(p&&p.months)state=p}}catch(e){}

// Brings months saved by older versions up to date: category actuals became spends, fixed-bill categories become EMIs and bills.
function normalize(m,key){
  if(!m.spends){
    m.spends=[];
    (m.cats||[]).forEach(function(c){
      if(num(c.actual)>0)m.spends.push({id:uid(),title:c.name,amount:num(c.actual),kind:c.group==="personal"?"want":"need",date:key+"-01",ts:Date.now()});
    });
  }
  if(!m.bills){
    m.bills=(m.cats||[]).filter(function(c){return c.group==="fixed"&&num(c.planned)>0})
      .map(function(c){return {id:uid(),name:c.name,amount:num(c.planned),due:1}});
  }
  delete m.cats;
  if(m.rate===undefined)m.rate=num(m.goal)?0:20;
  dropSamples(m);
  return m;
}
// Older versions filled new accounts with sample EMIs and spends. Remove them, but only when all three
// sample EMIs are still exactly as created, so real EMIs with similar names are never touched.
var SAMPLE_BILLS=[["rent",8000,1],["bike emi",3000,5],["electricity",1200,10]];
var SAMPLE_SPENDS=[["groceries",1200,"need"],["petrol",300,"need"],["spray",450,"want"]];
function dropSamples(m){
  if(m.samplesChecked)return;
  m.samplesChecked=true;
  var hits=m.bills.filter(function(b){return SAMPLE_BILLS.some(function(x){return b.name.trim().toLowerCase()===x[0]&&num(b.amount)===x[1]&&(b.due||1)===x[2]})});
  if(hits.length!==3)return;
  var ids={};hits.forEach(function(b){ids[b.id]=1});
  m.bills=m.bills.filter(function(b){return !ids[b.id]});
  var left=SAMPLE_SPENDS.slice();
  m.spends=m.spends.filter(function(x){
    if(x.billId&&ids[x.billId])return false; // the sample "Rent paid" entry
    for(var i=0;i<left.length;i++){
      if(x.title.trim().toLowerCase()===left[i][0]&&num(x.amount)===left[i][1]&&x.kind===left[i][2]){left.splice(i,1);return false}
    }
    return true;
  });
  if(num(m.salary)===30000)m.salary=0; // the sample salary
}
function month(){
  if(!state.months[cur]){
    var keys=Object.keys(state.months).sort(), src=null;
    for(var i=0;i<keys.length;i++){if(keys[i]<cur)src=keys[i]}
    if(!src&&keys.length)src=keys[0];
    if(src){
      var s=normalize(state.months[src],src);
      state.months[cur]={salary:0,extra:0,goal:s.rate?0:s.goal,rate:s.rate,spends:[],samplesChecked:true,
        bills:s.bills.map(function(b){return {id:uid(),name:b.name,amount:b.amount,due:b.due}})};
    }else{state.months[cur]=emptyMonth();state.months[cur].samplesChecked=true}
  }
  return normalize(state.months[cur],cur);
}

/* ---------- words that tell needs, accessories and bills apart ---------- */
var NEED_WORDS="food lunch dinner breakfast tea coffee snacks snack groceries grocery vegetables veg fruits milk rice petrol diesel fuel bus auto taxi cab uber ola rapido metro train flight travel rent emi bill bills electricity current recharge mobile internet wifi broadband gas cylinder water medicine medical doctor hospital pharmacy fees school college insurance loan".split(" ");
var WANT_WORDS="dress shirt tshirt t-shirt jeans pant pants kurta saree top clothes clothing shoes shoe chappal sandal slipper spray perfume deo deodorant grooming salon haircut hair beard trimmer watch bag wallet belt accessories accessory gift movie cosmetics makeup cream lotion jewellery jewelry ring home decor furniture gadget headphones earphones earbuds sunglasses cap".split(" ");
var BILL_WORDS="rent emi bill bills electricity current insurance loan fees maintenance broadband wifi internet".split(" ");
function words(t){return (t||"").toLowerCase().split(/[^a-z-]+/)}
function guessKind(title){
  var w=words(title);
  for(var i=0;i<w.length;i++){if(WANT_WORDS.indexOf(w[i])>=0)return "want";if(NEED_WORDS.indexOf(w[i])>=0)return "need"}
  return null;
}
function isBillTitle(t){var w=words(t);for(var i=0;i<w.length;i++)if(BILL_WORDS.indexOf(w[i])>=0)return true;return false}
function paidSpend(m,b){for(var i=0;i<m.spends.length;i++)if(m.spends[i].billId===b.id)return m.spends[i];return null}

/* ---------- the numbers ---------- */
function calc(m){
  var r={income:num(m.salary)+num(m.extra),bills:0,billsPaid:0,unpaid:0,needUsed:0,wantUsed:0,spent:0};
  var ids={};
  m.bills.forEach(function(b){ids[b.id]=b});
  var paidBy={};
  m.spends.forEach(function(x){
    var a=num(x.amount);r.spent+=a;
    if(x.billId&&ids[x.billId]){paidBy[x.billId]=(paidBy[x.billId]||0)+a;return}
    if(x.kind==="want")r.wantUsed+=a;else r.needUsed+=a;
  });
  m.bills.forEach(function(b){
    var paid=paidBy[b.id]||0;
    r.bills+=Math.max(num(b.amount),paid);r.billsPaid+=paid;if(!paid)r.unpaid++;
  });
  r.afterBills=r.income-r.bills;
  if(m.rate)m.goal=rateTarget(r.afterBills,m.rate); // savings follow the chosen % unless a custom goal was typed
  r.goal=num(m.goal);
  r.rest=Math.max(r.afterBills-r.goal,0);
  r.needs=roundTo100(r.rest*NEEDS_SHARE);r.wants=r.rest-r.needs;
  r.left=r.income-r.spent;
  // what you keep if you stay inside both budgets; going over either eats into it
  r.expSave=r.afterBills-Math.max(r.needUsed,r.needs)-Math.max(r.wantUsed,r.wants);
  return r;
}
function daysLeft(){
  var nowKey=ym(today);
  if(cur===nowKey)return dim(cur)-today.getDate()+1;
  return cur>nowKey?dim(cur):0;
}

/* ---------- saving ---------- */
var cloudOK=false,writing=false,dirty=false,timer=null;
function setStatus(){
  $("status").textContent=(cloudOK?"Saved to your database. ":"Not saved to the database yet. A copy is kept on this device. ")+"Never type bank, card, PAN, Aadhaar or OTP details here. Amounts only.";
}
function flush(){
  if(writing){dirty=true;return}
  writing=true;dirty=false;
  fetch("/api/state",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(state)})
    .then(function(res){if(res.status===401){location.href="/login";return}cloudOK=res.ok},function(){cloudOK=false})
    .then(function(){writing=false;setStatus();if(dirty)flush()});
}
function save(){
  state.sample=false;state.updatedAt=Date.now();
  try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}
  clearTimeout(timer);timer=setTimeout(flush,900);
}
function initCloud(){
  fetch("/api/state",{cache:"no-store"}).then(function(res){
    if(res.status===401){location.href="/login";return null}
    if(!res.ok)throw new Error("load failed");
    return res.json();
  }).then(function(j){
    if(!j)return;
    cloudOK=true;
    var d=j.data;
    if(d&&d.months&&(state.sample||(d.updatedAt||0)>=(state.updatedAt||0))){
      state=d;
      try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}
      renderAll();
    }else if(!state.sample){flush()}
    setStatus();
  }).catch(function(){cloudOK=false;setStatus()});
}

/* ---------- app-styled confirm dialog (instead of the browser's confirm box) ---------- */
function ask(title,text,okLabel){
  return new Promise(function(resolve){
    var modal=$("modal"),ok=$("mOk"),cancel=$("mCancel"),back=document.activeElement;
    $("mTitle").textContent=title;$("mText").textContent=text;ok.textContent=okLabel;
    modal.hidden=false;requestAnimationFrame(function(){modal.classList.add("open")});
    cancel.focus();
    function done(v){
      modal.classList.remove("open");
      setTimeout(function(){modal.hidden=true},200);
      ok.removeEventListener("click",yes);cancel.removeEventListener("click",no);
      modal.removeEventListener("click",outside);document.removeEventListener("keydown",key);
      if(back&&back.focus)back.focus();
      resolve(v);
    }
    function yes(){done(true)}
    function no(){done(false)}
    function outside(e){if(e.target===modal)done(false)}
    function key(e){
      if(e.key==="Escape")done(false);
      if(e.key==="Tab"){ // keep focus inside the dialog
        var f=[cancel,ok],i=f.indexOf(document.activeElement);
        e.preventDefault();f[(i+(e.shiftKey?f.length-1:1))%f.length].focus();
      }
    }
    ok.addEventListener("click",yes);cancel.addEventListener("click",no);
    modal.addEventListener("click",outside);document.addEventListener("keydown",key);
  });
}

/* ---------- EMIs and bills ---------- */
function billStatus(m,b){
  var ps=paidSpend(m,b),last=dim(cur),day=Math.min(b.due||1,last),nowKey=ym(today);
  if(ps){
    return {cls:"paid",text:"Paid on "+dmy(ps.date)};
  }
  if(cur<nowKey)return {cls:"late",text:"Not marked paid"};
  if(cur>nowKey)return {cls:"idle",text:"Due on the "+ordinal(day)};
  var diff=day-today.getDate();
  if(diff<0)return {cls:"late",text:"Overdue by "+(-diff)+" day"+(diff<-1?"s":"")};
  if(diff===0)return {cls:"soon",text:"Due today"};
  if(diff<=3)return {cls:"soon",text:"Due in "+diff+" day"+(diff>1?"s":"")};
  return {cls:"idle",text:"Due on the "+ordinal(day)+", in "+diff+" days"};
}
/* ---------- motion helpers: only the row you touched animates ---------- */
var fresh=null,popped=null;
/* ---------- toast: a short note after something worked (or failed) ---------- */
var toastTimer=null;
function toast(msg,bad){
  var t=$("toast");
  $("toastText").textContent=msg;
  t.classList.toggle("bad",!!bad);
  t.classList.remove("show");void t.offsetWidth;t.classList.add("show");
  clearTimeout(toastTimer);toastTimer=setTimeout(function(){t.classList.remove("show")},2400);
}
function leave(el,then){ // fade a row out, then remove its data
  if(!el||window.matchMedia("(prefers-reduced-motion: reduce)").matches){then();return}
  el.classList.add("leaving");setTimeout(then,190);
}
function togglePaid(m,b){
  popped=b.id;
  var ps=paidSpend(m,b);
  if(ps){m.spends=m.spends.filter(function(x){return x!==ps});toast(b.name+" marked not paid")}
  else{toast(b.name+" marked paid");
    var day=Math.min(b.due||1,dim(cur)),isNow=cur===ym(today);
    m.spends.push({id:uid(),title:b.name,amount:num(b.amount),kind:"need",billId:b.id,date:isNow?dkey(today):cur+"-"+pad(day),ts:Date.now()});
  }
  save();renderSpends();update();
}
/* edit one EMI or bill in place */
var editing=null;
function field(labelText,input){var l=document.createElement("label");l.className="field";l.textContent=labelText;l.appendChild(input);return l}
function editRow(m,b){
  var row=document.createElement("form");row.className="bill editing";row.setAttribute("aria-label","Edit "+b.name);row.autocomplete="off";
  var name=document.createElement("input");name.type="text";name.maxLength=30;name.value=b.name;
  var money=document.createElement("span");money.className="money-in";
  var sym=document.createElement("span");sym.setAttribute("aria-hidden","true");sym.textContent="₹";
  var amt=document.createElement("input");amt.type="number";amt.inputMode="numeric";amt.min="0";amt.value=num(b.amount)||"";
  money.appendChild(sym);money.appendChild(amt);
  var due=document.createElement("input");due.type="number";due.inputMode="numeric";due.min="1";due.max="31";due.value=b.due||1;
  var two=document.createElement("div");two.className="bill-row";
  two.appendChild(field("Amount every month",money));two.appendChild(field("Due day",due));
  var acts=document.createElement("div");acts.className="edit-acts";
  var cancel=document.createElement("button");cancel.type="button";cancel.className="ghost";cancel.textContent="Cancel";
  var ok=document.createElement("button");ok.type="submit";ok.className="primary";ok.textContent="Save";
  acts.appendChild(cancel);acts.appendChild(ok);
  row.appendChild(field("Name",name));row.appendChild(two);row.appendChild(acts);
  function close(){editing=null;update()}
  cancel.addEventListener("click",close);
  row.addEventListener("keydown",function(e){if(e.key==="Escape")close()});
  row.addEventListener("submit",function(e){
    e.preventDefault();
    var n=name.value.trim(),a=num(amt.value),d=Math.round(num(due.value))||1;
    if(!n){name.focus();return}
    if(!a){amt.focus();return}
    var ps=paidSpend(m,b),oldAmt=num(b.amount);
    b.name=n;b.amount=a;b.due=Math.min(Math.max(d,1),31);
    if(ps){ps.title=n;if(num(ps.amount)===oldAmt)ps.amount=a} // keep the payment in your spend list in step
    editing=null;fresh=b.id;save();renderSpends();update();fresh=null;toast(n+" updated");
  });
  setTimeout(function(){name.focus();name.select()},0);
  return row;
}
/* edit one spend in place: title, amount, date, and Need / Accessory */
var spendEditing=null;
function spendEditRow(m,x){
  var row=document.createElement("form");row.className="bill editing sp-edit";row.setAttribute("aria-label","Edit "+x.title);row.autocomplete="off";
  var title=document.createElement("input");title.type="text";title.maxLength=40;title.value=x.title;
  var money=document.createElement("span");money.className="money-in";
  var sym=document.createElement("span");sym.setAttribute("aria-hidden","true");sym.textContent="₹";
  var amt=document.createElement("input");amt.type="number";amt.inputMode="decimal";amt.min="0";amt.value=num(x.amount)||"";
  money.appendChild(sym);money.appendChild(amt);
  var dwrap=document.createElement("span");dwrap.className="date-in";
  var date=document.createElement("input");date.type="date";
  var show=document.createElement("span");show.className="date-show";show.setAttribute("aria-hidden","true");
  dwrap.appendChild(date);dwrap.appendChild(show);dateBox(date);
  date.min=cur+"-01";date.max=cur===ym(today)?dkey(today):cur+"-"+pad(dim(cur));date.value=x.date;
  var two=document.createElement("div");two.className="bill-row";
  two.appendChild(field("Amount",money));two.appendChild(field("Date",dwrap));
  var k=x.kind==="want"?"want":"need",seg=null;
  if(!x.billId){ // an EMI or bill payment always counts as a need
    seg=document.createElement("div");seg.className="seg kind";seg.setAttribute("role","group");seg.setAttribute("aria-label","Counts as");
    [["need","Need"],["want","Accessory"]].forEach(function(o){
      var b=document.createElement("button");b.type="button";b.textContent=o[1];b.setAttribute("aria-pressed",String(k===o[0]));
      b.addEventListener("click",function(){k=o[0];seg.querySelectorAll("button").forEach(function(y){y.setAttribute("aria-pressed",String(y===b))})});
      seg.appendChild(b);
    });
  }
  var acts=document.createElement("div");acts.className="edit-acts";
  var cancel=document.createElement("button");cancel.type="button";cancel.className="ghost";cancel.textContent="Cancel";
  var ok=document.createElement("button");ok.type="submit";ok.className="primary";ok.textContent="Save";
  acts.appendChild(cancel);acts.appendChild(ok);
  row.appendChild(field("What was it?",title));row.appendChild(two);if(seg)row.appendChild(seg);row.appendChild(acts);
  function close(){spendEditing=null;renderSpends()}
  cancel.addEventListener("click",close);
  row.addEventListener("keydown",function(e){if(e.key==="Escape")close()});
  row.addEventListener("submit",function(e){
    e.preventDefault();
    var t=title.value.trim(),a=num(amt.value),d=date.value;
    if(!t){title.focus();return}
    if(!a){amt.focus();return}
    if(!d||d<date.min||d>date.max){date.focus();return}
    x.title=t;x.amount=a;x.date=d;if(!x.billId)x.kind=k;
    spendEditing=null;fresh=x.id;save();renderSpends();update();fresh=null;toast(t+" updated");
  });
  setTimeout(function(){title.focus();title.select()},0);
  return row;
}
function renderBills(m,r){
  var list=$("billList");list.textContent="";
  $("bTotal").textContent=inr(r.bills);
  var bills=m.bills.slice().sort(function(a,b){return (a.due||1)-(b.due||1)});
  if(!bills.length){
    var e=document.createElement("div");e.className="muted";e.textContent="No EMIs or bills yet. Add rent, loan EMIs, phone or electricity bills below.";list.appendChild(e);
  }
  bills.forEach(function(b){
    if(editing===b.id){list.appendChild(editRow(m,b));return}
    var st=billStatus(m,b),paid=st.cls==="paid";
    var row=document.createElement("div");row.className="bill"+(paid?" is-paid":"")+(fresh===b.id?" fresh":"");
    var main=document.createElement("div");main.className="bill-main";
    var nm=document.createElement("b");nm.textContent=b.name;
    var due=document.createElement("small");due.className="due "+st.cls;due.textContent=st.text;
    main.appendChild(nm);main.appendChild(due);
    var amt=document.createElement("b");amt.className="bill-amt";amt.textContent=inr(num(b.amount));
    var acts=document.createElement("div");acts.className="bill-acts";
    var pay=document.createElement("button");pay.type="button";pay.className="pay";pay.setAttribute("aria-pressed",String(paid));
    pay.textContent=paid?"Paid ✓":"Mark paid";
    pay.setAttribute("aria-label",(paid?"Undo paid for ":"Mark paid: ")+b.name);
    if(popped===b.id)pay.classList.add("pop");
    pay.addEventListener("click",function(){togglePaid(m,b)});
    var del=document.createElement("button");del.type="button";del.className="del";del.textContent="×";del.setAttribute("aria-label","Delete "+b.name);
    del.addEventListener("click",function(){
      ask("Delete "+b.name+"?","It stops coming off your salary from this month on. Payments you already made stay in your spends.","Delete").then(function(yes){
        if(!yes)return;
        leave(row,function(){
          var ps=paidSpend(m,b);if(ps)delete ps.billId; // a payment already made stays in your spends
          m.bills=m.bills.filter(function(x){return x!==b});save();renderSpends();update();toast(b.name+" deleted");
        });
      });
    });
    var ed=document.createElement("button");ed.type="button";ed.className="del edit";ed.setAttribute("aria-label","Edit "+b.name);
    ed.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
    ed.addEventListener("click",function(){editing=b.id;update()});
    acts.appendChild(pay);acts.appendChild(ed);acts.appendChild(del);
    row.appendChild(main);row.appendChild(amt);row.appendChild(acts);list.appendChild(row);
  });
  popped=null;
  var t="";
  if(m.bills.length){
    t=r.unpaid?r.unpaid+" of "+m.bills.length+" still to pay. All of it is set aside before you save or spend.":"All paid for this month.";
    if(r.income&&r.bills>r.income)t="Your EMIs and bills are "+inr(r.bills-r.income)+" more than your income.";
  }
  $("bText").textContent=t;
}

/* ---------- step 4: per-day budgets ---------- */
function bucket(key,budget,used,days,inc){
  var left=budget-used,over=left<0,day=$("f"+key+"Day"),bar=$("f"+key+"Bar"),txt=$("f"+key+"Text");
  day.textContent="";
  if(!inc){day.textContent="\u2014";day.className="";bar.className="bar";bar.firstElementChild.style.width="0%";txt.textContent=used?"Used "+inr(used)+" so far.":"";return}
  if(days>0){
    day.appendChild(document.createTextNode(inr(Math.max(left,0)/days)));
    var sm=document.createElement("small");sm.textContent=" / day";day.appendChild(sm);
  }else{day.textContent=inr(used);var s2=document.createElement("small");s2.textContent=" used";day.appendChild(s2)}
  day.className=over?"neg":"";
  bar.className="bar"+(over?" miss":"");
  bar.firstElementChild.style.width=(budget>0?Math.min(100,used/budget*100):(used>0?100:0))+"%";
  if(!inc){txt.textContent="";return}
  if(days===0)txt.textContent="Used "+inr(used)+" of "+inr(budget)+" that month.";
  else if(over)txt.textContent="Over by "+inr(-left)+". Take it from the other budget, not from savings.";
  else txt.textContent=inr(left)+" left of "+inr(budget)+" for the next "+days+" day"+(days>1?"s":"")+(used?". Used "+inr(used)+" so far.":".");
}

/* ---------- today card on the Spending tab ---------- */
function updateToday(m,r,days){
  var card=$("todayCard"),isNow=cur===ym(today);
  card.hidden=!isNow;
  if(!isNow)return;
  $("tdDate").textContent=today.toLocaleDateString("en-IN",{weekday:"long"})+", "+dmy(dkey(today));
  var tk=dkey(today),ids={},all=0,tNeed=0,tWant=0,bills=0;
  m.bills.forEach(function(b){ids[b.id]=1});
  m.spends.forEach(function(x){
    if(x.date!==tk)return;
    var a=num(x.amount);all+=a;
    if((x.billId&&ids[x.billId])||isBillTitle(x.title)){bills+=a;return}
    if(x.kind==="want")tWant+=a;else tNeed+=a;
  });
  // allowance for today = what was left this morning, spread over the days left
  var aNeed=Math.max(r.needs-(r.needUsed-tNeed),0)/days,aWant=Math.max(r.wants-(r.wantUsed-tWant),0)/days;
  var lNeed=aNeed-tNeed,lWant=aWant-tWant,left=lNeed+lWant,allow=aNeed+aWant,over=left<0,inc=r.income;
  $("tdSpent").textContent=inr(all);
  var tl=$("tdLeft");tl.textContent=inc?inr(left):"—";tl.className=over?"neg":"";
  var bar=$("tdBar");bar.className="bar"+(over?" miss":"");
  bar.firstElementChild.style.width=(allow>0?Math.min(100,(tNeed+tWant)/allow*100):(tNeed+tWant>0?100:0))+"%";
  var t="";
  if(!inc)t="Enter your salary on Home to see what you can spend today.";
  else{
    t=over?"You are "+inr(-left)+" over today. Spend less tomorrow and it evens out."
      :"Needs "+inr(Math.max(lNeed,0))+" and accessories "+inr(Math.max(lWant,0))+" left for today.";
    if(bills)t+=" "+inr(bills)+" in EMIs and bills today is already set aside, so it does not count against today.";
  }
  $("tdText").textContent=t;
}

/* ---------- chart ---------- */
function drawChart(m,r){
  var key=chartMode,items=[];
  if(key==="planned"){
    if(r.income)m.bills.forEach(function(b){items.push({name:b.name,v:num(b.amount)})});
    if(r.income)items.push({name:"Savings",v:r.goal},{name:"Needs",v:r.needs},{name:"Accessories",v:r.wants});
  }else{
    var agg={};
    m.spends.forEach(function(x){var k=(x.title||"Other").trim().toLowerCase();if(!agg[k]){agg[k]={name:(x.title||"Other").trim(),v:0};items.push(agg[k])}agg[k].v+=num(x.amount)});
  }
  items=items.map(function(x,i){x.color=COLORS[i%COLORS.length];return x})
    .filter(function(x){return x.v>0}).sort(function(a,b){return b.v-a.v});
  var total=items.reduce(function(s,x){return s+x.v},0);
  var NS="http://www.w3.org/2000/svg",svg=document.createElementNS(NS,"svg"),R=54,C=2*Math.PI*R,off=0;
  svg.setAttribute("viewBox","0 0 140 140");svg.setAttribute("role","img");
  svg.setAttribute("aria-label",key==="planned"?"How your income is planned":"What you spent by title");
  var mk=function(color,len,o){var c=document.createElementNS(NS,"circle");c.setAttribute("cx",70);c.setAttribute("cy",70);c.setAttribute("r",R);
    c.setAttribute("fill","none");c.setAttribute("stroke",color);c.setAttribute("stroke-width",20);
    c.setAttribute("stroke-dasharray",len+" "+(C-len));c.setAttribute("stroke-dashoffset",-o);c.setAttribute("transform","rotate(-90 70 70)");return c};
  if(!total){var e=mk("currentColor",C,0);e.setAttribute("opacity",".12");svg.appendChild(e)}
  items.forEach(function(x){var len=x.v/total*C;svg.appendChild(mk(x.color,Math.max(len-(items.length>1?1:0),0.5),off));off+=len});
  var t1=document.createElementNS(NS,"text");t1.setAttribute("x",70);t1.setAttribute("y",70);t1.setAttribute("text-anchor","middle");
  t1.setAttribute("font-size",15);t1.setAttribute("font-weight",700);t1.textContent=inr(total);
  var t2=document.createElementNS(NS,"text");t2.setAttribute("x",70);t2.setAttribute("y",84);t2.setAttribute("text-anchor","middle");t2.setAttribute("class","sub");
  t2.textContent=key==="planned"?"planned":"spent so far";
  svg.appendChild(t1);svg.appendChild(t2);
  var d=$("donut");d.textContent="";d.appendChild(svg);
  var lg=$("legend");lg.textContent="";
  if(!items.length){var n=document.createElement("div");n.style.display="block";n.className="muted";
    n.textContent=key==="actual"?"No spends added yet for this month.":"Enter your salary on Home to see your plan.";lg.appendChild(n)}
  items.forEach(function(x){
    var row=document.createElement("div"),sw=document.createElement("i"),nm=document.createElement("span"),am=document.createElement("b"),sh=document.createElement("span");
    sw.style.background=x.color;nm.textContent=x.name;am.textContent=inr(x.v);sh.textContent=Math.round(x.v/total*100)+"%";
    row.appendChild(sw);row.appendChild(nm);row.appendChild(am);row.appendChild(sh);lg.appendChild(row);
  });
}

/* ---------- everything that is calculated ---------- */
function update(){
  var m=month(),r=calc(m),inc=r.income,days=daysLeft();
  $("monthLabel").textContent=new Date(+cur.slice(0,4),+cur.slice(5)-1,1).toLocaleDateString("en-IN",{month:"long",year:"numeric"});
  if(m.rate&&document.activeElement!==$("goal"))$("goal").value=r.goal||"";

  // overview
  var dash="\u2014";
  $("heroLabel").textContent=inc?"Money left this month":"Add your salary on Home to start";
  $("tLeft").textContent=inc?inr(r.left):dash;$("tLeft").className=inc&&r.left<0?"neg":"";
  $("tSpent").textContent=inr(r.spent);$("tBills").textContent=inr(r.bills);
  $("tIncome").textContent=inc?inr(inc):dash;
  $("tSave").textContent=inc?inr(r.expSave):dash;$("tSave").className=inc&&r.expSave<0?"neg":"";

  var al=$("alert"),msg="";
  if(r.spent>inc&&inc)msg="You have spent "+inr(r.spent-inc)+" more than your income this month.";
  else if(inc&&r.bills>inc)msg="Your EMIs and bills are "+inr(r.bills-inc)+" more than your income this month.";
  al.textContent=msg;al.className="alert"+(msg?" on":"");

  // plan this month
  $("flow").classList.toggle("empty",!inc);
  renderBills(m,r);
  $("fSave").textContent=inc?inr(r.goal):"\u2014";
  document.querySelectorAll("#flow [data-rate]").forEach(function(b){b.setAttribute("aria-pressed",String(m.rate===+b.dataset.rate))});
  $("fSaveText").textContent=!inc?"Enter your salary first."
    :r.afterBills<=0?"EMIs and bills take all of your income, so there is nothing left to save this month."
    :m.rate?m.rate+"% of the "+inr(r.afterBills)+" left after EMIs and bills. Move it to savings the day your salary lands."
    :!m.rate?"Your own amount. Tap a percentage to go back to an automatic goal."
    :"Pick how much to save. 20% is a good start; 10% if EMIs are heavy.";
  bucket("Needs",r.needs,r.needUsed,days,inc);
  bucket("Wants",r.wants,r.wantUsed,days,inc);
  updateToday(m,r,days);

  // savings goal card
  var ok=r.expSave>=r.goal,pct=!inc?0:r.goal>0?Math.max(0,Math.min(100,r.expSave/r.goal*100)):(r.expSave>=0?100:0);
  $("saveBar").className="bar"+(ok||!inc?"":" miss");$("saveBar").firstElementChild.style.width=pct+"%";
  $("savePill").className="pill"+(!inc?" idle":ok?"":" miss");$("savePill").textContent=!inc?"No salary yet":ok?"On track":"Goal missed";
  $("saveText").textContent=!inc?"Enter your salary on Home to see your savings."
    :ok?"Expected savings "+inr(r.expSave)+" against a goal of "+inr(r.goal)+"."
    :"Expected savings "+inr(r.expSave)+" against a goal of "+inr(r.goal)+". You are "+inr(r.goal-r.expSave)+" over your spending budgets.";

  // extra income (step 1) and own savings amount (step 3)
  var ex=num(m.extra);
  $("extraSum").textContent=ex?"Extra income "+inr(ex):"Add extra income";
  $("ownGoal").setAttribute("aria-pressed",String(!m.rate));
  $("goalBox").hidden=!!m.rate||!inc;

  drawChart(m,r);
  $("yExp").textContent=inc?inr(r.expSave*12):"\u2014";$("yExp").className=inc&&r.expSave<0?"neg":"";$("yGoal").textContent=inc?inr(r.goal*12):"\u2014";
}

/* ---------- spend list ---------- */
function dayLabel(k){
  var t=dkey(today),y=new Date(today);y.setDate(y.getDate()-1);
  if(k===t)return "Today";if(k===dkey(y))return "Yesterday";
  return dmy(k);
}
function renderSpends(){
  var m=month(),list=$("spendList"),items=m.spends.slice().sort(function(a,b){return a.date<b.date?1:a.date>b.date?-1:(b.ts||0)-(a.ts||0)});
  list.textContent="";
  var total=items.reduce(function(s,x){return s+num(x.amount)},0);
  $("sTotal").textContent=inr(total);
  if(!items.length){var e=document.createElement("div");e.className="muted empty-note";e.textContent="Nothing added yet. Each spend you add shows up here.";list.appendChild(e);return}
  var lastDay=null,group=null;
  items.forEach(function(x){
    if(x.date!==lastDay){
      lastDay=x.date;var h=document.createElement("h3");h.textContent=dayLabel(x.date);list.appendChild(h);
      group=document.createElement("div");group.className="sp-day";list.appendChild(group);
    }
    if(spendEditing===x.id){group.appendChild(spendEditRow(m,x));return}
    var type=x.billId?"is-bill":x.kind==="want"?"want":"need";
    var row=document.createElement("div");row.className="sp"+(fresh===x.id?" fresh":"");
    var dot=document.createElement("i");dot.className="sp-dot "+type;dot.setAttribute("aria-hidden","true");
    var txt=document.createElement("div"),t=document.createElement("b"),k=document.createElement("small");
    t.textContent=x.title;k.textContent=type==="is-bill"?"EMI or bill":type==="want"?"Accessory":"Need";txt.appendChild(t);txt.appendChild(k);
    var a=document.createElement("b");a.className="sp-amt";a.textContent=inr(num(x.amount));
    var del=document.createElement("button");del.type="button";del.className="del";del.textContent="×";del.setAttribute("aria-label","Remove "+x.title);
    del.addEventListener("click",function(){
      var what="\u201c"+x.title+"\u201d ("+inr(num(x.amount))+", "+dayLabel(x.date)+") will be removed from this month\u2019s spends.";
      if(x.billId)what+=" The EMI or bill goes back to not paid.";
      ask("Delete this spend?",what+" This cannot be undone.","Delete").then(function(yes){
        if(!yes)return;
        leave(row,function(){m.spends=m.spends.filter(function(y){return y!==x});save();renderSpends();update();toast("Spend deleted")});
      });
    });
    var ed=document.createElement("button");ed.type="button";ed.className="del edit";ed.setAttribute("aria-label","Edit "+x.title);
    ed.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
    ed.addEventListener("click",function(){spendEditing=x.id;renderSpends()});
    row.appendChild(dot);row.appendChild(txt);row.appendChild(a);row.appendChild(ed);row.appendChild(del);group.appendChild(row);
  });
}
function setDateField(){
  var d=$("sDate"),isNow=cur===ym(today);
  d.min=cur+"-01";d.max=isNow?dkey(today):cur+"-"+pad(dim(cur));
  d.value=isNow?dkey(today):cur+"-01";
}
function renderAll(){
  var m=month();
  $("fSalary").value=num(m.salary)||"";$("extra").value=num(m.extra)||"";$("goal").value=num(m.goal)||"";
  $("extraAdd").open=num(m.extra)>0;
  setDateField();renderSpends();update();
}

/* ---------- controls ---------- */
$("extra").addEventListener("input",function(){month().extra=num($("extra").value);save();update()});
$("goal").addEventListener("input",function(){var m=month();m.goal=num($("goal").value);m.rate=0;save();update()});
$("fSalary").addEventListener("input",function(){
  var m=month();m.salary=num($("fSalary").value);save();update();
});
document.querySelectorAll("#flow [data-rate]").forEach(function(b){
  b.addEventListener("click",function(){month().rate=+b.dataset.rate;save();update();$("goal").value=num(month().goal)||""});
});
// "Own": type an exact amount instead of a percentage. It starts from the current goal.
$("ownGoal").addEventListener("click",function(){
  var m=month();m.rate=0;$("goal").value=num(m.goal)||"";save();update();
  if(!$("goalBox").hidden)setTimeout(function(){$("goal").focus()},50);
});
$("billForm").addEventListener("submit",function(e){
  e.preventDefault();
  var n=$("bName").value.trim(),a=num($("bAmt").value),d=Math.round(num($("bDue").value))||1;
  if(!n){$("bName").focus();return}
  if(!a){$("bAmt").focus();return}
  var nb={id:uid(),name:n,amount:a,due:Math.min(Math.max(d,1),31)};
  month().bills.push(nb);fresh=nb.id;
  $("bName").value="";$("bAmt").value="";$("bDue").value="";$("billAdd").open=false;
  save();update();fresh=null;
  toast(n+" added to EMIs and bills");
});

var kind="need",kindTouched=false;
function setKind(k){kind=k;document.querySelectorAll("#spendForm [data-kind]").forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.kind===k))})}
document.querySelectorAll("#spendForm [data-kind]").forEach(function(b){b.addEventListener("click",function(){kindTouched=true;setKind(b.dataset.kind)})});
$("sTitle").addEventListener("input",function(){if(kindTouched)return;var g=guessKind($("sTitle").value);if(g)setKind(g)});
document.querySelectorAll("#quick [data-title]").forEach(function(b){
  b.addEventListener("click",function(){$("sTitle").value=b.dataset.title;kindTouched=false;setKind(b.dataset.k);$("sAmt").focus()});
});
$("spendForm").addEventListener("submit",function(e){
  e.preventDefault();
  var t=$("sTitle").value.trim(),a=num($("sAmt").value);
  if(!t){$("sTitle").focus();return}
  if(!a){$("sAmt").focus();return}
  var m=month(),dv=$("sDate").value,dt=(dv&&dv>=$("sDate").min&&dv<=$("sDate").max)?dv:(cur===ym(today)?dkey(today):cur+"-01");
  var sp={id:uid(),title:t,amount:a,kind:kind,date:dt,ts:Date.now()};
  // typing the name of an unpaid EMI or bill marks it paid instead of counting it twice
  for(var i=0;i<m.bills.length;i++){
    var b=m.bills[i];
    if(b.name.trim().toLowerCase()===t.toLowerCase()&&!paidSpend(m,b)){sp.billId=b.id;sp.kind="need";break}
  }
  m.spends.push(sp);fresh=sp.id;
  $("sTitle").value="";$("sAmt").value="";setDateField();kindTouched=false;setKind("need");
  save();renderSpends();update();fresh=null;
  toast(sp.billId?b.name+" marked paid":inr(a)+" for "+t+" added");
  $("sTitle").focus();
});
function shift(n){
  editing=null;spendEditing=null;
  var d=new Date(+cur.slice(0,4),+cur.slice(5)-1+n,1);cur=ym(d);renderAll();
  var main=document.querySelector("main");main.classList.remove("swap");void main.offsetWidth;main.classList.add("swap"); // soft cross-fade of the new month's numbers
  clearTimeout(shift.t);shift.t=setTimeout(function(){main.classList.remove("swap")},400);
}
$("prevM").addEventListener("click",function(){shift(-1)});
$("nextM").addEventListener("click",function(){shift(1)});
function setChart(k){chartMode=k;$("cPlanned").setAttribute("aria-pressed",k==="planned");$("cActual").setAttribute("aria-pressed",k==="actual");update()}
$("cPlanned").addEventListener("click",function(){setChart("planned")});
$("cActual").addEventListener("click",function(){setChart("actual")});

var root=document.documentElement;
function isDark(){
  var m=root.getAttribute("data-mode")||root.getAttribute("data-theme");
  return m?m==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;
}
function labelTheme(){$("themeBtn").textContent=isDark()?"Light mode":"Dark mode"}
try{var sm=localStorage.getItem(MODE_KEY);if(sm==="dark"||sm==="light")root.setAttribute("data-mode",sm)}catch(e){}
$("themeBtn").addEventListener("click",function(){
  var next=isDark()?"light":"dark";root.setAttribute("data-mode",next);
  try{localStorage.setItem(MODE_KEY,next)}catch(e){}labelTheme();
});
$("logoutBtn").addEventListener("click",function(){fetch("/api/logout",{method:"POST"}).then(function(){location.href="/login"},function(){location.href="/login"})});
labelTheme();setStatus();renderAll();initCloud();
initPeople({$:$,ask:ask,leave:leave,toast:toast,dayLabel:dayLabel,today:today,dkey:dkey});
}
