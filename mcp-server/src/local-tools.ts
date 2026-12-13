import type { LocalHandlerName } from './route-map.js';

const docs = [
  { slug: 'full-guide', title: 'Vismatix Full Platform Guide', url: 'https://vismatix.online/docs/agent-pack/VISMATIX_FULL_GUIDE.md' },
  { slug: 'developer', title: 'Developer documentation', url: 'https://vismatix.online/docs/developer/agents' },
  { slug: 'api-v3', title: 'REST API v3 and OpenAPI', url: 'https://vismatix.online/api/v3/openapi.json' },
  { slug: 'pricing', title: 'Plans and pricing', url: 'https://vismatix.online/pricing' },
  { slug: 'studio', title: 'Web Studio guide', url: 'https://vismatix.online/docs' },
  { slug: 'security', title: 'Security information', url: 'https://vismatix.online/security' },
];

export function runLocalTool(handler: LocalHandlerName, args: Record<string, unknown>): unknown {
  switch (handler) {
    case 'list-docs': {
      const section = typeof args.section === 'string' ? args.section : 'all';
      const items = section === 'developer'
        ? docs.filter(({ slug }) => slug === 'developer' || slug === 'api-v3')
        : section === 'user_guide'
          ? docs.filter(({ slug }) => slug === 'full-guide' || slug === 'studio')
          : docs;
      return { data: items, source: 'bundled public reference index', locale: args.locale ?? 'en' };
    }
    case 'read-doc': {
      const slug = typeof args.slug === 'string' ? args.slug.trim() : '';
      const entry = docs.find((doc) => doc.slug === slug);
      if (entry) {
        return {
          title: entry.title,
          url: entry.url,
          content: `This local open-core package keeps the public reference link for ${entry.title}. Read the current document at ${entry.url}.`,
        };
      }
      if (!/^[a-z0-9][a-z0-9_-]{0,80}$/i.test(slug)) {
        throw new Error('The requested documentation slug is invalid.');
      }
      const section = args.section === 'developer' ? 'developer/' : '';
      const url = `https://vismatix.online/docs/${section}${encodeURIComponent(slug)}`;
      return { title: slug, url, content: `Open the current public guide at ${url}.` };
    }
    case 'plans':
      return {
        message: 'Plan names, prices, limits, and availability can change. Consult the current public pricing page and API documentation before making an entitlement or billing claim.',
        pricing_url: 'https://vismatix.online/pricing',
        developer_docs_url: 'https://vismatix.online/docs/developer/v3',
      };
    case 'studio-guide':
      return {
        message: 'Use the current Vismatix Web Studio guide for interface steps; this public integration package does not mirror private workspace UI implementation.',
        url: 'https://vismatix.online/docs',
      };
    case 'auth-instructions':
      return {
        hosted_mcp_url: 'https://vismatix.online/mcp',
        device_approval_url: 'https://vismatix.online/agentauth',
        local_server_auth: 'Set VISMATIX_API_KEY or VISMATIX_OAUTH_ACCESS_TOKEN in the local process environment. Never paste credentials into prompts or commit them.',
      };
    case 'search-docs': {
      const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
      if (query.length === 0) {
        return { data: [], message: 'Provide a search query.' };
      }
      const matches = docs.filter((doc) => `${doc.title} ${doc.slug}`.toLowerCase().includes(query));
      return {
        data: matches.map(({ title, url }) => ({ title, url })),
        message: matches.length === 0 ? 'No matching document is in the bundled reference index.' : undefined,
        full_search_url: `https://vismatix.online/docs/search?q=${encodeURIComponent(String(args.query))}`,
      };
    }
  }
}
