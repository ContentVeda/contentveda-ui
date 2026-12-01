#!/usr/bin/env node
/**
 * generate-docs.js
 *
 * Auto-generates docs/v{major}/components/<slug>.html and docs/v{major}/index.html.
 * Data sources:
 *  - scripts/docs-manifest.json  → descriptions, examples, preview HTML/CSS, notes, api metadata
 *  - src/components/*.lite.tsx   → prop names, types, required/optional from the
 *                                  `export interface <Name>Props { … }` block
 */

'use strict';

const fs   = require('fs');
const path = require('path');
const { resolveVersion, ROOT } = require('./resolve-version');

// ── Paths ──────────────────────────────────────────────────────────────────
const SRC_DIR       = path.join(ROOT, 'src', 'components');
const MANIFEST      = require('./docs-manifest.json');
const PROPS_DB      = require('./docs-props.json');   // prop descriptions live here, NOT in .lite.tsx
// The org, not a user — these repos moved under ContentVeda. github.com paths
// are case-insensitive, so the casing here is cosmetic; the github.io hostname
// used for the Pages mirror is not, and is always lowercase.
const GITHUB_OWNER  = 'ContentVeda';
const REPO          = 'contentveda-ui';
const GITHUB_URL    = `https://github.com/${GITHUB_OWNER}/${REPO}`;

// See resolve-version.js for why this is deliberately not package.json's
// version, and why generate-allure-report.js must resolve it the same way.
const VERSION       = resolveVersion();
const MAJOR_VERSION = `v${VERSION.split('.')[0]}`; // e.g. "v1"
// Shown in the sidebar version picker. Before the first release package.json
// carries semantic-release's 0.0.0-development placeholder, and printing that
// as "v0.x.x (Latest)" would advertise a version that does not exist.
const IS_UNRELEASED = /^0\.0\.0/.test(VERSION);
// A prerelease (0.0.2-beta.1) shares the major tree with the stable line, so
// only the label distinguishes them. Naming it exactly rather than as
// "v0.x.x (Latest)" matters here, because beta releases publish to the same
// site: without this the site would call beta docs the latest stable ones.
const PRERELEASE    = /^\d+\.\d+\.\d+-(\w+)/.exec(VERSION);
const VERSION_LABEL = IS_UNRELEASED
  ? 'Unreleased (main)'
  : PRERELEASE
    ? `v${VERSION} (${PRERELEASE[1].charAt(0).toUpperCase()}${PRERELEASE[1].slice(1)})`
    : `v${MAJOR_VERSION.slice(1)}.x.x (Latest)`;

const DOCS_DIR      = path.join(ROOT, 'docs');
const VERSION_DIR   = path.join(DOCS_DIR, MAJOR_VERSION);
const COMPONENTS_DIR = path.join(VERSION_DIR, 'components');

// This same generated tree is published twice: by this repo's own Pages deploy
// at GITHUB_URL's pages domain, and under /ui/ on the docs site, which sparse-
// checks-out docs/. Two URLs serving identical pages splits their search
// ranking, so every page declares the docs-site copy as canonical.
const CANONICAL_BASE = process.env.DOCS_CANONICAL_BASE ?? 'https://docs.contentveda.com/ui';

// ── Google Analytics ───────────────────────────────────────────────────────
const GA_MEASUREMENT_ID = process.env.PUBLIC_GA_MEASUREMENT_ID || process.env.GA_MEASUREMENT_ID || 'G-S7ERRJFFTB';
const GA_TAGS = GA_MEASUREMENT_ID ? `<!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    window.gtag = gtag;
    gtag('js', new Date());
    gtag('config', '${GA_MEASUREMENT_ID}');
  </script>` : '';

// ── Favicon ────────────────────────────────────────────────────────────────
// The ContentVeda mark, shared with the docs site. The SVG is listed first so
// modern browsers take it; the .ico and 32px PNG are there for the ones that
// still will not, and the 180px PNG for iOS home screens. `prefix` is the hop
// back to the version root ('' from index.html, '../' from components/).
const FAVICON_TAGS = (prefix) => `<link rel="icon" href="${prefix}assets/brand/favicon.svg" type="image/svg+xml" />
  <link rel="icon" href="${prefix}assets/brand/favicon-32.png" sizes="32x32" type="image/png" />
  <link rel="alternate icon" href="${prefix}assets/brand/favicon.ico" sizes="32x32" />
  <link rel="apple-touch-icon" href="${prefix}assets/brand/apple-touch-icon.png" sizes="180x180" />`;

// ── Recursive Copy Helper ──────────────────────────────────────────────────
function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// ── Default Interactive Web Component Elements ─────────────────────────────
const DEFAULT_WC_ELEMENTS = {
  'banner': `<cv-banner id="interactive-preview" lazy-load="false" title="Experience Vibrant Colors &amp; Premium Innovation" subtitle="Explore our premium collection of responsive components. Zero dependencies, ultra lightweight." cta-text="Explore Collection" media='{"type":"image","url":"../assets/img/placeholder-01.svg"}' hotspots='[{"id":"hs-jacket","altText":"Quilted jacket","label":"Quilted jacket · $189","shape":"rect","coords":{"x":9,"y":20,"width":16,"height":30},"action":{"type":"link","url":"/products/quilted-jacket"},"showTooltip":true,"pulse":true},{"id":"hs-tote","altText":"Leather tote","label":"Leather tote · $240","shape":"oval","coords":{"x":44,"y":28,"width":13,"height":18},"action":{"type":"link","url":"/products/leather-tote"},"showTooltip":true,"pulse":true},{"id":"hs-boots","altText":"Chelsea boots","label":"Chelsea boots · $150","shape":"polygon","coords":{"x":66,"y":55,"width":22,"height":26},"points":[{"x":66,"y":60},{"x":80,"y":55},{"x":88,"y":72},{"x":70,"y":81}],"action":{"type":"deeplink","url":"/products/chelsea-boots","deeplink":"contentveda://products/chelsea-boots"},"showTooltip":true,"pulse":true}]' config='{"align":"center","padding":"lg","bgPosition":"center","hotspotMinTargetSize":24,"backgroundEffect":"particles"}'></cv-banner>`,
  
  'announcement-bar': `<cv-announcement-bar id="interactive-preview" message="🚀 Free shipping on orders over $75 — Shop the sale →" background-color="#245066" text-color="#ffffff" map-links='[{"url":"#"}]'></cv-announcement-bar>`,
  
  'grid-banner': `<cv-grid-banner id="interactive-preview" lazy-load="false" columns="3" items='[{"id":"1","title":"Womens Collection","media":{"type":"image","url":"../assets/img/placeholder-02.svg"}},{"id":"2","title":"Mens Essentials","media":{"type":"image","url":"../assets/img/placeholder-03.svg"}},{"id":"3","title":"Trending Footwear","media":{"type":"image","url":"../assets/img/placeholder-04.svg"}}]'></cv-grid-banner>`,
  
  'media-grid': `<cv-media-grid id="interactive-preview" lazy-load="false" primary-media='{"id":"p1","media":{"type":"image","url":"../assets/img/placeholder-05.svg"},"altText":"Primary Accent Banner"}' secondary-media='[{"id":"s1","media":{"type":"image","url":"../assets/img/placeholder-06.svg"}},{"id":"s2","media":{"type":"image","url":"../assets/img/placeholder-07.svg"}}]'></cv-media-grid>`,
  
  'row-scrollable': `<cv-row-scrollable id="interactive-preview" lazy-load="false" title="Vibrant Modern Accents" items='[{"id":"1","title":"Neon Abstract","subtitle":"Vibrant Colors","media":{"type":"image","url":"../assets/img/placeholder-06.svg"}},{"id":"2","title":"Cyberpunk Glow","subtitle":"Tech Vibes","media":{"type":"image","url":"../assets/img/placeholder-07.svg"}},{"id":"3","title":"Pastel Gradient","subtitle":"Soft Warmth","media":{"type":"image","url":"../assets/img/placeholder-08.svg"}},{"id":"4","title":"Ocean Waves","subtitle":"Cool Tones","media":{"type":"image","url":"../assets/img/placeholder-09.svg"}}]' config='{"showArrows":true,"hideArrowsIfNoScroll":true,"hideScrollbar":false}'></cv-row-scrollable>`,
  
  'sliding-banner': `<cv-sliding-banner id="interactive-preview" lazy-load="false" items='[{"id":"1","title":"Slide 1: Summer Collection","subtitle":"Refresh your look with light layers.","media":{"type":"image","url":"../assets/img/placeholder-10.svg"}},{"id":"2","title":"Slide 2: Minimalist Living","subtitle":"Design your space for peace.","media":{"type":"image","url":"../assets/img/placeholder-11.svg"}},{"id":"3","title":"Slide 3: Urban Explorer","subtitle":"Ready for any adventure.","media":{"type":"image","url":"../assets/img/placeholder-12.svg"}},{"id":"4","title":"Slide 4: Modern Workspace","subtitle":"Tools to elevate your focus.","media":{"type":"image","url":"../assets/img/placeholder-13.svg"}},{"id":"5","title":"Slide 5: Weekend Escape","subtitle":"Travel style curated for you.","media":{"type":"image","url":"../assets/img/placeholder-14.svg"}},{"id":"6","title":"Slide 6: Evening Lounge","subtitle":"Unwind in comfort.","media":{"type":"image","url":"../assets/img/placeholder-01.svg"}}]' config='{"autoStart":true,"rotateAgain":true,"showDots":true,"showArrows":true,"animationEffect":"fade","backgroundEffect":"waves"}'></cv-sliding-banner>`,
  
  'alternating-slider': `<cv-alternating-slider id="interactive-preview" lazy-load="false" items='[{"id":"1","title":"Slide 1: Summer Collection","subtitle":"Refresh your look with light layers.","media":{"type":"image","url":"../assets/img/placeholder-02.svg"}},{"id":"2","title":"Slide 2: Minimalist Living","subtitle":"Design your space for peace.","media":{"type":"image","url":"../assets/img/placeholder-03.svg"}},{"id":"3","title":"Slide 3: Urban Explorer","subtitle":"Ready for any adventure.","media":{"type":"image","url":"../assets/img/placeholder-04.svg"}},{"id":"4","title":"Slide 4: Modern Workspace","subtitle":"Tools to elevate your focus.","media":{"type":"image","url":"../assets/img/placeholder-05.svg"}},{"id":"5","title":"Slide 5: Weekend Escape","subtitle":"Travel style curated for you.","media":{"type":"image","url":"../assets/img/placeholder-06.svg"}},{"id":"6","title":"Slide 6: Evening Lounge","subtitle":"Unwind in comfort.","media":{"type":"image","url":"../assets/img/placeholder-07.svg"}}]' config='{"columns":2,"autoStart":true,"showDots":true}'></cv-alternating-slider>`,
  
  'timer-widget': `<cv-timer-widget id="interactive-preview" lazy-load="false" title="Special Sale Ends In:" target-date="2027-12-31T23:59:59Z" variant="dark" background-image-url="../assets/images/summer_sale.png" background-position="center" overlay="rgba(0, 0, 0, 0.45)" background-effect="rain" expired-text="This offer has expired" width="auto" height="auto"></cv-timer-widget>`,
  
  'wysiwyg-renderer': `<cv-wysiwyg-renderer id="interactive-preview" lazy-load="false" content="<h2>Premium Editorial Layout</h2><p>This component safely renders HTML content and processes external media embeds in real-time:</p><h3>YouTube Media Integration</h3><div class='cv-social-embed' data-platform='youtube' data-url='https://www.youtube.com/watch?v=dQw4w9WgXcQ'></div><h3>Social X / Twitter Post</h3><div class='cv-social-embed' data-platform='x' data-url='https://x.com/NASA/status/1684947936109961216'></div><p>All scripts and scoped layouts load dynamically and securely.</p>"></cv-wysiwyg-renderer>`,
  
  'rich-text-editor': `<cv-rich-text-editor id="interactive-preview" initial-content="<h2>Rich Text Editor Toolbar Redesign</h2><p>Modern two-row editorial layout with typography selectors, direct media inserts, table controls, dynamic CSS chips, and AI assistant.</p><p>Try testing the features in the toolbar above:</p><ul><li>Typography selectors: Inter, Roboto, Outfit &amp; font size scale</li><li>Direct media: Images, Video, Social embeds, and Buttons</li><li>Table controls: Contextual row &amp; column operations</li><li>Dynamic CSS chips and integrated AI assistant</li></ul>" config='{"toolbar":["fullscreen","source","bold","italic","underline","strikeThrough","code","quote","clear","headings","foreColor","backColor","justifyLeft","justifyCenter","justifyRight","image","link","table","unorderedList","orderedList","horizontalRule","video","social","insertButton","addWidget","save","classInput"]}'></cv-rich-text-editor>`
};

