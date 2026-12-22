(() => {
  'use strict';

  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const html = document.documentElement;
  const header = one('#header');
  const menu = one('#mobile-menu');
  const menuButton = one('.menu-toggle');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Эту метку знают только проверка и обратный звонок на открытой странице.
  // После перезагрузки получаем новую. Не передаём адрес страницы или поисковую фразу.
  const viewId = window.crypto?.randomUUID?.() || '';
  function visitHeaders() {
    let ref = '';
    try { ref = new URL(document.referrer).hostname; } catch { /* Прямой заход */ }
    const query = new URLSearchParams(location.search);
    const utm = query.get('utm_source')?.toLowerCase();
    const source = ['yandex_maps','yandex-maps','yandex_business'].includes(utm) ? 'maps' :
      utm === '2gis' || /(^|\.)2gis\.ru$/.test(ref) ? 'dgis' :
      query.has('yclid') || ['yandex_direct','direct_yandex'].includes(utm) || (utm === 'yandex' && query.get('utm_medium') === 'cpc') ? 'direct' :
      /(^|\.)yandex\.(ru|com)$|(^|\.)ya\.ru$/.test(ref) || utm === 'yandex' ? 'yandex' :
      /(^|\.)google\.(ru|com)$/.test(ref) || utm === 'google' ? 'google' : 'other';
    return {'X-Trak-View':viewId,'X-Trak-Source':source};
  }
  const requisites = one('#requisites');
  requisites.addEventListener('toggle', () => {
    if (requisites.open) requisites.scrollIntoView({block:'start',behavior:reduceMotion.matches ? 'instant' : 'smooth'});
  });
  if (location.hash === '#requisites') requisites.open = true;
  const hero = one('#top');
  const scene = one('.hero-scene');
  const planner = one('#route');
  const shift = one('.shift-line');
  const timeControl = one('.time-control');
  const timeButtons = all('[data-light-choice]');
  const periods = {
    day: { range: '07:00 — 23:00 мск', message: 'День' },
    night: { range: '23:00 — 07:00 мск', message: 'Ночь' },
    all: { range: 'Подходит дневной пропуск', message: 'Круглосуточно' }
  };
  let tripTime = hero.dataset.light;
  function setTime(value) {
    tripTime = value;
    const lighting = value === 'night' ? 'night' : 'day';
    hero.dataset.light = request.dataset.light = lighting;
    timeControl.dataset.light = value;
    for (const button of timeButtons) {
      const active = timeControl.contains(button) ? value : lighting;
      button.setAttribute('aria-pressed',String(button.dataset.lightChoice === active));
    }
    one('.shift-range').textContent = value === 'all' ? 'Круглосуточно' : periods[value].range;
    one('#request-hours').textContent = value === 'day' ? 'Ночной не нужен' : periods[value].range;
    refreshPrices(lighting);
    updateMessage();
  }
  shift.hidden = false;
  timeButtons.forEach(button => button.addEventListener('click', () => setTime(button.dataset.lightChoice)));
  const zones = {
    mkad: {
      name: 'МКАД',
      description: 'Можно ехать по МКАД и дальше в сторону центра до Третьего транспортного кольца. Само ТТК в зону не входит.'
    },
    ttk: {
      name: 'ТТК',
      description: 'Можно ехать по МКАД, по ТТК и дальше до Садового кольца. Само Садовое кольцо в зону не входит.'
    },
    sk: {
      name: 'СК',
      description: 'Можно ехать по МКАД, ТТК и Садовому кольцу. Пропуск также даёт доступ в центр Москвы внутри Садового кольца.'
    }
  };
  // Shareable links such as ?zone=ttk#route may open one of the three routes.
  const entryZone = new URLSearchParams(location.search).get('zone')?.toLowerCase();
  let routeZone = Object.hasOwn(zones, entryZone) ? entryZone : 'mkad';

  // Link the truck directly to viewport scrolling. The fallback changes just one
  // composited transform, with the same travel and no trailing easing loop.
  const lorry = one('.drive');
  const nativeScroll = CSS.supports('animation-timeline: scroll(root block)') &&
    CSS.supports('animation-range: 0px 10px');
  let heroHeight, roadLength, roadX, roadY;
  let scheduled = 0;
  let previousOffset = null;
  let previousTravel = -1;
  function updateHeader() {
    scheduled = 0;
    const offset = Math.max(0, window.scrollY);
    if (offset === previousOffset) return;
    if (!nativeScroll) {
      const progress = offset / Math.max(1, html.scrollHeight - window.innerHeight);
      const travel = reduceMotion.matches ? 0 : Math.min(1, offset / roadLength);
      header.style.setProperty('--read', Math.min(1, progress).toFixed(4));
      if (travel !== previousTravel) {
        lorry.style.transform = 'translate3d(' + (roadX * travel) + '%,' + (roadY * travel) + '%,0)';
        previousTravel = travel;
      }
    }
    if (previousOffset === null || (offset > 26) !== (previousOffset > 26)) header.classList.toggle('scrolled', offset > 26);
    if (previousOffset === null || (offset >= heroHeight) !== (previousOffset >= heroHeight)) hero.classList.toggle('passed', offset >= heroHeight);
    previousOffset = offset;
  }
  function measureRoad() {
    heroHeight = hero.offsetHeight;
    const compact = window.matchMedia('(max-width: 760px)').matches;
    roadLength = Math.round(heroHeight * (compact ? .72 : .64));
    // Stop when the left border of the visible road has passed the last wheel.
    const extraWidth = lorry.offsetWidth - scene.clientWidth;
    const crop = extraWidth * parseFloat(getComputedStyle(scene).getPropertyValue('--fit-x')) / 100;
    roadX = -102 + crop / lorry.offsetWidth * 100;
    roadY = -roadX * .118;
    if (nativeScroll) {
      lorry.style.setProperty('--trip-end', roadLength + 'px');
      lorry.style.setProperty('--trip-x', roadX + '%');
      lorry.style.setProperty('--trip-y', roadY + '%');
    }
    previousOffset = null;
    previousTravel = -1;
    updateHeader();
  }
  measureRoad();
  if ('ResizeObserver' in window) {
    const roadSize = new ResizeObserver(measureRoad);
    roadSize.observe(hero);
    roadSize.observe(scene);
  } else window.addEventListener('resize', measureRoad, { passive: true });
  window.addEventListener('scroll', () => {
    if (!scheduled) scheduled = requestAnimationFrame(updateHeader);
  }, { passive: true });
  reduceMotion.addEventListener('change', measureRoad);

  // Both wordmarks share one small animated cutout. Keep the last frame at rest.
  const brandLane = one('#brand-lane .road-runner');
  const driveDuration = 1050;
  html.style.setProperty('--drive-duration',driveDuration+'ms');
  let laneFrame = 0, lanePhase = 0, laneLast = 0, laneUntil = 0;
  let boostUntil = 0, boostTimer;
  const activeBrands = new Set();
  function paintLane(now) {
    laneFrame = 0;
    if (reduceMotion.matches) return;
    const remaining = Math.max(0, Math.min(1, (laneUntil-now)/420));
    const boost = Math.max(0,(boostUntil-now)/driveDuration);
    const speed = boost ? 1.7 + 4.2*Math.sin(Math.PI*boost) : activeBrands.size ? 1.7 : remaining*remaining;
    if (!speed) return;
    lanePhase = (lanePhase + Math.min(48,Math.max(0,now-laneLast))*speed/590) % 1;
    laneLast = now;
    brandLane.style.transform = 'scale(' + Math.pow(1.7,lanePhase).toFixed(4) + ')';
    laneFrame = requestAnimationFrame(paintLane);
  }
  function rollLane() {
    if (reduceMotion.matches) return;
    const now = performance.now();
    laneUntil = now+530;
    if (!laneFrame) {
      laneLast = now;
      laneFrame = requestAnimationFrame(paintLane);
    }
  }
  window.addEventListener('scroll',rollLane,{passive:true});
  const brands = all('.brand');
  for (const brand of brands) {
    brand.addEventListener('click',() => {
      if (reduceMotion.matches) return;
      clearTimeout(boostTimer);
      boostUntil = performance.now()+driveDuration;
      for (const mark of brands) mark.classList.add('driving');
      boostTimer = setTimeout(()=>brands.forEach(mark=>mark.classList.remove('driving')),driveDuration);
      rollLane();
    });
    for (const name of ['pointerenter','pointerleave','focus','blur']) {
      brand.addEventListener(name,event => {
        if (event.pointerType === 'touch') return;
        if (brand.matches(':hover,:focus-visible')) activeBrands.add(brand);
        else activeBrands.delete(brand);
        rollLane();
      });
    }
  }
  reduceMotion.addEventListener('change',() => {
    if (reduceMotion.matches) brandLane.style.removeProperty('transform');
    else rollLane();
  });

  // Reveal sections once. The entire page remains readable without animation support.
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const enter = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('arrived');
        enter.unobserve(entry.target);
      }
    });
    all('.risk, .planner, .work-photo, .timeline li, .faq-intro, .office, .coupon, .fleet-panel, .gift-link').forEach(el => enter.observe(el));

    // Drop the pin back onto the route each time it returns to view.
    const tracking = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) entry.target.classList.remove('tracking');
      else if (entry.intersectionRatio >= .25) entry.target.classList.add('tracking');
    }, { threshold: [0, .25] });
    tracking.observe(one('.rnis-art'));

    // The ribbons run only while the scene is visible, including on touch screens.
    const reviews = one('#reviews');
    const mapMotion = new IntersectionObserver(([entry]) => {
      reviews.classList.toggle('in-view',entry.isIntersecting);
    });
    mapMotion.observe(one('.review-scene',reviews));

    // Keep the focus frame on screen and pause the glowing lens when off screen.
    const camera = one('.camera-shot');
    const lens = new IntersectionObserver(([entry]) => {
      one('.risk').classList.toggle('exposed', entry.isIntersecting);
    }, { rootMargin: '64px 0px' });
    lens.observe(one('.risk'));
    {
      const card = one('.risk');
      const gloss = one('.risk-gloss', card);
      let pointerFrame = 0;
      function aim({clientX,clientY}) {
        if (pointerFrame || reduceMotion.matches) return;
        pointerFrame = requestAnimationFrame(() => {
          pointerFrame = 0;
          const box = card.getBoundingClientRect();
          const x = (clientX - box.left) / box.width - .5;
          const y = (clientY - box.top) / box.height - .5;
          gloss.style.setProperty('--spot-x', (clientX - box.left).toFixed(1) + 'px');
          gloss.style.setProperty('--spot-y', (clientY - box.top).toFixed(1) + 'px');
          camera.style.setProperty('--glint-x', (x * 235).toFixed(1) + '%');
          camera.style.setProperty('--glint-y', (y * 280).toFixed(1) + '%');
        });
      }
      card.addEventListener('pointermove',aim,{passive:true});
      card.addEventListener('pointerdown',aim,{passive:true});
    }
  }

  function showMenu(open) {
    menu.hidden = !open;
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    header.classList.toggle('menu-open', open);
    html.classList.toggle('menu-open', open);
    if (!open && menu.contains(document.activeElement)) menuButton.focus({preventScroll: true});
  }
  menuButton.addEventListener('click', () => showMenu(menu.hidden));
  document.addEventListener('click', event => {
    if (!menu.hidden && (event.target.closest('a') || !header.contains(event.target))) {
      if (!header.contains(event.target)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      showMenu(false);
    }
  }, true);
  document.addEventListener('keydown', event => {
    if (menu.hidden) return;
    if (event.key === 'Escape') {
      showMenu(false);
      menuButton.focus({preventScroll: true});
    }
    if (event.key === 'Tab') {
      const links = all('a,button', header).filter(element => element.getClientRects().length);
      if (event.shiftKey && document.activeElement === links[0]) {
        event.preventDefault();
        links.at(-1).focus();
      } else if (!event.shiftKey && document.activeElement === links.at(-1)) {
        event.preventDefault();
        links[0].focus();
      }
    }
  });
  window.matchMedia('(min-width:951px)').addEventListener('change', event => {
    if (event.matches && !menu.hidden) showMenu(false);
  });

  // Native dialogs manage focus, the Escape key and the inert background.
  const zoneDialog = one('#zone-dialog');
  const request = one('#request-dialog');
  const checkDialog = one('#check-dialog');
  function openDialog(dialog) {
    if (!menu.hidden) showMenu(false);
    html.classList.add('dialog-open');
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  for (const dialog of all('dialog')) {
    one('[data-close]', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      if (!one('dialog[open]')) html.classList.remove('dialog-open');
    });
    let outside = false;
    const onBackdrop = event => {
      const rect = dialog.getBoundingClientRect();
      return event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom);
    };
    dialog.addEventListener('pointerdown', event => { outside = onBackdrop(event); });
    dialog.addEventListener('click', event => {
      if (outside && onBackdrop(event)) dialog.close();
      outside = false;
    });
  }

  let selectedZone = 'mkad';
  function chooseZone(key) {
    selectedZone = key;
    one('#zone-title').textContent = 'Пропуск ' + zones[key].name;
    one('#zone-info').textContent = zones[key].description;
    all('[data-map-for]').forEach(image => { image.hidden = image.dataset.mapFor !== key; });
    all('[data-choice]').forEach(item => {
      item.setAttribute('aria-pressed', String(item.dataset.choice === key));
    });
  }
  all('[data-choice]').forEach(item => item.addEventListener('click', () => chooseZone(item.dataset.choice)));
  all('.pass-card').forEach(card => card.addEventListener('click', event => {
    event.preventDefault();
    chooseZone(card.dataset.zone);
    openDialog(zoneDialog);
  }));

  // Steer along the chord between the axles, smoothing out short bends. Delay
  // creating the mesh until the planner approaches the viewport.
  const city = one('.city');
  const model = one('#route-truck');
  const vehicleShade = one('#route-shadow');
  let drawTractor;
  function positionTruck(track,distance) {
    if (!drawTractor) {
      if (city.clientWidth < 480) model.width = model.height = 256;
      drawTractor = roadTractor.mount(model,vehicleShade);
    }
    const point = track.getPointAtLength(distance);
    const front = track.getPointAtLength(distance + 39);
    const rear = track.getPointAtLength(Math.max(0,distance - 39));
    const yaw = Math.atan2((front.y-rear.y) / roadTractor.tilt, front.x-rear.x);
    drawTractor(point.x,point.y,yaw);
  }
  let driveFrame = 0;
  const observeCity = 'IntersectionObserver' in window;
  let cityVisible = !observeCity;
  let entered = !observeCity;
  const travelled = one('.route-fill');
  function drive(key, animate) {
    cancelAnimationFrame(driveFrame);
    city.classList.add('placed');
    city.classList.toggle('travelling', animate && !reduceMotion.matches);
    const path = one('#drive-' + key);
    const length = path.getTotalLength();
    all('#guide-lines use').forEach(line => line.setAttribute('href','#drive-' + key));
    travelled.setAttribute('stroke-dasharray', length + ' ' + length);
    const start = performance.now();
    const duration = Math.max(1750,Math.min(2650,length*3.1));
    function paint(now) {
      const time = animate && !reduceMotion.matches ? Math.max(0, Math.min(1, (now-start)/duration)) : 1;
      const fraction = time * time * (3 - 2 * time);
      const distance = 70 + (length-110)*fraction;
      travelled.setAttribute('stroke-dashoffset', length - distance - 40);
      positionTruck(path, distance);
      if (time < 1) driveFrame = requestAnimationFrame(paint);
      else city.classList.remove('travelling');
    }
    paint(start);
  }
  chooseStop(routeZone, false);
  if (observeCity) {
    const arrival = new IntersectionObserver(([entry]) => {
      cityVisible = entry.isIntersecting && entry.intersectionRatio >= .32;
      if (!entry.isIntersecting) {
        cancelAnimationFrame(driveFrame);
        city.classList.remove('travelling', 'placed');
        entered = false;
      } else if (!entered && cityVisible) {
        entered = true;
        drive(routeZone,true);
      }
    }, {threshold: [0,.32]});
    arrival.observe(one('.city-view'));
  }

  function chooseStop(key, userChoice = true) {
    routeZone = key;
    if (userChoice) {
      entered = entered || cityVisible;
      one('input[name=zone][value="' + key + '"]', request).checked = true;
      updateMessage();
    }
    if (entered) drive(key, userChoice);
    planner.dataset.place = key;
    one('#plan-answer').textContent = 'Пропуск ' + zones[key].name;
    all('[data-stop], [data-place-choice]',planner).forEach(item => {
      const active = (item.dataset.stop || item.dataset.placeChoice) === key;
      item.setAttribute('aria-pressed', String(active));
    });
  }
  all('[data-stop], [data-place-choice]',planner).forEach(button => {
    button.addEventListener('click', () => chooseStop(button.dataset.stop || button.dataset.placeChoice));
  });
  planner.classList.add('ready');

  // A single set of controls edits the current route. Other routes stay in the same order.
  const trucks = one('#truck-count');
  const days = one('#day-count');
  const whatsapp = one('#wa-request');
  const baseURL = whatsapp.href;
  const money = permitPrices.rubles;
  const clientLabels = {person:'Физлицо', ip:'ИП', company:'Юрлицо'};
  const quantity = field => Math.min(Number(field.max), Math.max(1, Math.trunc(field.valueAsNumber) || 1));
  const checked = name => one('input[name="' + name + '"]:checked', request).value;
  const pick = (name, value) => { one('input[name="' + name + '"][value="' + value + '"]', request).checked = true; };
  const planRate = one('#plan-rate');
  const planIcon = one('.plan-unit use');
  const addRoute = one('#add-route');
  const routeLines = one('#route-lines');
  const fleet = one('#large-fleet');
  const directPayment = one('#direct-payment');
  const reviewSites = all('input[name="review-site"]');
  const discounts = one('#trip-discounts');
  const clientChoice = one('#client-choice');
  const fleetRows = all('.fleet-rates tbody tr');
  const form = one('#callback-form');
  const phone = one('#lead-phone');
  const firstName = one('#lead-name');
  const consent = one('#lead-agree');
  const sendLead = one('#send-lead');
  const leadError = one('#lead-error');
  const heading = one('#request-title');
  const returnToTrip = one('#calc-back');
  let activeLine = 0;
  let items = [];
  let directCall = false;
  let title = 'Оформить пропуск';
  let sending = false;
  let revision = null;

  function currentLine() {
    const term = checked('term');
    return {zone:checked('zone'), term, period:tripTime, count:quantity(trucks),
      ...(term === 'short' ? {days:quantity(days)} : {})};
  }
  function pricing() {
    return {client:checked('client'), largeFleet:fleet.checked, directPayment:directPayment.checked,
      reviewSites:reviewSites.filter(field => field.checked).map(field => field.value)};
  }
  function selection() {
    return directCall ? {items:[],client:checked('client')} : {items,...pricing()};
  }
  function renderRoutes() {
    routeLines.hidden = items.length < 2;
    addRoute.hidden = items.length >= 12;
    if (routeLines.hidden) { routeLines.replaceChildren(); return; }
    while (routeLines.childElementCount > items.length) routeLines.lastElementChild.remove();
    items.forEach((item,index) => {
      let row = routeLines.children[index];
      if (!row) {
        row = document.createElement('div');
        const edit = document.createElement('button');
        const remove = document.createElement('button');
        edit.type = remove.type = 'button';
        edit.addEventListener('click', () => selectLine(index));
        remove.textContent = '×';
        remove.setAttribute('aria-label','Удалить маршрут ' + (index + 1));
        remove.addEventListener('click', () => {
          items.splice(index,1);
          selectLine(index < activeLine ? activeLine-1 : Math.min(activeLine,items.length-1));
          if (routeLines.hidden) addRoute.focus({preventScroll:true});
        });
        row.append(edit,remove);
        routeLines.append(row);
      }
      const edit = row.firstElementChild;
      edit.textContent = permitPrices.routeText(item);
      edit.setAttribute('aria-pressed',String(index === activeLine));
    });
  }
  function selectLine(index) {
    activeLine = index;
    const item = items[index];
    pick('zone',item.zone);
    pick('term',item.term);
    trucks.value = item.count;
    days.value = item.days ?? 1;
    if (routeZone !== item.zone) chooseStop(item.zone,false);
    setTime(item.period);
    if (!routeLines.hidden) routeLines.children[index].firstElementChild.focus({preventScroll:true});
  }
  addRoute.addEventListener('click', () => {
    if (items.length >= 12) return;
    items.push({...currentLine(), count:1});
    selectLine(items.length-1);
    request.scrollTop = Math.max(0,routeLines.offsetTop + routeLines.offsetHeight - 174);
  });
  for (const control of [fleet,directPayment,...reviewSites]) control.addEventListener('change',updateMessage);
  discounts.addEventListener('toggle', () => {
    if (discounts.open && request.open && request.dataset.step === 'trip') {
      const gap = discounts.getBoundingClientRect().top - one('.calc-dock').getBoundingClientRect().bottom - 6;
      if (gap > 0) request.scrollBy({top:gap,behavior:reduceMotion.matches ? 'instant' : 'smooth'});
    }
  });

  function updateMessage() {
    const item = currentLine();
    items[activeLine] = item;
    const {term,zone} = item;
    const hasAnnual = items.some(line => line.term === 'year');
    directPayment.parentElement.hidden = directPayment.disabled = !hasAnnual;
    if (!hasAnnual) directPayment.checked = false;
    const options = pricing();
    const summary = permitPrices.order(items,options);
    const unit = term === 'year' ? summary.annualUnit : permitPrices.tariffs.short;
    one('#day-quantity').hidden = term === 'year';
    for (const field of [trucks,days]) {
      one('[data-delta="-1"]',field.parentNode).disabled = quantity(field) <= 1;
      one('[data-delta="1"]',field.parentNode).disabled = quantity(field) >= Number(field.max);
    }
    fleet.parentElement.hidden = summary.count > permitPrices.fleetLimit && !fleet.checked;
    for (const row of fleetRows) {
      const active = !summary.negotiated && summary.annualCount >= Number(row.dataset.min) &&
        summary.annualCount <= Number(row.dataset.maxCount);
      for (const cell of all('button',row)) cell.classList.toggle('selected-rate', active && cell.dataset.fleetType === options.client);
    }
    const hint = [zones[zone].name,periods[tripTime].message,term === 'year' ? 'Годовой' : 'Разовый'].join(' · ');
    planRate.textContent = summary.negotiated ? 'Цена по запросу' : money(unit) + ' за авто';
    planRate.parentElement.title = hint;
    planRate.parentElement.setAttribute('aria-label',hint + ' · ' + planRate.textContent);
    planIcon.setAttribute('href', {day:'#sun',night:'#moon',all:'#clock'}[tripTime]);
    for (const tile of all('[data-rate]')) {
      if (tile.dataset.rate === term && (term === 'short' || options.client === 'person')) tile.setAttribute('aria-current','true');
      else tile.removeAttribute('aria-current');
    }
    const total = one('#quote-total');
    const price = summary.negotiated ? 'Договорная' : money(summary.total);
    if (total.textContent !== price) {
      total.textContent = price;
      total.classList.toggle('negotiated',summary.negotiated);
      if (request.open && !reduceMotion.matches && total.animate) {
        total.animate([{ transform:'translateY(4px)',opacity:.68 },{ transform:'none',opacity:1 }],{duration:215,easing:'ease-out'});
      }
    }
    const extras = summary.paymentSaving + summary.bonus;
    const extraTotal = one('#extra-total');
    extraTotal.classList.toggle('applied',extras>0);
    extraTotal.textContent = summary.negotiated ? 'По согласованию' : extras ? '−' + money(extras) :
      'до ' + money((hasAnnual ? permitPrices.paymentDiscount : 0) + permitPrices.reviewDiscount*reviewSites.length);
    const saving = one('#quote-saving');
    saving.hidden = !summary.savings;
    if (summary.savings) {
      const amount = 'Выгода ' + money(summary.savings);
      if (saving.textContent !== amount && request.open && !reduceMotion.matches) {
        saving.animate?.([{opacity:0,transform:'scale(.8)'},{opacity:1,transform:'scale(1.06)',offset:.6},{transform:'scale(1)'}],
          {duration:395,easing:'ease-out'});
      }
      saving.textContent = amount;
      saving.setAttribute('aria-label','Ваша экономия ' + money(summary.savings));
    }
    const tax = options.client === 'company' ? 'с НДС' : options.client === 'ip' ? 'без НДС' : '';
    const formula = summary.negotiated ? 'Для парка свыше 50 машин' :
      summary.annualCount && summary.shortCount ?
        money(summary.annualUnit) + ' × ' + summary.annualCount + ' + ' + money(permitPrices.tariffs.short) + ' × ' + summary.shortCount :
      summary.count === 1 && !extras && term === 'short' ? '1–10 дней по одной цене' :
      summary.count === 1 && !extras && !tax ? 'Два разовых в подарок' :
      money(unit) + ' × ' + summary.count + ' авто' + (tax && term==='year' ? ' ' + tax : '');
    one('#quote-math').textContent = formula + (!summary.negotiated && extras ? ' − ' + money(extras) : '');
    renderRoutes();
    const detail = [clientLabels[options.client],summary.annualCount ? tax : '',options.directPayment ? 'Карта или наличные' : ''];
    const notes = [detail.filter(Boolean).join(' · '),...items.map(permitPrices.routeText)];
    if (summary.fleetSaving) notes.push('Скидка за парк ' + money(summary.fleetSaving) + ' уже в цене.');
    if (summary.annualCount) notes.push('К годовому — два разовых в подарок.');
    if (summary.bonus) notes.push('Скидку за отзывы ' + (summary.negotiated ? '' : money(summary.bonus) + ' ') + 'подтвердит менеджер.');
    one('#quote-caption').textContent = directCall ? 'Оставьте телефон, чтобы обсудить поездку с менеджером.' : notes.join('\n');
    const greeting = directCall ? 'Здравствуйте! Нужна консультация по пропуску в Москву.' :
      'Здравствуйте! Помогите оформить пропуск в Москву.\n' + permitPrices.requestText(selection());
    whatsapp.href = baseURL + '?text=' + encodeURIComponent(greeting);
  }

  function showStep(step) {
    const trip = step === 'trip';
    const contact = step === 'contact';
    request.dataset.step = step;
    one('#trip-step').hidden = !trip;
    one('#lead-done').hidden = trip || contact;
    one('.quick-channels',request).hidden = !(trip || contact);
    form.hidden = !contact;
    one('#quote-panel').hidden = directCall || (!trip && !contact);
    clientChoice.hidden = !trip && !(contact && directCall);
    returnToTrip.hidden = !contact || directCall;
    one('#attach-route').hidden = !directCall;
    one('.calc-progress',request).hidden = directCall || (!trip && !contact);
    heading.textContent = trip ? title : contact ? 'Обратный звонок' : 'Заявка отправлена';
    leadError.hidden = true;
    phoneStatus();
    nameStatus();
    consentStatus();
    if (request.open) heading.focus({preventScroll:true});
    request.scrollTop = 0;
    if (contact) document.dispatchEvent(new Event('callback_open'));
  }
  // Scale the original road cutouts about the vanishing point without restarting the stripes.
  const nextStep = one('#to-callback');
  const priceLink = one('#price-calc');
  const drives = new Map();
  function runners(button) {
    return button.getAnimations?.({subtree:true}).filter(a => a.animationName === 'road-forward') || [];
  }
  function roadSpeed(button) {
    if (drives.has(button) || reduceMotion.matches) return;
    const speed = button.disabled ? 4.2 : button.matches(':hover,:focus-visible') ? 2.25 : 1;
    for (const animation of runners(button)) animation.updatePlaybackRate?.(speed);
  }
  for (const button of all('.road-action')) {
    for (const type of ['pointerenter','pointerleave','focus','blur']) {
      button.addEventListener(type, () => roadSpeed(button));
    }
  }
  function driveRoad(button) {
    if (reduceMotion.matches) return Promise.resolve(true);
    if (drives.has(button)) return Promise.resolve(false);
    return new Promise(resolve => {
      button.classList.add('driving');
      button.setAttribute('aria-busy','true');
      const lanes = runners(button);
      const start = performance.now();
      const entrySpeed = button.matches(':hover,:focus-visible') ? 2.25 : 1;
      let frame;
      const accelerate = now => {
        const progress = Math.min(1,Math.max(0,now-start)/(driveDuration*.72));
        const speed = entrySpeed + (7.4-entrySpeed)*progress*progress*(3-2*progress);
        for (const lane of lanes) lane.updatePlaybackRate?.(speed);
        if (progress < 1) frame = requestAnimationFrame(accelerate);
      };
      frame = requestAnimationFrame(accelerate);
      const finish = (completed=false) => {
        clearTimeout(timer);
        cancelAnimationFrame(frame);
        drives.delete(button);
        button.classList.remove('driving');
        button.removeAttribute('aria-busy');
        roadSpeed(button);
        resolve(completed);
      };
      const timer = setTimeout(()=>finish(true),driveDuration);
      drives.set(button,finish);
    });
  }
  reduceMotion.addEventListener('change',() => {
    if (reduceMotion.matches) for (const finish of drives.values()) finish(true);
  });
  nextStep.addEventListener('click',async () => {
    if (reduceMotion.matches) return showStep('contact');
    if (await driveRoad(nextStep) && request.open && request.dataset.step === 'trip') showStep('contact');
  });
  function editTrip() {
    directCall = false;
    updateMessage();
    showStep('trip');
  }
  returnToTrip.addEventListener('click',editTrip);
  one('#attach-route').addEventListener('click',editTrip);
  one('#lead-finish').addEventListener('click',() => request.close());
  function showQuote(source, zone) {
    title = ['price','route','fleet'].includes(source) ? 'Расчёт стоимости' : 'Оформить пропуск';
    if (zoneDialog.open) zoneDialog.close();
    if (sending) { openDialog(request); return; }
    directCall = source === 'callback';
    if (source === 'fleet') { fleet.checked = true; pick('term','year'); }
    if (source === 'payment') {
      if (!items.some(line => line.term === 'year')) pick('term','year');
      directPayment.checked = true;
      discounts.open = false;
    }
    pick('zone', zone);
    if (zone !== routeZone) chooseStop(zone,false);
    updateMessage();
    showStep(directCall ? 'contact' : 'trip');
    openDialog(request);
  }

  // Only send contact details after the server confirms that delivery is configured.
  const phoneField = one('.phone-field',form);
  const phoneHint = one('#phone-hint');
  function phoneStatus(revealError=false) {
    const raw = phone.value.trim();
    const number = permitPrices.phoneNumber(raw);
    const invalid = revealError && !number;
    phoneField.classList.toggle('is-complete',!!number);
    hint(phone,phoneHint,invalid);
    phoneHint.textContent = !invalid ? '' : !raw ? 'Введите номер для обратного звонка.' :
      /^\+7/.test(raw) ? 'Проверьте номер. После +7 должно быть 10 цифр.' :
      'Проверьте номер и код страны. Для международного номера начните с +.';
    return number;
  }
  function formatPhone() {
    const entry = permitPrices.formatPhoneInput(phone.value,phone.selectionStart ?? phone.value.length);
    if (entry.value !== phone.value) {
      phone.value = entry.value;
      phone.setSelectionRange(entry.caret,entry.caret);
    }
    phoneStatus(!phoneHint.hidden);
  }
  // When the caret is next to a separator, delete the neighbouring digit as well.
  phone.addEventListener('beforeinput',event => {
    const pos = phone.selectionStart;
    if (pos == null || pos !== phone.selectionEnd || !phone.value.startsWith('+7') || event.isComposing) return;
    const text = phone.value;
    if (event.inputType === 'deleteContentBackward') {
      let start = pos;
      while (start > 0 && /[ ()-]/.test(text[start-1])) start--;
      if (start === 2 && pos === text.length) phone.setSelectionRange(0,pos);
      else if (start && start < pos) phone.setSelectionRange(start-1,pos);
    } else if (event.inputType === 'deleteContentForward') {
      let end = pos;
      while (end < text.length && /[ ()-]/.test(text[end])) end++;
      if (end > pos && end < text.length) phone.setSelectionRange(pos,end+1);
    }
  });
  phone.addEventListener('input',event => { if (!event.isComposing) formatPhone(); });
  phone.addEventListener('compositionend',formatPhone);
  // Adding a hint on blur can move the tapped button before the browser fires click.
  // Reveal errors together on submit, then clear each one while the visitor edits.
  function hint(field,message,show) {
    field.setAttribute('aria-invalid',String(show));
    field.closest('.lead-field,.consent-row').classList.toggle('has-error',show);
    message.hidden = !show;
  }
  function nameStatus(reveal=false) {
    const name = firstName.value.trim();
    const valid = !name || /^[\p{L}\p{M} .’'-]{1,60}$/u.test(name);
    hint(firstName,one('#name-hint'),reveal && !valid);
    return valid;
  }
  function consentStatus(reveal=false) {
    hint(consent,one('#consent-hint'),reveal && !consent.checked);
  }
  firstName.addEventListener('input',()=>nameStatus(!one('#name-hint').hidden));
  consent.addEventListener('change',()=>consentStatus());
  form.addEventListener('input',()=>{ leadError.hidden = true; });
  form.addEventListener('submit',async event => {
    event.preventDefault();
    if (sending) return;
    leadError.hidden = true;
    const number = phoneStatus(true);
    const validName = nameStatus(true);
    consentStatus(true);
    const invalid = !number ? phone : !validName ? firstName : !consent.checked ? consent : null;
    if (invalid) {
      invalid.focus({preventScroll:true});
      invalid.closest('.lead-field,.consent-row').scrollIntoView({block:'nearest',behavior:'instant'});
      return;
    }
    const name = firstName.value.trim();
    sending = true;
    const lead = {...selection(), phone:number, name, consent:consent.checked,
      consentVersion:one('#consent-text').dataset.version};
    const controls = all('input,button',form).concat(returnToTrip,...all('input',clientChoice));
    for (const control of controls) control.disabled = true;
    form.setAttribute('aria-busy','true');
    one('span',sendLead).textContent = 'Отправляем…';
    const animation = driveRoad(sendLead);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(),16000);
    const options = {cache:'no-store', credentials:'omit', redirect:'error', signal:controller.signal};
    let notice = 'Сейчас заказать звонок не получается. Позвоните или напишите нам напрямую.';
    try {
      if (!/^https?:$/.test(location.protocol)) throw new Error();
      const ready = await fetch(form.action,options);
      if (!ready.ok || (await ready.json()).ready !== true) throw new Error();
      const data = JSON.stringify(lead);
      // Reusing the ID protects a retry after an interrupted response.
      if (revision?.body !== data) revision = {body:data, id:crypto.randomUUID()};
      notice = 'Не удалось подтвердить отправку. Попробуйте ещё раз или свяжитесь с нами напрямую.';
      const res = await fetch(form.action, {...options,method:'POST',
        headers:{...visitHeaders(),'Content-Type':'application/json','Idempotency-Key':revision.id},body:data});
      if (res.status === 429) notice = 'Слишком много попыток. Попробуйте позже или позвоните нам.';
      if (!res.ok || (await res.json()).delivered !== true) throw new Error();
      await animation;
      document.dispatchEvent(new Event('callback_sent'));
      phone.value = firstName.value = '';
      phoneStatus();
      consent.checked = false;
      if (!directCall) {
        for (const field of [directPayment,...reviewSites]) field.checked = false;
        discounts.open = false;
        updateMessage();
      }
      revision = null;
      showStep('done');
    } catch {
      await animation;
      leadError.textContent = notice;
      leadError.hidden = false;
      leadError.scrollIntoView({block:'nearest',behavior:'instant'});
      document.dispatchEvent(new Event('callback_error'));
    } finally {
      clearTimeout(timeout);
      for (const control of controls) control.disabled = false;
      form.removeAttribute('aria-busy');
      one('span',sendLead).textContent = 'Перезвоните мне';
      roadSpeed(sendLead);
      sending = false;
      if (!request.open) revision = null;
    }
  });
  request.addEventListener('close', () => {
    drives.get(nextStep)?.();
    drives.get(sendLead)?.();
    phone.value = firstName.value = '';
    consent.checked = false;
    phoneStatus();
    nameStatus();
    consentStatus();
    revision = null;
  });
  const privacy = one('#privacy-dialog');
  for (const link of all('[data-privacy]')) link.addEventListener('click', () => {
    const agree = link.dataset.privacy === 'consent';
    one('#consent-text').hidden = !agree;
    one('#policy-text').hidden = agree;
    one('#privacy-title').textContent = agree ? 'Согласие на обработку данных' : 'Политика обработки данных';
    openDialog(privacy);
  });

  // An installed phone app can open directly, without the intermediate wa.me page.
  const waHelp = one('#wa-help');
  const alternative = one('#wa-fallback');
  let fallbackTimer;
  function dismissHelp() {
    clearTimeout(fallbackTimer);
    waHelp.hidden = true;
  }
  one('button',waHelp).addEventListener('click',dismissHelp);
  document.addEventListener('visibilitychange',dismissHelp);
  for (const link of all('a[href^="https://wa.me/"]')) {
    if (link === alternative) continue;
    link.addEventListener('click',event => {
      if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      const number = link.pathname.slice(1);
      const message = new URL(link.href).searchParams.get('text');
      const params = 'phone=' + number + (message ? '&text=' + encodeURIComponent(message) : '');
      const native = 'whatsapp://send?' + params;
      const web = 'https://api.whatsapp.com/send?' + params;
      const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      dismissHelp();
      const dialog = link.closest('dialog');
      (dialog || document.body).append(waHelp);
      alternative.href = mobile ? web : native;
      one('span',alternative).textContent = mobile ? 'Открыть в браузере' : 'Открыть в приложении';
      alternative.target = mobile ? '_blank' : '_self';
      fallbackTimer = setTimeout(() => {
        if (!document.hidden && (!dialog || dialog.open)) {
          waHelp.hidden = false;
          fallbackTimer = setTimeout(dismissHelp,14000);
        }
      },1500);
      if (mobile) {
        event.preventDefault();
        location.href = native;
      }
    });
  }
  for (const dialog of all('dialog')) dialog.addEventListener('close',dismissHelp);
  alternative.addEventListener('click',dismissHelp);

  for (const field of [trucks,days]) {
    const commit = () => { field.value = quantity(field); updateMessage(); };
    field.addEventListener('input', () => {
      if (field.value && !field.validity.valid) field.value = quantity(field);
      updateMessage();
    });
    field.addEventListener('blur', commit);
    field.addEventListener('keydown', event => { if (event.key === 'Enter') field.blur(); });
    all('[data-delta]',field.parentNode).forEach(button => button.addEventListener('click', () => {
      field.value = quantity(field) + Number(button.dataset.delta);
      commit();
    }));
  }
  all('input[type="radio"]',request).forEach(radio => radio.addEventListener('change', () => {
    if (radio.name === 'zone') chooseStop(radio.value,false);
    if (radio.name === 'client') setApplicant(radio.value);
    updateMessage();
  }));
  // Only the cover button has a departure sequence. The request opens as the truck leaves.
  const launch = one('.truck-button');
  const tractor = one('.tractor',launch);
  let ignition;
  function ignite(fast=false) {
    if (reduceMotion.matches) return;
    ignition ??= createIgnition(one('.jet',launch),tractor);
    ignition.start(fast);
  }

  // Give touch screens a short equivalent of hover. Group effects start in
  // reading order. Scrolling and activation keep their normal browser behavior.
  const touchLayout = matchMedia('(hover: none), (pointer: coarse), (max-width: 760px)');
  const checkButton = one('.check-button');
  one('.through-lens',checkButton).dataset.caption = one('.check-caption',checkButton).textContent;
  const scenes = all('.truck-button, .check-button, .pass-card, .fact, .risk, .work-photo, .rnis-art, .pay-coupon');
  const cues = new Map();
  function clearCue(element) {
    clearTimeout(cues.get(element));
    cues.delete(element);
    element.classList.remove('motion-cue');
  }
  function playCue(element, delay=0, repeat=false) {
    if (reduceMotion.matches || element.classList.contains('running')) return;
    if (cues.has(element) && !repeat) return;
    clearTimeout(cues.get(element));
    const show = () => {
      if (repeat && element.classList.contains('motion-cue') && element.matches('.fact')) {
        element.getAnimations?.({subtree:true}).forEach(animation=>{
          if (animation.animationName) animation.currentTime=0;
        });
      }
      element.classList.add('motion-cue');
      if (element === launch) ignite();
      const duration=element.matches('.rnis-art') ? 2900 : element.matches('.fact') ? 1560 : 1350;
      cues.set(element,setTimeout(()=>clearCue(element),duration));
    };
    if (delay) cues.set(element,setTimeout(show,delay));
    else show();
  }
  let cuesInView;
  function watchCues() {
    cuesInView?.disconnect();
    scenes.forEach(clearCue);
    if (!touchLayout.matches || reduceMotion.matches || !('IntersectionObserver' in window)) return;
    const active=new Set();
    const nextStart={fact:0,zone:0};
    cuesInView=new IntersectionObserver(entries=>{
      const now=performance.now();
      for (const {target,isIntersecting,intersectionRatio} of entries) {
        if (!isIntersecting) {
          active.delete(target);
          clearCue(target);
        } else if (intersectionRatio>=.46 && !active.has(target)) {
          active.add(target);
          // Two rows can enter on adjacent frames. Keep one schedule per group.
          const group=target.matches('.fact') ? 'fact' : target.matches('.pass-card') ? 'zone' : '';
          const start=group ? Math.max(now,nextStart[group]) : now;
          if (group) nextStart[group]=start+(group==='fact' ? 175 : 210);
          playCue(target,start-now + (target===checkButton ? 830 : 0));
        }
      }
    }, {rootMargin:'-40px 0px -64px', threshold:[0,.46]});
    scenes.forEach(scene=>cuesInView.observe(scene));
  }
  for (const element of scenes) {
    element.addEventListener('pointerenter',event=>{
      if (event.pointerType==='mouse' && element.matches('.fact, .truck-button, .check-button')) playCue(element,0,true);
    });
    element.addEventListener('pointerdown',event=>{
      if (event.pointerType!=='mouse' && element!==launch) playCue(element,0,true);
    }, {passive:true});
  }
  launch.addEventListener('focus',()=>{ if (launch.matches(':focus-visible')) playCue(launch); });
  checkButton.addEventListener('focus',()=>{ if (checkButton.matches(':focus-visible')) playCue(checkButton); });
  touchLayout.addEventListener('change',watchCues);
  reduceMotion.addEventListener('change',watchCues);
  watchCues();

  let launchTimeout;
  function cancelLaunch() {
    clearTimeout(launchTimeout);
    ignition?.stop();
    launch.classList.remove('running');
    launch.removeAttribute('aria-busy');
  }
  function finishLaunch() {
    if (!launch.classList.contains('running')) return;
    cancelLaunch();
    if (one('dialog[open]') || !menu.hidden) return;
    launch.classList.add('departed');
    request.classList.add('from-hero');
    showQuote('', routeZone);
  }
  reduceMotion.addEventListener('change',()=>{
    if (reduceMotion.matches) {
      ignition?.stop();
      finishLaunch();
    }
  });
  request.addEventListener('close', () => {
    launch.classList.remove('departed');
    request.classList.remove('from-hero');
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (launch.classList.contains('running')) cancelLaunch();
      drives.get(priceLink)?.();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (launch.classList.contains('running') && !launch.contains(event.target)) cancelLaunch();
    if (!priceLink.contains(event.target)) drives.get(priceLink)?.();
    if (!nextStep.contains(event.target)) drives.get(nextStep)?.();
  });
  tractor.addEventListener('animationend', event => {
    if (event.target === tractor && event.animationName === 'takeoff') finishLaunch();
  });
  all('[data-request]').forEach(link => link.addEventListener('click', async event => {
    event.preventDefault();
    if (link === priceLink && !reduceMotion.matches) {
      if (!await driveRoad(link) || one('dialog[open]') || !menu.hidden) return;
    }
    if (link === launch && !reduceMotion.matches) {
      if (launch.classList.contains('running')) return;
      clearCue(launch);
      launch.classList.add('running');
      launch.setAttribute('aria-busy','true');
      launchTimeout = setTimeout(finishLaunch, 1210);
      ignite(true);
      return;
    }
    if (link.dataset.rate) pick('term',link.dataset.rate);
    if (link.hasAttribute('data-personal')) { pick('client','person'); setApplicant('person'); }
    showQuote(link.dataset.request, link.dataset.request === 'selected' ? selectedZone : routeZone);
  }));
  for (const cell of all('[data-fleet-type]')) cell.addEventListener('click', () => {
    const row = cell.closest('tr');
    const lower = Number(row.dataset.min);
    const upper = Number(row.dataset.maxCount);
    const others = items.reduce((sum,line,index) => index !== activeLine && line.term === 'year' ? sum+line.count : sum,0);
    if (others+quantity(trucks) < lower || others+quantity(trucks) > upper) trucks.value = Math.max(1,lower-others);
    fleet.checked = false;
    pick('term','year');
    pick('client',cell.dataset.fleetType);
    setApplicant(cell.dataset.fleetType);
    showQuote('price',routeZone);
  });
  function refreshPrices(period) {
    for (const button of all('[data-rate-light]')) {
      button.setAttribute('aria-pressed',String(button.dataset.rateLight === period));
    }
    one('#rate-basis').textContent = period === 'night'
      ? 'Ночной пропуск действует с 23:00 до 07:00. Если есть дневной, отдельный ночной не нужен.'
      : 'Дневной пропуск действует и ночью. Отдельный ночной оформлять не нужно.';
  }
  all('[data-rate-light]').forEach(button => button.addEventListener('click', () => setTime(button.dataset.rateLight)));
  pick('zone',routeZone);
  setTime(tripTime);

  // Personalised list. Only the visible items are included in the copied text.
  const applicants = all('[data-applicant]');
  const checkBoxes = all('.paper-list input');
  const docCount = one('#doc-count');
  const docProgress = one('#doc-progress');
  const listButton = one('#copy-list');
  const fallback = one('#doc-fallback');
  const circumstances = all('.circumstances input');
  const visiblePapers = () => checkBoxes.filter(item => !item.closest('label').hidden);
  let applicant = 'person';
  let listTimeout;
  function refreshChecklist() {
    for (const item of all('[data-paper]')) {
      const match = item.dataset.paper;
      const option = circumstances.find(input => input.id === match);
      item.hidden = option ? !option.checked : (applicant === 'person' ? 'person' : 'business') !== match;
    }
    const items = visiblePapers();
    const done = items.filter(item => item.checked).length;
    docCount.textContent = done === items.length ? 'Всё готово' : done + ' из ' + items.length;
    docProgress.max = items.length;
    docProgress.value = done;
    fallback.hidden = true;
    clearTimeout(listTimeout);
    one('span', listButton).textContent = 'Скопировать список';
  }
  function setApplicant(value) {
    applicant = value;
    for (const button of applicants) {
      button.setAttribute('aria-pressed',String(button.dataset.applicant === applicant));
    }
    refreshChecklist();
  }
  for (const button of applicants) {
    button.addEventListener('click', () => {
      setApplicant(button.dataset.applicant);
      pick('client',applicant);
      updateMessage();
    });
  }
  for (const input of [...checkBoxes,...circumstances]) input.addEventListener('change',refreshChecklist);
  listButton.addEventListener('click', async () => {
    const title = 'Документы на пропуск — ' + clientLabels[applicant];
    const items = visiblePapers().map(item => (item.checked ? '✓ ' : '□ ') + item.nextElementSibling.textContent.trim());
    const list = [title,...items,one('.paper-note').textContent.trim(),'https://transport.mos.ru/gruzoviki/ovnesenii'].join('\n');
    try {
      await navigator.clipboard.writeText(list);
      one('span',listButton).textContent = 'Список скопирован';
      clearTimeout(listTimeout);
      listTimeout = setTimeout(refreshChecklist,2600);
    } catch {
      fallback.hidden = false;
      fallback.value = list;
      fallback.focus();
      fallback.select();
      one('span',listButton).textContent = 'Скопируйте выделенный текст';
    }
  });
  setApplicant(checked('client'));

  // A direct registry link stays available independently of the lookup service.
  const checkLink = one('#manual-check');
  const checkBase = checkLink.href;
  const permitForm = one('#permit-form');
  const permitInput = one('#permit-key');
  const permitTail = one('#permit-tail');
  const permitEntry = one('.permit-entry',permitForm);
  const permitFields = [permitInput,permitTail];
  const permitSubmit = one('[type="submit"]',permitForm);
  const permitOutput = one('#permit-output');
  const permitError = one('#permit-error');
  const permitQuote = one('#permit-quote');
  const recovery = one('#permit-recovery');
  const targetPass = one('#permit-target');
  let matchNumber = '';
  const permitLead = one('.dialog-lead',checkDialog);
  const manualLead = permitLead.textContent;
  const fetchSettings = {cache:'no-store', credentials:'omit', mode:'same-origin', redirect:'error'};
  let permitMode = 'plate';
  let searchController, configController;

  function checking(busy) {
    permitSubmit.disabled = busy;
    for (const field of permitFields) field.readOnly = busy;
    permitForm.setAttribute('aria-busy',String(busy));
    one('span',permitSubmit).textContent = busy ? 'Проверяем…' : 'Проверить пропуск';
  }
  function resetResult() {
    searchController?.abort();
    searchController = null;
    checking(false);
    permitOutput.replaceChildren();
    permitQuote.hidden = permitError.hidden = recovery.hidden = true;
    for (const field of permitFields) field.removeAttribute('aria-invalid');
  }
  function permitProblem(text, invalidField) {
    permitError.textContent = text;
    permitError.hidden = false;
    if (invalidField) {
      invalidField.setAttribute('aria-invalid','true');
      invalidField.focus();
    }
  }
  const readableDate = date => date.split('-').reverse().join('.');
  function remaining(days) {
    if (!days) return 'Последний день';
    const word = days % 100 >= 11 && days % 100 <= 14 ? 'дней' :
      days % 10 === 1 ? 'день' : [2,3,4].includes(days % 10) ? 'дня' : 'дней';
    return 'До окончания ' + days + ' ' + word;
  }
  function permitNode(tag, text, style) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (style) node.className = style;
    return node;
  }
  function passCard(pass) {
    const labels = {active:'Действует', expired:'Срок истёк', future:'Ещё не действует',
      cancelled:'Аннулирован', inactive:'Не действует', unknown:'Уточните статус в реестре'};
    const card = permitNode('article', '', 'permit-card');
    card.dataset.state = pass.state;
    const head = permitNode('div','','permit-status');
    head.append(permitNode('strong',labels[pass.state]));
    if (pass.state === 'active') head.append(permitNode('b',remaining(pass.daysLeft)));
    if (pass.cancelled && pass.state === 'cancelled') head.append(permitNode('b',readableDate(pass.cancelled)));
    const parts = [pass.zone, pass.period, pass.type].filter(Boolean).join(' · ');
    card.append(head,permitNode('h3',parts || 'Грузовой пропуск'));
    if (pass.start || pass.end) card.append(permitNode('p',[
      pass.start && 'С ' + readableDate(pass.start), pass.end && 'по ' + readableDate(pass.end)
    ].filter(Boolean).join(' ')));
    const numberParts = pass.plate && permitQuery.parts('plate',pass.plate);
    const plate = numberParts?.suffix ? numberParts.main + ' ' + numberParts.suffix : pass.plate;
    card.append(permitNode('small',[plate, pass.number && '№ ' + pass.number].filter(Boolean).join(' · ')));
    return card;
  }
  function showPermits({passes,checkedAt,test}) {
    const result = document.createDocumentFragment();
    if (test) result.append(permitNode('p','Тест · 0 ₽. Это пример ответа сервиса. Для рейса проверьте свою машину.','permit-sample'));
    const matching = matchNumber && !test;
    if (matching) passes = permitQuery.findPass(passes,matchNumber);
    if (!passes.length) {
      result.append(permitNode('p',matching
        ? 'Среди записей этой машины пропуск с указанной серией и номером не найден. Проверьте данные в реестре Москвы.'
        : 'Пропусков по этому номеру не найдено. Проверьте ввод или сверьтесь с реестром Москвы.','permit-empty'));
    } else {
      const visible = Math.max(1,passes.filter(row => row.state === 'active').length);
      for (const pass of passes.slice(0,visible)) result.append(passCard(pass));
      if (passes.length > visible) {
        const more = permitNode('details','','permit-more');
        more.append(permitNode('summary','Остальные пропуска (' + (passes.length - visible) + ')'));
        for (const pass of passes.slice(visible)) more.append(passCard(pass));
        result.append(more);
      }
    }
    const stamp = new Date(checkedAt).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',
      day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
    result.append(permitNode('p','Проверено ' + stamp + ' мск','permit-time'));
    permitOutput.replaceChildren(result);
    permitQuote.hidden = test || passes.some(row => row.state === 'active' && row.daysLeft > 30);
    permitOutput.scrollIntoView({block:'nearest'});
  }
  function setMatch(value='') {
    matchNumber = value;
    targetPass.hidden = !value;
    one('span',targetPass).textContent = value ? 'Ищем пропуск ' + value.slice(0,2) + ' ' + value.slice(2) : '';
  }
  function showCheckMode(mode) {
    resetResult();
    setMatch();
    permitMode = mode;
    clearPermitFields();
    all('[data-mode]').forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode)));
    const byPlate = mode === 'plate';
    permitEntry.dataset.kind = mode;
    one('#permit-label').textContent = byPlate ? 'Госномер' : 'Серия';
    one('#permit-label-tail').textContent = byPlate ? 'Регион' : 'Номер пропуска';
    permitInput.placeholder = byPlate ? 'А 123 ВС' : 'ББ';
    permitTail.placeholder = byPlate ? '777' : '0115361';
    permitTail.maxLength = byPlate ? 3 : 9;
    one('#check-hint').textContent = byPlate
      ? 'Подготовьте госномер автомобиля вместе с кодом региона.'
      : 'Подготовьте серию и номер пропуска. Держите под рукой госномер машины.';
    const detail = byPlate ? 'по госномеру машины' : 'по серии и номеру';
    checkLink.href = checkBase + '?text=' + encodeURIComponent('Здравствуйте! Помогите проверить грузовой пропуск ' +
      detail + '. Действует ли он, для какой зоны и до какой даты?');
  }
  all('[data-mode]').forEach(tab => tab.addEventListener('click', () => {
    if (permitMode !== tab.dataset.mode) showCheckMode(tab.dataset.mode);
    if (!permitForm.hidden) permitInput.focus({preventScroll:true});
  }));
  recovery.addEventListener('click',()=>{
    const value = permitQuery.fromParts('permit',permitInput.value,permitTail.value);
    if (!value) return;
    showCheckMode('plate');
    setMatch(value);
    permitInput.focus();
  });
  one('button',targetPass).addEventListener('click',()=>{
    resetResult();
    setMatch();
    permitInput.focus();
  });
  let acceptedMain = '';
  let rejectedPaste;
  function clearPermitFields() {
    permitInput.value = '';
    acceptedMain = '';
    rejectedPaste = null;
    permitTail.value = '';
  }
  function editMain(inputType) {
    resetResult();
    const raw = permitInput.value;
    const count = raw.slice(0,permitInput.selectionStart).replace(/[\s№-]/g,'').length;
    const atEnd = permitInput.selectionStart === raw.length;
    const parts = permitQuery.parts(permitMode,raw);
    if (!parts) {
      permitInput.value = acceptedMain;
      return;
    }
    if (rejectedPaste === permitInput || parts.suffix) rejectedPaste = null;
    acceptedMain = permitInput.value = parts.main;
    if (parts.suffix) permitTail.value = parts.suffix;
    if (atEnd && !inputType.startsWith('delete') && parts.complete &&
        (permitMode === 'permit' || parts.main.replaceAll(' ','').length === 6 || parts.suffix)) {
      permitTail.focus({preventScroll:true});
      if (!parts.suffix) permitTail.select();
      return;
    }
    let caret = 0, left = count;
    while (left && caret < parts.main.length) if (parts.main[caret++] !== ' ') left--;
    permitInput.setSelectionRange(caret,caret);
  }
  permitInput.addEventListener('input',event => {
    if (!event.isComposing) editMain(event.inputType || '');
  });
  permitInput.addEventListener('compositionend',()=>editMain('composition'));
  permitTail.addEventListener('input',()=>{
    resetResult();
    if (rejectedPaste === permitTail) rejectedPaste = null;
    const pos = permitTail.value.slice(0,permitTail.selectionStart).replace(/\D/g,'').length;
    permitTail.value = permitTail.value.replace(/\D/g,'').slice(0,permitTail.maxLength);
    permitTail.setSelectionRange(pos,pos);
  });
  for (const field of permitFields) {
    field.addEventListener('paste',event=>{
      if (field.readOnly || !event.clipboardData) return;
      const raw = event.clipboardData.getData('text').trim();
      const parts = permitQuery.parts(permitMode,raw);
      if (parts?.complete && parts.suffix) {
        event.preventDefault();
        resetResult();
        rejectedPaste = null;
        acceptedMain = permitInput.value = parts.main;
        permitTail.value = parts.suffix;
        permitTail.focus({preventScroll:true});
        permitTail.setSelectionRange(parts.suffix.length,parts.suffix.length);
      } else if (field === permitTail) {
        event.preventDefault();
        resetResult();
        const next = field.value.slice(0,field.selectionStart) + raw + field.value.slice(field.selectionEnd);
        if (!/^\d+$/.test(raw) || next.length > field.maxLength) {
          rejectedPaste = field;
          field.select();
          return permitProblem(permitMode === 'plate' ? 'Код региона — 2 или 3 цифры.' : 'Номер пропуска — от 6 до 9 цифр.',field);
        }
        if (rejectedPaste === field) rejectedPaste = null;
        field.setRangeText(raw,field.selectionStart,field.selectionEnd,'end');
      } else if (!parts && (!/^[\dА-ЯЁA-Z]{1,6}$/i.test(raw) || !field.value)) {
        event.preventDefault();
        resetResult();
        rejectedPaste = field;
        field.select();
        permitProblem(permitMode === 'plate' ? 'Вставьте госномер с регионом, например А123ВС 777.' :
          'Вставьте серию и номер, например ББ 0115361.',field);
      }
    });
  }
  permitInput.addEventListener('keydown',event=>{
    if (event.key !== 'Enter' || event.isComposing || permitTail.value) return;
    if (permitQuery.parts(permitMode,permitInput.value)?.complete) {
      event.preventDefault();
      permitTail.focus();
    }
  });
  permitTail.addEventListener('keydown',event=>{
    if (event.key === 'Backspace' && !permitTail.value && !permitTail.readOnly) {
      event.preventDefault();
      permitInput.focus();
      const end = permitInput.value.length;
      permitInput.setSelectionRange(end,end);
    }
  });
  permitQuote.addEventListener('click', () => {
    checkDialog.close();
    showQuote('price',routeZone);
  });
  permitForm.addEventListener('submit',async event => {
    event.preventDefault();
    if (permitForm.hidden || searchController) return;
    if (rejectedPaste) return permitProblem('Не удалось вставить номер. Исправьте выделенное поле.',rejectedPaste);
    resetResult();
    const value = permitQuery.fromParts(permitMode,permitInput.value,permitTail.value);
    const invalid = permitMode === 'plate' ? 'Введите госномер с регионом, например А123ВС 777.' :
      'Укажите две буквы серии и номер, например ББ 0115361.';
    if (!permitQuery.parts(permitMode,permitInput.value)?.complete) return permitProblem(
      permitMode === 'plate' ? 'Проверьте госномер. Пример — А 123 ВС.' : 'Введите две буквы серии, например ББ.', permitInput);
    if (!value) return permitProblem(permitMode === 'plate' ?
      'Укажите код региона из 2 или 3 цифр, например 77 или 777.' :
      'Введите от 6 до 9 цифр. Сохраните нули в начале номера.',permitTail);
    const controller = new AbortController();
    searchController = controller;
    const timeout = setTimeout(()=>controller.abort(),30000);
    checking(true);
    for (const field of permitFields) field.blur();
    try {
      const response = await fetch(permitForm.action,{...fetchSettings, method:'POST',
        headers:{...visitHeaders(),'Content-Type':'application/json'}, signal:controller.signal,
        body:JSON.stringify({mode:permitMode,value})});
      if (searchController !== controller) return;
      if (response.status === 400) return permitProblem(invalid,permitInput);
      if (response.status === 429) return permitProblem('Достигнут лимит проверок. Откройте реестр Москвы или повторите позже.');
      if (!response.ok) throw Error();
      const data = await response.json();
      if (searchController === controller) showPermits(data);
    } catch {
      if (searchController === controller) {
        permitProblem(permitMode === 'permit'
          ? 'Сервис не ответил по номеру пропуска. Можно сверить его по машине.'
          : 'Не удалось получить ответ. Проверьте пропуск в реестре Москвы.');
        recovery.hidden = permitMode !== 'permit';
      }
    } finally {
      clearTimeout(timeout);
      if (searchController === controller) {
        searchController = null;
        checking(false);
      }
    }
  });
  async function enableCheck() {
    if (!/^https?:$/.test(location.protocol)) return;
    const controller = new AbortController();
    configController = controller;
    const timeout = setTimeout(()=>controller.abort(),4000);
    let ready = false;
    try {
      const response = await fetch(permitForm.action,{...fetchSettings,signal:controller.signal});
      ready = response.ok && (await response.json()).ready === true;
    } catch {
      // Static copies and servers without a key keep the direct registry option.
    } finally {
      clearTimeout(timeout);
    }
    if (controller !== configController || !checkDialog.open) return;
    permitForm.hidden = !ready;
    one('#check-hint').hidden = ready;
    checkDialog.classList.toggle('has-lookup',ready);
    permitLead.textContent = ready ? 'Узнайте зону, статус и срок действия пропуска.' : manualLead;
  }
  checkDialog.addEventListener('close', () => {
    configController?.abort();
    configController = null;
    resetResult();
    setMatch();
    clearPermitFields();
  });
  let openCheckTimer;
  function cancelFocus() {
    clearTimeout(openCheckTimer);
    checkButton.classList.remove('inspecting');
  }
  document.addEventListener('keydown',event=>{ if (event.key==='Escape') cancelFocus(); });
  document.addEventListener('pointerdown',event=>{ if (!checkButton.contains(event.target)) cancelFocus(); },{passive:true});
  all('[data-check]').forEach(button => button.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const zoom = button===checkButton && !reduceMotion.matches && event.detail!==0;
    const open = ()=>{
      cancelFocus();
      if (one('dialog[open]')) return;
      checkDialog.classList.toggle('magnified',zoom);
      showCheckMode(button.dataset.check === 'permit' ? 'permit' : 'plate');
      openDialog(checkDialog);
      enableCheck();
    };
    if (!zoom) return open();
    if (checkButton.classList.contains('inspecting')) return;
    playCue(checkButton,0,true);
    checkButton.classList.add('inspecting');
    openCheckTimer = setTimeout(open,350);
  }));
  // The local office sketch stays available offline. The interactive map is opt-in.
  const mapWrap = one('#office-map');
  const loadMap = one('#load-map');
  let map;
  let mapTimer;
  function showSketch() {
    clearTimeout(mapTimer);
    map?.remove();
    map = null;
    mapWrap.classList.remove('interactive');
    mapWrap.removeAttribute('aria-busy');
    one('.office-preview').hidden = false;
    loadMap.textContent = 'Включить карту';
  }
  loadMap.hidden = false;
  loadMap.addEventListener('click', () => {
    if (map) return showSketch();
    if (!navigator.onLine) {
      loadMap.textContent = 'Нет связи · Повторить';
      return;
    }
    map = document.createElement('iframe');
    map.tabIndex = -1;
    map.title = 'Яндекс Карты — Тракпропуск, Подольск, Быковская улица, 11';
    map.src = 'https://yandex.ru/map-widget/v1/?ll=37.568017%2C55.473499&pt=37.568017%2C55.473499%2Cpm2blm&z=17&l=map';
    map.referrerPolicy = 'no-referrer';
    map.addEventListener('load', event => {
      if (map !== event.target) return;
      clearTimeout(mapTimer);
      map.removeAttribute('tabindex');
      mapWrap.classList.add('interactive');
      mapWrap.removeAttribute('aria-busy');
      loadMap.textContent = 'К схеме';
      one('.office-preview').hidden = true;
    }, { once: true });
    mapTimer = setTimeout(() => {
      showSketch();
      loadMap.textContent = 'Повторить загрузку';
    }, 25000);
    mapWrap.setAttribute('aria-busy', 'true');
    mapWrap.append(map);
    loadMap.textContent = 'Отменить загрузку';
  });
})();
