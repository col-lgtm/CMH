const pages = [
  ["Venue hire","/venue-hire/"],
  ["Celebrations","/celebrations/"],
  ["Meetings","/meetings/"],
  ["What’s on","/whats-on/"],
  ["Gallery","/gallery/"],
  ["Visit","/visit-accessibility/"],
  ["Freemasonry","/freemasonry/"]
];
const path = window.location.pathname;
const active = href => path.startsWith(href) ? ' aria-current="page"' : '';
const header = `
  <a class="skip-link" href="#main">Skip to main content</a>
  <header class="site-header">
    <div class="container header-bar">
      <a class="brand" href="/" aria-label="Cunliffe Hall home">
        <img class="brand-mark-image" src="/assets/header-monogram.svg" alt="" width="54" height="54" aria-hidden="true">
        <span class="brand-copy"><span class="brand-name">Cunliffe Hall</span><span class="brand-place">Chorley, Lancashire</span></span>
      </a>
      <nav class="desktop-nav" aria-label="Main navigation">
        ${pages.map(([label,href]) => `<a href="${href}"${active(href)}>${label}</a>`).join('')}
        <a class="btn btn-primary" href="/enquire/">Check a date</a>
      </nav>
      <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="mobile-menu" aria-label="Open menu"><span></span></button>
    </div>
  </header>
  <div class="mobile-menu" id="mobile-menu">
    <nav aria-label="Mobile navigation">
      ${pages.map(([label,href]) => `<a href="${href}"${active(href)}>${label}</a>`).join('')}
      <a class="btn btn-primary" href="/enquire/">Check a date</a>
    </nav>
  </div>`;
const footer = `
  <section class="cta-band">
    <div class="container cta-grid">
      <h2>Let’s find the right space for your date.</h2>
      <div class="cta-actions"><a class="btn btn-light" href="/enquire/">Make an enquiry</a><a class="btn btn-outline" href="tel:+441257270940">Call 01257 270940</a></div>
    </div>
  </section>
  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div class="footer-brand"><a class="brand" href="/" aria-label="Cunliffe Hall home"><img class="brand-mark-image" src="/assets/cunliffe-hall-masonic-logo.png" alt="" width="54" height="54" aria-hidden="true"><span class="brand-copy"><span class="brand-name">Cunliffe Hall</span><span class="brand-place">Chorley</span></span></a><p>A characterful town-centre venue for celebrations, meetings and live events.</p></div>
        <div><div class="footer-title">Plan</div><div class="footer-links"><a href="/venue-hire/">Venue hire</a><a href="/celebrations/">Celebrations</a><a href="/meetings/">Meetings</a><a href="/enquire/">Enquire</a></div></div>
        <div><div class="footer-title">Explore</div><div class="footer-links"><a href="/whats-on/">What’s on</a><a href="/gallery/">Gallery</a><a href="/visit-accessibility/">Visit & accessibility</a><a href="/freemasonry/">About Freemasonry</a><a href="/privacy/">Privacy</a></div></div>
        <div><div class="footer-title">Contact</div><div class="footer-links"><a href="tel:+441257270940">01257 270940</a><span>Cunliffe Street<br>Chorley PR7 2BE</span><a href="https://www.facebook.com/CunliffeHallChorley/" target="_blank" rel="noopener">Facebook ↗</a></div></div>
      </div>
      <div class="footer-bottom"><span>© <span data-year></span> Cunliffe Hall. All rights reserved.</span><span>Cunliffe Hall is also home to Chorley Masonic Hall.</span></div>
    </div>
  </footer>`;
document.querySelector('[data-site-header]')?.insertAdjacentHTML('afterbegin',header);
document.querySelector('[data-site-footer]')?.insertAdjacentHTML('afterbegin',footer);
document.querySelectorAll('[data-year]').forEach(el => el.textContent = new Date().getFullYear());
const siteHeader=document.querySelector('.site-header');
const setHeaderState=()=>siteHeader?.classList.toggle('scrolled',window.scrollY>24);
setHeaderState();
window.addEventListener('scroll',setHeaderState,{passive:true});
const toggle=document.querySelector('.menu-toggle');
const mobile=document.querySelector('.mobile-menu');
toggle?.addEventListener('click',()=>{const open=toggle.getAttribute('aria-expanded')==='true';toggle.setAttribute('aria-expanded',String(!open));mobile?.classList.toggle('open',!open);document.body.classList.toggle('menu-open',!open)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mobile?.classList.contains('open')){mobile.classList.remove('open');document.body.classList.remove('menu-open');toggle?.setAttribute('aria-expanded','false');toggle?.focus()}});
const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('visible');observer.unobserve(entry.target)}}),{threshold:.12});
document.querySelectorAll('.reveal').forEach(el=>observer.observe(el));
const enquiryForm=document.querySelector('#enquiry-form');
enquiryForm?.addEventListener('submit',e=>{
  e.preventDefault();
  if(!enquiryForm.reportValidity()) return;
  const data=new FormData(enquiryForm);
  const lines=[...data.entries()].map(([key,value])=>`${key}: ${value}`);
  const subject=encodeURIComponent(`Cunliffe Hall enquiry — ${data.get('occasion')||'venue hire'}`);
  const body=encodeURIComponent(lines.join('\n'));
  const status=document.querySelector('.form-status');
  if(status){status.classList.add('show');status.textContent='Your enquiry has been prepared. Your email app will open so you can choose where to send it.'}
  window.location.href=`mailto:?subject=${subject}&body=${body}`;
});
