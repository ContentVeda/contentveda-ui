/* ============================================================
   ContentVeda UI Docs — JavaScript
   Tab switching, copy-to-clipboard, sidebar, live demos
   ============================================================ */

/* ── Theme ─────────────────────────────────────────────────
   Deliberately the same storage key, the same data-theme attribute and the
   same "follow the OS until told otherwise" rule as the docs site's
   themeStore. Both are served from docs.contentveda.com, so sharing the key
   means a reader who picked a theme there arrives here with it already set.

   The attribute is applied before first paint by an inline script in the page
   head, not here — by the time this file runs the page has already painted,
   and a theme applied at that point is a visible flash. */
const THEME_KEY = 'contentveda-theme';

// Same sun/moon line icons as the admin console's PublicNavbar and the docs
// site's DocsNav, not the ☀/☾ glyphs this used to swap in via textContent.
// Those render from whatever font the visitor's OS ships, so their weight and
// baseline never quite matched the rest of this bar's icons, or the same
// toggle on the other two sites. One vector pair, reused everywhere, sidesteps
// that entirely — this is the one place among the three it's plain innerHTML
// rather than framework markup, since this file has no templating of its own.
const SUN_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" width="15" height="15" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z"/></svg>';
const MOON_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" width="15" height="15" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z"/></svg>';

function initTheme() {
  const btn = document.getElementById('theme-toggle');
  const root = document.documentElement;

  function label() {
    const dark = root.getAttribute('data-theme') === 'dark';
    if (!btn) return;
    // The icon shown is what the toggle switches *to*, same convention as
    // the other two sites: dark mode shows the sun (click to go light).
    btn.innerHTML = dark ? SUN_ICON : MOON_ICON;
    btn.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    btn.setAttribute('aria-pressed', String(dark));
  }

  label();

  btn?.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    label();
  });

  // Keep following the OS for as long as the reader has not chosen for
  // themselves — matching the docs site, where an explicit choice is exactly
  // what writing the key means.
  try {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e) => {
      if (localStorage.getItem(THEME_KEY)) return;
      root.setAttribute('data-theme', e.matches ? 'dark' : 'light');
      label();
    };
    mq.addEventListener ? mq.addEventListener('change', onChange) : mq.addListener(onChange);
  } catch (e) {}
}

/* ── Text Size ─────────────────────────────────────────────
   Four steps, stored as a name rather than a number so the CSS owns the actual
   percentages. 'md' is the default and is written as an empty attribute, which
   keeps the markup clean for the case almost everyone is in. */
const FONT_KEY = 'contentveda-font-scale';
const FONT_STEPS = ['sm', 'md', 'lg', 'xl'];

function initFontSize() {
  const root = document.documentElement;
  const dec = document.getElementById('font-dec');
  const inc = document.getElementById('font-inc');
  if (!dec || !inc) return;

  function currentIndex() {
    const v = root.getAttribute('data-font') || 'md';
    const i = FONT_STEPS.indexOf(v);
    return i === -1 ? 1 : i;
  }

  function apply(i) {
    const step = FONT_STEPS[i];
    if (step === 'md') root.removeAttribute('data-font');
    else root.setAttribute('data-font', step);
    try { localStorage.setItem(FONT_KEY, step); } catch (e) {}
    dec.disabled = i === 0;
    inc.disabled = i === FONT_STEPS.length - 1;
  }

  apply(currentIndex());

  dec.addEventListener('click', () => apply(Math.max(0, currentIndex() - 1)));
  inc.addEventListener('click', () => apply(Math.min(FONT_STEPS.length - 1, currentIndex() + 1)));
}

