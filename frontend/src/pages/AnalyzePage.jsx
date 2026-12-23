import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, FileSearch, Sparkles } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { api } from '../services/api';

const INITIAL_FORM = {
  title: '',
  company_name: '',
  company_profile: '',
  description: '',
  qualifications: '',
  salary_range: '',
  employment_type: '',
  experience: '',
  location: '',
  application_method: '',
};

const SAMPLE_GENUINE = {
  title: 'Junior Software Engineer',
  company_name: 'Northstar Cloud Systems',
  company_profile:
    'Northstar Cloud Systems is an enterprise SaaS company founded in 2016 with offices in Bengaluru and Austin, building developer observability tools used by over 400 engineering teams.',
  description:
    'We are looking for a Junior Software Engineer to collaborate with backend and frontend teams to design, implement, and test REST APIs and dashboard components. You will participate in code reviews, write automated unit tests, maintain technical documentation, and troubleshoot production issues. Note: We never charge a fee at any stage of recruitment and do not ask for OTP or bank details during interviews.',
  qualifications:
    "Bachelor's degree in Computer Science or equivalent. Experience with Python, JavaScript/React, SQL, and Git. Strong problem-solving and communication skills.",
  salary_range: '60000-75000',
  employment_type: 'Full-time',
  experience: 'Entry level',
  location: 'US, TX, Austin',
  application_method: 'Official careers portal (careers.northstarcloud.example)',
};

const SAMPLE_SUSPICIOUS = {
  title: 'Work From Home Data Entry Clerk - Immediate Joining',
  company_name: '',
  company_profile: '',
  description:
    'Urgently hiring! Limited slots remaining. Earn $500 per day with no skills needed and no interview required. Instant selection guaranteed! Send a refundable security deposit of $50 registration fee and share your OTP and bank account details to activate your payout wallet. Contact us only on WhatsApp or Telegram at urgent.hiring2026@gmail.com.',
  qualifications: 'No experience required. Smartphone only.',
  salary_range: '',
  employment_type: 'Part-time',
  experience: 'Not Applicable',
  location: 'Remote',
  application_method: 'WhatsApp / Gmail only (urgent.hiring2026@gmail.com)',
};

export default function AnalyzePage() {
  const navigate = useNavigate();
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  function updateField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setFieldErrors({});

    const nextErrors = {};
    if (!form.title.trim()) nextErrors.title = 'Job title is required.';
    if (!form.description.trim()) nextErrors.description = 'Job description is required.';
    if (Object.keys(nextErrors).length) {
      setFieldErrors(nextErrors);
      setError('Please complete the required fields marked with *.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await api.predict(form);
      navigate(`/result/${result.id}`, { state: { result } });
    } catch (err) {
      setError(err.message || 'Analysis failed. Please try again.');
      if (err.data?.fields) setFieldErrors(err.data.fields);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppLayout
      title="Analyze Job Posting"
      subtitle="Submit job details for combined LinearSVC and rule-based fraud screening"
    >
      <div className="mx-auto max-w-4xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-200 bg-navy-50 px-4 py-3">
          <div className="flex items-center gap-2 text-sm text-navy-800">
            <Sparkles className="h-4 w-4 text-navy-700" />
            <span>Try an example posting to see how JobShield evaluates genuine vs. suspicious ads:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setForm(SAMPLE_GENUINE)}
              className="btn-secondary py-1.5 text-xs"
            >
              Load Genuine Example
            </button>
            <button
              type="button"
              onClick={() => setForm(SAMPLE_SUSPICIOUS)}
              className="btn-secondary py-1.5 text-xs"
            >
              Load Suspicious Example
            </button>
            <button
              type="button"
              onClick={() => {
                setForm(INITIAL_FORM);
                setError('');
                setFieldErrors({});
              }}
              className="btn-secondary py-1.5 text-xs"
            >
              Clear
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="card p-6 sm:p-8 space-y-6">
          {error && (
            <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="title" className="form-label">
                Job Title <span className="text-red-600">*</span>
              </label>
              <input
                id="title"
                type="text"
                required
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="e.g. Junior Software Engineer"
                className="form-input"
              />
              {fieldErrors.title && <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>}
            </div>

            <div>
              <label htmlFor="company_name" className="form-label">Company Name</label>
              <input
                id="company_name"
                type="text"
                value={form.company_name}
                onChange={(e) => updateField('company_name', e.target.value)}
                placeholder="e.g. Acme Technologies"
                className="form-input"
              />
            </div>
          </div>

          <div>
            <label htmlFor="company_profile" className="form-label">Company Profile</label>
            <textarea
              id="company_profile"
              rows={3}
              value={form.company_profile}
              onChange={(e) => updateField('company_profile', e.target.value)}
              placeholder="About the company, products, history, or official website..."
              className="form-input"
            />
          </div>

          <div>
            <label htmlFor="description" className="form-label">
              Job Description <span className="text-red-600">*</span>
            </label>
            <textarea
              id="description"
              rows={6}
              required
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Paste the full job description, responsibilities, and instructions..."
              className="form-input"
            />
            {fieldErrors.description && <p className="mt-1 text-xs text-red-600">{fieldErrors.description}</p>}
          </div>

          <div>
            <label htmlFor="qualifications" className="form-label">Qualifications / Requirements</label>
            <textarea
              id="qualifications"
              rows={3}
              value={form.qualifications}
              onChange={(e) => updateField('qualifications', e.target.value)}
              placeholder="Required degree, technical skills, certifications..."
              className="form-input"
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="salary_range" className="form-label">Salary Range</label>
              <input
                id="salary_range"
                type="text"
                value={form.salary_range}
                onChange={(e) => updateField('salary_range', e.target.value)}
                placeholder="e.g. 50000-70000"
                className="form-input"
              />
            </div>

            <div>
              <label htmlFor="employment_type" className="form-label">Employment Type</label>
              <select
                id="employment_type"
                value={form.employment_type}
                onChange={(e) => updateField('employment_type', e.target.value)}
                className="form-input"
              >
                <option value="">Select type (optional)</option>
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Contract">Contract</option>
                <option value="Temporary">Temporary</option>
                <option value="Internship">Internship</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label htmlFor="experience" className="form-label">Required Experience</label>
              <select
                id="experience"
                value={form.experience}
                onChange={(e) => updateField('experience', e.target.value)}
                className="form-input"
              >
                <option value="">Select level (optional)</option>
                <option value="Internship">Internship</option>
                <option value="Entry level">Entry level</option>
                <option value="Associate">Associate</option>
                <option value="Mid-Senior level">Mid-Senior level</option>
                <option value="Director">Director</option>
                <option value="Executive">Executive</option>
                <option value="Not Applicable">Not Applicable</option>
              </select>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="location" className="form-label">Location</label>
              <input
                id="location"
                type="text"
                value={form.location}
                onChange={(e) => updateField('location', e.target.value)}
                placeholder="e.g. Bengaluru, India / Remote"
                className="form-input"
              />
            </div>

            <div>
              <label htmlFor="application_method" className="form-label">Application Method</label>
              <input
                id="application_method"
                type="text"
                value={form.application_method}
                onChange={(e) => updateField('application_method', e.target.value)}
                placeholder="e.g. Official portal, email, WhatsApp..."
                className="form-input"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-200 pt-5">
            <p className="text-xs text-navy-500">
              HTML tags are automatically stripped before prediction. Your analysis is saved to your private history.
            </p>
            <button type="submit" disabled={submitting} className="btn-primary px-6 py-3">
              <FileSearch className="h-4 w-4" />
              {submitting ? 'Analyzing Posting...' : 'Run JobShield Analysis'}
            </button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}
