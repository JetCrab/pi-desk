export const QUOTA_STYLES = `
.quota-application {
  display: flex;
  flex-direction: column;
  width: min(960px, calc(100dvw - 3rem));
  max-height: min(820px, calc(100dvh - 7rem));
  min-height: min(15rem, calc(100dvh - 7rem));
  gap: 1.125rem;
  padding: clamp(.75rem, 2.3vw, 1.5rem);
  overflow: hidden;
  container: quota-panel / inline-size;
  background: var(--background);
  font-variant-numeric: tabular-nums;
  --quota-rule: color-mix(in srgb, var(--card), var(--foreground) 8%);
  --quota-selected: color-mix(in srgb, var(--card), var(--foreground) 4%);
  --quota-gutter: clamp(.875rem, 2.2cqi, 1.375rem);
}
.quota-actions, .quota-toolbar, .quota-pagination, .quota-settings-head, .quota-editor-head {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: .5rem;
}
.quota-actions { flex-wrap: wrap; flex-shrink: 0; }
.quota-settings-head button[aria-busy], .quota-application button[aria-busy] { position: relative; }
.quota-filters { display: flex; align-items: center; min-width: 0; gap: .75rem; flex: none; }
.quota-toolbar { flex: 1; justify-content: end; white-space: nowrap; }
.quota-toolbar > button { flex: none; min-height: 2.125rem; border: 1px solid var(--quota-rule); }
.quota-hidden-count { font-size: .75rem; }
.quota-search { position: relative; flex: 1; min-width: 0; max-width: 18rem; color: var(--muted-foreground); container: quota-search / inline-size; }
.quota-search-hint { position: absolute; left: 2rem; top: 50%; transform: translateY(-50%); pointer-events: none; }
@container quota-search (width < 12rem) { .quota-search-hint span { display: none; } }
@container quota-search (width < 18rem) { .quota-search-hint:lang(en) span { display: none; } }
@container quota-search (width < 5.5rem) { .quota-search-hint { display: none; } }
.quota-search > svg, .quota-search > button { position: absolute; top: 50%; transform: translateY(-50%); }
.quota-search > svg { left: .625rem; pointer-events: none; }
.quota-search input { padding-left: 2rem; min-height: 2.125rem; background: var(--card); color: var(--foreground); }
.quota-search input:not(:placeholder-shown) { padding-right: 2rem; }
.quota-search > button { right: .125rem; width: 1.75rem; padding: 0; }
.quota-help { display: grid; place-items: center; width: 2rem; height: 2rem; flex: none; border-radius: .5rem; color: var(--muted-foreground); }
.quota-help:hover { color: var(--foreground); background: var(--accent); }
.quota-channel-select { flex: 0 1 13rem; min-width: 0; }
.quota-channel-select label { position: absolute; clip-path: inset(50%); width: 1px; height: 1px; overflow: hidden; }
.quota-channel-tabs { min-width: 0; flex: none; max-width: 45%; }
.quota-filters .quota-tabs { flex-wrap: nowrap; width: max-content; min-width: 100%; gap: .125rem; background: var(--muted); padding: .1875rem; border: 0; border-radius: .5rem; box-shadow: inset 0 0 0 1px var(--quota-rule); }
.quota-tabs > button { flex: 1 0 auto; min-height: 1.875rem; padding: .25rem .625rem; gap: .5rem; white-space: nowrap; border: 0; border-radius: .375rem; }
.quota-tabs > button[data-active=true] { background: light-dark(var(--card), color-mix(in srgb, var(--muted), var(--foreground) 14%)); color: var(--foreground); box-shadow: 0 1px 3px #0002; }
.quota-tabs > button:focus-visible { outline-offset: -2px; }
.quota-meta {
  color: var(--pi-desk-plugin-muted-foreground, var(--muted-foreground));
  font-size: .75rem;
  line-height: 1.5;
}
.quota-warning { color: var(--status-warning, var(--foreground)); font-size: .75rem; line-height: 1.5; }
.quota-truncate { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quota-section-title {
  margin: 0;
  font-size: .875rem;
  line-height: 1.5;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.quota-editor-title { display: grid; min-width: 0; gap: .25rem; }
.quota-record-scroll { flex: 1 1 auto; min-height: 0; }
.quota-record-viewport { min-width: 0; }
.quota-channel {
  --quota-gap: clamp(1rem, 3cqi, 2rem);
  border: 1px solid var(--quota-rule);
  border-radius: .75rem;
  background: var(--card);
  overflow: clip;
  overflow-wrap: anywhere;
}
.quota-channel + .quota-channel, .quota-source-notices + .quota-channel { margin-top: 1.25rem; }
.quota-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.23fr) minmax(0, 2.56fr) 1rem;
  gap: var(--quota-gap);
  align-items: center;
  padding-inline: var(--quota-gutter);
}
.quota-grid[data-trailing=true] { grid-template-columns: minmax(0, 1.23fr) minmax(0, 2fr) minmax(0, .56fr) 1rem; }
.quota-channel-heading { min-height: 3rem; padding-block: .5rem; background: var(--quota-selected); color: var(--muted-foreground); font-size: .75rem; }
.quota-channel-heading h2 { display: flex; gap: .5rem; align-items: center; color: var(--foreground); }
.quota-channel-heading svg { flex: none; }
.quota-channel-heading .quota-meta { font-weight: 400; }
.quota-record, .quota-disabled { border-top: 1px solid var(--quota-rule); }
.quota-record { transition: background-color 150ms ease-out; }
.quota-record:has(.quota-detail-toggle):hover, .quota-record[data-expanded=true], .quota-disabled summary:hover { background: var(--quota-selected); }
.quota-disabled summary { cursor: pointer; display: flex; align-items: center; gap: .5rem; padding: .625rem var(--quota-gutter); min-height: 2.625rem; font-size: .75rem; color: var(--muted-foreground); }
.quota-disabled summary::-webkit-details-marker { display: none; }
.quota-disabled summary:focus-visible, .quota-help:focus-visible, .quota-record-summary:has(:focus-visible) { outline: 2px solid var(--ring); outline-offset: -2px; }
.quota-record-summary { position: relative; min-height: 4.875rem; padding-block: .875rem; }
.quota-record-identity { display: flex; min-width: 0; align-items: center; gap: .75rem; }
.quota-avatar { display: grid; place-items: center; width: 2.25rem; height: 2.25rem; flex: none; border-radius: .625rem; background: color-mix(in srgb, currentColor 12%, var(--card)); }
.quota-avatar svg { width: 1.25rem; height: 1.25rem; }
.quota-record-name { display: block; font-weight: 550; letter-spacing: -.01em; }
.quota-record-tags { display: flex; flex-wrap: wrap; gap: .125rem .5rem; margin-top: .1875rem; }
.quota-record-tags:empty { display: none; }
.quota-record-summary .quota-detail-toggle { grid-column: -2; justify-self: center; width: 2rem; padding: 0; }
.quota-record-summary .quota-detail-toggle::after { content: ''; position: absolute; inset: 0; }
.quota-detail-toggle svg, .quota-disabled summary svg { transition: transform 200ms ease-out; }
.quota-detail-toggle[aria-expanded=true] svg, .quota-disabled[open] summary svg { transform: rotate(90deg); }
.quota-metrics { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); min-width: 0; align-items: start; gap: .875rem var(--quota-gap); }
.quota-metrics[data-count="3"] { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.quota-metrics > :only-child, .quota-metrics-empty { grid-column: 1 / -1; }
.quota-metric { display: grid; min-width: 0; gap: .4375rem; }
.quota-metric-label, .quota-missing, .quota-metric-reset { color: var(--muted-foreground); font-size: .75rem; }
.quota-metric-reading, .quota-metric-reset { display: flex; align-items: center; gap: .1875rem .375rem; }
.quota-metric-reading { justify-content: space-between; flex-wrap: wrap; }
.quota-metric-reset { gap: .25rem; }
.quota-metric-reset svg { flex: none; }
.quota-metric-value { font-size: .9375rem; font-weight: 570; line-height: 1.4; letter-spacing: -.015em; }
.quota-trailing { text-align: right; }
.quota-trailing .quota-metric-reading { justify-content: end; }
.quota-trailing [data-zero=true] { color: var(--muted-foreground); }
.quota-progress { height: .375rem; overflow: hidden; border-radius: 999px; background: color-mix(in srgb, var(--card), var(--foreground) 15%); }
.quota-progress > span { display: block; height: 100%; border-radius: inherit; background: var(--tone, var(--status-success)); transition: width 150ms ease-out; }
.quota-metric[data-quota-tone="warning"] { --tone: var(--status-warning); color: var(--tone); }
.quota-metric[data-quota-tone="error"] { --tone: var(--destructive); color: var(--tone); }
.quota-record-detail { display: grid; gap: .75rem; padding-bottom: 1rem; font-size: .75rem; }
.quota-record-detail .quota-grid { align-items: start; }
.quota-record-detail > :not(.quota-grid) { margin-inline: var(--quota-gutter); }
.quota-detail-metadata, .quota-metric-detail { display: grid; gap: .25rem; margin: 0; padding-top: .75rem; border-top: 1px solid var(--quota-rule); }
.quota-detail-metadata > div { display: flex; flex-wrap: wrap; min-width: 0; gap: 0 .375rem; }
.quota-detail-metadata dt, .quota-metric-detail span + span { color: var(--muted-foreground); }
.quota-detail-metadata dd { margin: 0; }
.quota-detail-error { color: var(--destructive); }
.quota-resource-detail, .quota-resource-supplement { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: .5rem; padding-top: .375rem; border-top: 1px solid var(--border); }
.quota-resource-detail > div, .quota-resource-supplement > div { display: flex; flex-wrap: wrap; min-width: 0; gap: .25rem .75rem; font-variant-numeric: tabular-nums; }
.quota-resource-detail strong { font-weight: 500; }
.quota-error-text { overflow-wrap: anywhere; }
.quota-pagination { flex: none; justify-content: space-between; flex-wrap: wrap; padding-top: .5rem; border-top: 1px solid var(--border); }
.quota-empty-actions { justify-content: center; margin-top: .75rem; }
.quota-source-notices { padding: .5rem .75rem; border-bottom: 1px solid var(--border); }
.quota-source-notices summary { cursor: pointer; min-height: 1.75rem; line-height: 1.75rem; }
.quota-source-notices summary:focus-visible { outline: 2px solid var(--ring); outline-offset: -2px; }
.quota-source-errors { display: grid; gap: .75rem; padding: .5rem 0; }
.quota-error-text { margin-top: .25rem; }
.quota-visibility { display: grid; min-width: 0; gap: .5rem; container: quota-panel / inline-size; }
.quota-visibility-filters { display: grid; grid-template-columns: minmax(140px, 1fr) minmax(0, 2fr); align-items: end; gap: .75rem; margin-bottom: .5rem; }
.quota-visibility-channel + .quota-visibility-channel { border-top: 1px solid var(--border); padding-top: .75rem; }
.quota-visibility-heading { display: flex; align-items: center; justify-content: space-between; gap: .5rem; min-height: 1.75rem; }
.quota-selection { display: flex; min-width: 0; min-height: 1.75rem; align-items: center; gap: .5rem; cursor: pointer; }
.quota-selection > input { flex: none; }
.quota-visibility-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem .75rem; padding: .5rem 0; }
.quota-visibility-options .quota-selection { align-items: flex-start; overflow-wrap: anywhere; }
.quota-settings {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  width: 100%;
  height: 100%;
  max-height: 100%;
  min-height: 0;
  overflow: hidden;
  container-name: quota-settings;
}
.quota-settings-head { justify-content: space-between; padding: 1rem; flex-wrap: wrap; }
.quota-display-settings { display: grid; align-content: start; gap: .75rem; padding: 0 1rem 1rem; }
.quota-display-settings > * { max-width: 640px; }
.quota-settings-body { display: grid; grid-template-columns: 224px minmax(0, 1fr); min-height: 0; min-width: 0; overflow: hidden; }
.quota-settings-navigation { display: flex; flex-direction: column; gap: .75rem; min-height: 0; min-width: 0; padding: 0 .75rem 1rem 1rem; border-right: 1px solid var(--border); }
.quota-source-navigation-scroll { min-height: 0; flex: 1; }
.quota-source-navigation-viewport { min-width: 0; }
.quota-source-group + .quota-source-group { margin-top: .75rem; }
.quota-source-group-title { margin: 0; padding: .25rem .5rem; color: var(--muted-foreground); font-size: .75rem; font-weight: 500; overflow-wrap: anywhere; }
.quota-settings .quota-source-item { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; width: 100%; min-height: 2.25rem; }
.quota-source-item-state { white-space: nowrap; }
.quota-editor-scroll { min-height: 0; min-width: 0; }
.quota-editor-viewport { padding: 0 1rem 1rem; scroll-padding-block: .5rem; container: quota-editor / inline-size; }
.quota-editor-head { justify-content: space-between; align-items: flex-start; max-width: 640px; margin-bottom: 1rem; }
.quota-editor-head .quota-section-title { font-size: .875rem; }
.quota-source-form { display: grid; max-width: 640px; gap: .75rem; grid-template-columns: minmax(0, 1fr); }
.quota-field-wide { grid-column: 1 / -1; }
.quota-source-enabled { display: flex; min-height: 2rem; align-items: center; align-self: end; gap: .5rem; cursor: pointer; }
.quota-add-source { max-width: 640px; }
.quota-settings-footer {
  display: flex;
  flex-wrap: wrap;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: .5rem;
  padding: .75rem 1rem;
  border-top: 1px solid var(--border);
  background: var(--popover);
}
.quota-settings-footer > .quota-actions { margin-left: auto; }
.quota-settings .quota-back { display: none; margin-bottom: .75rem; }
.quota-settings-body[data-empty="true"] { grid-template-columns: minmax(0, 1fr); }
.quota-settings-body[data-empty="true"] .quota-settings-navigation { display: none; }
@media (width < 40rem) {
  .quota-application { width: calc(100dvw - 2rem); }
}
@container quota-panel (min-width: 44.01rem) {
  .quota-record-summary[data-shared=true] .quota-metric-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
}
@container quota-panel (max-width: 53rem) {
  .quota-updated { display: none; }
  .quota-channel { --quota-gap: 1rem; }
  .quota-record-identity { gap: .5rem; }
}
@container quota-panel (max-width: 44rem) {
  .quota-filters { flex-direction: column-reverse; align-items: stretch; gap: .625rem; }
  .quota-filters .quota-channel-tabs, .quota-filters .quota-search { max-width: none; }
  .quota-channel-select { flex-basis: auto; }
  .quota-channel-heading { display: flex; min-height: 2.75rem; }
  .quota-channel-heading > :not(h2), .quota-missing { display: none; }
  .quota-record-summary, .quota-record-summary[data-trailing=true] { grid-template-columns: minmax(0, 1fr) minmax(0, auto) 1rem; gap: .75rem; }
  .quota-record-identity { grid-column: 1 / 3; }
  .quota-record-summary[data-trailing=true] .quota-record-identity { grid-column: 1; }
  .quota-record-summary .quota-detail-toggle { grid-row: 1; }
  .quota-trailing { grid-column: 2; grid-row: 1; }
  .quota-metrics { grid-column: 1 / -1; grid-row: 2; }
  .quota-metrics:empty { display: none; }
  .quota-metric { gap: .25rem; }
  .quota-record-detail .quota-grid { display: flex; flex-direction: column; align-items: stretch; gap: .75rem; }
  .quota-detail-metadata { display: flex; flex-wrap: wrap; justify-content: space-between; }
  .quota-resource-detail, .quota-resource-supplement { grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr); }
  .quota-visibility-options, .quota-visibility-filters { grid-template-columns: minmax(0, 1fr); }
}
@container quota-panel (max-width: 34rem) {
  .quota-action-label { display: none; }
  .quota-toolbar > button { min-width: 2rem; padding: .25rem .4375rem; }
  .quota-tabs > button { padding-inline: .375rem; gap: .25rem; }
  .quota-metric-reading { column-gap: .1875rem; }
  .quota-metric-reset { gap: .1875rem; }
  .quota-metric-reset svg { width: .75rem; }
  .quota-avatar { width: 2rem; height: 2rem; }
  .quota-metric-value { font-size: .875rem; }
  .quota-metrics[data-count="3"] { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .quota-metrics[data-count="3"] > :last-child { grid-column: 1 / -1; }
}
@container quota-panel (max-width: 20rem) {
  .quota-avatar, .quota-tabs .quota-meta { display: none; }
  .quota-record-summary, .quota-record-summary[data-trailing=true] { column-gap: .5rem; }
  .quota-metrics { column-gap: .75rem; }
  .quota-metrics:not([data-count="1"]) .quota-metric-reading { align-items: start; flex-direction: column; }
  .quota-trailing .quota-metric-reading { align-items: end; }
}
@container quota-panel (max-width: 16rem) {
  .quota-record-summary[data-trailing=true] .quota-record-identity { grid-column: 1 / 3; }
  .quota-record-summary .quota-trailing { grid-column: 1 / -1; grid-row: auto; }
  .quota-trailing .quota-metric { display: flex; justify-content: space-between; }
  .quota-metrics, .quota-metrics[data-count="3"] { grid-template-columns: minmax(0, 1fr); }
}
@container quota-settings (max-width: 51.999rem) {
  .quota-settings-body { grid-template-columns: minmax(0, 1fr); }
  .quota-settings-navigation { border-right: 0; padding-right: 1rem; }
  .quota-settings[data-editing="true"] .quota-settings-navigation { display: none; }
  .quota-settings[data-editing="false"] .quota-editor-scroll { display: none; }
  .quota-settings .quota-back { display: inline-flex; }
}
@container quota-editor (min-width: 32rem) {
  .quota-source-form { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (prefers-reduced-motion: reduce) {
  .quota-progress > span, .quota-disabled summary svg, .quota-detail-toggle svg { transition: none; }
}
`
