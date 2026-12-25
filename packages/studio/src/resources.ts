import { SERVER_VERSION } from './version.ts';

declare const __PXS_UI_HTML__: Record<string, string>;

export const UI_RESOURCE_MIME = 'text/html;profile=mcp-app';

export const UI_RESOURCE_URIS = {
  previewCard: 'ui://pxs-gen/preview-card.html',
  studio: 'ui://pxs-gen/studio.html',
  fileViewer: 'ui://pxs-gen/file-viewer.html',
} as const;

export interface UiResourceDescriptor {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
  _meta: {
    ui: {
      csp: {
        connectDomains: string[];
        resourceDomains: string[];
      };
    };
  };
}

export interface UiResourceContent {
  uri: string;
  mimeType: string;
  text: string;
  _meta: {
    ui: {
      csp: {
        connectDomains: string[];
        resourceDomains: string[];
      };
    };
  };
}

const STUDIO_FALLBACK_HTML =
  '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><title>PXS Studio</title></head><body><p>PXS Studio unavailable.</p></body></html>\n';

const FILE_VIEWER_FALLBACK_HTML =
  '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><title>PXS-Rig Viewer</title></head><body><p>PXS-Rig Viewer unavailable.</p></body></html>\n';

const UI_HTML: Record<string, string> = typeof __PXS_UI_HTML__ === 'undefined' ? {} : __PXS_UI_HTML__;
const VERSION_TOKEN = '__PXS_VERSION__';

function htmlAsset(name: string, fallback: string): string {
  const inlined = UI_HTML[name];
  const html = typeof inlined === 'string' && inlined.length > 0 ? inlined : fallback;
  return html.replaceAll(VERSION_TOKEN, () => JSON.stringify(SERVER_VERSION));
}

const RESOURCE_DEFINITIONS: ReadonlyArray<{
  uri: string;
  name: string;
  description: string;
  html: () => string;
}> = [
  {
    uri: UI_RESOURCE_URIS.previewCard,
    name: 'preview-card.html',
    description: 'Inline PXS-Rig preview card with live Canvas 2D playback, action switcher, backdrop cycle, Get Code, and Use in Project / Refine… actions.',
    html: () => htmlAsset('preview-card.html', '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><title>PXS Rig Preview</title></head><body><p>Preview card unavailable.</p></body></html>\n'),
  },
  {
    uri: UI_RESOURCE_URIS.studio,
    name: 'studio.html',
    description: 'PXS Studio side panel and full-page rig browser.',
    html: () => htmlAsset('studio.html', STUDIO_FALLBACK_HTML),
  },
  {
    uri: UI_RESOURCE_URIS.fileViewer,
    name: 'file-viewer.html',
    description: 'PXS-Rig custom file viewer for .pxsrig files.',
    html: () => htmlAsset('file-viewer.html', FILE_VIEWER_FALLBACK_HTML),
  },
];

function emptyCsp(): { connectDomains: string[]; resourceDomains: string[] } {
  return { connectDomains: [], resourceDomains: [] };
}

export function listUiResources(): UiResourceDescriptor[] {
  return RESOURCE_DEFINITIONS.map((definition) => ({
    uri: definition.uri,
    name: definition.name,
    description: definition.description,
    mimeType: UI_RESOURCE_MIME,
    _meta: { ui: { csp: emptyCsp() } },
  }));
}

export function readUiResource(uri: string): { contents: UiResourceContent[] } | undefined {
  const definition = RESOURCE_DEFINITIONS.find((candidate) => candidate.uri === uri);
  if (!definition) return undefined;
  return {
    contents: [
      {
        uri: definition.uri,
        mimeType: UI_RESOURCE_MIME,
        text: definition.html(),
        _meta: { ui: { csp: emptyCsp() } },
      },
    ],
  };
}
