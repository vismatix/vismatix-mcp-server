import type { ApiRequest, HttpMethod } from './api-client.js';

export type LocalHandlerName = 'list-docs' | 'read-doc' | 'plans' | 'studio-guide' | 'auth-instructions' | 'search-docs';

export type ToolCall =
  | { kind: 'rest'; request: ApiRequest }
  | { kind: 'local'; handler: LocalHandlerName };

type Args = Record<string, unknown>;
type RouteDefinition = {
  method: HttpMethod;
  path: string;
  requiresAuth?: boolean;
  pathParams?: Record<string, string>;
  selectorKeys?: string[];
  queryOnly?: boolean;
  bodyMap?: (args: Args) => Record<string, unknown>;
};
type Resolver = (args: Args) => ToolCall;

const definitions: Record<string, Resolver> = {};
const localHandlers: Record<string, LocalHandlerName> = {
  vismatix_list_docs: 'list-docs',
  vismatix_read_doc: 'read-doc',
  vismatix_get_plans_and_features: 'plans',
  vismatix_get_studio_ui_guide: 'studio-guide',
  vismatix_get_auth_instructions: 'auth-instructions',
  vismatix_search_docs: 'search-docs',
};

function route(definition: RouteDefinition, args: Args): ToolCall {
  const pathParams = definition.pathParams ?? {};
  const pathValues = new Set(Object.values(pathParams));
  let path = definition.path.replace(/\{([^}]+)\}/g, (_match, placeholder: string) => {
    const field = pathParams[placeholder] ?? placeholder;
    const value = args[field];
    if ((typeof value !== 'number' && typeof value !== 'string') || !/^[1-9]\d*$/.test(String(value))) {
      throw new Error(`Missing or invalid route identifier: ${field}.`);
    }
    pathValues.add(field);
    return encodeURIComponent(String(value));
  });

  if (!path.startsWith('/') || path.startsWith('//') || path.includes('..')) {
    throw new Error('Invalid mapped API v3 route.');
  }
  path = path.replace(/\/{2,}/g, '/');

  const selectors = new Set([...(definition.selectorKeys ?? []), ...pathValues, 'idempotency_key']);
  const query = definition.method === 'GET'
    ? Object.fromEntries(Object.entries(args).filter(([key, value]) => !selectors.has(key) && value !== undefined))
    : {};
  const bodyEntries = Object.entries(args).filter(([key, value]) => !selectors.has(key) && value !== undefined);
  const body = definition.bodyMap
    ? definition.bodyMap(args)
    : definition.method === 'GET' || definition.method === 'DELETE' || bodyEntries.length === 0
      ? undefined
      : Object.fromEntries(bodyEntries);

  return {
    kind: 'rest',
    request: {
      method: definition.method,
      path,
      query,
      body,
      requiresAuth: definition.requiresAuth !== false,
      idempotencyKey: typeof args.idempotency_key === 'string' ? args.idempotency_key : undefined,
    },
  };
}

function fixed(method: HttpMethod, path: string, options: Omit<RouteDefinition, 'method' | 'path'> = {}): Resolver {
  return (args) => route({ method, path, ...options }, args);
}

function choose(selector: string, choices: Record<string, RouteDefinition>, defaultValue?: string): Resolver {
  return (args) => {
    const selected = typeof args[selector] === 'string' ? String(args[selector]) : defaultValue;
    const definition = selected ? choices[selected] : undefined;
    if (!definition) {
      throw new Error(`Unsupported operation for ${selector}.`);
    }
    return route({ ...definition, selectorKeys: [...(definition.selectorKeys ?? []), selector] }, args);
  };
}

function register(name: string, resolver: Resolver): void {
  definitions[name] = resolver;
}

