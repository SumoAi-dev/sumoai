import { style } from '@vanilla-extract/css';
import { vars } from '@/styles/theme.css';

export const main = style({
  maxWidth: 640,
  margin: '0 auto',
  padding: `${vars.space.xxl} ${vars.space.lg}`,
});

export const title = style({ margin: 0, fontSize: 28, lineHeight: 1.3 });
