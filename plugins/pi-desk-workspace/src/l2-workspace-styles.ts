export const WORKSPACE_STYLES = `
.workspace-panel, .workspace-list {
  display:flex; flex-direction:column; min-width:0; min-height:0; flex:1;
}
.workspace-panel {height:100%; background:var(--sidebar)}
.workspace-panel .pi-desk-ui-panel-header {padding:.875rem .75rem .75rem 1rem; border:0}
.workspace-panel .pi-desk-ui-panel-header-copy {grid-template-columns:minmax(0,1fr)}
.workspace-panel .pi-desk-ui-panel-header-actions {gap:0}
.workspace-project-title {font-size:1.125rem; overflow-wrap:anywhere}
.workspace-project {display:flex; align-items:center; gap:.375rem; font-size:.75rem}
.workspace-project span {overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.workspace-project svg, .workspace-facts svg, .workspace-context-menu svg {flex:none}
.workspace-panel>.pi-desk-ui-alert, .workspace-panel>.pi-desk-ui-loading-error {margin:0 .75rem .75rem; overflow:auto}
.workspace-panel .workspace-empty {
  flex:1; min-height:0; overflow:auto; flex-direction:column; justify-content:flex-start; padding:1.25rem .5rem;
}
.workspace-empty>* {flex:none}
.workspace-empty::before, .workspace-empty::after {content:''; flex:4 0 0}
.workspace-empty::after {flex:6 0 0}
.workspace-empty strong {color:var(--foreground); font-weight:600}
.workspace-empty p {margin:.375rem 0 0; line-height:1.6; text-wrap:balance}
.workspace-empty p:last-child {margin-bottom:3.125rem}
.workspace-empty-art {
  --paper:light-dark(#fff,#383838); --face:light-dark(#f2f2f2,#303030); --edge:light-dark(#e6e6e6,#262626);
  --shade:light-dark(#d5d5d5,#1b1b1b); --guide:light-dark(#b9b9b9,#626262);
  position:relative; width:min(100%,10rem); margin-bottom:.75rem; color:light-dark(#909090,#818181);
}
.workspace-empty-art::before {
  content:''; position:absolute; inset:0; opacity:.68;
  background:radial-gradient(circle,var(--guide) .7px,transparent .95px) center / 9px 9px;
  mask-image:radial-gradient(ellipse closest-side,black 25%,transparent);
}
.workspace-empty-art svg {display:block; position:relative; width:100%}
.workspace-init {position:relative; margin-top:1rem; max-width:100%}
.workspace-init .pi-desk-ui-button {
  max-width:100%; min-height:2.125rem; gap:.875rem; padding:.375rem .625rem;
  background:var(--background); border-color:var(--border); white-space:normal; box-shadow:0 1px 2px #00000006;
}
@media (hover:hover) {
  .workspace-init .pi-desk-ui-button:hover {background:var(--accent)}
}
.workspace-init .pi-desk-ui-button:active {background:var(--border)}
.workspace-init code {user-select:all; overflow-wrap:anywhere; font-weight:400}
.workspace-init svg {color:var(--muted-foreground)}
.workspace-init [role=status] {position:absolute; top:calc(100% + .375rem); inset-inline:0; font-size:.75rem}
@container (width < 12.5rem) {
  .workspace-panel:has(.workspace-empty) .pi-desk-ui-panel-header {padding-inline:.5rem}
  .workspace-panel:has(.workspace-empty) .pi-desk-ui-panel-header-main {gap:.25rem}
  .workspace-init .pi-desk-ui-button {gap:.375rem; padding-inline:.375rem}
}
.workspace-body {flex:1; min-height:0}
.workspace-body-viewport {padding:.625rem .5rem 1rem}
.workspace-count {border-top:1px solid var(--border); padding:.75rem 1rem; color:var(--muted-foreground); font-size:.75rem}
.workspace-search {display:flex; align-items:center; min-width:0; position:relative; color:var(--muted-foreground)}
.workspace-list>.workspace-search {margin:0 .875rem}
.workspace-search>svg {position:absolute; left:.625rem; pointer-events:none}
.workspace-search input.pi-desk-ui-control {padding-inline:2rem .5rem; min-width:0; width:100%; background:color-mix(in srgb,var(--foreground) 4%,transparent)}
.workspace-search kbd {position:absolute; right:.5rem; padding:0 .3rem; font:inherit; font-size:.75rem; border:1px solid var(--border); border-radius:.25rem; pointer-events:none}
.workspace-search:focus-within kbd {display:none}
.workspace-list-groups {display:grid; grid-template-columns:minmax(0,1fr); gap:.75rem}
.workspace-group-label, .workspace-group-label.pi-desk-ui-button {
  width:100%; display:flex; gap:.375rem; align-items:center; justify-content:flex-start;
  color:var(--muted-foreground); font-size:.75rem; font-weight:500; padding:0 .5rem; min-height:2rem; margin-bottom:.1875rem;
}
.workspace-group-label span {background:color-mix(in srgb,var(--foreground) 7%,transparent); border-radius:.3125rem; padding:0 .3125rem}
.workspace-group-label.pi-desk-ui-button svg {margin-left:auto; width:.875rem; height:.875rem}
.workspace-group-label[aria-disabled=true] {cursor:default}
.workspace-no-results {flex-direction:column; gap:.5rem}
.workspace-row {
  display:flex; align-items:center; min-width:0; position:relative; gap:.125rem; margin-top:.125rem;
  border:1px solid transparent; border-radius:.5rem; padding:.625rem .25rem .625rem .625rem;
  min-height:3.875rem; transition:background-color 150ms ease-out;
}
.workspace-row:is(:has(:focus-visible),[data-popup-open],[data-viewing=true]) {background:color-mix(in srgb,var(--foreground) 7%,transparent)}
.workspace-row[data-current=true] {border-color:color-mix(in srgb,var(--foreground) 15%,transparent); background:var(--accent); min-height:4.25rem}
.workspace-row[data-viewing=true]::before {content:''; position:absolute; left:-1px; top:calc(50% - .75rem); height:1.5rem; width:3px; border-radius:0 3px 3px 0; background:var(--foreground)}
.workspace-row .workspace-row-main.pi-desk-ui-button {position:absolute; inset:0; border:0; padding:0; background:transparent}
.workspace-row-info {pointer-events:none; min-width:0; flex:1; overflow-wrap:anywhere}
.workspace-list-name {font-size:.875rem; font-weight:500; display:block; text-wrap:balance}
.workspace-row:is([data-current=true],[data-viewing=true]) .workspace-list-name {font-weight:600}
.workspace-list-subtitle, .workspace-caption, .workspace-menu-name {color:var(--muted-foreground); font-size:.75rem; overflow-wrap:anywhere}
.workspace-list-subtitle, .workspace-subtitle {display:flex; align-items:center; flex-wrap:wrap; gap:.125rem .5rem; font-variant-numeric:tabular-nums; margin-top:.25rem}
.workspace-list-subtitle time, .workspace-subtitle time {white-space:nowrap}
.workspace-list-subtitle time::before, .workspace-subtitle span+time::before {content:'·'; margin-right:.5rem}
.workspace-list-subtitle [data-state], .workspace-subtitle span {display:inline-flex; align-items:center; gap:.3125rem}
.workspace-list-subtitle a {position:relative; pointer-events:auto; min-height:1.5rem; margin-block:-.1875rem}
.workspace-list-subtitle [data-state=running] {color:var(--status-success)}
.workspace-dot {width:.4375rem; height:.4375rem; border-radius:50%; border:1px solid currentColor; flex:none}
[data-state=running]>.workspace-dot {background:currentColor}
[data-state=unknown]>.workspace-dot {border-style:dashed}
.workspace-icon.pi-desk-ui-button, a.workspace-icon {
  cursor:pointer; display:inline-grid; place-items:center; flex:none; width:2rem; min-height:2rem;
  padding:0; color:var(--muted-foreground); border-radius:.375rem;
}
.workspace-icon.pi-desk-ui-button:disabled {cursor:default}
.workspace-icon.pi-desk-ui-button[aria-expanded=true] {color:var(--foreground); background:color-mix(in srgb,var(--foreground) 8%,transparent)}
.workspace-row .workspace-icon, .workspace-facts .workspace-icon, .workspace-address .workspace-icon {position:relative; width:1.75rem; min-height:1.75rem}
.workspace-menu-trigger {display:inline-flex; flex:none}
.workspace-context-menu.pi-desk-ui-context-menu {width:min(17rem,calc(100vw - 1rem)); max-height:min(75dvh,32rem,var(--available-height)); overflow:auto; padding:.3125rem}
.workspace-menu-name {padding:.25rem .5rem .5rem}
.workspace-context-menu .pi-desk-ui-context-menu-item {gap:.625rem; min-height:2rem; overflow-wrap:anywhere}
.workspace-context-menu svg, .workspace-facts svg {width:1rem; height:1rem}
.workspace-context-menu .workspace-remove {color:var(--destructive)}
.workspace-menu-group:not(:empty) {border-top:1px solid var(--border); margin-top:.25rem; padding-top:.25rem}
.workspace-menu-group code {margin-left:auto; font-size:.75rem; color:var(--muted-foreground)}
.workspace-inspector.pi-desk-ui-popover {
  width:min(35rem,calc(var(--available-width) - 1.5rem)); max-height:min(40rem,calc(100dvh - 2rem));
  margin-block:clamp(.5rem,50dvh - 20rem,8rem);
  margin-inline-start:max(.75rem,calc((var(--available-width) - 35rem) / 2)); overflow:hidden;
  container-type:inline-size; box-shadow:0 1.5rem 5rem -.625rem #0003,0 .375rem 1.25rem #0002;
}
.workspace-inspector-header {padding:1.25rem 1.25rem 0 1.5rem; flex:none}
.workspace-inspector-content {min-height:0; flex:1}
.workspace-inspector-viewport {padding:1.25rem 1.5rem 1rem}
.workspace-dialog-heading {display:flex; align-items:flex-start; gap:.5rem; min-width:0}
.workspace-dialog-title {max-height:20dvh; overflow:auto; outline:none; color:var(--foreground); flex:1; min-width:0; overflow-wrap:anywhere; font-size:1.125rem; font-weight:600; line-height:1.4; text-wrap:balance}
.workspace-inspector .workspace-dialog-title {font-size:1.25rem}
.workspace-subtitle span {color:var(--foreground)}
.workspace-command-trigger.pi-desk-ui-button {gap:.375rem; font-weight:500; box-shadow:inset 0 0 0 1px var(--border)}
.workspace-command-trigger svg:last-child {width:.875rem}
.workspace-detail-footer {display:flex; flex:none; justify-content:flex-end; border-top:1px solid var(--border); padding:.875rem 1.5rem}
.workspace-detail, .workspace-command-form, .workspace-information, .workspace-confirm, .workspace-fields {min-width:0; display:grid; grid-template-columns:minmax(0,1fr); gap:.875rem}
.workspace-detail {container-type:inline-size; font-size:.875rem; line-height:1.5; gap:1rem}
.workspace-detail [hidden] {display:none!important}
.workspace-command-name, .workspace-description, .workspace-path {overflow-wrap:anywhere}
.workspace-description {color:var(--muted-foreground); margin:0}
.workspace-command-name {font-weight:500}
.workspace-description, .workspace-path {font-size:.875rem}
.workspace-path {display:block}
.workspace-error {margin-bottom:.75rem; outline:none}
.workspace-command-context summary {cursor:pointer}
.workspace-command-context[open]>:not(summary) {margin-top:.5rem}
.workspace-service {
  --signal:var(--muted-foreground); display:flex; flex-direction:column; align-items:flex-start;
  justify-content:center; position:relative; isolation:isolate; min-height:8.25rem; padding:1rem 1.125rem;
  gap:.25rem; border-radius:.625rem; border:1px solid var(--border); background:var(--secondary); overflow:hidden;
}
.workspace-service[data-state=running] {
  --signal:var(--status-success); border-color:color-mix(in srgb,var(--signal) 20%,var(--border));
  background:linear-gradient(106deg,var(--secondary) 35%,color-mix(in srgb,var(--signal) 6%,var(--secondary)));
}
.workspace-service strong {display:flex; align-items:center; gap:.625rem; font-weight:600; font-size:1rem}
.workspace-service .workspace-dot {margin-left:.25rem; width:.5rem; height:.5rem; color:var(--signal); box-shadow:0 0 0 .25rem color-mix(in srgb,var(--signal) 14%,transparent)}
.workspace-service[data-state=running] .workspace-dot {background:var(--signal)}
.workspace-diagram {position:absolute; width:min(51%,16rem); top:50%; right:0; transform:translateY(-50%); color:var(--signal); pointer-events:none; mask-image:linear-gradient(to right,transparent,#000 60%); z-index:-1}
.workspace-layer-edge {fill:var(--card)}
.workspace-layer-face {fill:color-mix(in srgb,var(--signal) 9%,var(--secondary))}
.workspace-address {max-width:69%; display:flex; align-items:center; gap:.25rem; font-family:var(--font-mono,monospace); color:var(--muted-foreground); overflow-wrap:anywhere}
.workspace-service-actions {display:flex; align-items:center; flex-wrap:wrap; gap:.5rem; margin-top:.5rem}
.workspace-service-actions:empty {display:none}
.workspace-service-actions .pi-desk-ui-button-secondary {background:var(--card); border:1px solid var(--border)}
.workspace-open {display:inline-flex; align-items:center; gap:.5rem; padding:0 .75rem; border-radius:.5rem; min-height:2rem; background:var(--primary); color:var(--primary-foreground); font-weight:500}
.workspace-facts {display:grid; grid-template-columns:max-content minmax(0,1fr); align-items:center; gap:.375rem 1.5rem; margin:0}
.workspace-facts dt, .workspace-facts dd {display:flex; align-items:center; gap:.5rem; min-height:1.75rem}
.workspace-facts dt {color:var(--muted-foreground)}
.workspace-facts dd, .workspace-facts code {min-width:0; overflow-wrap:anywhere; margin:0}
.workspace-facts code {font-size:.875rem}
.workspace-root-line code span {display:inline-block; max-width:100%}
.workspace-text-action, .workspace-text-action.pi-desk-ui-button {display:inline-flex; min-width:0; align-items:center; justify-content:flex-start; gap:.25rem; border:0; border-radius:.375rem; background:none; cursor:pointer; padding:0; white-space:normal; font-weight:400; color:var(--foreground); text-align:start; min-height:1.75rem}
.workspace-records-heading .workspace-text-action {color:var(--muted-foreground)}
.workspace-text-action:focus-visible, .workspace-record-row:focus-visible, .workspace-list-subtitle a:focus-visible, .workspace-open:focus-visible, a.workspace-icon:focus-visible {outline:2px solid var(--ring); outline-offset:-2px}
.workspace-recent {border-top:1px solid var(--border); padding-top:.875rem}
.workspace-records-heading, .workspace-history-tools {display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:.5rem}
.workspace-records-heading strong {font-weight:600}
.workspace-history-tools .workspace-search {flex:1; min-width:7rem}
.workspace-history-tools button {flex:none}
.workspace-history {min-height:0; display:flex; flex-direction:column; gap:.5rem}
.workspace-history-scroll {overflow:auto; height:clamp(7rem,44dvh,26rem); overscroll-behavior:contain; scrollbar-width:thin; scroll-padding-top:2rem}
.workspace-history-scroll h3 {position:sticky; top:0; z-index:1; background:var(--popover); margin:0; padding:.375rem .25rem; border-bottom:1px solid var(--border); font-size:.75rem; color:var(--muted-foreground); font-weight:500}
.workspace-operation {min-width:0}
.workspace-record-row {
  width:100%; min-height:2.625rem; display:grid; grid-template-columns:1rem minmax(0,1fr) auto auto auto .875rem;
  align-items:center; gap:.625rem; border:0; border-radius:.375rem; background:none; text-align:start; cursor:pointer;
  padding:.35rem .125rem; font-size:.875rem; color:var(--foreground); font-variant-numeric:tabular-nums;
}
.workspace-record-row time, .workspace-record-row small, .workspace-record-row>svg {font-size:.75rem; color:var(--muted-foreground)}
.workspace-record-duration {margin-right:.625rem}
.workspace-record-row span {overflow-wrap:anywhere}
.workspace-record-mark {position:relative; color:var(--status-success)}
.workspace-record-mark[data-tone=warning] {color:var(--status-warning)}
.workspace-record-row [data-tone=error] {color:var(--destructive)}
.workspace-operation:not(:last-child) [aria-expanded=false] .workspace-record-mark::after {content:''; position:absolute; top:calc(100% + .1875rem); height:1.25rem; width:1px; left:50%; background:var(--border)}
.workspace-record-content {display:grid; grid-template-columns:minmax(0,1fr); gap:.5rem; margin:.25rem 0 .75rem 1.625rem; min-width:0; padding:.75rem; border-radius:.5rem; background:var(--muted); border:1px solid var(--border)}
.workspace-preserve-text {white-space:pre-wrap; overflow-wrap:anywhere; margin:0; font-size:.875rem}
@container (max-width:30rem) {
  .workspace-inspector-header {padding:1rem 1rem 0}
  .workspace-inspector-viewport, .workspace-detail-footer {padding:1rem}
  .workspace-service {padding:.875rem}
  .workspace-facts {column-gap:.875rem}
  .workspace-record-row {gap:.5rem}
  .workspace-record-duration {margin-right:0}
}
@container (max-width:24rem) {
  .workspace-command-trigger svg:last-child, .workspace-record-duration {display:none}
  .workspace-record-row {grid-template-columns:1rem minmax(0,1fr) auto auto .875rem}
  .workspace-record-content {margin-left:0}
  .workspace-diagram {width:45%}
  .workspace-address {max-width:73%}
  .workspace-facts {gap:.5rem .75rem}
  .workspace-facts dt:first-child, .workspace-facts .workspace-root-line {grid-column:1/-1}
  .workspace-facts .workspace-root-line {margin-top:-.375rem; justify-content:space-between}
}
@container (max-width:19rem) {
  .workspace-facts dt svg, .workspace-diagram, .workspace-dialog-heading .workspace-command-trigger span {display:none}
  .workspace-address {max-width:100%}
  .workspace-facts {grid-template-columns:minmax(0,1fr); gap:0}
  .workspace-facts .workspace-root-line {margin-top:0}
  .workspace-facts dd+dt {margin-top:.5rem}
}
@media (hover:hover) {
  .workspace-row:where(:hover) {background:color-mix(in srgb,var(--foreground) 7%,transparent)}
  .workspace-list-subtitle a:hover, .workspace-address a:hover, .workspace-text-action:hover {text-decoration:underline; text-underline-offset:3px}
  .workspace-icon:hover, a.workspace-icon:hover {color:var(--foreground); background:color-mix(in srgb,var(--foreground) 8%,transparent)}
  .workspace-open:hover {background:color-mix(in srgb,var(--primary),var(--primary-foreground) 10%)}
  .workspace-record-row:hover {background:var(--muted)}
}
@media (hover:none) {
  .workspace-panel .pi-desk-ui-button-ghost:hover:not(:active,[aria-pressed=true],.workspace-icon[aria-expanded=true]) {background:transparent}
}
@media (pointer:coarse) {
  .workspace-search kbd {display:none}
  .workspace-search input.pi-desk-ui-control {font-size:1rem}
  .workspace-row .workspace-icon, .workspace-facts .workspace-icon, .workspace-address .workspace-icon {width:2rem; min-height:2rem}
  .workspace-context-menu .pi-desk-ui-context-menu-item {min-height:2.25rem}
}
@media (prefers-reduced-motion:reduce) {.workspace-row {transition:none}}
`
