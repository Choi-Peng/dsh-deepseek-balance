// AI 生成声明:本插件代码由 AI 生成,可能存在错误或安全隐患,使用前请 review 并实测。
// DeepSeek Balance — Client half (dsh 0.2 generation)
//
// Two contributions:
//   1. `sidebar.footer.action` — the balance readout above Settings, colored by
//      the per-currency warning thresholds (0 = disabled).
//   2. `plugins.bundle.config` — the settings section on this bundle's own page
//      in Settings → Plugins, keyed by the package name.
//   3. `plugins.row.config` — the editable page the Plugins page dispatches for
//      this bundle's `deepseek-balance` row.
//
// Settings no longer ride a plugin-owned HTTP proxy. dsh 0.2 serves every
// Loader entry's exported `Config` schema through the settings seam, and the
// browser reaches it through `ctx.configForms` (owned by
// @deepseek-ai/dsh-client-ui-settings): `get(ns)` hands back one shared
// ConfigFormController per entry whose snapshot carries the effective value
// (schema defaults → bundle patch base → profile patch user layer), the
// revision, the user-layer overrides, and writability. Writes go through
// `mutate(ops, revision)`, which the provider serializes, stamps with the
// revision, and folds back into the shared describe mirror — so the readout
// and the page read one document and an accepted save reaches both without a
// poll or a page reload.
//
// The namespace is the Loader ENTRY id, which this bundle's own patch fixes to
// `deepseek-balance`, and the page key is `<package name>#<row id>`. The
// readout still polls /deepseek-balance for the balance itself: the API key is
// host-only and the endpoint is cross-origin.
window.__ModuleLoader__.load({
  id: '@choi-p/dsh-deepseek-balance',
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });

    var react = require('react');

    /** Settings namespace: the entry id this bundle's patch inserts. */
    var NS = 'deepseek-balance';
    /** `plugins.bundle.config` key: the npm package name the bundle page opens. */
    var BUNDLE_KEY = '@choi-p/dsh-deepseek-balance';
    /** `plugins.row.config` cell key: `<package name>#<row id>`. */
    var ROW_KEY = '@choi-p/dsh-deepseek-balance#deepseek-balance';

    /** Fallback values while the describe mirror has no answer yet. */
    var DEFAULTS = { displayCurrency: 'cny', warningThresholdCny: 0, warningThresholdUsd: 0 };

    /** Required client services. */
    var inject = ['slots', 'locale', 'configForms'];

    var en = {
      cardTitle: 'Balance Monitor',
      cardDescription: 'Watches your DeepSeek account balance and colors the sidebar readout.',
      summary: 'Sidebar balance readout with per-currency warning thresholds.',
      displayLabel: 'Show currency',
      displayHint: 'Which balance(s) the sidebar shows.',
      displayCny: 'CNY only',
      displayUsd: 'USD only',
      displayBoth: 'CNY and USD',
      thresholdCnyLabel: 'CNY warning threshold',
      thresholdUsdLabel: 'USD warning threshold',
      thresholdHint: 'Below this the balance turns red; below twice this it turns yellow. 0 disables the warning.',
      saveLabel: 'Save',
      resetLabel: 'Reset to defaults',
      savingStatus: 'Saving…',
      savedStatus: 'Saved — applies immediately.',
      invalidFields: 'Invalid value(s): thresholds must be numbers ≥ 0.',
      saveFailed: 'The deployment did not accept these values; they were left for you to correct.',
      loadingStatus: 'Loading settings…',
      unavailableStatus: 'These settings are not served by this deployment right now.',
      readOnlyStatus: 'This deployment stores settings read-only.',
      overridden: 'Overridden',
      configSource: 'These values are the plugin row in the profile patch document, edited through the dsh settings service: the saved fields apply immediately and need no restart. Reset clears the overrides and falls back to the bundle defaults.',
      balancePrefix: 'Balance: ',
      balanceEmpty: '—',
      syntaxErrorMSG: 'Check cordis.patch.yml configuration',
    };
    var zh = {
      cardTitle: '余额监控',
      cardDescription: '监控你的 DeepSeek 账户余额,并为侧边栏读数着色。',
      summary: '侧边栏余额读数,支持按币种设置预警阈值。',
      displayLabel: '显示货币',
      displayHint: '侧边栏显示哪种(些)余额。',
      displayCny: '仅 CNY',
      displayUsd: '仅 USD',
      displayBoth: 'CNY 和 USD',
      thresholdCnyLabel: 'CNY 预警阈值',
      thresholdUsdLabel: 'USD 预警阈值',
      thresholdHint: '余额低于该值显示红色;低于其两倍显示黄色。0 表示不预警。',
      saveLabel: '保存',
      resetLabel: '恢复默认',
      savingStatus: '保存中…',
      savedStatus: '已保存,立即生效。',
      invalidFields: '以下值不合法:阈值必须是不小于 0 的数字。',
      saveFailed: '本部署没有接受这些值,已保留供你修改。',
      loadingStatus: '正在读取设置…',
      unavailableStatus: '本部署当前没有提供这些设置。',
      readOnlyStatus: '本部署的设置为只读。',
      overridden: '已覆盖',
      configSource: '这些值就是 profile patch 文档中本插件的配置行,经 dsh settings 服务读写:保存后立即生效,无需重启;恢复默认会清除覆盖值并回落到插件自带默认值。',
      balancePrefix: '账户余额: ',
      balanceEmpty: '—',
      syntaxErrorMSG: '检查 cordis.patch.yml 配置',
    };

    /** Read the effective settings object out of a form snapshot. */
    function settingsOf(snapshot) {
      var value = snapshot && snapshot.value;
      if (!value || typeof value !== 'object') return DEFAULTS;
      return {
        displayCurrency: value.displayCurrency === 'usd' || value.displayCurrency === 'both' ? value.displayCurrency : 'cny',
        warningThresholdCny: typeof value.warningThresholdCny === 'number' ? value.warningThresholdCny : 0,
        warningThresholdUsd: typeof value.warningThresholdUsd === 'number' ? value.warningThresholdUsd : 0,
      };
    }

    /** Whether a snapshot holds user-layer overrides that a reset could clear. */
    function hasOverrides(snapshot) {
      var user = snapshot && snapshot.user;
      return !!user && typeof user === 'object' && Object.keys(user).length > 0;
    }

    function apply(ctx) {
      var slots = ctx.slots;
      var form = ctx.configForms.get(NS);
      // The shared describe mirror may have been read before this entry was
      // active; one explicit read settles the form's initial state instead of
      // leaving it at `unavailable` until some unrelated invalidation arrives.
      ctx.configForms.describe().load();

      /** Subscribe a component to the shared settings snapshot. */
      function useSettingsSnapshot() {
        var pair = react.useState(function () {
          return form.getSnapshot();
        });
        var snapshot = pair[0];
        var setSnapshot = pair[1];
        react.useEffect(function () {
          setSnapshot(form.getSnapshot());
          return form.subscribe(function () {
            setSnapshot(form.getSnapshot());
          });
        }, []);
        return snapshot;
      }

      ctx.effect(function () {
        return ctx.locale.register(NS, { en: en, zh: zh });
      }, 'deepseek-balance: dictionaries');

      // ── sidebar balance readout ─────────────────────────────────────────────
      // Stable id on the readout root so a stylesheet rule can target it.
      var READOUT_ID = 'dsb-balance-readout';

      // Force padding-left: 6px. Inline styles lose to any stylesheet rule
      // carrying `!important`, so the padding is also enforced through an
      // injected `!important` rule scoped to the readout id.
      ctx.effect(function () {
        var style = document.createElement('style');
        // Enforce padding with !important so any host stylesheet rule cannot
        // override the readout's layout.
        style.textContent =
          '#' + READOUT_ID + '{ padding-left: 6px !important; }' +
          // Threshold inputs mirror the shared settings field affordances:
          // brand border on focus, no number spinners.
          '#dsb-threshold-cny:focus-visible,#dsb-threshold-usd:focus-visible{ border-color: var(--dsw-alias-brand-primary); outline: none; }' +
          '#dsb-threshold-cny::-webkit-outer-spin-button,#dsb-threshold-cny::-webkit-inner-spin-button,#dsb-threshold-usd::-webkit-outer-spin-button,#dsb-threshold-usd::-webkit-inner-spin-button{ -webkit-appearance: none; margin: 0; }' +
          '#dsb-threshold-cny,#dsb-threshold-usd{ -moz-appearance: textfield; appearance: textfield; }' +
          '.dsb-display-option:focus-visible{ outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }';
        document.head.appendChild(style);
        return function () {
          if (style.parentNode) style.parentNode.removeChild(style);
        };
      }, 'deepseek-balance: readout padding');

      function BalanceDisplay(props) {
        var t = props.t;
        var snapshot = useSettingsSnapshot();
        var balancesState = react.useState([]);
        var balances = balancesState[0];
        var setBalances = balancesState[1];
        // Latest good balances, readable from the fetch closure without
        // re-running the effect (kept across transient fetch failures).
        var latestBalancesRef = react.useRef([]);
        var loadingState = react.useState(true);
        var loading = loadingState[0];
        var setLoading = loadingState[1];
        var errorState = react.useState(null);
        var error = errorState[0];
        var setError = errorState[1];

        // Read the balance on mount and refresh every 60 seconds. Settings no
        // longer ride this poll: the shared form snapshot re-renders the
        // readout the moment a save lands.
        react.useEffect(function () {
          var cancelled = false;
          var intervalId = null;

          async function doFetch() {
            try {
              var res = await fetch('/deepseek-balance', { cache: 'no-store' });
              var data = await res.json();
              if (cancelled) return;
              if (data && data.error) {
                setError(String(data.error) + (data.detail ? ': ' + String(data.detail) : ''));
                setBalances([]);
              } else if (data && Array.isArray(data.balances)) {
                latestBalancesRef.current = data.balances;
                setBalances(data.balances);
                setError(null);
              }
            } catch (err) {
              if (cancelled) return;
              // Transient fetch failure (e.g. the host briefly unregisters the
              // route while reloading this plugin's config): keep showing the
              // last good readout instead of an error flash.
              if (latestBalancesRef.current.length === 0) {
                console.error('deepseek-balance: fetch failed:', err);
                if (err instanceof SyntaxError) setError(t('syntaxErrorMSG'));
              }
            } finally {
              if (!cancelled) setLoading(false);
            }
          }

          doFetch();
          intervalId = window.setInterval(doFetch, 60000);
          return function () {
            cancelled = true;
            if (intervalId !== null) window.clearInterval(intervalId);
          };
        }, []);

        var baseStyle = { padding: '6px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' };
        if (loading) {
          return react.createElement('div', { id: READOUT_ID, style: Object.assign({}, baseStyle, { color: 'var(--dsw-alias-label-tertiary, #888)' }) }, '...');
        }
        if (error) {
          var errMsg = error.length > 60 ? error.slice(0, 60) + '...' : error;
          return react.createElement('div', { id: READOUT_ID, title: error, style: Object.assign({}, baseStyle, { color: 'var(--dsw-alias-state-error-primary, #e53e3e)', opacity: 0.8 }) }, errMsg);
        }

        var settings = settingsOf(snapshot);
        var display = settings.displayCurrency;
        var thresholdCny = settings.warningThresholdCny;
        var thresholdUsd = settings.warningThresholdUsd;

        // Pick the balances to show per display setting.
        var shown = balances.filter(function (b) {
          var cur = (b.currency || '').toUpperCase();
          if (display === 'cny') return cur === 'CNY';
          if (display === 'usd') return cur === 'USD';
          return true;
        });

        if (shown.length === 0) {
          return react.createElement('div', { id: READOUT_ID, style: Object.assign({}, baseStyle, { color: 'var(--dsw-alias-label-tertiary, #888)', paddingLeft: 6 }) }, t('balancePrefix') + t('balanceEmpty'));
        }

        // Build one colored span per shown balance. Threshold 0 disables the
        // warning; each currency is colored by its own threshold.
        var segments = [];
        for (var i = 0; i < shown.length; i++) {
          var item = shown[i];
          var cur = (item.currency || '').toUpperCase();
          var threshold = cur === 'USD' ? thresholdUsd : thresholdCny;
          var num = typeof item.balance === 'number' ? item.balance : Number(item.balance);
          var color = 'var(--dsw-alias-label-secondary, #888)';
          if (Number.isFinite(num) && threshold > 0) {
            if (num <= threshold) color = 'var(--dsw-alias-state-error-primary, #e53e3e)'; // red
            else if (num <= threshold * 2) color = 'var(--dsw-alias-state-warning-primary, #d99a1f)'; // yellow
          }
          segments.push(
            react.createElement('span', { key: i, style: { color: color, fontWeight: 500 } }, (Number.isFinite(num) ? num : 0).toFixed(2) + ' ' + cur)
          );
        }

        // Separators between segments stay in the default secondary color.
        var children = [react.createElement('span', { key: 'prefix', style: { color: 'var(--dsw-alias-label-secondary, #888)' } }, t('balancePrefix'))];
        for (var j = 0; j < segments.length; j++) {
          if (j > 0) children.push(react.createElement('span', { key: 'sep' + j, style: { color: 'var(--dsw-alias-label-secondary, #888)' } }, ' / '));
          children.push(segments[j]);
        }

        return react.createElement('div', { id: READOUT_ID, style: baseStyle }, children);
      }

      // ── Plugins page: this bundle's row configuration ──────────────────────
      // The page dispatches `plugins.row.config` for the row the bundle's patch
      // declares; `view: 'summary'` is the row's one-liner, `view: 'page'` is
      // the body of the row's own page.
      function BalanceSettingsForm(props) {
        var t = props.t;
        var snapshot = useSettingsSnapshot();
        var effective = settingsOf(snapshot);
        var writable = snapshot && snapshot.writable !== false;
        var dirtyRef = react.useRef(false);
        var fieldsState = react.useState(function () {
          return toFields(effective);
        });
        var fields = fieldsState[0];
        var setFields = fieldsState[1];
        var statusState = react.useState({ kind: 'idle', message: '' });
        var status = statusState[0];
        var setStatus = statusState[1];

        // Follow the shared document: re-seed the inputs whenever the effective
        // value moves, but never clobber in-progress edits.
        react.useEffect(function () {
          if (dirtyRef.current) return;
          setFields(toFields(settingsOf(snapshot)));
        }, [snapshot.value, snapshot.revision]);

        function setField(field, value) {
          dirtyRef.current = true;
          setStatus({ kind: 'idle', message: '' });
          setFields(function (prev) {
            var next = {};
            for (var key in prev) next[key] = prev[key];
            next[field] = value;
            return next;
          });
        }

        function save() {
          var cny = Number(fields.warningThresholdCny);
          var usd = Number(fields.warningThresholdUsd);
          var display = fields.displayCurrency;
          var validDisplay = display === 'cny' || display === 'usd' || display === 'both';
          if (!validDisplay || !Number.isFinite(cny) || cny < 0 || !Number.isFinite(usd) || usd < 0) {
            setStatus({ kind: 'error', message: t('invalidFields') });
            return;
          }
          setStatus({ kind: 'saving', message: '' });
          form.mutate([
            { op: 'set', path: ['displayCurrency'], value: display },
            { op: 'set', path: ['warningThresholdCny'], value: cny },
            { op: 'set', path: ['warningThresholdUsd'], value: usd },
          ]).then(function (ok) {
            if (!ok) {
              setStatus({ kind: 'error', message: t('saveFailed') });
              return;
            }
            dirtyRef.current = false;
            setStatus({ kind: 'saved', message: '' });
          });
        }

        function reset() {
          setStatus({ kind: 'saving', message: '' });
          form.mutate([
            { op: 'unset', path: ['displayCurrency'] },
            { op: 'unset', path: ['warningThresholdCny'] },
            { op: 'unset', path: ['warningThresholdUsd'] },
          ]).then(function (ok) {
            if (!ok) {
              setStatus({ kind: 'error', message: t('saveFailed') });
              return;
            }
            dirtyRef.current = false;
            setStatus({ kind: 'saved', message: '' });
          });
        }

        var listStyle = { flexDirection: 'column', gap: '0', margin: '0', padding: '0', listStyle: 'none', display: 'flex' };
        var fieldStyle = { flexDirection: 'column', gap: '4px', padding: '8px 0', display: 'flex' };
        var rowStyle = { alignItems: 'center', gap: '8px', display: 'flex' };
        var labelStyle = { minWidth: '0', color: 'var(--dsw-alias-label-primary)', flex: '1', fontSize: '13px', fontWeight: '500', lineHeight: '1.5' };
        var hintStyle = { color: 'var(--dsw-alias-label-tertiary)', margin: '0', fontSize: '12px', lineHeight: '1.5' };
        var inputStyle = { background: 'var(--dsw-alias-bg-layer-3)', color: 'var(--dsw-alias-label-primary)', border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '8px', height: '34px', padding: '0 12px', fontSize: '13px', lineHeight: '1.5', minWidth: '0', flex: '1' };
        var groupStyle = { display: 'flex', flexWrap: 'wrap', gap: '8px' };
        var saveButtonStyle = { background: 'var(--dsw-alias-button-primary-fill, #4f6ef7)', color: 'var(--dsw-alias-label-primary-inverted, #fff)', border: '0', borderRadius: '6px', padding: '6px 14px', fontSize: '13px', fontWeight: '500', cursor: 'pointer' };
        var ghostButtonStyle = { background: 'transparent', color: 'var(--dsw-alias-label-secondary)', border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '6px', padding: '6px 14px', fontSize: '13px', cursor: 'pointer' };
        var disabledStyle = { opacity: 0.5, cursor: 'default' };
        var statusStyle = { margin: '0', fontSize: '12px', lineHeight: '1.5' };

        // Segmented option buttons for the currency display choice; the active
        // one mirrors the primary save-button fill.
        function displayOptionStyle(active) {
          return {
            appearance: 'none', font: 'inherit', cursor: writable ? 'pointer' : 'default',
            border: '1px solid ' + (active ? 'var(--dsw-alias-button-primary-fill, #4f6ef7)' : 'var(--dsw-alias-border-l2)'),
            borderRadius: '8px', padding: '6px 12px', fontSize: '13px', lineHeight: '1.5',
            fontWeight: active ? '500' : '400',
            background: active ? 'var(--dsw-alias-button-primary-fill, #4f6ef7)' : 'transparent',
            color: active ? 'var(--dsw-alias-label-primary-inverted, #fff)' : 'var(--dsw-alias-label-secondary)',
            opacity: writable ? 1 : 0.6,
          };
        }

        if (snapshot && snapshot.status === 'loading') {
          return react.createElement('p', { style: hintStyle }, t('loadingStatus'));
        }
        if (snapshot && snapshot.status === 'unavailable') {
          return react.createElement('p', { style: hintStyle }, t('unavailableStatus'));
        }

        var saving = status.kind === 'saving';
        var resettable = hasOverrides(snapshot) && writable;

        return react.createElement('div', null,
          react.createElement('div', { style: listStyle },
            react.createElement('div', { style: fieldStyle },
              react.createElement('span', { style: labelStyle }, t('displayLabel')),
              react.createElement('div', { role: 'group', 'aria-label': t('displayLabel'), style: groupStyle },
                react.createElement('button', { type: 'button', className: 'dsb-display-option', disabled: !writable, 'aria-pressed': fields.displayCurrency === 'cny', style: displayOptionStyle(fields.displayCurrency === 'cny'), onClick: function () { setField('displayCurrency', 'cny'); } }, t('displayCny')),
                react.createElement('button', { type: 'button', className: 'dsb-display-option', disabled: !writable, 'aria-pressed': fields.displayCurrency === 'usd', style: displayOptionStyle(fields.displayCurrency === 'usd'), onClick: function () { setField('displayCurrency', 'usd'); } }, t('displayUsd')),
                react.createElement('button', { type: 'button', className: 'dsb-display-option', disabled: !writable, 'aria-pressed': fields.displayCurrency === 'both', style: displayOptionStyle(fields.displayCurrency === 'both'), onClick: function () { setField('displayCurrency', 'both'); } }, t('displayBoth'))
              ),
              react.createElement('p', { style: hintStyle }, t('displayHint'))
            ),
            react.createElement('div', { style: fieldStyle },
              react.createElement('label', { style: labelStyle, htmlFor: 'dsb-threshold-cny' }, t('thresholdCnyLabel')),
              react.createElement('input', { id: 'dsb-threshold-cny', type: 'number', min: 0, step: 0.01, disabled: !writable, style: inputStyle, value: fields.warningThresholdCny, onChange: function (e) { setField('warningThresholdCny', e.target.value); } })
            ),
            react.createElement('div', { style: fieldStyle },
              react.createElement('label', { style: labelStyle, htmlFor: 'dsb-threshold-usd' }, t('thresholdUsdLabel')),
              react.createElement('input', { id: 'dsb-threshold-usd', type: 'number', min: 0, step: 0.01, disabled: !writable, style: inputStyle, value: fields.warningThresholdUsd, onChange: function (e) { setField('warningThresholdUsd', e.target.value); } })
            ),
            react.createElement('p', { style: hintStyle }, t('thresholdHint'))
          ),
          writable ? null : react.createElement('p', { style: Object.assign({}, statusStyle, { color: 'var(--dsw-alias-label-tertiary, #888)' }) }, t('readOnlyStatus')),
          react.createElement('div', { style: Object.assign({}, rowStyle, { paddingTop: '8px' }) },
            react.createElement('button', { style: saving || !writable ? Object.assign({}, saveButtonStyle, disabledStyle) : saveButtonStyle, disabled: saving || !writable, onClick: save }, t('saveLabel')),
            react.createElement('button', { style: saving || !resettable ? Object.assign({}, ghostButtonStyle, disabledStyle) : ghostButtonStyle, disabled: saving || !resettable, onClick: reset }, t('resetLabel'))
          ),
          saving ? react.createElement('p', { style: Object.assign({}, statusStyle, { color: 'var(--dsw-alias-label-tertiary, #888)' }) }, t('savingStatus'))
            : status.kind === 'saved' ? react.createElement('p', { style: Object.assign({}, statusStyle, { color: 'var(--dsw-alias-state-success-primary, #2f9e44)' }) }, t('savedStatus'))
            : status.kind === 'error' ? react.createElement('p', { style: Object.assign({}, statusStyle, { color: 'var(--dsw-alias-state-error-primary, #e53e3e)' }) }, status.message)
            : null,
          react.createElement('p', { style: hintStyle }, t('configSource'))
        );
      }

      /** The editable input state for one effective settings object. */
      function toFields(settings) {
        return {
          displayCurrency: settings.displayCurrency,
          warningThresholdCny: String(settings.warningThresholdCny),
          warningThresholdUsd: String(settings.warningThresholdUsd),
        };
      }

      function BalanceMonitorPage(props) {
        if (props.view === 'summary') return props.t('summary');
        return react.createElement(BalanceSettingsForm, { t: props.t });
      }

      // The bundle page draws no chrome around `plugins.bundle.config`, so the
      // section carries its own heading and one-liner. Bundle configuration is
      // rendered for `view: 'page'` only.
      function BalanceInfoSection(props) {
        var t = props.t;
        return react.createElement('section', { 'aria-label': t('cardTitle'), style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
          react.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } },
            react.createElement('h3', { style: { margin: '0', fontSize: '14px', fontWeight: '500', lineHeight: '20px', color: 'var(--dsw-alias-label-primary)' } }, t('cardTitle')),
            react.createElement('p', { style: { margin: '0', fontSize: '13px', lineHeight: '20px', color: 'var(--dsw-alias-label-secondary)' } }, t('cardDescription'))
          ),
          react.createElement(BalanceSettingsForm, { t: t })
        );
      }

      // ── slot registrations ──────────────────────────────────────────────────

      // Sidebar footer readout, hidden when the sidebar is collapsed (rail mode).
      // `locale:` puts the framework-synthesized `t` seat on the props.
      slots.inject('sidebar.footer.action', function () {
        return slots.register(
          { name: 'sidebar.footer.action', id: 'deepseek-balance', order: -1, locale: NS },
          function (props) {
            if (props && props.wide === false) return null;
            return react.createElement(BalanceDisplay, { t: props.t });
          }
        );
      });

      // The settings section on this bundle's own page in Settings → Plugins.
      // Declared by @deepseek-ai/dsh-client-ui-plugin-manager's `main` entry, so
      // `inject` waits until that page is mounted.
      slots.inject('plugins.bundle.config', function () {
        return slots.register(
          { name: 'plugins.bundle.config', key: BUNDLE_KEY, locale: NS },
          BalanceInfoSection
        );
      });

      // The row's configuration page on the Plugins screen. Declared by
      // @deepseek-ai/dsh-client-ui-plugin-manager's `main` entry, so `inject`
      // waits until that page is mounted.
      slots.inject('plugins.row.config', function () {
        return slots.register(
          { name: 'plugins.row.config', key: ROW_KEY, locale: NS },
          BalanceMonitorPage
        );
      });
    }

    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  },
});
