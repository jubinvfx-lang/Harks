// Mobile navigation toggle with body scroll lock
const menuToggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav');
if (menuToggle && nav) {
  function setNavOpen(open) {
    nav.classList.toggle('open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    document.body.classList.toggle('nav-open', open);
  }
  menuToggle.addEventListener('click', () => {
    setNavOpen(!nav.classList.contains('open'));
  });
  nav.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => setNavOpen(false));
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      setNavOpen(false);
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 900 && nav.classList.contains('open')) {
      setNavOpen(false);
    }
  });
}

// Dynamic copyright year
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = String(Math.max(2027, new Date().getFullYear()));

// Progressive-enhancement staggered scroll reveal
if ('IntersectionObserver' in window) {
  const els = document.querySelectorAll('.reveal');
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.remove('pre-anim');
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });

  els.forEach(el => {
    const parent = el.parentElement;
    if (parent) {
      const sibIdx = Array.from(parent.children).indexOf(el);
      if (sibIdx > 0 && sibIdx < 8) {
        el.style.transitionDelay = `${sibIdx * 65}ms`;
      }
    }
    const rect = el.getBoundingClientRect();
    if (rect.top > window.innerHeight * 0.96) {
      el.classList.add('pre-anim');
    }
    observer.observe(el);
  });
}

// Top scroll-progress bar + smooth full-bleed strip parallax
const progressBar = document.getElementById('scroll-progress');
const parallaxItems = Array.from(document.querySelectorAll('[data-parallax]'));
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let scrollTicking = false;

function updateScrollUI() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const pct = Math.min(100, Math.max(0, (window.scrollY / max) * 100));
  if (progressBar) progressBar.style.width = `${pct}%`;

  if (!reducedMotion && parallaxItems.length) {
    const vh = window.innerHeight || 800;
    parallaxItems.forEach(img => {
      const strip = img.closest('.editorial-strip');
      if (!strip) return;
      const rect = strip.getBoundingClientRect();
      if (rect.bottom < -120 || rect.top > vh + 120) return;
      const speed = parseFloat(img.dataset.parallax || '0.14');
      const centerOffset = rect.top + rect.height / 2 - vh / 2;
      const shift = Math.max(-72, Math.min(72, -centerOffset * speed));
      img.style.setProperty('--parallax-y', `${shift.toFixed(1)}px`);
    });
  }

  scrollTicking = false;
}

window.addEventListener('scroll', () => {
  if (!scrollTicking) {
    window.requestAnimationFrame(updateScrollUI);
    scrollTicking = true;
  }
}, { passive: true });
window.addEventListener('resize', updateScrollUI, { passive: true });
updateScrollUI();

// Interactive pricing tabs (Shoot + Edit / Editing-Only / Full Retainers)
const tabBtns = document.querySelectorAll('.tab-btn');
const panels = document.querySelectorAll('[data-panel]');
tabBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    tabBtns.forEach(b => {
      const active = b === btn;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    panels.forEach(p => {
      const show = p.dataset.panel === target;
      p.classList.toggle('hidden', !show);
      if (show) {
        p.classList.remove('panel-enter');
        void p.offsetWidth;
        p.classList.add('panel-enter');
      }
    });
  });
});

// Shared helper to prefill contact form service & message
function prefillEnquiryPlan(plan) {
  if (!plan) return;
  const service = document.getElementById('service');
  const message = document.getElementById('message');
  if (service) {
    for (const opt of service.options) {
      if (opt.textContent.trim() === plan.trim()) {
        service.value = opt.value || opt.textContent;
        break;
      }
    }
  }
  if (message && !message.value.trim()) {
    message.value = `Hi HARKS, I'm interested in ${plan}. Please share the next steps!`;
  }
}

document.querySelectorAll('.quote-link').forEach(link => {
  link.addEventListener('click', () => {
    prefillEnquiryPlan(link.dataset.plan || '');
  });
});

const planParam = new URLSearchParams(window.location.search).get('plan');
if (planParam) {
  prefillEnquiryPlan(planParam);
}

