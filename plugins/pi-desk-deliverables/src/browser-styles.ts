export const styles = `
.deliverables {
  display:flex;
  height:100%;
  min-height:0;
  flex-direction:column;
  background:var(--pi-desk-plugin-background,var(--background));
}
.deliverables-body {min-height:0;flex:1;container-type:inline-size}
.deliverables-body-viewport {min-width:0;padding-bottom:.75rem}
.deliverables-group {min-width:0;padding:.375rem .5rem 0}
.deliverables-group + .deliverables-group {margin-top:.625rem;border-top:1px solid var(--border)}
.deliverables-heading,.deliverables-row {display:flex;min-width:0;align-items:center}
.deliverables-heading button {
  flex:1;justify-content:flex-start;min-height:2.5rem;gap:.375rem;
  padding:.25rem .5rem;font-weight:600;color:inherit;
}
.deliverables-heading button span {color:var(--muted-foreground);font-size:.75rem;font-weight:400;font-variant-numeric:tabular-nums}
.deliverables-heading button svg {width:.875rem;height:.875rem;color:var(--muted-foreground)}
.deliverables-heading button[aria-expanded=false] svg {transform:rotate(-90deg)}
.deliverables-row {border-radius:.5rem;gap:.125rem}
.deliverables-row:is(:hover,:focus-within,[data-popup-open]) {background:var(--muted)}
.deliverables-row .deliverables-item {
  flex:1;min-width:0;min-height:3.875rem;gap:.75rem;justify-content:flex-start;
  padding:.625rem 0 .625rem .5rem;color:inherit;border:0;white-space:normal;text-align:left;
}
.deliverables-row .deliverables-item:hover {background:transparent}
.deliverables .deliverables-action {
  display:grid;place-items:center;flex:none;width:2rem;height:2rem;
  border-radius:.4rem;padding:0;color:var(--muted-foreground);
}
.deliverables .deliverables-action:is(:hover,[aria-expanded=true]) {background:var(--accent);color:var(--foreground)}
.deliverables .deliverables-action:focus-visible {outline:2px solid var(--ring);outline-offset:-2px}
.deliverables-action svg,.deliverables-menu svg {width:1rem;height:1rem;flex:none}
.deliverables-copy {display:grid;min-width:0;grid-template-columns:minmax(0,1fr);gap:.2rem}
.deliverables-name {font-weight:600;overflow-wrap:anywhere;text-wrap:pretty}
.deliverables-filename {display:flex;white-space:nowrap;font-size:.75rem;font-weight:400;color:var(--muted-foreground)}
.deliverables-filename span:first-child {overflow:hidden;text-overflow:ellipsis}
.deliverables-filename span:last-child {flex:none;max-width:100%;white-space:normal;overflow-wrap:anywhere}
.deliverables-art {display:grid;place-items:center;flex:none;width:2.625rem;height:2.625rem}
.deliverables-art > svg {width:100%;height:auto}
.deliverables-thumb {display:grid;place-items:center;position:relative;width:100%;height:2.125rem;border-radius:.375rem;background:var(--muted);color:var(--muted-foreground)}
.deliverables-thumb svg {width:1.375rem;height:1.375rem}
.deliverables-thumb:has(img:not([hidden])) svg {visibility:hidden}
.deliverables-thumb img {position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;object-fit:cover;box-shadow:0 0 0 1px #8883}
.deliverables-menu {width:min(17rem,calc(100vw - 1rem));max-width:var(--available-width)}
.deliverables-address {margin-bottom:.25rem;padding:.5rem;border-bottom:1px solid var(--border);overflow-wrap:anywhere;font-size:.875rem;user-select:text}
.deliverables-address div {margin-top:.25rem;color:var(--muted-foreground);font-size:.75rem;word-break:keep-all}
.deliverables-batch + .deliverables-batch {margin-top:.5rem;padding-top:.5rem;border-top:1px solid var(--border)}
.deliverables .deliverables-more {display:flex;margin:.75rem auto 0}
.deliverables-notice {display:grid;gap:.75rem;margin:.75rem;overflow-wrap:anywhere}
.deliverables-notice-title {font-weight:600;color:var(--pi-desk-plugin-foreground,var(--foreground))}
.deliverables-notice p {margin:0}
@container (width < 16rem) {
  .deliverables-group {padding-inline:.25rem}
  .deliverables-row .deliverables-item {gap:.5rem}
  .deliverables-art {width:2.25rem}
  .deliverables-thumb {height:1.95rem}
}
@media(prefers-reduced-motion:no-preference) {
  .deliverables-heading button svg {transition:transform 150ms ease-out}
  .deliverables-row {transition:background-color 150ms ease-out}
}
`
