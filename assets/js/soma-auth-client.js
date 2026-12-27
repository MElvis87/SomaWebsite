(function () {
  "use strict";

  var TOKEN_KEY = "somaAuthToken";
  var SETTINGS_KEY = "somaAccountSettings";
  var DEFAULT_THEME_COLOR = "#0a2463";
  var DEFAULT_AVATAR = "assets/images/profile-icon.svg";
  function avatarValue(value) {
    if (!value || /(?:^|\/)assets\/images\/profile-icon\.svg(?:[?#].*)?$/.test(value)) return "";
    try { var url = new URL(value, "https://soma.invalid");
      if (url.hostname === "i.pravatar.cc" && url.pathname.replace(/\/$/, "") === "/150" && url.searchParams.get("img") === "12") return "";
    } catch (error) {}
    return value;
  }
  var API_BASE = window.location.protocol === "file:" ? "http://localhost:3000" : "";
  var state = {
    user: null,
    token: window.localStorage ? window.localStorage.getItem(TOKEN_KEY) || "" : ""
  };

  // Premium Access (star) button: hidden for signed-in users. The "pending" class hides it right away
  // when a saved session exists, so it does not flash while the session is being verified.
  (function () {
    var css = document.createElement("style");
    css.textContent = "body.soma-authenticated .notepad-dropdown, html.soma-auth-pending .notepad-dropdown { display: none !important; }";
    document.head.appendChild(css);
    if (state.token) document.documentElement.classList.add("soma-auth-pending");
  }());

  function ready(callback) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", callback);
      return;
    }
    callback();
  }

  function safeParse(value) {
    try {
      return value ? JSON.parse(value) : {};
    } catch (error) {
      return {};
    }
  }

  function storeToken(token) {
    state.token = token || "";
    if (!window.localStorage) return;
    if (state.token) {
      window.localStorage.setItem(TOKEN_KEY, state.token);
      return;
    }
    window.localStorage.removeItem(TOKEN_KEY);
  }

  function storeSettings(settings) {
    if (!window.localStorage) return;
    if (settings) {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      return;
    }
    window.localStorage.removeItem(SETTINGS_KEY);
  }

  function setThemeColor(color) {
    var selected = color || DEFAULT_THEME_COLOR;
    document.documentElement.style.setProperty("--primary", selected);
    document.documentElement.style.setProperty("--soma-blue", selected);
    document.documentElement.style.setProperty("--soma-account-accent", selected);
    if (document.body) {
      document.body.style.setProperty("--primary", selected);
      document.body.style.setProperty("--soma-blue", selected);
      document.body.style.setProperty("--soma-account-accent", selected);
    }
  }

  function profileImages() {
    return Array.prototype.slice.call(document.querySelectorAll(".profile-dropdown img"));
  }

  function applySettings(settings) {
    var safe = settings || {};
    setThemeColor(safe.themeColor || DEFAULT_THEME_COLOR);

    profileImages().forEach(function (image) {
      image.src = avatarValue(safe.avatar) || DEFAULT_AVATAR;
      image.alt = safe.displayName ? safe.displayName + " profile" : "Profile";
    });

    Array.prototype.slice.call(document.querySelectorAll("#profileDropdown")).forEach(function (trigger) {
      trigger.setAttribute("aria-label", safe.displayName ? safe.displayName + " account menu" : "Account menu");
    });

    if (state.user) {
      storeSettings(safe);
    }
    window.dispatchEvent(new CustomEvent('soma:settings-changed'));
  }

  function signInUrl() {
    if (/signinup\.html$/i.test(window.location.pathname)) return "signinup.html";
    var next = window.location.pathname.split("/").pop() || "index.html";
    if (window.location.search) next += window.location.search;
    return "signinup.html?next=" + encodeURIComponent(next);
  }

  function ensureSignInLink() {
    if (/signinup\.html$/i.test(window.location.pathname)) return;
    if (document.querySelector(".soma-login-link")) return;
    var controls = document.querySelector(".navbar .d-flex.align-items-center.flex-wrap");
    if (!controls) return;

    var link = document.createElement("a");
    link.className = "soma-login-link";
    link.href = signInUrl();
    link.innerHTML = '<i class="fas fa-sign-in-alt" aria-hidden="true"></i><span>Sign in</span>';
    controls.appendChild(link);
  }

  function setProfileVisibility(isVisible) {
    document.querySelectorAll(".profile-dropdown").forEach(function (profile) {
      profile.style.setProperty("display", isVisible ? "block" : "none", "important");
      profile.setAttribute("aria-hidden", isVisible ? "false" : "true");
    });
  }

  function removeSignInLink() {
    Array.prototype.slice.call(document.querySelectorAll(".soma-login-link")).forEach(function (link) {
      link.remove();
    });
  }

  function applyGuestState() {
    document.documentElement.classList.remove("soma-auth-pending");
    state.user = null;
    document.body.classList.remove("soma-authenticated");
    document.body.classList.add("soma-auth-guest");
    setThemeColor(DEFAULT_THEME_COLOR);
    setProfileVisibility(false);
    ensureSignInLink();
  }

  function applyUserState(user) {
    document.documentElement.classList.remove("soma-auth-pending");
    state.user = user || null;
    document.body.classList.toggle("soma-authenticated", Boolean(user));
    document.body.classList.toggle("soma-auth-guest", !user);

    if (!user) {
      applyGuestState();
      return;
    }

    removeSignInLink();
    setProfileVisibility(true);
    applySettings(user.settings || {});
  }

  async function apiRequest(path, options) {
    var requestOptions = options || {};
    var headers = Object.assign({ "Content-Type": "application/json" }, requestOptions.headers || {});
    if (state.token) headers.Authorization = "Bearer " + state.token;

    var response = await fetch(API_BASE + path, Object.assign({}, requestOptions, { headers: headers, credentials: "include", cache:"no-store" }));
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok) {
      var error=new Error(data.error || "Request failed.");if(response.status>=500&&response.headers.get('X-Request-ID'))error.message+=' Reference: '+response.headers.get('X-Request-ID');error.code=data.code;error.status=response.status;throw error;
    }
    return data;
  }

  function showAuthFeedback(form, message, type) {
    if (!form) return;
    var feedback = form.querySelector(".soma-auth-feedback");
    if (!feedback) {
      feedback = document.createElement("div");
      feedback.className = "soma-auth-feedback";
      form.insertBefore(feedback, form.firstChild);
    }
    feedback.className = "soma-auth-feedback is-" + (type || "info");
    feedback.textContent = message || "";
  }

  function redirectAfterAuth() {
    var params = new URLSearchParams(window.location.search);
    var next = params.get("next") || "index.html";
    var allowed = ['school.html','index.html','signinup.html','payment.html','3dbio.html','3dchem.html','3dphysics.html','3dgeo.html','3dcomp.html','3dculture.html'];
    try { var target = new URL(next, window.location.href);
      var page = target.pathname.split('/').pop() || 'index.html';
      window.location.href = target.origin === window.location.origin && allowed.includes(page) && target.pathname === '/' + page ? target.pathname + target.search + target.hash : 'index.html';
    } catch (error) { window.location.href = 'index.html'; }
  }

  function showSuspensionNotice(){
    var existing=document.getElementById('somaSuspensionNotice');if(existing){existing.querySelector('button').focus();return;}
    var lastFocus=document.activeElement,previousOverflow=document.body.style.overflow;
    var overlay=document.createElement('div');overlay.id='somaSuspensionNotice';overlay.className='soma-suspension-overlay';
    var panel=document.createElement('section');panel.className='soma-suspension-panel';panel.setAttribute('role','alertdialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','somaSuspensionTitle');panel.setAttribute('aria-describedby','somaSuspensionDescription');
    var title=document.createElement('h2');title.id='somaSuspensionTitle';title.textContent='Account Suspended.';
    var description=document.createElement('p');description.id='somaSuspensionDescription';description.textContent='Reasons yet to be specified. For more information, kindly contact the admin at ';
    var contact=document.createElement('a');contact.href='mailto:elvismukuru23@gmail.com';contact.textContent='elvismukuru23@gmail.com';description.appendChild(contact);description.appendChild(document.createTextNode('.'));
    var close=document.createElement('button');close.type='button';close.textContent='OK';close.className='soma-suspension-close';
    function dismiss(){overlay.remove();document.body.style.overflow=previousOverflow;document.body.classList.remove('soma-suspension-open');if(lastFocus&&lastFocus.isConnected)lastFocus.focus();}
    close.addEventListener('click',dismiss);overlay.addEventListener('click',function(event){if(event.target===overlay)dismiss();});
    overlay.addEventListener('keydown',function(event){if(event.key==='Escape'){event.preventDefault();dismiss();}else if(event.key==='Tab'){if(event.shiftKey&&document.activeElement===contact){event.preventDefault();close.focus();}else if(!event.shiftKey&&document.activeElement===close){event.preventDefault();contact.focus();}}});
    panel.append(title,description,close);overlay.appendChild(panel);document.body.appendChild(overlay);document.body.classList.add('soma-suspension-open');document.body.style.overflow='hidden';close.focus();
    var password=document.getElementById('signInPassword');if(password)password.value='';
  }

  async function handleSignIn(form) {
    showAuthFeedback(form, "Signing you in...", "info");
    var data = await apiRequest("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: document.getElementById("signInEmail").value,
        password: document.getElementById("signInPassword").value,
        remember: Boolean(document.getElementById("rememberMe") && document.getElementById("rememberMe").checked)
      })
    });
    storeToken("");
    applyUserState(data.user);
    showAuthFeedback(form, "Signed in. Loading your settings...", "success");
    redirectAfterAuth();
  }

  async function handleSignUp(form) {
    var password = document.getElementById("signUpPassword").value;
    var confirm = document.getElementById("confirmPassword").value;
    if (password !== confirm) {
      showAuthFeedback(form, "Passwords do not match.", "error");
      return;
    }

    showAuthFeedback(form, "Creating your account...", "info");
    var data = await apiRequest("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        firstName: document.getElementById("firstName").value,
        lastName: document.getElementById("lastName").value,
        email: document.getElementById("signUpEmail").value,
        password: password
      })
    });
    if(data.verificationRequired){showAuthFeedback(form,data.message,"info");window.location.href="security.html";return;}
    storeToken("");
    applyUserState(data.user);
    showAuthFeedback(form, "Account created. Loading your settings...", "success");
    redirectAfterAuth();
  }

  function accountStatus(message) {
    var status = document.getElementById("somaAccountStatus");
    if (status) status.textContent = message || "";
  }

  function modalSettings() {
    var preview = document.getElementById("somaAccountAvatarPreview");
    return {
      displayName: (document.getElementById("somaAccountName").value || "").trim(),
      themeColor: document.getElementById("somaAccountColor").value || DEFAULT_THEME_COLOR,
      avatar: preview ? avatarValue(preview.src) : "",
      miniGameEnabled: document.getElementById('somaAccountMiniGame') ? document.getElementById('somaAccountMiniGame').checked : state.user?.settings?.miniGameEnabled !== false
    };
  }

  async function handleSettingsSave() {
    if (!state.user) {
      accountStatus("Please sign in before saving account settings.");
      return;
    }

    accountStatus("Saving settings...");
    var settings = modalSettings();
    var data = await apiRequest("/api/account/settings", {
      method: "PATCH",
      body: JSON.stringify({ settings: settings })
    });
    applyUserState(data.user);
    accountStatus("Settings saved to your account.");
  }

  function closeAccountModal() {
    var modal = document.getElementById("somaAccountModal");
    if (!modal) return;
    modal.classList.remove("is-open");
    document.body.classList.remove("soma-account-open");
    window.setTimeout(function () {
      if (!modal.classList.contains("is-open")) modal.hidden = true;
    }, 220);
  }

  async function handleDeactivate() {
    if (!state.user) {
      accountStatus("Please sign in before deactivating an account.");
      return;
    }
    if (!window.confirm("Deactivate this account? You will be signed out immediately.")) return;

    accountStatus("Deactivating account...");
    await apiRequest("/api/account/deactivate", { method: "POST", body: "{}" });
    storeToken("");
    storeSettings(null);
    closeAccountModal();
    applyGuestState();
  }

  function toggleAccountPanel(id, focusId) {
    var panel = document.getElementById(id);
    if (!panel) return;
    var otherId = id === "somaAccountPasswordFields" ? "somaAccountDeleteFields" : "somaAccountPasswordFields";
    var other = document.getElementById(otherId);
    if (other) other.hidden = true;
    panel.hidden = !panel.hidden;
    if (!panel.hidden && focusId) {
      window.setTimeout(function () {
        var input = document.getElementById(focusId);
        if (input) input.focus();
      }, 0);
    }
  }

  async function handlePasswordChange() {
    var currentPassword = document.getElementById("somaAccountCurrentPassword").value;
    var newPassword = document.getElementById("somaAccountNewPassword").value;
    var confirmPassword = document.getElementById("somaAccountConfirmPassword").value;
    if (newPassword !== confirmPassword) {
      accountStatus("Your new passwords do not match.");
      return;
    }

    accountStatus("Updating password...");
    await apiRequest("/api/account/password", {
      method: "PATCH",
      body: JSON.stringify({ currentPassword: currentPassword, newPassword: newPassword })
    });
    document.getElementById("somaAccountCurrentPassword").value = "";
    document.getElementById("somaAccountNewPassword").value = "";
    document.getElementById("somaAccountConfirmPassword").value = "";
    document.getElementById("somaAccountPasswordFields").hidden = true;
    storeToken("");applyGuestState();window.location.href="signinup.html";
  }

  async function handleAccountDeletion() {
    if (!state.user) {
      accountStatus("Please sign in before deleting an account.");
      return;
    }

    accountStatus("Deleting account...");
    await apiRequest("/api/account", {
      method: "DELETE",
      body: JSON.stringify({
        password: document.getElementById("somaAccountDeletePassword").value,
        confirmation: document.getElementById("somaAccountDeleteConfirmation").value
      })
    });
    storeToken("");
    storeSettings(null);
    closeAccountModal();
    applyGuestState();
  }

  async function handleLogout(event) {
    if (event) event.preventDefault();
    try {
      await apiRequest("/api/auth/logout", { method: "POST", body: "{}" });
    } catch (error) {
      // Clearing local auth is still correct if the server is unreachable.
    }
    storeToken("");
    storeSettings(null);
    applyGuestState();
  }

  function handleDropdownAction(event) {
    var item = event.target.closest(".profile-dropdown .dropdown-item");
    if (!item) return;
    if (/\bLogout\b/i.test(item.textContent || "")) {
      event.preventDefault();
      event.stopImmediatePropagation();
      handleLogout(event);
    }
  }

  function handleSocialAuth(event) {
    var button = event.target.closest(".btn-social");
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    var form = button.closest(".auth-form") || document.querySelector(".auth-container");
    showAuthFeedback(form, "Social sign-in is not connected yet. Use email and password for now.", "info");
  }

  async function uploadAvatar(file) {
  if (!state.user || !file) return;

  accountStatus("Uploading profile image...");
  const form = new FormData();
  form.append("avatar", file);

  const headers = {};
  if (state.token) headers.Authorization = "Bearer " + state.token;

  const response = await fetch(API_BASE + "/api/account/avatar", {
    method: "POST",
    headers,
    body: form
  });

  const data = await response.json().catch(function () { return {}; });
  if (!response.ok) throw new Error(data.error || "Could not upload profile image.");

  applyUserState(data.user);
  var preview = document.getElementById("somaAccountAvatarPreview");
if (preview && data.user && data.user.settings && data.user.settings.avatar) {
  preview.src = data.user.settings.avatar;
}
  accountStatus("Profile image saved.");
}


  function bindEvents() {
    document.addEventListener("submit", function (event) {
      var form = event.target;
      if (!form || !form.id) return;

      if (form.id === "signInFormElement" || form.id === "signUpFormElement" || form.id === "somaAccountForm") {
        event.preventDefault();
        event.stopImmediatePropagation();
      }

      if (form.id === "signInFormElement") {
        handleSignIn(form).catch(function (error) { if(error.code==='ACCOUNT_SUSPENDED'){storeToken('');applyGuestState();showSuspensionNotice();}showAuthFeedback(form, error.message, "error"); });
      }
      if (form.id === "signUpFormElement") {
        handleSignUp(form).catch(function (error) { showAuthFeedback(form, error.message, "error"); });
      }
      if (form.id === "somaAccountForm") {
        handleSettingsSave().catch(function (error) { accountStatus(error.message); });
      }
    }, true);

    document.addEventListener("click", function (event) {
      if (event.target.closest("#somaAccountChangePassword")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        toggleAccountPanel("somaAccountPasswordFields", "somaAccountCurrentPassword");
        return;
      }
      if (event.target.closest("#somaAccountDelete")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        toggleAccountPanel("somaAccountDeleteFields", "somaAccountDeletePassword");
        return;
      }
      if (event.target.closest("#somaAccountSavePassword")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        handlePasswordChange().catch(function (error) { accountStatus(error.message); });
        return;
      }
      if (event.target.closest("#somaAccountConfirmDelete")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        handleAccountDeletion().catch(function (error) { accountStatus(error.message); });
        return;
      }
      if (event.target.closest("#somaAccountDeactivate")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        handleDeactivate().catch(function (error) { accountStatus(error.message); });
        return;
      }
      handleDropdownAction(event);
      handleSocialAuth(event);
    }, true);

    document.addEventListener("change", function (event) {
    var input = event.target;

    if (
      input &&
      input.id === "somaAccountAvatar" &&
      input.files &&
      input.files[0]
    ) {
      uploadAvatar(input.files[0]).catch(function (error) {
        accountStatus(error.message);
      });
    }
  }, true);
  }

  async function syncAuthState() {
    document.documentElement.classList.add("soma-auth-pending");


    try {
      var data = await apiRequest("/api/auth/me");
      if (!data.user) {
        storeToken("");
        applyGuestState();
        return null;
      }
      storeToken("");applyUserState(data.user);
      return data.user;
    } catch (error) {
      applyGuestState();
      return null;
    }
  }

  window.SomaAuth = {
    logoutAll: async function(){await apiRequest('/api/account/logout-all',{method:'POST'});storeToken('');applyGuestState();window.location.href='signinup.html';},
    sync: syncAuthState,
    logout: handleLogout,
    request: apiRequest,
    applySettings: applySettings,
    applyThemeColor: setThemeColor,
    currentUser: function () { return state.user; }
  };

  setThemeColor(DEFAULT_THEME_COLOR);

  ready(function () {
    bindEvents();
    syncAuthState();
  });
}());
