export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const num = n => Math.round(n).toLocaleString('en-US');
// "____" becomes a drawn blank
export const blank = s => esc(s).replace(/_{2,}/g, '<u class="gap" role="img" aria-label="blank"></u>');
