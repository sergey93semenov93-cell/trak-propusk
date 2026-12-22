/* Общие для браузера и сервера тарифы за сопровождение оформления.
   В скидку за парк входят только машины с годовым пропуском. */
const permitPrices = (() => {
  const tariffs = Object.freeze({short:5000, year:12000});
  const fleetRates = [
    {min:1, company:17000, ip:14000},
    {min:6, company:16500, ip:13500},
    {min:11, company:16000, ip:13000},
    {min:46, company:14000, ip:12000}
  ];
  const reviews = {yandex:'Яндекс Карты',dgis:'2ГИС'};
  const reviewDiscount = 300;
  const paymentDiscount = 2000;
  const fleetLimit = 50;
  const clients = {person:'Физлицо',ip:'ИП',company:'Юрлицо'};

  function checkLine({zone,period,term,days,count}) {
    if (!['mkad','ttk','sk'].includes(zone) || !['day','night','all'].includes(period) ||
        !['short','year'].includes(term) || !Number.isInteger(count) || count < 1 || count > 9999 ||
        (term === 'short' && (!Number.isInteger(days) || days < 1 || days > 10))) {
      throw new RangeError('Проверьте параметры расчёта');
    }
  }
  function annualRate(count,client) {
    if (client === 'person') return tariffs.year;
    return fleetRates.findLast(row => row.min <= count)[client];
  }
  function order(items, {client='person',directPayment=false,reviewSites=[],largeFleet=false} = {}) {
    if (!Array.isArray(items) || !items.length || items.length > 12 ||
        typeof client !== 'string' || !Object.hasOwn(clients, client) ||
        typeof directPayment !== 'boolean' || typeof largeFleet !== 'boolean' ||
        !Array.isArray(reviewSites) || reviewSites.length > 2 || new Set(reviewSites).size !== reviewSites.length ||
        reviewSites.some(site => typeof site !== 'string' || !Object.hasOwn(reviews, site))) {
      throw new RangeError('Проверьте состав заявки');
    }
    let annualCount=0, shortCount=0;
    for (const item of items) {
      checkLine(item);
      if (item.term === 'year') annualCount += item.count;
      else shortCount += item.count;
    }
    const count = annualCount + shortCount;
    const negotiated = largeFleet || count > fleetLimit;
    const annualUnit = negotiated ? null : annualCount ? annualRate(annualCount,client) : 0;
    const fleetSaving = negotiated ? 0 : (annualRate(1,client)-annualUnit)*annualCount;
    // Скидка за способ оплаты относится только к годовым и даётся один раз.
    const paymentSaving = directPayment && annualCount > 0 ? paymentDiscount : 0;
    const bonus = reviewSites.length * reviewDiscount;
    const subtotal = negotiated ? null : annualUnit*annualCount + tariffs.short*shortCount;
    const total = negotiated ? null : subtotal - paymentSaving - bonus;
    const savings = negotiated ? null : fleetSaving + paymentSaving + bonus;
    return {count,annualCount,shortCount,annualUnit,negotiated,
      fleetSaving,paymentSaving,bonus,savings,subtotal,total};
  }
  function quote(item,options) {
    const {annualUnit,total,negotiated} = order([item],options);
    return {unit:negotiated ? null : item.term === 'year' ? annualUnit : tariffs.short,total};
  }
  function routeText(item) {
    const zone = {mkad:'МКАД', ttk:'ТТК', sk:'СК'}[item.zone];
    const period = {day:'день', night:'ночь', all:'24 часа'}[item.period];
    const term = item.term === 'year' ? 'годовой' : item.days + ' сут.';
    return [zone, term, period, item.count + ' авто'].join(' · ');
  }
  function rubles(amount) {
    return String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0₽';
  }
  function requestText({items, client, directPayment=false, reviewSites=[],largeFleet=false}) {
    const who = clients[client];
    if (!items.length) return 'Консультация по пропускам. ' + who;
    const calc = order(items,{client,directPayment,reviewSites,largeFleet});
    const rows = [who, ...items.map(routeText)];
    if (calc.negotiated) rows.push('Парк свыше 50 машин, цена по договорённости.');
    if (!calc.negotiated && calc.shortCount) rows.push('Разовые — ' + rubles(tariffs.short) + ' за авто.');
    if (calc.annualCount) {
      const basis = client === 'company' ? 'с НДС' : client === 'ip' ? 'без НДС' : 'для физлиц';
      if (!calc.negotiated) rows.push('Годовые (' + basis + ') — ' + rubles(calc.annualUnit) + ' за авто.');
      rows.push('При заказе годового — два разовых бесплатно.');
    }
    if (calc.fleetSaving) rows.push('Скидка за парк уже учтена — ' + rubles(calc.fleetSaving) + '.');
    if (calc.paymentSaving) rows.push('Наличные или карта' + (calc.negotiated ? '.' : ', скидка на годовые — ' + rubles(calc.paymentSaving) + '.'));
    if (calc.bonus) rows.push('Проверить скидку за отзывы (' + reviewSites.map(s => reviews[s]).join(', ') + ')' +
      (calc.negotiated ? '.' : ' — ' + rubles(calc.bonus) + '.'));
    if (!calc.negotiated) rows.push((calc.bonus ? 'Предварительно со скидкой — ' : 'Стоимость оформления — ') + rubles(calc.total) + '.');
    return rows.join('\n');
  }
  // Телефон из адресной книги может содержать неразрывные пробелы и дефисы.
  function dialText(value) {
    if (typeof value !== 'string' || value.length > 28) return '';
    const raw = value.trim().replace(/[\u00a0\u2007\u202f]/g,' ').replace(/[\u2010-\u2014\u2212]/g,'-');
    return /^\+?[\d ()-]+$/.test(raw) ? raw.replace(/[ ()-]/g,'') : '';
  }
  function phoneNumber(value) {
    const n = dialText(value);
    if (/^\+?[7]\d{10}$/.test(n) || /^8\d{10}$/.test(n)) return '+7' + n.slice(-10);
    if (/^\d{10}$/.test(n)) return '+7' + n;
    return /^\+[1-689]\d{7,14}$/.test(n) ? n : '';
  }
  // Положение курсора считаем по цифрам, не по разделителям. Сохраняем
  // иностранные номера и лишние символы для явного исправления владельцем.
  function formatPhoneInput(value, caret=value.length) {
    const unchanged = {value,caret};
    const text = dialText(value);
    if (!text || (text.startsWith('+') && !text.startsWith('+7'))) return unchanged;
    const numbers = text.replace(/^\+/,'');
    const trunk = text.startsWith('+7') || (/^[78]/.test(numbers) && numbers.length !== 10);
    const local = numbers.slice(trunk ? 1 : 0);
    if (local.length > 10 || !numbers.length) return unchanged;
    let formatted = '+7';
    if (local.length) formatted += ' (' + local.slice(0,3);
    if (local.length > 3) formatted += ') ' + local.slice(3,6);
    if (local.length > 6) formatted += '-' + local.slice(6,8);
    if (local.length > 8) formatted += '-' + local.slice(8);
    if (value === formatted) return unchanged;
    let remaining = value.slice(0,caret).replace(/\D/g,'').length + (trunk ? 0 : 1);
    let pos = 0;
    while (pos < formatted.length && remaining > 0) {
      if (/\d/.test(formatted[pos])) remaining--;
      pos++;
    }
    return {value:formatted,caret:pos};
  }
  return {quote, order, tariffs, fleetRates, fleetLimit, reviewDiscount, paymentDiscount, routeText, rubles, requestText, phoneNumber, formatPhoneInput};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = permitPrices;
