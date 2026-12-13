import { Component } from "react";
import { Link } from "react-router-dom";

// Keep recovery in the main bundle so it also works when an old tab
// requests a lazy chunk that has been replaced by a newer build.
export default class AtlasBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="container">
        <section className="card" role="alert">
          <h1>The interactive atlas could not open</h1>
          <p>Reload this year or explore the original map in ten stages.</p>
          <a className="button-link" href={window.location.href}>Reload atlas</a>
          <Link className="button-link secondary-button" to="/historical-map">Open Historical Political Map</Link>
        </section>
      </main>
    );
  }
}
