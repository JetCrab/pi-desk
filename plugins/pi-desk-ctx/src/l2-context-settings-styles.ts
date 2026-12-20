export const CONTEXT_SETTINGS_STYLES = `
.pi-desk-ctx-settings {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  container: context-settings / inline-size;
  font-variant-numeric: tabular-nums;

  .ctx-scroll { flex: 1; min-height: 0; }
  .ctx-viewport { padding: 1.75rem 2rem; scroll-padding-block: 1rem; }
  form { font-size: .875rem; line-height: 1.5; overflow-wrap: anywhere; }
  form > [role=alert] { margin-bottom: 1rem; }
  h3, p { margin: 0; }
  h3 { font-size: 1rem; font-weight: 600; }
  p, small, .ctx-paused { color: var(--muted-foreground); }
  small { font-size: .75rem; font-weight: 400; }
  section + section { margin-top: 1.75rem; padding-top: 1.625rem; border-top: 1px solid var(--border); }
  .ctx-heading { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: .25rem .875rem; }
  .ctx-symbol { grid-row: 1/3; display: grid; place-items: center; width: 2.625rem; height: 2.625rem; background: var(--secondary); border-radius: .625rem; }
  .ctx-symbol svg { width: 1.25rem; height: 1.25rem; }
  .ctx-heading .ctx-switch { grid-column: 3; grid-row: 1/3; margin-right: .25rem; }
  .ctx-switch { position: relative; width: 2.25rem; height: 1.25rem; border: 0; border-radius: 2rem; background: var(--input); }
  .ctx-switch::before {
    position: absolute;
    top: .1875rem;
    left: .1875rem;
    width: .875rem;
    height: .875rem;
    clip-path: none;
    border-radius: 50%;
    background: var(--background);
    transform: none;
    transition: transform 150ms ease-out;
  }
  .ctx-switch:checked { background: var(--primary); }
  .ctx-switch:checked::before { transform: translateX(1rem); background: var(--primary-foreground); }
  .ctx-switch::after { content: ''; position: absolute; inset: -.375rem -.125rem; }
  .ctx-paused { display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; margin: .75rem 0 0 3.5rem; }
  .ctx-panel { margin-top: 1.25rem; border: 1px solid var(--border); border-radius: .75rem; }
  .ctx-row {
    display: grid;
    grid-template-columns: 8.375rem minmax(0,1fr) auto;
    align-items: center;
    text-align: left;
    width: 100%;
    min-height: 4rem;
    gap: 1rem;
    border: 0;
    border-radius: 0;
    padding: 1rem 1.25rem;
    font-weight: 400;
    line-height: 1.5;
    white-space: normal;
    font-variant-numeric: tabular-nums;
  }
  .ctx-row:first-child { border-radius: .75rem .75rem 0 0; }
  .ctx-row:last-child { border-radius: 0 0 .75rem .75rem; }
  .ctx-row + .ctx-row { border-top: 1px solid var(--border); }
  .ctx-row > svg { margin-inline: .5rem; }
  .ctx-row:focus-visible { outline-offset: -2px; }
  .ctx-label { font-weight: 600; color: var(--foreground); }
  .ctx-label small { display: block; margin-top: .25rem; }
  .ctx-summary { color: var(--muted-foreground); }
  .ctx-summary b { color: var(--foreground); font-weight: 600; white-space: nowrap; margin-inline: .125rem; }
  .ctx-range, .ctx-open { background: var(--muted); }
  .ctx-range { min-height: 4.25rem; padding-block: .875rem; }
  .ctx-range > button { margin-right: -.5rem; }
  .ctx-options { display: flex; gap: .25rem; flex-wrap: wrap; }
  .ctx-options button { padding-inline: .875rem; font-variant-numeric: tabular-nums; }
  .ctx-options [aria-pressed=true] { font-weight: 600; }
  .ctx-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .ctx-select, .ctx-options:has(button:nth-of-type(5)) { display: none; }
  .ctx-options:has(button:nth-of-type(5)) + .ctx-select { display: block; }
  .ctx-select > label { position: absolute; }
  [data-editor=rules] { padding-block: 1.25rem; }
  [data-editor=rules] .ctx-label { align-self: start; }
  [data-editor=rules] .ctx-summary { display: grid; gap: .625rem; }
  .ctx-condition { display: flex; flex-wrap: wrap; row-gap: .125rem; }
  .ctx-condition > :first-child:not(:only-child) { min-width: 9rem; }
  .ctx-and { margin-right: 2.25rem; }
  .ctx-open { align-items: start; }
  .ctx-open .ctx-label { margin-top: .375rem; }
  .ctx-editor, .ctx-rules { display: grid; min-width: 0; gap: .75rem; }
  .ctx-editor { animation: ctx-enter 150ms ease-out; }
  .ctx-pair { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 1rem; }
  .ctx-rule { display: grid; grid-template-columns: minmax(0,1fr) 1em minmax(0,1fr) 2rem; align-items: end; gap: .75rem; color: var(--muted-foreground); }
  .ctx-rule > span { line-height: 2.25rem; }
  .ctx-rule + .ctx-rule .ctx-field > span:first-child { display: none; }
  .ctx-rule button { margin-bottom: .125rem; }
  .ctx-checkpoint { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
  .ctx-checkpoint .ctx-field { width: 8.75rem; }
  .ctx-checkpoint .ctx-switch { margin-left: auto; }
  .ctx-hint { display: flex; gap: .5rem; margin-top: 1rem; }
  .ctx-hint svg { margin-top: .15rem; }
  .ctx-footer { flex: none; border-top: 1px solid var(--border); padding: .875rem 1.5rem; }
  .ctx-actions { margin-left: auto; }
  .ctx-actions button[type=submit] { min-width: 5rem; }
  .ctx-help { display: inline-flex; align-items: center; justify-content: center; gap: .5rem; min-height: 2rem; min-width: 2rem; padding-inline: .5rem; border-radius: .5rem; color: var(--muted-foreground); text-decoration: none; }
  .ctx-help:hover { background: var(--accent); color: var(--foreground); }
}
:is(.pi-desk-ctx-settings, .pi-desk-ctx-ranges) {
  .ctx-icon { width: 1rem; height: 1rem; flex: none; }
  .ctx-field { display: grid; gap: .375rem; min-width: 0; }
  .ctx-amount { display: flex; align-items: center; gap: .5rem; min-width: 0; min-height: 2.25rem; border: 1px solid var(--input); border-radius: .5rem; padding: 0 .625rem; background: var(--background); color: var(--muted-foreground); }
  .ctx-amount:focus-within { outline: 2px solid var(--ring); outline-offset: -2px; }
  .ctx-amount:has([aria-invalid=true]) { border-color: var(--destructive); }
  .ctx-amount:has(input:disabled) { opacity: .5; }
  .ctx-input { min-width: 0; min-height: 2rem; border: 0; border-radius: 0; padding: .25rem 0; color: var(--foreground); background: transparent; outline: none; font-variant-numeric: tabular-nums; }
  .ctx-input:focus-visible { outline: none; }
  .ctx-trash { width: 2rem; padding: 0; }
  .ctx-trash:hover { color: var(--destructive); }
  .ctx-error { grid-column: 1/-1; color: var(--destructive); margin: 0; }
}
.pi-desk-ctx-ranges {
  .ctx-bound { display: grid; align-items: center; grid-template-columns: minmax(0,1fr) minmax(6rem,8rem) 2rem; gap: .75rem; padding-block: .625rem; border-bottom: 1px solid var(--border); overflow-wrap: anywhere; }
  .ctx-columns { padding-top: 0; font-size: .75rem; color: var(--muted-foreground); }
  > button { margin-top: .75rem; }
}
@keyframes ctx-enter { from { opacity: .4; transform: translateY(-.25rem); } }
@container context-settings (min-width: 50rem) {
  .pi-desk-ctx-settings .ctx-viewport:has(section + section .ctx-panel) {
    padding-block: 1.25rem;
    .ctx-panel { margin-top: 1rem; }
    .ctx-row { min-height: 3.5rem; padding-block: .75rem; }
    [data-editor=rules] { padding-block: 1rem; }
    section + section { margin-top: 1.25rem; padding-top: 1.125rem; }
    .ctx-hint { margin-top: .75rem; }
  }
}
@container context-settings (max-width: 50rem) {
  .pi-desk-ctx-settings {
    .ctx-viewport { padding: 1.5rem; }
    .ctx-row { grid-template-columns: 6rem minmax(0,1fr) auto; gap: .875rem; padding-inline: 1rem; }
    .ctx-condition > :first-child:not(:only-child) { min-width: 8.25rem; }
    .ctx-and { margin-right: 1rem; }
    .ctx-open { grid-template-columns: 1fr auto; }
    .ctx-editor { grid-column: 1/-1; grid-row: 2; }
    .ctx-open .ctx-label small { display: inline; margin-left: .5rem; }
  }
}
@container context-settings (max-width: 41rem) {
  .pi-desk-ctx-settings {
    .ctx-viewport { padding: 1.25rem 1rem; }
    .ctx-heading { grid-template-columns: 1fr auto; }
    .ctx-symbol, .ctx-help span, .ctx-actions small { display: none; }
    .ctx-heading .ctx-switch { grid-area: 1/2; margin: .375rem 0; }
    .ctx-heading p { grid-column: 1/-1; }
    .ctx-panel { margin-top: 1rem; }
    section + section { margin-top: 1.375rem; padding-top: 1.125rem; }
    .ctx-row { grid-template-columns: 1fr auto; gap: .5rem; min-height: 3.75rem; padding: .875rem 1rem; }
    .ctx-row > svg { margin: 0; }
    .ctx-label small { display: inline; margin-left: .5rem; }
    .ctx-summary, .ctx-options, .ctx-select { grid-column: 1/-1; grid-row: 2; }
    .ctx-options { gap: .125rem; margin-inline: -.25rem; }
    .ctx-options button { padding-inline: .625rem; }
    [data-editor=rules] .ctx-summary { gap: .375rem; }
    .ctx-condition > :first-child:not(:only-child) { min-width: 0; }
    .ctx-and { margin: 0 .5rem; }
    .ctx-paused { margin: .625rem 0 0; }
    .ctx-rule, .ctx-pair { gap: .5rem; }
    .ctx-amount { gap: .25rem; padding-inline: .5rem; }
    .ctx-footer { padding: .75rem; gap: .25rem; }
    .ctx-actions { gap: .25rem; }
  }
}
@container context-settings (max-width: 22rem) {
  .pi-desk-ctx-settings {
    .ctx-row { padding-inline: .75rem; }
    .ctx-options, .ctx-footer > button svg { display: none; }
    .ctx-select { display: block; }
    .ctx-pair { grid-template-columns: 1fr; }
    .ctx-rule { gap: .25rem; }
    .ctx-footer { padding-inline: .5rem; }
  }
}
@container context-settings (max-width: 19rem) {
  .pi-desk-ctx-settings {
    .ctx-condition { flex-direction: column; }
    .ctx-and { margin-left: 0; }
    .ctx-condition + .ctx-condition { border-top: 1px dashed var(--border); padding-top: .375rem; }
    .ctx-rule { grid-template-columns: minmax(0,1fr) auto; gap: .5rem; }
    .ctx-rule .ctx-field { grid-column: 1; }
    .ctx-rule + .ctx-rule .ctx-field > span:first-child { display: inline; }
    .ctx-rule > span { display: none; }
    .ctx-rule button { grid-area: 1/2/3; align-self: center; }
  }
}
@media (prefers-reduced-motion:reduce) {
  .pi-desk-ctx-settings .ctx-switch::before { transition: none; }
  .pi-desk-ctx-settings .ctx-editor { animation: none; }
}
`
