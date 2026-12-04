import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { CONTINUOUS, PACKAGES, firstYearTotal, priceLabel, usd } from "./plans";
import "./Pricing.css";

// A block of the eye's characters behind each price, denser for each step up: the tier, printed.
// Deterministic (no Math.random) so the prerendered HTML and the client agree.
const RAMP = " .,:;-=+*x#%@";
function glyphField(density, seed, cols = 46, rows = 11) {
  let out = "";
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const n = Math.sin(i * 12.9898 + j * 78.233 + seed * 37.719) * 43758.5453;
      const fall = Math.max(0, 1 - Math.hypot((cols - i) / cols, j / rows) * 0.9); // densest in the top right
      const v = density * fall * (0.55 + 0.45 * (n - Math.floor(n)));
      out += RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))];
    }
    out += "\n";
  }
  return out;
}

function GlyphField({ density, seed }) {
  return (
    <pre className="glyph-field" aria-hidden="true">
      {glyphField(density, seed)}
    </pre>
  );
}

export function ContinuousTerms() {
  return (
    <dl className="terms">
      <div>
        <dt>One-time development and onboarding</dt>
        <dd>{usd(CONTINUOUS.onboarding)}</dd>
      </div>
      <div>
        <dt>Initial commitment</dt>
        <dd>{CONTINUOUS.commitmentMonths} months</dd>
      </div>
      <div>
        <dt>Renewal</dt>
        <dd>{CONTINUOUS.renewal}</dd>
      </div>
      <div>
        <dt>Total for the first {CONTINUOUS.commitmentMonths} months</dt>
        <dd>{usd(firstYearTotal)}</dd>
      </div>
    </dl>
  );
}

export default function Pricing() {
  const [mode, setMode] = useState("once");

  // Links such as /#continuous open the partnership directly
  useEffect(() => {
    const open = () => {
      if (window.location.hash === "#continuous") setMode("monthly");
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  return (
    <section id="investment" className="section pricing">
      <span id="continuous" className="anchor" />
      <div className="container">
        <header className="heading heading--split">
          <h2 data-reveal>Two ways to work with us.</h2>
          <p>Commission a website outright, or hand us the whole thing and keep it moving every month.</p>
        </header>

        <fieldset className="billing">
          <legend className="sr-only">How would you like to pay?</legend>
          {[
            ["once", "One-time development"],
            ["monthly", "Monthly partnership"],
          ].map(([value, label]) => (
            <label key={value}>
              <input type="radio" name="billing" value={value} checked={mode === value} onChange={() => setMode(value)} />
              <span>{label}</span>
            </label>
          ))}
          <i className="billing-thumb" data-mode={mode} aria-hidden="true" />
        </fieldset>

        <div className="pricing-panel" hidden={mode !== "once"}>
          <div className="plans">
            {PACKAGES.map((plan, i) => (
              <article className="plan" key={plan.id}>
                <GlyphField density={0.45 + i * 0.4} seed={i + 1} />
                <h3>{plan.name}</h3>
                <p className="plan-price">
                  <small>{plan.prefix}</small>
                  {priceLabel(plan)}
                </p>
                <p className="plan-copy">{plan.description}</p>
                <ul>
                  {plan.features.map((feature) => (
                    <li key={feature}>
                      <span aria-hidden="true">+</span>
                      {feature}
                    </li>
                  ))}
                </ul>
                <a className="btn btn--line" href={`/contact?plan=${plan.id}`}>
                  {plan.price === null ? "Request a quote" : `Start with ${plan.name}`}
                </a>
              </article>
            ))}
          </div>
          <p className="pricing-note">
            Starting points. Your final price depends on the scope we agree together. Ongoing hosting, updates, and
            search work aren't part of a one-time package.{" "}
            <button type="button" className="link" onClick={() => setMode("monthly")}>See the monthly partnership</button>
          </p>
        </div>

        <div className="pricing-panel" hidden={mode !== "monthly"}>
          <div className="partner">
            <div className="partner-lead">
              <GlyphField density={1.5} seed={7} />
              <h3>{CONTINUOUS.name}</h3>
              <p className="partner-tagline">{CONTINUOUS.tagline}</p>
              <p className="partner-price">
                {usd(CONTINUOUS.monthly)} <small>per month</small>
              </p>
              <ContinuousTerms />
              <a className="btn btn--solid" data-magnetic href={`/contact?plan=${CONTINUOUS.id}`}>
                {CONTINUOUS.cta}
              </a>
            </div>

            <div className="partner-detail">
              <p className="partner-pitch">{CONTINUOUS.pitch}</p>
              <div className="partner-groups">
                {CONTINUOUS.included.map((group) => (
                  <section key={group.title}>
                    <h4>{group.title}</h4>
                    <ul>
                      {group.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
              <p className="partner-scope">
                Routine updates never cost extra. Larger projects, such as a full redesign, a custom application, or an
                online store, are quoted separately before any work begins.{" "}
                <a className="link" href="/continuous">
                  Everything that's included <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
                </a>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
