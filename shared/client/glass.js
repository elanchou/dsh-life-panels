    /* ===== life-panels surfaces (shared/client/glass.js) =====
     * The panels sit on DSH's own page colour and stay neutral: in the light theme base, layer-1 and layer-2 are all
     * white and the brand colour is near black, so tinted glass and brand gradients only turn into grey smudges there.
     * Colour is left to the content (covers, logos, thumbnails, price moves, live/late states).
     * GLASS: an outlined surface, for the few things that really are a box. GLASS_SOFT: a quiet fill for hovers, fields
     * and tracks, mixed from the text colour so it shows in both themes. GLASS_BLUR: only for bars content scrolls under.
     * The names and --lp-glass* variables are kept because every panel, including the settings ones, is written on them.
     */
    const GLASS = 'background:var(--lp-glass);border:1px solid var(--lp-glass-edge)';
    const GLASS_BLUR = '-webkit-backdrop-filter:var(--lp-glass-blur);backdrop-filter:var(--lp-glass-blur)';
    const GLASS_HOVER = 'border-color:' + 'color-mix(in srgb,var(--dsw-alias-label-primary) 24%,transparent)';
    const GLASS_SOFT = 'background:var(--lp-glass-soft)';
    const GLASS_VARS = [
      '--lp-glass:var(--dsw-alias-bg-layer-1)',
      '--lp-glass-strong:var(--dsw-alias-bg-layer-1)',
      '--lp-glass-soft:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent)',
      '--lp-glass-edge:color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent)',
      '--lp-glass-hi:transparent',
      '--lp-glass-blur:blur(18px)',
    ].join(';');
    const GLASS_ROOT = GLASS_VARS + ';background:var(--dsw-alias-bg-base)';
    /** Fallback rules for a panel root selector. */
    const glassFallback = (root) => ['@media (prefers-reduced-transparency:reduce){' + root + '{--lp-glass-blur:none}}'];
    /* ===== end surfaces ===== */
