// AI 生成声明:本插件代码由 AI 生成,可能存在错误或安全隐患,使用前请 review 并实测。
// DeepSeek Balance — Client half (dsh 0.1.2 generation)
// Displays the DeepSeek account balance in the sidebar footer above Settings,
// colored by per-currency warning thresholds (0 = disabled), plus an editable
// "Balance Monitor" card in Settings → Plugins. Effective settings come from
// /deepseek-balance/settings, the host's thin proxy over the official
// ctx.settings seam (user layer persisted in $DSH_HOME/settings.yaml; saves
// carry the read revision for optimistic concurrency — a 409 re-loads the
// latest values). The card applies the save/reset response immediately and
// pushes it to the sidebar readout through a same-tab settings bus, so edits
// render in real time; the 60 s readout / 30 s card polls stay as fallback.
//
// 0.1.2 client-plane notes: the removed dsh-client-runtime bundle is replaced
// by per-package client entries (dsh.client.inject in package.json); the slots
// service now rides @deepseek-ai/dsh-client-ui-renderer/client with the same
// slots.inject/slots.register surface. Registering into an undeclared slot
// throws, so the declaring packages (ui-sidebar, ui-settings-plugins) are
// injected too. The `locale:` registration option makes the renderer hand the
// component the standard `t` seat — no manual ctx.locale.bind wrapper needed.
window.__ModuleLoader__.load({
  id: '@choi-p/dsh-deepseek-balance',
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });

    var react = require('react');

    var DISPLAY_FIELD = 'displayCurrency';
    var THRESHOLD_CNY_FIELD = 'warningThresholdCny';
    var THRESHOLD_USD_FIELD = 'warningThresholdUsd';
    var DEFAULT_THRESHOLD = 0;
    var DEFAULT_DISPLAY = 'cny';

    /** Required client services. */
    var inject = ['slots', 'locale'];

    // ── same-tab settings bus ─────────────────────────────────────────────────
    // The settings card pushes every freshly saved/loaded settings object; the
    // sidebar readout subscribes and re-renders immediately — no page reload
    // and no wait for the 60 s poll.
    var settingsListeners = [];
    function watchSettings(listener) {
      settingsListeners.push(listener);
      return function () {
        var index = settingsListeners.indexOf(listener);
        if (index >= 0) settingsListeners.splice(index, 1);
      };
    }
    function emitSettings(data) {
      for (var i = 0; i < settingsListeners.length; i++) {
        try {
          settingsListeners[i](data);
        } catch (err) {
          console.error('deepseek-balance: settings listener failed:', err);
        }
      }
    }

    // ── host field-class reuse ──────────────────────────────────────────────
    // The official plugin-settings cards inject their fields.module.css into
    // document.head as a global style tag. Reusing that input class keeps the
    // threshold inputs pixel-identical to the host's fields — but the class
    // name is a build-time CSS-module hash (At1oFq_input in 0.1.2), not a
    // stable API, so extract it from the tag at runtime and fall back to
    // inline styles when the tag or the rule is absent.
    var cachedHostInputClass = '';
    function hostInputClassName() {
      if (cachedHostInputClass) return cachedHostInputClass;
      var tag = document.querySelector('style[data-plugin-css="@deepseek-ai/dsh-client-ui-settings-plugins/fields.module.css"]');
      if (!tag) return '';
      var match = /\.([A-Za-z0-9]+_input)\{/.exec(tag.textContent || '');
      if (!match) return '';
      cachedHostInputClass = match[1];
      return cachedHostInputClass;
    }

    var en = {
      cardTitle: 'Balance Monitor',
      cardDescription: 'Watches your DeepSeek account balance and colors the sidebar readout.',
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
      invalidFields: 'Invalid value(s) for:',
      conflictStatus: 'Settings were changed elsewhere; the latest values have been loaded.',
      configSource: 'The defaults come from this plugin row in the profile cordis.patch.yml; edits here are saved to the user settings file (settings.yaml) via the dsh settings service and apply immediately — no restart needed.',
      syntaxErrorMSG: 'Check cordis.patch.yml configuration'
    };
    var zh = {
      cardTitle: '余额监控',
      cardDescription: '监控你的 DeepSeek 账户余额,并为侧边栏读数着色。',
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
      invalidFields: '以下字段的值不合法:',
      conflictStatus: '配置已在别处修改,已加载最新值。',
      configSource: '默认值来自 profile 的 cordis.patch.yml 中本插件所在行;在此修改会通过 dsh settings 服务保存到用户设置文件(settings.yaml)并立即生效,无需重启。',
      syntaxErrorMSG: '检查 cordis.patch.yml 配置'
    };

    function apply(ctx) {
      var slots = ctx.slots;

      // ── locale ──────────────────────────────────────────────────────────────
      ctx.effect(function () {
        return ctx.locale.register('deepseek-balance', { en: en, zh: zh });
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
          // Threshold inputs mirror the official plugin-settings field
          // affordances: brand border on focus, no number spinners (parity
          // with the host's type=text numeric fields).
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
        var settingsState = react.useState({});
        var settings = settingsState[0];
        var setSettings = settingsState[1];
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

        // Load settings + balances on mount and refresh every 60 seconds.
        react.useEffect(function () {
          var cancelled = false;
          var intervalId = null;

          async function doFetch() {
            try {
              var [settingsRes, balanceRes] = await Promise.all([
                fetch('/deepseek-balance/settings', { cache: 'no-store' }),
                fetch('/deepseek-balance', { cache: 'no-store' }),
              ]);
              var settingsData = await settingsRes.json();
              var balanceData = await balanceRes.json();
              if (cancelled) return;
              if (settingsData && typeof settingsData === 'object') setSettings(settingsData);
              if (balanceData && balanceData.error) {
                setError(String(balanceData.error) + (balanceData.detail ? ': ' + String(balanceData.detail) : ''));
                setBalances([]);
              } else if (balanceData && Array.isArray(balanceData.balances)) {
                latestBalancesRef.current = balanceData.balances;
                setBalances(balanceData.balances);
                setError(null);
              }
            } catch (err) {
              if (cancelled) return;
              // Transient fetch failure (e.g. the host briefly unregisters the
              // route while hot-reloading this plugin's config): keep showing
              // the last good readout instead of an error flash.
              if (latestBalancesRef.current.length === 0) {
                console.error('deepseek-balance: fetch failed:', err);
                if (err instanceof SyntaxError) {
                  setError(t('syntaxErrorMSG'));
                }
                // setError(String(err && err.message ? err.message : err));
              }
            } finally {
              if (!cancelled) setLoading(false);
            }
          }

          // Real time: the settings card pushes every saved settings object
          // through the bus, so the readout re-renders right away instead of
          // waiting for the next poll or a page reload.
          var unwatch = watchSettings(function (data) {
            if (!cancelled && data && typeof data === 'object') setSettings(data);
          });

          doFetch();
          intervalId = window.setInterval(doFetch, 60000);
          return function () {
            cancelled = true;
            unwatch();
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

        var display = settings[DISPLAY_FIELD] || DEFAULT_DISPLAY;
        var thresholdCny = typeof settings[THRESHOLD_CNY_FIELD] === 'number' ? settings[THRESHOLD_CNY_FIELD] : DEFAULT_THRESHOLD;
        var thresholdUsd = typeof settings[THRESHOLD_USD_FIELD] === 'number' ? settings[THRESHOLD_USD_FIELD] : DEFAULT_THRESHOLD;

        // Pick the balances to show per display setting.
        var shown = balances.filter(function (b) {
          var cur = (b.currency || '').toUpperCase();
          if (display === 'cny') return cur === 'CNY';
          if (display === 'usd') return cur === 'USD';
          return true;
        });

        if (shown.length === 0) {
          return react.createElement('div', { id: READOUT_ID, style: Object.assign({}, baseStyle, { color: 'var(--dsw-alias-label-tertiary, #888)', paddingLeft: 6 }) }, '账户余额: --');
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
          if (typeof num === 'number' && typeof threshold === 'number' && threshold > 0) {
            if (num <= threshold) color = 'var(--dsw-alias-state-error-primary, #e53e3e)'; // red
            else if (num <= threshold * 2) color = 'var(--dsw-alias-state-warning-primary, #d99a1f)'; // yellow
          }
          segments.push(
            react.createElement('span', { key: i, style: { color: color, fontWeight: 500 } }, num.toFixed(2) + ' ' + cur)
          );
        }

        // Separators between segments stay in the default secondary color.
        var children = [react.createElement('span', { key: 'prefix', style: { color: 'var(--dsw-alias-label-secondary, #888)' } }, '账户余额: ')];
        for (var j = 0; j < segments.length; j++) {
          if (j > 0) children.push(react.createElement('span', { key: 'sep' + j, style: { color: 'var(--dsw-alias-label-secondary, #888)' } }, ' / '));
          children.push(segments[j]);
        }

        return react.createElement('div', { id: READOUT_ID, style: baseStyle }, children);
      }

      // ── Settings → Plugins card (editable view of the plugin config) ───────
      function BalanceMonitorCard(props) {
        var t = props.t;
        var fieldsState = react.useState({ displayCurrency: 'cny', warningThresholdCny: '0', warningThresholdUsd: '0' });
        var fields = fieldsState[0];
        var setFields = fieldsState[1];
        var metaState = react.useState({ hasOverrides: false, revision: undefined });
        var meta = metaState[0];
        var setMeta = metaState[1];
        var dirtyRef = react.useRef(false);
        var openState = react.useState(false);
        var open = openState[0];
        var saveState = react.useState({ status: 'idle', message: '' });
        var save = saveState[0];
        var setSave = saveState[1];

        // Load the effective settings (host: thin proxy over ctx.settings —
        // schema defaults + patch-row base + user layer) and re-poll so an
        // open card reflects external edits while dsh web runs. In-progress
        // edits are not clobbered by the poll.
        react.useEffect(function () {
          var cancelled = false;
          function doFetch() {
            fetch('/deepseek-balance/settings', { cache: 'no-store' })
              .then(function (res) { return res.json(); })
              .then(function (data) {
                if (cancelled || !data || typeof data !== 'object' || data.error) return;
                setMeta({ hasOverrides: !!data.hasOverrides, revision: data.revision });
                if (!dirtyRef.current) {
                  setFields({
                    displayCurrency: data.displayCurrency || 'cny',
                    warningThresholdCny: String(typeof data.warningThresholdCny === 'number' ? data.warningThresholdCny : 0),
                    warningThresholdUsd: String(typeof data.warningThresholdUsd === 'number' ? data.warningThresholdUsd : 0),
                  });
                  pushSettings(data);
                }
              })
              .catch(function () { /* keep last known values */ });
          }
          doFetch();
          var intervalId = window.setInterval(doFetch, 30000);
          return function () {
            cancelled = true;
            window.clearInterval(intervalId);
          };
        }, []);

        function setField(field, value) {
          dirtyRef.current = true;
          setSave({ status: 'idle', message: '' });
          setFields(function (prev) {
            var next = {};
            for (var key in prev) next[key] = prev[key];
            next[field] = value;
            return next;
          });
        }

        var lastPushedRef = react.useRef('');

        // Push the effective settings to the sidebar readout, deduped by value
        // so the 30 s poll does not re-render the readout when nothing changed.
        function pushSettings(data) {
          var key = String(data.displayCurrency || 'cny') + '|' +
            String(typeof data.warningThresholdCny === 'number' ? data.warningThresholdCny : 0) + '|' +
            String(typeof data.warningThresholdUsd === 'number' ? data.warningThresholdUsd : 0);
          if (key === lastPushedRef.current) return;
          lastPushedRef.current = key;
          emitSettings(data);
        }

        // Reflect a save/reset (or conflict re-read) response immediately and
        // push it to the sidebar readout through the settings bus.
        function applySettings(data) {
          dirtyRef.current = false;
          setMeta({ hasOverrides: !!data.hasOverrides, revision: data.revision });
          setFields({
            displayCurrency: data.displayCurrency || 'cny',
            warningThresholdCny: String(typeof data.warningThresholdCny === 'number' ? data.warningThresholdCny : 0),
            warningThresholdUsd: String(typeof data.warningThresholdUsd === 'number' ? data.warningThresholdUsd : 0),
          });
          pushSettings(data);
        }

        // A 409 means the namespace moved since the card's last read (another
        // client or an external settings.yaml edit): re-read the latest
        // values, show them, and tell the user.
        function onConflict() {
          fetch('/deepseek-balance/settings', { cache: 'no-store' })
            .then(function (res) { return res.json(); })
            .then(function (data) {
              if (data && typeof data === 'object' && !data.error) applySettings(data);
              setSave({ status: 'error', message: t('conflictStatus') });
            })
            .catch(function () {
              setSave({ status: 'error', message: t('conflictStatus') });
            });
        }

        function saveErrorMessage(data) {
          if (!data || typeof data !== 'object') return 'save failed';
          if (data.error === 'invalid-field') {
            return t('invalidFields') + ' ' + (Array.isArray(data.fields) ? data.fields.join(', ') : '');
          }
          return String(data.error);
        }

        function onSave() {
          // Local pre-validation: thresholds must be finite, non-negative
          // numbers; displayCurrency must be one of the allowed values.
          var cny = Number(fields.warningThresholdCny);
          var usd = Number(fields.warningThresholdUsd);
          var validDisplay = fields.displayCurrency === 'cny' || fields.displayCurrency === 'usd' || fields.displayCurrency === 'both';
          if (!validDisplay || !Number.isFinite(cny) || cny < 0 || !Number.isFinite(usd) || usd < 0) {
            setSave({ status: 'error', message: t('invalidFields') + ' ' + t('cardTitle') });
            return;
          }
          setSave({ status: 'saving', message: '' });
          fetch('/deepseek-balance/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              displayCurrency: fields.displayCurrency,
              warningThresholdCny: cny,
              warningThresholdUsd: usd,
              revision: meta.revision,
            }),
          })
            .then(function (res) { return res.json().then(function (data) { return { ok: res.ok, status: res.status, data: data }; }); })
            .then(function (result) {
              if (result.status === 409) {
                onConflict();
                return;
              }
              if (!result.ok || (result.data && result.data.error)) {
                setSave({ status: 'error', message: saveErrorMessage(result.data) });
                return;
              }
              applySettings(result.data);
              setSave({ status: 'saved', message: '' });
            })
            .catch(function () {
              setSave({ status: 'error', message: 'network error' });
            });
        }

        function onReset() {
          setSave({ status: 'saving', message: '' });
          fetch('/deepseek-balance/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reset: true, revision: meta.revision }),
          })
            .then(function (res) { return res.json().then(function (data) { return { ok: res.ok, status: res.status, data: data }; }); })
            .then(function (result) {
              if (result.status === 409) {
                onConflict();
                return;
              }
              if (!result.ok || (result.data && result.data.error)) {
                setSave({ status: 'error', message: saveErrorMessage(result.data) });
                return;
              }
              applySettings(result.data);
              setSave({ status: 'saved', message: '' });
            })
            .catch(function () {
              setSave({ status: 'error', message: 'network error' });
            });
        }

        var cardStyle = { border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-3)', borderRadius: '12px', listStyle: 'none' };
        var headerStyle = { appearance: 'none', width: '100%', font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer', background: '0 0', border: '0', borderRadius: '12px', alignItems: 'center', gap: '12px', padding: '14px 16px', display: 'flex' };
        var bodyStyle = { borderTop: '1px solid var(--dsw-alias-border-l2)', margin: '0 16px', padding: '12px 0 8px' };
        var fieldStyle = { flexDirection: 'column', gap: '4px', padding: '8px 0', display: 'flex' };
        var rowStyle = { alignItems: 'center', gap: '8px', display: 'flex' };
        var labelStyle = { minWidth: '0', color: 'var(--dsw-alias-label-primary)', flex: '1', fontSize: '13px', fontWeight: '500', lineHeight: '1.5' };
        var hintStyle = { color: 'var(--dsw-alias-label-tertiary)', margin: '0', fontSize: '12px', lineHeight: '1.5' };
        // Threshold input: reuse the official plugin-settings input class when
        // its style tag is present (see hostInputClassName); the inline box is
        // the fallback and mirrors that class (34 px height, 8 px radius,
        // 12 px horizontal padding).
        var hostInputClass = hostInputClassName();
        var inputStyle = { background: 'var(--dsw-alias-bg-layer-3)', color: 'var(--dsw-alias-label-primary)', border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '8px', height: '34px', padding: '0 12px', fontSize: '13px', lineHeight: '1.5', minWidth: '0', flex: '1' };
        // With the host class the box styling comes from the stylesheet; only
        // the stretch-into-row layout stays inline.
        // var inputLayoutStyle = { minWidth: '0', flex: '1' };
        var inputLayoutStyle = { };
        var groupStyle = { display: 'flex', flexWrap: 'wrap', gap: '8px' };
        var saveButtonStyle = { background: 'var(--dsw-alias-button-primary-fill, #4f6ef7)', color: 'var(--dsw-alias-label-primary-inverted, #fff)', border: '0', borderRadius: '6px', padding: '6px 14px', fontSize: '13px', fontWeight: '500', cursor: 'pointer' };
        var ghostButtonStyle = { background: 'transparent', color: 'var(--dsw-alias-label-secondary)', border: '1px solid var(--dsw-alias-border-l2)', borderRadius: '6px', padding: '6px 14px', fontSize: '13px', cursor: 'pointer' };
        var disabledStyle = { opacity: 0.5, cursor: 'default' };
        var statusStyle = { margin: '0', fontSize: '12px', lineHeight: '1.5' };
        var saving = save.status === 'saving';

        // Segmented option buttons for the currency display choice; the active
        // one mirrors the primary save-button fill.
        function displayOptionStyle(active) {
          return {
            appearance: 'none', font: 'inherit', cursor: 'pointer',
            border: '1px solid ' + (active ? 'var(--dsw-alias-button-primary-fill, #4f6ef7)' : 'var(--dsw-alias-border-l2)'),
            borderRadius: '8px', padding: '6px 12px', fontSize: '13px', lineHeight: '1.5',
            fontWeight: active ? '500' : '400',
            background: active ? 'var(--dsw-alias-button-primary-fill, #4f6ef7)' : 'transparent',
            color: active ? 'var(--dsw-alias-label-primary-inverted, #fff)' : 'var(--dsw-alias-label-secondary)',
          };
        }

        var CHEVRON_SVG = '<svg width="14" height="14" class="YyYd_a_chevron" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M11.8486 5.5L11.4238 5.92383L8.69727 8.65137C8.44157 8.90706 8.21562 9.13382 8.01172 9.29785C7.79912 9.46883 7.55595 9.61756 7.25 9.66602C7.08435 9.69222 6.91565 9.69222 6.75 9.66602C6.44405 9.61756 6.20088 9.46883 5.98828 9.29785C5.78438 9.13382 5.55843 8.90706 5.30273 8.65137L2.57617 5.92383L2.15137 5.5L3 4.65137L3.42383 5.07617L6.15137 7.80273C6.42595 8.07732 6.59876 8.24849 6.74023 8.3623C6.87291 8.46904 6.92272 8.47813 6.9375 8.48047C6.97895 8.48703 7.02105 8.48703 7.0625 8.48047C7.07728 8.47813 7.12709 8.46904 7.25977 8.3623C7.40124 8.24849 7.57405 8.07732 7.84863 7.80273L10.5762 5.07617L11 4.65137L11.8486 5.5Z" fill="currentColor"></path></svg>';
        var CHEVRON_OPEN_SVG = '<svg width="14" height="14" class="YyYd_a_chevron YyYd_a_chevronOpen" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M11.8486 5.5L11.4238 5.92383L8.69727 8.65137C8.44157 8.90706 8.21562 9.13382 8.01172 9.29785C7.79912 9.46883 7.55595 9.61756 7.25 9.66602C7.08435 9.69222 6.91565 9.69222 6.75 9.66602C6.44405 9.61756 6.20088 9.46883 5.98828 9.29785C5.78438 9.13382 5.55843 8.90706 5.30273 8.65137L2.57617 5.92383L2.15137 5.5L3 4.65137L3.42383 5.07617L6.15137 7.80273C6.42595 8.07732 6.59876 8.24849 6.74023 8.3623C6.87291 8.46904 6.92272 8.47813 6.9375 8.48047C6.97895 8.48703 7.02105 8.48703 7.0625 8.48047C7.07728 8.47813 7.12709 8.46904 7.25977 8.3623C7.40124 8.24849 7.57405 8.07732 7.84863 7.80273L10.5762 5.07617L11 4.65137L11.8486 5.5Z" fill="currentColor"></path></svg>';
        function ChevronIcon(isOpen) {
          return react.createElement('span', {
            style: { color: 'var(--dsw-alias-label-tertiary)', flex: 'none', display: 'inline-flex' },
            dangerouslySetInnerHTML: { __html: isOpen ? CHEVRON_OPEN_SVG : CHEVRON_SVG },
          });
        }

        return react.createElement('li', { style: cardStyle },
          react.createElement('button', { style: headerStyle, onClick: function () { openState[1](!open); }, 'aria-expanded': open },
            react.createElement('span', { style: { flexDirection: 'column', flex: '1', gap: '4px', minWidth: '0', display: 'flex' } },
              react.createElement('span', { style: { color: 'var(--dsw-alias-label-primary)', fontSize: '15px', fontWeight: '600', lineHeight: '1.4' } }, t('cardTitle')),
              react.createElement('span', { style: { color: 'var(--dsw-alias-label-tertiary)', fontSize: '13px', lineHeight: '1.5' } }, t('cardDescription'))
            ),
            ChevronIcon(open)
          ),
          open ? react.createElement('div', { style: bodyStyle },
            react.createElement('div', { style: fieldStyle },
              react.createElement('span', { style: labelStyle }, t('displayLabel')),
              react.createElement('div', { role: 'group', 'aria-label': t('displayLabel'), style: groupStyle },
                react.createElement('button', { type: 'button', className: 'dsb-display-option', 'aria-pressed': fields.displayCurrency === 'cny', style: displayOptionStyle(fields.displayCurrency === 'cny'), onClick: function () { setField('displayCurrency', 'cny'); } }, t('displayCny')),
                react.createElement('button', { type: 'button', className: 'dsb-display-option', 'aria-pressed': fields.displayCurrency === 'usd', style: displayOptionStyle(fields.displayCurrency === 'usd'), onClick: function () { setField('displayCurrency', 'usd'); } }, t('displayUsd')),
                react.createElement('button', { type: 'button', className: 'dsb-display-option', 'aria-pressed': fields.displayCurrency === 'both', style: displayOptionStyle(fields.displayCurrency === 'both'), onClick: function () { setField('displayCurrency', 'both'); } }, t('displayBoth'))
              )
            ),
            react.createElement('div', { style: fieldStyle },
              react.createElement('label', { style: labelStyle, htmlFor: 'dsb-threshold-cny' }, t('thresholdCnyLabel')),
              react.createElement('input', { id: 'dsb-threshold-cny', type: 'number', min: 0, step: 0.01, className: hostInputClass || undefined, style: hostInputClass ? inputLayoutStyle : inputStyle, value: fields.warningThresholdCny, onChange: function (e) { setField('warningThresholdCny', e.target.value); } })
            ),
            react.createElement('div', { style: fieldStyle },
              react.createElement('label', { style: labelStyle, htmlFor: 'dsb-threshold-usd' }, t('thresholdUsdLabel')),
              react.createElement('input', { id: 'dsb-threshold-usd', type: 'number', min: 0, step: 0.01, className: hostInputClass || undefined, style: hostInputClass ? inputLayoutStyle : inputStyle, value: fields.warningThresholdUsd, onChange: function (e) { setField('warningThresholdUsd', e.target.value); } })
            ),
            react.createElement('p', { style: hintStyle }, t('thresholdHint')),
            react.createElement('div', { style: rowStyle },
              react.createElement('button', { style: saving ? Object.assign({}, saveButtonStyle, disabledStyle) : saveButtonStyle, disabled: saving, onClick: onSave }, t('saveLabel')),
              react.createElement('button', { style: saving || !meta.hasOverrides ? Object.assign({}, ghostButtonStyle, disabledStyle) : ghostButtonStyle, disabled: saving || !meta.hasOverrides, onClick: onReset }, t('resetLabel'))
            ),
            saving ? react.createElement('p', { style: Object.assign({}, statusStyle, { color: 'var(--dsw-alias-label-tertiary, #888)' }) }, t('savingStatus'))
              : save.status === 'saved' ? react.createElement('p', { style: Object.assign({}, statusStyle, { color: 'var(--dsw-alias-state-success-primary, #2f9e44)' }) }, t('savedStatus'))
              : save.status === 'error' ? react.createElement('p', { style: Object.assign({}, statusStyle, { color: 'var(--dsw-alias-state-error-primary, #e53e3e)' }) }, save.message)
              : null,
            react.createElement('p', { style: hintStyle }, t('configSource'))
          ) : null
        );
      }

      // ── slot registrations ──────────────────────────────────────────────────

      // Sidebar footer readout, hidden when the sidebar is collapsed (rail mode).
      // 0.1.2: `locale:` puts the framework-synthesized `t` seat on the props.
      slots.inject('sidebar.footer.action', function () {
        return slots.register(
          { name: 'sidebar.footer.action', id: 'deepseek-balance', order: -1, locale: 'deepseek-balance' },
          function (props) {
            if (props && props.wide === false) return null;
            return react.createElement(BalanceDisplay, { t: props.t });
          }
        );
      });

      // Settings → Plugins → "Plugin configuration" tab card. The tab only
      // dispatches cards whose key is a settings namespace the Host serves;
      // the host half registers the `deepseek-balance` namespace (keyed slot
      // pairing), and this card edits settings through the host's thin-proxy
      // HTTP routes over ctx.settings. 0.1.2: the slot is keyed-kind, so the
      // options carry only `key` (+ the `locale:` seat) — list-style
      // id/order are not part of the keyed shape.
      slots.inject('settings.plugin.item', function () {
        return slots.register(
          {
            name: 'settings.plugin.item',
            key: 'deepseek-balance',
            locale: 'deepseek-balance',
          },
          function (props) {
            return react.createElement(BalanceMonitorCard, { t: props.t });
          }
        );
      });
    }

    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  },
});
