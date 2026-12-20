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

// Progressive-enhancement scroll reveal (never hides content if JS/observer lags)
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
    const rect = el.getBoundingClientRect();
    if (rect.top > window.innerHeight * 0.98) {
      el.classList.add('pre-anim');
    }
    observer.observe(el);
  });
}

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
    panels.forEach(p => p.classList.toggle('hidden', p.dataset.panel !== target));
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
