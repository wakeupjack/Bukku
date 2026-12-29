import type { ReaderFontFamily, ReaderTheme } from '$lib/sources/types';

export interface ReaderAppearanceConfig {
  theme: ReaderTheme;
  fontFamily: ReaderFontFamily;
  fontSize: number;
  lineHeight: number;
  margin?: number;
}

export interface ReaderThemePalette {
  bg: string;
  fg: string;
  muted: string;
  link: string;
  colorScheme: 'light' | 'dark';
}

export const READER_PALETTES: Record<ReaderTheme, ReaderThemePalette> = {
  light: {
    bg: '#ffffff',
    fg: '#1e1b18',
    muted: '#6b5e54',
    link: '#9e472a',
    colorScheme: 'light'
  },
  sepia: {
    bg: '#f6eedc',
    fg: '#3b2f21',
    muted: '#725d47',
    link: '#8b3d23',
    colorScheme: 'light'
  },
  dark: {
    bg: '#191715',
    fg: '#e8e0d5',
    muted: '#a4988c',
    link: '#f09a7a',
    colorScheme: 'dark'
  },
  amoled: {
    bg: '#000000',
    fg: '#ddd6cc',
    muted: '#8f877e',
    link: '#f09a7a',
    colorScheme: 'dark'
  }
};

export const FONT_STACKS: Record<ReaderFontFamily, string> = {
  serif: "'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', Georgia, serif",
  sans: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  humanist: "Verdana, 'Trebuchet MS', 'Segoe UI', sans-serif",
  mono: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace"
};

export function buildReaderCss(cfg: ReaderAppearanceConfig): string {
  const palette = READER_PALETTES[cfg.theme];
  const stack = FONT_STACKS[cfg.fontFamily];
  const sideMargin = cfg.margin ?? 24;

  return `
    @namespace epub "http://www.idpf.org/2007/ops";
    :root, html {
      color-scheme: ${palette.colorScheme} !important;
      background-color: ${palette.bg} !important;
      color: ${palette.fg} !important;
      font-family: ${stack} !important;
      font-size: ${cfg.fontSize}px !important;
    }
    body {
      box-sizing: border-box !important;
      background-color: ${palette.bg} !important;
      color: ${palette.fg} !important;
      font-family: ${stack} !important;
      line-height: ${cfg.lineHeight} !important;
      margin: 0 auto !important;
      padding: 72px ${sideMargin}px 96px !important;
      overflow-wrap: break-word;
    }
    p, li, blockquote, dd, div {
      line-height: ${cfg.lineHeight} !important;
      color: inherit !important;
    }
    p {
      hyphens: auto;
      -webkit-hyphens: auto;
      widows: 2;
      orphans: 2;
    }
    a, a:link, a:visited {
      color: ${palette.link} !important;
    }
    img, svg, figure {
      max-width: 100% !important;
      height: auto !important;
    }
    pre, code {
      white-space: pre-wrap !important;
    }
    aside[epub|type~="endnote"],
    aside[epub|type~="footnote"],
    aside[epub|type~="note"],
    aside[epub|type~="rearnote"] {
      display: none;
    }
  `;
}
