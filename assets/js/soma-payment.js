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

  function setTheme(dark) {
    if (dark) document.body.setAttribute("data-theme", "dark");
    else document.body.removeAttribute("data-theme");
    theme.textContent = dark ? "Light mode" : "Dark mode";
    theme.setAttribute("aria-label", "Switch to " + (dark ? "light" : "dark") + " mode");
  }
  try { setTheme(localStorage.getItem("theme") === "dark"); } catch (_) { setTheme(false); }
  theme.addEventListener("click", function () {
    var dark = document.body.getAttribute("data-theme") !== "dark";
    setTheme(dark);
    try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch (_) { /* Theme still works without storage. */ }
  });

  function message(text, state) {
    status.hidden = false;
    status.textContent = text;
    status.dataset.state = state || "info";
  }
  async function request(path, input) {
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
      message("Test payment verified! Your $2.99 USD mock payment for one month of Premium was successful. No real money was charged and no subscription was activated. Reference: " + result.reference, "success");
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
    pay.disabled = !ready;
    if (!ready) message("Test checkout needs to be configured on the server before you can pay.");
  });

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (!ready || pay.disabled) return;
    pay.disabled = true;
    pay.textContent = "Opening Flutterwave…";
    message("Preparing your secure test checkout…");
    try {
      var data = await request("checkout", {
        name: document.getElementById("customerName").value,
        email: document.getElementById("customerEmail").value
      });
      var link = new URL(data.link);
      var checkoutHosts = ["checkout.flutterwave.com", "checkout-v2.dev-flutterwave.com"];
      if (link.protocol !== "https:" || !checkoutHosts.includes(link.hostname) || link.username || link.password || link.port) throw new Error("The checkout address could not be validated.");
      window.location.assign(link.href);
    } catch (error) {
      message(error.message, "error");
      pay.disabled = false;
      pay.textContent = "Pay $2.99 · Test payment →";
    }
  });

  (async function () {
    if (callback) form.hidden = true;
    try {
      var config = await request("config");
      ready = config.ready && config.sandbox && config.plan.amount === 2.99 && config.plan.currency === "USD";
      pay.disabled = !ready;
      if (!ready && !callback) message("Test checkout is being set up. Please try again once Flutterwave is connected.");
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
