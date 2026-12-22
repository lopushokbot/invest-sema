/** Icon + soft circle colour for a post: its lead topic (first tag), else the first market. */
export function marketIcon(markets: string[], tags: string[] = []) {
  if (tags[0] === 'Crypto' || markets[0] === 'Crypto') return { name: 'bitcoin', tone: 'green' } as const;
  if (markets[0] === 'Russia') return { name: 'ruble', tone: '' } as const;
  if (markets[0] === 'US') return { name: 'trend', tone: '' } as const;
  return { name: 'book', tone: '' } as const;
}

export const TYPE_ICON = {
  'Trade idea': { name: 'target', tone: '' },
  Watchlist: { name: 'eye', tone: 'green' },
  'Quick take': { name: 'bolt', tone: 'calm' },
} as const;
