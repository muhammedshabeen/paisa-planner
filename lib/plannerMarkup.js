// The planner screen. The logic in plannerLogic.js fills in the numbers (it finds elements by id).
export const MARKUP = `
<script>/* pick the tab before the page is drawn, so a refresh opens on it without a jump */(function(){var t=["home","spend","plan","people","chart"],m=document.currentScript.parentNode,v=location.hash.slice(1).split("/")[0];if(t.indexOf(v)<0){try{v=localStorage.getItem("paisa-tab")}catch(e){}}if(t.indexOf(v)<0)v="home";m.setAttribute("data-view",v);m.style.setProperty("--tab",t.indexOf(v))})()</script>
<header class="top">
  <div class="brand">
    <img src="/logo.svg" alt="" width="40" height="40">
    <div><h1>Paisa</h1><span class="tagline">Every rupee, planned.</span></div>
  </div>
  <div class="months">
    <button type="button" id="prevM" aria-label="Previous month">‹</button>
    <strong id="monthLabel">This month</strong>
    <button type="button" id="nextM" aria-label="Next month">›</button>
  </div>
  <div class="actions">
    <button class="who" id="who" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="acctMenu"></button>
    <div class="menu" id="acctMenu">
      <div class="menu-name"><b id="whoName"></b><span class="muted">Your planner is private to you.</span></div>
      <button class="ghost" id="themeBtn" type="button">Dark mode</button>
      <button class="ghost" id="logoutBtn" type="button">Log out</button>
    </div>
  </div>
</header>

<div class="alert" id="alert" role="alert"></div>

<section data-tab="home" class="card flow empty" id="flow" aria-labelledby="flowTitle">
  <h2 id="flowTitle">Plan this month</h2>
  <ol class="steps">
    <li class="step">
      <label class="stephead" for="fSalary"><span class="n">1</span>Salary credited</label>
      <div class="money-in"><span aria-hidden="true">\u20b9</span><input id="fSalary" type="number" inputmode="numeric" min="0" placeholder="0"></div>
      <div class="muted">Type the amount that landed in your account this month.</div>
    </li>
    <li class="step bills-step">
      <div class="stephead"><span class="n">2</span>EMIs and bills<b class="step-total" id="bTotal">\u20b90</b></div>
      <div class="bill-list" id="billList"></div>
      <details class="bill-add" id="billAdd">
        <summary>Add an EMI or bill</summary>
        <form id="billForm" class="bill-form" autocomplete="off">
          <label class="field" for="bName">Name
            <input id="bName" type="text" maxlength="30" placeholder="Bike EMI, rent, electricity">
          </label>
          <div class="bill-row">
            <label class="field" for="bAmt">Amount every month
              <span class="money-in"><span aria-hidden="true">\u20b9</span><input id="bAmt" type="number" inputmode="numeric" min="0" placeholder="0"></span>
            </label>
            <label class="field" for="bDue">Due day
              <input id="bDue" type="number" inputmode="numeric" min="1" max="31" placeholder="5">
            </label>
          </div>
          <button class="primary" type="submit">Add</button>
        </form>
      </details>
      <div class="muted" id="bText"></div>
    </li>
    <li class="step">
      <div class="stephead"><span class="n">3</span>Save this first</div>
      <b class="big" id="fSave">\u20b90</b>
      <div class="seg chips" role="group" aria-label="How much of what is left after EMIs to save">
        <button type="button" data-rate="10" aria-pressed="false">10%</button>
        <button type="button" data-rate="20" aria-pressed="false">20%</button>
        <button type="button" data-rate="30" aria-pressed="false">30%</button>
      </div>
      <div class="muted" id="fSaveText">Enter your salary first.</div>
    </li>
    <li class="step">
      <div class="stephead"><span class="n">4</span>Spend the rest</div>
      <div class="bucket">
        <div class="bucket-top"><span>Needs<small>Food, groceries, travel, medicine</small></span><b id="fNeedsDay">\u20b90</b></div>
        <div class="bar" id="fNeedsBar"><i></i></div>
        <div class="muted" id="fNeedsText"></div>
      </div>
      <div class="bucket">
        <div class="bucket-top"><span>Accessories and personal<small>Clothes, shoes, grooming, home items</small></span><b id="fWantsDay">\u20b90</b></div>
        <div class="bar" id="fWantsBar"><i></i></div>
        <div class="muted" id="fWantsText"></div>
      </div>
    </li>
  </ol>
</section>

<section data-tab="home" class="overview" aria-label="This month at a glance">
  <div class="hero">
    <span id="heroLabel">Money left this month</span>
    <b id="tLeft">₹0</b>
  </div>
  <div class="tiles">
    <div class="tile"><span>Spent so far</span><b id="tSpent">₹0</b></div>
    <div class="tile"><span>EMIs and bills</span><b id="tBills">₹0</b></div>
    <div class="tile"><span>Total income</span><b id="tIncome">₹0</b></div>
    <div class="tile"><span>Expected savings</span><b id="tSave">₹0</b></div>
  </div>
</section>

<div class="cols">
  <div class="col">
    <section data-tab="home" class="card o1">
      <div class="rowhead"><h2>Savings goal</h2><span class="pill" id="savePill">On track</span></div>
      <div class="bar" id="saveBar"><i></i></div>
      <div id="saveText"></div>
      <div class="muted">Expected savings assume you stay inside your Needs and Accessories budgets. Going over either one comes out of savings.</div>
    </section>

    <section data-tab="plan" class="card o3">
      <h2>Income and goal</h2>
      <div class="fields">
        <label class="wide" for="salary">Monthly salary (take-home) ₹<input id="salary" type="number" inputmode="numeric" min="0"></label>
        <label for="extra">Extra income ₹<input id="extra" type="number" inputmode="numeric" min="0"></label>
        <label for="goal">Savings goal ₹<input id="goal" type="number" inputmode="numeric" min="0"></label>
      </div>
    </section>

    <section data-tab="plan" class="card o4">
      <h2>How much should you save?</h2>
      <div class="muted" id="guideLead"></div>
      <div class="guide" id="guide"></div>
      <button class="primary" type="button" id="useGoal">Use this savings goal</button>
      <div class="muted">This is the common 50/30/20 rule of thumb, a starting point and no more. If EMIs and rent take more than half your income, 20% may be out of reach. Start at 10% and raise it.</div>
    </section>

    <section data-tab="home" class="card o7">
      <h2>In one year</h2>
      <div class="year">
        <div><span>If every month goes like this one</span><b id="yExp">₹0</b></div>
        <div><span>If you hit your goal every month</span><b id="yGoal">₹0</b></div>
      </div>
    </section>

    <section data-tab="chart" class="card o6">
      <div class="rowhead">
        <h2>Where the money goes</h2>
        <div class="seg" role="group" aria-label="Chart shows">
          <button type="button" id="cPlanned" aria-pressed="true">Planned</button>
          <button type="button" id="cActual" aria-pressed="false">Actual</button>
        </div>
      </div>
      <div class="donut" id="donut"></div>
      <div class="legend" id="legend"></div>
    </section>
  </div>

  <div class="col">
    <section data-tab="spend" class="card o5 today-card" id="todayCard">
      <h2 id="tdDate">Today</h2>
      <div class="today">
        <div><span>Spent today</span><b id="tdSpent">\u20b90</b></div>
        <div class="hi"><span>Left to spend today</span><b id="tdLeft">\u20b90</b></div>
      </div>
      <div class="bar" id="tdBar"><i></i></div>
      <div class="muted" id="tdText"></div>
    </section>

    <section data-tab="spend" class="card o5 spend-add">
      <h2>Add a spend</h2>
      <form id="spendForm" class="spend-form" autocomplete="off">
        <label class="field" for="sTitle">What was it?
          <input id="sTitle" type="text" maxlength="40" placeholder="Dress, spray, petrol…" enterkeyhint="next">
        </label>
        <div class="quick" id="quick" aria-label="Quick picks">
          <button type="button" data-title="Food" data-k="need">Food</button>
          <button type="button" data-title="Petrol" data-k="need">Petrol</button>
          <button type="button" data-title="Groceries" data-k="need">Groceries</button>
          <button type="button" data-title="Travel" data-k="need">Travel</button>
          <button type="button" data-title="Dress" data-k="want">Dress</button>
          <button type="button" data-title="Spray" data-k="want">Spray</button>
          <button type="button" data-title="Shoes" data-k="want">Shoes</button>
        </div>
        <label class="field" for="sAmt">How much?
          <span class="money-in"><span aria-hidden="true">\u20b9</span><input id="sAmt" type="number" inputmode="numeric" min="0" placeholder="0" enterkeyhint="done"></span>
        </label>
        <label class="field" for="sDate">When?
          <span class="date-in"><input id="sDate" type="date"><span class="date-show" aria-hidden="true"></span></span>
        </label>
        <div class="seg kind" role="group" aria-label="Counts as">
          <button type="button" data-kind="need" aria-pressed="true">Need</button>
          <button type="button" data-kind="want" aria-pressed="false">Accessory</button>
        </div>
        <button class="primary" type="submit">Add spend</button>
      </form>
    </section>

    <section data-tab="people" class="card o9 people" id="peopleCard" data-empty="0" data-view="list">
      <div class="rowhead">
        <div><h2>People</h2><span class="muted" id="pCount"></span></div>
        <button class="primary p-add" type="button" id="pAddBtn" aria-haspopup="dialog"><span aria-hidden="true">+</span> Add</button>
      </div>
      <div class="today owe">
        <div class="get"><span>You will get</span><b id="pGet">\u20b90</b></div>
        <div class="give"><span>You owe</span><b id="pOwe">\u20b90</b></div>
      </div>
      <div id="peopleList"><div class="muted">Loading\u2026</div></div>
      <div id="pDetail" class="p-detail"></div>
    </section>

    <section data-tab="spend" class="card o5 spend-log">
      <div class="rowhead"><h2>Spent this month</h2><b class="sp-total" id="sTotal">\u20b90</b></div>
      <div class="spend-list" id="spendList"></div>
    </section>

  </div>
</div>

<div class="status" id="status">Never type bank, card, PAN, Aadhaar or OTP details here. Amounts only.</div>
<div class="modal" id="modal" hidden>
  <div class="modal-card" role="alertdialog" aria-modal="true" aria-labelledby="mTitle" aria-describedby="mText">
    <h2 id="mTitle"></h2>
    <p class="muted" id="mText"></p>
    <div class="modal-acts">
      <button type="button" class="ghost" id="mCancel">Cancel</button>
      <button type="button" class="danger" id="mOk">Delete</button>
    </div>
  </div>
</div>
<div class="modal" id="pModal" hidden>
  <div class="modal-card p-sheet" role="dialog" aria-modal="true" aria-labelledby="pModalTitle">
    <h2 id="pModalTitle">Add entry</h2>
  <form id="moveForm" class="spend-form" autocomplete="off">
    <div class="seg kind dir" role="group" aria-label="Which way did the money go?">
      <button type="button" data-dir="gave" aria-pressed="true">I gave</button>
      <button type="button" data-dir="got" aria-pressed="false">I got</button>
    </div>
    <div class="muted" id="pHint"></div>
    <label class="field" for="pName">Person
      <input id="pName" type="text" list="pNames" maxlength="40" placeholder="Name, e.g. Rahul" autocapitalize="words">
    </label>
    <datalist id="pNames"></datalist>
    <label class="field" for="pTitle">What for?
      <input id="pTitle" type="text" maxlength="60" placeholder="Lunch money, rent share, hand loan">
    </label>
    <label class="field" for="pAmt">How much?
      <span class="money-in"><span aria-hidden="true">\u20b9</span><input id="pAmt" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0"></span>
    </label>
    <label class="field" for="pDate">When?
      <span class="date-in"><input id="pDate" type="date"><span class="date-show" aria-hidden="true"></span></span>
    </label>
    <div class="alert" id="pErr" role="alert"></div>
    <div class="modal-acts">
      <button class="ghost" type="button" id="pCancel">Cancel</button>
      <button class="primary" type="submit" id="pSave">Save</button>
    </div>
  </form>
  </div>
</div>
<nav class="tabbar" aria-label="Sections">
  <span class="tab-glow" aria-hidden="true"></span>
  <button type="button" data-go="home" aria-current="page">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 10.2 12 3.5l8.5 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-4.2v-6h-5.6v6H5A1.5 1.5 0 0 1 3.5 19z"/></svg>
    <span>Home</span>
  </button>
  <button type="button" data-go="spend">
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="14" rx="3.5"/><path d="M3 10h18M15.5 15h2"/></svg>
    <span>Spending</span>
  </button>
  <button type="button" data-go="plan">
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>
    <span>Plan</span>
  </button>
  <button type="button" data-go="people">
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6M18 14.2A6.5 6.5 0 0 1 21.5 20"/></svg>
    <span>People</span>
  </button>
  <button type="button" data-go="chart">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4a8.5 8.5 0 1 0 9 9h-9z"/><path d="M14.5 3.2a8.5 8.5 0 0 1 6.3 6.3h-6.3z"/></svg>
    <span>Chart</span>
  </button>
</nav>
<script>(function(){var v=document.currentScript.parentNode.getAttribute("data-view");document.querySelectorAll(".tabbar [data-go]").forEach(function(b){if(b.getAttribute("data-go")===v)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")})})()</script>
`;
