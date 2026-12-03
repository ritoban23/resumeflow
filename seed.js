/* Sample starter data (fictional). Loaded only the first time the app runs in a browser;
   after that, the browser's saved copy is used.

   To start with your own data: create `seed.personal.js` next to this file. It is loaded
   after this one, is listed in .gitignore, and may simply set `window.SEED` to your own
   { master, versions, patches } (same shape as below). Or skip it and type everything into
   the "Master content" page. */
(() => {
  const bl = (prefix, texts) => texts.map((text, i) => ({ id: `${prefix}-b${i + 1}`, text }));

  const master = {
    profile: {
      name: 'Alex Morgan',
      contacts: [
        { label: 'alex@example.com', url: 'mailto:alex@example.com' },
        { label: '+1 555 010 0199', url: 'tel:+15550100199' },
        { label: 'GitHub', url: 'https://github.com/example' },
        { label: 'LinkedIn', url: 'https://www.linkedin.com/in/example/' },
        { label: 'alexmorgan.dev', url: 'https://example.com/' },
      ],
    },
    sections: {
      experience: [
        { id: 'exp-northwind', org: 'Northwind Labs', role: 'Senior Software Engineer', start: '03/2023', end: 'Present', location: 'Remote', url: '',
          bullets: bl('exp-northwind', [
            'Led the redesign of the analytics platform, replacing a slow reporting job with an incremental pipeline and cutting report load time by 60%.',
            'Built a multi-tenant API layer with per-customer data isolation and role-based access, now serving 40+ customers.',
            'Mentored four engineers and introduced lightweight design reviews that reduced rework on large changes.',
          ]) },
        { id: 'exp-contoso', org: 'Contoso', role: 'Software Engineer', start: '06/2020', end: '02/2023', location: 'Austin, USA', url: '',
          bullets: bl('exp-contoso', [
            'Built internal tools used by 300+ staff, from intake forms to approval workflows.',
            'Migrated a legacy monolith to typed services, halving the time to ship a typical change.',
          ]) },
        { id: 'exp-oss', org: 'Open Source', role: 'Contributor', start: '2021', end: 'Present', location: 'Remote', url: 'https://github.com/example',
          bullets: bl('exp-oss', [
            'Fixed bugs and added features in popular web frameworks and developer tools, with 30+ merged pull requests.',
          ]) },
        { id: 'exp-freelance', org: 'Freelance', role: 'Web Developer', start: '2018', end: '2020', location: 'Remote', url: '',
          bullets: bl('exp-freelance', [
            'Delivered marketing sites and small web apps for local businesses.',
          ]) },
      ],
      projects: [
        { id: 'prj-tracker', title: 'Habit Tracker', tech: 'TypeScript, React, Node.js, PostgreSQL', url: 'https://example.com/habit-tracker',
          bullets: bl('prj-tracker', [
            'Built a full-stack habit tracking app with streaks, reminders and weekly summaries.',
            'Added offline support and background sync so entries are never lost on a weak connection.',
          ]) },
        { id: 'prj-docs', title: 'Docs Search', tech: 'Python, FastAPI, SQLite', url: '',
          bullets: bl('prj-docs', [
            'Wrote a small search service that indexes Markdown docs and answers queries in under 50 ms.',
          ]) },
      ],
      education: [
        { id: 'edu-state', school: 'State University', degree: 'B.S. in Computer Science', start: '2016', end: '2020' },
      ],
      skills: [
        { id: 'sk-lang', label: 'Languages', text: 'TypeScript, Python, SQL, Go' },
        { id: 'sk-web', label: 'Web', text: 'React, Next.js, Node.js, REST and GraphQL APIs' },
        { id: 'sk-infra', label: 'Infrastructure', text: 'Docker, GitHub Actions, AWS, Linux' },
        { id: 'sk-data', label: 'Databases', text: 'PostgreSQL, MySQL, Redis' },
      ],
      achievements: [
        { id: 'ach-hack', title: 'City Hackathon', org: 'Example Org', desc: 'First place for an accessibility-focused transit app.' },
        { id: 'ach-cert', title: 'Cloud Practitioner', org: 'Example Cloud', desc: 'Foundational cloud certification.' },
      ],
      publications: [
        { id: 'pub-blog', title: 'Shipping small changes safely', venue: 'Personal blog', url: 'https://example.com/blog',
          desc: 'A short essay on how small, reversible changes make teams faster.' },
      ],
      extracurricular: [
        { id: 'ext-chess', title: 'University Chess Club', desc: 'Organised weekly meetups and a campus tournament.' },
      ],
      volunteering: [
        { id: 'vol-code', org: 'Code for Community', start: '2021', end: '2023',
          bullets: bl('vol-code', ['Taught introductory programming to local students on weekends.']) },
      ],
    },
  };

  const order = ['experience', 'projects', 'education', 'skills', 'achievements', 'publications', 'extracurricular', 'volunteering'];

  const full = { id: 'v-full', name: 'Full resume', role: 'Everything', paper: 'A4', size: 'standard',
    order, hiddenSections: [], hidden: {}, ov: {}, updatedAt: Date.now() };

  // A tighter one-page version: fewer jobs, no side sections.
  const hidden = {};
  ['exp-freelance', 'prj-docs', 'ach-cert'].forEach((id) => { hidden[id] = true; });
  const backend = { id: 'v-backend', name: 'Backend role (1 page)', role: 'Backend / platform engineering', paper: 'A4', size: 'compact',
    order: ['experience', 'projects', 'skills', 'education', 'achievements', 'publications', 'extracurricular', 'volunteering'],
    hiddenSections: ['publications', 'extracurricular', 'volunteering'], hidden,
    ov: {
      'exp-northwind-b3|text': 'Mentored four engineers and introduced design reviews for large changes.',
    },
    itemOrder: { skills: ['sk-infra', 'sk-data', 'sk-lang', 'sk-web'] },
    bulletOrder: { 'exp-northwind': ['exp-northwind-b2', 'exp-northwind-b1', 'exp-northwind-b3'] },
    updatedAt: Date.now() - 60000 };

  // One-time content patches (see applyPatches in app.js). Left empty in the sample.
  window.SEED = { master, versions: [full, backend], patches: [] };
})();
