(function () {
  "use strict";

  var STORAGE_KEY = "somaAccountSettings";
  var DEFAULT_AVATAR = "assets/images/profile-icon.svg";
  function avatarValue(value) {
    if (!value || /(?:^|\/)assets\/images\/profile-icon\.svg(?:[?#].*)?$/.test(value)) return "";
    try { var url = new URL(value, "https://soma.invalid");
      if (url.hostname === "i.pravatar.cc" && url.pathname.replace(/\/$/, "") === "/150" && url.searchParams.get("img") === "12") return "";
    } catch (error) {}
    return value;
  }
  var DEFAULT_COLOR = "#2563eb";
  var SWATCHES = ["#2563eb", "#0f766e", "#7c3aed", "#e11d48", "#f59e0b", "#0891b2"];
  var modal;
  var lastFocus;
  var avatarData = "";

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

  function loadSettings() {
    return safeParse(window.localStorage && window.localStorage.getItem(STORAGE_KEY));
  }

  function activeSettings() {
    var user = window.SomaAuth && typeof window.SomaAuth.currentUser === "function"
      ? window.SomaAuth.currentUser()
      : null;

    return user && user.settings ? user.settings : loadSettings();
  }

  function saveSettings(settings) {
    if (!window.localStorage) return false;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      return true;
    } catch (error) {
      return false;
    }
  }

  function profileImages() {
    return Array.prototype.slice.call(document.querySelectorAll(".profile-dropdown img"));
  }

  function applyThemeColor(color) {
    color = color || DEFAULT_COLOR;
    document.documentElement.style.setProperty("--primary", color);
    document.documentElement.style.setProperty("--soma-blue", color);
    document.documentElement.style.setProperty("--soma-account-accent", color);
  }

  function applySettings(settings) {
    applyThemeColor(settings.themeColor || DEFAULT_COLOR);

    profileImages().forEach(function (image) {
      image.src = avatarValue(settings.avatar) || DEFAULT_AVATAR;
      image.alt = settings.displayName ? settings.displayName + " profile" : "Profile";
    });

    var preview = document.getElementById("somaAccountAvatarPreview");
    if (preview) {
      preview.src = avatarValue(settings.avatar) || DEFAULT_AVATAR;
    }

    Array.prototype.slice.call(document.querySelectorAll("#profileDropdown")).forEach(function (trigger) {
      trigger.setAttribute("aria-label", settings.displayName ? settings.displayName + " account menu" : "Account menu");
    });
  }

  function icon(className) {
    var i = document.createElement("i");
    i.className = className;
    i.setAttribute("aria-hidden", "true");
    return i;
  }

  function createSwatch(color, selectedColor) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "soma-account-swatch" + (color.toLowerCase() === selectedColor.toLowerCase() ? " is-selected" : "");
    button.style.setProperty("--swatch", color);
    button.setAttribute("data-soma-account-color", color);
    button.setAttribute("aria-label", "Use " + color + " as theme colour");
    return button;
  }

  function createModal() {
    if (modal) return modal;

    var settings = activeSettings();
    var selectedColor = settings.themeColor || DEFAULT_COLOR;
    avatarData = avatarValue(settings.avatar);

    modal = document.createElement("div");
    modal.className = "soma-account-modal";
    modal.id = "somaAccountModal";
    modal.hidden = true;

    var backdrop = document.createElement("button");
    backdrop.type = "button";
    backdrop.className = "soma-account-backdrop";
    backdrop.setAttribute("data-soma-account-close", "true");
    backdrop.setAttribute("aria-label", "Close account settings");

    var panel = document.createElement("form");
    panel.className = "soma-account-panel";
    panel.id = "somaAccountForm";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-labelledby", "somaAccountTitle");

    var header = document.createElement("div");
    header.className = "soma-account-header";

    var headingWrap = document.createElement("div");
    var title = document.createElement("h3");
    title.className = "soma-account-title";
    title.id = "somaAccountTitle";
    title.textContent = "Account settings";
    var subtitle = document.createElement("p");
    subtitle.className = "soma-account-subtitle";
    subtitle.textContent = "Adjust your learning profile and site preferences.";
    headingWrap.appendChild(title);
    headingWrap.appendChild(subtitle);

    var close = document.createElement("button");
    close.type = "button";
    close.className = "soma-account-close";
    close.setAttribute("data-soma-account-close", "true");
    close.setAttribute("aria-label", "Close account settings");
    close.appendChild(icon("fas fa-times"));

    header.appendChild(headingWrap);
    header.appendChild(close);

    var body = document.createElement("div");
    body.className = "soma-account-body";

    var avatarRow = document.createElement("div");
    avatarRow.className = "soma-account-avatar-row";

    var avatarPreview = document.createElement("div");
    avatarPreview.className = "soma-account-avatar-preview";
    var avatarImage = document.createElement("img");
    avatarImage.id = "somaAccountAvatarPreview";
    avatarImage.src = avatarValue(settings.avatar) || DEFAULT_AVATAR;
    avatarImage.alt = "Profile preview";
    avatarPreview.appendChild(avatarImage);

    var avatarText = document.createElement("div");
    var upload = document.createElement("label");
    upload.className = "soma-account-upload";
    upload.htmlFor = "somaAccountAvatar";
    upload.appendChild(icon("fas fa-camera"));
    upload.appendChild(document.createTextNode("Change profile picture"));
    var file = document.createElement("input");
    file.type = "file";
    file.id = "somaAccountAvatar";
    file.accept = "image/*";
    file.hidden = true;
    var hint = document.createElement("p");
    hint.className = "soma-account-hint";
    hint.textContent = "Use a small square image for the cleanest result.";
    avatarText.appendChild(upload);
    avatarText.appendChild(file);
    avatarText.appendChild(hint);

    avatarRow.appendChild(avatarPreview);
    avatarRow.appendChild(avatarText);
    body.appendChild(avatarRow);

    var nameField = document.createElement("label");
    nameField.className = "soma-account-field";
    var nameLabel = document.createElement("span");
    nameLabel.className = "soma-account-label";
    nameLabel.textContent = "Display name";
    var nameInput = document.createElement("input");
    nameInput.className = "soma-account-input";
    nameInput.id = "somaAccountName";
    nameInput.type = "text";
    nameInput.maxLength = 48;
    nameInput.placeholder = "Soma learner";
    nameInput.value = settings.displayName || "";
    nameField.appendChild(nameLabel);
    nameField.appendChild(nameInput);
    body.appendChild(nameField);

    var colorField = document.createElement("div");
    colorField.className = "soma-account-field";
    var colorLabel = document.createElement("span");
    colorLabel.className = "soma-account-label";
    colorLabel.textContent = "Theme colour";
    var colors = document.createElement("div");
    colors.className = "soma-account-colors";
    SWATCHES.forEach(function (color) {
      colors.appendChild(createSwatch(color, selectedColor));
    });
    var colorInput = document.createElement("input");
    colorInput.className = "soma-account-color-input";
    colorInput.id = "somaAccountColor";
    colorInput.type = "color";
    colorInput.value = selectedColor;
    colorInput.setAttribute("aria-label", "Custom theme colour");
    colors.appendChild(colorInput);
    colorField.appendChild(colorLabel);
    colorField.appendChild(colors);
    body.appendChild(colorField);

    var gameOption = document.createElement('label');
    gameOption.className = 'soma-account-game-option';
    gameOption.innerHTML = '<input id="somaAccountMiniGame" type="checkbox"><span><strong>Show mini game</strong><small>Keep Puzzle Pairs available for a short learning break.</small></span>';
    gameOption.querySelector('input').checked = settings.miniGameEnabled !== false;
    body.appendChild(gameOption);
    var paymentSection=document.createElement('section');paymentSection.className='soma-account-security soma-account-payments';
    var paymentTitle=document.createElement('h4');paymentTitle.textContent='Payment history';
    var paymentNote=document.createElement('p');paymentNote.textContent='Checkout is currently in test mode. No real money is charged. Showing up to 100 recent recorded payments.';
    var paymentList=document.createElement('div');paymentList.id='somaAccountPaymentHistory';paymentList.setAttribute('aria-live','polite');
    var paymentRefresh=document.createElement('button');paymentRefresh.type='button';paymentRefresh.className='soma-account-secondary';paymentRefresh.textContent='Refresh payment history';paymentRefresh.addEventListener('click',loadPaymentHistory);
    paymentSection.append(paymentTitle,paymentNote,paymentList,paymentRefresh);body.appendChild(paymentSection);


    var security = document.createElement("section");
    security.className = "soma-account-security";
    var securityTitle = document.createElement("h4");
    securityTitle.textContent = "Account security";
    var securityHint = document.createElement("p");
    securityHint.textContent = "Update your password or permanently remove your account.";
    var securityActions = document.createElement("div");
    securityActions.className = "soma-account-security-actions";
    var changePassword = document.createElement("button");
    changePassword.type = "button";
    changePassword.className = "soma-account-secondary";
    changePassword.id = "somaAccountChangePassword";
    changePassword.appendChild(icon("fas fa-key"));
    changePassword.appendChild(document.createTextNode("Reset password"));
    var deleteAccount = document.createElement("button");
    deleteAccount.type = "button";
    deleteAccount.className = "soma-account-delete";
    deleteAccount.id = "somaAccountDelete";
    deleteAccount.appendChild(icon("fas fa-trash-alt"));
    deleteAccount.appendChild(document.createTextNode("Delete account"));
    securityActions.appendChild(changePassword);
    var allDevices=document.createElement('button');allDevices.type='button';allDevices.className='soma-account-secondary';allDevices.textContent='Sign out all devices';allDevices.addEventListener('click',function(){if(window.SomaAuth&&confirm('Sign out on every device?'))window.SomaAuth.logoutAll().catch(function(){setStatus('Could not sign out all devices. Try again.');});});securityActions.appendChild(allDevices);
    var securityLink=document.createElement('a');securityLink.href='security.html';securityLink.className='soma-account-secondary';securityLink.textContent='Email verification and account security';securityActions.appendChild(securityLink);
    securityActions.appendChild(deleteAccount);

    var passwordFields = document.createElement("div");
    passwordFields.className = "soma-account-confirmation";
    passwordFields.id = "somaAccountPasswordFields";
    passwordFields.hidden = true;
    passwordFields.innerHTML = '<label class="soma-account-field"><span class="soma-account-label">Current password</span><input class="soma-account-input" id="somaAccountCurrentPassword" type="password" autocomplete="current-password"></label><label class="soma-account-field"><span class="soma-account-label">New password</span><input class="soma-account-input" id="somaAccountNewPassword" type="password" minlength="12" maxlength="128" autocomplete="new-password"></label><label class="soma-account-field"><span class="soma-account-label">Confirm new password</span><input class="soma-account-input" id="somaAccountConfirmPassword" type="password" minlength="12" maxlength="128" autocomplete="new-password"></label><button class="soma-account-save" id="somaAccountSavePassword" type="button">Save new password</button>';

    var deleteFields = document.createElement("div");
    deleteFields.className = "soma-account-confirmation soma-account-delete-confirmation";
    deleteFields.id = "somaAccountDeleteFields";
    deleteFields.hidden = true;
    deleteFields.innerHTML = '<p>This permanently deletes your account, settings, and profile image. This cannot be undone.</p><label class="soma-account-field"><span class="soma-account-label">Password</span><input class="soma-account-input" id="somaAccountDeletePassword" type="password" autocomplete="current-password"></label><label class="soma-account-field"><span class="soma-account-label">Type DELETE to confirm</span><input class="soma-account-input" id="somaAccountDeleteConfirmation" type="text" autocomplete="off"></label><button class="soma-account-delete" id="somaAccountConfirmDelete" type="button">Permanently delete account</button>';

    security.appendChild(securityTitle);
    security.appendChild(securityHint);
    security.appendChild(securityActions);
    security.appendChild(passwordFields);
    security.appendChild(deleteFields);
    body.appendChild(security);

    var actions = document.createElement("div");
    actions.className = "soma-account-actions";
    var deactivate = document.createElement("button");
    deactivate.type = "button";
    deactivate.className = "soma-account-deactivate";
    deactivate.id = "somaAccountDeactivate";
    deactivate.appendChild(icon("fas fa-user-slash"));
    deactivate.appendChild(document.createTextNode("Deactivate account"));
    var save = document.createElement("button");
    save.type = "submit";
    save.className = "soma-account-save";
    save.appendChild(icon("fas fa-check"));
    save.appendChild(document.createTextNode("Save settings"));
    actions.appendChild(deactivate);
    actions.appendChild(save);

    var status = document.createElement("p");
    status.className = "soma-account-status";
    status.id = "somaAccountStatus";
    status.setAttribute("aria-live", "polite");

    var workspace=document.createElement('div');workspace.className='soma-account-workspace';
    var tabs=document.createElement('div');tabs.className='soma-account-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Account settings');
    var sections=[];
    [
      ['profile','Profile',[avatarRow,nameField]],
      ['appearance','Appearance',[colorField,gameOption]],
      ['billing','Payment history',[paymentSection]],
      ['security','Security',[security,deactivate]]
    ].forEach(function(entry,index){
      var tab=document.createElement('button'),section=document.createElement('section');
      tab.type='button';tab.id='account-tab-'+entry[0];tab.textContent=entry[1];
      tab.setAttribute('role','tab');tab.setAttribute('aria-controls','account-pane-'+entry[0]);
      section.id='account-pane-'+entry[0];section.className='soma-account-tabpanel';
      section.setAttribute('role','tabpanel');section.setAttribute('aria-labelledby',tab.id);
      entry[2].forEach(function(node){section.appendChild(node);});
      function activate(focus){
        sections.forEach(function(item){
          var active=item.tab===tab;
          item.section.hidden=!active;item.tab.setAttribute('aria-selected',String(active));item.tab.tabIndex=active?0:-1;
        });
        if(focus)tab.focus();
      }
      tab.addEventListener('click',function(){activate(false);});
      tab.addEventListener('keydown',function(event){
        var next=index;
        if(event.key==='ArrowRight')next=(index+1)%sections.length;
        else if(event.key==='ArrowLeft')next=(index+sections.length-1)%sections.length;
        else if(event.key==='Home')next=0;
        else if(event.key==='End')next=sections.length-1;
        else return;
        event.preventDefault();sections[next].activate(true);
      });
      sections.push({tab:tab,section:section,activate:activate});
      tabs.appendChild(tab);body.appendChild(section);
    });
    var schoolLink=document.createElement('a');schoolLink.href='school.html';schoolLink.textContent='School workspace';schoolLink.className='soma-account-school-link';tabs.appendChild(schoolLink);
    sections[0].activate(false);
    workspace.append(tabs,body);
    panel.appendChild(header);
    panel.appendChild(workspace);
    panel.appendChild(actions);
    panel.appendChild(status);
    modal.appendChild(backdrop);
    modal.appendChild(panel);
    document.body.appendChild(modal);

    bindModalEvents(modal);
    return modal;
  }

  function selectColor(color) {
    var selected = color || DEFAULT_COLOR;
    var colorInput = document.getElementById("somaAccountColor");
    if (colorInput) colorInput.value = selected;

    Array.prototype.slice.call(document.querySelectorAll(".soma-account-swatch")).forEach(function (swatch) {
      swatch.classList.toggle("is-selected", swatch.getAttribute("data-soma-account-color").toLowerCase() === selected.toLowerCase());
    });

    applyThemeColor(selected);
  }

  function setStatus(message) {
    var status = document.getElementById("somaAccountStatus");
    if (status) status.textContent = message || "";
  }

  var paymentHistoryEpoch=0;
  async function loadPaymentHistory(){
    var target=document.getElementById('somaAccountPaymentHistory');if(!target)return;
    var epoch=++paymentHistoryEpoch,user=window.SomaAuth?.currentUser?.();target.replaceChildren();
    var message=document.createElement('p');message.setAttribute('role','status');message.textContent='Loading payment history…';target.appendChild(message);
    if(!user){message.textContent='Sign in to view your payment history.';return;}
    try{var data=await window.SomaAuth.request('/api/account/payment-history');if(epoch!==paymentHistoryEpoch||window.SomaAuth.currentUser()?.id!==user.id)return;
      target.replaceChildren();var payments=data.payments||[];
      if(!payments.length){message.textContent='No recorded payments yet. Earlier test checkouts were not saved. Future verified test payments made while signed in will appear here.';target.appendChild(message);return;}
      payments.forEach(function(payment){var card=document.createElement('article');card.className='soma-account-payment';var amount=document.createElement('strong'),detail=document.createElement('p'),reference=document.createElement('small');
        try{amount.textContent=new Intl.NumberFormat(undefined,{style:'currency',currency:payment.currency}).format(payment.amount);}catch(_){amount.textContent=payment.amount+' '+payment.currency;}
        var date=new Date(payment.date);detail.textContent=(Number.isNaN(date.getTime())?'Date unavailable':date.toLocaleString())+' · '+payment.status+(payment.sandbox?' · Test payment — no real charge':'');reference.textContent='Reference: '+payment.reference;card.append(amount,detail,reference);target.appendChild(card);
      });
    }catch(_){if(epoch!==paymentHistoryEpoch)return;message.textContent='Payment history could not load. Please try Refresh.';target.replaceChildren(message);}
  }

  function openModal(event) {
    if (event) event.preventDefault();
    if(typeof CustomEvent!=='undefined')window.dispatchEvent(new CustomEvent('soma:floating-open',{detail:{panel:'account'}}));
    var dialog = createModal();
    var gameToggle = dialog.querySelector('#somaAccountMiniGame');
    if (gameToggle) gameToggle.checked = activeSettings().miniGameEnabled !== false;
    lastFocus = document.activeElement;
    dialog.hidden = false;
    loadPaymentHistory();
    window.requestAnimationFrame(function () {
      dialog.classList.add("is-open");
      document.body.classList.add("soma-account-open");
      var nameInput = document.getElementById("somaAccountName");
      if (nameInput) nameInput.focus();
    });

    if (window.bootstrap && window.bootstrap.Dropdown) {
      var profileToggle = document.getElementById("profileDropdown");
      if (profileToggle) {
        window.bootstrap.Dropdown.getOrCreateInstance(profileToggle).hide();
      }
    }
  }

  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.classList.remove("is-open");
    document.body.classList.remove("soma-account-open");
    paymentHistoryEpoch++;var history=document.getElementById("somaAccountPaymentHistory");if(history)history.replaceChildren();
    window.setTimeout(function () {
      if (!modal.classList.contains("is-open")) modal.hidden = true;
    }, 220);
    if (lastFocus && typeof lastFocus.focus === "function") {
      lastFocus.focus();
    }
  }

  function bindModalEvents(dialog) {
    dialog.addEventListener("click", function (event) {
      if (event.target.closest("[data-soma-account-close]")) {
        closeModal();
      }

      var swatch = event.target.closest("[data-soma-account-color]");
      if (swatch) {
        selectColor(swatch.getAttribute("data-soma-account-color"));
      }
    });

    dialog.addEventListener("change", function (event) {
      if (event.target.id === "somaAccountColor") {
        selectColor(event.target.value);
      }

      if (event.target.id === "somaAccountAvatar" && event.target.files && event.target.files[0]) {
        var reader = new FileReader();
        reader.onload = function () {
          avatarData = String(reader.result || "");
          var preview = document.getElementById("somaAccountAvatarPreview");
          if (preview) preview.src = avatarData;
        };
        reader.readAsDataURL(event.target.files[0]);
      }
    });

    dialog.addEventListener("submit", function (event) {
      event.preventDefault();
      var settings = {
        displayName:(document.getElementById("somaAccountName").value || "").trim(),
        themeColor:document.getElementById("somaAccountColor").value || DEFAULT_COLOR,
        avatar:avatarValue(avatarData || loadSettings().avatar),
        miniGameEnabled:document.getElementById('somaAccountMiniGame').checked
      };
      var saved = saveSettings(settings);
      applySettings(settings);
      setStatus(saved ? "Settings saved on this device." : "Settings applied, but this browser could not store them.");
    });

    var deactivate = dialog.querySelector("#somaAccountDeactivate");
    if (deactivate) {
      deactivate.addEventListener("click", function () {
        setStatus("Deactivate account is ready to connect to your account backend.");
      });
    }
  }

  function bindAccountTriggers() {
    Array.prototype.slice.call(document.querySelectorAll(".profile-dropdown .dropdown-item")).forEach(function (item) {
      if (!/\bAccount\b/i.test(item.textContent || "")) return;
      if (item.getAttribute("data-soma-account-trigger") === "true") return;
      item.setAttribute("data-soma-account-trigger", "true");
      item.addEventListener("click", openModal);
    });
  }

  ready(function () {
    bindAccountTriggers();

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeModal();
      if(event.key==='Tab'&&modal&&!modal.hidden){var controls=Array.from(modal.querySelectorAll('button,a[href],input,select,textarea,[tabindex="0"]')).filter(function(n){return !n.disabled&&!n.hidden&&n.getClientRects().length;});if(controls.length){var first=controls[0],last=controls[controls.length-1];if(event.shiftKey&&(document.activeElement===first||!modal.contains(document.activeElement))){event.preventDefault();last.focus();}else if(!event.shiftKey&&(document.activeElement===last||!modal.contains(document.activeElement))){event.preventDefault();first.focus();}}}
    });
  });
}());
