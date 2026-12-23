// Two versions of the site: English at /, Russian at /ru/. All interface text lives here.
import { url } from './config';

export type Lang = 'en' | 'ru';
export const other = (lang: Lang): Lang => (lang === 'en' ? 'ru' : 'en');

/** Link inside one language version: lurl('ru', 'about/') → /ru/about/ */
export const lurl = (lang: Lang, path = '') => url((lang === 'ru' ? 'ru/' : '') + path.replace(/^\//, '')) as string;

const en = {
  tagline: 'Notes on markets, investing & the life around it',
  description:
    'Invest Sema — an investing blog by Sema: monthly long reads and weekly setups on US equities, crypto, DeFi and the Russian stock market.',
  nav: { longreads: 'Long Reads', setups: 'Setups', socials: 'My Socials', about: 'About', main: 'Main', home: 'Invest Sema — home' },
  theme: 'Toggle dark mode',
  language: 'Language',
  legal: 'Nothing here is financial advice. Do your own research.',
  weeklySetups: 'Weekly Setups',
  home: {
    eyebrow: 'Markets · Life',
    read: 'Read the long reads',
    theLongRead: 'The Long Read',
    allLongreads: 'All long reads',
    allSetups: 'All setups',
    fromTelegram: 'Latest posts',
    allSocials: 'All my socials',
  },
  longreads: {
    eyebrow: 'Markets & Life',
    title: 'Long Reads',
    sub: 'Deeper pieces on the markets I follow — US equities, crypto and Russia — and the life around them. Filter to the market you care about.',
    meta: "Long reads on the US, crypto and Russian markets — the month's deeper pieces, each dated.",
    count: { one: 'long read', few: 'long reads', many: 'long reads' },
    empty: 'First long read is in the works.',
  },
  setups: {
    eyebrow: 'Weekly · Month by month',
    title: 'Setups & Ideas',
    sub: 'Short, dated notes on what looks interesting right now — a setup and the reasoning. Filter by market, skim in two minutes.',
    meta: 'Short, dated ideas and setups across the US, crypto and Russian markets.',
    count: { one: 'setup', few: 'setups', many: 'setups' },
    empty: 'First setups drop this week.',
  },
  filter: { label: 'Filter by market', all: 'All markets', none: 'Nothing in this market yet.' },
  markets: { US: 'US market', Crypto: 'Crypto market', Russia: 'Russian market' } as Record<string, string>,
  types: { 'Trade idea': 'Trade idea', Watchlist: 'Watchlist', 'Quick take': 'Quick take' } as Record<string, string>,
  tags: {} as Record<string, string>,
  article: {
    longread: 'Long Read',
    minRead: (n: number) => `${n} min read`,
    read: (n: number) => `Read · ${n} min`,
    readSetup: 'Read setup',
    moreLongreads: 'More long reads',
    moreSetups: 'More setups',
    disclaimer: 'Not financial advice. Markets involve risk — always do your own research.',
  },
  socials: {
    title: 'Follow along',
    sub: 'Markets, ideas and the life around investing — pick the place you like to read.',
    meta: 'Where to find Sema: X (@_s1mooon_), Threads and Telegram (@investsema, in Russian) — market notes, lifestyle and everything in between.',
    subscribe: 'Subscribe',
    follow: 'Follow',
    latest: 'Latest posts',
    open: 'Open my X',
  },
  feed: {
    today: 'Today',
    yesterday: 'Yesterday',
    days: (n: number) => `${n}d ago`,
    months: (n: number) => `${n}mo ago`,
    open: 'Open in Telegram',
    openX: 'Open on X',
    views: (n: string) => `${n} views`,
    emptyTitle: 'Latest posts',
    emptySub: 'Daily investing notes and the occasional slice of life — follow along on X.',
    emptyOpen: 'Open',
  },
  notFound: {
    title: 'Page not found',
    h1: 'This page went to cash.',
    sub: 'The link is stale or the page moved. The good stuff is still here:',
    home: 'Back home',
  },
};

const ru: typeof en = {
  tagline: 'Заметки о рынках, инвестициях и жизни вокруг них',
  description:
    'Invest Sema — блог об инвестициях: ежемесячные лонгриды и сетапы недели об акциях США, крипте, DeFi и российском рынке.',
  nav: { longreads: 'Лонгриды', setups: 'Сетапы', socials: 'Соцсети', about: 'Обо мне', main: 'Главное меню', home: 'Invest Sema — на главную' },
  theme: 'Тёмная или светлая тема',
  language: 'Язык',
  legal: 'Это не финансовая рекомендация. Всегда проводите собственный анализ.',
  weeklySetups: 'Сетапы недели',
  home: {
    eyebrow: 'Рынки · Жизнь',
    read: 'Читать лонгриды',
    theLongRead: 'Главный лонгрид',
    allLongreads: 'Все лонгриды',
    allSetups: 'Все сетапы',
    fromTelegram: 'Из Telegram',
    allSocials: 'Все соцсети',
  },
  longreads: {
    eyebrow: 'Рынки и жизнь',
    title: 'Лонгриды',
    sub: 'Подробные тексты о рынках, за которыми я слежу, — акции США, крипта и Россия — и о жизни вокруг них. Выберите рынок, который вам интересен.',
    meta: 'Лонгриды о рынках США, крипты и России: подробные разборы по месяцам, каждый с датой.',
    count: { one: 'лонгрид', few: 'лонгрида', many: 'лонгридов' },
    empty: 'Первый лонгрид уже в работе.',
  },
  setups: {
    eyebrow: 'Каждую неделю · По месяцам',
    title: 'Сетапы и идеи',
    sub: 'Короткие заметки с датой о том, что интересно прямо сейчас: сетап и логика за ним. Выберите рынок — чтения на пару минут.',
    meta: 'Короткие идеи и сетапы с датами по рынкам США, крипты и России.',
    count: { one: 'сетап', few: 'сетапа', many: 'сетапов' },
    empty: 'Первые сетапы выйдут на этой неделе.',
  },
  filter: { label: 'Фильтр по рынку', all: 'Все рынки', none: 'По этому рынку пока ничего нет.' },
  markets: { US: 'Рынок США', Crypto: 'Крипторынок', Russia: 'Рынок РФ' },
  types: { 'Trade idea': 'Торговая идея', Watchlist: 'Вотчлист', 'Quick take': 'Коротко' },
  tags: { Macro: 'Макро', Crypto: 'Крипта', Equities: 'Акции', Strategy: 'Стратегия', Russia: 'Россия' },
  article: {
    longread: 'Лонгрид',
    minRead: (n) => `${n} мин чтения`,
    read: (n) => `Читать · ${n} мин`,
    readSetup: 'Читать сетап',
    moreLongreads: 'Другие лонгриды',
    moreSetups: 'Другие сетапы',
    disclaimer: 'Это не финансовая рекомендация. Рынки — это риск: всегда проводите собственный анализ.',
  },
  socials: {
    title: 'Будем на связи',
    sub: 'Рынки, идеи и жизнь вокруг инвестиций — выбирайте, где вам удобнее читать.',
    meta: 'Где найти Sema: Telegram (@investsema), Threads и X — заметки о рынках, лайфстайл и всё, что между ними.',
    subscribe: 'Подписаться',
    follow: 'Подписаться',
    latest: 'Последнее в Telegram',
    open: 'Открыть канал',
  },
  feed: {
    today: 'Сегодня',
    yesterday: 'Вчера',
    days: (n) => `${n} дн. назад`,
    months: (n) => `${n} мес. назад`,
    open: 'Открыть в Telegram',
    openX: 'Открыть в X',
    views: (n) => `${n} просм.`,
    emptyTitle: 'Лента из Telegram',
    emptySub: 'Заметки об инвестициях каждый день и иногда кусочек жизни — подписывайтесь в Telegram.',
    emptyOpen: 'Открыть',
  },
  notFound: {
    title: 'Страница не найдена',
    h1: 'Эта страница вышла в кэш.',
    sub: 'Ссылка устарела или страница переехала. Всё самое интересное по-прежнему здесь:',
    home: 'На главную',
  },
};

export const T: Record<Lang, typeof en> = { en, ru };
export const tag = (lang: Lang, t: string) => T[lang].tags[t] ?? t;

/** "2 лонгрида": number + the right word form. */
export function count(lang: Lang, n: number, forms: { one: string; few: string; many: string }): string {
  const rule = new Intl.PluralRules(lang).select(n);
  return `${n} ${rule === 'one' ? forms.one : rule === 'few' ? forms.few : forms.many}`;
}

export function formatDate(d: Date, lang: Lang): string {
  return d
    .toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
    .replace(/\s*г\.$/, '');
}

export function formatMonth(d: Date, lang: Lang): string {
  const s = d
    .toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-US', { year: 'numeric', month: 'long', timeZone: 'UTC' })
    .replace(/\s*г\.$/, '');
  return s[0].toUpperCase() + s.slice(1);
}