/* ── Sidebar Mobile Toggle ─────────────────────────────── */
function initSidebar() {
  const toggle = document.getElementById('sidebar-toggle');
  const sidebar = document.querySelector('.docs-sidebar');
  if (!toggle || !sidebar) return;

  // Dynamically add backdrop overlay if not present
  let backdrop = document.querySelector('.sidebar-backdrop');
  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.className = 'sidebar-backdrop';
    document.body.appendChild(backdrop);
  }

  // Prepend main section navigation into the mobile sidebar drawer.
  // The header's .cv-links row is hidden on mobile, so without this the
  // cross-product links would be unreachable there. This mirrors the docs
  // site's DocsNav, whose mobile drawer carries the same two groups.
  //
  // GitHub and npm are deliberately not repeated here — they're already in
  // this same sidebar's own "Resources" section, a few groups further down,
  // so adding them here would just be the same two links twice in one
  // drawer. Only Content API/GraphQL/Components/Main site are added: the
  // ones that are genuinely unreachable elsewhere once .cv-links (desktop)
  // hides, since nothing else on the page carries them.
  //
  // display:none above 768px in docs.css hides this block outside the
  // sidebar's own drawer breakpoint — without that, this injection (which
  // always runs, on every load) would put Content API/GraphQL/Components
  // above "Getting Started" on *desktop* too, duplicating the header's own
  // .cv-links row, which is only ever hidden below that width.
  const navContainer = sidebar.querySelector('.sidebar-nav');
  if (navContainer && !navContainer.querySelector('.sidebar-mobile-main-nav')) {
    const mainNav = document.createElement('div');
    mainNav.className = 'sidebar-mobile-main-nav';
    mainNav.style.borderBottom = '1px solid var(--border)';
    mainNav.style.marginBottom = '0.5rem';
    mainNav.style.paddingBottom = '0.5rem';
    mainNav.innerHTML = `
      <div class="sidebar-section-label">Documentation</div>
      <a class="sidebar-link" href="https://docs.contentveda.com/cms/api/"><span class="sidebar-link-icon">⚡</span> Content API</a>
      <a class="sidebar-link" href="https://docs.contentveda.com/cms/graphql/"><span class="sidebar-link-icon">◈</span> GraphQL</a>
      <a class="sidebar-link active" href="https://docs.contentveda.com/ui/"><span class="sidebar-link-icon">❖</span> Components</a>
      <div class="sidebar-section-label" style="margin-top:0.75rem;">Links</div>
      <a class="sidebar-link" href="https://contentveda.com"><span class="sidebar-link-icon">↗</span> Main site</a>
    `;
    navContainer.insertBefore(mainNav, navContainer.firstChild);
  }

  function openSidebar() {
    sidebar.classList.add('open');
    backdrop.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeSidebar() {
    sidebar.classList.remove('open');
    backdrop.classList.remove('open');
    document.body.style.overflow = '';
  }

  toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    if (sidebar.classList.contains('open')) {
      closeSidebar();
    } else {
      openSidebar();
    }
  });

  backdrop.addEventListener('click', closeSidebar);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar.classList.contains('open')) {
      closeSidebar();
    }
  });

  // Close when clicking any link inside the sidebar on mobile
  sidebar.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      if (window.innerWidth <= 768) {
        closeSidebar();
      }
    });
  });
}

/* ── Active Sidebar Link ───────────────────────────────── */
function initActiveLink() {
  const current = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.sidebar-link').forEach(link => {
    const href = link.getAttribute('href') || '';
    if (href === current || href.endsWith('/' + current)) {
      link.classList.add('active');
    }
  });
}

/* ── Framework Tabs ────────────────────────────────────── */
function initTabs() {
  document.querySelectorAll('.tabs-bar').forEach(bar => {
    bar.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const tabId = btn.dataset.tab;
        const container = btn.closest('.tab-group');
        if (!container) return;

        // Deactivate all
        container.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        container.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));

        // Activate selected
        btn.classList.add('active');
        const panel = container.querySelector(`[data-panel="${tabId}"]`);
        if (panel) panel.classList.add('active');

        // Update sandbox button labels to reflect selected framework.
        // fwName comes from a tab button's own textContent -- always one of
        // this page's own hardcoded framework names today, but CodeQL flags
        // any DOM text re-fed into innerHTML on principle, so it is set via
        // a separate text node rather than interpolated into an HTML string.
        const fwName = btn.textContent.trim();
        const fidBtn = container.querySelector('#jsfiddle-btn') || document.getElementById('jsfiddle-btn');
        const csBtn = container.querySelector('#codesandbox-btn') || document.getElementById('codesandbox-btn');
        if (fidBtn) {
          fidBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/></svg> ';
          fidBtn.appendChild(document.createTextNode(`Play ${fwName} in JSFiddle`));
        }
        if (csBtn) {
          csBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg> ';
          csBtn.appendChild(document.createTextNode(`Open ${fwName} in CodeSandbox`));
        }
      });
    });
  });
}