register('vismatix_get_identity', fixed('GET', '/me'));
register('vismatix_begin_device_auth', fixed('POST', '/agentauth/device', { requiresAuth: false }));
register('vismatix_poll_device_auth', fixed('POST', '/agentauth/token', { requiresAuth: false }));
register('vismatix_list_platforms', fixed('GET', '/platforms', { requiresAuth: false }));
register('vismatix_get_matrix', fixed('GET', '/matrix'));
register('vismatix_create_post', fixed('POST', '/posts'));
register('vismatix_batch_create_posts', fixed('POST', '/posts/batch'));
register('vismatix_move_matrix_post', fixed('POST', '/matrix/move-post'));
register('vismatix_auto_schedule_matrix', fixed('POST', '/matrix/auto-schedule'));
register('vismatix_virality_audit', fixed('POST', '/posts/virality-audit', { requiresAuth: false }));
register('vismatix_create_idea_or_task', (args) => {
  const kind = args.kind;
  if (kind !== 'idea' && kind !== 'task') {
    throw new Error('Unsupported idea/task kind.');
  }
  return route({ method: 'POST', path: kind === 'idea' ? '/ideas' : '/tasks', selectorKeys: ['kind'] }, args);
});
register('vismatix_geo_analyze', fixed('POST', '/geo/analyze', { requiresAuth: false }));
register('vismatix_list_projects', fixed('GET', '/projects'));
register('vismatix_create_project', fixed('POST', '/projects'));
register('vismatix_list_posts', fixed('GET', '/posts'));
register('vismatix_bulk_mutate_posts', choose('action', {
  'bulk-status': { method: 'POST', path: '/posts/bulk-status' },
  'bulk-reschedule': { method: 'POST', path: '/posts/bulk-reschedule' },
  'bulk-tag': { method: 'POST', path: '/posts/bulk-tag' },
  'bulk-delete': { method: 'POST', path: '/posts/bulk-delete' },
}));
register('vismatix_manage_post_snapshots', choose('operation', {
  list: { method: 'GET', path: '/posts/{post_id}/snapshots', pathParams: { post_id: 'post_id' } },
  create: { method: 'POST', path: '/posts/{post_id}/snapshots', pathParams: { post_id: 'post_id' } },
  restore: { method: 'POST', path: '/posts/{post_id}/restore-snapshot', pathParams: { post_id: 'post_id' } },
}));
register('vismatix_apply_template', (args) => args.template_id === undefined
  ? route({ method: 'GET', path: '/templates' }, args)
  : route({ method: 'POST', path: '/templates/{template_id}/apply', pathParams: { template_id: 'template_id' } }, args));
