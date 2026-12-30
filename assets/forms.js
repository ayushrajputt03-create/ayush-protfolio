/* The two forms: Get in contact, and Get CV. This is the only script that talks to the network, and only after the button is pressed.
   Where to: formUrl in assets/data.js, a small Google Apps Script in his own account. It gets one JSON text and answers
   {ok: true} or {ok: false, error}. It never answers with a file: he sends his CV himself, by email. While formUrl is empty this PC plays a rehearsal, and everyone else gets his email address. */
(function () {
  'use strict';
  var D = document, W = window, page = W.SKP && W.SKP.page, $ = function (s, p) { return (p || D).querySelector(s); }, $$ = function (s, p) { return Array.prototype.slice.call((p || D).querySelectorAll(s)); };
  var url = D.body.dataset.form || '', mail = $('.end-mail a').textContent.trim();
  var WA_NUMBER = '917290810294';
  if (!page) return;
  /* Both forms stay active on every host (localhost, Vercel, custom domains).
     When body[data-form] is configured, submissions POST to that endpoint.
     When it is empty, valid submissions flip directly to a ready-to-send Email + WhatsApp handoff. */

  /* ---------- what a good answer looks like ---------- */
  /* Any LinkedIn profile or company link, with or without https, www, m or a country in front. It comes back clean, without what trackers hang on it. The grey example itself, typed out, is no answer. */
  function profile(v) { var m = v.match(/^(?:https?:\/\/)?(?:[a-z]{1,3}\.){0,2}linkedin\.com\/(in|company)\/([^\/?#\s"'<>]{2,120})/i); return m && /[^.\-_~]/.test(m[2]) ? 'https://www.linkedin.com/' + m[1].toLowerCase() + '/' + m[2] : ''; }
  var wrong = {
    name: function (v) { return v ? '' : 'Please add your name'; },
    company: function (v) { return v ? '' : 'Please add your company or school'; },
    email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : v ? 'This email does not look right' : 'Please add your email'; },
    about: function (v) { return v ? '' : 'Pick one'; },
    message: function (v) { return v ? '' : 'Please add a line or two'; },
    who: function (v) { return v ? '' : 'Please add your company or LinkedIn'; }        // Get CV: any words, or a LinkedIn link
  };        // in the order of the page: the first gap is where it goes. Only the phone may stay empty, and the form script refuses the same gaps
  function el(form, n) { return form.elements[n]; }
  function val(form, n) { var e = el(form, n); return e && typeof e.value === 'string' ? e.value.trim() : ''; }
  /* what gets marked: the field, or the row of three choices */
  function spot(form, n) { return !wrong[n] ? null : n === 'about' ? $('#c-about', form) : el(form, n); }
  function reach(e) { ($('input', e) || e).focus({ preventScroll: true }); bring(e.closest('.choose, .field')); }
  /* into view, whole, clear of the bar: Enter in a field can send too, with the button and the gap out of sight */
  function bring(e) { var r = e.getBoundingClientRect(); if (r.top < (e.closest('.panel') ? 10 : 110) || r.bottom > innerHeight - 10) e.scrollIntoView({ block: 'center', behavior: page.calm ? 'auto' : 'smooth' }); }
  function asked(form) { var l = $('label[for="c-message"]', form); return l ? l.textContent : ''; }
  function mark(e, text) {
    var p = D.getElementById(e.id + '-no'); p.textContent = ''; if (text) { var b = D.createElement('b'); b.textContent = text; p.appendChild(b); e.setAttribute('aria-invalid', 'true'); } else e.removeAttribute('aria-invalid');
  }
  function check(form) {
    var first = null; Object.keys(wrong).forEach(function (n) { var e = spot(form, n); if (!e || !e.id) return; var t = wrong[n](val(form, n)); mark(e, t); if (t && !first) first = e; });
    tell(form); if (first) reach(first); return !first;
  }
  /* beside the button, when something further up is missing */
  function tell(form) {
    var p = $('.go-no', form); if (!p) return; var gaps = $$('[aria-invalid]', form), here = gaps.some(function (e) { return e.closest('.part-3'); });
    p.textContent = ''; if (gaps.length && !here) p.appendChild(node('b', 'Something is missing above'));
  }

  /* ---------- sending ---------- */
  function post(data) {
    if (!url) return rehearse(data);
    var stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, 15000);
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data), credentials: 'omit', signal: stop.signal })
      .then(function (r) { return r.text(); }).then(function (text) { clearTimeout(t); return JSON.parse(text); }, function (e) { clearTimeout(t); throw e; });
  }
  /* When body[data-form] is empty, complete quickly and show the direct Email / WhatsApp handoff buttons. */
  function rehearse() {
    return new Promise(function (ok) {
      setTimeout(function () { ok({ ok: true, local: true }); }, 420);
    });
  }
  /* ---------- both forms ---------- */
  function node(tag, text, cls) { var e = D.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function letter(subject, lines) { var a = node('a', mail); a.href = 'mailto:' + mail + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(lines.filter(Boolean).join('\n').slice(0, 1500)); return a; }
  function serve(form, done) {
    var kind = form.dataset.kind, answer = $('.answer', form), button = $('button[type=submit]', form), word = $('.send-word', button), idle = word.textContent, opened = null, busy = false;
    function seen() { if (opened === null) opened = performance.now(); }
    ['focusin', 'pointerdown', 'input'].forEach(function (n) { form.addEventListener(n, seen); });
    if ('IntersectionObserver' in W) new IntersectionObserver(function (es) { if (es[es.length - 1].isIntersecting) seen(); }).observe(form);
    /* an answer that is right again loses its mark at once, a slip is shown when the field is left, an empty field only on Send */
    function look(e) { var n = e.target.name, s = spot(form, n), v = s && s.id && val(form, n), t = v && wrong[n](v); if (v && (e.type === 'change' || (!t && s.getAttribute('aria-invalid')))) { mark(s, t); if ($('.go-no b', form)) tell(form); } }
    form.addEventListener('input', look); form.addEventListener('change', look);
    function wait(on) { busy = on; form.classList.toggle('busy', on); if (on) button.setAttribute('aria-disabled', 'true'); else button.removeAttribute('aria-disabled'); word.textContent = on ? 'Sending' : idle; }
    function sorry(why, v) {
      var late = why === 'late', head = why === 'busy' ? 'A lot of messages right now.' : late ? 'That took too long.' : 'That did not go through.', p = node('p', kind === 'cv' ? 'Try again, or ask me for it: ' : 'Your words are still here. Try again, or email me: ');
      p.appendChild(kind === 'cv' ? letter('Your CV', ['Please send me your CV.\n', v.name, v.who]) : letter(v.about, [v.question + '\n' + v.message + '\n', v.name, v.company, v.phone]));
      answer.textContent = ''; answer.append(node('strong', head), p); answer.hidden = false; answer.focus({ preventScroll: true }); bring(answer);
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault(); if (busy) return; answer.hidden = true; if (!check(form)) return; seen();
      var who = val(form, 'who'), v = { kind: kind, name: val(form, 'name'), email: val(form, 'email'), phone: val(form, 'phone'), who: who, company: kind === 'cv' ? (profile(who) ? '' : who) : val(form, 'company'), about: val(form, 'about'), question: asked(form), message: val(form, 'message'), linkedin: profile(who), page: location.href.split(/[?#]/)[0], website: val(form, 'more') };
      wait(true);
      /* A browser can fill the whole form in one go. The server takes less than two seconds for a robot, so a quick one waits a moment here. */
      setTimeout(function () {
        v.took = Math.round(performance.now() - opened);
        post(v).then(function (a) {
          wait(false); if (a && a.ok && done(v, a)) return;
          var n = a && a.error, f = spot(form, n); if (f && f.id) { mark(f, v[n] ? 'Please check this' : wrong[n]('')); reach(f); } else sorry(n, v);
        }, function (e) { wait(false); sorry(e && e.name === 'AbortError' ? 'late' : '', v); });
      }, url ? Math.max(0, 2100 - (performance.now() - opened)) : 0);
    });
    return { word: word, idle: idle, answer: answer };
  }

  /* ---------- Get in contact: the last question follows the choice, the line runs on with every answer, and once it is sent the card turns over ---------- */
  var form = $('#contact-form'), card = $('.plate', form), last = el(form, 'message'), question = $('label[for="c-message"]', form), first = question.textContent;
  /* The three questions and their grey examples stand on the choices in tools/page.html. What was typed stays. */
  function ask() { var c = $('.chip input:checked', form), t = c ? c.dataset.ask : first; if (question.textContent !== t) question.textContent = t; last.placeholder = c ? c.dataset.eg : ''; }
  /* how many of the needed answers are there, counted from the top: the line waits at the next one */
  function steps() { var need = ['name', 'company', 'email', 'about', 'message'], n = 0; while (n < 5 && !wrong[need[n]](val(form, need[n]))) n++; return n; }
  function follow() { ask(); page.filled(steps()); }
  form.addEventListener('input', follow); form.addEventListener('change', follow); W.addEventListener('pageshow', follow); follow();
  function turn(change, after) {
    if (page.calm || !card.animate) { change(); if (after) after(); return; }
    var a = card.animate([{ transform: 'perspective(1900px) rotateY(0deg)' }, { transform: 'perspective(1900px) rotateY(89.9deg)' }], { duration: 210, easing: 'cubic-bezier(.5, 0, 1, .6)', fill: 'forwards' });
    a.onfinish = function () { change(); a.cancel(); card.animate([{ transform: 'perspective(1900px) rotateY(-89.9deg)' }, { transform: 'perspective(1900px) rotateY(0deg)' }], { duration: 460, easing: 'cubic-bezier(.2, 1.4, .4, 1)' }).onfinish = after || null; };
  }
  function directMailHref(subject, lines) {
    return 'mailto:' + mail + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(lines.filter(Boolean).join('\n').slice(0, 1500));
  }
  function directWaHref(lines) {
    return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(lines.filter(Boolean).join('\n').slice(0, 1500));
  }
  var contact = serve(form, function (v, res) {
    var firstName = v.name.split(/\s+/)[0];
    var direct = res && res.local;
    var subject = (v.about || 'Portfolio inquiry') + ' — ' + v.name;
    var lines = [
      'Hi Ayush,',
      '',
      v.message,
      '',
      '— ' + v.name,
      v.company ? 'Company/School: ' + v.company : '',
      'Email: ' + v.email,
      v.phone ? 'Phone: ' + v.phone : ''
    ];
    var says = direct
      ? ['Thank you, ' + firstName + '.', 'Your message is ready.', 'Send directly via:']
      : ['Thank you, ' + firstName + '.', 'I have your message.', 'I\u2019ll write back to'];
    var again = node('button', 'Write another message');
    turn(function () {
      var s = node('div', '', 'said'), who = node('span', firstName + '.', 'said-whole'), firstLine = node('p', 'Thank\u00a0you, ');
      firstLine.appendChild(who);
      s.append(firstLine, node('p', says[1]));
      if (direct) {
        var sub = node('p', says[2], 'said-sub');
        var actions = node('div', '', 'said-actions');
        var em = node('a', 'Open in Email \u2192', 'said-v');
        em.href = directMailHref(subject, lines);
        var wa = node('a', 'Send on WhatsApp \u2192', 'said-w');
        wa.href = directWaHref(lines);
        wa.target = '_blank';
        wa.rel = 'noopener';
        actions.append(em, wa);
        s.append(sub, actions);
      } else {
        var addr = node('span', v.email, 'said-whole');
        s.append(node('p', says[2]), addr);
        var kMail = (s.clientWidth - 2 * parseFloat(getComputedStyle(s).paddingLeft)) / addr.offsetWidth;
        if (kMail < 1) addr.style.fontSize = Math.max(.32, Math.floor(kMail * 100) / 100) + 'em';
        if (kMail < .32) addr.style.whiteSpace = 'normal';
      }
      card.appendChild(s);
      card.classList.add('turned');
      var kWho = (s.clientWidth - 2 * parseFloat(getComputedStyle(s).paddingLeft)) / who.offsetWidth;
      if (kWho < 1) who.style.fontSize = Math.max(.32, Math.floor(kWho * 100) / 100) + 'em';
      if (kWho < .32) who.style.whiteSpace = 'normal';
      contact.answer.textContent = '';
      contact.answer.append(node('p', (direct ? 'Ready to send. ' : 'Sent. ') + says.join(' '), 'vh'), again);
      contact.answer.hidden = false;
      contact.answer.focus({ preventScroll: true });
      if (form.getBoundingClientRect().top < 64) form.scrollIntoView({ block: 'start', behavior: page.calm ? 'auto' : 'smooth' });
    });
    contact.word.textContent = direct ? 'Ready' : 'Sent';
    form.classList.add('is-sent');
    again.type = 'button'; again.addEventListener('click', function () {
      var m = el(form, 'message'); turn(function () { card.classList.remove('turned'); var old = $('.said', card); if (old) old.remove(); m.focus({ preventScroll: true }); }, function () { bring(m.closest('.field')); });
      m.value = ''; $$('.chip input', form).forEach(function (c) { c.checked = false; }); contact.word.textContent = contact.idle; contact.answer.hidden = true; form.classList.remove('is-sent'); follow();
    });
    return true;
  });
  form.addEventListener('submit', function (e) { if (form.classList.contains('is-sent')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);

  /* ---------- Get CV: three questions in the small panel, then instant printable web resume + direct email request ---------- */
  var sheet = $('#cv-panel'), out = $('.cv-done', sheet), start = $('input', sheet);
  $$('.cv').forEach(function (a) {
    a.setAttribute('role', 'button'); a.setAttribute('aria-haspopup', 'dialog'); a.setAttribute('aria-controls', 'cv-panel');
    a.addEventListener('click', function (e) { e.preventDefault(); page.open(sheet, a); if (matchMedia('(pointer: fine)').matches) (sheet.classList.contains('is-given') ? out : start).focus({ preventScroll: true }); });
    a.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); a.click(); } });
  });
  serve($('#cv-form'), function (v, res) {
    out.textContent = '';
    var firstName = v.name.split(/\s+/)[0];
    var a = node('a', 'Open printable web resume \u2192');
    a.href = 'resume.html'; a.target = '_blank'; a.rel = 'noopener'; a.className = 'btn btn-full';
    var em = node('a', 'Also email this CV request \u2192', 'plain cv-mail-link');
    em.href = directMailHref('CV Request — ' + v.name, [
      'Hi Ayush,',
      '',
      'Please share your latest CV.',
      '',
      '— ' + v.name,
      v.who ? 'Company/LinkedIn: ' + v.who : '',
      'Email: ' + v.email
    ]);
    var msg = res && res.local
      ? 'Thank you, ' + firstName + '. Your printable CV is ready below \u2014 or email me for the PDF directly.'
      : 'Thank you, ' + firstName + '. I\u2019ll get back to you by email with my CV.';
    out.append(node('p', msg), a, em);
    out.hidden = false; sheet.classList.add('is-given'); out.focus({ preventScroll: true }); return true;
  });
})();
