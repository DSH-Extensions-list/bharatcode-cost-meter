    function renderSidebarFooter(state, wide, api, preview = false, provider, examples = preview, bare = false, session, filterGateways, mobileLayout) {
      const config = peakConfigForState(state)
      const t = makeT(resolveLocale(config))
      const showBalance = (config.balance?.display === 'sidebar' || config.balance?.display === 'both')
        && config.hideOfficialBalance !== true && officialBalanceVisible(state, provider, examples)
      // 多配置形态(v1.7.0,issue #79):可见性逐条判定(可见条目集由
      // visibleCustomEntries 统一给出;组件内部逐条按快照状态渲染)。
      const visibleCustom = visibleCustomEntries(state, config)
      const showCustomBalance = visibleCustom.length > 0
      const showBalanceBar = showBalance && config.balance?.showProgressBar === true && state.balance?.status === 'ok'
      const showCustomBalanceBar = showCustomBalance && config.balance?.showProgressBar === true
      const goMainKey = config.goQuota?.main === 'weekly' || config.goQuota?.main === 'monthly' ? config.goQuota.main : 'rolling'
      const goOk = (config.goQuota?.enabled !== false)
        && (config.goQuota?.display === 'sidebar' || config.goQuota?.display === 'both')
        && state.goQuota?.status === 'ok' && state.goQuota?.[goMainKey] !== null
      // Coding Plan 按启用与显示位置展示；尚未查询或失败时保留原因和重试入口。
      // MiniMax 沿用专用 5h/7d 卡片(issue #57 起与通用卡片同为「已用」方向),其余厂商走通用 CodingPlanBox。
      const sidebarPlanIds = CODING_PLAN_ROWS
        .map(r => r.id)
        .filter(id => {
          const entry = config.codingPlans?.[id]
          if (entry?.enabled !== true) return false
          if (entry.display !== 'sidebar' && entry.display !== 'both') return false
          return entry.sidebarAfterSuccess !== true || state.codingPlans?.[id]?.status === 'ok' || state.codingPlans?.[id]?.accountQuotas?.length > 0
        })
      const plansOn = sidebarPlanIds.length > 0 || Boolean(state.goQuota?.accountQuotas?.length && ['sidebar', 'both'].includes(config.goQuota?.display))
      // 网关额度侧边栏卡片(issue #96):按来源 display 门控,卡片本体见 GatewayQuotaBox。
      const gatewayNodes = gatewaySidebarCards(state, config, wide, api, session)
      // 启用后始终保留卡片,避免未登录/接口失败时没有提示和手动重试入口。
      const codexOn = config.codexQuotaSidebar !== false && (config.codexQuotaEnabled === true || state.codexCompat?.enabled === true)
      const budgetOn = (config.budget ?? {}).enabled === true && config.hideBudget !== true
      const showToday = config.sidebar !== false && config.hideTodayCost !== true
      const peakOn = peakView(config, Date.now()) !== null
      const modelsOn = config.sidebarModels?.enabled === true
      if (!config.localSavings?.enabled && !modelsOn && !showBalance && !showCustomBalance && !goOk && !plansOn && !codexOn && !budgetOn && !showToday && !peakOn && gatewayNodes.length === 0) return null
      // 紧凑模式(侧边栏进度条样式):宽栏下各额度卡内部的时间段进度行排两列
      // (CSS 于 .cm-footer-stack.compact 生效);卡片本身与收起(rail)态维持原样。
      const simple = config.sidebarSimple === true
      const compactWide = !simple && wide && config.sidebarStyle === 'compact'
      const nodes = []
      if (simple && wide && showToday && !config.sidebarTodayBalanceInline) nodes.push(el('div', { key: 'today', 'data-cm-display': 'today', className: 'cm-simple-summary' },
        el('span', null, t('today')), el('span', { className: 'cm-num' }, sidebarTodayValue(state.today, config, t))))
      if (showBalance && state.balanceAccounts?.length > 1) nodes.push(el(Fragment, { key: 'balance' }, ...state.balanceAccounts.map(row => el(BalanceRowContent, { key: row.id, accountId: 'official-' + row.id, label: row.label, state: { ...state, balance: row, reconcile: undefined }, wide, api }))))
      else if (showBalance && state.balance?.status === 'off' && state.balanceAccounts?.length === 1) nodes.push(el(BalanceRowContent, { key: 'balance', state: { ...state, balance: state.balanceAccounts[0], reconcile: undefined }, wide, api }))
      else if (showBalanceBar) nodes.push(el(BalanceBox, { key: 'balance', state, wide, api: api }))
      else if (showBalance) nodes.push(el(BalanceRowContent, { key: 'balance', state, wide, api: api }))
      if (showCustomBalanceBar) nodes.push(el(CustomBalanceBox, { key: 'customBalance', state, wide, api: api }))
      else if (showCustomBalance) nodes.push(el(CustomBalanceRowContent, { key: 'customBalance', state, wide, api: api }))
      const afterBalance = nodes.length
      if (plansOn) nodes.push(...sidebarPlanIds.map(id => state.codingPlans?.[id]?.accountQuotas?.length
        ? el(Fragment, { key: 'plan:' + id }, ...[state.codingPlans[id], ...state.codingPlans[id].accountQuotas]
          .map(row => el(CodingPlanBox, { key: row.accountId ?? 'selected', account: row, id, state, wide, api })))
        : id === 'minimax'
        ? el(MiniMaxPlanBox, { key: 'plan:' + id, state, wide, api: api })
        : el(CodingPlanBox, { key: 'plan:' + id, id, state, wide, api: api })))
      nodes.push(...(filterGateways ? filterGateways(gatewayNodes) : gatewayNodes))
      if (codexOn) nodes.push(el(CodexPlanBox, { key: 'codex', state, wide, api, preview }))
      if (goOk || state.goQuota?.accountQuotas?.length && ['sidebar', 'both'].includes(config.goQuota?.display)) nodes.push(el(Fragment, { key: 'go' },
        el(GoQuotaBox, { state, wide }), ...(state.goQuota?.accountQuotas ?? []).map(row => el(CodingPlanBox, { key: row.accountId, account: row, id: 'go', state, wide, api }))))
      if (budgetOn) nodes.push(el(BudgetBoxContent, { key: 'budget', state, wide, summary: simple && wide }))
      if (showToday && (!(simple && wide) || config.sidebarTodayBalanceInline)) nodes.push(el(BudgetBoxContent, { key: 'today', state, wide, todayOnly: true }))
      // Each display target owns its visibility; hiding another card cannot hide it.
      if (peakOn) nodes.push(el(Fragment, { key: 'peak' }, wide ? peakNoticeEl(state, config.sidebarStyle === 'summary' && !config.sidebarSimple ? { ...config, peakProgressVariant: 'summary' } : config, t) : peakNoticeRailEl(state, config, t)))
      if (modelsOn) nodes.splice(config.sidebarModels.position === 'first' ? 0 : config.sidebarModels.position === 'afterBalance' ? afterBalance : nodes.length, 0,
        el(SidebarModelCosts, { key: 'models', state, wide, preview }))
      if (config.localSavings?.enabled) nodes.push(el(BillingStatistics, { key: 'localSavings', state, wide, load: loadLocalSavings, quiet: true }))
      const order = config.sidebarOrder?.length ? config.sidebarOrder : config.sidebarStyle === 'summary' && !simple ? ['today', 'balance', 'peak'] : []
      if (order.length) {
        const rank = node => { const index = order.indexOf(node.key); return index < 0 ? 999 : index }
        nodes.sort((a, b) => rank(a) - rank(b))
      }
      const showIcons = !simple && config.sidebarStyle === 'icons' && (wide || (!preview && (mobileLayout ?? isMobileSidebarLayout())))
      return el('div', { ref: api?.observeSidebarDocument, 'data-cm-follow-skin': config.followSkinTransparency ? '' : undefined, ...(!preview && !bare ? { 'data-cm-sidebar-card': '' } : {}), ...(simple ? { tabIndex: 0, role: 'region', 'aria-label': t('sidebarSimple') } : {}), className: 'cm-footer-stack' + (config.sidebarTodayBalanceInline ? ' same-line' : '') + (wide ? '' : ' rail') + (compactWide ? ' compact' : '') + (simple ? ' simple' : config.sidebarStyle === 'summary' && wide ? ' summary' : '') + (config.sidebarTextOnly ? ' text-only' : '') }, ...(showIcons ? [el(BillingStatistics, { load: loadSidebarIcons, state: { ...state, config }, preview, nodes, fallback: nodes })] : nodes))
    }
    function isMobileSidebarLayout(matches) {
      const pocket = typeof document !== 'undefined' ? document.body?.getAttribute?.('data-dsh-pocket-layout') : null
      if (pocket === 'desktop') return false
      if (pocket === 'mobile') return true
      return matches ?? (typeof window !== 'undefined' && window.matchMedia?.('(max-width:1023px), (pointer:coarse)')?.matches === true)
    }

    function useMobileSidebarLayout(matches) {
      const [mobile, setMobile] = useState(() => isMobileSidebarLayout(matches))
      useEffect(() => {
        const media = matches === undefined && typeof window !== 'undefined' ? window.matchMedia?.('(max-width:1023px), (pointer:coarse)') : null
        const update = () => setMobile(isMobileSidebarLayout(matches))
        if (media?.addEventListener) media.addEventListener('change', update)
        else media?.addListener?.(update)
        const MO = typeof MutationObserver === 'function' ? MutationObserver : null
        const observer = MO && typeof document !== 'undefined' && document.body ? new MO(update) : null
        observer?.observe(document.body, { attributes: true, attributeFilter: ['data-dsh-pocket-layout'] })
        update()
        return () => {
          if (media?.removeEventListener) media.removeEventListener('change', update)
          else media?.removeListener?.(update)
          observer?.disconnect()
        }
      }, [matches])
      return mobile
    }

    let savingsPage
    const loadLocalSavings = () => savingsPage ??= require.async('./client.local-savings.js')
      .then(module => module.mount({ formatMoneyUsd, formatTokens, resolveLocale, Tooltip }))
      .catch(error => { savingsPage = null; throw error })

    // 模型卡片只展示既有账本快照。展开偏好独立于额度区的临时展开状态。
    const MODEL_SIDEBAR_DEFAULTS = { enabled: false, period: 'today', topN: 5, summary: 'total', position: 'last', defaultOpen: false, remember: true, tokens: false, shares: true, refreshSeconds: 60, dock: false }
    const MODEL_OPEN_KEY = 'dsh-cost-meter:models-open'
    function sidebarModelRows(state, period, t) {
      return modelStatsRows(state, state.config, t, period).map(r => ({ ...r, label: state.modelLabels?.[r.key] ?? (r.key === 'deepseek:legacy' ? r.label : prettyProviderKey(r.key)), cost: displayCostOf(r, state.config) }))
        .sort((a, b) => b.cost - a.cost || b.tokens - a.tokens || a.key.localeCompare(b.key))
    }
    function SidebarModelCosts({ state, wide, preview = false }) {
      const cfg = { ...MODEL_SIDEBAR_DEFAULTS, ...state.config.sidebarModels }
      const t = makeT(resolveLocale(state.config))
      const readOpen = () => {
        try { const saved = cfg.remember ? window.localStorage.getItem(MODEL_OPEN_KEY) : null; if (saved !== null) return saved === '1' } catch (_) {}
        return cfg.defaultOpen
      }
      const [open, setOpen] = useState(readOpen)
      const [period, setPeriod] = useState(cfg.period)
      useEffect(() => setPeriod(cfg.period), [cfg.period])
      const lastDefault = useRef(cfg.defaultOpen)
      useEffect(() => {
        setOpen(preview && lastDefault.current !== cfg.defaultOpen ? cfg.defaultOpen : readOpen())
        lastDefault.current = cfg.defaultOpen
      }, [cfg.defaultOpen, cfg.remember])
      const rows = sidebarModelRows(state, period, t)
      const total = rows.reduce((n, r) => n + r.cost, 0)
      const money = n => formatMoneyUsd(n, state.config)
      const title = t(period === 'history' ? 'modelStatsHistory' : 'modelStatsToday') + ' ' + money(total) + ' · ' + t('modelsCount', { n: rows.length })
      const summary = cfg.summary === 'top' && rows.length ? rows[0].label + ' ' + money(rows[0].cost) : title
      const summaryNode = el(Fragment, null, el('span', { className: 'cm-bal-label' }, cfg.summary === 'top' && rows.length ? rows[0].label : t(period === 'history' ? 'modelStatsHistory' : 'modelStatsToday')), el('span', { className: 'cm-bal-amt cm-num' }, cfg.summary === 'top' && rows.length ? money(rows[0].cost) : money(total) + ' · ' + t('modelsCount', { n: rows.length })))
      const toggle = () => {
        setOpen(!open)
        try { if (cfg.remember && !preview) window.localStorage.setItem(MODEL_OPEN_KEY, open ? '0' : '1') } catch (_) {}
      }
      if (!wide || state.config.sidebarSimple) return el('div', { 'data-cm-display': 'models', className: 'cm-foot cm-num' + (wide ? '' : ' cm-foot-rail'), title: summary + ' · ' + title }, wide ? summaryNode : el(WalletIcon, { size: 16 }))
      const shown = rows.slice(0, cfg.topN)
      if (rows.length > cfg.topN) shown.push(rows.slice(cfg.topN).reduce((out, r) => {
        for (const k of ['cost', 'input', 'output', 'cacheRead', 'cacheWrite']) out[k] += r[k]
        return out
      }, { key: 'other', label: t('modelsOther'), cost: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }))
      return el('div', { 'data-cm-display': 'models', className: 'cm-bbox cm-model-costs' },
        el('button', { type: 'button', className: 'cm-collapse-h', 'aria-expanded': String(open), title, onClick: toggle },
          el('span', { className: 'cm-caret' + (open ? ' open' : '') }), summaryNode),
        open ? el(Fragment, null,
          el('div', { className: 'cm-buttons' }, ['today', 'history'].map(p => el('button', { key: p, type: 'button', className: 'cm-mstats-tab' + (period === p ? ' active' : ''), 'aria-pressed': period === p, onClick: () => setPeriod(p) }, t(p === 'today' ? 'modelStatsToday' : 'modelStatsHistory')))),
          shown.length ? shown.map(r => el('div', { key: r.key },
            el('div', { className: 'cm-bbox-head' }, el('span', { className: 'cm-bal-label', title: r.label }, r.label), el('span', { className: 'cm-num cm-bal-amt' }, money(r.cost))),
            cfg.shares ? el('div', { className: 'cm-bbox-bar', title: (total > 0 ? r.cost / total * 100 : 0).toFixed(1) + '%' }, el('div', { className: 'cm-bbox-fill', style: { width: (total > 0 ? r.cost / total * 100 : 0) + '%' } })) : null,
            cfg.tokens ? el('div', { className: 'cm-mstats-note' }, t('modelStatsInput') + ' ' + formatTokens(r.input) + ' · ' + t('modelStatsCache') + ' ' + formatTokens(r.cacheRead + r.cacheWrite) + ' · ' + t('modelStatsOutput') + ' ' + formatTokens(r.output)) : null)) : el('span', { className: 'cm-note' }, t('modelStatsEmpty'))) : null)
    }
