import hostedToolData from './data/hosted-tool-catalog.json' with { type: 'json' };

export type JsonSchema = {
  type: 'object';
  properties?: unknown;
  required?: string[];
  [key: string]: unknown;
};

export type HostedTool = {
  name: string;
  description: string;
  inputSchema: JsonSchema;
};

export const hostedTools = hostedToolData as HostedTool[];
export const hostedToolNames = hostedTools.map(({ name }) => name);