/* ── Copy to Clipboard ─────────────────────────────────── */
function initCopyButtons() {
  document.querySelectorAll('.copy-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const codeEl = btn.closest('.code-block')?.querySelector('pre');
      if (!codeEl) return;

      const text = codeEl.innerText;
      navigator.clipboard.writeText(text).then(() => {
        btn.textContent = '✓ Copied';
        btn.classList.add('copied');
        setTimeout(() => {
          btn.textContent = 'Copy';
          btn.classList.remove('copied');
        }, 2000);
      });
    });
  });
}

/* ── Install Banner Copy ───────────────────────────────── */
function initInstallCopy() {
  document.querySelectorAll('.install-copy').forEach(btn => {
    btn.addEventListener('click', () => {
      const cmd = btn.closest('.install-banner')?.querySelector('code')?.innerText;
      if (!cmd) return;
      navigator.clipboard.writeText(cmd).then(() => {
        btn.textContent = '✓ Copied';
        btn.classList.add('copied');
        setTimeout(() => {
          btn.textContent = '⎘ Copy';
          btn.classList.remove('copied');
        }, 2000);
      });
    });
  });
}

/* ── Timer Widget Live Demo ────────────────────────────── */
function initTimerDemo() {
  const el = document.getElementById('timer-demo');
  if (!el) return;

  const targetInput = document.getElementById('timer-target');
  let timerId = null;

  function tick() {
    const target = targetInput ? new Date(targetInput.value) : new Date(Date.now() + 86400000);
    const diff = target - new Date();
    const days    = Math.max(0, Math.floor(diff / 86400000));
    const hours   = Math.max(0, Math.floor((diff % 86400000) / 3600000));
    const minutes = Math.max(0, Math.floor((diff % 3600000)  / 60000));
    const seconds = Math.max(0, Math.floor((diff % 60000)    / 1000));

    ['days','hours','minutes','seconds'].forEach(unit => {
      const v = el.querySelector(`[data-unit="${unit}"]`);
      if (v) {
        const val = unit === 'days' ? days : unit === 'hours' ? hours : unit === 'minutes' ? minutes : seconds;
        if (v.textContent !== String(val)) v.textContent = val;
      }
    });
  }

  tick();
  timerId = setInterval(tick, 1000);
  window.addEventListener('beforeunload', () => clearInterval(timerId));

  if (targetInput) {
    targetInput.addEventListener('change', tick);
  }
}

/* ── SlidingBanner Live Demo ───────────────────────────── */
function initSliderDemo(id) {
  const el = document.getElementById(id);
  if (!el) return;

  const slides = el.querySelectorAll('.demo-slide');
  const dots   = el.querySelectorAll('.demo-dot');
  let current = 0;
  let timer = null;

  function goTo(i) {
    slides[current]?.classList.remove('active');
    dots[current]?.classList.remove('active');
    current = (i + slides.length) % slides.length;
    slides[current]?.classList.add('active');
    dots[current]?.classList.add('active');
  }

  function start() {
    timer = setInterval(() => goTo(current + 1), 3500);
  }

  function stop() { clearInterval(timer); }

  goTo(0);
  start();

  el.querySelector('.demo-arrow.prev')?.addEventListener('click', () => { stop(); goTo(current - 1); start(); });
  el.querySelector('.demo-arrow.next')?.addEventListener('click', () => { stop(); goTo(current + 1); start(); });

  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => { stop(); goTo(i); start(); });
  });

  el.addEventListener('mouseenter', stop);
  el.addEventListener('mouseleave', start);
}

