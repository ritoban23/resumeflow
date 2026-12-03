(() => {
  'use strict';

  /* ================= Constants ================= */
  const KEY = 'resumeflow:v2'; // unchanged on purpose: existing saved data keeps loading
  const MX = 38, MY = 34;      // page margins in px (about 10mm, measured from your PDF)
  const PAPERS = { A4: { w: 794, h: 1122, css: 'A4' }, Letter: { w: 816, h: 1056, css: 'letter' } };
  // Metrics measured from a typical exported resume PDF: 10pt (13.33px) text, line pitch about 1.12.
  const SIZES = {
    compact: { label: 'Compact', fs: 12.4, lh: 1.1, gap: 5, sec: 4 },
    standard: { label: 'Standard', fs: 13.33, lh: 1.12, gap: 7, sec: 5 },
    roomy: { label: 'Roomy', fs: 14.2, lh: 1.22, gap: 9, sec: 8 },
  };
  const RTEMPLATES = [
    { id: 'classic', name: 'Classic', note: 'Centered name, navy section rules' },
    { id: 'simple', name: 'Simple', note: 'Black and white, serif text' },
    { id: 'modern', name: 'Modern', note: 'Left-aligned header, teal headings' },
  ];
  const tplId = (v) => (RTEMPLATES.some((t) => t.id === v.template) ? v.template : 'classic');
  const ID_RE = /^[\w-]{1,60}$/;
  const join = (...p) => p.filter(Boolean).join(' · ');
  const SCHEMA = {
    experience: { title: 'Experience', noun: 'position', bullets: true,
      fields: [['org', 'Organization'], ['role', 'Role'], ['start', 'Start'], ['end', 'End'], ['location', 'Location'], ['url', 'Link (optional)']],
      label: (i) => join(i.org, i.role) },
    projects: { title: 'Personal Projects', noun: 'project', bullets: true,
      fields: [['title', 'Title'], ['tech', 'Tech stack'], ['url', 'Link (optional)']],
      label: (i) => i.title },
    education: { title: 'Education', noun: 'school',
      fields: [['school', 'School'], ['degree', 'Degree'], ['start', 'Start'], ['end', 'End']],
      label: (i) => join(i.school, i.degree) },
    skills: { title: 'Skills', noun: 'skill group',
      fields: [['label', 'Group name'], ['text', 'Skills', 'area']],
      label: (i) => i.label },
    achievements: { title: 'Achievements', noun: 'achievement',
      fields: [['title', 'Title'], ['org', 'Organization'], ['desc', 'Description', 'area']],
      label: (i) => join(i.title, i.org) },
    publications: { title: 'Publications', noun: 'publication',
      fields: [['title', 'Title'], ['venue', 'Venue'], ['url', 'Link (optional)'], ['desc', 'Description', 'area']],
      label: (i) => join(i.title, i.venue) },
    extracurricular: { title: 'Extracurricular', noun: 'activity',
      fields: [['title', 'Title'], ['desc', 'Description', 'area']],
      label: (i) => i.title },
    volunteering: { title: 'Volunteering', noun: 'role', bullets: true,
      fields: [['org', 'Organization'], ['start', 'Start'], ['end', 'End']],
      label: (i) => i.org },
  };
  const KEYS = Object.keys(SCHEMA);
  const LTEMPLATES = [{ id: 'classic-left', name: 'Classic Left' }, { id: 'classic-split', name: 'Classic Split' }];
  const LFIELDS = ['senderName', 'senderLines', 'date', 'recipient', 'subject', 'salutation', 'body', 'closing', 'signature'];
  // Generic application stages. Rename or add your own here.
  const STATUSES = [
    { id: 'wishlist', label: 'Wishlist' }, { id: 'applied', label: 'Applied' }, { id: 'interview', label: 'Interview' },
    { id: 'offer', label: 'Offer' }, { id: 'rejected', label: 'Rejected' },
  ];

  /* ================= Helpers ================= */
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => 'id' + (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
    : Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'resume';
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const ICON = '<svg class="ext" viewBox="0 0 12 12" width="9" height="9" aria-hidden="true"><path d="M5 2H2.5a.5.5 0 0 0-.5.5v7a.5.5 0 0 0 .5.5h7a.5.5 0 0 0 .5-.5V7M7 2h3v3M10 2 5.5 6.5" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>';
  const DOTS = '<svg viewBox="0 0 10 16" width="10" height="16" aria-hidden="true" fill="currentColor"><circle cx="2.5" cy="3" r="1.4"/><circle cx="7.5" cy="3" r="1.4"/><circle cx="2.5" cy="8" r="1.4"/><circle cx="7.5" cy="8" r="1.4"/><circle cx="2.5" cy="13" r="1.4"/><circle cx="7.5" cy="13" r="1.4"/></svg>';
  const GRIP = `<span class="grip" role="button" tabindex="0" title="Drag to reorder" aria-label="Reorder: drag, or press the up and down arrow keys">${DOTS}</span>`;
  const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
  const longDate = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  function ago(ts) {
    const m = Math.floor((Date.now() - ts) / 60000);
    if (m < 1) return 'just now';
    const p = (n, u) => `${n} ${u}${n > 1 ? 's' : ''} ago`;
    if (m < 60) return p(m, 'minute');
    const h = Math.floor(m / 60); if (h < 24) return p(h, 'hour');
    const d = Math.floor(h / 24); if (d < 30) return p(d, 'day');
    const mo = Math.floor(d / 30); return mo < 12 ? p(mo, 'month') : p(Math.floor(mo / 12), 'year');
  }
  /* Only these URL types are ever linked (blocks javascript:/data: from imported files). */
  function safeUrl(u) {
    u = String(u || '').trim(); if (!u) return '';
    try { return ['http:', 'https:', 'mailto:', 'tel:'].includes(new URL(u).protocol) ? u : ''; } catch { return ''; }
  }
  const hostOf = (u) => { try { return new URL(safeUrl(u)).hostname.replace(/^www\./, ''); } catch { return ''; } };
  /* Items in `ids` order first, anything not listed after them in original order. */
  function orderedBy(list, ids) {
    if (!ids || !ids.length) return list;
    const map = new Map(list.map((x) => [x.id, x])); const out = [];
    ids.forEach((id) => { if (map.has(id)) { out.push(map.get(id)); map.delete(id); } });
    map.forEach((x) => out.push(x));
    return out;
  }

  /* ================= Normalisation (storage, seed, imports) ================= */
  const str = (v, max = 4000) => (typeof v === 'string' ? v.slice(0, max) : '');
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const arr = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
  const idList = (v) => arr(v, 300).filter((x) => typeof x === 'string' && ID_RE.test(x));
  function uniq(id, seen) {
    const ok = typeof id === 'string' && ID_RE.test(id) && !seen.has(id);
    const x = ok ? id : uid(); seen.add(x); return x;
  }
  function fullOrder(list) {
    const o = [...new Set(arr(list, 20).filter((k) => KEYS.includes(k)))];
    KEYS.forEach((k) => { if (!o.includes(k)) o.push(k); });
    return o;
  }
  function normMaster(m) {
    m = obj(m); const seen = new Set(); const secs = obj(m.sections); const out = { profile: {}, sections: {}, order: fullOrder(m.order) };
    const p = obj(m.profile);
    out.profile.name = str(p.name, 120);
    out.profile.contacts = arr(p.contacts, 12).map((c) => ({ label: str(obj(c).label, 120), url: str(obj(c).url, 500) }));
    KEYS.forEach((k) => {
      out.sections[k] = arr(secs[k], 100).map((raw) => {
        raw = obj(raw); const it = { id: uniq(raw.id, seen) };
        SCHEMA[k].fields.forEach(([f]) => { it[f] = str(raw[f], f === 'url' ? 500 : 4000); });
        if (SCHEMA[k].bullets) it.bullets = arr(raw.bullets, 40).map((b) => ({ id: uniq(obj(b).id, seen), text: str(obj(b).text) }));
        return it;
      });
    });
    return out;
  }
  function normVersion(v, seen) {
    v = obj(v);
    const hidden = Object.create(null); const ov = Object.create(null);
    const itemOrder = Object.create(null); const bulletOrder = Object.create(null);
    Object.entries(obj(v.hidden)).slice(0, 5000).forEach(([k, val]) => { if (val === true && ID_RE.test(k)) hidden[k] = true; });
    Object.entries(obj(v.ov)).slice(0, 5000).forEach(([k, val]) => { if (typeof val === 'string') ov[k] = val.slice(0, 4000); });
    Object.entries(obj(v.itemOrder)).slice(0, 50).forEach(([k, ids]) => { if (KEYS.includes(k)) itemOrder[k] = idList(ids); });
    Object.entries(obj(v.bulletOrder)).slice(0, 2000).forEach(([k, ids]) => { if (ID_RE.test(k)) bulletOrder[k] = idList(ids); });
    return {
      id: uniq(v.id, seen), name: str(v.name, 80).trim() || 'Untitled version', role: str(v.role, 120),
      template: tplId(v), paper: PAPERS[v.paper] ? v.paper : 'A4', size: SIZES[v.size] ? v.size : 'standard',
      order: fullOrder(v.order), hiddenSections: arr(v.hiddenSections, 20).filter((k) => KEYS.includes(k)),
      hidden, ov, itemOrder, bulletOrder, updatedAt: Number(v.updatedAt) || Date.now(),
    };
  }
  function normLetter(l, seen) {
    l = obj(l);
    const out = { id: uniq(l.id, seen), name: str(l.name, 80).trim() || 'Untitled letter',
      template: LTEMPLATES.some((t) => t.id === l.template) ? l.template : 'classic-left',
      paper: PAPERS[l.paper] ? l.paper : 'A4', updatedAt: Number(l.updatedAt) || Date.now() };
    LFIELDS.forEach((f) => { out[f] = str(l[f], 8000); });
    return out;
  }
  function normJob(j, seen) {
    j = obj(j);
    return { id: uniq(j.id, seen), company: str(j.company, 100), role: str(j.role, 120),
      status: STATUSES.some((s) => s.id === j.status) ? j.status : 'wishlist',
      date: /^\d{4}-\d{2}-\d{2}$/.test(j.date || '') ? j.date : '', url: str(j.url, 500),
      versionId: ID_RE.test(j.versionId || '') ? j.versionId : '', letterId: ID_RE.test(j.letterId || '') ? j.letterId : '',
      notes: str(j.notes, 4000), updatedAt: Number(j.updatedAt) || Date.now() };
  }
  function normState(s) {
    s = obj(s);
    return {
      master: normMaster(s.master),
      versions: (() => { const seen = new Set(); return arr(s.versions, 100).map((v) => normVersion(v, seen)); })(),
      letters: (() => { const seen = new Set(); return arr(s.letters, 100).map((l) => normLetter(l, seen)); })(),
      jobs: (() => { const seen = new Set(); return arr(s.jobs, 500).map((j) => normJob(j, seen)); })(),
      applied: idList(s.applied),
    };
  }
  /* One-time content patches shipped in seed.js. Each runs once per browser (recorded in `applied`),
     so a version you delete later is never brought back. New master items start hidden in every
     existing version; the patch's own versions decide what they show. */
  function applyPatches(s) {
    const patches = Array.isArray(window.SEED.patches) ? window.SEED.patches : [];
    let changed = false;
    patches.forEach((p) => {
      if (!p || typeof p.id !== 'string' || !ID_RE.test(p.id) || s.applied.includes(p.id)) return;
      const present = new Set();
      KEYS.forEach((k) => s.master.sections[k].forEach((it) => { present.add(it.id); (it.bullets || []).forEach((b) => present.add(b.id)); }));
      const add = normMaster({ sections: obj(obj(p.master).sections) }).sections;
      KEYS.forEach((k) => add[k].forEach((it) => {
        if (present.has(it.id)) return;
        s.master.sections[k].push(it); present.add(it.id);
        const ids = [it.id, ...(it.bullets || []).map((b) => b.id)];
        ids.forEach((id) => present.add(id));
        s.versions.forEach((v) => ids.forEach((id) => { v.hidden[id] = true; }));
      }));
      const vseen = new Set(s.versions.map((x) => x.id));
      arr(p.versions, 20).forEach((v) => {
        if (!ID_RE.test(obj(v).id || '') || vseen.has(v.id)) return;
        s.versions.push(normVersion(clone(v), vseen));
      });
      s.applied.push(p.id); changed = true;
    });
    return changed;
  }

  /* ================= Storage ================= */
  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch { /* unavailable */ }
    if (raw) {
      try { return normState(JSON.parse(raw)); } catch {
        try { localStorage.setItem(KEY + ':corrupt', raw); } catch { /* ignore */ }
      }
    }
    return normState(clone({ master: window.SEED.master, versions: window.SEED.versions }));
  }
  let state = load();
  if (applyPatches(state)) save();
  function save() {
    let ok = true;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { ok = false; }
    const w = $('#save-warn'); if (w) w.hidden = ok;
  }
  const getV = (id) => state.versions.find((v) => v.id === id);
  const getL = (id) => state.letters.find((l) => l.id === id);
  const touch = (x) => { if (x) x.updatedAt = Date.now(); save(); };
  function findItem(id) {
    for (const k of KEYS) { const it = state.master.sections[k].find((x) => x.id === id); if (it) return it; }
    return null;
  }
  function findBullet(id) {
    for (const k of KEYS) for (const it of state.master.sections[k]) {
      const b = (it.bullets || []).find((x) => x.id === id); if (b) return b;
    }
    return null;
  }

  /* ================= Resume rendering + pagination ================= */
  const dates = (i) => [i.start, i.end].filter(Boolean).join(' – ');
  const right = (...p) => p.filter(Boolean).join(' | ');
  const ul = (bs) => (bs && bs.length ? `<ul>${bs.map((b) => `<li>${esc(b.text)}</li>`).join('')}</ul>` : '');
  /* Thumbnails render links as plain spans: nested <a> tags are invalid and broke clicking before. */
  function wrapLink(url, inner, links) {
    const u = safeUrl(url); if (!u) return inner;
    return links ? `<a href="${esc(u)}" target="_blank" rel="noopener">${inner}${ICON}</a>` : `<span>${inner}${ICON}</span>`;
  }
  const row = (l, r) => `<div class="row"><div>${l}</div>${r ? `<div class="r">${esc(r)}</div>` : ''}</div>`;
  const RENDER = {
    experience: (i, k) => `${row(wrapLink(i.url, `<b>${esc(i.org)}${i.role ? ',' : ''}</b>`, k) + (i.role ? ` <i>${esc(i.role)}</i>` : ''), right(dates(i), i.location))}${ul(i.bullets)}`,
    projects: (i, k) => `<div>${wrapLink(i.url, `<b>${esc(i.title)}</b>`, k)}${i.tech ? `, <i>${esc(i.tech)}</i>` : ''}</div>${ul(i.bullets)}`,
    education: (i) => row(`<b>${esc(i.school)}${i.degree ? ',' : ''}</b>${i.degree ? ` <i>${esc(i.degree)}</i>` : ''}`, dates(i)),
    skills: (i) => `<div><b>${esc(i.label)}:</b> ${esc(i.text)}</div>`,
    achievements: (i) => `<div><b>${esc(i.title)}${i.org ? ',' : ''}</b>${i.org ? ` <i>${esc(i.org)}</i>` : ''}</div>${i.desc ? `<div>${esc(i.desc)}</div>` : ''}`,
    publications: (i, k) => `<div>${wrapLink(i.url, `<b>${esc(i.title)}</b>`, k)}${i.venue ? `, <i>${esc(i.venue)}</i>` : ''}</div>${i.desc ? `<div><i>${esc(i.desc)}</i></div>` : ''}`,
    extracurricular: (i) => `<div><b>${esc(i.title)}</b></div>${i.desc ? `<div>${esc(i.desc)}</div>` : ''}`,
    volunteering: (i) => `${row(`<b>${esc(i.org)}</b>`, dates(i))}${ul(i.bullets)}`,
  };
  function resolved(v) {
    return v.order.filter((k) => !v.hiddenSections.includes(k)).map((k) => ({
      key: k,
      items: orderedBy(state.master.sections[k], v.itemOrder[k]).filter((i) => !v.hidden[i.id]).map((i) => ({
        ...i,
        bullets: i.bullets ? orderedBy(i.bullets, v.bulletOrder[i.id]).filter((b) => !v.hidden[b.id])
          .map((b) => ({ ...b, text: v.ov[b.id + '|text'] ?? b.text })) : undefined,
      })),
    })).filter((s) => s.items.length);
  }
  const pageVars = (S) => `--fs:${S.fs}px;--lh:${S.lh};--gap:${S.gap}px;--sec:${S.sec}px`;

  function buildBlocks(v, links) {
    const M = state.master; const S = SIZES[v.size];
    const contacts = M.profile.contacts.map((c) => {
      const u = safeUrl(c.url); const t = esc(c.label);
      return u && links ? `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>` : `<span>${t}</span>`;
    });
    const blocks = [{ pad: 0, html: () => `<div class="b-head"><h1>${esc(M.profile.name)}</h1><div class="contact">${contacts.join('<i>|</i>')}</div></div>` }];
    resolved(v).forEach((s) => {
      blocks.push({ sec: true, keep: true, pad: 4, html: (first) => `<div class="b-sec${first ? ' first' : ''}"><h2>${SCHEMA[s.key].title}</h2></div>` });
      s.items.forEach((it) => blocks.push({ pad: S.gap, html: () => `<div class="b-ent">${RENDER[s.key](it, links)}</div>` }));
    });
    return blocks;
  }

  /* Measure every block at the real content width, then pack them into pages.
     Entries are never split, and a section heading always travels with its first entry,
     which is how most resume PDFs break. */
  function paginate(v, links) {
    const P = PAPERS[v.paper]; const S = SIZES[v.size];
    const blocks = buildBlocks(v, links);
    const avail = P.h - 2 * MY;
    const m = document.createElement('div');
    m.className = 'measure t-' + tplId(v);
    m.style.cssText = `position:absolute;left:-99999px;top:0;visibility:hidden;width:${P.w - 2 * MX}px;${pageVars(S)}`;
    m.innerHTML = blocks.map((b) => b.html(false)).join('');
    document.body.append(m);
    [...m.children].forEach((el, i) => {
      blocks[i].h = el.getBoundingClientRect().height;
      if (blocks[i].sec) blocks[i].gap = parseFloat(getComputedStyle(el).paddingTop) || 0;
    });
    m.remove();

    const pages = [[]]; let used = 0;
    for (let i = 0; i < blocks.length; i++) {
      const group = [blocks[i]];
      if (blocks[i].keep && blocks[i + 1]) { group.push(blocks[i + 1]); i++; }
      const height = (top) => group.reduce((s, b, idx) => s + b.h - (top && idx === 0 && b.sec ? b.gap : 0), 0);
      const lastPad = group[group.length - 1].pad || 0;
      if (used > 0 && used + height(false) - lastPad > avail + 0.5) { pages.push([]); used = 0; }
      const top = used === 0; const cur = pages[pages.length - 1];
      group.forEach((b, idx) => cur.push({ b, first: top && idx === 0 && !!b.sec }));
      used += height(top);
    }
    const pageEl = (pg) => `<div class="page t-${tplId(v)}" style="width:${P.w}px;height:${P.h}px;padding:${MY}px ${MX}px;${pageVars(S)}">${pg.map(({ b, first }) => b.html(first)).join('')}</div>`;
    return { pages: pages.map(pageEl), n: pages.length };
  }

  function fitThumbs() {
    $$('.thumb').forEach((th) => {
      const p = $('.page', th); if (!p) return;
      const d = PAPERS[th.dataset.paper] || PAPERS.A4; const sc = th.clientWidth / d.w;
      p.style.transform = `scale(${sc})`;
      th.style.height = Math.round(d.h * sc) + 'px';
    });
  }
  function fitPreview() {
    const wrap = $('.preview-wrap'); const sheets = wrap && $('.sheets', wrap); if (!sheets) return;
    const d = PAPERS[wrap.dataset.paper] || PAPERS.A4;
    const sc = Math.min(1, wrap.clientWidth / d.w);
    sheets.style.transform = `scale(${sc})`;
    wrap.style.height = Math.round(sheets.offsetHeight * sc) + 'px';
  }
  function setPagesLabel(text, warn) {
    const el = $('#pages'); if (el) { el.textContent = text; el.classList.toggle('over', !!warn); }
  }
  function updatePreview(v) {
    const wrap = $('.preview-wrap'); if (!wrap) return;
    const { pages, n } = paginate(v, false);
    wrap.dataset.paper = v.paper; wrap.innerHTML = `<div class="sheets">${pages.join('')}</div>`;
    fitPreview(); setPagesLabel(`${n} page${n > 1 ? 's' : ''}`);
  }

  /* ================= Cover letters ================= */
  function letterHTML(L) {
    const P = PAPERS[L.paper]; const lines = (s) => esc(s).split('\n').join('<br>');
    const paras = L.body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${lines(p)}</p>`).join('');
    return `<div class="page letter t-${L.template}" style="width:${P.w}px;height:${P.h}px;padding:64px 72px;--fs:13.33px;--lh:1.45">`
      + `<div class="l-sender"><b>${esc(L.senderName)}</b>${L.senderLines ? '<br>' + lines(L.senderLines) : ''}</div>`
      + (L.date ? `<div class="l-date">${esc(L.date)}</div>` : '')
      + (L.recipient ? `<div class="l-recipient">${lines(L.recipient)}</div>` : '')
      + (L.subject ? `<div class="l-subject">${esc(L.subject)}</div>` : '')
      + (L.salutation ? `<p>${esc(L.salutation)}</p>` : '') + paras
      + (L.closing ? `<p class="l-closing">${lines(L.closing)}</p>` : '')
      + (L.signature ? `<div class="l-sig">${esc(L.signature)}</div>` : '') + '</div>';
  }
  const SAMPLE_LETTER = { senderName: 'Alex Morgan', senderLines: '12 Sample Street\nSample City 10001\nalex@example.com\n+00 123 456 7890', date: '1 January 2027',
    recipient: 'Ms. Sam Lee\nHiring Manager\nExample Company Ltd.\n45 Company Street', subject: 'Application for Software Engineer', salutation: 'Dear Ms. Lee,',
    body: 'I am writing to apply for the Software Engineer position at Example Company Ltd. With several years of experience building reliable web products, I am confident I can contribute to your team.\n\nIn my previous role I led the redesign of an analytics platform, cutting report load time by 60%. I enjoy turning unclear problems into simple, dependable systems.\n\nI would welcome the chance to discuss how my background fits your needs. Thank you for your time and consideration.',
    closing: 'Sincerely,', signature: 'Alex Morgan', paper: 'A4' };
  function contactVal(prefix) {
    const c = state.master.profile.contacts.find((x) => String(x.url).startsWith(prefix));
    return c ? c.url.slice(prefix.length) : '';
  }
  function newLetter(template, name) {
    return normLetter({ name, template, paper: 'A4', senderName: state.master.profile.name,
      senderLines: [contactVal('mailto:'), contactVal('tel:')].filter(Boolean).join('\n'), date: longDate(),
      recipient: 'Hiring Manager\nCompany name\nCity', subject: 'Application for [Role]', salutation: 'Dear Hiring Manager,',
      body: 'I am writing to apply for the [Role] position at [Company]. With experience in [your strongest relevant area], I am confident I can contribute to your team.\n\nIn my recent work at [Company], I [specific achievement, ideally with a number]. This taught me [relevant skill], which I would bring to this role.\n\nI would welcome the chance to discuss how my background fits your needs. Thank you for your time and consideration.',
      closing: 'Sincerely,', signature: state.master.profile.name, updatedAt: Date.now() }, new Set(state.letters.map((l) => l.id)));
  }
  function updateLetterPreview(L) {
    const wrap = $('.preview-wrap'); if (!wrap) return;
    wrap.dataset.paper = L.paper; wrap.innerHTML = `<div class="sheets">${letterHTML(L)}</div>`; fitPreview();
    const p = $('.page', wrap); const over = p && p.scrollHeight > p.clientHeight + 1;
    setPagesLabel(over ? 'Longer than 1 page' : '1 page', over);
  }

  /* ================= Views ================= */
  const view = $('#view');
  const openSecs = new Set();
  let currentId = null; let curRoute = '';

  function cardHTML({ kind, id, name, sub, paper, thumb, updatedAt }) {
    const e = esc(id); const href = `#/${kind === 'l' ? 'letter' : 'resume'}/${e}`;
    return `<article class="card" data-open="${href}">
      <a class="thumb-link" href="${href}" aria-label="Edit ${esc(name)}"><div class="thumb" data-paper="${esc(paper)}">${thumb}</div></a>
      <div class="meta">
        <div><a class="name" href="${href}">${esc(name)}</a>
          ${sub ? `<div class="role">${esc(sub)}</div>` : ''}
          <div class="when">edited ${ago(updatedAt)} • ${esc(paper)}</div></div>
        <div class="menu-wrap">
          <button class="kebab" data-act="menu" aria-label="Options for ${esc(name)}" aria-haspopup="menu" aria-expanded="false">⋮</button>
          <div class="menu" role="menu" hidden>
            <a role="menuitem" href="${href}">Edit</a>
            <button role="menuitem" data-act="rename" data-kind="${kind}" data-id="${e}">Rename</button>
            <button role="menuitem" data-act="duplicate" data-kind="${kind}" data-id="${e}">Duplicate</button>
            <button role="menuitem" data-act="print" data-kind="${kind}" data-id="${e}">Download PDF</button>
            <button role="menuitem" class="danger-item" data-act="delete" data-kind="${kind}" data-id="${e}">Delete</button>
          </div></div></div></article>`;
  }
  const resumeCard = (v) => cardHTML({ kind: 'v', id: v.id, name: v.name, sub: v.role, paper: v.paper, updatedAt: v.updatedAt, thumb: paginate(v, false).pages[0] });
  const letterCard = (l) => cardHTML({ kind: 'l', id: l.id, name: l.name, sub: LTEMPLATES.find((t) => t.id === l.template).name, paper: l.paper, updatedAt: l.updatedAt, thumb: letterHTML(l) });

  function viewResumes() {
    const list = [...state.versions].sort((a, b) => b.updatedAt - a.updatedAt);
    return `<div class="head"><div><h1 class="title">Resumes</h1>
        <p class="sub">${list.length} version${list.length === 1 ? '' : 's'} · all drawn from your <a href="#/master">master content</a></p></div>
        <div class="head-actions"><button class="btn small" data-act="import-backup">Import backup</button>
        <button class="btn small" data-act="export-backup">Export backup</button></div></div>
      <div class="grid"><button class="new-card" data-act="new-version"><span class="plus">+</span><span>New version</span></button>${list.map(resumeCard).join('')}</div>`;
  }
  function viewLetters() {
    const list = [...state.letters].sort((a, b) => b.updatedAt - a.updatedAt);
    return `<h1 class="title">Cover letters</h1>
      <p class="sub">${list.length} letter${list.length === 1 ? '' : 's'} · pick a template to start a new one</p>
      <div class="grid"><button class="new-card" data-act="new-letter" data-template="classic-left"><span class="plus">+</span><span>New blank</span></button>${list.map(letterCard).join('')}</div>
      <h2 class="sec-title">Templates</h2>
      <div class="grid">${LTEMPLATES.map((t) => `<button class="tpl" data-act="new-letter" data-template="${t.id}" aria-label="Start a letter with the ${t.name} template">
        <div class="thumb" data-paper="A4">${letterHTML({ ...SAMPLE_LETTER, template: t.id })}</div><span class="tpl-name">${t.name}</span></button>`).join('')}</div>`;
  }

  const bulletRow = (v, it, b) => {
    const o = v.ov[b.id + '|text'] !== undefined; const off = v.hidden[b.id];
    return `<li class="${off ? 'off' : ''}" data-dnd="${esc(b.id)}" data-dg="vbul:${esc(it.id)}">${GRIP}
      <input type="checkbox" data-act="bullet-vis" data-id="${esc(b.id)}" ${off ? '' : 'checked'} aria-label="Include this bullet">
      <textarea rows="2" data-act="bullet-text" data-id="${esc(b.id)}" aria-label="Bullet text">${esc(o ? v.ov[b.id + '|text'] : b.text)}</textarea>
      <button class="link-btn reset" data-act="reset-bullet" data-id="${esc(b.id)}" ${o ? '' : 'hidden'} title="Use the master wording again">reset</button></li>`;
  };
  const itemRow = (v, k, it) => {
    const off = v.hidden[it.id];
    const bs = it.bullets ? orderedBy(it.bullets, v.bulletOrder[it.id]) : [];
    return `<div class="item${off ? ' off' : ''}" data-dnd="${esc(it.id)}" data-dg="vitem:${k}">
      <div class="item-head">${GRIP}<label class="chk"><input type="checkbox" data-act="item-vis" data-id="${esc(it.id)}" ${off ? '' : 'checked'}><span>${esc(SCHEMA[k].label(it) || 'Untitled')}</span></label></div>
      ${bs.length ? `<ul class="bl">${bs.map((b) => bulletRow(v, it, b)).join('')}</ul>` : ''}</div>`;
  };
  function versionSections(v) {
    return v.order.map((k) => {
      const items = orderedBy(state.master.sections[k], v.itemOrder[k]); const on = !v.hiddenSections.includes(k);
      const shown = items.filter((i) => !v.hidden[i.id]).length; const t = SCHEMA[k].title;
      return `<details class="sec${on ? '' : ' off'}" data-dnd="${k}" data-dg="vsec" data-skey="v:${k}"${openSecs.has('v:' + k) ? ' open' : ''}>
        <summary>${GRIP}<input type="checkbox" data-act="sec-vis" data-sec="${k}" ${on ? 'checked' : ''} aria-label="Include ${t} section">
          <span class="st">${t}</span><span class="count">${shown}/${items.length}</span></summary>
        <div class="sec-body">${items.map((it) => itemRow(v, k, it)).join('') || '<p class="empty">Nothing here yet. Add items in Master content.</p>'}</div></details>`;
    }).join('');
  }
  function viewEditor(v) {
    return `<div class="crumbs"><a class="back" href="#/resumes">← Resumes</a><span class="spacer"></span>
        <span id="pages" class="pages"></span>
        <button class="btn primary small" data-act="print" data-kind="v" data-id="${esc(v.id)}">Download PDF</button></div>
      <div class="editor"><div class="form">
        <div class="panel"><h2>Version</h2>
          <label class="field"><span>Version name</span><input data-vf="name" maxlength="80" value="${esc(v.name)}"></label>
          <label class="field"><span>Target role / notes</span><input data-vf="role" maxlength="120" value="${esc(v.role)}" placeholder="e.g. AI / ML engineer roles"></label>
          <label class="field"><span>Template</span><select data-vf="template">${RTEMPLATES.map((t) => `<option value="${t.id}"${t.id === v.template ? ' selected' : ''}>${t.name} – ${t.note}</option>`).join('')}</select></label>
          <div class="row2">
            <label class="field"><span>Paper</span><select data-vf="paper">${Object.keys(PAPERS).map((p) => `<option${p === v.paper ? ' selected' : ''}>${p}</option>`).join('')}</select></label>
            <label class="field"><span>Density</span><select data-vf="size">${Object.entries(SIZES).map(([k, s]) => `<option value="${k}"${k === v.size ? ' selected' : ''}>${s.label}</option>`).join('')}</select></label>
          </div></div>
        <div class="panel"><h2>Content</h2>
          <p class="hint">Tick what this version includes and drag the grips to reorder sections, items and bullets (or focus a grip and use the arrow keys). Reword a bullet for this version only; use <a href="#/master">Master content</a> to change it everywhere.</p>
          ${versionSections(v)}</div>
      </div><div class="preview-col"><div class="preview-wrap" data-paper="${esc(v.paper)}"></div></div></div>`;
  }

  const lfield = (L, f, label, area) => `<label class="field"><span>${label}</span>${area
    ? `<textarea rows="${area}" data-lf="${f}">${esc(L[f])}</textarea>` : `<input data-lf="${f}" value="${esc(L[f])}">`}</label>`;
  function viewLetterEditor(L) {
    return `<div class="crumbs"><a class="back" href="#/letters">← Cover letters</a><span class="spacer"></span>
        <span id="pages" class="pages"></span>
        <button class="btn primary small" data-act="print" data-kind="l" data-id="${esc(L.id)}">Download PDF</button></div>
      <div class="editor"><div class="form">
        <div class="panel"><h2>Letter</h2>${lfield(L, 'name', 'Letter name')}
          <div class="row2"><label class="field"><span>Template</span><select data-lf="template">${LTEMPLATES.map((t) => `<option value="${t.id}"${t.id === L.template ? ' selected' : ''}>${t.name}</option>`).join('')}</select></label>
          <label class="field"><span>Paper</span><select data-lf="paper">${Object.keys(PAPERS).map((p) => `<option${p === L.paper ? ' selected' : ''}>${p}</option>`).join('')}</select></label></div></div>
        <div class="panel"><h2>Sender</h2>${lfield(L, 'senderName', 'Name')}${lfield(L, 'senderLines', 'Address, email, phone (one per line)', 4)}${lfield(L, 'date', 'Date')}</div>
        <div class="panel"><h2>Recipient</h2>${lfield(L, 'recipient', 'Name and address (one per line)', 4)}${lfield(L, 'subject', 'Subject line')}</div>
        <div class="panel"><h2>Letter</h2>${lfield(L, 'salutation', 'Salutation')}${lfield(L, 'body', 'Body (blank line between paragraphs)', 14)}
          ${lfield(L, 'closing', 'Closing')}${lfield(L, 'signature', 'Signature name')}</div>
      </div><div class="preview-col"><div class="preview-wrap" data-paper="${esc(L.paper)}"></div></div></div>`;
  }

  const jobCard = (j) => {
    const v = state.versions.find((x) => x.id === j.versionId); const l = state.letters.find((x) => x.id === j.letterId); const host = hostOf(j.url);
    return `<div class="jcard" draggable="true" tabindex="0" role="button" data-jobid="${esc(j.id)}" aria-label="Edit ${esc(j.company)}">
      <b>${esc(j.company || 'Untitled')}</b>${j.role ? `<div>${esc(j.role)}</div>` : ''}
      ${j.date || host ? `<div class="jmeta">${esc([j.date, host].filter(Boolean).join(' · '))}</div>` : ''}
      ${v || l ? `<div class="tags">${v ? `<span class="tag">Resume: ${esc(v.name)}</span>` : ''}${l ? `<span class="tag">Letter: ${esc(l.name)}</span>` : ''}</div>` : ''}</div>`;
  };
  function viewTracker() {
    return `<div class="head"><div><h1 class="title">Job tracker</h1>
        <p class="sub">${state.jobs.length} application${state.jobs.length === 1 ? '' : 's'} · drag cards between columns, and record which resume version you sent</p></div></div>
      <div class="board">${STATUSES.map((s) => {
        const jobs = state.jobs.filter((j) => j.status === s.id);
        return `<section class="col" data-status="${s.id}" aria-label="${s.label}"><div class="col-head"><h2>${s.label}</h2><span class="count">${jobs.length}</span></div>
          ${jobs.map(jobCard).join('')}<button class="btn small add-job" data-act="job-add" data-status="${s.id}">+ Add</button></section>`;
      }).join('')}</div>`;
  }

  const mfield = (sec, id, [f, label, kind], val) => `<label class="field"><span>${label}</span>${kind === 'area'
    ? `<textarea rows="3" data-mf="${f}" data-sec="${sec}" data-id="${esc(id)}">${esc(val)}</textarea>`
    : `<input data-mf="${f}" data-sec="${sec}" data-id="${esc(id)}" value="${esc(val)}">`}</label>`;
  function masterItem(k, it) {
    const S = SCHEMA[k]; const id = esc(it.id);
    const fields = S.fields.map((f) => mfield(k, it.id, f, it[f[0]]));
    const pairs = [];
    for (let i = 0; i < fields.length; i += 1) {
      const short = S.fields[i][2] !== 'area' && S.fields[i + 1] && S.fields[i + 1][2] !== 'area' && S.fields[i][0] !== 'url';
      if (short) { pairs.push(`<div class="row2">${fields[i]}${fields[i + 1]}</div>`); i += 1; } else pairs.push(fields[i]);
    }
    return `<div class="entry-box" data-dnd="${id}" data-dg="mitem:${k}"><div class="entry-head">${GRIP}<span class="hl">${esc(S.label(it) || 'Untitled')}</span>
        <button class="link-btn" data-act="m-rm" data-sec="${k}" data-id="${id}">Remove</button></div>
      ${pairs.join('')}
      ${it.bullets ? `<div class="mbul"><span class="lbl">Bullets</span>${it.bullets.map((b) => `<div class="mb" data-dnd="${esc(b.id)}" data-dg="mbul:${id}">${GRIP}<textarea rows="2" data-mb data-sec="${k}" data-id="${id}" data-bid="${esc(b.id)}" aria-label="Bullet">${esc(b.text)}</textarea>
        <button class="link-btn" data-act="b-rm" data-sec="${k}" data-id="${id}" data-bid="${esc(b.id)}">remove</button></div>`).join('')}
        <button class="btn small" data-act="b-add" data-sec="${k}" data-id="${id}">+ Add bullet</button></div>` : ''}</div>`;
  }
  function viewMaster() {
    const M = state.master;
    return `<div class="head"><div><h1 class="title">Master content</h1>
        <p class="sub">Your complete resume. Versions only choose from this, so edit a fact here once and every version updates.</p></div></div>
      <div class="master"><div class="panel"><h2>Header</h2>
        <label class="field"><span>Name</span><input data-pname value="${esc(M.profile.name)}"></label>
        <span class="lbl">Contact links</span>
        ${M.profile.contacts.map((c, i) => `<div class="crow" data-dnd="${i}" data-dg="mcontact">${GRIP}<input data-cf="label" data-ci="${i}" value="${esc(c.label)}" aria-label="Link text" placeholder="Text">
          <input data-cf="url" data-ci="${i}" value="${esc(c.url)}" aria-label="Link address" placeholder="https://…, mailto:…, tel:…">
          <button class="link-btn" data-act="c-rm" data-ci="${i}">remove</button></div>`).join('')}
        <button class="btn small" data-act="c-add">+ Add link</button></div>
      <p class="hint">Drag the grips to reorder. New items and bullets start <b>unticked in your existing versions</b>, so adding something here never changes a resume you already sent. Section order here is the starting order for new versions.</p>
      ${M.order.map((k) => { const S = SCHEMA[k]; const items = M.sections[k];
        return `<details class="sec" data-dnd="${k}" data-dg="msec" data-skey="m:${k}"${openSecs.has('m:' + k) ? ' open' : ''}><summary>${GRIP}<span class="st">${S.title}</span><span class="count">${items.length}</span></summary>
          <div class="sec-body">${items.map((it) => masterItem(k, it)).join('')}
          <button class="btn small" data-act="m-add" data-sec="${k}">+ Add ${S.noun}</button></div></details>`; }).join('')}</div>`;
  }

  /* ================= Router ================= */
  function route() {
    const [, a, b] = (location.hash.replace(/^#/, '') || '/resumes').split('/');
    currentId = null; curRoute = a;
    const navOn = { resumes: 'resumes', resume: 'resumes', letters: 'letters', letter: 'letters', tracker: 'tracker', master: 'master' }[a];
    ['resumes', 'letters', 'tracker', 'master'].forEach((n) => $('#nav-' + n).classList.toggle('active', n === navOn));
    if (a === 'resume') {
      const v = getV(b); if (!v) { location.hash = '#/resumes'; return; }
      currentId = v.id; document.title = `${v.name} – ResumeFlow`;
      view.innerHTML = viewEditor(v); updatePreview(v);
    } else if (a === 'letter') {
      const L = getL(b); if (!L) { location.hash = '#/letters'; return; }
      currentId = L.id; document.title = `${L.name} – ResumeFlow`;
      view.innerHTML = viewLetterEditor(L); updateLetterPreview(L);
    } else if (a === 'master') { document.title = 'Master content – ResumeFlow'; view.innerHTML = viewMaster(); }
    else if (a === 'letters') { document.title = 'Cover letters – ResumeFlow'; view.innerHTML = viewLetters(); fitThumbs(); }
    else if (a === 'tracker') { document.title = 'Job tracker – ResumeFlow'; view.innerHTML = viewTracker(); }
    else if (a === 'resumes') { document.title = 'Resumes – ResumeFlow'; view.innerHTML = viewResumes(); fitThumbs(); }
    else { location.hash = '#/resumes'; }
  }
  /* Fonts change text widths, so re-measure once they have loaded. */
  function relayout() {
    if (curRoute === 'resumes' || curRoute === 'letters') { const y = window.scrollY; route(); window.scrollTo(0, y); }
    else if (curRoute === 'resume') { const v = getV(currentId); if (v) updatePreview(v); }
    else if (curRoute === 'letter') { const L = getL(currentId); if (L) updateLetterPreview(L); }
  }

  /* ================= Dialogs / files ================= */
  function ask({ title, message = '', input = false, value = '', choice = null, confirm = 'OK', danger = false }) {
    return new Promise((resolve) => {
      const dlg = $('#dlg'); const inp = $('#dlg-input'); const ok = $('#dlg-ok'); const sel = $('#dlg-select');
      $('#dlg-title').textContent = title; $('#dlg-msg').textContent = message; $('#dlg-msg').hidden = !message;
      inp.hidden = !input; inp.value = value;
      $('#dlg-choice-wrap').hidden = !choice;
      if (choice) {
        $('#dlg-choice-label').textContent = choice.label;
        sel.innerHTML = choice.options.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
      }
      ok.textContent = confirm; ok.className = 'btn ' + (danger ? 'danger' : 'primary');
      dlg.returnValue = '';
      const done = () => {
        dlg.removeEventListener('close', done);
        resolve(dlg.returnValue === 'ok' ? { text: inp.value.trim(), choice: sel.value } : null);
      };
      dlg.addEventListener('close', done); dlg.showModal(); if (input) inp.select();
    });
  }
  function openJob(id, status) {
    return new Promise((resolve) => {
      const dlg = $('#jobdlg'); const j = id ? state.jobs.find((x) => x.id === id) : null;
      const opts = (list, none) => `<option value="">${none}</option>` + list.map((o) => `<option value="${esc(o.id)}">${esc(o.name || o.label)}</option>`).join('');
      $('#jd-title').textContent = j ? 'Edit application' : 'Add application';
      $('#jd-company').value = j ? j.company : ''; $('#jd-role').value = j ? j.role : '';
      $('#jd-status').innerHTML = STATUSES.map((s) => `<option value="${s.id}">${s.label}</option>`).join('');
      $('#jd-status').value = j ? j.status : status || 'wishlist';
      $('#jd-date').value = j ? j.date : ((status || 'wishlist') === 'applied' ? today() : '');
      $('#jd-url').value = j ? j.url : '';
      $('#jd-version').innerHTML = opts(state.versions, '— none —'); $('#jd-version').value = j ? j.versionId : '';
      $('#jd-letter').innerHTML = opts(state.letters, '— none —'); $('#jd-letter').value = j ? j.letterId : '';
      $('#jd-notes').value = j ? j.notes : '';
      $('#jd-del').hidden = !j; dlg.returnValue = '';
      const done = async () => {
        dlg.removeEventListener('close', done);
        const rv = dlg.returnValue;
        if (rv === 'save') {
          const nj = normJob({ ...(j || {}), company: $('#jd-company').value.trim(), role: $('#jd-role').value.trim(), status: $('#jd-status').value,
            date: $('#jd-date').value, url: $('#jd-url').value.trim(), versionId: $('#jd-version').value, letterId: $('#jd-letter').value,
            notes: $('#jd-notes').value, id: j ? j.id : undefined, updatedAt: Date.now() }, new Set(state.jobs.filter((x) => x !== j).map((x) => x.id)));
          if (j) Object.assign(j, nj); else state.jobs.push(nj);
          save(); route();
        } else if (rv === 'delete' && j) {
          const r = await ask({ title: 'Delete application?', message: `"${j.company || 'This application'}" will be removed from the tracker.`, confirm: 'Delete', danger: true });
          if (r) { state.jobs = state.jobs.filter((x) => x.id !== j.id); save(); route(); }
        }
        resolve();
      };
      dlg.addEventListener('close', done); dlg.showModal(); $('#jd-company').focus();
    });
  }
  function download(name, text) {
    const a = document.createElement('a'); const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  /* Pages carry their own margins, so the print margin is 0 (this also hides browser headers/footers). */
  function printPages(html, paper, filename) {
    const prev = document.title;
    $('#page-style').textContent = `@page{size:${PAPERS[paper].css};margin:0}`;
    $('#print-root').innerHTML = html; document.title = filename;
    const cleanup = () => { $('#print-root').innerHTML = ''; document.title = prev; window.removeEventListener('afterprint', cleanup); };
    window.addEventListener('afterprint', cleanup); window.print();
  }
  const fileBase = () => state.master.profile.name.replace(/\s+/g, '_') || 'Resume';
  function closeMenus(except) {
    $$('.menu').forEach((m) => { if (m !== except) { m.hidden = true; m.previousElementSibling?.setAttribute('aria-expanded', 'false'); } });
  }
  function newVersionFrom(src, name, over = {}) {
    const base = src ? clone({ ...src, hidden: { ...src.hidden }, ov: { ...src.ov } }) : { order: state.master.order.slice() };
    return normVersion({ ...base, ...over, id: undefined, name, updatedAt: Date.now() }, new Set(state.versions.map((x) => x.id)));
  }
  /* "New version" dialog: name, what to start from, paper, and a template picker with live thumbnails. */
  function openNewVersion() {
    return new Promise((resolve) => {
      const dlg = $('#vdlg');
      $('#nv-name').value = 'New version';
      $('#nv-from').innerHTML = '<option value="">All master content</option>'
        + state.versions.map((x) => `<option value="${esc(x.id)}">Copy of: ${esc(x.name)}</option>`).join('');
      $('#nv-paper').innerHTML = Object.keys(PAPERS).map((p) => `<option>${p}</option>`).join('');
      $('#nv-templates').innerHTML = RTEMPLATES.map((t) => {
        const tmp = normVersion({ id: 'preview', template: t.id, size: 'compact', order: state.master.order }, new Set());
        return `<label class="tplcard"><input type="radio" name="nv-tpl" value="${t.id}">`
          + `<div class="thumb" data-paper="A4">${paginate(tmp, false).pages[0]}</div>`
          + `<span class="tplname">${esc(t.name)}</span><span class="tplnote">${esc(t.note)}</span></label>`;
      }).join('');
      const setTpl = (id) => { const r = $(`input[name="nv-tpl"][value="${id}"]`, dlg); if (r) r.checked = true; };
      const sync = () => {
        const src = getV($('#nv-from').value);
        setTpl(src ? tplId(src) : 'classic'); if (src) $('#nv-paper').value = src.paper;
      };
      $('#nv-from').value = ''; $('#nv-paper').value = 'A4'; setTpl('classic');
      $('#nv-from').onchange = sync;
      dlg.returnValue = '';
      const done = () => {
        dlg.removeEventListener('close', done);
        if (dlg.returnValue !== 'create') return resolve(null);
        const tpl = $('input[name="nv-tpl"]:checked', dlg);
        resolve({ name: $('#nv-name').value.trim().slice(0, 80) || 'New version', src: getV($('#nv-from').value),
          template: tpl ? tpl.value : 'classic', paper: $('#nv-paper').value });
      };
      dlg.addEventListener('close', done); dlg.showModal(); fitThumbs(); $('#nv-name').select();
    });
  }
  /* New master items start hidden in existing versions so old resumes never change silently. */
  const hideEverywhere = (id) => state.versions.forEach((v) => { v.hidden[id] = true; });

  /* ================= Drag & drop reordering ================= */
  let drag = null; let dragJob = null;
  const groupEls = (group) => $$('[data-dg]', view).filter((x) => x.dataset.dg === group);
  const clearMarks = () => $$('.drop-before,.drop-after,.over', view).forEach((x) => x.classList.remove('drop-before', 'drop-after', 'over'));
  function applyOrder(group, ids) {
    const [kind, arg] = group.split(':'); const v = getV(currentId);
    if (kind === 'vsec' && v) { v.order = fullOrder(ids.concat(v.order)); touch(v); }
    else if (kind === 'vitem' && v && KEYS.includes(arg)) { v.itemOrder[arg] = idList(ids); touch(v); }
    else if (kind === 'vbul' && v && ID_RE.test(arg)) { v.bulletOrder[arg] = idList(ids); touch(v); }
    else if (kind === 'msec') { state.master.order = fullOrder(ids); save(); }
    else if (kind === 'mitem' && KEYS.includes(arg)) { state.master.sections[arg] = orderedBy(state.master.sections[arg], ids); save(); }
    else if (kind === 'mbul') { const it = findItem(arg); if (!it) return false; it.bullets = orderedBy(it.bullets, ids); save(); }
    else if (kind === 'mcontact') {
      const c = state.master.profile.contacts; const next = ids.map(Number).filter((i) => c[i]).map((i) => c[i]);
      if (next.length === c.length) { state.master.profile.contacts = next; save(); } else return false;
    } else return false;
    return true;
  }
  view.addEventListener('mousedown', (e) => {
    const g = e.target.closest('.grip'); if (!g) return;
    const it = g.closest('[data-dnd]'); if (it) it.draggable = true;
  });
  const endDrag = () => {
    $$('[data-dnd]', view).forEach((x) => { x.draggable = false; x.classList.remove('dragging'); });
    $$('.jcard', view).forEach((x) => x.classList.remove('dragging'));
    clearMarks(); drag = null; dragJob = null;
  };
  document.addEventListener('mouseup', () => { $$('[data-dnd]', view).forEach((x) => { x.draggable = false; }); });
  view.addEventListener('dragstart', (e) => {
    const card = e.target.closest?.('[data-jobid]');
    if (card) { dragJob = card.dataset.jobid; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragJob); card.classList.add('dragging'); return; }
    const it = e.target.closest?.('[data-dnd]');
    if (!it || !it.draggable) return;
    drag = { group: it.dataset.dg, id: it.dataset.dnd };
    e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', drag.id); it.classList.add('dragging');
    e.stopPropagation();
  });
  view.addEventListener('dragend', endDrag);
  view.addEventListener('dragover', (e) => {
    if (dragJob) {
      const col = e.target.closest('[data-status]'); if (!col) return;
      e.preventDefault(); clearMarks();
      const tgt = e.target.closest('[data-jobid]');
      if (tgt && tgt.dataset.jobid !== dragJob) { const r = tgt.getBoundingClientRect(); tgt.classList.add(e.clientY > r.top + r.height / 2 ? 'drop-after' : 'drop-before'); }
      else col.classList.add('over');
      return;
    }
    if (!drag) return;
    let el = e.target;
    while (el && el !== view && !(el.dataset && el.dataset.dg === drag.group)) el = el.parentElement;
    if (!el || el === view) return;
    e.preventDefault(); clearMarks();
    if (el.dataset.dnd === drag.id) return;
    const r = el.getBoundingClientRect();
    el.classList.add(e.clientY > r.top + r.height / 2 ? 'drop-after' : 'drop-before');
  });
  view.addEventListener('drop', (e) => {
    if (dragJob) {
      const col = e.target.closest('[data-status]'); if (!col) return;
      e.preventDefault();
      const job = state.jobs.find((x) => x.id === dragJob); if (!job) return endDrag();
      const tgt = e.target.closest('[data-jobid]');
      state.jobs = state.jobs.filter((x) => x !== job); job.status = col.dataset.status; job.updatedAt = Date.now();
      if (tgt && tgt.dataset.jobid !== job.id) {
        const idx = state.jobs.findIndex((x) => x.id === tgt.dataset.jobid); const r = tgt.getBoundingClientRect();
        state.jobs.splice(idx + (e.clientY > r.top + r.height / 2 ? 1 : 0), 0, job);
      } else state.jobs.push(job);
      save(); endDrag(); route(); return;
    }
    if (!drag) return;
    let el = e.target;
    while (el && el !== view && !(el.dataset && el.dataset.dg === drag.group)) el = el.parentElement;
    if (!el || el === view || el.dataset.dnd === drag.id) { endDrag(); return; }
    e.preventDefault();
    const r = el.getBoundingClientRect(); const after = e.clientY > r.top + r.height / 2;
    const ids = groupEls(drag.group).map((x) => x.dataset.dnd).filter((x) => x !== drag.id);
    ids.splice(ids.indexOf(el.dataset.dnd) + (after ? 1 : 0), 0, drag.id);
    const group = drag.group; endDrag();
    if (applyOrder(group, ids)) route();
  });
  /* Keyboard alternative: focus a grip and press the up or down arrow. */
  view.addEventListener('keydown', (e) => {
    const card = e.target.closest?.('[data-jobid]');
    if (card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openJob(card.dataset.jobid); return; }
    const g = e.target.closest?.('.grip'); if (!g || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const it = g.closest('[data-dnd]'); if (!it) return;
    const group = it.dataset.dg; const ids = groupEls(group).map((x) => x.dataset.dnd);
    const i = ids.indexOf(it.dataset.dnd); const j = i + (e.key === 'ArrowUp' ? -1 : 1);
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    if (applyOrder(group, ids)) {
      route();
      const moved = groupEls(group).find((x) => x.dataset.dnd === it.dataset.dnd);
      $('.grip', moved)?.focus();
    }
  });

  /* ================= Events ================= */
  document.addEventListener('click', async (e) => {
    if (e.target.closest('.grip')) { e.preventDefault(); return; } // stops a grip click toggling its <details>
    const jc = e.target.closest('[data-jobid]');
    if (jc) { openJob(jc.dataset.jobid); return; }
    const card = e.target.closest('.card[data-open]');
    if (card && !e.target.closest('a,button,.menu-wrap') && /^#\/(resume|letter)\/[\w-]+$/.test(card.dataset.open)) { location.hash = card.dataset.open; return; }
    const t = e.target.closest('[data-act]');
    if (!t) { closeMenus(); return; }
    const act = t.dataset.act;
    if (act === 'menu') {
      const m = t.nextElementSibling; const open = m.hidden; closeMenus(m); m.hidden = !open; t.setAttribute('aria-expanded', String(open)); return;
    }
    if (['sec-vis', 'item-vis', 'bullet-vis', 'bullet-text'].includes(act)) return; // handled by change/input
    closeMenus();
    const kind = t.dataset.kind || 'v'; const id = t.dataset.id || currentId; const sec = t.dataset.sec;
    const v = getV(id); const L = getL(id); const target = kind === 'l' ? L : v; const rerender = () => route();

    if (act === 'new-version') {
      const r = await openNewVersion(); if (!r) return;
      const nv = newVersionFrom(r.src, r.name, { template: r.template, paper: r.paper });
      state.versions.push(nv); save(); location.hash = '#/resume/' + nv.id;
    }
    else if (act === 'new-letter') {
      const tpl = LTEMPLATES.some((x) => x.id === t.dataset.template) ? t.dataset.template : 'classic-left';
      const nl = newLetter(tpl, `Cover letter ${state.letters.length + 1}`);
      state.letters.push(nl); save(); location.hash = '#/letter/' + nl.id;
    }
    else if (act === 'rename' && target) {
      const r = await ask({ title: kind === 'l' ? 'Rename letter' : 'Rename version', input: true, value: target.name, confirm: 'Save' });
      if (r && r.text) { target.name = r.text.slice(0, 80); touch(target); rerender(); }
    }
    else if (act === 'duplicate' && target) {
      if (kind === 'l') state.letters.push(normLetter({ ...clone(target), id: undefined, name: `${target.name} (copy)`.slice(0, 80), updatedAt: Date.now() }, new Set(state.letters.map((x) => x.id))));
      else state.versions.push(newVersionFrom(target, `${target.name} (copy)`.slice(0, 80)));
      save(); rerender();
    }
    else if (act === 'delete' && target) {
      const r = await ask({ title: kind === 'l' ? 'Delete letter?' : 'Delete version?', message: `"${target.name}" will be removed.${kind === 'l' ? '' : ' Your master content is not affected.'}`, confirm: 'Delete', danger: true });
      if (r) { if (kind === 'l') state.letters = state.letters.filter((x) => x.id !== id); else state.versions = state.versions.filter((x) => x.id !== id); save(); rerender(); }
    }
    else if (act === 'print' && target) {
      if (kind === 'l') printPages(letterHTML(L), L.paper, `${fileBase()}_${slug(L.name)}`);
      else printPages(paginate(v, true).pages.join(''), v.paper, `${fileBase()}_${slug(v.name)}`);
    }
    else if (act === 'export-backup') download(`resumeflow-backup-${today()}.json`, JSON.stringify({ app: 'resumeflow', format: 3, ...state }, null, 2));
    else if (act === 'import-backup') $('#file-input').click();
    else if (act === 'job-add') openJob(null, t.dataset.status);
    else if (act === 'reset-bullet' && v) {
      delete v.ov[t.dataset.id + '|text']; touch(v);
      const ta = $(`textarea[data-id="${t.dataset.id}"]`, view); const b = findBullet(t.dataset.id);
      if (ta && b) ta.value = b.text; t.hidden = true; updatePreview(v);
    }
    else if (act === 'm-add' && KEYS.includes(sec)) {
      const it = { id: uid() }; SCHEMA[sec].fields.forEach(([f]) => { it[f] = ''; });
      if (SCHEMA[sec].bullets) it.bullets = [];
      state.master.sections[sec].push(it); hideEverywhere(it.id); openSecs.add('m:' + sec); save(); rerender();
    }
    else if (act === 'm-rm' && KEYS.includes(sec)) {
      const it = state.master.sections[sec].find((x) => x.id === t.dataset.id);
      const r = await ask({ title: 'Remove from master?', message: `"${it ? SCHEMA[sec].label(it) || 'This item' : 'This item'}" will disappear from every version.`, confirm: 'Remove', danger: true });
      if (r) { state.master.sections[sec] = state.master.sections[sec].filter((x) => x.id !== t.dataset.id); save(); rerender(); }
    }
    else if (act === 'b-add' && KEYS.includes(sec)) {
      const it = state.master.sections[sec].find((x) => x.id === t.dataset.id);
      if (it) { const b = { id: uid(), text: '' }; it.bullets.push(b); hideEverywhere(b.id); save(); rerender(); }
    }
    else if (act === 'b-rm' && KEYS.includes(sec)) {
      const it = state.master.sections[sec].find((x) => x.id === t.dataset.id);
      if (it) { it.bullets = it.bullets.filter((b) => b.id !== t.dataset.bid); save(); rerender(); }
    }
    else if (act === 'c-add') { state.master.profile.contacts.push({ label: '', url: '' }); save(); rerender(); }
    else if (act === 'c-rm') { state.master.profile.contacts.splice(Number(t.dataset.ci), 1); save(); rerender(); }
  });

  view.addEventListener('change', (e) => {
    const t = e.target; const act = t.dataset?.act; const v = getV(currentId);
    if (!v || !act) return;
    if (act === 'sec-vis') {
      v.hiddenSections = t.checked ? v.hiddenSections.filter((k) => k !== t.dataset.sec) : [...new Set([...v.hiddenSections, t.dataset.sec])];
      t.closest('.sec').classList.toggle('off', !t.checked);
    } else if (act === 'item-vis' || act === 'bullet-vis') {
      if (t.checked) delete v.hidden[t.dataset.id]; else v.hidden[t.dataset.id] = true;
      t.closest(act === 'item-vis' ? '.item' : 'li').classList.toggle('off', !t.checked);
      const sec = t.closest('.sec'); const key = sec.dataset.skey.slice(2); // refresh the "n/m" counter
      $('.count', sec).textContent = `${state.master.sections[key].filter((i) => !v.hidden[i.id]).length}/${state.master.sections[key].length}`;
    } else return;
    touch(v); updatePreview(v);
  });

  view.addEventListener('input', (e) => {
    const t = e.target; const d = t.dataset; const v = getV(currentId);
    if (d.vf && v) {
      if (d.vf === 'name') v.name = t.value.slice(0, 80) || 'Untitled version';
      else if (d.vf === 'role') v.role = t.value.slice(0, 120);
      else if (d.vf === 'template' && RTEMPLATES.some((x) => x.id === t.value)) v.template = t.value;
      else if (d.vf === 'paper' && PAPERS[t.value]) v.paper = t.value;
      else if (d.vf === 'size' && SIZES[t.value]) v.size = t.value;
      touch(v); updatePreview(v);
    } else if (d.act === 'bullet-text' && v) {
      const b = findBullet(d.id); if (!b) return;
      if (t.value === b.text) delete v.ov[d.id + '|text']; else v.ov[d.id + '|text'] = t.value.slice(0, 4000);
      $('.reset', t.parentElement).hidden = v.ov[d.id + '|text'] === undefined;
      touch(v); updatePreview(v);
    } else if (d.lf) {
      const L = getL(currentId); if (!L) return;
      if (d.lf === 'name') L.name = t.value.slice(0, 80) || 'Untitled letter';
      else if (d.lf === 'template') { if (LTEMPLATES.some((x) => x.id === t.value)) L.template = t.value; }
      else if (d.lf === 'paper') { if (PAPERS[t.value]) L.paper = t.value; }
      else if (LFIELDS.includes(d.lf)) L[d.lf] = t.value.slice(0, 8000);
      touch(L); updateLetterPreview(L);
    } else if (d.mf) {
      const it = state.master.sections[d.sec]?.find((x) => x.id === d.id); if (!it) return;
      it[d.mf] = t.value; save();
      const hl = $('.hl', t.closest('.entry-box')); if (hl) hl.textContent = SCHEMA[d.sec].label(it) || 'Untitled';
    } else if (d.mb !== undefined) {
      const b = findBullet(d.bid); if (b) { b.text = t.value; save(); }
    } else if (d.pname !== undefined) { state.master.profile.name = t.value.slice(0, 120); save(); }
    else if (d.cf) { const c = state.master.profile.contacts[Number(d.ci)]; if (c) { c[d.cf] = t.value; save(); } }
  });

  view.addEventListener('toggle', (e) => {
    const k = e.target.dataset?.skey; if (!k) return;
    if (e.target.open) openSecs.add(k); else openSecs.delete(k);
  }, true);

  $('#file-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
    try {
      if (file.size > 4_000_000) throw new Error('File is larger than 4 MB.');
      const j = JSON.parse(await file.text());
      if (!j || typeof j !== 'object' || !j.master || !Array.isArray(j.versions)) throw new Error('This is not a ResumeFlow backup file.');
      const next = normState(j);
      const r = await ask({ title: 'Replace everything?', message: `This replaces your master content, ${next.versions.length} resume version(s), ${next.letters.length} letter(s) and ${next.jobs.length} application(s) with the backup. Export a backup first if you want to keep the current data.`, confirm: 'Replace', danger: true });
      if (r) { state = next; save(); location.hash = '#/resumes'; route(); }
    } catch (err) { await ask({ title: 'Could not import', message: String(err.message || err) }); }
  });

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); });
  window.addEventListener('hashchange', route);
  window.addEventListener('resize', () => { fitThumbs(); fitPreview(); });
  window.addEventListener('load', relayout);
  route();
  if (document.fonts && document.fonts.load) {
    Promise.all(['400 13px "Source Sans 3"', '700 13px "Source Sans 3"', 'italic 400 13px "Source Sans 3"']
      .map((f) => document.fonts.load(f).catch(() => []))).then(relayout);
  }
})();
