(() => {
  'use strict';

  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const html = document.documentElement;
  const header = one('#header');
  const menu = one('#mobile-menu');
  const menuButton = one('.menu-toggle');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hero = one('#top');
  const planner = one('#route');
  const shift = one('.shift-line');
  let tripTime = null;
  const periods = {
    day: { label: 'Дневной рейс', range: '07:00 — 23:00 мск', message: 'Еду днём.' },
    night: { label: 'Ночной рейс', range: '23:00 — 07:00 мск', message: 'Еду ночью.' }
  };
  // The cover starts at dusk. Only an explicit choice adds a time to an enquiry.
  shift.hidden = false;
  all('[data-light-choice]').forEach(button => button.addEventListener('click', () => {
    tripTime = button.dataset.lightChoice;
    hero.dataset.light = tripTime;
    all('[data-light-choice]').forEach(el => el.setAttribute('aria-pressed',String(el === button)));
    one('.shift-range').textContent = periods[tripTime].range;
  }));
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
  let enquiryZone = Object.hasOwn(zones, entryZone) ? entryZone : 'help';
  let routeZone = enquiryZone === 'help' ? 'mkad' : enquiryZone;

  function updateHeader() {
    header.classList.toggle('scrolled', window.scrollY > 26);
    const progress = window.scrollY / Math.max(1, html.scrollHeight - window.innerHeight);
    header.style.setProperty('--read', Math.min(1, Math.max(0, progress)).toFixed(4));
  }
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
  window.addEventListener('resize', updateHeader, { passive: true });

  // Reveal sections once. The entire page remains readable without animation support.
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const enter = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('arrived');
        enter.unobserve(entry.target);
      }
    });
    all('.risk, .planner, .work-photo, .timeline li, .faq-intro, .office').forEach(el => enter.observe(el));

    // Trigger the optical effect once the lens is visible, including on narrow screens.
    const camera = one('.camera-shot');
    const lens = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= .45) camera.classList.add('exposed');
      if (!entry.isIntersecting) camera.classList.remove('exposed');
    }, { threshold: [0, .45], rootMargin: '-64px 0px 0px' });
    lens.observe(camera);
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const card = one('.risk');
      let pointerFrame = 0;
      card.addEventListener('pointermove', ({clientX,clientY}) => {
        cancelAnimationFrame(pointerFrame);
        pointerFrame = requestAnimationFrame(() => {
          const box = card.getBoundingClientRect();
          const x = (clientX - box.left) / box.width - .5;
          const y = (clientY - box.top) / box.height - .5;
          camera.style.setProperty('--glint-x', (x * 235).toFixed(1) + '%');
          camera.style.setProperty('--glint-y', (y * 280).toFixed(1) + '%');
        });
      }, {passive: true});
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
  const preview = one('#check-dialog');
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

  // A small box truck on the same oblique ground plane as the city model.
  // The driving direction is the tangent of the selected road, in world space.
  const svgNS = 'http://www.w3.org/2000/svg';
  const van = one('#route-truck');
  const elevation = .68;
  function face(fill, stroke = 'none') {
    const node = document.createElementNS(svgNS,'path');
    node.setAttribute('fill',fill);
    node.setAttribute('stroke',stroke);
    node.setAttribute('stroke-width','1.6');
    node.setAttribute('stroke-linejoin','round');
    van.append(node);
    return node;
  }
  const shade = face('#051b3370');
  shade.setAttribute('filter','url(#road-shadow)');
  const chassis = face('#132a43');
  const tires = [-35, -21, 33].map(() => [face('#071329'),face('#94acba'),face('#172d43')]);
  const sides = [face('url(#van-metal)','#668292'),face('#809bad','#667d92'),face('#fff','#b7ccda')];
  const livery = face('#008984');
  const cab = [face('#12c3b6','#045458'),face('#00918e','#00434d'),face('#8affed','#0b918b')];
  const windowSide = face('url(#van-glass)');
  const windowFront = face('url(#van-glass)');
  const headlight = face('#fffde4');
  const tail = face('#ff6251');
  const roof = face('#eafffa');
  function positionTruck(track, distance) {
    const point = track.getPointAtLength(distance);
    const next = track.getPointAtLength(distance + 2);
    const previous = track.getPointAtLength(Math.max(0,distance - 2));
    const yaw = Math.atan2((next.y - previous.y) / elevation, next.x - previous.x);
    const dx = Math.cos(yaw);
    const dy = Math.sin(yaw);
    const side = dx > 0 ? 1 : -1;
    const front = dy > 0 ? 1 : -1;
    van.setAttribute('transform','translate(' + point.x + ',' + point.y + ')');
    function project([x,y,z]) {
      return (x*dx - y*dy).toFixed(2) + ',' + ((x*dy + y*dx)*elevation - z*.8).toFixed(2);
    }
    function polygon(node, points) {
      node.setAttribute('d','M' + points.map(project).join('L') + 'Z');
    }
    function box(nodes, start, end, r, base, height) {
      const v = side*r;
      const u = front > 0 ? end : start;
      polygon(nodes[0],[[start,v,base],[end,v,base],[end,v,height],[start,v,height]]);
      polygon(nodes[1],[[u,-r,base],[u,r,base],[u,r,height],[u,-r,height]]);
      polygon(nodes[2],[[start,-r,height],[end,-r,height],[end,r,height],[start,r,height]]);
    }
    polygon(shade,[[-56,-22,0],[56,-22,0],[59,27,0],[-52,27,0]]);
    polygon(chassis,[[-50,21,6],[51,21,6],[51,19,14],[-50,19,14]]);
    [-35,-21,33].forEach((axle,n) => {
      [7.6,4.3,1.9].forEach((r,j) => {
        polygon(tires[n][j],Array.from({ length: 14 }, (_,i) => {
          const t = i * Math.PI / 7;
          return [axle + r*Math.cos(t),side*20,8 + r*Math.sin(t)];
        }));
      });
    });
    box(sides,-52,17,21,13,53);
    polygon(livery,[[-51,side*21,17],[16,side*21,17],[16,side*21,23],[-51,side*21,23]]);
    box(cab,20,50,20,13,42);
    polygon(windowSide,[[29,side*20,38],[48,side*20,38],[48,side*20,26],[31,side*20,27]]);
    polygon(windowFront,[[50,-18,39],[50,18,39],[50,18,25],[50,-18,25]]);
    polygon(headlight,[[50,9,16],[50,18,16],[50,18,20],[50,9,20]]);
    polygon(tail,[[-52,10,15],[-52,19,15],[-52,19,19],[-52,10,19]]);
    windowFront.style.display = headlight.style.display = front > 0 ? '' : 'none';
    tail.style.display = front < 0 ? '' : 'none';
    polygon(roof,[[22,-16,43],[46,-16,43],[46,16,43],[22,16,43]]);
  }

  let driveFrame = 0;
  let entered = false;
  const travelled = one('.route-fill');
  function drive(key, animate) {
    cancelAnimationFrame(driveFrame);
    const path = one('#drive-' + key);
    const length = path.getTotalLength();
    all('#guide-lines use').forEach(line => line.setAttribute('href','#drive-' + key));
    travelled.setAttribute('stroke-dasharray', length + ' ' + length);
    const start = performance.now();
    const duration = Math.max(1300,Math.min(2180,length*2.7));
    function paint(now) {
      const time = animate && !reduceMotion.matches ? Math.max(0, Math.min(1, (now-start)/duration)) : 1;
      const fraction = time * time * (3 - 2 * time);
      const distance = 40 + (length-60)*fraction;
      travelled.setAttribute('stroke-dashoffset', length - distance - 20);
      positionTruck(path, distance);
      if (time < 1) driveFrame = requestAnimationFrame(paint);
    }
    paint(start);
  }
  chooseStop(routeZone, false);
  if ('IntersectionObserver' in window) {
    const arrival = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      arrival.disconnect();
      if (!entered) drive(routeZone,true);
      entered = true;
    }, {threshold: .4});
    arrival.observe(one('.city-view'));
  }

  function chooseStop(key, userChoice = true) {
    routeZone = key;
    if (userChoice) {
      entered = true;
      enquiryZone = key;
    }
    drive(key, userChoice);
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

  const message = one('#message');
  const copy = one('#copy');
  const copyStatus = one('#copy-status');
  const whatsapp = one('#wa-request');
  const tripTag = one('.trip-tag');
  const baseURL = whatsapp.href;
  let copiedTimeout;
  function resetCopy() {
    clearTimeout(copiedTimeout);
    one('use', copy).setAttribute('href', '#copy-icon');
    copyStatus.textContent = '';
  }
  function updateMessage() {
    const zone = one('input[name=zone]:checked', request).value;
    const term = one('input[name=term]:checked', request).value;
    const type = { short: 'разовый пропуск', year: 'годовой пропуск', help: 'пропуск' }[term];
    const location = zones[zone] ? 'в зону ' + zones[zone].name : 'в Москву';
    const question = {
      both: 'Помогите подобрать зону и срок. Сколько стоят ваши услуги?',
      zone: 'Помогите выбрать зону и рассчитать стоимость.',
      term: 'Сколько стоит оформление на один рейс и на год?',
      price: 'Сколько стоят ваши услуги и какие документы нужны?'
    };
    const topic = zone === 'help' ? (term === 'help' ? 'both' : 'zone') : (term === 'help' ? 'term' : 'price');
    tripTag.hidden = !tripTime;
    if (tripTime) {
      one('span', tripTag).textContent = periods[tripTime].label;
      tripTag.setAttribute('aria-label', 'Убрать время поездки — ' + periods[tripTime].label);
    }
    const when = tripTime ? periods[tripTime].message + ' ' : '';
    const text = 'Здравствуйте! Нужен ' + type + ' для грузовика ' + location + '. ' + when + question[topic];
    message.textContent = text;
    whatsapp.href = baseURL + '?text=' + encodeURIComponent(text);
    resetCopy();
  }
  request.addEventListener('change', updateMessage);
  tripTag.addEventListener('click', () => {
    tripTime = null;
    updateMessage();
    one('input[name=zone]:checked',request).focus({preventScroll:true});
  });
  all('[data-request]').forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    const zone = link.dataset.request === 'route' ? routeZone : link.dataset.request === 'selected' ? selectedZone : enquiryZone;
    const wantsPrice = ['price', 'route'].includes(link.dataset.request);
    one('#request-title').textContent = wantsPrice ? 'Узнать стоимость' : 'Оформить пропуск';
    if (zoneDialog.open) zoneDialog.close();
    one('input[name=zone][value="' + zone + '"]', request).checked = true;
    one('input[name=term][value="help"]', request).checked = true;
    updateMessage();
    openDialog(request);
  }));
  copy.addEventListener('click', async () => {
    resetCopy();
    try {
      await navigator.clipboard.writeText(message.textContent);
      one('use', copy).setAttribute('href', '#tick');
      copyStatus.textContent = 'Текст скопирован';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(message);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copyStatus.textContent = 'Скопируйте выделенный текст';
    }
    copiedTimeout = setTimeout(resetCopy, 3000);
  });

  // Preview only. There are no editable fields, form submission or registry calls.
  function showCheckMode(mode) {
    all('[data-mode]').forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode)));
    one('#example-plate').hidden = mode !== 'plate';
    one('#example-permit').hidden = mode !== 'permit';
  }
  all('[data-mode]').forEach(tab => tab.addEventListener('click', () => showCheckMode(tab.dataset.mode)));
  one('[data-check]').addEventListener('click', () => {
    showCheckMode('plate');
    openDialog(preview);
  });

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
