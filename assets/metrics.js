/* Optional analytics. Nothing is loaded on a local demo or without an ID, a policy and opt-in. */
(() => {
  'use strict';
  const get = selector => document.querySelector(selector);
  const number = get('meta[name="yandex-metrika-id"]').content.trim();
  const policy = get('meta[name="analytics-policy"]').content.trim();
  if (location.protocol !== 'https:' || !/^[1-9]\d{0,11}$/.test(number) || !policy) return;
  let policyUrl;
  try { policyUrl = new URL(policy,location.href); } catch { return; }
  if (policyUrl.origin !== location.origin) return;

  const id = Number(number);
  const key = 'trak.stats.' + id + '.1';
  const notice = get('#stats-notice');
  const settings = get('#stats-choice');
  const enable = get('#stats-yes');
  const disable = get('#stats-no');
  get('#stats-policy').href = get('#stats-more').href = policyUrl.href;
  get('.stats-settings').hidden = false;

  let current;
  try { current = localStorage.getItem(key); } catch { /* Ask on each visit if storage is blocked. */ }
  let started = false;
  function start() {
    if (started || current !== 'yes') return;
    started = true;
    const queue = function() { (queue.a ||= []).push(arguments); };
    queue.l = Date.now();
    window.ym ||= queue;
    const script = document.createElement('script');
    script.src = 'https://mc.yandex.ru/metrika/tag.js';
    script.async = true;
    document.head.append(script);
    window.ym(id, 'init', {clickmap:false, trackLinks:false, webvisor:false, accurateTrackBounce:true});
    const goal = name => {
      if (current === 'yes') window.ym(id,'reachGoal',name);
    };
    // Report intent only. Never pass the chat URL, phone number or request text.
    const targets = [
      ['a[href^="tel:"]','phone_click'],
      ['a[href^="https://wa.me/"]','whatsapp_click'],
      ['[data-max]','max_click'],
      ['a[href="https://transport.mos.ru/gruzoviki/reestr"]:not([data-check])','registry_open'],
      ['#rnis-portal','rnis_open'],
      ['.directions','office_route'],
      ['#copy-list','docs_copy_click']
    ];
    for (const name of ['callback_open','callback_sent','callback_error']) {
      document.addEventListener(name, () => goal(name));
    }
    document.addEventListener('click', event => {
      if (event.defaultPrevented) return;
      const hit = targets.find(([selector]) => event.target.closest(selector));
      if (hit) goal(hit[1]);
    }, true);
    for (const [selector, event] of [['#request-dialog','quote_open'],['#check-dialog','check_open']]) {
      const dialog = get(selector);
      new MutationObserver(() => { if (dialog.open) goal(event); })
        .observe(dialog,{ attributes:true, attributeFilter:['open'] });
    }
  }
  function decide(value) {
    current = value;
    try { localStorage.setItem(key, value); } catch { /* The decision applies to this page only. */ }
    notice.hidden = true;
    if (value === 'yes') start();
    else if (started) location.reload();
  }
  settings.addEventListener('click', () => {
    notice.hidden = false;
    (current === 'yes' ? enable : disable).focus({preventScroll:true});
  });
  disable.addEventListener('click', () => decide('no'));
  enable.addEventListener('click', () => decide('yes'));
  if (current === 'yes') start();
  else if (current !== 'no') notice.hidden = false;
})();