/* ── AlternatingSlider Live Demo ───────────────────────── */
function initAltSliderDemo(id) {
  const el = document.getElementById(id);
  if (!el) return;

  const col1 = el.querySelector('#alt-col-1');
  const col2 = el.querySelector('#alt-col-2');
  const dots = el.querySelectorAll('.demo-dot');
  let currentSet = 0; // 0 or 1
  let timer = null;

  function goTo(i) {
    currentSet = i;
    // Track is 200% tall; each card is 50% of track (= 1 viewport height).
    // Set 0: col1 shows card 1 (Y: 0),   col2 shows card 2 (Y: -50%)
    // Set 1: col1 shows card 2 (Y: -50%), col2 shows card 1 (Y: 0)
    if (col1) col1.style.transform = `translateY(-${currentSet * 50}%)`;
    if (col2) col2.style.transform = `translateY(-${(1 - currentSet) * 50}%)`;

    dots.forEach((d, idx) => {
      d.classList.toggle('active', idx === currentSet);
    });
  }

  function start() {
    timer = setInterval(() => goTo(currentSet === 0 ? 1 : 0), 4000);
  }

  function stop() { clearInterval(timer); }

  start();

  el.querySelector('#alt-prev')?.addEventListener('click', () => { stop(); goTo(currentSet === 0 ? 1 : 0); start(); });
  el.querySelector('#alt-next')?.addEventListener('click', () => { stop(); goTo(currentSet === 0 ? 1 : 0); start(); });

  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => { stop(); goTo(i); start(); });
  });

  el.addEventListener('mouseenter', stop);
  el.addEventListener('mouseleave', start);
}

/* ── Shared live-demo code generation (JSFiddle + CodeSandbox) ──────────
   Both "Play in X" buttons need the exact same transform of the active
   tab's source sample into a runnable, CDN-only page — the CSS-import
   crash and the duplicate-React-instance bug (see comments below) apply
   identically to whichever sandbox loads the result, so this is generated
   once and handed to whichever submitter is clicked. */
