export const TIBO_STYLES = `
.tibo-page{container-type:inline-size;min-width:0;padding:1rem;font-size:.875rem;line-height:1.5;font-variant-numeric:tabular-nums}
.tibo-page,.tibo-post{overflow-wrap:anywhere}
.tibo-page :is(h2,h3,h4,p),.tibo-post p{margin:0}
.tibo-page a,.tibo-post a{text-underline-offset:.2em}
.tibo-page :is(a,button):focus-visible,.tibo-post a:focus-visible{outline:2px solid var(--ring);outline-offset:2px;border-radius:.375rem}
.tibo-page a:hover,.tibo-post a:hover,.tibo-source button:hover{color:var(--foreground);text-decoration:underline}
.tibo-feed,.tibo-post,.tibo-info,.tibo-basis,.tibo-config,.tibo-form,.tibo-model-field{display:grid;min-width:0;grid-template-columns:minmax(0,1fr);gap:1rem}
.tibo-bar,.tibo-inline,.tibo-filters,.tibo-toggle,.tibo-source button,.tibo-help{display:flex;min-width:0;align-items:center;gap:.5rem}
.tibo-bar{justify-content:space-between;flex-wrap:wrap}
.tibo-note{font-size:.75rem;line-height:1.5;font-weight:400;color:var(--muted-foreground)}
.tibo-page-title{font-size:1.125rem;line-height:1.4;font-weight:600}
.tibo-icon{flex:none;width:1rem;height:1rem}
.tibo-icon:is(.tibo-icon-external,.tibo-icon-source,.tibo-icon-down,.tibo-icon-quote,.tibo-icon-warning){width:.875rem;height:.875rem}
.tibo-icon-down{transition:transform .2s ease-out}
.tibo-page [aria-expanded=true] .tibo-icon-down{transform:rotate(180deg)}
.tibo-profile a{display:inline-flex;gap:.125rem;align-items:center;color:var(--muted-foreground);min-height:2rem}
.tibo-actions{gap:.25rem;flex-wrap:wrap;color:var(--muted-foreground)}
.tibo-actions .tibo-sync{gap:.375rem;font-size:.75rem;font-weight:400}
.tibo-sync .tibo-updated:before{content:'· ';}
.tibo-actions>.tibo-note{padding-right:.5rem}
.tibo-help{width:2rem;height:2rem;border-radius:.375rem;justify-content:center}
.tibo-help:hover{background:var(--accent)}
.tibo-failure{color:var(--destructive);gap:.375rem}
.tibo-error{padding-left:.75rem;border-left:2px solid var(--destructive)}
.tibo-error .tibo-note{margin-top:.25rem}

.tibo-forecast{border:1px solid color-mix(in srgb,var(--foreground) 14%,transparent);background:color-mix(in srgb,var(--foreground) 4%,transparent);border-radius:.75rem;padding:.875rem 1.25rem 1rem}
.tibo-forecast h3{font-weight:600;font-size:.875rem;flex-wrap:wrap}
.tibo-forecast .tibo-icon-clock{width:1.125rem;height:1.125rem;color:var(--status-warning)}
.tibo-forecast .tibo-bar>.pi-desk-ui-button{margin-right:-.5rem}
.tibo-statement{margin:.375rem 0 .625rem;line-height:1.5;max-width:48rem;text-wrap:balance}
.tibo-statement strong{font-size:1.25rem;font-weight:600}
.tibo-statement .tibo-note{margin-left:.625rem;display:inline-block}
.tibo-source{flex-wrap:wrap;row-gap:.125rem}
.tibo-source button{gap:.125rem;min-height:1.5rem;padding:0;border:0;background:none;color:var(--foreground);font:inherit;cursor:pointer;text-underline-offset:.2em}
.tibo-basis,.tibo-reason,.tibo-time{border-top:1px solid color-mix(in srgb,var(--foreground) 12%,transparent);padding-top:.75rem;margin-top:.25rem}
.tibo-basis{gap:.5rem;margin-top:.75rem}
.tibo-reference{color:var(--muted-foreground)}
.tibo-time p+p,.tibo-reason p{margin-top:.25rem}

.tibo-feed-head{margin:.5rem 0 .875rem}
.tibo-feed-head h3{font-size:1rem;font-weight:600}
.tibo-filters{background:var(--muted);border-radius:.5rem;padding:.125rem;gap:.125rem}
.tibo-filters .pi-desk-ui-button{padding-inline:.875rem}
.tibo-filters button[aria-pressed=true]{background:color-mix(in srgb,var(--foreground) 10%,var(--popover));box-shadow:0 1px 3px #0002}
.tibo-date{display:flex;gap:.75rem;align-items:center;font-size:.75rem;line-height:2;color:var(--muted-foreground);font-weight:400}
.tibo-date:after{content:'';height:1px;background:color-mix(in srgb,var(--foreground) 12%,transparent);flex:1}
.tibo-item+.tibo-item .tibo-date{margin-top:1rem}
.tibo-row{--clock:3.375rem;--gap:1.25rem;position:relative}
.tibo-connected:before{content:'';position:absolute;pointer-events:none;top:2.375rem;bottom:-.875rem;left:var(--clock);width:1px;background:color-mix(in srgb,var(--foreground) 16%,transparent)}
.tibo-summary{display:grid;grid-template-columns:var(--clock) minmax(0,1fr) auto;align-items:start;position:relative;width:100%;padding:.875rem .5rem .875rem 0;background:transparent;border:0;border-radius:.5rem;font:inherit;color:inherit;text-align:left;cursor:pointer;transition:background-color .15s ease-out}
.tibo-summary:hover{background:color-mix(in srgb,var(--foreground) 5%,transparent)}
.tibo-summary:active{background:color-mix(in srgb,var(--foreground) 10%,transparent)}
.tibo-summary time{color:var(--muted-foreground);font-size:.8125rem;line-height:1.5rem}
.tibo-summary time:after{content:'';position:absolute;left:calc(var(--clock) + .5px);top:1.625rem;transform:translate(-50%,-50%);width:.4375rem;height:.4375rem;background:color-mix(in srgb,var(--foreground) 48%,transparent);border-radius:50%}
.tibo-summary:has(.tibo-tag) time:after{background:var(--status-warning);width:.5rem;height:.5rem;outline:1px solid color-mix(in srgb,var(--status-warning) 48%,transparent);outline-offset:.25rem}
.tibo-text{min-width:0;padding:0 .75rem 0 var(--gap)}
.tibo-message{display:block;max-width:48rem;line-height:1.5rem;white-space:pre-wrap;overflow-wrap:anywhere}
.tibo-summary[aria-expanded=false] .tibo-message{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.tibo-summary>.tibo-icon-down{color:var(--muted-foreground);margin-top:.3125rem}
.tibo-tag.pi-desk-ui-badge{margin-right:.5rem;vertical-align:.0625rem;background:color-mix(in srgb,var(--status-warning) 10%,transparent)}
.tibo-tag.tibo-possible{background:transparent;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--status-warning) 42%,transparent)}
.tibo-quote-preview{gap:.375rem;align-items:flex-start;margin-top:.375rem;line-height:1.625;color:var(--muted-foreground)}
.tibo-quote-preview svg{margin-top:.25rem}
.tibo-summary[aria-expanded=false] .tibo-quote-preview span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tibo-detail{margin-left:calc(var(--clock) + var(--gap));padding:0 1.75rem 1rem 0}
.tibo-info{background:var(--muted);border-radius:.5rem;padding:.875rem 1rem;gap:.5rem;line-height:1.625;font-size:.875rem}
.tibo-info p,.tibo-copy{white-space:pre-wrap;max-width:48rem}
.tibo-info a{text-decoration:underline}
.tibo-info blockquote,.tibo-post>blockquote{margin:0;border-left:2px solid var(--border);padding-left:.75rem;color:var(--muted-foreground)}
.tibo-info blockquote .tibo-note{display:block}
.tibo-info+.pi-desk-ui-alert{margin-top:.5rem}
.tibo-copy{font-size:1rem;line-height:1.8}
.tibo-feed .tibo-more{display:flex;margin:1rem auto}
.tibo-feed .tibo-empty{padding:1.5rem 0;text-align:center;color:var(--muted-foreground)}

.tibo-config{max-width:40rem;margin-inline:auto;gap:1.5rem}
.tibo-form{gap:1.5rem}
.tibo-form>p.tibo-note{font-size:.875rem}
.tibo-model-field{gap:.5rem}
.tibo-form-actions{padding-top:1rem;border-top:1px solid var(--border)}
.tibo-toggle{min-height:2rem;cursor:pointer;width:fit-content}
.tibo-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}
@container(max-width:38rem){
  .tibo-profile a{font-size:.75rem}
  .tibo-config-button span,.tibo-actions .tibo-updated{display:none}
  .tibo-actions{gap:0}
  .tibo-forecast{padding:.625rem .875rem .875rem}
  .tibo-statement strong{font-size:1.125rem}
  .tibo-row{--clock:2.875rem;--gap:1rem}
  .tibo-summary,.tibo-detail{padding-right:0}
  .tibo-text{padding-right:.5rem}
  .tibo-filters .pi-desk-ui-button{padding-inline:.625rem}
}
@container(max-width:30rem){
  .tibo-fields{grid-template-columns:minmax(0,1fr)}
  .tibo-message{text-wrap:balance}
  .tibo-forecast h3,.tibo-forecast .tibo-bar>.pi-desk-ui-button{gap:.375rem}
}
@container(max-width:21rem){
  .tibo-profile a,.tibo-forecast .tibo-bar button span{display:none}
  .tibo-forecast .tibo-bar{flex-wrap:nowrap}
  .tibo-forecast .tibo-bar button{flex:none}
}
@media(prefers-reduced-motion:reduce){.tibo-summary,.tibo-icon-down{transition:none}}
`
