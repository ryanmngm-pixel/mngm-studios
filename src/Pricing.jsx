import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { useScrollProgress } from "./hooks";
import { CONTINUOUS, PACKAGES, firstYearTotal, priceLabel, usd } from "./plans";
import "./Pricing.css";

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
  const deck = useRef(null);
  const partner = useRef(null);
  useScrollProgress(deck);
  useScrollProgress(partner);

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
          <div className="plans" ref={deck}>
            {PACKAGES.map((plan, i) => (
              <article className="plan" key={plan.id}>
                <span className="plan-num" aria-hidden="true">0{i + 1}</span>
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
          <div className="partner" ref={partner}>
            <div className="partner-lead">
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
