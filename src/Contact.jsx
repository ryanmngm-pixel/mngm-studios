
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { SiteHeader, SiteFooter } from "./SiteChrome";
import { PLAN_OPTIONS } from "./plans";
import "./Contact.css";

const STYLES = [
  {
    id: "minimal",
    name: "Minimal",
    description: "Clean and intentional",
  },
  {
    id: "tech",
    name: "Modern Tech",
    description: "Futuristic and immersive",
  },
  {
    id: "bold",
    name: "Bold",
    description: "Confident and expressive",
  },
  {
    id: "elegant",
    name: "Elegant",
    description: "Refined and timeless",
  },
];

const COLORS = [
  "#A5B2FF",
  "#4285F4",
  "#22B88B",
  "#9B6DFF",
  "#E8B34B",
  "#EF4770",
  "#111111",
];

const STYLE_CONTENT = {
  minimal: {
    eyebrow: "A BETTER WAY FORWARD",
    heading: "Make something meaningful.",
    description:
      "Thoughtful design for brands with a clear vision.",
    button: "Explore our work",
  },
  tech: {
    eyebrow: "THE NEXT GENERATION",
    heading: "Build beyond limits.",
    description:
      "Digital experiences engineered for what's next.",
    button: "Get started",
  },
  bold: {
    eyebrow: "BREAK THE ORDINARY",
    heading: "MAKE AN IMPACT.",
    description:
      "Big ideas deserve an unforgettable presence.",
    button: "LET'S GO",
  },
  elegant: {
    eyebrow: "WELCOME TO SOMETHING SPECIAL",
    heading: "Designed to inspire.",
    description:
      "Where beautiful details meet extraordinary ideas.",
    button: "Discover more",
  },
};

const SITE_TYPES = [
  "A first website",
  "A redesign of an existing website",
  "An online store",
  "A landing page or campaign",
  "Something else",
];

const OBJECTIVES = [
  "Get more inquiries",
  "Sell online",
  "Be found on Google",
  "Look more established",
  "Take bookings",
  "Make updates easier",
];

const INITIAL_FORM = {
  name: "",
  email: "",
  phone: "",
  business: "",
  currentSite: "",
  siteType: "",
  plan: null, // null until chosen here; a link from pricing (/contact?plan=…) fills it in
  message: "",
};

const noSubscription = () => () => {};

function readPlan() {
  const id = new URLSearchParams(window.location.search).get("plan");
  return PLAN_OPTIONS.some((option) => option.id === id) ? id : "";
}

const REQUIRED = {
  name: "Enter your name so we know who to reply to.",
  email: "Enter your email address so we can reply.",
  message: "Tell us a little about the project.",
};

function check(form) {
  const problems = {};
  for (const [field, text] of Object.entries(REQUIRED)) {
    if (!form[field].trim()) problems[field] = text;
  }
  if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    problems.email = "That email address looks incomplete. Check for a typo.";
  }
  return problems;
}

function Field({ label, name, optional, problem, children }) {
  return (
    <div className={`contact-field ${problem ? "has-problem" : ""}`}>
      <label htmlFor={"contact-" + name}>
        {label} {optional && <small>Optional</small>}
      </label>
      {children}
      {problem && <p className="contact-problem" id={`contact-${name}-problem`}>{problem}</p>}
    </div>
  );
}