register('vismatix_get_analytics', choose('report', {
  overview: { method: 'GET', path: '/analytics/overview' },
  heatmap: { method: 'GET', path: '/analytics/heatmap' },
  export: { method: 'GET', path: '/analytics/export' },
}, 'overview'));
register('vismatix_webhooks_manage', choose('operation', {
  list: { method: 'GET', path: '/webhooks' },
  presets: { method: 'GET', path: '/webhooks/presets' },
  create: { method: 'POST', path: '/webhooks' },
  deliveries: { method: 'GET', path: '/webhooks/{webhook_id}/deliveries', pathParams: { webhook_id: 'webhook_id' } },
  test: { method: 'POST', path: '/webhooks/{webhook_id}/test', pathParams: { webhook_id: 'webhook_id' } },
  retry: { method: 'POST', path: '/webhooks/{webhook_id}/retry', pathParams: { webhook_id: 'webhook_id' } },
}));
register('vismatix_wallet_manage', choose('operation', {
  overview: { method: 'GET', path: '/wallet' },
  transactions: { method: 'GET', path: '/wallet/transactions' },
  redeem: { method: 'POST', path: '/wallet/redeem' },
}));
const aiEndpoints: Record<string, RouteDefinition> = {
  generate: { method: 'POST', path: '/ai/generate' },
  'hook-scorer': { method: 'POST', path: '/ai/hook-scorer' },
  'audit-hook': { method: 'POST', path: '/ai/audit-hook' },
  improve: { method: 'POST', path: '/ai/improve' },
  'repurpose-all': { method: 'POST', path: '/ai/repurpose-all' },
  'suggest-hashtags': { method: 'POST', path: '/ai/suggest-hashtags' },
  'optimal-times': { method: 'POST', path: '/ai/optimal-times' },
};
register('vismatix_ai_studio_v3', (args) => {
  const endpoint = typeof args.endpoint === 'string' ? args.endpoint.replace(/^\/api\/v3\//, '') : 'generate';
  const definition = aiEndpoints[endpoint];
  if (!definition) {
    throw new Error('Unsupported AI endpoint selector.');
  }
  return route({ ...definition, selectorKeys: ['endpoint'] }, args);
});

register('vismatix_manage_account', choose('operation', {
  get: { method: 'GET', path: '/account' },
  update_profile: { method: 'PUT', path: '/account/profile' },
  update_settings: { method: 'PUT', path: '/account/settings' },
}));
register('vismatix_manage_project_members', choose('operation', {
  show: { method: 'GET', path: '/projects/{project_id}', pathParams: { project_id: 'project_id' } },
  update: { method: 'PUT', path: '/projects/{project_id}', pathParams: { project_id: 'project_id' } },
  duplicate: { method: 'POST', path: '/projects/{project_id}/duplicate', pathParams: { project_id: 'project_id' } },
  delete: { method: 'DELETE', path: '/projects/{project_id}', pathParams: { project_id: 'project_id' } },
  list_members: { method: 'GET', path: '/projects/{project_id}/members', pathParams: { project_id: 'project_id' } },
  invite_member: { method: 'POST', path: '/projects/{project_id}/members', pathParams: { project_id: 'project_id' } },
  update_member: { method: 'PUT', path: '/projects/{project_id}/members/{member_id}', pathParams: { project_id: 'project_id', member_id: 'member_id' } },
  remove_member: { method: 'DELETE', path: '/projects/{project_id}/members/{member_id}', pathParams: { project_id: 'project_id', member_id: 'member_id' } },
}));
register('vismatix_manage_post', choose('operation', {
  get: { method: 'GET', path: '/posts/{post_id}', pathParams: { post_id: 'post_id' } },
  update: { method: 'PATCH', path: '/posts/{post_id}', pathParams: { post_id: 'post_id' } },
  delete: { method: 'DELETE', path: '/posts/{post_id}', pathParams: { post_id: 'post_id' } },
  publish_now: { method: 'POST', path: '/posts/{post_id}/publish-now', pathParams: { post_id: 'post_id' } },
  duplicate: { method: 'POST', path: '/posts/{post_id}/duplicate', pathParams: { post_id: 'post_id' } },
  recycle: { method: 'POST', path: '/posts/{post_id}/recycle', pathParams: { post_id: 'post_id' } },
  enhance: { method: 'POST', path: '/posts/{post_id}/enhance', pathParams: { post_id: 'post_id' } },
  smart_reschedule: { method: 'POST', path: '/posts/{post_id}/smart-reschedule', pathParams: { post_id: 'post_id' } },
  validate_content: { method: 'POST', path: '/posts/validate-content' },
  suggest_hashtags: { method: 'POST', path: '/posts/suggest-hashtags' },
  stats: { method: 'GET', path: '/posts/stats' },
  export_csv: { method: 'GET', path: '/posts/export-csv' },
}));
register('vismatix_matrix_controls', choose('operation', {
  slots: { method: 'GET', path: '/matrix/slots' },
  stats: { method: 'GET', path: '/matrix/stats' },
  export: { method: 'GET', path: '/matrix/export' },
  bulk_shift: { method: 'POST', path: '/matrix/bulk-shift' },
  toggle_peak: { method: 'PATCH', path: '/matrix/slots/{slot_id}/peak', pathParams: { slot_id: 'slot_id' } },
}));
register('vismatix_manage_tasks', choose('operation', {
  list: { method: 'GET', path: '/tasks' },
  create: { method: 'POST', path: '/tasks' },
  get: { method: 'GET', path: '/tasks/{task_id}', pathParams: { task_id: 'task_id' } },
  update: { method: 'PUT', path: '/tasks/{task_id}', pathParams: { task_id: 'task_id' } },
  toggle: { method: 'PATCH', path: '/tasks/{task_id}/toggle', pathParams: { task_id: 'task_id' } },
  delete: { method: 'DELETE', path: '/tasks/{task_id}', pathParams: { task_id: 'task_id' } },
}));
register('vismatix_manage_ideas', choose('operation', {
  list: { method: 'GET', path: '/ideas' },
  create: { method: 'POST', path: '/ideas' },
  get: { method: 'GET', path: '/ideas/{idea_id}', pathParams: { idea_id: 'idea_id' } },
  update: { method: 'PUT', path: '/ideas/{idea_id}', pathParams: { idea_id: 'idea_id' } },
  convert_to_draft: { method: 'PATCH', path: '/ideas/{idea_id}/convert-to-draft', pathParams: { idea_id: 'idea_id' } },
  delete: { method: 'DELETE', path: '/ideas/{idea_id}', pathParams: { idea_id: 'idea_id' } },
}));
register('vismatix_manage_presets_and_templates', choose('operation', {
  list_presets: { method: 'GET', path: '/presets' },
  create_preset: { method: 'POST', path: '/presets' },
  delete_preset: { method: 'DELETE', path: '/presets/{preset_id}', pathParams: { preset_id: 'preset_id' } },
  list_templates: { method: 'GET', path: '/templates' },
  template_categories: { method: 'GET', path: '/templates/categories' },
  get_template: { method: 'GET', path: '/templates/{template_id}', pathParams: { template_id: 'template_id' } },
  apply_template: { method: 'POST', path: '/templates/{template_id}/apply', pathParams: { template_id: 'template_id' } },
}));
register('vismatix_manage_notifications', choose('operation', {
  list: { method: 'GET', path: '/notifications' },
  unread_count: { method: 'GET', path: '/notifications/unread-count' },
  mark_read: { method: 'POST', path: '/notifications/{notification_id}/read', pathParams: { notification_id: 'notification_id' } },
  mark_all_read: { method: 'POST', path: '/notifications/mark-all-read' },
  delete: { method: 'DELETE', path: '/notifications/{notification_id}', pathParams: { notification_id: 'notification_id' } },
}));
register('vismatix_bulk_create_drafts', (args) => route({
  method: 'POST',
  path: '/posts/batch',
  bodyMap: (bodyArgs) => ({ posts: bodyArgs.drafts, ...(bodyArgs.project_id === undefined ? {} : { project_id: bodyArgs.project_id }) }),
}, args));
register('vismatix_smart_fill_matrix', fixed('POST', '/matrix/auto-schedule'));
register('vismatix_audit_post_readiness', fixed('GET', '/posts/{post_id}', { pathParams: { post_id: 'post_id' } }));
register('vismatix_get_gc_and_plan_status', fixed('GET', '/me'));
register('vismatix_audit_and_health', choose('operation', {
  audit_logs: { method: 'GET', path: '/audit-logs' },
  health: { method: 'GET', path: '/health', requiresAuth: false },
  geo_guidelines: { method: 'GET', path: '/geo/guidelines', requiresAuth: false },
}));

register('inbox_list_threads', fixed('GET', '/inbox/threads'));
register('inbox_get_thread', fixed('GET', '/inbox/threads/{thread_id}', { pathParams: { thread_id: 'thread_id' } }));
register('inbox_reply', fixed('POST', '/inbox/threads/{thread_id}/reply', { pathParams: { thread_id: 'thread_id' } }));
register('inbox_ai_suggest_replies', fixed('POST', '/inbox/threads/{thread_id}/ai-suggest', { pathParams: { thread_id: 'thread_id' } }));
register('inbox_convert_to_post', fixed('POST', '/inbox/threads/{thread_id}/convert-to-post', { pathParams: { thread_id: 'thread_id' } }));
register('hoxi_generate_matrix_plan', fixed('POST', '/hoxi/matrix/plan'));
register('hoxi_draft_inbox_reply', fixed('POST', '/hoxi/inbox/threads/{thread_id}/reply-draft', { pathParams: { thread_id: 'thread_id' } }));
register('hoxi_repurpose_winner', fixed('POST', '/hoxi/analytics/posts/{post_id}/repurpose', { pathParams: { post_id: 'post_id' } }));
register('analytics_workspace_overview', fixed('GET', '/analytics/overview'));
register('analytics_top_posts', fixed('GET', '/analytics/posts'));
register('analytics_sync_post', fixed('POST', '/analytics/posts/{post_id}/sync', { pathParams: { post_id: 'post_id' } }));
register('analytics_matrix_heatmap', fixed('GET', '/analytics/heatmap'));
register('get_workspace_context', fixed('GET', '/hoxi/context'));
register('list_workspaces', fixed('GET', '/workspaces'));
register('get_brand_dna', fixed('GET', '/workspaces/{project_id}/brand-dna', { pathParams: { project_id: 'project_id' } }));
register('update_brand_dna', fixed('PATCH', '/workspaces/{project_id}/brand-dna', { pathParams: { project_id: 'project_id' } }));
register('list_posts', fixed('GET', '/posts'));
register('get_post', fixed('GET', '/posts/{post_id}', { pathParams: { post_id: 'post_id' } }));
register('create_post', fixed('POST', '/posts'));
register('update_post', fixed('PATCH', '/posts/{post_id}', { pathParams: { post_id: 'post_id' } }));
register('delete_post', fixed('DELETE', '/posts/{post_id}', { pathParams: { post_id: 'post_id' } }));
register('schedule_post', fixed('POST', '/posts/{post_id}/schedule', { pathParams: { post_id: 'post_id' } }));
register('get_weekly_matrix_slots', fixed('GET', '/matrix'));
register('bulk_schedule_matrix', fixed('POST', '/matrix/auto-schedule'));
register('publish_post_now', fixed('POST', '/posts/{post_id}/publish-now', { pathParams: { post_id: 'post_id' } }));
register('hoxi_generate_copy', fixed('POST', '/hoxi/copy'));
register('hoxi_generate_image', fixed('POST', '/hoxi/image'));
register('hoxi_create_post_from_scratch', fixed('POST', '/hoxi/post-from-scratch'));
register('list_inbox_threads', fixed('GET', '/inbox/threads'));
register('get_thread_messages', fixed('GET', '/inbox/threads/{thread_id}/messages', { pathParams: { thread_id: 'thread_id' } }));
register('reply_to_inbox_thread', fixed('POST', '/inbox/threads/{thread_id}/reply', { pathParams: { thread_id: 'thread_id' } }));
register('update_thread_status', fixed('PATCH', '/inbox/threads/{thread_id}/status', { pathParams: { thread_id: 'thread_id' } }));
register('list_connected_channels', fixed('GET', '/channels'));
register('list_media_assets', fixed('GET', '/media'));
register('get_workspace_analytics', fixed('GET', '/analytics/overview'));
register('audit_workspace_seo_geo', fixed('POST', '/geo/analyze'));
register('vismatix_create_short_link', fixed('POST', '/short-links'));
register('vismatix_create_client_report', fixed('POST', '/client-reports'));
register('vismatix_manage_bio_page', choose('operation', {
  get: { method: 'GET', path: '/bio-page' },
  upsert: { method: 'PUT', path: '/bio-page' },
  sync_brand_dna: { method: 'POST', path: '/bio-page/sync-brand-dna' },
}));
register('vismatix_manage_rss_feeds', choose('operation', {
  list: { method: 'GET', path: '/rss-feeds' },
  create: { method: 'POST', path: '/rss-feeds' },
  poll: { method: 'POST', path: '/rss-feeds/{feed_id}/poll', pathParams: { feed_id: 'feed_id' } },
}));
register('list_competitors', fixed('GET', '/competitors'));
register('add_competitor', fixed('POST', '/competitors'));
register('compare_competitor_cadence', fixed('GET', '/competitors/compare'));

export const toolRouteNames = Object.freeze([...Object.keys(definitions), ...Object.keys(localHandlers)]);

export function resolveToolCall(name: string, args: Args): ToolCall {
  const localHandler = localHandlers[name];
  if (localHandler) {
    return { kind: 'local', handler: localHandler };
  }
  const resolver = definitions[name];
  if (!resolver) {
    throw new Error(`Unknown Vismatix tool: ${name}.`);
  }
  return resolver(args);
}
