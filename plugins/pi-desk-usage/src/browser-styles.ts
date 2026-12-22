export const usageStyles = /* css */ `
.usage-root,.usage-source-menu {--usage-ink:light-dark(#217368,#91cec4)}
.usage-root {
  --usage-faint:color-mix(in srgb,var(--foreground) 5%,transparent);
  --usage-pad:1.25rem;
  --usage-axis:3.75rem;
  display:flex;flex-direction:column;min-height:0;height:100%;overflow:hidden;
  background:var(--background);color:var(--foreground);font-variant-numeric:tabular-nums;
}
.usage-app {width:min(70rem,calc(100dvw - 2rem));height:min(53.75rem,calc(100dvh - 7rem))}
.usage-root small,.usage-root time,.usage-root .usage-columns,.usage-track {font-size:.75rem;line-height:1.5;color:var(--muted-foreground)}
.usage-root strong {font-weight:600}
.usage-root button:focus-visible {outline:2px solid var(--ring);outline-offset:-2px}
.usage-root button:not(:disabled) {cursor:pointer}
.usage-root button {transition:background-color .15s ease-out,color .15s ease-out}
.usage-inline,.usage-between,.usage-tabs,.usage-switch {display:flex;gap:.5rem;min-width:0;flex-wrap:wrap;align-items:center}
.usage-between {justify-content:space-between}
.usage-toolbar {padding:.65rem var(--usage-pad);border-bottom:1px solid var(--border);flex-shrink:0}
.usage-tools a {color:var(--muted-foreground);min-height:1.75rem;display:inline-flex;align-items:center;font-size:.8125rem;text-decoration:underline;text-underline-offset:.2em}
.usage-body {flex:1;min-height:0}
.usage-root .usage-content {display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:1rem;padding:1rem var(--usage-pad)}
.usage-switch {background:var(--muted);border-radius:.5rem;gap:.125rem;padding:.125rem}
.usage-root .usage-switch button {font-size:.875rem;min-height:1.75rem;border-radius:.375rem;padding:.2rem .6rem}
.usage-root .usage-switch button[aria-pressed=true] {background:var(--accent);color:var(--accent-foreground)}
.usage-app .usage-toolbar .usage-switch button[aria-pressed=true] {background:var(--primary);color:var(--primary-foreground)}
.usage-tabs {gap:1.15rem}
.usage-root .usage-tabs button {border:0;border-bottom:2px solid transparent;background:none;border-radius:0;padding:.25rem 0;min-height:2rem;font-size:.875rem;color:var(--muted-foreground)}
.usage-root .usage-tabs button:hover,.usage-root .usage-tabs button[aria-pressed=true] {background:none;color:var(--foreground)}
.usage-root .usage-tabs button[aria-pressed=true] {font-weight:600;border-color:currentColor}
.usage-picker {width:min(100%,15rem);position:relative}
.usage-picker>label,.usage-hidden {position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.usage-filter button {max-width:100%;overflow-wrap:anywhere;white-space:normal;text-align:left}
.usage-metrics {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.8rem}
.usage-metrics>* {display:grid;min-width:0;gap:.25rem;text-align:left;color:var(--muted-foreground);font-size:.75rem;overflow-wrap:anywhere}
.usage-metrics button {padding:.5rem .75rem;border-radius:.4rem .4rem 0 0;border-bottom:2px solid var(--border)}
.usage-metrics button:hover,.usage-metrics button[aria-pressed=true] {background:var(--usage-faint);color:var(--foreground)}
.usage-metrics button[aria-pressed=true] {border-color:var(--usage-ink)}
.usage-metrics strong {font-size:1.375rem;line-height:1.4;letter-spacing:-.025em;color:var(--foreground)}
.usage-more {display:grid;justify-items:center;gap:.5rem;padding:1rem 0}
.usage-chart-section {display:grid;grid-template-columns:minmax(0,1fr);gap:1rem;min-width:0}
.usage-chart {display:grid;grid-template-columns:minmax(var(--usage-axis),max-content) minmax(0,1fr);font-size:.75rem;line-height:1.5;color:var(--muted-foreground);margin:.15rem 0 .5rem}
.usage-chart[data-week=true] {margin:1.7rem 0 1.9rem}
.usage-scale {display:flex;flex-direction:column;justify-content:space-between;text-align:right;padding-right:.6rem;white-space:nowrap;margin:-.5rem 0}
.usage-plot {position:relative;display:flex;height:9rem;box-shadow:inset 0 -1px var(--border),inset 0 1px var(--border);background:linear-gradient(transparent calc(50% - .5px),var(--border) 50%,transparent calc(50% + .5px))}
.usage-plot button {display:flex;flex-basis:0;justify-content:center;align-items:flex-end;min-width:0;position:relative;border-radius:3px;padding:0}
.usage-root .usage-plot button:hover,.usage-root .usage-plot button[aria-pressed=true] {background:color-mix(in srgb,var(--usage-ink) 14%,transparent)}
.usage-bar,.usage-dot {display:block;background:var(--usage-ink);pointer-events:none}
.usage-bar {width:min(64%,2.75rem);min-height:2px;border-radius:2px 2px 0 0}
.usage-dot {position:absolute;width:min(.5rem,100%);height:.5rem;transform:translateY(50%);border-radius:100%}
.usage-plot[data-filtered=true] button[aria-pressed=false] i {opacity:.46}
.usage-week-date,.usage-week-value {position:absolute;white-space:nowrap;color:var(--foreground)}
.usage-week-date {top:calc(100% + .4rem);color:var(--muted-foreground)}
.usage-week-value {bottom:calc(100% + .35rem)}
.usage-axis {grid-column:2;display:flex;justify-content:space-between;padding-top:.45rem}
.usage-tooltip {pointer-events:none;position:absolute;max-width:100%;z-index:2;bottom:1rem;transform:translateX(-50%);padding:.45rem .65rem;background:var(--popover);color:var(--popover-foreground);border-radius:.5rem;border:1px solid var(--border);box-shadow:0 4px 12px #0002}
.usage-plot-empty {position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);padding:.25rem .5rem;pointer-events:none;background:var(--background);white-space:nowrap}
.usage-month,.usage-days {display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:.35rem}
.usage-days {grid-template-columns:repeat(auto-fit,minmax(10rem,1fr))}
.usage-month small {text-align:center}
.usage-month button,.usage-days button {min-width:0;display:flex;align-items:center;justify-content:space-between;padding:.45rem .65rem;background:var(--usage-faint);border-radius:.375rem;min-height:2.75rem;gap:.25rem;font-size:.8125rem}
.usage-days button {min-height:2.25rem}
.usage-root .usage-month button:disabled {color:var(--muted-foreground);background:transparent;opacity:.65}
.usage-month button:hover:not(:disabled),.usage-days button:hover {box-shadow:inset 0 0 0 1px var(--ring)}
.usage-root :is(.usage-month,.usage-days) button[aria-pressed=true] {box-shadow:inset 0 0 0 2px var(--usage-ink)}
.usage-row,.usage-agent {width:100%;display:grid;grid-template-columns:minmax(0,2.6fr) repeat(4,minmax(0,1fr));align-items:center;gap:.75rem;border-top:1px solid var(--border);text-align:right;padding:.55rem .4rem;min-height:3rem;font-size:.875rem;line-height:1.5;overflow-wrap:anywhere}
.usage-row>:first-child,.usage-agent>:first-child {text-align:left}
.usage-name {display:flex;align-items:center;gap:.5rem;min-width:0;font-weight:500}
.usage-name>span[aria-hidden] {color:var(--muted-foreground);flex:none}
.usage-columns {min-height:2rem;padding-block:.3rem;margin-top:.55rem}
.usage-root button.usage-row:hover,.usage-root button.usage-agent:hover,.usage-row[aria-expanded=true],.usage-expand {background:var(--usage-faint)}
.usage-expand {padding:0 0 .5rem;overflow-wrap:anywhere}
.usage-expand>.usage-inline {padding:.25rem 1.5rem .65rem;font-size:.75rem;color:var(--muted-foreground)}
.usage-expand .usage-row {min-height:2.25rem;padding-block:.4rem}
.usage-expand .usage-name {padding-left:1.1rem;font-weight:400}
.usage-root .usage-compact {display:none}
.usage-analysis .usage-content {gap:.8rem}
.usage-session-head strong {min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.usage-analysis .usage-metrics {padding-bottom:.75rem;border-bottom:1px solid var(--border)}
.usage-analysis .usage-metrics strong {font-size:1.25rem}
.usage-analysis .usage-plot {height:7.5rem}
.usage-analysis .usage-chart {margin-bottom:0}
.usage-source-label {display:block;max-width:12rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.usage-source-menu {width:min(21rem,calc(100dvw - 2rem))}
.usage-source-popover {max-height:min(40dvh,18rem);padding:.45rem;font-size:.875rem}
.usage-source-popover label {display:flex;align-items:center;gap:.5rem;overflow-wrap:anywhere;cursor:pointer;padding:.3rem;min-height:2rem}
.usage-source-popover i {width:.5rem;height:.5rem;border-radius:100%;flex:none}
.usage-analysis .usage-chart {grid-template-columns:var(--usage-axis) minmax(0,1fr)}
.usage-track {display:grid;grid-template-columns:var(--usage-axis) minmax(0,1fr);align-items:center;min-height:1.3rem}
.usage-track svg {width:100%;height:3.6rem;display:block}
.usage-lane {height:.7rem;position:relative;overflow:hidden;background:var(--usage-faint);border-radius:.15rem}
.usage-lane i {position:absolute;top:0;bottom:0;min-width:2px;background:currentColor;opacity:.38}
.usage-lane i[data-tool=true] {opacity:1}
.usage-marker-notes {padding-left:var(--usage-axis);margin-top:.35rem}
.usage-detail {border-top:1px solid var(--border);padding-top:.75rem}
.usage-detail>div {min-width:0;overflow-wrap:anywhere}
.usage-agent {grid-template-columns:minmax(0,2fr) .7fr .5fr 1fr 1fr;min-height:4.25rem}
.usage-agent.usage-columns {min-height:2rem}
.usage-agent small,.usage-event small,.usage-split {display:block}
.usage-share {display:block;height:4px;background:var(--border);border-radius:4px;overflow:hidden;margin:.3rem 0}
.usage-share i {display:block;background:var(--usage-ink);height:100%}
.usage-split {padding-top:1rem;border-top:1px solid var(--border)}
.usage-event-day {display:block;padding:.85rem 0 .35rem}
.usage-event {display:grid;grid-template-columns:3rem minmax(0,1.3fr) minmax(0,1fr) minmax(5rem,auto);gap:.8rem;align-items:baseline;padding:.65rem 0;min-height:2.5rem;border-top:1px solid var(--border);overflow-wrap:anywhere}
.usage-event>span:nth-child(3) {color:var(--muted-foreground)}
.usage-event>span:last-child {font-weight:500;text-align:right}
.usage-event [data-context=true] {color:light-dark(#81571a,#efd09b)}
@container (max-width:52rem){
  .usage-content,.usage-toolbar {--usage-pad:1rem}
  .usage-month button {flex-direction:column;justify-content:center;padding-inline:.25rem}
  .usage-metrics button {padding-inline:.4rem}
  .usage-week-value {display:none}
  .usage-chart[data-week=true] {margin-top:.2rem}
}
@container (max-width:40rem){
  .usage-content {--usage-axis:4rem}
  .usage-toolbar {gap:.45rem}
  .usage-picker {width:min(100%,9.5rem)}
  .usage-root .usage-switch button {font-size:.8125rem;padding-inline:.42rem}
  .usage-metrics {grid-template-columns:repeat(2,minmax(0,1fr));gap:.25rem .75rem}
  .usage-metrics strong {font-size:1.125rem}
  .usage-analysis .usage-metrics>div {display:flex;align-items:baseline;justify-content:space-between;gap:.25rem;flex-wrap:wrap}
  .usage-analysis .usage-metrics strong {font-size:1rem}
  .usage-row,.usage-agent {grid-template-columns:minmax(0,1fr) auto;min-height:3.5rem;align-items:baseline;padding-inline:.15rem}
  .usage-columns,.usage-row>:not(:first-child,:last-child),.usage-agent>:not(:first-child,:last-child) {display:none}
  .usage-root .usage-compact {display:block;font-weight:400;margin-top:.15rem}
  .usage-agent>:last-child {min-width:4rem}
  .usage-event {grid-template-columns:2.6rem minmax(0,1fr) auto;gap:.2rem .65rem}
  .usage-event>span:nth-child(3) {grid-column:2/-1;grid-row:2;font-size:.75rem}
  .usage-event>span:last-child {grid-row:1;grid-column:3}
  .usage-month button {min-height:2.5rem;position:relative;gap:.25rem}
  .usage-month i {width:.32rem;height:.32rem;border-radius:50%;background:var(--usage-ink);position:absolute;bottom:.2rem}
  .usage-month strong {display:none}
  .usage-days {grid-template-columns:1fr}
  .usage-week-date span {display:none}
  .usage-week-date::after {content:'日'}
  .usage-tabs {gap:.9rem}
  .usage-root .usage-content {gap:.8rem}
  .usage-plot {height:7.5rem}
}
@container (max-width:27rem){
  .usage-toolbar,.usage-content {--usage-pad:.875rem}
  .usage-toolbar .usage-switch {width:100%;justify-content:space-between}
  .usage-tools {margin-left:auto}
  .usage-month {gap:.2rem}
  .usage-session-head strong {flex-basis:100%;white-space:normal;overflow-wrap:anywhere}
}
`
