import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

const WCAG_22_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const COMPONENTS = [
  { slug: 'banner', name: 'Banner' },
  { slug: 'announcement-bar', name: 'Announcement Bar' },
  { slug: 'grid-banner', name: 'Grid Banner' },
  { slug: 'media-grid', name: 'Media Grid' },
  { slug: 'row-scrollable', name: 'Row Scrollable' },
  { slug: 'sliding-banner', name: 'Sliding Banner' },
  { slug: 'alternating-slider', name: 'Alternating Slider' },
  { slug: 'timer-widget', name: 'Timer Widget' },
  { slug: 'wysiwyg-renderer', name: 'WYSIWYG Renderer' },
  { slug: 'rich-text-editor', name: 'Rich Text Editor' },
];

interface ThemeAuditResult {
  theme: 'light' | 'dark';
  rulesPassed: number;
  violations: number;
  targetsChecked: number;
  undersizedTargets: string[];
  status: 'pass' | 'fail';
}

interface ComponentAuditEntry {
  slug: string;
  name: string;
  light: ThemeAuditResult;
  dark: ThemeAuditResult;
  status: 'pass' | 'fail';
}

const auditEntries = new Map<string, ComponentAuditEntry>();

function resolveDocsVersionDir(): string {
  const docsRoot = path.resolve(__dirname, '../../docs');
  const versionJsonPath = path.join(docsRoot, 'version.json');
  let major = 'v0';
  if (fs.existsSync(versionJsonPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(versionJsonPath, 'utf8'));
      if (parsed.major) major = parsed.major;
    } catch {
      // fall back to v0
    }
  }
  return path.join(docsRoot, major);
}

test.describe.serial('WCAG 2.2 AA Accessibility Audit', () => {
  for (const comp of COMPONENTS) {
    test(`${comp.name} passes WCAG 2.2 AA audit in light and dark themes`, async ({ page }) => {
      await page.goto(`/v0/components/${comp.slug}.html`);
      const preview = page.locator('#interactive-preview');
      await expect(preview).toBeVisible();
      // Give web components a brief tick to finish mounting shadow/light DOM
      await page.waitForTimeout(200);

      const themeResults: Record<'light' | 'dark', ThemeAuditResult> = {} as any;

      for (const theme of ['light', 'dark'] as const) {
        await page.evaluate((t) => {
          document.documentElement.setAttribute('data-theme', t);
        }, theme);
        await page.waitForTimeout(100);

        const axeResults = await new AxeBuilder({ page })
          .include('#interactive-preview')
          .exclude('iframe')
          .withTags(WCAG_22_AA_TAGS)
          .analyze();

        // WCAG 2.5.8 Target Size (Minimum): check visible interactive controls >= 24x24 CSS px
        const targetCheck = await page.evaluate(() => {
          const root = document.querySelector('#interactive-preview');
          if (!root) return { checked: 0, undersized: [] as string[] };
          const interactive = root.querySelectorAll('button, a[href], input:not([type="hidden"]), select, textarea');
          let checked = 0;
          const undersized: string[] = [];
          interactive.forEach((el) => {
            const style = window.getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) return;
            // Inline links inside prose paragraphs are exempt under WCAG 2.5.8 Inline exception
            if (el.tagName === 'A' && style.display === 'inline') return;
            checked++;
            if (rect.width < 23.5 || rect.height < 23.5) {
              const label = el.getAttribute('aria-label') || el.getAttribute('title') || el.className || el.tagName;
              undersized.push(`${label} (${Math.round(rect.width)}x${Math.round(rect.height)}px)`);
            }
          });
          return { checked, undersized };
        });

        const violationSummary = axeResults.violations.map(
          (v) => `[${v.impact}] ${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`
        );

        themeResults[theme] = {
          theme,
          rulesPassed: axeResults.passes.length,
          violations: axeResults.violations.length,
          targetsChecked: targetCheck.checked,
          undersizedTargets: targetCheck.undersized,
          status: axeResults.violations.length === 0 && targetCheck.undersized.length === 0 ? 'pass' : 'fail',
        };

        expect(
          axeResults.violations,
          `WCAG 2.2 AA violations on ${comp.slug} (${theme} theme):\n${violationSummary.join('\n')}`
        ).toHaveLength(0);

        expect(
          targetCheck.undersized,
          `WCAG 2.5.8 undersized interactive targets (<24x24px) on ${comp.slug} (${theme} theme): ${targetCheck.undersized.join(', ')}`
        ).toHaveLength(0);
      }

      auditEntries.set(comp.slug, {
        slug: comp.slug,
        name: comp.name,
        light: themeResults.light,
        dark: themeResults.dark,
        status: themeResults.light.status === 'pass' && themeResults.dark.status === 'pass' ? 'pass' : 'fail',
      });
    });
  }

  test('publishes WCAG 2.2 AA audit JSON and verifies accessibility report page', async ({ page }) => {
    const versionDir = resolveDocsVersionDir();
    const versionJsonPath = path.resolve(__dirname, '../../docs/version.json');
    let pkgVersion = '0.3.1';
    if (fs.existsSync(versionJsonPath)) {
      try {
        pkgVersion = JSON.parse(fs.readFileSync(versionJsonPath, 'utf8')).version || pkgVersion;
      } catch {
        // ignore
      }
    }

    const components = COMPONENTS.map((c) => auditEntries.get(c.slug)).filter(Boolean) as ComponentAuditEntry[];
    if (components.length === COMPONENTS.length) {
      const report = {
        standard: 'WCAG 2.2 Level AA',
        version: pkgVersion,
        generatedAt: new Date().toISOString(),
        tags: WCAG_22_AA_TAGS,
        summary: {
          totalComponents: components.length,
          passedComponents: components.filter((c) => c.status === 'pass').length,
          totalViolations: components.reduce((sum, c) => sum + c.light.violations + c.dark.violations, 0),
          totalRulesPassed: components.reduce((sum, c) => sum + c.light.rulesPassed + c.dark.rulesPassed, 0),
          themesTested: ['light', 'dark'],
        },
        components,
      };
      fs.mkdirSync(versionDir, { recursive: true });
      fs.writeFileSync(path.join(versionDir, 'accessibility-report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
    }

    // Verify the published docs accessibility audit page loads cleanly and renders the report
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/v0/accessibility.html');
    await expect(page).toHaveTitle(/WCAG 2\.2 AA Accessibility Audit/);
    await expect(page.locator('h1')).toContainText(/WCAG 2\.2 AA/i);

    for (const comp of COMPONENTS) {
      await expect(page.locator(`tr[data-component="${comp.slug}"]`)).toBeVisible();
    }
    expect(consoleErrors).toHaveLength(0);
  });
});
