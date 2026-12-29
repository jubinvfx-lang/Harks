// Mobile navigation toggle
const menuToggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav');
if (menuToggle && nav) {
  menuToggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuToggle.setAttribute('aria-expanded', String(open));
  });
  nav.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      nav.classList.remove('open');
      menuToggle.setAttribute('aria-expanded', 'false');
    });
  });
}

// Dynamic copyright year
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = String(Math.max(2027, new Date().getFullYear()));

// Progressive-enhancement staggered scroll reveal (never hides content if JS/observer lags)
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
  els.forEach((el, idx) => {
    // Stagger sibling cards in grids cleanly
    const parent = el.parentElement;
    if (parent) {
      const sibIdx = Array.from(parent.children).indexOf(el);
      if (sibIdx > 0 && sibIdx < 8) {
        el.style.transitionDelay = `${sibIdx * 70}ms`;
      }
    }
    const rect = el.getBoundingClientRect();
    if (rect.top > window.innerHeight * 0.98) {
      el.classList.add('pre-anim');
    }
    observer.observe(el);
  });
}

// Top scroll-progress bar + header active nav scroll-spy
const progressBar = document.getElementById('scroll-progress');
const spyLinks = document.querySelectorAll('.nav a[href^="#"]');
const spySections = ['services', 'work', 'pricing', 'course', 'about', 'contact']
  .map(id => document.getElementById(id))
  .filter(Boolean);

function updateScrollUI() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const pct = Math.min(100, Math.max(0, (window.scrollY / max) * 100));
  if (progressBar) progressBar.style.width = `${pct}%`;

  const y = window.scrollY + 180;
  let current = '';
  spySections.forEach(sec => {
    if (sec.offsetTop <= y) current = sec.id;
  });
  spyLinks.forEach(a => {
    const href = a.getAttribute('href');
    if (href && href !== '#contact') {
      a.classList.toggle('active', href === `#${current}`);
    }
  });
}
window.addEventListener('scroll', updateScrollUI, { passive: true });
updateScrollUI();

// Interactive desktop hero parallax following cursor
const heroArt = document.querySelector('.hero-art');
const markStage = document.querySelector('.mark-stage');
if (heroArt && markStage && window.matchMedia('(pointer: fine)').matches) {
  heroArt.addEventListener('mousemove', e => {
    const r = heroArt.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    markStage.style.transform = `translate3d(${nx * 18}px, ${ny * 14}px, 0)`;
  });
  heroArt.addEventListener('mouseleave', () => {
    markStage.style.transition = 'transform 0.45s cubic-bezier(0.22,1,0.36,1)';
    markStage.style.transform = 'translate3d(0, 0, 0)';
    setTimeout(() => { markStage.style.transition = ''; }, 460);
  });
}

// Cursor spotlight glow on service & pricing cards
document.querySelectorAll('.service-card, .price-card').forEach(card => {
  card.addEventListener('mousemove', e => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  });
});

// Interactive pricing tabs (Shoot + Edit / Editing-Only / Full Retainers) with smooth enter animation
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
        void p.offsetWidth; // trigger reflow to replay animation cleanly
        p.classList.add('panel-enter');
      }
    });
  });
});

// Auto-prefill enquiry form when a user clicks any package button
document.querySelectorAll('.quote-link').forEach(link => {
  link.addEventListener('click', () => {
    const service = document.getElementById('service');
    const message = document.getElementById('message');
    const plan = link.dataset.plan || '';
    if (service && plan) {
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
  });
});

// Shared helper to collect validated form payload
function getEnquiryPayload() {
  const name = (document.getElementById('name')?.value || '').trim();
  const phone = (document.getElementById('phone')?.value || '').trim();
  const service = (document.getElementById('service')?.value || 'General enquiry').trim();
  const message = (document.getElementById('message')?.value || '').trim();
  return { name, phone, service, message };
}

// Primary submit -> pre-filled WhatsApp message (highest conversion on mobile!)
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

// ₹99 Editing Course: UPI app & QR download tracking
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

// Auto-prefill enquiry form when contact.html is opened with ?plan=...
const planParam = new URLSearchParams(window.location.search).get('plan');
if (planParam) {
  prefillEnquiryPlan(planParam);
}

// Learn Editing pop-up notice: clicking or closing navigates to the dedicated ₹99 payment page (course.html)
const editingNotice = document.getElementById('editing-notice');
const editingNoticeCard = document.getElementById('editing-notice-card');
const editingNoticeClose = document.getElementById('editing-notice-close');
const editingNoticeCta = document.getElementById('editing-notice-cta');

if (editingNotice && !legacyTarget) {
  const NOTICE_KEY = 'harks_editing_notice_seen';
  let noticeSeen = false;
  try { noticeSeen = sessionStorage.getItem(NOTICE_KEY) === '1'; } catch (_) {}

  let noticeHandled = false;
  function dismissNoticeAndGo(action) {
    if (noticeHandled) return;
    noticeHandled = true;
    try { sessionStorage.setItem(NOTICE_KEY, '1'); } catch (_) {}
    editingNotice.classList.remove('open');
    editingNotice.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('notice-open');
    trackEvent('editing_notice_action', { action });
    window.location.href = 'course.html';
  }

  function showEditingNotice() {
    editingNotice.classList.add('open');
    editingNotice.setAttribute('aria-hidden', 'false');
    document.body.classList.add('notice-open');
    if (editingNoticeCta) editingNoticeCta.focus({ preventScroll: true });
    trackEvent('editing_notice_impression');
  }

  if (!noticeSeen) {
    setTimeout(showEditingNotice, 500);
  }

  if (editingNoticeClose) {
    editingNoticeClose.addEventListener('click', e => {
      e.stopPropagation();
      dismissNoticeAndGo('close_button');
    });
  }
  if (editingNoticeCta) {
    editingNoticeCta.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      dismissNoticeAndGo('cta_button');
    });
  }
  if (editingNoticeCard) {
    editingNoticeCard.addEventListener('click', () => {
      dismissNoticeAndGo('card_tap');
    });
  }
  editingNotice.addEventListener('click', e => {
    if (e.target === editingNotice) dismissNoticeAndGo('backdrop');
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && editingNotice.classList.contains('open')) {
      dismissNoticeAndGo('escape');
    }
  });
}

// Smart sticky 01-06 tabs bar: hide on scroll down, pop back on scroll up
const topOptionsStrip = document.getElementById('top-options-strip');
if (topOptionsStrip) {
  let lastY = window.scrollY;
  let ticking = false;
  let isHidden = false;

  function setStripHidden(hide) {
    if (hide === isHidden) return;
    isHidden = hide;
    topOptionsStrip.classList.toggle('strip-hidden', hide);
    if (!hide) {
      topOptionsStrip.classList.remove('strip-pop');
      void topOptionsStrip.offsetWidth;
      topOptionsStrip.classList.add('strip-pop');
    }
  }

  function handleStripScroll() {
    const y = Math.max(0, window.scrollY);
    const delta = y - lastY;
    if (y <= 110) {
      setStripHidden(false);
    } else if (delta > 6) {
      setStripHidden(true);
    } else if (delta < -4) {
      setStripHidden(false);
    }
    lastY = y;
    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(handleStripScroll);
      ticking = true;
    }
  }, { passive: true });

  // Reveal strip immediately if focused via keyboard navigation
  topOptionsStrip.addEventListener('focusin', () => setStripHidden(false));
}