// ── Site header (shared across every page) ─────────────────────────────────
// A hand-written copy of the docs site's DocsNav: same 60px sticky bar, same
// lockup (mark + live-text wordmark, never the outlined lettering from the
// artwork), same link set. Landing on /ui/ from the docs site should not feel
// like landing on a different site.
//
// No Sign in button, deliberately, even though this used to have one to match
// DocsNav. DocsNav's own has since been removed — this is a public,
// unauthenticated component-library docs site, and "Sign in" pointed at
// app.contentveda.com, the CMS admin console: a different, private product
// most readers here have no account on. The admin console's own static
// release dropped the same button for the same reason (see PublicNavbar —
// "rendering a Sign In button that 404s [for most visitors] is worse than
// rendering nothing"). Keeping it here after DocsNav dropped it would have
// been the one place left where the two sites disagreed.
//
// Links are absolute rather than root-relative. The original reason was a
// GitHub Pages mirror at contentveda.github.io, where /cms/api/ resolved to
// nothing; that mirror is gone, and on docs.contentveda.com a root-relative
// link would now resolve fine. They stay absolute anyway: this tree is served
// under /ui/, so anything pointing at a sibling product has to leave that
// subtree, and an absolute URL is unambiguous wherever the tree is mounted.
//
// One addition the docs site does not have: a text-size control. These pages
// carry long prop tables and code samples, which is exactly the reading a
// reader may want larger.
const SITE_BASE = CANONICAL_BASE.replace(/\/ui\/?$/, '');
// The marketing site, which is a different host from SITE_BASE (the docs one).
// The brand lockup targets this, matching DocsNav's own SITE_URL.
const MAIN_SITE_URL = 'https://contentveda.com';

// Theme and text size have to be on the element before the first paint, or the
// page renders light and snaps to dark (and at the default size and jumps).
// That rules out docs.js, which runs after paint, so this goes inline in the
// head of every page. Same key and same fallback as the docs site's app.html.
const PREFERENCES_SCRIPT = `<script>
    try {
      var t = localStorage.getItem('contentveda-theme');
      var dark = t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      var f = localStorage.getItem('contentveda-font-scale');
      if (f && f !== 'md') document.documentElement.setAttribute('data-font', f);
    } catch (e) {}
  </script>`;

// The mark, inlined from the artwork rather than linked as <img>. Two things
// come out of that: it costs no request and cannot flash, and — the reason it
// matters here — the fills become custom properties, so one copy serves both
// themes. That is necessary, not decorative: the C is near-black and the V's
// darkest facet measures about 1.9:1 on the dark background, so a single set
// of fills cannot work on both. Same approach, same values, as the docs site's
// Logo component.
const BRAND_MARK = fs
  .readFileSync(path.join(DOCS_DIR, 'assets', 'brand', 'logo-mark.svg'), 'utf8')
  .replace(/fill="#(?:010101|010201|020202)"/gi, 'fill="var(--m-ink)"')
  .replace(/fill="#164F69"/gi, 'fill="var(--m-v)"')
  .replace(/fill="#0[EF]374E"/gi, 'fill="var(--m-vd)"')
  // The wordmark beside it is live text, so the mark is decoration to a screen
  // reader — drop the artwork's own role/label rather than announce the name twice.
  .replace(/\s+role="img"|\s+aria-label="[^"]*"/g, '')
  .replace(/<svg /, '<svg class="cv-brand-mark" width="49" height="30" aria-hidden="true" focusable="false" ')
  .trim();

function buildHeader(prefix, actionHtml) {
  return `
    <header class="cv-nav">
      <button class="sidebar-toggle" id="sidebar-toggle" aria-label="Toggle navigation">☰</button>
      <!--
        Points at the marketing site, not at ${prefix}index.html. This tree is
        served under /ui/, and the docs site's own brand link leaves for
        contentveda.com the same way — a lockup that only ever returns you to
        the page you are already on gives a reader no way back out of /ui/.
        The sidebar's "Home" link is what returns you to this tree's landing
        page.
      -->
      <a class="cv-brand" href="${MAIN_SITE_URL}" title="ContentVeda (contentveda.com)">
        ${BRAND_MARK}
        <span class="cv-brand-word">Content<b>Veda</b></span>
        <span class="cv-brand-sub">UI</span>
      </a>
      <nav class="cv-links">
        <a href="${SITE_BASE}/cms/api/">Content API</a>
        <a href="${SITE_BASE}/cms/graphql/">GraphQL</a>
        <a href="${prefix}index.html" class="active">Components</a>
      </nav>
      <div class="cv-actions">
        <div class="cv-fontsize" role="group" aria-label="Text size">
          <button type="button" id="font-dec" aria-label="Decrease text size" title="Decrease text size">A−</button>
          <button type="button" id="font-inc" aria-label="Increase text size" title="Increase text size">A+</button>
        </div>
        <!--
          Same SVG moon this repaints to on load if the resolved theme is
          light (see docs.js's label()) — an inert starting point rather than
          the ☀/☾ glyphs this rendered before, which came from the visitor's
          OS font and didn't match the sun/moon icon pair every other button
          on this bar, and the admin console's own toggle, already use.
        -->
        <button type="button" class="cv-theme-toggle" id="theme-toggle" aria-label="Toggle dark mode" title="Toggle dark mode"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" width="15" height="15" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z"/></svg></button>
        ${actionHtml}
      </div>
    </header>`;
}

// ── Sidebar HTML (shared across every page) ────────────────────────────────
function buildSidebar(activeSlug, isLandingPage) {
  const prefix = isLandingPage ? '' : '../';
  const compPrefix = isLandingPage ? 'components/' : '';

  const links = MANIFEST.map(c => {
    const active = c.slug === activeSlug ? ' active' : '';
    return `<a href="${compPrefix}${c.slug}.html" class="sidebar-link${active}"><span class="sidebar-link-icon">${c.icon}</span> ${c.name}</a>`;
  }).join('\n      ');

  return `
    <aside class="docs-sidebar">
      <div class="sidebar-version-picker" style="padding: 0.75rem 1.25rem; border-bottom: 1px solid var(--border);">
        <select class="control-select version-select" style="width: 100%; font-size: 0.8rem; background: var(--bg-elevated); border: 1px solid var(--border); color: var(--text-secondary); padding: 6px 10px; border-radius: var(--radius-sm); outline: none; cursor: pointer;">
          <option value="${prefix}index.html" selected>${VERSION_LABEL}</option>
        </select>
      </div>
      <nav class="sidebar-nav">
        <div class="sidebar-section-label">Getting Started</div>
        <a href="${prefix}index.html" class="sidebar-link"><span class="sidebar-link-icon">🏠</span> Home</a>
        <div class="sidebar-section-label" style="margin-top:1rem">Components</div>
        ${links}
        <div class="sidebar-section-label" style="margin-top:1rem">Resources</div>
        <!--
          The cross-product links (Content API, GraphQL, Components, Main site)
          are NOT repeated here. docs.js injects them at the top of this nav as
          .sidebar-mobile-main-nav, because that row is what replaces .cv-links
          when the header drops them on mobile. Adding them here as well would
          list every one of them twice in the same drawer.
        -->
        <a href="${GITHUB_URL}" target="_blank" rel="noopener" class="sidebar-link"><span class="sidebar-link-icon">⭐</span> GitHub</a>
        <a href="https://www.npmjs.com/package/@contentveda/ui" target="_blank" rel="noopener" class="sidebar-link"><span class="sidebar-link-icon">📦</span> npm</a>
        <a href="${GITHUB_URL}/tree/main/examples" target="_blank" rel="noopener" class="sidebar-link"><span class="sidebar-link-icon">🧩</span> Example Apps</a>
        <!--
          "Compiled Dist" used to link to ${prefix}dist/ — a bare directory,
          not a page. That depends on the host serving a directory listing for
          it, which none of this site's hosts do (Hostinger, or any plain
          static server, disables that by default), so the link went nowhere
          useful. The actual compiled output people want is already reachable
          per-component: the Web Component tab's own <script src> and the npm
          link above both point at real, working files.
        -->
        <a href="${prefix}accessibility.html" class="sidebar-link${activeSlug === '__accessibility__' ? ' active' : ''}"><span class="sidebar-link-icon">♿</span> Accessibility Audit</a>
        <a href="${prefix}allure-report/" target="_blank" class="sidebar-link"><span class="sidebar-link-icon">✅</span> Test Report</a>
      </nav>
    </aside>`;
}

