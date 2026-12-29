import { useInView } from "./hooks";

/** A phrase with a pen line under it that draws itself. */
function Underline({ children, at, wavy = false }) {
  return (
    <span className="ld-under" data-wavy={wavy}>
      {children}
      <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
        <path
          pathLength="1"
          style={{ "--at": `${at}s` }}
          d={wavy ? "M1 4q6-5 12 0t12 0 12 0 12 0 12 0 12 0 12 0 14 0" : "M1 5C22 2 46 6 68 3s24 1 31 0"}
        />
      </svg>
    </span>
  );
}

export default function Report() {
  const [ref, inView] = useInView({ once: true, threshold: 0.4 });

  return (
    <section className="ld-report">
      <div className="ld-wrap ld-report-grid">
        <div>
          <h2>Then it goes through your answers with a pen.</h2>
          <p>
            Every question gets a score out of ten, what you got right, what you left out and a model
            answer to compare with. At the end there is a short list of what to practise next.
          </p>
        </div>
        <article ref={ref} className="ld-paper" data-in={inView}>
          <header>
            <h3>select_related vs prefetch_related?</h3>
            <span className="ld-score">
              8/10
              <svg viewBox="0 0 120 80" aria-hidden="true">
                <path
                  pathLength="1"
                  style={{ "--at": "2.6s" }}
                  d="M68 7C35 2 7 18 6 41c-1 22 27 33 57 32 31-1 52-15 51-36C113 17 88 6 55 9"
                />
              </svg>
            </span>
          </header>
          <p className="ld-paper-answer">
            select_related does a <Underline at={0.3}>SQL join</Underline>, so it fetches the related
            object <Underline at={0.8}>in the same query</Underline>. For many-to-many you use
            prefetch_related, which <Underline at={1.4} wavy>does it later</Underline>.
          </p>
          <dl>
            <div className="ld-note" style={{ "--at": "1.1s" }}>
              <dt>You got right</dt>
              <dd>The join, and when each one applies.</dd>
            </div>
            <div className="ld-note" style={{ "--at": "1.9s" }} data-gap>
              <dt>Missing</dt>
              <dd>“Later” means a second query, matched up in Python.</dd>
            </div>
          </dl>
        </article>
      </div>
    </section>
  );
}