export default function Contact() {
  const [form, setForm] = useState(INITIAL_FORM);
  const planFromLink = useSyncExternalStore(noSubscription, readPlan, () => "");
  const plan = form.plan ?? planFromLink;

  const [includeDemo, setIncludeDemo] = useState(false);
  const [style, setStyle] = useState("minimal");
  const [color, setColor] = useState("#A5B2FF");
  const [customColor, setCustomColor] = useState(false);
  const [previewMode, setPreviewMode] = useState("desktop");

  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [problems, setProblems] = useState({});
  const [objectives, setObjectives] = useState([]);
  const sent = useRef(null);

  useEffect(() => {
    if (status === "success") sent.current?.focus();
  }, [status]);

  const input = (name) => ({
    id: "contact-" + name,
    name,
    value: form[name],
    onChange: updateForm,
    "aria-invalid": problems[name] ? true : undefined,
    "aria-describedby": problems[name] ? `contact-${name}-problem` : undefined,
  });

  const content = STYLE_CONTENT[style];

  const updateForm = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setProblems((previous) => ({ ...previous, [name]: undefined }));

    if (status === "error") {
      setStatus("idle");
      setError("");
    }
  };

  const submitForm = async (event) => {
    event.preventDefault();

    if (status === "sending") return;

    const formElement = event.currentTarget;
    const found = check(form);
    setProblems(found);
    const first = Object.keys(found)[0];
    if (first) {
      formElement.querySelector(`[name="${first}"]`).focus();
      return;
    }

    setStatus("sending");
    setError("");

    // These field names match api/contact.js.
    // Demo settings are sent as top-level properties
    // instead of a nested demo object.
    const payload = {
      website_url: new FormData(formElement).get("website_url"),
      name: form.name.trim(),
      email: form.email.trim(),
      message: form.message.trim(),
      phone: form.phone.trim(),
      business: form.business.trim(),
      currentSite: form.currentSite.trim(),
      siteType: form.siteType,
      objectives: objectives.join(", "),
      plan: PLAN_OPTIONS.find((option) => option.id === plan)?.label ?? "",

      demoEnabled: includeDemo,

      style: includeDemo ? style : "",
      accentColor: includeDemo ? color : "",
      previewDevice: includeDemo ? previewMode : "",
    };

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || result?.success !== true) {
        throw new Error(
          result?.error ||
            "We couldn't send your message. Please try again shortly."
        );
      }

      setStatus("success");
      setForm(INITIAL_FORM);
      setObjectives([]);

      // Reset the builder after a successful submission.
      setIncludeDemo(false);
      setStyle("minimal");
      setColor("#A5B2FF");
      setCustomColor(false);
      setPreviewMode("desktop");
    } catch (err) {
      setStatus("error");
      setError(
        err instanceof TypeError
          ? "We couldn't reach the server. Check your connection and try again. Everything you typed is still here."
          : err.message
      );
    }
  };

  return (
    <div className="mngm-contact">
      <SiteHeader current="/contact" />

      <main className="contact-container" id="top">
        <header className="contact-header">
          <h1>Start a project</h1>
          <p>
            Three answers are enough to begin. Add as much or as little else as you like, and we'll come back with
            thoughts, a plan, and a clear price.
          </p>
        </header>

        {status === "success" ? (
          <section className="contact-sent" ref={sent} tabIndex={-1} role="status">
            <Check size={28} strokeWidth={1.5} aria-hidden="true" />
            <h2>Your message is on its way.</h2>
            <p>Thanks for telling us about it. We'll reply to the email address you gave us.</p>
            <div className="actions">
              <a className="btn btn--line" href="/work">See our work</a>
              <button type="button" className="link" onClick={() => setStatus("idle")}>Send another message</button>
            </div>
          </section>
        ) : (
        <form className="contact-form" onSubmit={submitForm} noValidate aria-busy={status === "sending"}>
          <input type="text" name="website_url" autoComplete="off" tabIndex={-1} hidden />

          <section className="contact-part">
            <h2>You</h2>
            <div className="contact-fields">
              <Field label="Your name" name="name" problem={problems.name}>
                <input type="text" {...input("name")} maxLength={100} autoComplete="name" required />
              </Field>
              <Field label="Email address" name="email" problem={problems.email}>
                <input type="email" {...input("email")} maxLength={254} autoComplete="email" required />
              </Field>
              <Field label="Business name" name="business" optional>
                <input type="text" {...input("business")} maxLength={120} autoComplete="organization" />
              </Field>
              <Field label="Phone" name="phone" optional>
                <input type="tel" {...input("phone")} maxLength={40} autoComplete="tel" />
              </Field>
            </div>
          </section>

          <section className="contact-part">
            <h2>The project</h2>
            <div className="contact-fields">
              <Field label="What do you need?" name="siteType" optional>
                <select {...input("siteType")}>
                  <option value="">Choose one</option>
                  {SITE_TYPES.map((type) => <option key={type}>{type}</option>)}
                </select>
              </Field>
              <Field label="Current website" name="currentSite" optional>
                <input type="text" inputMode="url" {...input("currentSite")} maxLength={200} autoComplete="url" placeholder="yourbusiness.com" />
              </Field>
              <fieldset className="contact-objectives contact-wide">
                <legend>What should it do for you? <small>Optional</small></legend>
                <div>
                  {OBJECTIVES.map((item) => (
                    <label key={item}>
                      <input
                        type="checkbox"
                        checked={objectives.includes(item)}
                        onChange={(event) =>
                          setObjectives((list) => (event.target.checked ? [...list, item] : list.filter((x) => x !== item)))
                        }
                      />
                      <span>{item}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="contact-wide">
                <Field label="Plan" name="plan" optional>
                  <select {...input("plan")} value={plan}>
                    <option value="">Not sure yet</option>
                    {PLAN_OPTIONS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                  </select>
                </Field>
                {plan === "continuous" && (
                  <p className="contact-note">
                    Nothing is charged here. We'll agree the scope with you first. <a className="link" href="/continuous">What's included</a>
                  </p>
                )}
              </div>
              <div className="contact-wide">
                <Field label="Tell us about it" name="message" problem={problems.message}>
                  <textarea {...input("message")} maxLength={5000} rows={6} required />
                </Field>
              </div>
            </div>
          </section>

          <div className="contact-demo-toggle">
            <div className="contact-demo-toggle-copy">
              <div>
                <h2>Show us your taste</h2>

                <p>
                  Build a quick demo to help us understand the look you're going for.
                  It's sent along with your message.
                </p>
              </div>
            </div>

            <label className="contact-switch">
              <input
                type="checkbox"
                checked={includeDemo}
                onChange={(event) => {
                  setIncludeDemo(event.target.checked);
                }}
                aria-label="Create a demo website"
              />

              <span className="contact-switch-track" />
            </label>
          </div>

          {includeDemo && (
            <section className="contact-builder">
              <div className="contact-builder-header">
                <h3>Bring your vision to life.</h3>
                <p>Try styles and colors. Your choices are included with your message.</p>
              </div>

              <div className="contact-builder-section">
                <div className="contact-builder-label">
                  <h4>Choose a style</h4>
                </div>

                <div className="contact-style-grid">
                  {STYLES.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      className={`contact-style-option ${
                        style === item.id ? "selected" : ""
                      }`}
                      onClick={() => setStyle(item.id)}
                      aria-pressed={style === item.id}
                    >
                      <div
                        className={`contact-style-thumbnail ${item.id}`}
                      >
                        <div className="thumb-nav">
                          <span />
                          <span />
                        </div>

                        <div className="thumb-heading" />
                        <div className="thumb-subheading" />
                        <div className="thumb-button" />
                      </div>

                      <strong>{item.name}</strong>
                      <small>{item.description}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="contact-builder-section">
                <div className="contact-builder-label">
                  <h4>Pick your accent color</h4>
                </div>

                <div className="contact-color-options">
                  {COLORS.map((item) => (
                    <button
                      type="button"
                      key={item}
                      className={`contact-color-swatch ${
                        color.toLowerCase() === item.toLowerCase()
                          ? "selected"
                          : ""
                      }`}
                      style={{ "--swatch": item }}
                      onClick={() => {
                        setColor(item);
                        setCustomColor(false);
                      }}
                      aria-label={`Choose color ${item}`}
                      aria-pressed={
                        color.toLowerCase() === item.toLowerCase()
                      }
                    />
                  ))}

                  <button
                    type="button"
                    className={`contact-custom-color-btn ${
                      customColor ? "active" : ""
                    }`}
                    aria-expanded={customColor}
                    onClick={() => setCustomColor(!customColor)}
                  >
                    Custom
                  </button>
                </div>

                {customColor && (
                  <div className="contact-custom-color-panel">
                    <label htmlFor="contact-color-picker">
                      Choose your own color
                    </label>

                    <div className="contact-custom-color-controls">
                      <input
                        id="contact-color-picker"
                        type="color"
                        value={color}
                        onChange={(event) => {
                          setColor(event.target.value);
                        }}
                      />

                      <input
                        type="text"
                        value={color.toUpperCase()}
                        onChange={(event) => {
                          const value = event.target.value;

                          if (/^#[0-9a-fA-F]{6}$/.test(value)) {
                            setColor(value);
                          }
                        }}
                        aria-label="Hex color"
                      />
                    </div>

                    <p>
                      Use the color picker to select any shade you want.
                    </p>
                  </div>
                )}
              </div>

              <div className="contact-builder-section">
                <div className="contact-preview-heading">
                  <div className="contact-builder-label">
                    <h4>Your website preview</h4>
                  </div>

                  <div className="contact-preview-modes">
                    <button
                      type="button"
                      className={
                        previewMode === "desktop" ? "active" : ""
                      }
                      onClick={() => setPreviewMode("desktop")}
                      aria-pressed={previewMode === "desktop"}
                    >
                      Desktop
                    </button>

                    <button
                      type="button"
                      className={
                        previewMode === "mobile" ? "active" : ""
                      }
                      onClick={() => setPreviewMode("mobile")}
                      aria-pressed={previewMode === "mobile"}
                    >
                      Mobile
                    </button>
                  </div>
                </div>

                <div className="contact-preview-outer">
                  <div className="contact-browser-bar">
                    <div className="contact-browser-dots">
                      <i />
                      <i />
                      <i />
                    </div>

                    <div className="contact-browser-address">
                      yourbrand.com
                    </div>

                    <div className="contact-browser-spacer" />
                  </div>

                  <div className="contact-preview-stage">
                    <div
                      className={`contact-demo-site ${style} ${previewMode}`}
                      style={{ "--demo-accent": color }}
                    >
                      <div className="demo-site-nav">
                        <strong>
                          YOUR BRAND<span>.</span>
                        </strong>

                        <div className="demo-site-links">
                          <span>Home</span>
                          <span>About</span>
                          <span>Services</span>
                        </div>

                        <span className="demo-site-nav-cta">
                          Contact
                        </span>
                      </div>

                      <div className="demo-site-hero">
                        <span className="demo-site-eyebrow">
                          {content.eyebrow}
                        </span>

                        <p className="demo-site-heading">{content.heading}</p>

                        <p>{content.description}</p>

                        <span className="demo-site-button">
                          {content.button} <span>↗</span>
                        </span>
                      </div>

                      <div className="demo-site-bottom">
                        <div>
                          <span>01</span>
                          <strong>Creative thinking.</strong>
                          <p>Made for your next chapter.</p>
                        </div>

                        <div>
                          <span>02</span>
                          <strong>Better experiences.</strong>
                          <p>Designed with purpose.</p>
                        </div>

                        <div>
                          <span>03</span>
                          <strong>Real impact.</strong>
                          <p>Built to stand apart.</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <p className="contact-preview-disclaimer">
                  This is a visual concept, not a finished website.
                  Your selected style and color help us understand
                  your preferences.
                </p>
              </div>
            </section>
          )}

          <div className="contact-submit-area">
            {status === "error" && (
              <p className="contact-feedback" role="alert">{error}</p>
            )}
            <button type="submit" className="btn btn--solid btn--large" data-magnetic disabled={status === "sending"}>
              {status === "sending" ? "Sending…" : "Send message"}
              {status !== "sending" && <ArrowUpRight size={18} strokeWidth={1.75} aria-hidden="true" />}
            </button>
          </div>
        </form>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
