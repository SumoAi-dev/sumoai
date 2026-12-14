import { globalStyle } from '@vanilla-extract/css';
import { vars } from './theme.css';

globalStyle('*, *::before, *::after', { boxSizing: 'border-box' });

globalStyle('html, body', {
  margin: 0,
  background: vars.color.bg,
  color: vars.color.ink,
  fontFamily: vars.font.body,
  lineHeight: 1.6,
  WebkitFontSmoothing: 'antialiased',
});

globalStyle('button, input, textarea', { font: 'inherit', color: 'inherit' });
