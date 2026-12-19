/* Стоимость помощи с оформлением за машину. При заказе годового
   два разовых включены. Зона и время рейса не меняют стоимость. */
const permitPrices = (() => {
  const tariffs = Object.freeze({short: 5000, year: 12000});
  const fleetLimit = 50;
  function quote({zone, period, term, days, count}) {
    if (!['mkad','ttk','sk'].includes(zone) || !['day','night','all'].includes(period) ||
        !Object.hasOwn(tariffs,term) || typeof term !== 'string' ||
        !Number.isInteger(count) || count < 1 || count > 9999 ||
        (term === 'short' && (!Number.isInteger(days) || days < 1 || days > 10))) {
      throw new RangeError('Проверьте параметры расчёта');
    }
    const unit = count > fleetLimit ? null : tariffs[term];
    return { unit, total: unit === null ? null : unit * count };
  }
  function order(items, largeFleet = false) {
    if (!Array.isArray(items) || !items.length || items.length > 12 || typeof largeFleet !== 'boolean') {
      throw new RangeError('Проверьте состав заявки');
    }
    let count = 0, sum = 0;
    for (const item of items) {
      const row = quote(item);
      count += item.count;
      sum += row.total ?? 0;
    }
    const negotiated = largeFleet || count > fleetLimit;
    return {count, total: negotiated ? null : sum, negotiated};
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
  function requestText({items, client, largeFleet}) {
    const who = {person:'Физлицо',ip:'ИП',company:'Юрлицо'}[client];
    if (!items.length) return 'Консультация по пропускам. ' + who;
    const {total, negotiated} = order(items,largeFleet);
    return [
      who, ...items.map(routeText),
      negotiated ? 'Парк свыше 50 машин, цена по договорённости.' : 'Стоимость оформления — ' + rubles(total) + '.',
      ...(items.some(item => item.term === 'year') ? ['При заказе годового — два разовых бесплатно.'] : [])
    ].join('\n');
  }
  function phoneNumber(value) {
    if (typeof value !== 'string' || value.length > 28 || !/^\+?[\d ()-]+$/.test(value.trim())) return '';
    const n = value.replace(/\D/g, '');
    if (/^[78]\d{10}$/.test(n)) return '+7' + n.slice(1);
    if (!value.trim().startsWith('+') && /^\d{10}$/.test(n)) return '+7' + n;
    return value.trim().startsWith('+') && /^[1-689]\d{7,14}$/.test(n) ? '+' + n : '';
  }
  return { quote, order, tariffs, fleetLimit, routeText, rubles, requestText, phoneNumber };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = permitPrices;
