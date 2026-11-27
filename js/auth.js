/* --------------------------- login / signup ----------------------------- */
(function () {
  const VESPER = window.VESPER;
  if (!VESPER) return;

  const $ = VESPER.$;
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function clearErrors(form) {
    VESPER.$$(".field", form).forEach((field) => field.classList.remove("has-error"));
    VESPER.$$(".field-error", form).forEach((slot) => {
      slot.textContent = "";
    });
    const message = $("#form-message", form);
    if (message) {
      message.textContent = "";
      message.classList.remove("is-success");
    }
  }

  function setError(form, name, text) {
    const field = $("#field-" + name, form);
    const slot = $("[data-error-for='" + name + "']", form);
    if (field) field.classList.add("has-error");
    if (slot) slot.textContent = text;
  }

  function value(form, name) {
    const input = form.elements[name];
    return input ? String(input.value || "").trim() : "";
  }

  function checked(form, name) {
    const input = form.elements[name];
    return Boolean(input && input.checked);
  }

  function initLogin() {
    const form = $("#login-form");
    if (!form) return;

    try {
      const saved = window.localStorage.getItem("VESPER_remember_email");
      if (saved && form.elements.email) form.elements.email.value = saved;
    } catch (error) {
      /* ignore */
    }

    const forgot = $("#forgot-link");
    if (forgot) {
      forgot.addEventListener("click", function (event) {
        event.preventDefault();
        VESPER.toast("Password reset isn't available in this demo.");
      });
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      clearErrors(form);

      const email = value(form, "email");
      const password = String(form.elements.password.value || "");
      let valid = true;

      if (!emailPattern.test(email)) {
        setError(form, "email", "Enter a valid email address.");
        valid = false;
      }
      if (!password) {
        setError(form, "password", "Enter your password.");
        valid = false;
      }
      if (!valid) return;

      const result = VESPER.loginUser(email, password);
      if (!result.ok) {
        const message = $("#form-message", form);
        if (message) message.textContent = result.error;
        return;
      }

      try {
        if (checked(form, "remember")) {
          window.localStorage.setItem("VESPER_remember_email", email);
        } else {
          window.localStorage.removeItem("VESPER_remember_email");
        }
      } catch (error) {
        /* ignore */
      }

      window.location.href = "index.html?login=success";
    });
  }

  function initSignup() {
    const form = $("#signup-form");
    if (!form) return;

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      clearErrors(form);

      const firstName = value(form, "firstName");
      const lastName = value(form, "lastName");
      const email = value(form, "email");
      const password = String(form.elements.password.value || "");
      const confirm = String(form.elements.confirm.value || "");
      let valid = true;

      if (!firstName) {
        setError(form, "firstName", "Required.");
        valid = false;
      }
      if (!lastName) {
        setError(form, "lastName", "Required.");
        valid = false;
      }
      if (!emailPattern.test(email)) {
        setError(form, "email", "Enter a valid email address.");
        valid = false;
      }
      if (password.length < 6) {
        setError(form, "password", "Use at least 6 characters.");
        valid = false;
      }
      if (!confirm || confirm !== password) {
        setError(form, "confirm", "Passwords don't match.");
        valid = false;
      }
      if (!checked(form, "terms")) {
        setError(form, "terms", "Please accept the terms to continue.");
        valid = false;
      }
      if (!valid) return;

      const result = VESPER.registerUser({ firstName, lastName, email, password });
      if (!result.ok) {
        setError(form, "email", result.error);
        return;
      }

      window.location.href = "index.html?signup=success";
    });
  }

  function init() {
    initLogin();
    initSignup();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
