import { Link } from "react-router-dom";
import Edge from "../components/Edge";
import Face from "../components/Face";
import { CtaLink } from "../components/landing/Cta";
import ExamDemo from "../components/landing/ExamDemo";
import Hero from "../components/landing/Hero";
import Questions from "../components/landing/Questions";
import Report from "../components/landing/Report";
import Rooms from "../components/landing/Rooms";
import Logo from "../components/Logo";
import "../theme/landing.css";

export default function Landing() {
  return (
    <div className="ld">
      <header className="ld-nav">
        <div className="ld-wrap">
          <Link to="/" aria-label="OvynAI home">
            <Logo height={40} />
          </Link>
          <nav aria-label="Main">
            <a href="#interviews">Interviews</a>
            <a href="#exams">Exams</a>
            <a href="#data">Your data</a>
          </nav>
          <Link className="ld-signin" to="/login">
            Sign in
          </Link>
        </div>
      </header>

      <main>
        <Hero />
        <Edge />
        <Rooms />
        <Questions />
        <Report />
        <ExamDemo />
        <Data />
        <Closing />
      </main>
    </div>
  );
}

function Data() {
  return (
    <section id="data" className="ld-data">
      <div className="ld-wrap ld-data-grid">
        <h2>What stays, and what doesn’t.</h2>
        <div>
          <h3>Saved</h3>
          <ul>
            <li>The text of your interviews and your reports</li>
            <li>A job description, if you give us one</li>
            <li>Your exam answers</li>
            <li>In exams, the latest camera picture and the frames around a flag</li>
            <li>A list of numbers that describes your face, for the identity check</li>
          </ul>
        </div>
        <div>
          <h3>Not saved</h3>
          <ul data-gone>
            <li>Any audio, from exams or interviews</li>
            <li>A video of your exam</li>
            <li>The photos you take to set up the face check</li>
          </ul>
        </div>
      </div>
    </section>
  );
}

function Closing() {
  return (
    <section className="ld-closing">
      <Edge flip />
      <div className="ld-wrap ld-closing-grid">
        <Face mood="happy" follow className="ld-closing-face" />
        <div>
          <h2>Pick a topic and start talking.</h2>
          <p>All you need is a microphone and somewhere quiet.</p>
          <CtaLink>Start practising</CtaLink>
        </div>
      </div>
      <footer className="ld-wrap">
        <p>OvynAI, mock interviews and proctored exams</p>
        <nav aria-label="Footer">
          <Link to="/login">Sign in</Link>
          <Link to="/register">Create an account</Link>
        </nav>
      </footer>
    </section>
  );
}
