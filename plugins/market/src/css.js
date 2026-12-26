    const CSS = `
.mkd{--mkd-up:var(--dsw-alias-state-success-primary);--mkd-dn:var(--dsw-alias-state-error-primary)}
.mkd[data-colors="down"]{--mkd-up:var(--dsw-alias-state-error-primary);--mkd-dn:var(--dsw-alias-state-success-primary)}
.mkd-num{font-variant-numeric:tabular-nums}
.mkd-up{color:var(--mkd-up)}.mkd-dn{color:var(--mkd-dn)}
.mkd-mu{color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:20px}
.mkd-err{color:var(--dsw-alias-label-secondary);display:flex;align-items:center;justify-content:center}
.mkd-stale{margin:-8px 0 14px}.mkd-none{margin:16px 0}.mkd-foot{margin:28px 0 0;font-size:12px}
.mkd-colors{display:inline-flex;align-items:center;gap:5px;height:32px;padding:0 8px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:12.5px;cursor:pointer}
.mkd-colors:hover{background:var(--lp-glass-soft)}
.mkd-colors i{border:4px solid transparent}
.mkd-colors .is-u{border-bottom:7px solid var(--mkd-up);border-top:0}.mkd-colors .is-d{border-top:7px solid var(--mkd-dn);border-bottom:0;margin-right:2px}
`;
