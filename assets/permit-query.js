// Одинаковые буквы на обеих раскладках, без преобразования номера в число.
function compactPermitKey(value) {
  const latin = 'ABEKMHOPCTYX';
  return value.trim().toUpperCase()
    .replace(/[\s\u2010-\u2014-]/g, '')
    .replace(/[ABEKMHOPCTYX]/g, char => 'АВЕКМНОРСТУХ'[latin.indexOf(char)]);
}

function permitQuery(mode, value) {
  if (typeof value !== 'string' || value.length > 32) return '';
  const compact = compactPermitKey(value);
  if (mode === 'plate') {
    if (compact === permitQuery.sample) return compact;
    return /^(?:[АВЕКМНОРСТУХ]\d{3}[АВЕКМНОРСТУХ]{2}|[АВЕКМНОРСТУХ]{2}\d{3,4})\d{2,3}$/.test(compact)
      && !/[АВЕКМНОРСТУХ]0{2,3}$/.test(compact) ? compact : '';
  }
  if (mode === 'permit') {
    const number = compact.replace(/^№/, '').replace(/^([А-ЯЁ]{2})№/, '$1');
    return /^[А-ЯЁ]{2}\d{6,9}$/.test(number) ? number : '';
  }
  return '';
}

permitQuery.sample = 'Т000ТТ00';
// Промежуточный ввод и вставка из сообщения. Не отрезаем лишние цифры
// у вставленного номера — так можно случайно оплатить чужую проверку.
permitQuery.parts = (mode, raw) => {
  if (typeof raw !== 'string' || raw.length > 32) return null;
  const key = compactPermitKey(raw);
  if (mode === 'permit') {
    const match = /^(?:№)?([А-ЯЁ]{0,2})(?:№)?(\d{0,9})$/.exec(key);
    if (!match || (match[2] && match[1].length < 2)) return null;
    return {main:match[1], suffix:match[2], complete:match[1].length === 2};
  }
  if (mode !== 'plate') return null;
  if (key === '') return {main:'',suffix:'',complete:false};
  const regular = /^([АВЕКМНОРСТУХ])(\d{0,3})([АВЕКМНОРСТУХ]{0,2})(\d{0,3})$/.exec(key);
  if (regular && (!regular[3] || regular[2].length === 3) && (!regular[4] || regular[3].length === 2)) {
    const main = regular.slice(1,4).filter(Boolean).join(' ');
    return {main,suffix:regular[4],complete:regular[3].length === 2};
  }
  // Для коммерческих номеров и прицепов сохраняем явно указанный разделитель региона.
  const commercial = /^([АВЕКМНОРСТУХ]{2})(\d{0,7})$/.exec(key);
  if (!commercial) return null;
  const tail = /[\s\u2010-\u2014-]+(\d{2,3})$/.exec(raw.trim());
  const digits = commercial[2];
  const cut = tail && [3,4].includes(digits.length - tail[1].length)
    ? digits.length - tail[1].length : digits.length === 5 ? 3 : 4;
  return {
    main:[commercial[1], digits.slice(0,cut)].filter(Boolean).join(' '),
    suffix:digits.slice(cut), complete:digits.length >= 3
  };
};

permitQuery.fromParts = (mode, main, suffix) => {
  const parts = permitQuery.parts(mode, main);
  if (!parts?.complete || parts.suffix || typeof suffix !== 'string') return '';
  if (mode === 'plate' && compactPermitKey(main)+suffix===permitQuery.sample && suffix==='00') return permitQuery.sample;
  if (!(mode === 'plate' ? /^(?!0+$)\d{2,3}$/ : /^\d{6,9}$/).test(suffix)) return '';
  return permitQuery(mode, parts.main + suffix);
};
// Сопоставление на устройстве пользователя. Второй запрос по пропуску не нужен.
permitQuery.findPass = (rows,number) => {
  const wanted = permitQuery('permit',number);
  return wanted ? rows.filter(row=>permitQuery('permit',row.number)===wanted) : [];
};
if (typeof module !== 'undefined' && module.exports) module.exports = permitQuery;
