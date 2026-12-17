import fs from 'node:fs';
import { withPayload } from '@payloadcms/next/withPayload';

/**
 * Redirects, in two groups:
 *
 * 1. content/redirects.json: old pages with no exact match on the new site, sent to the
 *    closest page (see seo-migration/url-parity.csv). Managed in the dashboard (Redirects)
 *    and written to this file before every build by scripts/pull-content.ts.
 * 2. WORDPRESS below: the patterns WordPress answered on (feeds, archives, the old
 *    sitemaps, the login page), so links and bookmarks to them still land somewhere useful.
 *
 * Every redirect is a single hop straight to the final address, trailing slash included.
 */
const withSlash = (p) => `${String(p).split('#')[0].split('?')[0].replace(/\/+$/, '')}/`;

/** Addresses of the published pages (content/pages/*.json), trailing slash included. */
function pageRoutes() {
  try {
    const dir = new URL('./content/pages/', import.meta.url);
    return new Set(
      fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .map((f) => JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8')))
        .filter((p) => p.kind !== 'site' && p.route)
        .map((p) => withSlash(p.route)),
    );
  } catch {
    return new Set();
  }
}

function contentRedirects() {
  try {
    const list = JSON.parse(fs.readFileSync(new URL('./content/redirects.json', import.meta.url), 'utf8'));
    const pages = pageRoutes();
    return list
      .filter((r) => r.from && r.to && r.from !== r.to)
      .filter((r) => {
        // 3.7.5: a redirect never hides a page that is on the website. A dashboard redirect from
        // /patient-information/patient-information-form/ to /patient-information/#forms sent the
        // "Complete the patient information form" button back to where it was clicked.
        if (!pages.has(withSlash(r.from))) return true;
        console.warn(`[redirects] IGNORED ${r.from} -> ${r.to}: ${r.from} is a page on the website. Remove this redirect under Redirects in the dashboard.`);
        return false;
      })
      .map((r) => ({ source: r.from.replace(/\/+$/, '') || '/', destination: r.to, statusCode: r.type === '302' ? 302 : 301 }));
  } catch {
    return [];
  }
}

const WORDPRESS = [
  // Old XML sitemaps (Yoast) and the WordPress core sitemap: Search Console may still request them.
  ['/sitemap_index.xml', '/sitemap.xml'],
  ['/wp-sitemap.xml', '/sitemap.xml'],
  ['/page-sitemap.xml', '/sitemap.xml'],
  ['/post-sitemap.xml', '/sitemap.xml'],
  ['/category-sitemap.xml', '/sitemap.xml'],
  ['/post_tag-sitemap.xml', '/sitemap.xml'],
  ['/post-archive-sitemap.xml', '/sitemap.xml'],
  ['/sitemap.rss', '/sitemap.xml'],
  // Feeds and archives
  ['/feed', '/blog/'],
  ['/comments/feed', '/blog/'],
  ['/blog/feed', '/blog/'],
  ['/category/:path*', '/blog/'],
  ['/tag/:path*', '/blog/'],
  ['/author/:path*', '/about/'],
  ['/blog/page/:n', '/blog/'],
  ['/page/:n', '/blog/'],
  ['/:year(\\d{4})/:month(\\d{2})/:path*', '/blog/'],
  // The WordPress login and admin: staff now sign in to the dashboard at /admin.
  ['/wp-admin/:path*', '/admin'],
  ['/wp-admin', '/admin'],
  ['/wp-login.php', '/admin'],
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: true,
  // The public site keeps trailing slashes (middleware.ts adds one); /admin, /cms and /api must not get one.
  skipTrailingSlashRedirect: true,
  reactStrictMode: true,
  poweredByHeader: false,
  // The page templates and content files are read at build time and by the preview and 404 routes.
  outputFileTracingIncludes: {
    '/**': ['./content/**/*', './public/assets/**/*'],
  },
  async redirects() {
    return [
      ...contentRedirects(),
      ...WORDPRESS.map(([source, destination]) => ({ source, destination, statusCode: 301 })),
      // Older or likely links to the patient feedback page (3.7.0). /feedback (no slash) is handled by middleware.
      ...['/review', '/reviews', '/leave-a-review', '/rate-us', '/patient-feedback'].map((source) => ({ source, destination: '/feedback/', statusCode: 301 })),
    ];
  },
  // Google Ads landing pages: static files in public/lp, served without the .html.
  async rewrites() {
    return [
      { source: '/lp/dental-implants', destination: '/lp/dental-implants.html' },
      { source: '/lp/wisdom-teeth', destination: '/lp/wisdom-teeth.html' },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
      { source: '/images/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }] },
      { source: '/assets/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      // Landing page files (Rowayne's cache settings, scoped to /lp)
      { source: '/lp/assets/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, must-revalidate' }] },
      { source: '/lp/images/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000, immutable' }] },
    ];
  },
};

/**
 * Payload adds colour-scheme client hint headers (Accept-CH, Critical-CH, Vary) to every
 * address. On the public site Critical-CH makes Chrome request each page twice, which costs
 * about half a second on mobile. Keep those headers for the Payload screens at /cms only.
 */
const withCms = withPayload(nextConfig);
const payloadHeaders = withCms.headers;
withCms.headers = async () => {
  const all = (await payloadHeaders()) || [];
  return all.flatMap((rule) => {
    const hints = rule.headers.filter((h) => ['Accept-CH', 'Critical-CH', 'Vary'].includes(h.key) && /Sec-CH-Prefers-Color-Scheme/.test(h.value));
    if (rule.source !== '/:path*' || !hints.length) return [rule];
    const rest = rule.headers.filter((h) => !hints.includes(h));
    return [
      ...(rest.length ? [{ ...rule, headers: rest }] : []),
      { source: '/cms', headers: hints },
      { source: '/cms/:path*', headers: hints },
    ];
  });
};

export default withCms;
