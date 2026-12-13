const site = 'https://bricks666.github.io/semester/';
const image = new URL('social-preview.jpg', site).href;
const imageAlt = 'Semester course planner showing the Computer Science example canvas.';
const appId = site + '#app';
const pages = {
  workspace: {
    url: site,
    title: 'Semester — Course planner',
    description: 'Plan your degree offline. Map courses and prerequisites by semester, track credits and GPA, and save plans on your device.',
  },
  example: {
    url: new URL('example/', site).href,
    title: 'Example study plan — Semester',
    description: 'Explore a read-only Computer Science degree plan with semester schedules, credit requirements, and progress tracking.',
  },
};

const marker = '<!-- PAGE_METADATA -->';
const escapeHtml = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

export function withPageMetadata(html: string, page: keyof typeof pages) {
  if (!html.includes(marker)) throw Error('Could not find the page metadata marker.');
  const { url, title, description } = pages[page];
  const social = {
    'og:type': 'website', 'og:site_name': 'Semester', 'og:locale': 'en_US',
    'og:url': url, 'og:title': title, 'og:description': description, 'og:image': image,
    'og:image:type': 'image/jpeg', 'og:image:width': '1200', 'og:image:height': '630', 'og:image:alt': imageAlt,
    'twitter:card': 'summary_large_image', 'twitter:title': title, 'twitter:description': description,
    'twitter:image': image, 'twitter:image:alt': imageAlt,
  };
  const graph = page === 'workspace' ? {
    '@type': 'WebApplication',
    '@id': appId,
    name: 'Semester',
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript and a modern web browser.',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
  } : {
    '@type': 'WebPage',
    name: title,
    about: { '@id': appId },
  };
  const json = JSON.stringify({
    '@context': 'https://schema.org', ...graph, url, description, image, inLanguage: 'en',
  }).replaceAll('<', '\\u003c');
  return html.replace(marker, () => [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}">`,
    `<link rel="canonical" href="${escapeHtml(url)}">`,
    ...Object.entries(social).map(([key, value]) =>
      `<meta ${key.startsWith('og:') ? 'property' : 'name'}="${key}" content="${escapeHtml(value)}">`),
    `<script type="application/ld+json">${json}</script>`,
  ].join('\n    '));
}
