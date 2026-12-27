(function () {
  "use strict";
  var form = document.getElementById("paymentForm");
  var pay = document.getElementById("payButton");
  var status = document.getElementById("paymentStatus");
  var retry = document.getElementById("retryVerification");
  var newPayment = document.getElementById("newPayment");
  var account = document.getElementById("accountNext");
  var theme = document.getElementById("paymentThemeToggle");
  var params = new URLSearchParams(window.location.search);
  var callback = params.has("order") || params.has("transaction_id") || params.has("status");
  var ready = false;
  var currencySelect = document.getElementById("paymentCurrency");
  var quoteStatus = document.getElementById("quoteStatus");
  var refreshQuote = document.getElementById("refreshQuote");
  var useUsd = document.getElementById("useUsd");
  var planSelect=document.getElementById("paymentPlan");
  var plans=[];
  var quote = null;
  var quoteVersion = 0;
  var quoteTimer;
  var busy = false;

  function money(amount, currency) {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency, currencyDisplay: "code" }).format(amount);
  }
  function updatePay() {
    if(planSelect)planSelect.disabled=busy;
    pay.disabled = !ready || busy || !quote || quote.expires <= Date.now();
    refreshQuote.disabled = useUsd.disabled = busy;
    if (!busy) pay.textContent = quote ? "Pay " + money(quote.amount, quote.currency) + " · Test payment →" : "Select a payment currency";
  }
  function showTotal(payment) {
    document.getElementById("orderTotal").textContent = money(payment.amount, payment.currency);
  }
  async function loadQuote() {
    if (busy) return;
    var version = ++quoteVersion;
    clearTimeout(quoteTimer);
    quote = null;
    updatePay();
    document.getElementById("orderTotal").textContent = "Calculating…";
    refreshQuote.hidden = true;
    useUsd.hidden = true;
    quoteStatus.textContent = "Getting your price…";
    try {
      var result = await request("quote", { currency: currencySelect.value,...(planSelect?{plan:planSelect.value}:{}) });
      if (version !== quoteVersion) return;
      if (!result.token || !Number.isFinite(result.amount) || result.amount <= 0 || !Number.isFinite(result.expires) ||
          result.expires <= Date.now() || result.displayCurrency !== currencySelect.value) throw new Error("Please refresh your price before paying.");
      quote = result;
      showTotal(quote);
      var text = "You will pay " + money(quote.amount, quote.currency) + ". ";
      if (quote.displayCurrency !== quote.currency) {
        text += "About " + money(quote.displayAmount, quote.displayCurrency) + " in your currency. Checkout is in USD; your card issuer sets its own conversion rate and fees. ";
      }
      if (quote.source !== "base") {
        text += "1 USD = " + new Intl.NumberFormat(undefined, { maximumFractionDigits: 6 }).format(quote.rate) + " " + quote.displayCurrency + ". ";
        text += quote.source === "manual" ? "Using the store's backup exchange rate. " : "Rate updated " + new Date(quote.updatedAt).toLocaleString() + ". ";
      }
      text += "Price reserved until " + new Date(quote.expires).toLocaleTimeString() + ".";
      quoteStatus.textContent = text;
      try { localStorage.setItem("somaPaymentCurrency", currencySelect.value); } catch (_) { /* Optional preference. */ }
      quoteTimer = setTimeout(function () {
        quote = null;
        updatePay();
        quoteStatus.textContent = "Your price quote has expired. Refresh it to confirm the latest amount.";
        refreshQuote.hidden = false;
      }, Math.max(0, quote.expires - Date.now()));
    } catch (error) {
      if (version !== quoteVersion) return;
      quoteStatus.textContent = error.message;
      document.getElementById("orderTotal").textContent = "Price unavailable";
      refreshQuote.hidden = false;
      useUsd.hidden = currencySelect.value === "USD";
    }
    updatePay();
  }
  function updatePlan(){
    var plan=plans.find(function(item){return item.id===planSelect.value;});
    if(!plan)return;
    document.getElementById('planPrice').textContent=money(plan.amount,plan.currency);
    document.getElementById('planPeriod').textContent=plan.months===12?'per year':'per month';
    document.getElementById('orderLabel').textContent=plan.name+(plan.teachers?' · up to 20 teachers':'')+' · '+plan.months+' month(s)';
  }
  planSelect?.addEventListener('change',function(){updatePlan();loadQuote();});
  currencySelect.addEventListener("change", loadQuote);
  refreshQuote.addEventListener("click", loadQuote);
  useUsd.addEventListener("click", function () { currencySelect.value = "USD"; loadQuote(); });

  function setTheme(dark) {
    if (dark) document.body.setAttribute("data-theme", "dark");
    else document.body.removeAttribute("data-theme");
    theme.checked = dark;
    theme.setAttribute("aria-checked", String(dark));
  }
  try { setTheme(localStorage.getItem("theme") === "dark"); } catch (_) { setTheme(false); }
  theme.addEventListener("change", function () {
    var dark = theme.checked;
    setTheme(dark);
    try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch (_) { /* Theme still works without storage. */ }
  });

  function message(text, state) {
    status.hidden = false;
    status.textContent = text;
    status.dataset.state = state || "info";
  }
  async function request(path, input) {
    if(path==='verify'){
      if(window.SomaAuth?.currentUser?.())return window.SomaAuth.request('/api/account/payment-history',{method:'POST',body:JSON.stringify(input)});
      var authHeaders={Accept:'application/json'};try{var token=localStorage.getItem('somaAuthToken');if(token)authHeaders.Authorization='Bearer '+token;}catch(_){}
      var signedIn=false;try{var auth=await fetch('/api/auth/me',{credentials:'same-origin',headers:authHeaders,cache:'no-store',signal:AbortSignal.timeout(10000)});signedIn=auth.ok&&!!(await auth.json()).user;}catch(_){}
      if(signedIn){var saved=await fetch('/api/account/payment-history',{method:'POST',credentials:'same-origin',headers:Object.assign({'Content-Type':'application/json'},authHeaders),body:JSON.stringify(input),signal:AbortSignal.timeout(30000)});var savedData=await saved.json();if(!saved.ok)throw Error(savedData.error||'Could not verify and save your test payment. Please retry.');return savedData;}
    }
    if (location.protocol === "file:") throw new Error("Open this page through the Soma server at http://localhost:3000/payment.html to test checkout.");
    var response;
    try {
      response = await fetch("/api/payments/" + path, {
        method: input ? "POST" : "GET",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        ...(input ? { body: JSON.stringify(input) } : {}),
        signal: AbortSignal.timeout(30000)
      });
    } catch (_) { throw new Error("Could not reach the payment server. Check your connection and try again."); }
    var data;
    try { data = await response.json(); } catch (_) {
      if (response.status >= 500) {
        throw new Error("Checkout is temporarily unavailable (HTTP " + response.status + "). Please try again shortly.");
      }
      throw new Error("Checkout returned an unexpected response (HTTP " + response.status + "). Please contact support if this continues.");
    }
    if (!response.ok) throw new Error(data.error || "The payment request failed. Please try again.");
    return data;
  }
  async function verify() {
    retry.hidden = true;
    newPayment.hidden = true;
    form.hidden = true;
    message("Checking your test payment with Flutterwave…");
    try {
      var result = await request("verify", { order: params.get("order"), transactionId: params.get("transaction_id") });
      if (!result.verified || !result.sandbox) throw new Error("The test payment could not be confirmed.");
      var payment = result.payment || result.plan;
      showTotal(payment);
      message("Test payment verified! Your " + money(payment.amount, payment.currency) + " mock payment for the selected plan was successful. No real money was charged and no subscription was activated. Reference: " + result.reference, "success");
      account.hidden = false;
    } catch (error) {
      message(error.message, "error");
      retry.hidden = false;
    } finally { newPayment.hidden = false; }
  }
  retry.addEventListener("click", verify);
  newPayment.addEventListener("click", function () {
    window.history.replaceState(null, "", window.location.pathname);
    params = new URLSearchParams();
    callback = false;
    account.hidden = retry.hidden = newPayment.hidden = status.hidden = true;
    form.hidden = false;
    loadQuote();
    if (!ready) message("Test checkout needs to be configured on the server before you can pay.");
  });

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    updatePay();
    if (pay.disabled) {
      if (ready && (!quote || quote.expires <= Date.now())) {
        quote = null;
        quoteStatus.textContent = "Refresh your price before paying.";
        refreshQuote.hidden = false;
      }
      return;
    }
    busy = true;
    currencySelect.disabled = true;
    pay.disabled = true;
    pay.textContent = "Opening Flutterwave…";
    message("Preparing your secure test checkout…");
    try {
      var data = await request("checkout", {
        name: document.getElementById("customerName").value,
        email: document.getElementById("customerEmail").value,
        quote: quote.token
      });
      var link = new URL(data.link);
      var checkoutHosts = ["checkout.flutterwave.com", "checkout-v2.dev-flutterwave.com"];
      if (link.protocol !== "https:" || !checkoutHosts.includes(link.hostname) || link.username || link.password || link.port) throw new Error("The checkout address could not be validated.");
      window.location.assign(link.href);
    } catch (error) {
      message(error.message, "error");
      busy = false;
      currencySelect.disabled = false;
      updatePay();
      if (!quote || quote.expires <= Date.now()) {
        quote = null;
        updatePay();
        refreshQuote.hidden = false;
        quoteStatus.textContent = "Refresh your price before trying again.";
      }
    }
  });

  (async function () {
    if (callback) form.hidden = true;
    try {
      var config = await request("config");
      ready = config.ready && config.sandbox && config.plan.amount === 1.5 && config.plan.currency === "USD";
      if(planSelect&&config.plans){
        plans=config.plans;planSelect.replaceChildren();
        plans.forEach(function(plan){
          var option=document.createElement('option');option.value=plan.id;
          option.textContent=plan.name+' · '+money(plan.amount,plan.currency)+(plan.months===12?' / year':' / month');
          planSelect.appendChild(option);
        });
        planSelect.value=plans.some(function(plan){return plan.id===params.get('plan');})?params.get('plan'):'individual-monthly';
        updatePlan();
      }
      var currencies = config.currencies || [{ code: "USD", chargeable: true }];
      var names = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(undefined, { type: "currency" }) : null;
      currencySelect.textContent = "";
      currencies.forEach(function (currency) {
        var option = document.createElement("option");
        option.value = currency.code;
        option.textContent = currency.code + " — " + (names ? names.of(currency.code) : currency.code) + (currency.chargeable ? "" : " (USD checkout)");
        currencySelect.appendChild(option);
      });
      var selected = config.suggestedCurrency || "USD";
      try { selected = localStorage.getItem("somaPaymentCurrency") || selected; } catch (_) { /* Optional preference. */ }
      currencySelect.value = currencies.some(function (item) { return item.code === selected; }) ? selected : "USD";
      updatePay();
      if (!ready && !callback) message("Test checkout is being set up. Please try again once Flutterwave is connected.");
      if (ready && !callback) await loadQuote();
    } catch (error) { if (!callback) message(error.message, "error"); }
    if (callback) {
      if (params.get("transaction_id") && params.get("order")) await verify();
      else {
        message("Checkout was cancelled or did not return a completed payment. You can start a new test payment.");
        newPayment.hidden = false;
      }
    }
  })();
}());