// Shared helper to collect validated form payload
function getEnquiryPayload() {
  const name = (document.getElementById('name')?.value || '').trim();
  const phone = (document.getElementById('phone')?.value || '').trim();
  const service = (document.getElementById('service')?.value || 'General enquiry').trim();
  const message = (document.getElementById('message')?.value || '').trim();
  return { name, phone, service, message };
}

// Primary submit -> pre-filled WhatsApp message
const form = document.getElementById('enquiry-form');
const statusEl = document.getElementById('form-status');
if (form) {
  form.addEventListener('submit', event => {
    event.preventDefault();
    const { name, phone, service, message } = getEnquiryPayload();
    const text = [
      `Hi HARKS! I'm ${name}.`,
      `Contact: ${phone}`,
      `Package / Service: ${service}`,
      '',
      message
    ].join('\n');
    const waUrl = `https://wa.me/916374915615?text=${encodeURIComponent(text)}`;
    if (statusEl) statusEl.textContent = 'Opening WhatsApp with your project enquiry…';
    window.open(waUrl, '_blank', 'noopener');
  });
}

// Secondary button -> email draft fallback
const emailBtn = document.getElementById('send-email-btn');
if (emailBtn && form) {
  emailBtn.addEventListener('click', () => {
    if (!form.reportValidity()) return;
    const { name, phone, service, message } = getEnquiryPayload();
    const subject = `HARKS Project Enquiry — ${name}`;
    const body = [
      'Hello HARKS,',
      '',
      `Name: ${name}`,
      `Contact: ${phone}`,
      `Package / Service: ${service}`,
      '',
      'Project details:',
      message
    ].join('\n');
    if (statusEl) statusEl.textContent = 'Opening your email app with the enquiry details…';
    window.location.href = `mailto:jubinvfx@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
}

// Lightweight Google Analytics / Tag Manager event tracking (no PII sent)
function trackEvent(eventName, params = {}) {
  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, params);
  }
}

document.querySelectorAll('a[href*="wa.me"]').forEach(el => {
  el.addEventListener('click', () => {
    trackEvent('whatsapp_click', {
      link_location: el.classList.contains('floating-whatsapp') ? 'floating_button' : 'page_link'
    });
  });
});

document.querySelectorAll('a[href*="instagram.com"]').forEach(el => {
  el.addEventListener('click', () => {
    trackEvent('instagram_click', { link_url: el.href });
  });
});

document.querySelectorAll('a[href$=".pdf"]').forEach(el => {
  el.addEventListener('click', () => {
    trackEvent('rate_card_download', { file_name: 'HARKS-Rate-Card-2027.pdf' });
  });
});

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    trackEvent('pricing_tab_click', { tab: btn.dataset.tab || 'unknown' });
  });
});

document.querySelectorAll('.quote-link').forEach(link => {
  link.addEventListener('click', () => {
    trackEvent('package_select', { plan: link.dataset.plan || 'unknown' });
  });
});

if (form) {
  form.addEventListener('submit', () => {
    const service = (document.getElementById('service')?.value || 'General enquiry').trim();
    trackEvent('enquiry_submit_whatsapp', { service });
  });
}

if (emailBtn && form) {
  emailBtn.addEventListener('click', () => {
    if (!form.checkValidity()) return;
    const service = (document.getElementById('service')?.value || 'General enquiry').trim();
    trackEvent('enquiry_submit_email', { service });
  });
}

// ₹99 Editing Course: Copy UPI ID with clipboard fallback
const copyUpiBtn = document.getElementById('copy-upi-btn');
const upiIdText = document.getElementById('upi-id-text');
if (copyUpiBtn && upiIdText) {
  copyUpiBtn.addEventListener('click', async () => {
    const upi = upiIdText.textContent.trim();
    let copied = false;
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(upi);
        copied = true;
      } catch (_) {}
    }
    if (!copied) {
      const tmp = document.createElement('textarea');
      tmp.value = upi;
      tmp.setAttribute('readonly', '');
      tmp.style.position = 'fixed';
      tmp.style.opacity = '0';
      document.body.appendChild(tmp);
      tmp.select();
      try { copied = document.execCommand('copy'); } catch (_) {}
      document.body.removeChild(tmp);
    }
    copyUpiBtn.textContent = copied ? 'Copied!' : 'Select ID';
    copyUpiBtn.classList.toggle('copied', copied);
    trackEvent('course_upi_copy', { ok: copied });
    setTimeout(() => {
      copyUpiBtn.textContent = 'Copy';
      copyUpiBtn.classList.remove('copied');
    }, 2200);
  });
}

const upiPayLink = document.getElementById('upi-pay-link');
if (upiPayLink) {
  upiPayLink.addEventListener('click', () => {
    trackEvent('course_upi_pay_click', { amount: 99 });
  });
}

const downloadQrBtn = document.getElementById('download-qr-btn');
if (downloadQrBtn) {
  downloadQrBtn.addEventListener('click', () => {
    trackEvent('course_qr_download', { file_name: 'HARKS-99-Editing-Course-QR.png' });
  });
}

// ₹99 Editing Course: Confirm seat via pre-filled WhatsApp message
const courseForm = document.getElementById('course-form');
const courseStatusEl = document.getElementById('course-form-status');
if (courseForm) {
  courseForm.addEventListener('submit', event => {
    event.preventDefault();
    const name = (document.getElementById('course-name')?.value || '').trim();
    const phone = (document.getElementById('course-phone')?.value || '').trim();
    const level = (document.getElementById('course-level')?.value || 'Beginner').trim();
    const utr = (document.getElementById('course-utr')?.value || '').trim();

    const lines = [
      'Hi HARKS! I paid ₹99 for the Editing Course.',
      `Name: ${name}`,
      `WhatsApp: ${phone}`,
      `Editing level / app: ${level}`
    ];
    if (utr) lines.push(`UPI Transaction ID / UTR: ${utr}`);
    lines.push('', 'Attaching my ₹99 payment screenshot here — please confirm my seat!');

    const waUrl = `https://wa.me/916374915615?text=${encodeURIComponent(lines.join('\n'))}`;
    if (courseStatusEl) {
      courseStatusEl.textContent = 'Opening WhatsApp — attach your ₹99 payment screenshot to confirm your seat!';
    }
    trackEvent('course_enroll_whatsapp', { level });
    window.open(waUrl, '_blank', 'noopener');
  });
}

