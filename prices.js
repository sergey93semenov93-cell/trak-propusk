/* Единый прайс за помощь с документами, рубли за одну машину.
   Порядок в строке — от 1 до 5 суток, от 6 до 10 суток, до года.
   Эти суммы иллюстрируют расчёт. Перед публикацией их подтверждает владелец. */
const permitPrices = (() => {
  const tariffs = {
    mkad: { day: [3000, 4500, 22000], night: [2500, 4000, 20000] },
    ttk:  { day: [4000, 5500, 26000], night: [3500, 5000, 24000] },
    sk:   { day: [5000, 6500, 30000], night: [4500, 6000, 28000] }
  };
  function quote({zone, period, term, days, count}) {
    if (!Object.hasOwn(tariffs, zone) || !['day', 'night', 'all'].includes(period) ||
        !['short', 'year'].includes(term) || !Number.isInteger(count) || count < 1 || count > 9999 ||
        (term === 'short' && (!Number.isInteger(days) || days < 1 || days > 10))) {
      throw new RangeError('Проверьте параметры расчёта');
    }
    const category = period === 'night' ? 'night' : 'day';
    const column = term === 'year' ? 2 : days <= 5 ? 0 : 1;
    const unit = tariffs[zone][category][column];
    return { unit, total: unit * count, category, column };
  }
  return { quote };
})();
