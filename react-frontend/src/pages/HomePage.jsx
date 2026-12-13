import { Link } from "react-router-dom";
import Layout from "../components/Layout";

function HomePage() {
  return (
    <Layout
      title="Roman Empire History"
      subtitle="Explore the history of Rome from the Monarchy to the Empire."
      backgroundImage="/images/backgrounds/map_117ad_background.png"
    >
      <div className="card home-feature-card">
        <h2>Welcome</h2>
        <p>
          This React version of the project presents the main historical periods
          of ancient Rome and their important events.
        </p>

        <Link to="/periods" className="button-link">
          View Historical Periods
        </Link>
      </div>

      <div className="cards-container home-feature-grid">
        <section className="card home-feature-card" aria-labelledby="roman-quotes-title">
          <h2 id="roman-quotes-title">Roman Proverbs and Quotes</h2>
          <p>Discover famous Latin expressions, their English translations, and the stories behind their enduring influence.</p>
          <Link to="/roman-quotes" className="button-link">Explore Roman Proverbs and Quotes</Link>
        </section>
        <div className="card home-feature-card">
          <h2>Historical Political Map</h2>
          <p>
            Explore the Roman world from 754 BC to 476 AD. Play through the years,
            select a territory or city, and compare nine turning points with their sources.
            Borders are approximate and often span several years.
          </p>
          <Link to="/historical-map-v2" className="button-link">
            Open interactive atlas
          </Link>
          <Link to="/historical-map" className="button-link secondary-button">
            Original map · 10 stages
          </Link>
        </div>
        <section className="card home-feature-card" aria-labelledby="roman-games-title">
          <h2 id="roman-games-title">Roman Quizz Games</h2>
          <p>Play a variety of quizz games and put your Roman knowledge to the test.</p>
          <Link to="/quiz-games" className="button-link">
            Play Roman Quizz Games
          </Link>
        </section>
      </div>
    </Layout>
  );
}

export default HomePage;