// Legacy single-page hash redirect on homepage -> dedicated pages
const legacyHashMap = {
  '#services': 'services.html',
  '#work': 'work.html',
  '#pricing': 'pricing.html',
  '#course': 'course.html',
  '#about': 'about.html',
  '#contact': 'contact.html'
};
const isHomePage = document.body?.dataset?.page === 'home';
const legacyTarget = isHomePage ? legacyHashMap[window.location.hash] : null;
if (legacyTarget) {
  window.location.replace(legacyTarget);
}

// Learn Editing pop-up notice: close cleanly to keep browsing, CTA navigates to course.html
const editingNotice = document.getElementById('editing-notice');
const editingNoticeClose = document.getElementById('editing-notice-close');
const editingNoticeCta = document.getElementById('editing-notice-cta');

if (editingNotice && !legacyTarget) {
  const NOTICE_KEY = 'harks_editing_notice_seen';
  let noticeSeen = false;
  try { noticeSeen = sessionStorage.getItem(NOTICE_KEY) === '1'; } catch (_) {}

  function closeNotice(action) {
    try { sessionStorage.setItem(NOTICE_KEY, '1'); } catch (_) {}
    editingNotice.classList.remove('open');
    editingNotice.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('notice-open');
    trackEvent('editing_notice_action', { action });
  }

  function showEditingNotice() {
    editingNotice.classList.add('open');
    editingNotice.setAttribute('aria-hidden', 'false');
    document.body.classList.add('notice-open');
    if (editingNoticeCta) editingNoticeCta.focus({ preventScroll: true });
    trackEvent('editing_notice_impression');
  }

  if (!noticeSeen) {
    setTimeout(showEditingNotice, 900);
  }

  if (editingNoticeClose) {
    editingNoticeClose.addEventListener('click', () => closeNotice('close_button'));
  }
  if (editingNoticeCta) {
    editingNoticeCta.addEventListener('click', () => closeNotice('cta_button'));
  }
  editingNotice.addEventListener('click', e => {
    if (e.target === editingNotice) closeNotice('backdrop');
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && editingNotice.classList.contains('open')) {
      closeNotice('escape');
    }
  });
}
