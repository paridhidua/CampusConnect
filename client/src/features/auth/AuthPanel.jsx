import React from "react";

export default function AuthPanel({ mode, onModeChange, onSubmit, busy }) {
  const isRegistering = mode === "register";

  function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    onSubmit({
      name: formData.get("name"),
      email: formData.get("email"),
      password: formData.get("password"),
    });
  }

  return (
    <section className="auth-panel">
      <div className="auth-copy">
        <p className="eyebrow">CAMPUSCONNECT ACCOUNT</p>
        <h2>{isRegistering ? "Join your campus community." : "Welcome back."}</h2>
        <p>
          {isRegistering
            ? "Create a volunteer account to save your place at events."
            : "Sign in to manage your events and registrations."}
        </p>
      </div>
      <form className="form-stack" onSubmit={handleSubmit}>
        {isRegistering && (
          <label>
            Full name
            <input name="name" autoComplete="name" maxLength="100" required />
          </label>
        )}
        <label>
          Email address
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength="254"
            required
          />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete={isRegistering ? "new-password" : "current-password"}
            minLength="8"
            maxLength="128"
            required
          />
        </label>
        <button className="button button-primary" disabled={busy} type="submit">
          {busy ? "Please wait..." : isRegistering ? "Create volunteer account" : "Sign in"}
        </button>
        <p className="form-switch">
          {isRegistering ? "Already have an account?" : "New to CampusConnect?"}{" "}
          <button
            className="text-button"
            disabled={busy}
            onClick={() => onModeChange(isRegistering ? "login" : "register")}
            type="button"
          >
            {isRegistering ? "Sign in" : "Register as a volunteer"}
          </button>
        </p>
      </form>
    </section>
  );
}