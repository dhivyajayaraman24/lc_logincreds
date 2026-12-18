import './styles.css';

export default function App() {
  return (
    <main className="login-shell" aria-labelledby="login-title">
      <section className="login-panel">
        <p className="eyebrow">Private preview</p>
        <h1 id="login-title">Reviewer sign in</h1>
        <form className="login-form">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
          />
          <button type="button">Continue</button>
        </form>
      </section>
    </main>
  );
}
