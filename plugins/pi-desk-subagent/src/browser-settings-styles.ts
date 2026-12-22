export const styles = `
.subagent-settings {
  container-name: subagent-settings;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: var(--background);
}
.subagent-settings :is(.sa-tools, .sa-footer) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: .75rem;
  padding: 1rem 1.5rem;
}
.subagent-settings .sa-filters {
  display: flex;
  gap: .125rem;
  padding: .125rem;
  border-radius: .5rem;
  background: var(--secondary);
  font-variant-numeric: tabular-nums;
}
.subagent-settings .sa-filters button { gap: .375rem; padding-inline: .75rem; }
.subagent-settings .sa-filters button[aria-pressed=true] {
  background: var(--background);
  color: var(--foreground);
  font-weight: 600;
  box-shadow: 0 1px 3px rgb(0 0 0 / .12);
}
.subagent-settings :is(.sa-filters span, small, .sa-thinking > span:first-child), .sa-model-value small {
  font-size: .75rem;
  font-weight: 400;
  color: var(--muted-foreground);
}
.subagent-settings :is(.sa-search, .sa-model, .sa-tools button) svg {
  flex: none;
  width: 1rem;
  height: 1rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.subagent-settings .sa-search { position: relative; min-width: 0; margin-left: auto; flex: 0 1 17.5rem; }
.subagent-settings .sa-search svg { position: absolute; left: .625rem; top: calc(50% - .5rem); color: var(--muted-foreground); pointer-events: none; }
.subagent-settings .sa-search input { padding-left: 2rem; }
.subagent-settings .sa-search input::-webkit-search-cancel-button { appearance: auto; cursor: pointer; }
.subagent-settings .sa-list {
  min-height: 0;
  flex: 1;
  margin-inline: 1.5rem;
  overflow: auto;
  scrollbar-width: thin;
  scroll-padding-top: 2.25rem;
  overscroll-behavior: contain;
  border: 1px solid var(--border);
  border-radius: .75rem;
}
.subagent-settings :is(.sa-head, .sa-row) {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.28fr) minmax(0, 1.65fr) minmax(7.625rem, .8fr) 3rem;
  align-items: center;
  gap: 1.5rem;
  min-height: 3rem;
  padding: .25rem 1rem;
  overflow-wrap: anywhere;
}
.subagent-settings .sa-head {
  position: sticky;
  top: 0;
  z-index: 1;
  min-height: 2.25rem;
  background: var(--muted);
  color: var(--muted-foreground);
  box-shadow: 0 1px var(--border);
  font-size: .75rem;
  font-weight: 500;
}
.subagent-settings .sa-head span:is(:nth-child(2), :nth-child(3)) { padding-left: .5625rem; }
.subagent-settings .sa-head span:last-child { text-align: center; }
.subagent-settings .sa-row + .sa-row { border-top: 1px solid var(--border); }
.subagent-settings .sa-row:is(:hover, :focus-within) { background: var(--muted); }
.subagent-settings .sa-row[data-selected=true] { background: var(--secondary); }
.subagent-settings .sa-name { display: flex; align-items: center; gap: .625rem; min-width: 0; font-weight: 500; }
.subagent-settings .sa-name label { display: flex; align-items: center; }
.subagent-settings .sa-name label::before { content: ''; position: absolute; inset: 0; cursor: pointer; }
.subagent-settings .sa-name input { position: relative; }
.subagent-settings .sa-name[data-changed=true]::after { content: ''; width: .375rem; height: .375rem; flex: none; border-radius: 50%; background: var(--foreground); }
.subagent-settings :is(.sa-model, .sa-level-trigger, .sa-level-text) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-width: 0;
  min-height: 2rem;
  padding: .25rem .5rem;
  gap: .5rem;
  border: 1px solid transparent;
  border-radius: .5rem;
  color: inherit;
  background: transparent;
  text-align: left;
}
.subagent-settings .sa-model svg, .subagent-settings .sa-level-text, .subagent-settings .sa-row[data-disabled=true] { color: var(--muted-foreground); }
.sa-model-value { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: .5rem; min-width: 0; overflow-wrap: anywhere; }
.subagent-settings button.sa-model { cursor: pointer; }
.subagent-settings :is(button.sa-model, .sa-level-trigger):is(:hover, [aria-expanded=true]) { background: var(--accent); }
.subagent-settings :is(button.sa-model, .sa-switch):focus-visible { outline: 2px solid var(--ring); outline-offset: -2px; }
.subagent-settings .sa-thinking { min-width: 0; }
.subagent-settings .sa-thinking > span:first-child { display: none; }
.subagent-settings .sa-level-field > label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.subagent-settings .sa-switch { display: grid; place-items: center; justify-self: center; width: 2.75rem; min-height: 2rem; border-radius: .5rem; cursor: pointer; }
.subagent-settings .sa-switch:disabled { cursor: default; }
.subagent-settings .sa-switch span { display: flex; width: 2.125rem; height: 1.25rem; padding: .1875rem; border-radius: 1rem; background: var(--muted-foreground); }
.subagent-settings .sa-switch span::after { content: ''; width: .875rem; height: .875rem; border-radius: 50%; background: var(--background); }
.subagent-settings .sa-switch[aria-checked=true] span { background: var(--primary); }
.subagent-settings .sa-switch[aria-checked=true] span::after { transform: translateX(100%); }
.subagent-settings .sa-switch:enabled:hover span { box-shadow: 0 0 0 .25rem var(--accent); }
@media (prefers-reduced-motion: no-preference) {
  .subagent-settings .sa-switch span { transition: background .15s ease-out; }
  .subagent-settings .sa-switch span::after { transition: transform .15s ease-out; }
}
.subagent-settings .sa-empty { flex-direction: column; gap: .75rem; padding-top: 4rem; }
.subagent-settings .sa-load-error { padding: 1rem; }
.subagent-settings .sa-save-error { margin: .5rem 1rem 0; max-height: 25%; overflow: auto; overflow-wrap: anywhere; }
.subagent-settings .sa-footer label { display: flex; align-items: center; gap: .5rem; min-height: 2rem; cursor: pointer; }
.subagent-settings .sa-footer input[aria-checked=mixed]::before { clip-path: none; height: .125rem; transform: none; background: var(--foreground); }
.subagent-settings .sa-footer > button:last-child { margin-left: auto; padding-inline: .875rem; }
.subagent-settings .sa-help { flex: 1; color: var(--muted-foreground); }
.subagent-settings .sa-help a { display: inline-block; text-decoration: underline; text-underline-offset: .2em; }
.sa-model-popup { width: 20rem; }
.sa-model-choices { display: flex; flex-direction: column; min-height: 0; padding: .5rem; gap: .375rem; }
.sa-model-choices input { flex: none; }
.sa-model-choices [role=listbox] { min-height: 0; overflow-y: auto; max-height: min(17rem, 50dvh); overscroll-behavior: contain; scrollbar-width: thin; }
.sa-model-choices [role=option] { display: flex; align-items: center; justify-content: space-between; gap: .5rem; padding: .375rem .5rem; min-height: 2.125rem; border-radius: .375rem; cursor: pointer; }
.sa-model-choices [data-active=true] { background: var(--accent); }
.sa-model-choices [role=status] { padding: 1rem; color: var(--muted-foreground); text-align: center; }
.sa-batch-fields { display: grid; gap: 1rem; }
.sa-batch-names { color: var(--muted-foreground); overflow-wrap: anywhere; }
.sa-batch-models { max-width: calc(100vw - 2rem); overflow-wrap: anywhere; }
.sa-review-item { display: flex; align-items: flex-start; justify-content: space-between; gap: .5rem; overflow-wrap: anywhere; }
.sa-review-item + .sa-review-item { margin-top: .875rem; padding-top: .875rem; border-top: 1px solid var(--border); }
.sa-review-item > div { min-width: 0; flex: 1; }
.sa-review-diff { display: grid; grid-template-columns: 4rem minmax(0, 1fr) 1rem minmax(0, 1fr); gap: .5rem; margin-top: .375rem; }
.sa-review-diff span:not(:last-child) { color: var(--muted-foreground); }
@container (width < 35rem) {
  .sa-review-diff { grid-template-columns: minmax(0, 1fr) 1rem minmax(0, 1fr); row-gap: .125rem; }
  .sa-review-diff span:first-child { grid-column: 1/-1; font-size: .75rem; }
}
@container subagent-settings (width < 47rem) {
  .subagent-settings :is(.sa-tools, .sa-footer) { padding-inline: 1rem; gap: .5rem; }
  .subagent-settings .sa-search { flex: 1; }
  .subagent-settings .sa-filters button { padding-inline: .5rem; gap: .25rem; }
  .subagent-settings .sa-list { margin-inline: 1rem; }
  .subagent-settings :is(.sa-head, .sa-row) { gap: .75rem; padding-inline: .875rem; }
  .subagent-settings .sa-help { font-size: .8125rem; }
}
@container subagent-settings (width < 39rem) {
  .subagent-settings .sa-tools { display: grid; grid-template-columns: minmax(0, 1fr) auto; padding-block: .75rem; }
  .subagent-settings .sa-filters { grid-row: 2; grid-column: 1/-1; }
  .subagent-settings .sa-filters button { flex: 1; }
  .subagent-settings .sa-search { margin: 0; }
  .subagent-settings .sa-list { border: 0; border-block: 1px solid var(--border); margin: 0; border-radius: 0; scroll-padding-top: 0; }
  .subagent-settings .sa-head, .subagent-settings .sa-model-value small { display: none; }
  .subagent-settings .sa-row { grid-template-columns: minmax(0, 1fr) 7.375rem; gap: 0 .75rem; padding: .4375rem 1rem; }
  .subagent-settings .sa-name { grid-column: 1/-1; grid-row: 1; margin-right: 3rem; font-weight: 600; }
  .subagent-settings .sa-switch { grid-column: 2; grid-row: 1; justify-self: end; justify-items: end; }
  .subagent-settings .sa-model { justify-self: start; padding-inline: 0; color: var(--muted-foreground); }
  .subagent-settings .sa-thinking { display: flex; align-items: center; gap: .375rem; }
  .subagent-settings .sa-thinking > span:first-child { display: inline; flex: none; }
  .subagent-settings .sa-level-field { flex: 1; }
  .subagent-settings :is(.sa-level-trigger, .sa-level-text) { padding-inline: 0; gap: .125rem; }
  .subagent-settings .sa-footer { padding-block: .75rem; }
  .subagent-settings .sa-help { font-size: .75rem; text-wrap: balance; }
}
@container subagent-settings (width < 23rem) {
  .subagent-settings .sa-tools > button svg, .subagent-settings .sa-footer small { display: none; }
  .subagent-settings .sa-filters button { padding-inline: .25rem; }
}
@container subagent-settings (width < 19rem) {
  .subagent-settings .sa-tools > button svg { display: block; }
  .subagent-settings :is(.sa-tools > button span, .sa-filters span, .sa-help span) { display: none; }
  .subagent-settings .sa-thinking { grid-column: 1/-1; max-width: 8rem; }
}
@media (max-width: 40rem) {
  .pi-desk-ui-dialog:has(.sa-model-choices) { top: auto; bottom: 0; transform: translateX(-50%); width: 100%; max-width: none; border-radius: 1rem 1rem 0 0; }
  .sa-model-choices { padding: 0; }
  .sa-model-choices [role=option] { min-height: 2.5rem; }
}
`