function generateLiveDemoCode() {
  const activeTab = document.querySelector('.tab-panel.active');
  const framework = activeTab ? activeTab.dataset.panel : 'wc';
  const codeEl = activeTab?.querySelector('pre code');
  if (!codeEl) return null;

  let jsCode = '';
  let htmlCode = '';

  // The code samples use paths relative to the docs site (e.g. "../assets/img/...")
  // for its own placeholder images. Those don't resolve on a different origin
  // (jsfiddle.net, codesandbox.io), so rewrite them to absolute URLs.
  //
  // Resolved against the page docs.js is actually running on — document.baseURI,
  // not a hardcoded domain. This used to point at a GitHub Pages mirror
  // (contentveda.github.io/contentveda-ui), which was retired in favour of
  // docs.contentveda.com; every exported sandbox's images broke the day that
  // mirror went away, silently, because nothing here would ever notice a 404 on
  // an external host. Deriving the base from the current page instead means it
  // is correct on whatever host and whatever version tree serves this file —
  // docs.contentveda.com/ui/v0/, a future v1, a staging mirror, or a local
  // preview — with nothing here to go stale the next time hosting changes.
  //
  // Component pages reference "../assets/…" (one level up, from components/);
  // the landing page references "assets/…" directly. Capturing the whole
  // quoted path and resolving it via the URL constructor handles both forms
  // uniformly, rather than special-casing the optional "../".
  const rawCode = codeEl.innerText.replace(
    /(["'])((?:\.\.\/)?assets\/[^"'\s]+)\1/g,
    (match, quote, relPath) => quote + new URL(relPath, 'https://docs.contentveda.com/ui/v0/').href + quote
  );

  // `theme.css` only carries shared CSS variables/resets — each component's
  // actual layout/visual styles live in their own `src/styles/components/*.css`
  // file (exposed via the package's "./styles/*" export). The usage samples
  // (and this generator, until now) only ever linked theme.css, so the demo
  // rendered structurally correct but completely unstyled. Pull the PascalCase
  // component name straight out of its import path so we can link its
  // matching stylesheet too, for whichever framework tab is active.
  // Matches both forms the samples use: the bare specifier the React/Svelte
  // tabs import (@contentveda/ui/react/Banner) and the real file path the Web
  // Component tab points a <script src> at, which has to name the location
  // inside the published tarball because a raw path bypasses package exports.
  const componentNameMatch = rawCode.match(/@contentveda\/ui\/(?:react|webcomponents?|dist\/webcomponent\/dist)\/([A-Za-z0-9]+)/);
  const componentName = componentNameMatch ? componentNameMatch[1] : null;
  const componentCssLink = componentName
    ? `<link rel="stylesheet" href="https://unpkg.com/@contentveda/ui@latest/src/styles/components/${componentName}.css">\n`
    : '';

  let sandboxFiles = null;

  if (framework === 'react') {
    const REACT_VERSION = '18.3.1';
    jsCode = rawCode
      .replace(/import\s+['"]@contentveda\/ui\/theme\.css['"];?\n?/g, '')
      .replace(/from\s+['"]@contentveda\/ui\/(.*?)['"]/g, `from 'https://esm.sh/@contentveda/ui@latest/$1?deps=react@${REACT_VERSION},react-dom@${REACT_VERSION}'`)
      .replace(/import\s+['"]@contentveda\/ui\/(.*?)['"]/g, `import 'https://esm.sh/@contentveda/ui@latest/$1?deps=react@${REACT_VERSION},react-dom@${REACT_VERSION}'`);

    const jsxMatch = jsCode.match(/<([A-Z][a-zA-Z0-9]*)\b[^>]*(\/>|<\/[A-Z][a-zA-Z0-9]*>)/);
    const jsxComponent = jsxMatch ? jsxMatch[0] : '';

    htmlCode = `<div id="root"></div>

<!-- Load Theme -->
<link rel="stylesheet" href="https://unpkg.com/@contentveda/ui@latest/src/styles/theme.css">
${componentCssLink}
<!-- Use Babel Standalone to compile JSX natively while preserving ES Modules -->
<script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
<script type="text/babel" data-type="module">
import React from 'https://esm.sh/react@${REACT_VERSION}';
import { createRoot } from 'https://esm.sh/react-dom@${REACT_VERSION}/client';

${jsCode.replace(/<([A-Z][a-zA-Z0-9]*)\b[^>]*(\/>|<\/[A-Z][a-zA-Z0-9]*>)/, '')}

const root = createRoot(document.getElementById('root'));
root.render(${jsxComponent || '<div />'});
</script>`;

    jsCode = '';
    sandboxFiles = {
      'sandbox.config.json': { content: { template: 'static' } },
      'package.json': { content: { name: 'contentveda-ui-react-demo', version: '1.0.0', main: 'index.html' } },
      'index.html': { content: htmlCode }
    };
  } else if (framework === 'vue') {
    htmlCode = `<div id="app"></div>

<!-- Load Theme -->
<link rel="stylesheet" href="https://unpkg.com/@contentveda/ui@latest/src/styles/theme.css">
${componentCssLink}
<script src="https://unpkg.com/vue@3/dist/vue.global.prod.js"></script>
<script src="https://cdn.jsdelivr.net/npm/vue3-sfc-loader/dist/vue3-sfc-loader.js"></script>
<script>
const options = {
  moduleCache: { vue: Vue },
  async getFile(url) {
    if (url === './App.vue') return ${JSON.stringify(rawCode)};
    return fetch(url).then(res => res.text());
  },
  addStyle(textContent) {
    const style = Object.assign(document.createElement('style'), { textContent });
    document.head.appendChild(style);
  }
};
const { loadModule } = window['vue3-sfc-loader'];
loadModule('./App.vue', options).then(App => {
  Vue.createApp(App).mount('#app');
});
</script>`;
    jsCode = '';

    sandboxFiles = {
      'package.json': {
        content: JSON.stringify({
          name: 'contentveda-ui-vue-demo',
          private: true,
          version: '0.0.0',
          type: 'module',
          scripts: { dev: 'vite', build: 'vite build', preview: 'vite preview' },
          dependencies: {
            vue: '^3.4.0',
            '@contentveda/ui': 'latest'
          },
          devDependencies: {
            '@vitejs/plugin-vue': '^5.0.0',
            vite: '^5.0.0'
          }
        }, null, 2)
      },
      'vite.config.js': {
        content: `import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
export default defineConfig({
  plugins: [vue()]
});`
      },
      'index.html': {
        content: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>ContentVeda UI - Vue Demo</title>
  </head>
  <body style="background: #0f172a; color: #fff; padding: 20px;">
    <div id="app"></div>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>`
      },
      'src/main.js': {
        content: `import { createApp } from 'vue';
import App from './App.vue';
import '@contentveda/ui/theme.css';

createApp(App).mount('#app');`
      },
      'src/App.vue': { content: rawCode }
    };
  } else if (framework === 'svelte') {
    htmlCode = `<!-- Live Svelte / Universal Demo -->
<link rel="stylesheet" href="https://unpkg.com/@contentveda/ui@latest/src/styles/theme.css">
${componentCssLink}
<script type="module" src="https://unpkg.com/@contentveda/ui@latest/dist/webcomponent/dist/index.js"></script>

<div style="padding: 20px;">
  <p style="color:#94a3b8; font-size: 13px; margin-bottom:16px;">Svelte demo rendered via ContentVeda Universal Element:</p>
  <cv-${(componentName || 'component').replace(/([A-Z])/g, '-$1').toLowerCase().replace(/^-/, '')}></cv-${(componentName || 'component').replace(/([A-Z])/g, '-$1').toLowerCase().replace(/^-/, '')}>
</div>`;
    jsCode = '';

    sandboxFiles = {
      'package.json': {
        content: JSON.stringify({
          name: 'contentveda-ui-svelte-demo',
          private: true,
          version: '0.0.0',
          type: 'module',
          scripts: { dev: 'vite', build: 'vite build', preview: 'vite preview' },
          dependencies: { svelte: '^4.2.0', '@contentveda/ui': 'latest' },
          devDependencies: { '@sveltejs/vite-plugin-svelte': '^3.0.0', vite: '^5.0.0' }
        }, null, 2)
      },
      'vite.config.js': {
        content: `import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
export default defineConfig({ plugins: [svelte()] });`
      },
      'index.html': {
        content: `<!DOCTYPE html>
<html>
  <body style="background: #0f172a; color: #fff; padding: 20px;">
    <div id="app"></div>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>`
      },
      'src/main.js': {
        content: `import App from './App.svelte';
import '@contentveda/ui/theme.css';
const app = new App({ target: document.getElementById('app') });
export default app;`
      },
      'src/App.svelte': { content: rawCode }
    };
  } else if (framework === 'solid') {
    htmlCode = `<!-- Live Solid / Universal Demo -->
<link rel="stylesheet" href="https://unpkg.com/@contentveda/ui@latest/src/styles/theme.css">
${componentCssLink}
<script type="module" src="https://unpkg.com/@contentveda/ui@latest/dist/webcomponent/dist/index.js"></script>

<div style="padding: 20px;">
  <p style="color:#94a3b8; font-size: 13px; margin-bottom:16px;">Solid demo rendered via ContentVeda Universal Element:</p>
  <cv-${(componentName || 'component').replace(/([A-Z])/g, '-$1').toLowerCase().replace(/^-/, '')}></cv-${(componentName || 'component').replace(/([A-Z])/g, '-$1').toLowerCase().replace(/^-/, '')}>
</div>`;
    jsCode = '';

    sandboxFiles = {
      'package.json': {
        content: JSON.stringify({
          name: 'contentveda-ui-solid-demo',
          private: true,
          version: '0.0.0',
          type: 'module',
          scripts: { dev: 'vite', build: 'vite build', preview: 'vite preview' },
          dependencies: { 'solid-js': '^1.8.0', '@contentveda/ui': 'latest' },
          devDependencies: { 'vite-plugin-solid': '^2.8.0', vite: '^5.0.0' }
        }, null, 2)
      },
      'vite.config.js': {
        content: `import { defineConfig } from 'vite';
import solidPlugin from 'vite-plugin-solid';
export default defineConfig({ plugins: [solidPlugin()] });`
      },
      'index.html': {
        content: `<!DOCTYPE html>
<html>
  <body style="background: #0f172a; color: #fff; padding: 20px;">
    <div id="root"></div>
    <script type="module" src="/src/index.jsx"></script>
  </body>
</html>`
      },
      'src/index.jsx': {
        content: `import { render } from 'solid-js/web';
import App from './App';
import '@contentveda/ui/theme.css';
render(() => <App />, document.getElementById('root'));`
      },
      'src/App.jsx': { content: rawCode }
    };
  } else if (framework === 'angular') {
    htmlCode = `<!-- Live Angular / Universal Demo -->
<link rel="stylesheet" href="https://unpkg.com/@contentveda/ui@latest/src/styles/theme.css">
${componentCssLink}
<script type="module" src="https://unpkg.com/@contentveda/ui@latest/dist/webcomponent/dist/index.js"></script>

<div style="padding: 20px;">
  <p style="color:#94a3b8; font-size: 13px; margin-bottom:16px;">Angular demo rendered via ContentVeda Universal Element:</p>
  <cv-${(componentName || 'component').replace(/([A-Z])/g, '-$1').toLowerCase().replace(/^-/, '')}></cv-${(componentName || 'component').replace(/([A-Z])/g, '-$1').toLowerCase().replace(/^-/, '')}>
</div>`;
    jsCode = '';

    sandboxFiles = {
      'sandbox.config.json': { content: { template: 'static' } },
      'package.json': {
        content: {
          name: 'contentveda-ui-angular-demo',
          version: '1.0.0',
          main: 'index.html',
          dependencies: {
            '@angular/core': '^16.0.0',
            '@angular/common': '^16.0.0',
            '@contentveda/ui': 'latest'
          }
        }
      },
      'index.html': { content: htmlCode }
    };
  } else {
    // Web Component
    htmlCode = `<!-- Load Theme -->
<link rel="stylesheet" href="https://unpkg.com/@contentveda/ui@latest/src/styles/theme.css">
${componentCssLink}
<!-- Load Web Component -->
<script type="module" src="https://unpkg.com/@contentveda/ui@latest/dist/webcomponent/dist/index.js"></script>

${rawCode.replace(/<link rel="stylesheet" href="node_modules[^>]*>\n?/, '').replace(/<script type="module"[\s\S]*?<\/script>\n*/, '')}`;
    jsCode = '';

    sandboxFiles = {
      'sandbox.config.json': { content: { template: 'static' } },
      'package.json': { content: { name: 'contentveda-ui-demo', version: '1.0.0', main: 'index.html' } },
      'index.html': { content: htmlCode }
    };
  }

  return { framework, htmlCode, jsCode, sandboxFiles };
}

/* ── JSFiddle Integration ────────────────────────────────── */
function initJsfiddle() {
  const btn = document.getElementById('jsfiddle-btn');
  if (!btn) return;

  btn.addEventListener('click', () => {
    const generated = generateLiveDemoCode();
    if (!generated) return;
    const { htmlCode, jsCode } = generated;

    const form = document.createElement('form');
    form.method = 'POST';
    form.action = 'https://jsfiddle.net/api/post/library/pure/';
    form.target = '_blank';

    const inputs = {
      html: htmlCode,
      js: jsCode,
      css: 'body { padding: 20px; font-family: sans-serif; background: #000; color: #fff; }',
      panel_js: 0 // Always plain JS; Babel is handled in HTML for React
    };

    for (const [key, val] of Object.entries(inputs)) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = key;
      input.value = val;
      form.appendChild(input);
    }

    document.body.appendChild(form);
    form.submit();
    document.body.removeChild(form);
  });
}

/* ── CodeSandbox Integration ──────────────────────────────── */
function initCodesandbox() {
  const btn = document.getElementById('codesandbox-btn');
  if (!btn) return;

  btn.addEventListener('click', async () => {
    const generated = generateLiveDemoCode();
    if (!generated) return;
    const { sandboxFiles } = generated;
    if (!sandboxFiles) return;

    btn.disabled = true;
    const originalLabel = btn.innerHTML;
    btn.innerHTML = 'Creating sandbox…';

    try {
      const res = await fetch('https://codesandbox.io/api/v1/sandboxes/define?json=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ files: sandboxFiles })
      });
      const data = await res.json();
      if (data.sandbox_id) {
        window.open(`https://codesandbox.io/s/${data.sandbox_id}`, '_blank');
      } else {
        alert('Could not create CodeSandbox: ' + JSON.stringify(data));
      }
    } catch (e) {
      alert('Could not reach CodeSandbox: ' + e.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = originalLabel;
    }
  });
}

/* ── Version Picker ────────────────────────────────────── */
function initVersionSelect() {
  document.querySelectorAll('.version-select').forEach((select) => {
    select.addEventListener('change', () => {
      const value = select.value;
      if (!/^(?:\.\.\/)?[a-zA-Z0-9._/-]+\.html$/.test(value)) return;
      const target = new URL(value, window.location.href);
      if (
        target.origin === window.location.origin &&
        (target.protocol === 'http:' || target.protocol === 'https:' || target.protocol === 'file:')
      ) {
        window.location.assign(target.pathname + target.search + target.hash);
      }
    });
  });
}

/* ── Init Everything ───────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initFontSize();
  initSidebar();
  initVersionSelect();
  initActiveLink();
  initTabs();
  initCopyButtons();
  initInstallCopy();
  initTimerDemo();
  initSliderDemo('slider-demo');
  initAltSliderDemo('alt-slider-demo');
  initJsfiddle();
  initCodesandbox();
});
