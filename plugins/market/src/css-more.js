    const CSS2 = `
.mkd-hero{position:relative;height:clamp(460px,68vh,680px);overflow:hidden;touch-action:none;user-select:none;container-type:inline-size}
.mkd-hero{--mkd-lw:clamp(230px,27%,310px)}
.mkd-hero-globe{position:absolute;top:0;bottom:0;right:0;left:calc(var(--mkd-lw) + 32px)}
.mkd-hero-hint{position:absolute;left:calc(var(--mkd-lw) + 32px);right:0;bottom:10px;text-align:center;pointer-events:none;color:var(--dsw-alias-label-secondary);font-size:12px;z-index:1}
.mkd-side{position:absolute;top:0;bottom:0;left:0;width:var(--mkd-lw);z-index:1;display:flex;flex-direction:column}
.mkd-side-h{margin:0 0 12px;display:grid;gap:8px}
.mkd-side-h b{font-size:13px;font-weight:600}
.mkd-split{display:flex;height:4px;border-radius:2px;overflow:hidden;gap:2px;background:var(--lp-glass-soft)}
.mkd-split i{display:block;height:100%;transition:width .4s}
.mkd-split i:first-child{background:var(--mkd-up)}.mkd-split i:last-child{background:var(--mkd-dn)}
.mkd-split-l{display:flex;justify-content:space-between;font-size:12px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.mkd-side-rows{display:grid;gap:2px;flex:1;min-height:0;overflow:auto;align-content:start;padding-right:2px;scrollbar-width:thin}
.mkd-row-t{min-width:0}
.mkd-row-t span{display:block;font-size:13px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mkd-row-t em{display:block;font-style:normal;font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.mkd-pill{font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;padding:2px 8px;border-radius:999px;background:color-mix(in srgb,var(--mkd-c) 16%,transparent);color:var(--mkd-c)}
.mkd-pill.mkd-up{--mkd-c:var(--mkd-up)}.mkd-pill.mkd-dn{--mkd-c:var(--mkd-dn)}
@container (max-width:680px){.mkd-side{display:none}.mkd-hero-globe,.mkd-hero-hint{left:0}}
.mkd-hero.is-flat{height:auto}.mkd-hero.is-flat .mkd-side{position:static;display:flex;width:auto}.mkd-hero.is-flat .mkd-hero-globe{position:static}
.mkd-gl-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.mkd-gl-layer{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.mkd-gl{position:absolute;left:0;top:0;display:flex;gap:6px;align-items:baseline;white-space:nowrap;font-size:11px;line-height:16px;padding:1px 7px;border-radius:5px;background:color-mix(in srgb,var(--dsw-alias-bg-base) 78%,transparent);border:1px solid transparent;opacity:0;will-change:transform,opacity}
.mkd-gl span{color:var(--dsw-alias-label-secondary)}
.mkd-gl b{font-weight:600;font-variant-numeric:tabular-nums}
.mkd-gl[data-active="1"]{border-color:var(--dsw-alias-border-l1);font-size:12px}
.mkd-gl[data-active="1"] span{color:var(--dsw-alias-label-primary)}
.mkd-ex{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;padding:7px 10px 7px 8px;border:0;border-radius:8px;background:none;color:inherit;text-align:left;cursor:pointer}
.mkd-ex:hover,.mkd-ex[aria-pressed="true"]{background:var(--lp-glass-soft)}
.mkd-cols{display:grid;grid-template-columns:320px minmax(0,1fr);gap:44px;align-items:start}
.mkd-lists{min-width:0}.mkd-lists .lp-tabs{display:flex;margin:10px 0 8px}.mkd-lists .lp-tab{flex:1;justify-content:center;padding:0 4px}
.mkd-find{position:relative}.mkd-find .lp-field{display:flex;height:36px}.mkd-find input{flex:1;font-size:13px}
.mkd-hits{list-style:none;margin:6px 0 14px;padding:4px 0;max-height:320px;overflow:auto;border-bottom:1px solid var(--lp-glass-edge)}
.mkd-hits li{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;font-size:13.5px}
.mkd-addErr{margin:6px 0;color:var(--dsw-alias-state-error-primary);font-size:12.5px}
.mkd-rows{list-style:none;margin:0 -10px;padding:0}
.mkd-row{width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 10px;border:0;border-radius:8px;background:none;color:inherit;text-align:left;cursor:pointer}
.mkd-row:hover{background:var(--lp-glass-soft)}.mkd-row[aria-pressed="true"]{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent)}
.mkd-row .mkd-row-t span{font-size:14px;line-height:20px;font-weight:500}.mkd-row .mkd-row-t em{font-size:12px;line-height:17px}.mkd-row .mkd-row-t em.mkd-up{color:var(--mkd-up)}.mkd-row .mkd-row-t em.mkd-dn{color:var(--mkd-dn)}
.mkd-row-p{flex:none;text-align:right}.mkd-row-p span{display:block;font-size:14px;line-height:20px}.mkd-row-p b{font-size:12.5px;line-height:17px;font-weight:550}
.mkd-main{min-width:0}
.mkd-dh{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap}
.mkd-name{display:flex;align-items:baseline;gap:8px;margin:0;font-size:15px;line-height:22px;font-weight:600}.mkd-name .mkd-mu{font-weight:400}
.mkd-price{display:flex;align-items:baseline;gap:10px;font-size:32px;line-height:42px;font-weight:600;letter-spacing:-.02em}.mkd-price small{font-size:13px;font-weight:400;letter-spacing:0;color:var(--dsw-alias-label-secondary);margin-left:-4px}.mkd-price>span{font-size:16px;letter-spacing:0}
.mkd-pnl{display:flex;gap:18px;flex-wrap:wrap;margin-top:4px;font-size:13px;color:var(--dsw-alias-label-secondary)}
.mkd-pos{display:grid;grid-template-columns:1fr 1fr 2fr auto;gap:10px;align-items:end;margin-top:12px}.mkd-pos label{display:grid;gap:4px;font-size:12.5px;color:var(--dsw-alias-label-secondary)}
.mkd-chart{position:relative;height:320px;margin:14px 0 12px}.mkd-chart svg{width:100%;height:100%;display:block}
.mkd-tip{position:absolute;top:0;pointer-events:none;font-size:12.5px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);padding:0 6px}
.mkd-under{display:flex;align-items:center;justify-content:space-between;gap:12px 24px;flex-wrap:wrap}
.mkd-stats{display:flex;gap:8px 22px;flex-wrap:wrap;margin:0}.mkd-stats div{display:flex;align-items:baseline;gap:6px}.mkd-stats dt{font-size:12.5px;color:var(--dsw-alias-label-secondary)}.mkd-stats dd{margin:0;font-size:13px}
.mkd-newsbox{margin-top:34px}
.mkd-news{list-style:none;margin:0;padding:0}.mkd-news li{padding:10px 0;border-top:1px solid var(--lp-glass-edge)}.mkd-news li:first-child{border-top:0}
.mkd-news a{color:inherit;text-decoration:none;font-size:14px;line-height:21px}.mkd-news a:hover{text-decoration:underline;text-underline-offset:3px}
.mkd-meta{display:flex;gap:10px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
.mkd-noglobe{padding:0 0 12px;margin:0}
@media(max-width:900px){.mkd-lists .mkd-rows{max-height:252px;overflow:auto;scrollbar-width:thin}.mkd-cols{grid-template-columns:minmax(0,1fr);gap:26px}.mkd-pos{grid-template-columns:1fr 1fr}.mkd-price{font-size:26px;line-height:34px}.mkd-chart{height:240px}}
`;
