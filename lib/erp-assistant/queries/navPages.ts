import { getErpPageRegistry } from '../pageRegistry';

export function listErpPagesForAssistant() {
  const pages = getErpPageRegistry().map((p) => ({
    name: p.label,
    path: p.path,
    readTools: p.readTools,
    createTools: p.createTools,
    examplePrompts: p.examplePrompts,
  }));
  return { pages, route: '/', mcpVersion: '1.3.0' };
}