/* Progressive enhancement: all primary content and links work without JavaScript. */
(() => {
  'use strict';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let motionPaused = reducedMotion.matches;
  const updateMotion = () => {
    document.documentElement.classList.toggle('motion-paused', motionPaused);
  };
  window.ayrasoftMotionPaused = () => motionPaused;
  reducedMotion.addEventListener('change', e => { motionPaused = e.matches; updateMotion(); });
  updateMotion();
  document.querySelectorAll('[data-year]').forEach(el => el.textContent = String(new Date().getFullYear()));

  // Duplicate the logo rail visually; assistive technology sees each client once.
  const marquee = document.querySelector('.client-marquee');
  if (marquee) {
    const logos = marquee.querySelector('.client-logos');
    const clone = logos.cloneNode(true);
    clone.classList.add('marquee-clone');
    clone.setAttribute('aria-hidden', 'true');
    clone.inert = true;
    clone.querySelectorAll('a').forEach(link => link.tabIndex = -1);
    marquee.querySelector('.client-track').append(clone);
    marquee.classList.add('marquee-ready');
  }

  const header = document.querySelector('.site-header');
  const menuButton = document.querySelector('.menu-toggle');
  const mobileNav = document.querySelector('.mobile-nav');
  const setMenu = (open, returnFocus = false) => {
    if (!menuButton || !mobileNav) return;
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    mobileNav.hidden = !open;
    document.body.classList.toggle('menu-open', open);
    if (open) mobileNav.querySelector('a')?.focus();
    else if (returnFocus) menuButton.focus();
  };
  menuButton?.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
  mobileNav?.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => {
    if (menuButton?.getAttribute('aria-expanded') !== 'true') return;
    if (e.key === 'Escape') { setMenu(false, true); return; }
    if (e.key === 'Tab') {
      const links = [...mobileNav.querySelectorAll('a')];
      const first = menuButton, last = links.at(-1);
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  matchMedia('(min-width: 801px)').addEventListener('change', e => { if (e.matches) setMenu(false); });
  let scrollPending = false;
  const onScroll = () => {
    if (scrollPending) return;
    scrollPending = true;
    requestAnimationFrame(() => { header?.classList.toggle('scrolled', scrollY > 10); scrollPending = false; });
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('visible');
      entry.target.classList.remove('will-reveal');
      revealObserver.unobserve(entry.target);
    }), { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
    document.querySelectorAll('.reveal').forEach(el => {
      if (el.getBoundingClientRect().top < innerHeight || motionPaused) el.classList.add('visible');
      else { el.classList.add('will-reveal'); revealObserver.observe(el); }
    });
  }

  const serviceInfo = {
    web: { kicker: 'WEB DEVELOPMENT', title: 'Web Development', description: 'We design and develop websites and web applications that support your business goals. From a company website to an e-commerce store or a custom portal, we focus on clear user journeys, responsive design, and dependable performance.', items: ['Company, brand, and portfolio websites', 'E-commerce storefronts and payment integrations', 'Custom web applications and business portals', 'Responsive design, accessibility, and performance', 'Technical SEO and search-friendly content structure'], service: 'Web Development' },
    mobile: { kicker: 'MOBILE APP DEVELOPMENT', title: 'Mobile App Development', description: 'We create Android and iOS applications around the needs of your users. From the first prototype to release, we bring interface design, application logic, and service integrations together in a cohesive mobile experience.', items: ['Android and iOS application development', 'Native and cross-platform mobile experiences', 'Mobile interface design and interactive prototypes', 'API integrations and connected app workflows', 'Testing, release preparation, and technical handover'], service: 'Mobile App Development' },
    software: { kicker: 'CUSTOM & EMBEDDED SOFTWARE', title: 'Custom Software Development', description: 'We engineer software around your requirements—from business platforms, desktop apps, AI automation, and cloud systems to embedded firmware and connected IoT devices. We define the architecture, build the solution, and test how every component works together.', items: ['Custom business software, AI & automation platforms', 'Desktop applications, cloud & system integrations', 'Embedded software and firmware development', 'IoT, device communication, and hardware interfacing', 'Requirements planning, testing, and technical handover'], service: 'Custom Software Development (including embedded)' }
  };
  const dialog = document.querySelector('#service-dialog');
  let selectedService = '';
  document.querySelectorAll('[data-service]').forEach(button => button.addEventListener('click', () => {
    const info = serviceInfo[button.dataset.service];
    if (!dialog || !info) return;
    document.querySelector('#dialog-kicker').textContent = info.kicker;
    document.querySelector('#dialog-title').textContent = info.title;
    document.querySelector('#dialog-description').textContent = info.description;
    const list = document.querySelector('#dialog-list');
    list.replaceChildren(...info.items.map(item => { const li = document.createElement('li'); li.textContent = item; return li; }));
    selectedService = info.service;
    dialog.showModal();
    document.body.classList.add('dialog-open');
  }));
  dialog?.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog?.addEventListener('close', () => document.body.classList.remove('dialog-open'));
  dialog?.addEventListener('click', e => {
    const r = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
  });
  document.querySelector('#dialog-contact')?.addEventListener('click', () => {
    const select = document.querySelector('#inquiry-form [name=service]');
    if (select) select.value = selectedService;
    dialog.close();
  });

  const form = document.querySelector('#inquiry-form');
  let inquiry = '';
  form?.addEventListener('submit', e => {
    e.preventDefault();
    const nameField = form.elements.namedItem('name');
    const messageField = form.elements.namedItem('message');
    nameField.setCustomValidity(nameField.value.trim() ? '' : 'Please enter your name.');
    messageField.setCustomValidity(messageField.value.trim().length >= 10 ? '' : 'Please share at least 10 characters about your project.');
    if (!form.reportValidity()) return;
    const values = Object.fromEntries(new FormData(form));
    inquiry = 'Hello AyraSoft,\n\nI would like to discuss a project.\n\nName: ' + values.name.trim() + '\nEmail: ' + values.email.trim() + '\nCompany: ' + (values.company.trim() || 'Not specified') + '\nService: ' + values.service + '\n\n' + values.message.trim();
    const subject = 'Project inquiry — ' + values.service;
    document.querySelector('#form-status').textContent = 'Your inquiry is ready. Send it from your email app, or use one of the options below. Nothing has been sent yet.';
    document.querySelector('#inquiry-fallback').hidden = false;
    document.querySelector('#whatsapp-inquiry').href = 'https://wa.me/917306201272?text=' + encodeURIComponent(inquiry);
    location.href = 'mailto:ayrasoftglobal@gmail.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(inquiry);
  });
  form?.addEventListener('input', e => { if ('setCustomValidity' in e.target) e.target.setCustomValidity(''); });
  document.querySelector('#copy-inquiry')?.addEventListener('click', async e => {
    try {
      await navigator.clipboard.writeText(inquiry);
      e.target.textContent = 'Inquiry copied';
      document.querySelector('#form-status').textContent = 'Copied. Paste your inquiry into an email to ayrasoftglobal@gmail.com.';
    } catch {
      document.querySelector('#form-status').textContent = 'Clipboard access is unavailable. You can use the WhatsApp option or email ayrasoftglobal@gmail.com directly.';
    }
  });
  document.querySelectorAll('video').forEach(video => {
    video.addEventListener('play', () => document.querySelectorAll('video').forEach(other => { if (other !== video) other.pause(); }));
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) document.querySelectorAll('video').forEach(video => video.pause()); });
})();
