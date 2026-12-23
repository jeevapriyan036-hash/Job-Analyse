import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  FileSearch,
  Lock,
  Scale,
  Shield,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-white text-navy-900 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-white">
              <Shield className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-navy-900">JobShield</span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-navy-600 md:flex" aria-label="Landing navigation">
            <a href="#how-it-works" className="hover:text-navy-900">How It Works</a>
            <a href="#features" className="hover:text-navy-900">Features</a>
            <a href="#svm-model" className="hover:text-navy-900">SVM Model</a>
            <Link to="/about" className="hover:text-navy-900">About</Link>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <>
                <Link to="/dashboard" className="btn-secondary py-2">Dashboard</Link>
                <Link to="/analyze" className="btn-primary py-2">Start Analysis</Link>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-secondary py-2">Login</Link>
                <Link to="/register" className="btn-primary py-2">Register</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:flex lg:items-center lg:gap-12 lg:px-8 lg:py-24">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-navy-600 bg-navy-800 px-3.5 py-1 text-xs font-semibold text-navy-100">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Trained on the EMSCAD Recruitment Dataset · LinearSVC (Balanced)
            </div>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl leading-tight">
              Spot Fake Job Postings Before You Share Personal Details or Pay a Fee.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-navy-100 sm:text-lg">
              <strong className="text-white">JobShield</strong> combines a Support Vector Machine (TF-IDF + job
              metadata) with negation-aware scam indicator rules to help students, freshers, and job seekers evaluate
              suspicious recruitment ads transparently.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to={isAuthenticated ? '/analyze' : '/register'}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-bold text-navy-900 shadow-sm transition hover:bg-navy-50"
              >
                Start Analysis
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/about"
                className="inline-flex items-center gap-2 rounded-lg border border-navy-500 bg-navy-800/60 px-6 py-3 text-sm font-semibold text-white transition hover:bg-navy-800"
              >
                View Model Evaluation
              </Link>
            </div>
          </div>

          <div className="mt-12 lg:mt-0 lg:flex-1">
            <div className="rounded-2xl border border-navy-700 bg-navy-800/70 p-6 shadow-xl">
              <div className="flex items-center justify-between border-b border-navy-700 pb-4">
                <div>
                  <p className="text-xs uppercase tracking-wider text-navy-300">Sample Output Preview</p>
                  <p className="mt-1 text-base font-bold text-white">Risk Score Framework</p>
                </div>
                <span className="rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200">
                  Index · Not Probability
                </span>
              </div>
              <div className="mt-5 space-y-3 text-sm">
                <div className="flex items-center justify-between rounded-lg bg-navy-900/70 px-4 py-3">
                  <span className="flex items-center gap-2 font-medium text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" /> Low Risk
                  </span>
                  <span className="font-mono text-navy-100">0 – 34 / 100</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-navy-900/70 px-4 py-3">
                  <span className="flex items-center gap-2 font-medium text-amber-300">
                    <AlertTriangle className="h-4 w-4" /> Medium Risk
                  </span>
                  <span className="font-mono text-navy-100">35 – 64 / 100</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-navy-900/70 px-4 py-3">
                  <span className="flex items-center gap-2 font-medium text-red-300">
                    <AlertTriangle className="h-4 w-4" /> High Risk
                  </span>
                  <span className="font-mono text-navy-100">65 – 100 / 100</span>
                </div>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-navy-200">
                No fake confidence percentages are shown because standard LinearSVC outputs uncalibrated margin
                scores. When the ML model and indicator rules disagree, JobShield explicitly alerts you.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-slatebg py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold text-navy-900 sm:text-3xl">How It Works</h2>
            <p className="mt-3 text-sm text-navy-600 sm:text-base">
              Three transparent steps from pasting a job posting to getting an explainable risk assessment.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Submit Job Details',
                desc: 'Paste the job title, description (required), plus optional company profile, qualifications, salary range, experience, location, and application method.',
                icon: FileSearch,
              },
              {
                step: '02',
                title: 'Dual SVM + Rule Analysis',
                desc: 'Shared HTML-stripping and TF-IDF preprocessing feeds our balanced LinearSVC model while 7 negation-aware rules screen for explicit scam tactics.',
                icon: Scale,
              },
              {
                step: '03',
                title: 'Explainable Result & Advice',
                desc: 'Receive a Genuine Job or Suspicious Job classification, a 0–100 heuristic risk score, triggered red flags, disagreement alerts, and employer verification steps.',
                icon: ShieldCheck,
              },
            ].map(({ step, title, desc, icon: Icon }) => (
              <div key={step} className="card p-6">
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-navy-50 text-navy-800">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-2xl font-bold text-navy-200">{step}</span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-navy-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-navy-600">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold text-navy-900 sm:text-3xl">Built for Clarity and Safety</h2>
            <p className="mt-3 text-sm text-navy-600 sm:text-base">
              Designed for real-world screening without black-box claims or misleading accuracy numbers.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                title: '7 Fraud Indicator Checks',
                desc: 'Flags upfront fee requests, OTP/bank/ID requests, unrealistic earnings, missing company info, vague duties, personal emails/WhatsApp, and urgency tactics.',
                icon: AlertTriangle,
              },
              {
                title: 'Negation-Aware Screening',
                desc: 'Avoids false alarms on legitimate anti-scam disclaimers such as "we never charge a fee" or "we do not ask for OTPs".',
                icon: CheckCircle2,
              },
              {
                title: 'Disagreement Warnings',
                desc: 'Explicitly tells you whenever the SVM model prediction conflicts with the rule-based scam indicators so you can verify with extra care.',
                icon: Sparkles,
              },
              {
                title: 'Class-Imbalance Handling',
                desc: 'Uses deduplication prior to splitting, stratified 80/20 sampling, and balanced class weights because fewer than 5% of EMSCAD postings are fraudulent.',
                icon: Database,
              },
              {
                title: 'Private Analysis History',
                desc: 'Save, inspect, filter, and delete your past job analyses. Users can strictly access only their own records.',
                icon: FileSearch,
              },
              {
                title: 'Secure Authentication',
                desc: 'bcrypt password hashing, expiring JWT tokens, and server-side logout revocation so logged-out tokens stop working immediately.',
                icon: Lock,
              },
            ].map(({ title, desc, icon: Icon }) => (
              <div key={title} className="rounded-xl border border-gray-200 bg-slatebg/60 p-6">
                <Icon className="h-5 w-5 text-navy-800" />
                <h3 className="mt-3 text-base font-bold text-navy-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-navy-600">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SVM Explanation */}
      <section id="svm-model" className="bg-slatebg py-20 border-t border-gray-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-navy-600">Machine Learning Core</p>
              <h2 className="mt-2 text-2xl font-bold text-navy-900 sm:text-3xl">
                Why Support Vector Machine (LinearSVC)?
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-navy-700 sm:text-base">
                Job postings converted with TF-IDF produce tens of thousands of sparse word and n-gram features across
                the title, company profile, description, and requirements. <strong>LinearSVC</strong> excels in
                high-dimensional sparse text classification by finding the maximum-margin hyperplane separating genuine
                and fraudulent advertisements.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-navy-700 sm:text-base">
                By enabling <code className="rounded bg-navy-100 px-1.5 py-0.5 text-xs font-semibold text-navy-900">class_weight=&quot;balanced&quot;</code>,
                the model penalizes missed fraudulent postings far more heavily than a naive majority baseline, which
                otherwise achieves ~95% accuracy while catching <strong>0%</strong> of scams.
              </p>
              <Link to="/about" className="btn-primary mt-6">
                Explore Full Evaluation &amp; Confusion Matrix
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="card p-6 space-y-4">
              <h3 className="text-base font-bold text-navy-900">Feature Pipeline (Shared Across Train &amp; Predict)</h3>
              <ul className="space-y-3 text-sm text-navy-700">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />
                  <span><strong>HTML Stripping &amp; Missing Values:</strong> Removes HTML tags, decodes entities, and normalizes whitespace consistently.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />
                  <span><strong>4 Separate TF-IDF Vectorizers:</strong> Unigrams + bigrams for <em>title</em>, <em>company profile</em>, <em>description</em>, and <em>requirements</em>.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />
                  <span><strong>Availability Flags:</strong> Binary indicators for <code>salary_available</code> and <code>profile_available</code>.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />
                  <span><strong>One-Hot Metadata:</strong> Encodes <code>employment_type</code> and <code>required_experience</code> (unknown values safely ignored).</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto bg-navy-950 text-navy-200 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-white">
            <Shield className="h-5 w-5" />
            <span className="font-bold">JobShield</span>
            <span className="text-xs text-navy-300">— Intelligent Fake Job Recruitment Detection</span>
          </div>
          <p className="text-xs text-navy-300 text-center sm:text-right">
            Advisory tool only — always verify employers independently. EMSCAD dataset credit: University of the Aegean.
          </p>
        </div>
      </footer>
    </div>
  );
}