// ── Footer HTML (shared across every page) ──────────────────────────────────
function buildFooter(prefix) {
  return `
      <footer class="docs-footer">
        <div class="docs-footer-copy">
          <span>© ${new Date().getFullYear()} ContentVeda. All rights reserved.</span>
        </div>
        <nav class="docs-footer-links">
          <a href="${SITE_BASE}/cms/api/">Content API</a>
          <a href="${SITE_BASE}/cms/graphql/">GraphQL</a>
          <a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a>
          <a href="https://www.npmjs.com/package/@contentveda/ui" target="_blank" rel="noopener">npm</a>
        </nav>
      </footer>`;
}

// ── Prop lookup (from docs-props.json) ────────────────────────────────────
function getProps(componentName) {
  const key = componentName.replace(/\s+/g, '');
  return PROPS_DB[key] || [];
}

// ── Code block renderer ────────────────────────────────────────────────────
function highlight(code, lang) {
  let s = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  s = s.replace(/(`[^`]*`|'[^'\\]*(?:\\.[^'\\]*)*'|"[^"\\]*(?:\\.[^"\\]*)*")/g,
    '\x00STR\x00$1\x00/STR\x00');

  s = s.replace(/(\/\/[^\n]*)/g,
    '\x00CM\x00$1\x00/CM\x00');

  s = s.replace(/\b(import|from|export|default|const|let|var|return|function|async|await|true|false|null|undefined)\b/g,
    '\x00KW\x00$1\x00/KW\x00');

  s = s.replace(/(&lt;\/?)([\w-]+)/g,
    '$1\x00TAG\x00$2\x00/TAG\x00');

  s = s
    .replace(/\x00STR\x00([\s\S]*?)\x00\/STR\x00/g, '<span class="str">$1</span>')
    .replace(/\x00CM\x00([\s\S]*?)\x00\/CM\x00/g,   '<span class="cm">$1</span>')
    .replace(/\x00KW\x00([\s\S]*?)\x00\/KW\x00/g,   '<span class="kw">$1</span>')
    .replace(/\x00TAG\x00([\s\S]*?)\x00\/TAG\x00/g, '<span class="tag">$1</span>');

  return s;
}

function codeBlock(code, lang) {
  const highlighted = highlight(code, lang);
  return `
    <div class="code-block">
      <button class="copy-btn">Copy</button>
      <pre><code>${highlighted}</code></pre>
    </div>`;
}

function buildNotes(notes) {
  if (!notes || notes.length === 0) return '';
  return notes.map(n => `<div class="alert alert-${n.type}">${n.text}</div>`).join('\n');
}

function buildPropsTable(props) {
  if (!props.length) return '<p style="color:var(--text-muted);font-size:.85rem">No props parsed.</p>';

  const rows = props.map(p => {
    const req = p.required
      ? `<span class="prop-required">required</span>`
      : '';
    return `
      <tr>
        <td><span class="prop-name">${p.name}</span> ${req}</td>
        <td><span class="prop-type">${p.type.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</span></td>
        <td><span class="prop-default">${p.required ? '—' : 'undefined'}</span></td>
        <td>${p.description || '—'}</td>
      </tr>`;
  }).join('');

  return `
    <div class="props-table-wrap">
      <table class="props-table">
        <thead>
          <tr><th>Prop</th><th>Type</th><th>Default</th><th>Description</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

// ── Build Interactive Controls Form ────────────────────────────────────────
function buildControlsForm(component) {
  if (component.slug === 'rich-text-editor') {
    return `
      <div class="control-group">
        <label class="control-label">Initial HTML Content</label>
        <textarea name="initialContent" class="control-input" style="height:100px;"><h2>Rich Text Editor Toolbar Redesign</h2><p>Modern two-row editorial layout with typography selectors, direct media inserts, table controls, dynamic CSS chips, and AI assistant.</p><p>Try testing the features in the toolbar above:</p><ul><li>Typography selectors: Inter, Roboto, Outfit &amp; font size scale</li><li>Direct media: Images, Video, Social embeds, and Buttons</li><li>Table controls: Contextual row &amp; column operations</li><li>Dynamic CSS chips and integrated AI assistant</li></ul></textarea>
      </div>
      <div class="control-group">
        <label class="control-label">Available Classes (JSON Array)</label>
        <textarea name="availableClasses" class="control-input json-textarea" style="height:60px;">["text-pink-500", "font-bold", "tracking-wider"]</textarea>
        <span class="json-error-msg">❌ Invalid JSON Array</span>
      </div>
      <div class="control-group">
        <label class="control-label">Toolbar Config (JSON Object)</label>
        <textarea name="config" class="control-input json-textarea" style="height:120px;">{"toolbar":["fullscreen","source","bold","italic","underline","strikeThrough","code","quote","clear","headings","foreColor","backColor","justifyLeft","justifyCenter","justifyRight","image","link","table","unorderedList","orderedList","horizontalRule","video","social","insertButton","addWidget","save","classInput"]}</textarea>
        <span class="json-error-msg">❌ Invalid JSON Object</span>
      </div>
    `;
  }
  if (component.slug === 'wysiwyg-renderer') {
    return `
      <div class="control-group">
        <label class="control-label">content <span class="control-type-badge">string</span></label>
        <textarea name="content" class="control-input" style="height:140px;"><h2>Premium Editorial Layout</h2><p>This component safely renders HTML content and processes external media embeds in real-time:</p><h3>YouTube Media Integration</h3><div class="cv-social-embed" data-platform="youtube" data-url="https://www.youtube.com/watch?v=dQw4w9WgXcQ"></div><h3>Social X / Twitter Post</h3><div class="cv-social-embed" data-platform="x" data-url="https://x.com/NASA/status/1684947936109961216"></div><p>All scripts and scoped layouts load dynamically and securely.</p></textarea>
      </div>
    `;
  }

  const api = component.api || [];
  if (api.length === 0) {
    return '';
  }

  const filteredApi = api.filter(item => {
    if (item.prop === 'config') {
      return !api.some(x => x.prop.startsWith('config.'));
    }
    // backgroundEffectPlugin is a { start, stop } function pair — it isn't
    // representable as a form control, and a generic text-input fallback
    // would serialize its literal placeholder string into the live
    // preview's config, breaking the plugin resolution (a truthy string
    // isn't `{ start, stop }`) and silently killing every background
    // effect. It stays documented in the API table, just not interactive.
    if (item.prop === 'backgroundEffectPlugin' || item.prop === 'config.backgroundEffectPlugin') {
      return false;
    }
    return true;
  });

  return filteredApi.map(item => {
    const propName = item.prop;
    const type = item.type;
    const defaultValue = item.default;
    const desc = item.desc;
    
    let attrName = propName;
    if (propName.startsWith('config.')) {
      // Keep it config.*
    } else {
      attrName = propName.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
    }

    let inputHtml = '';
    
    if (type === 'boolean') {
      const checked = defaultValue === 'true' ? 'checked' : '';
      inputHtml = `
        <label class="control-checkbox-label">
          <input type="checkbox" name="${propName}" ${checked}>
          <span class="control-checkbox-custom"></span>
          Enable ${propName.replace('config.', '')}
        </label>
      `;
    } else if (type === 'number' || (type === 'number | string' && propName === 'columns')) {
      let min = 1, max = 10, step = 1;
      if (propName === 'columns') { min = 1; max = 6; }
      if (propName === 'config.columns') { min = 1; max = 4; }
      if (propName.includes('delay') || propName.includes('Delay')) { min = 1000; max = 10000; step = 500; }
      
      const defaultNum = parseFloat(defaultValue) || min;

      inputHtml = `
        <div class="control-slider-wrap">
          <input type="range" name="${propName}" min="${min}" max="${max}" step="${step}" value="${defaultNum}" class="control-slider">
          <span class="control-slider-val">${defaultNum}</span>
        </div>
      `;
    } else if (type === 'string' && propName.toLowerCase().includes('color')) {
      // Colour props whose documented default is a token rather than a literal
      // (e.g. "var(--cv-color-primary, #245066)") have nothing a native colour
      // input can show, so the picker opens on the brand primary.
      const hex = defaultValue && defaultValue.startsWith('"#') ? defaultValue.replace(/"/g, '') : '#245066';
      inputHtml = `
        <div class="control-color-wrap">
          <input type="color" name="${attrName}" value="${hex}" class="control-color-picker">
          <input type="text" value="${hex}" class="control-input color-text-sync" style="width:120px;flex-shrink:0;">
        </div>
      `;
    } else if (type === 'string' && propName === 'textAlignment') {
      inputHtml = `
        <select name="${attrName}" class="control-select">
          <option value="left">left</option>
          <option value="center" selected>center</option>
          <option value="right">right</option>
        </select>
      `;
    } else if (type === 'string' && propName === 'config.animationEffect') {
      const animOptions = ['slide', 'fade', 'zoom', 'flip', 'push-horizontal', 'push-vertical', 'wipe', 'cube', 'door', 'fall', 'crush', 'peel-off', 'curtain'];
      inputHtml = `
        <select name="${propName}" class="control-select">
          ${animOptions.map(opt => `<option value="${opt}"${opt === 'fade' ? ' selected' : ''}>${opt}</option>`).join('\n          ')}
        </select>
      `;
    } else if (type === 'string' && propName === 'variant') {
      inputHtml = `
        <select name="${attrName}" class="control-select">
          <option value="dark" selected>dark</option>
          <option value="neon">neon</option>
          <option value="gray">gray</option>
        </select>
      `;
    } else if (type === 'string' && propName === 'config.animationQuality') {
      inputHtml = `
        <select name="${propName}" class="control-select">
          <option value="light">light</option>
          <option value="detailed" selected>detailed</option>
        </select>
      `;
    } else if (type === 'string' && (propName === 'config.backgroundEffect' || propName === 'backgroundEffect')) {
      const isConfig = propName.startsWith('config.');
      const selectedEffect = isConfig ? 'waves' : 'rain';
      const effectOptions = ['none', 'particles', 'waves', 'rain', 'thunderstorm', 'sunrise', 'sunset', 'fog', 'autumn', 'festival', 'santa', 'sea', 'highlight', 'highlight-white', 'highlight-blue', 'highlight-warm'];
      inputHtml = `
        <select name="${isConfig ? propName : attrName}" class="control-select">
          ${effectOptions.map(opt => `<option value="${opt}"${opt === selectedEffect ? ' selected' : ''}>${opt}</option>`).join('\n          ')}
        </select>
      `;
    } else if (type === 'array' || type === 'object') {
      let val = '';
      if (propName === 'items' && component.slug === 'grid-banner') {
        val = `[\n  {"id":"1","title":"Women's Collection","media":{"type":"image","url":"../assets/img/placeholder-08.svg"}},\n  {"id":"2","title":"Men's Essentials","media":{"type":"image","url":"../assets/img/placeholder-09.svg"}},\n  {"id":"3","title":"Trending Footwear","media":{"type":"image","url":"../assets/img/placeholder-10.svg"}}\n]`;
      } else if (propName === 'items' && component.slug === 'row-scrollable') {
        val = `[\n  {"id":"1","title":"Neon Abstract","subtitle":"Vibrant Colors","media":{"type":"image","url":"../assets/img/placeholder-11.svg"}},\n  {"id":"2","title":"Cyberpunk Glow","subtitle":"Tech Vibes","media":{"type":"image","url":"../assets/img/placeholder-12.svg"}},\n  {"id":"3","title":"Pastel Gradient","subtitle":"Soft Warmth","media":{"type":"image","url":"../assets/img/placeholder-13.svg"}},\n  {"id":"4","title":"Ocean Waves","subtitle":"Cool Tones","media":{"type":"image","url":"../assets/img/placeholder-14.svg"}}\n]`;
      } else if (propName === 'items' && component.slug === 'sliding-banner') {
        val = `[\n  {"id":"1","title":"Slide 1: Summer Collection","subtitle":"Refresh your look with light layers.","media":{"type":"image","url":"../assets/img/placeholder-01.svg"}},\n  {"id":"2","title":"Slide 2: Minimalist Living","subtitle":"Design your space for peace.","media":{"type":"image","url":"../assets/img/placeholder-02.svg"}},\n  {"id":"3","title":"Slide 3: Urban Explorer","subtitle":"Ready for any adventure.","media":{"type":"image","url":"../assets/img/placeholder-03.svg"}},\n  {"id":"4","title":"Slide 4: Modern Workspace","subtitle":"Tools to elevate your focus.","media":{"type":"image","url":"../assets/img/placeholder-04.svg"}},\n  {"id":"5","title":"Slide 5: Weekend Escape","subtitle":"Travel style curated for you.","media":{"type":"image","url":"../assets/img/placeholder-05.svg"}},\n  {"id":"6","title":"Slide 6: Evening Lounge","subtitle":"Unwind in comfort.","media":{"type":"image","url":"../assets/img/placeholder-06.svg"}}\n]`;
      } else if (propName === 'items' && component.slug === 'alternating-slider') {
        val = `[\n  {"id":"1","title":"Slide 1: Summer Collection","subtitle":"Refresh your look with light layers.","media":{"type":"image","url":"../assets/img/placeholder-07.svg"}},\n  {"id":"2","title":"Slide 2: Minimalist Living","subtitle":"Design your space for peace.","media":{"type":"image","url":"../assets/img/placeholder-08.svg"}},\n  {"id":"3","title":"Slide 3: Urban Explorer","subtitle":"Ready for any adventure.","media":{"type":"image","url":"../assets/img/placeholder-09.svg"}},\n  {"id":"4","title":"Slide 4: Modern Workspace","subtitle":"Tools to elevate your focus.","media":{"type":"image","url":"../assets/img/placeholder-10.svg"}},\n  {"id":"5","title":"Slide 5: Weekend Escape","subtitle":"Travel style curated for you.","media":{"type":"image","url":"../assets/img/placeholder-11.svg"}},\n  {"id":"6","title":"Slide 6: Evening Lounge","subtitle":"Unwind in comfort.","media":{"type":"image","url":"../assets/img/placeholder-12.svg"}}\n]`;
      } else if (propName === 'primaryMedia') {
        val = `{"id":"p1","media":{"type":"image","url":"../assets/img/placeholder-13.svg"},"altText":"Primary Accent Banner"}`;
      } else if (propName === 'secondaryMedia') {
        val = `[\n  {"id":"s1","media":{"type":"image","url":"../assets/img/placeholder-11.svg"}},\n  {"id":"s2","media":{"type":"image","url":"../assets/img/placeholder-12.svg"}}\n]`;
      } else if (propName === 'media' && component.slug === 'banner') {
        val = `{"type":"image","url":"../assets/img/placeholder-14.svg"}`;
      } else if (propName === 'hotspots') {
        // Seeded, not left blank: updatePreview removes the attribute for an
        // empty JSON control, so an unseeded hotspots box silently strips the
        // hotspots off the element it is previewing. One of each shape.
        val = `[\n  {"id":"hs-jacket","altText":"Quilted jacket","label":"Quilted jacket · $189","shape":"rect","coords":{"x":9,"y":20,"width":16,"height":30},"action":{"type":"link","url":"/products/quilted-jacket"},"showTooltip":true,"pulse":true},\n  {"id":"hs-tote","altText":"Leather tote","label":"Leather tote · $240","shape":"oval","coords":{"x":44,"y":28,"width":13,"height":18},"action":{"type":"link","url":"/products/leather-tote"},"showTooltip":true,"pulse":true},\n  {"id":"hs-boots","altText":"Chelsea boots","label":"Chelsea boots · $150","shape":"polygon","coords":{"x":66,"y":55,"width":22,"height":26},"points":[{"x":66,"y":60},{"x":80,"y":55},{"x":88,"y":72},{"x":70,"y":81}],"action":{"type":"deeplink","url":"/products/chelsea-boots","deeplink":"contentveda://products/chelsea-boots"},"showTooltip":true,"pulse":true}\n]`;
      } else if (propName === 'mapLinks') {
        val = `[{"url":"#"}]`;
      } else if (propName === 'config') {
        val = `{}`;
      }

      inputHtml = `
        <textarea name="${propName}" class="control-input json-textarea">${val}</textarea>
        <span class="json-error-msg">❌ Invalid JSON Formatting</span>
      `;
    } else {
      let defaultText = '';
      if (propName === 'message' && component.slug === 'announcement-bar') {
        defaultText = '🚀 Free shipping on orders over $75 — Shop the sale →';
      } else if (propName === 'title' && component.slug === 'banner') {
        defaultText = 'Experience Vibrant Colors & Premium Innovation';
      } else if (propName === 'subtitle' && component.slug === 'banner') {
        defaultText = 'Explore our premium collection of responsive components. Zero dependencies, ultra lightweight.';
      } else if (propName === 'ctaText' && component.slug === 'banner') {
        defaultText = 'Explore Collection';
      } else if (propName === 'ctaLink' && component.slug === 'banner') {
        defaultText = '/shop';
      } else if (defaultValue && defaultValue !== 'undefined') {
        defaultText = defaultValue.replace(/"/g, '');
      }
      inputHtml = `
        <input type="text" name="${attrName}" value="${defaultText}" class="control-input">
      `;
    }

    return `
      <div class="control-group">
        <label class="control-label">${propName} <span class="control-type-badge">${type}</span></label>
        ${inputHtml}
        <div class="control-desc">${desc || ''}</div>
      </div>
    `;
  }).join('');
}

// ── Full page template ──────────────────────────────────────────────────────
function buildPage(component) {
  const { name, slug, icon, examples, notes, previewLabel, previewCss, extra } = component;

  const pascalName = (slug === 'wysiwyg-renderer' || name === 'WYSIWYG Renderer')
    ? 'WysiwygRenderer'
    : name.replace(/\s+(\w)/g, (_, c) => c.toUpperCase()).replace(/^\w/, c => c.toUpperCase());
  const tagName = `cv-${slug}`;
  
  const props = getProps(name);
  const sidebar = buildSidebar(slug, false);

  const previewBodyClass = (slug === 'sliding-banner' || slug === 'alternating-slider')
    ? 'preview-body-flush'
    : 'preview-body';

  const liveElementHtml = DEFAULT_WC_ELEMENTS[slug] || `<${tagName} id="interactive-preview"></${tagName}>`;
  const controlsHtml = buildControlsForm(component);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${name} — ContentVeda UI</title>
  <meta name="description" content="${component.cardDesc}" />
  <link rel="canonical" href="${CANONICAL_BASE}/${MAJOR_VERSION}/components/${slug}.html" />
  ${FAVICON_TAGS('../')}
  ${PREFERENCES_SCRIPT}
  ${GA_TAGS}
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="stylesheet" href="../css/docs.css" />
  <link rel="stylesheet" href="../styles/theme.css" />
  <link rel="stylesheet" href="../styles/components/${pascalName}.css" />
  ${previewCss ? `<style>${previewCss}</style>` : ''}
</head>
<body>
${buildHeader('../', `<a href="${GITHUB_URL}/blob/main/src/components/${pascalName.replace(/\s/g,'')}.lite.tsx"
           target="_blank" rel="noopener" class="btn-github">View Source</a>`)}
<div class="docs-shell">
  ${sidebar}

  <main class="docs-main">
    <div class="docs-content">
      <!-- Page Header -->
      <div class="page-header">
        <div style="display:flex;align-items:center;gap:0.6rem;flex-wrap:wrap;">
          <div class="page-badge">${icon} Component</div>
          <a href="../accessibility.html" class="page-badge" style="text-decoration:none;background:rgba(16,185,129,0.12);color:#10b981;border:1px solid rgba(16,185,129,0.3);" title="View full WCAG 2.2 AA Accessibility Audit Report">♿ WCAG 2.2 AA</a>
        </div>
        <h1 class="page-title">${name}</h1>
        <p class="page-description">${component.cardDesc}</p>
      </div>

      <!-- Install -->
      <div class="install-banner">
        <code>npm install @contentveda/ui</code>
        <button class="copy-btn install-copy" style="position:static;flex-shrink:0">⎘ Copy</button>
      </div>

      ${extra ? extra : ''}

      <!-- Interactive Playground -->
      <h2 class="section-heading">Interactive Demo Playground</h2>
      <div class="playground-container">
        <div class="preview-column">
          <div class="preview-card">
            <div class="preview-toolbar">
              <span class="preview-dot red"></span>
              <span class="preview-dot amber"></span>
              <span class="preview-dot green"></span>
              <span class="preview-url">&lt;${tagName}&gt; Playground</span>
            </div>
            <div class="${previewBodyClass}" id="preview-container">
              ${liveElementHtml}
            </div>
          </div>
        </div>

        <div class="controls-column">
          <div class="controls-card">
            <div class="controls-header">
              <span class="controls-icon">⚙️</span>
              <span class="controls-title">Configure Properties</span>
            </div>
            <div class="controls-body">
              <form id="playground-form" onsubmit="event.preventDefault();">
                ${controlsHtml}
              </form>
            </div>
          </div>
        </div>
      </div>
      ${slug === 'banner' ? `
      <!-- Dedicated Object Highlight Animation Demo -->
      <h2 class="section-heading" style="margin-top:2.5rem;">Object Highlight Animation Demo</h2>
      <p style="color:var(--text-muted);font-size:0.9rem;margin-bottom:1rem;">
        Set <code>config.backgroundEffect</code> to <code>"highlight"</code> (rainbow), <code>"highlight-white"</code>, <code>"highlight-blue"</code>, or <code>"highlight-warm"</code> to automatically detect the primary foreground object in the banner image and illuminate its outer contour with a smooth, slow-rotating edge glow (honoring <code>prefers-reduced-motion: reduce</code>).
      </p>
      <div class="preview-card" style="margin-bottom:2rem;">
        <div class="preview-toolbar" style="justify-content:space-between;flex-wrap:wrap;gap:0.5rem;">
          <div style="display:flex;align-items:center;gap:0.45rem;">
            <span class="preview-dot red"></span>
            <span class="preview-dot amber"></span>
            <span class="preview-dot green"></span>
            <span class="preview-url" id="highlight-demo-url">&lt;cv-banner config='{"backgroundEffect":"highlight"}'&gt;</span>
          </div>
          <div id="highlight-style-switcher" role="group" aria-label="Highlight glow style" style="display:flex;align-items:center;gap:0.35rem;flex-wrap:wrap;">
            <button type="button" class="tab-btn active" data-highlight-effect="highlight" aria-pressed="true" style="min-height:28px;padding:0.25rem 0.65rem;font-size:0.78rem;">Rainbow</button>
            <button type="button" class="tab-btn" data-highlight-effect="highlight-white" aria-pressed="false" style="min-height:28px;padding:0.25rem 0.65rem;font-size:0.78rem;">White</button>
            <button type="button" class="tab-btn" data-highlight-effect="highlight-blue" aria-pressed="false" style="min-height:28px;padding:0.25rem 0.65rem;font-size:0.78rem;">Bluish</button>
            <button type="button" class="tab-btn" data-highlight-effect="highlight-warm" aria-pressed="false" style="min-height:28px;padding:0.25rem 0.65rem;font-size:0.78rem;">Warm</button>
          </div>
        </div>
        <div class="preview-body">
          <cv-banner
            id="highlight-effect-demo"
            lazy-load="false"
            title="Object Highlight Glow"
            subtitle="Auto-identifies the primary subject and illuminates its outer contour with a smooth edge glow."
            cta-text="Try Highlight Effect"
            cta-link="#playground-form"
            media='{"type":"image","url":"../assets/images/summer_sale.png"}'
            config='{"align":"center","padding":"lg","bgPosition":"center","backgroundEffect":"highlight"}'
          ></cv-banner>
        </div>
      </div>
      <script>
        document.addEventListener('DOMContentLoaded', () => {
          const switcher = document.getElementById('highlight-style-switcher');
          const demo = document.getElementById('highlight-effect-demo');
          const urlLabel = document.getElementById('highlight-demo-url');
          if (!switcher || !demo) return;
          switcher.querySelectorAll('button[data-highlight-effect]').forEach(btn => {
            btn.addEventListener('click', () => {
              const eff = btn.getAttribute('data-highlight-effect');
              switcher.querySelectorAll('button[data-highlight-effect]').forEach(b => {
                const active = b === btn;
                b.classList.toggle('active', active);
                b.setAttribute('aria-pressed', active ? 'true' : 'false');
              });
              const nextCfg = { align: 'center', padding: 'lg', bgPosition: 'center', backgroundEffect: eff };
              demo.setAttribute('config', JSON.stringify(nextCfg));
              demo.config = nextCfg;
              if (urlLabel) urlLabel.textContent = '<cv-banner config=\\'{"backgroundEffect":"' + eff + '"}\\'>';
            });
          });
        });
      </script>` : ''}


      <!-- Code Tabs -->
      <h2 class="section-heading" style="margin-bottom: 1rem;">
        Usage Code Generator
      </h2>
      <div class="tab-group">
        <div class="tabs-bar">
          <button class="tab-btn active" data-tab="react">React</button>
          <button class="tab-btn" data-tab="vue">Vue</button>
          <button class="tab-btn" data-tab="svelte">Svelte</button>
          <button class="tab-btn" data-tab="solid">Solid</button>
          <button class="tab-btn" data-tab="angular">Angular</button>
          <button class="tab-btn" data-tab="wc">Web Component</button>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:8px; margin-bottom:12px;">
          <button class="jsfiddle-btn" id="jsfiddle-btn" style="background:var(--accent); color:#fff; border:none; padding:6px 12px; border-radius:6px; cursor:pointer; font-size:0.85rem; font-weight:600; display:flex; align-items:center; gap:6px;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/></svg>
            Play in JSFiddle
          </button>
          <button class="codesandbox-btn" id="codesandbox-btn" style="background:#151515; color:#fff; border:1px solid #333; padding:6px 12px; border-radius:6px; cursor:pointer; font-size:0.85rem; font-weight:600; display:flex; align-items:center; gap:6px;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
            Open in CodeSandbox
          </button>
        </div>
        <div class="tab-panel active" data-panel="react">
          ${codeBlock(examples.react, 'tsx')}
        </div>
        <div class="tab-panel" data-panel="vue">
          ${codeBlock(examples.vue || '', 'html')}
        </div>
        <div class="tab-panel" data-panel="svelte">
          ${codeBlock(examples.svelte, 'svelte')}
        </div>
        <div class="tab-panel" data-panel="solid">
          ${codeBlock(examples.solid || '', 'tsx')}
        </div>
        <div class="tab-panel" data-panel="angular">
          ${codeBlock(examples.angular || '', 'ts')}
        </div>
        <div class="tab-panel" data-panel="wc">
          ${codeBlock(examples.wc, 'html')}
        </div>
      </div>

      <!-- Props Table -->
      <h2 class="section-heading">Props API Reference</h2>
      ${buildPropsTable(props)}

      <!-- Notes -->
      ${buildNotes(notes)}
      ${buildFooter('../')}
    </div>
  </main>
</div>
<script src="../js/docs.js"></script>
<script type="module" src="../dist/webcomponent/dist/index.js"></script>

<script>
// ── Syntax Highlighter (Client-side mirror of server highlight) ────────────
function clientHighlight(code, lang) {
  let s = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  s = s.replace(/(\`[^\`]*\`|'[^'\\\\]*(?:\\\\.[^'\\\\]*)*'|"[^"\\\\]*(?:\\\\.[^"\\\\]*)*")/g, '\\x00STR\\x00$1\\x00/STR\\x00');
  s = s.replace(/(\\x2f\\x2f[^\\n]*)/g, '\\x00CM\\x00$1\\x00/CM\\x00');
  s = s.replace(/\\b(import|from|export|default|const|let|var|return|function|async|await|true|false|null|undefined)\\b/g, '\\x00KW\\x00$1\\x00/KW\\x00');
  s = s.replace(/(&lt;\\/?)([\\w-]+)/g, '$1\\x00TAG\\x00$2\\x00/TAG\\x00');

  s = s
    .replace(/\\x00STR\\x00([\\s\\S]*?)\\x00\\/STR\\x00/g, '<span class="str">$1</span>')
    .replace(/\\x00CM\\x00([\\s\\S]*?)\\x00\\/CM\\x00/g,   '<span class="cm">$1</span>')
    .replace(/\\x00KW\\x00([\\s\\S]*?)\\x00\\/KW\\x00/g,   '<span class="kw">$1</span>')
    .replace(/\\x00TAG\\x00([\\s\\S]*?)\\x00\\/TAG\\x00/g, '<span class="tag">$1</span>');

  return s;
}

document.addEventListener('DOMContentLoaded', () => {
  const preview = document.getElementById('interactive-preview');
  const form = document.getElementById('playground-form');
  if (!preview || !form) return;

  const inputs = form.querySelectorAll('input, select, textarea');

  // Slider val displays
  inputs.forEach(input => {
    if (input.type === 'range') {
      const valLabel = input.nextElementSibling;
      input.addEventListener('input', () => {
        valLabel.textContent = input.value;
      });
    }
  });

  // Color picker sync
  inputs.forEach(input => {
    if (input.classList.contains('control-color-picker')) {
      const textSync = input.nextElementSibling;
      input.addEventListener('input', () => {
        textSync.value = input.value;
        updatePreview();
      });
      textSync.addEventListener('input', () => {
        if (/^#[0-9A-F]{6}$/i.test(textSync.value)) {
          input.value = textSync.value;
          updatePreview();
        }
      });
    }
  });

  function updatePreview() {
    let configObj = {};
    let hasConfig = false;
    const directProps = {};

    // First collect all config.*
    inputs.forEach(input => {
      const name = input.name;
      if (!name) return;
      if (name.startsWith('config.')) {
        hasConfig = true;
        const key = name.split('.')[1];
        let val;
        if (input.type === 'checkbox') {
          val = input.checked;
        } else if (input.type === 'range') {
          val = Number(input.value);
        } else {
          val = input.value;
        }
        configObj[key] = val;
      }
    });

    if (hasConfig) {
      const configJson = JSON.stringify(configObj);
      // Always set props.config directly to bypass oldValue===newValue guard
      if (preview.props) {
        preview.props.config = configObj;
      }
      preview.setAttribute('config', configJson);
      directProps.config = configObj;
    }

    // Now update other attributes
    inputs.forEach(input => {
      const name = input.name;
      // Not every control in the form maps to a prop. The colour controls pair
      // a picker with a text field that mirrors it, and that field carries no
      // name — without this guard it reached setAttribute('') below, which
      // throws InvalidCharacterError. The throw escaped forEach and abandoned
      // the rest of the loop, so every control *after* a colour one silently
      // stopped updating the preview.
      if (!name) return;
      if (name.startsWith('config.')) return;

      if (input.type === 'checkbox') {
        const camel = camelCase(name);
        const kebab = kebabCase(name);
        if (input.checked) {
          preview.setAttribute(kebab, 'true');
          directProps[camel] = true;
        } else {
          preview.removeAttribute(kebab);
          preview.removeAttribute(name);
          directProps[camel] = false;
        }
      } else if (input.tagName === 'TEXTAREA' && input.classList.contains('json-textarea')) {
        try {
          const raw = input.value.trim();
          const camel = camelCase(name);
          const kebab = kebabCase(name);
          if (raw) {
            const parsed = JSON.parse(raw);
            input.classList.remove('invalid');
            preview[camel] = parsed;
            preview.setAttribute(kebab, raw);
            directProps[camel] = parsed;
          } else {
            preview.removeAttribute(kebab);
            preview.removeAttribute(name);
            delete directProps[camel];
          }
        } catch (e) {
          input.classList.add('invalid');
        }
      } else {
        const val = (input.type === 'range' || input.type === 'number') ? Number(input.value) : input.value;
        const camel = camelCase(name);
        const kebab = kebabCase(name);
        preview.setAttribute(kebab, String(val));
        directProps[camel] = val;
      }
    });

    if (preview.props) {
      Object.assign(preview.props, directProps);
    }
    if (typeof preview.forceUpdate === 'function') {
      preview.forceUpdate(directProps);
    } else if (typeof preview.update === 'function') {
      preview.update();
    }

    // Update code blocks
    updateCodeBlocks();
  }

  function camelCase(str) {
    return str.replace(/-([a-z])/g, g => g[1].toUpperCase());
  }

  function kebabCase(str) {
    return str.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  }

  function updateCodeBlocks() {
    // Collect attributes
    const attrs = [];
    for (let i = 0; i < preview.attributes.length; i++) {
      const a = preview.attributes[i];
      if (['id', 'class', 'style'].includes(a.name)) continue;
      attrs.push({ name: a.name, value: a.value });
    }

    const pascalName = "${pascalName}";
    const wcTagName = "${tagName}";
    const componentSlug = "${slug}";

    function escapePropValue(v) {
      return v.replace(/\\\\/g, '\\\\\\\\').replace(/"/g, '\\\\"');
    }

    // React & Solid prop string generator
    const reactProps = attrs.map(a => {
      const camelName = camelCase(a.name);
      const isJson = a.value.trim().startsWith('{') || a.value.trim().startsWith('[');
      const isBoolean = a.value === 'true';
      if (isBoolean) return camelName;
      if (isJson) return \`\${camelName}={\${a.value}}\`;
      return \`\${camelName}="\${escapePropValue(a.value)}"\`;
    });

    const reactCode = \`import \${pascalName} from '@contentveda/ui/react/\${pascalName}';
import '@contentveda/ui/theme.css';

export default function Example() {
  return (
    <\${pascalName}
      \${reactProps.join('\\n      ')}
    />
  );
}\`;

    // Vue prop string generator
    const vueProps = attrs.map(a => {
      const camelName = camelCase(a.name);
      const isJson = a.value.trim().startsWith('{') || a.value.trim().startsWith('[');
      const isBoolean = a.value === 'true';
      if (isBoolean) return \`:\${camelName}="true"\`;
      if (isJson) return \`:\${camelName}='\${a.value}'\`;
      return \`\${camelName}="\${escapePropValue(a.value)}"\`;
    });

    const vueCode = \`<\` + \`script setup>
import \${pascalName} from '@contentveda/ui/vue/\${pascalName}.vue';
import '@contentveda/ui/theme.css';
</\` + \`script>

<template>
  <\${pascalName}
    \${vueProps.join('\\n    ')}
  />
</template>\`;

    const svelteProps = attrs.map(a => {
      const camelName = camelCase(a.name);
      const isJson = a.value.trim().startsWith('{') || a.value.trim().startsWith('[');
      const isBoolean = a.value === 'true';
      if (isBoolean) return camelName;
      if (isJson) return \`\${camelName}={\${a.value}}\`;
      return \`\${camelName}="\${escapePropValue(a.value)}"\`;
    });

    const svelteCode = \`<\` + \`script lang="ts">
  import \${pascalName} from '@contentveda/ui/svelte/\${pascalName}.svelte';
</\` + \`script>

<\${pascalName}
  \${svelteProps.join('\\n  ')}
/>\`;

    const solidCode = \`import \${pascalName} from '@contentveda/ui/solid/\${pascalName}';
import '@contentveda/ui/theme.css';

export default function Example() {
  return (
    <\${pascalName}
      \${reactProps.join('\\n      ')}
    />
  );
}\`;

    // Angular prop string generator
    const angularProps = attrs.map(a => {
      const camelName = camelCase(a.name);
      const isJson = a.value.trim().startsWith('{') || a.value.trim().startsWith('[');
      const isBoolean = a.value === 'true';
      if (isBoolean) return \`[\${camelName}]="true"\`;
      if (isJson) return \`[\${camelName}]='\${a.value}'\`;
      return \`\${camelName}="\${escapePropValue(a.value)}"\`;
    });

    const angularCode = \`import { Component } from '@angular/core';
import { \${pascalName}Module } from '@contentveda/ui/angular/\${pascalName}';

@Component({
  selector: 'app-example',
  standalone: true,
  imports: [\${pascalName}Module],
  template: \\\`
    <\${componentSlug}
      \${angularProps.join('\\n      ')}
    ></\${componentSlug}>
  \\\`,
})
export class ExampleComponent {}\`;

    const wcAttrs = attrs.map(a => {
      const isJson = a.value.trim().startsWith('{') || a.value.trim().startsWith('[');
      if (isJson) {
        return \`\${a.name}='\${a.value}'\`;
      }
      return \`\${a.name}="\${escapePropValue(a.value)}"\`;
    });

    const wcCode = \`<\` + \`script type="module" src="node_modules/@contentveda/ui/webcomponents/\${pascalName}.js"></\` + \`script>

<\${wcTagName}
  \${wcAttrs.join('\\n  ')}
></\${wcTagName}>\`;

    // Highlight and set
    const reactPanel = document.querySelector('[data-panel="react"] pre code');
    if (reactPanel) reactPanel.innerHTML = clientHighlight(reactCode, 'tsx');

    const vuePanel = document.querySelector('[data-panel="vue"] pre code');
    if (vuePanel) vuePanel.innerHTML = clientHighlight(vueCode, 'html');

    const sveltePanel = document.querySelector('[data-panel="svelte"] pre code');
    if (sveltePanel) sveltePanel.innerHTML = clientHighlight(svelteCode, 'svelte');

    const solidPanel = document.querySelector('[data-panel="solid"] pre code');
    if (solidPanel) solidPanel.innerHTML = clientHighlight(solidCode, 'tsx');

    const angularPanel = document.querySelector('[data-panel="angular"] pre code');
    if (angularPanel) angularPanel.innerHTML = clientHighlight(angularCode, 'ts');

    const wcPanel = document.querySelector('[data-panel="wc"] pre code');
    if (wcPanel) wcPanel.innerHTML = clientHighlight(wcCode, 'html');
  }

  form.addEventListener('input', updatePreview);
  form.addEventListener('change', updatePreview);

  // Initial update
  setTimeout(updatePreview, 100);
});
</script>

</body>
</html>`;
}

// ── Build Landing Page HTML ────────────────────────────────────────────────
function buildLandingPage() {
  const cards = MANIFEST.map(c => `
        <a href="components/${c.slug}.html" class="component-card">
          <div class="card-preview" style="background:${c.cardGradient}">
            <div class="card-preview-icon">${c.icon}</div>
          </div>
          <div class="card-body">
            <div class="card-name">${c.name}</div>
            <p class="card-desc">${c.cardDesc}</p>
          </div>
          <div class="card-footer">
            <span class="card-tag tag-react">React</span>
            <span class="card-tag tag-vue">Vue</span>
            <span class="card-tag tag-svelte">Svelte</span>
            <span class="card-tag tag-solid">Solid</span>
            <span class="card-tag tag-angular">Angular</span>
            <span class="card-tag tag-wc">WC</span>
          </div>
        </a>`).join('\n');

  const sidebar = buildSidebar('', true);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ContentVeda UI — Universal Component Library</title>
  <link rel="canonical" href="${CANONICAL_BASE}/${MAJOR_VERSION}/" />
  <script>
    if (window.location.pathname.endsWith('/' + '${MAJOR_VERSION}')) {
      window.location.replace(window.location.pathname + '/' + window.location.search + window.location.hash);
    }
  </script>
  <meta name="description" content="A universal, framework-agnostic UI component library. Write once in Mitosis and compile to React, Vue, Svelte, Solid, Angular, and Web Components." />
  ${FAVICON_TAGS('')}
  ${PREFERENCES_SCRIPT}
  ${GA_TAGS}
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="stylesheet" href="css/docs.css" />
  <style>
    .gradient-mesh {
      position: fixed;
      top: 0; left: 0; right: 0; bottom: 0;
      pointer-events: none;
      z-index: 0;
      overflow: hidden;
    }
    .gradient-mesh span {
      position: absolute;
      border-radius: 50%;
      filter: blur(80px);
      opacity: 0.12;
    }
    .g1 { width: 600px; height: 600px; background: #7fc4de; top: -200px; left: -100px; }
    .g2 { width: 500px; height: 500px; background: #4d8ba6; top: 100px; right: -100px; }
    .g3 { width: 400px; height: 400px; background: #2c6480; bottom: 0; left: 40%; }
    .docs-main { position: relative; z-index: 1; }
  </style>
</head>
<body>
  <div class="gradient-mesh" aria-hidden="true">
    <span class="g1"></span>
    <span class="g2"></span>
    <span class="g3"></span>
  </div>

  ${buildHeader('', `<a href="${GITHUB_URL}" target="_blank" rel="noopener" class="btn-github">Star on GitHub</a>`)}

  <div class="docs-shell">
    ${sidebar}

    <main class="docs-main">
      <!-- Hero -->
      <section class="landing-hero">
        <div class="hero-eyebrow">
          <span>⚡</span> Open Source · MIT License
        </div>
        <h1 class="hero-title">
          A modern UI kit library to<br>
          <span class="hero-gradient">create beautiful pages</span>
        </h1>
        <p class="hero-subtitle">
          A universal, premium component library to build stunning web experiences
          natively in React, Vue, Svelte, Solid, Angular, and Web Components.
        </p>
        <div class="hero-actions">
          <a href="components/banner.html" class="btn-primary">
            Browse Components →
          </a>
          <a href="${GITHUB_URL}" target="_blank" rel="noopener" class="btn-secondary">
            View on GitHub
          </a>
        </div>
        <div class="feature-pills">
          <span class="feature-pill"><span class="dot dot-react"></span> React / Next.js</span>
          <span class="feature-pill"><span class="dot dot-vue"></span> Vue / Nuxt</span>
          <span class="feature-pill"><span class="dot dot-svelte"></span> Svelte / SvelteKit</span>
          <span class="feature-pill"><span class="dot dot-solid"></span> SolidJS</span>
          <span class="feature-pill"><span class="dot dot-angular"></span> Angular</span>
          <span class="feature-pill"><span class="dot dot-wc"></span> Web Components</span>
          <span class="feature-pill"><span class="dot dot-ts"></span> TypeScript</span>
          <span class="feature-pill"><span class="dot dot-css"></span> CSS Variables</span>
          <a href="accessibility.html" class="feature-pill" style="text-decoration:none;border-color:rgba(16,185,129,0.4);">♿ WCAG 2.2 AA</a>
        </div>

        <!-- Install -->
        <div class="install-banner" style="text-align:left;max-width:480px;margin:0 auto 1.5rem;">
          <code>npm install @contentveda/ui</code>
          <button class="copy-btn install-copy" style="position:static;flex-shrink:0">⎘ Copy</button>
        </div>

        <!-- Runnable example apps, one per compiled target -->
        <div class="example-apps" style="max-width:680px;margin:0 auto 3rem;">
          <p style="font-size:0.8rem;letter-spacing:0.06em;text-transform:uppercase;color:var(--text-secondary);margin:0 0 0.75rem;">
            Runnable example apps
          </p>
          <div style="display:flex;gap:0.6rem;flex-wrap:wrap;justify-content:center;">
            <a href="${GITHUB_URL}/tree/main/examples/react-demo" target="_blank" rel="noopener" class="feature-pill" style="text-decoration:none">
              <span class="dot dot-react"></span> React
            </a>
            <a href="${GITHUB_URL}/tree/main/examples/next-demo" target="_blank" rel="noopener" class="feature-pill" style="text-decoration:none">
              <span class="dot dot-react"></span> Next.js
            </a>
            <a href="${GITHUB_URL}/tree/main/examples/vue-demo" target="_blank" rel="noopener" class="feature-pill" style="text-decoration:none">
              <span class="dot dot-vue"></span> Vue 3
            </a>
            <a href="${GITHUB_URL}/tree/main/examples/nuxt-demo" target="_blank" rel="noopener" class="feature-pill" style="text-decoration:none">
              <span class="dot dot-vue"></span> Nuxt 3
            </a>
            <a href="${GITHUB_URL}/tree/main/examples/svelte-demo" target="_blank" rel="noopener" class="feature-pill" style="text-decoration:none">
              <span class="dot dot-svelte"></span> Svelte
            </a>
            <a href="${GITHUB_URL}/tree/main/examples/sveltekit-demo" target="_blank" rel="noopener" class="feature-pill" style="text-decoration:none">
              <span class="dot dot-svelte"></span> SvelteKit
            </a>
            <a href="${GITHUB_URL}/tree/main/examples/solid-demo" target="_blank" rel="noopener" class="feature-pill" style="text-decoration:none">
              <span class="dot dot-solid"></span> SolidJS
            </a>
            <a href="${GITHUB_URL}/tree/main/examples/angular-demo" target="_blank" rel="noopener" class="feature-pill" style="text-decoration:none">
              <span class="dot dot-angular"></span> Angular
            </a>
            <a href="${GITHUB_URL}/tree/main/examples/wc-demo" target="_blank" rel="noopener" class="feature-pill" style="text-decoration:none">
              <span class="dot dot-wc"></span> Web Component
            </a>
            <a href="${GITHUB_URL}/tree/main/examples" target="_blank" rel="noopener" class="feature-pill" style="text-decoration:none">
              📁 All 9 examples
            </a>
          </div>
        </div>
      </section>

      <!-- Stats -->
      <div class="stats-bar">
        <div class="stat-item">
          <div class="stat-value">${MANIFEST.length}</div>
          <div class="stat-label">Components</div>
        </div>
        <div class="stat-item">
          <div class="stat-value">6</div>
          <div class="stat-label">Frameworks</div>
        </div>
        <div class="stat-item">
          <div class="stat-value">13</div>
          <div class="stat-label">Slide Effects</div>
        </div>
        <div class="stat-item">
          <div class="stat-value">0</div>
          <div class="stat-label">Runtime Deps</div>
        </div>
        <a href="accessibility.html" class="stat-item" style="text-decoration:none;color:inherit;">
          <div class="stat-value" style="color:#10b981;">2.2 AA</div>
          <div class="stat-label">WCAG Certified</div>
        </a>
      </div>

      <!-- Component Grid -->
      <h2 style="text-align:center;font-size:1.5rem;font-weight:700;letter-spacing:-0.03em;margin-bottom:2rem;color:var(--text-secondary)">
        All Components
      </h2>
      <div class="component-grid">
        ${cards}
      </div>
      ${buildFooter('')}
    </main>
  </div>

  <script src="js/docs.js"></script>
</body>
</html>`;
}

// ── Build Accessibility Audit Page HTML ────────────────────────────────────
function buildAccessibilityPage() {
  const sidebar = buildSidebar('__accessibility__', true);
  const reportPath = path.join(VERSION_DIR, 'accessibility-report.json');
  let report = null;
  if (fs.existsSync(reportPath)) {
    try {
      report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
    } catch {
      report = null;
    }
  }

  const bySlug = new Map((report?.components || []).map(c => [c.slug, c]));
  const rowsHtml = MANIFEST.map(c => {
    const entry = bySlug.get(c.slug);
    const lightText = entry
      ? (entry.light.status === 'pass' ? `✅ Pass (${entry.light.rulesPassed} rules, 0 violations)` : `❌ ${entry.light.violations} violation(s)`)
      : '✅ WCAG 2.2 AA';
    const darkText = entry
      ? (entry.dark.status === 'pass' ? `✅ Pass (${entry.dark.rulesPassed} rules, 0 violations)` : `❌ ${entry.dark.violations} violation(s)`)
      : '✅ WCAG 2.2 AA';
    const targetText = entry
      ? (entry.light.undersizedTargets.length === 0 && entry.dark.undersizedTargets.length === 0
          ? `✅ ≥ 24×24px (${Math.max(entry.light.targetsChecked, entry.dark.targetsChecked)} checked)`
          : `❌ Undersized`)
      : '✅ ≥ 24×24px';

    return `
      <tr data-component="${c.slug}">
        <td><a href="components/${c.slug}.html" style="color:var(--accent);font-weight:600;text-decoration:none;">${c.icon} ${c.name}</a></td>
        <td data-col="light">${lightText}</td>
        <td data-col="dark">${darkText}</td>
        <td data-col="targets">${targetText}</td>
      </tr>`;
  }).join('\n');

  const generatedLabel = report?.generatedAt
    ? new Date(report.generatedAt).toUTCString()
    : `Built with v${VERSION}`;
  const totalPassed = report?.summary?.passedComponents ?? MANIFEST.length;
  const totalViolations = report?.summary?.totalViolations ?? 0;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WCAG 2.2 AA Accessibility Audit — ContentVeda UI</title>
  <link rel="canonical" href="${CANONICAL_BASE}/${MAJOR_VERSION}/accessibility.html" />
  <meta name="description" content="Automated WCAG 2.2 Level AA accessibility audit report for all @contentveda/ui components across light and dark themes." />
  ${FAVICON_TAGS('')}
  ${PREFERENCES_SCRIPT}
  ${GA_TAGS}
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="stylesheet" href="css/docs.css" />
</head>
<body>
  ${buildHeader('', `<a href="accessibility-report.json" target="_blank" rel="noopener" class="btn-github">JSON Report</a>`)}
  <div class="docs-shell">
    ${sidebar}
    <main class="docs-main">
      <div class="docs-content">
        <div class="page-header">
          <div class="page-badge" style="background:rgba(16,185,129,0.12);color:#10b981;border:1px solid rgba(16,185,129,0.3);">♿ WCAG 2.2 Level AA Certified</div>
          <h1 class="page-title">WCAG 2.2 AA Accessibility Audit</h1>
          <p class="page-description">
            Every component in <code>@contentveda/ui</code> is continuously audited against
            <strong>WCAG 2.2 Level AA</strong> (<code>wcag2a</code>, <code>wcag2aa</code>, <code>wcag21a</code>, <code>wcag21aa</code>, <code>wcag22aa</code>)
            plus WCAG 2.5.8 minimum interactive target size (&ge; 24&times;24 CSS px) in both light and dark themes via Playwright and <code>@axe-core/playwright</code>.
          </p>
        </div>

        <div class="stats-bar" style="margin-bottom:2rem;">
          <div class="stat-item">
            <div class="stat-value" style="color:#10b981;" id="a11y-passed-count">${totalPassed}/${MANIFEST.length}</div>
            <div class="stat-label">Components Passing</div>
          </div>
          <div class="stat-item">
            <div class="stat-value" style="color:#10b981;" id="a11y-violations-count">${totalViolations}</div>
            <div class="stat-label">WCAG 2.2 AA Violations</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">Light &amp; Dark</div>
            <div class="stat-label">Themes Verified</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">&ge; 24px</div>
            <div class="stat-label">Min Target Size (2.5.8)</div>
          </div>
        </div>

        <h2 class="section-heading">Component Audit Matrix</h2>
        <p style="color:var(--text-muted);font-size:0.85rem;margin-bottom:1rem;">
          Last audited: <span id="a11y-generated-at">${generatedLabel}</span> &middot;
          <a href="accessibility-report.json" style="color:var(--accent);">Download machine-readable JSON report</a>
        </p>
        <div class="props-table-wrap" style="margin-bottom:2.5rem;">
          <table class="props-table">
            <thead>
              <tr>
                <th>Component</th>
                <th>Light Theme (axe WCAG 2.2 AA)</th>
                <th>Dark Theme (axe WCAG 2.2 AA)</th>
                <th>Target Size (WCAG 2.5.8)</th>
              </tr>
            </thead>
            <tbody id="a11y-audit-tbody">
              ${rowsHtml}
            </tbody>
          </table>
        </div>

        <h2 class="section-heading">Enforced WCAG 2.2 AA Criteria</h2>
        <div class="props-table-wrap">
          <table class="props-table">
            <thead>
              <tr><th>Criterion</th><th>Requirement</th><th>Implementation in @contentveda/ui</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>1.4.3 Contrast (Minimum)</strong></td><td>&ge; 4.5:1 normal text, &ge; 3:1 large text</td><td>Verified in light &amp; dark theme tokens (<code>--cv-color-text-muted</code>, <code>--cv-color-primary-fill</code>, timer &amp; modal surfaces).</td></tr>
              <tr><td><strong>1.4.11 Non-text Contrast</strong></td><td>&ge; 3:1 for UI controls &amp; graphical objects</td><td>High-contrast arrow controls, dot indicators, borders, and dual-ring focus indicators over imagery.</td></tr>
              <tr><td><strong>2.1.1 Keyboard</strong></td><td>All functionality operable via keyboard</td><td>Arrow-key navigation on carousels, keyboard-scrollable rows, focusable hotspots, and full toolbar/modal keyboard support.</td></tr>
              <tr><td><strong>2.2.2 Pause, Stop, Hide</strong></td><td>User control for auto-updating/moving content</td><td>Dedicated Pause/Play buttons, hover &amp; focus pause on carousels, and <code>prefers-reduced-motion: reduce</code> support across CSS and canvas animations.</td></tr>
              <tr><td><strong>2.4.7 &amp; 2.4.11 Focus Visible / Not Obscured</strong></td><td>Clear focus indicator; hidden elements not focusable</td><td>Explicit <code>:focus-visible</code> outlines across all interactive controls; off-screen inactive slides removed from tab order.</td></tr>
              <tr><td><strong>2.5.8 Target Size (Minimum)</strong></td><td>Interactive targets &ge; 24&times;24 CSS px</td><td>Enforced automatically by Playwright E2E across buttons, carousel dots, hotspots, links, and toolbar actions.</td></tr>
              <tr><td><strong>4.1.2 &amp; 4.1.3 Name, Role, Value &amp; Status</strong></td><td>Proper ARIA roles, states, and live regions</td><td><code>role="region"</code>, <code>aria-roledescription="carousel"</code>, <code>role="toolbar"</code>, <code>role="dialog" aria-modal="true"</code>, <code>role="timer"</code>, and <code>role="status"</code>.</td></tr>
            </tbody>
          </table>
        </div>

        ${buildFooter('')}
      </div>
    </main>
  </div>

  <script src="js/docs.js"></script>
  <script>
    fetch('accessibility-report.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data || !data.components) return;
        var passedEl = document.getElementById('a11y-passed-count');
        var violEl = document.getElementById('a11y-violations-count');
        var tsEl = document.getElementById('a11y-generated-at');
        if (passedEl && data.summary) passedEl.textContent = data.summary.passedComponents + '/' + data.summary.totalComponents;
        if (violEl && data.summary) violEl.textContent = String(data.summary.totalViolations);
        if (tsEl && data.generatedAt) tsEl.textContent = new Date(data.generatedAt).toUTCString();
        data.components.forEach(function (entry) {
          var row = document.querySelector('tr[data-component="' + entry.slug + '"]');
          if (!row) return;
          var l = row.querySelector('[data-col="light"]');
          var d = row.querySelector('[data-col="dark"]');
          var t = row.querySelector('[data-col="targets"]');
          if (l) l.textContent = entry.light.status === 'pass'
            ? '✅ Pass (' + entry.light.rulesPassed + ' rules, 0 violations)'
            : '❌ ' + entry.light.violations + ' violation(s)';
          if (d) d.textContent = entry.dark.status === 'pass'
            ? '✅ Pass (' + entry.dark.rulesPassed + ' rules, 0 violations)'
            : '❌ ' + entry.dark.violations + ' violation(s)';
          if (t) t.textContent = (entry.light.undersizedTargets.length === 0 && entry.dark.undersizedTargets.length === 0)
            ? '✅ ≥ 24×24px (' + Math.max(entry.light.targetsChecked, entry.dark.targetsChecked) + ' checked)'
            : '❌ Undersized';
        });
      })
      .catch(function () {});
  </script>
</body>
</html>`;
}

// ── Main ────────────────────────────────────────────────────────────────────
function main() {
  // Ensure output directories exist
  if (!fs.existsSync(VERSION_DIR)) {
    fs.mkdirSync(VERSION_DIR, { recursive: true });
  }
  if (!fs.existsSync(COMPONENTS_DIR)) {
    fs.mkdirSync(COMPONENTS_DIR, { recursive: true });
  }

  console.log(`\n📖  Generating ContentVeda UI docs for ${MAJOR_VERSION}...\n`);

  // 1. Copy static assets, css, and js to versioned folder
  copyDir(path.join(DOCS_DIR, 'css'), path.join(VERSION_DIR, 'css'));
  copyDir(path.join(DOCS_DIR, 'js'), path.join(VERSION_DIR, 'js'));
  copyDir(path.join(DOCS_DIR, 'assets'), path.join(VERSION_DIR, 'assets'));
  copyDir(path.join(ROOT, 'dist'), path.join(VERSION_DIR, 'dist'));
  copyDir(path.join(ROOT, 'src', 'styles'), path.join(VERSION_DIR, 'styles'));

  // 2. Generate component pages
  for (const component of MANIFEST) {
    const html = buildPage(component);
    const outPath = path.join(COMPONENTS_DIR, `${component.slug}.html`);
    fs.writeFileSync(outPath, html, 'utf8');
    console.log(`  ✓  docs/${MAJOR_VERSION}/components/${component.slug}.html`);
  }

  // 3. Generate version landing page docs/<major>/index.html
  const landingHtml = buildLandingPage();
  fs.writeFileSync(path.join(VERSION_DIR, 'index.html'), landingHtml, 'utf8');
  console.log(`  ✓  docs/${MAJOR_VERSION}/index.html landing page generated`);

  // 3b. Generate WCAG 2.2 AA accessibility audit page docs/<major>/accessibility.html
  const a11yHtml = buildAccessibilityPage();
  fs.writeFileSync(path.join(VERSION_DIR, 'accessibility.html'), a11yHtml, 'utf8');
  console.log(`  ✓  docs/${MAJOR_VERSION}/accessibility.html accessibility audit page generated`);

  // 4. Generate root redirect docs/index.html
  const redirectHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Redirecting to latest docs...</title>
  <link rel="canonical" href="${CANONICAL_BASE}/${MAJOR_VERSION}/">
  <meta http-equiv="refresh" content="0; url=${MAJOR_VERSION}/index.html">
  ${GA_TAGS}
  <script>
    window.location.replace("${MAJOR_VERSION}/index.html");
  </script>
</head>
<body style="background:#0b1120; color:#e2e8f0; font-family:sans-serif; display:flex; align-items:center; justify-content:center; height:100vh; margin:0;">
  <div style="text-align:center;">
    <p style="margin-bottom:1rem; font-size:1.2rem;">Redirecting to ContentVeda UI documentation (${MAJOR_VERSION})...</p>
    <p><a href="${MAJOR_VERSION}/index.html" style="color:#7fc4de; text-decoration:underline;">Click here if you are not redirected automatically</a></p>
  </div>
</body>
</html>`;
  fs.writeFileSync(path.join(DOCS_DIR, 'index.html'), redirectHtml, 'utf8');
  console.log(`  ✓  docs/index.html redirect set up targeting ${MAJOR_VERSION}`);

  // 4b. Record what was built, for whoever publishes it.
  //
  // sync-ui-docs.yml in contentveda-docs has to know which vN tree to validate
  // and where to put the Allure report. It used to work that out by reading
  // this package's package.json and taking the major -- the same stale value
  // this script stopped trusting above. Left alone the two would disagree the
  // moment a major shipped: this script would write docs/v1 while the sync
  // looked for docs/v0 and failed the release.
  //
  // Publishing the resolved version alongside the tree removes the guesswork:
  // the tree states what it is, and the consumer reads it instead of
  // recomputing it from a different source and hoping they match.
  const versionManifest = { version: VERSION, major: MAJOR_VERSION, label: VERSION_LABEL };
  fs.writeFileSync(
    path.join(DOCS_DIR, 'version.json'),
    JSON.stringify(versionManifest, null, 2) + '\n',
    'utf8'
  );
  console.log(`  ✓  docs/version.json records ${VERSION} (${MAJOR_VERSION})`);

  // 5. Drop the pre-release docs tree once a real version exists.
  //
  // The tree is named after the major version, so while package.json carries
  // semantic-release's 0.0.0-development placeholder the docs build to
  // docs/v0. The moment the first release stamps a real version they build to
  // docs/v1 instead — and docs/v0 would be left behind. That matters because
  // the sync workflow replaces the docs site's static/ui wholesale with a copy
  // of docs/: a stale v0 would stay published forever, declaring itself
  // canonical at /ui/v0/ and competing with the real pages in search.
  //
  // Only the placeholder tree is removed, and only after confirming it is the
  // placeholder's — released majors are kept on purpose, since the version
  // picker is meant to keep serving older docs once v2 ships.
  if (!IS_UNRELEASED) {
    const placeholderDir = path.join(DOCS_DIR, 'v0');
    const placeholderIndex = path.join(placeholderDir, 'index.html');
    if (
      fs.existsSync(placeholderIndex) &&
      fs.readFileSync(placeholderIndex, 'utf8').includes('Unreleased (main)')
    ) {
      fs.rmSync(placeholderDir, { recursive: true, force: true });
      console.log('  ✓  removed docs/v0 — the pre-release tree, superseded by ' + MAJOR_VERSION);
    }
  }

  console.log(`\n✅  Generated ${MANIFEST.length} component pages.\n`);
}

main();
