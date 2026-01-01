const HEAD = [
  'Day',
  'Time (Bangkok)',
  'Country',
  'Region',
  'Device',
  'Browser',
  'System',
  'Screen',
  'Site',
  'Pages, in order',
  'Came from',
  'Visit',
  'Likely bot',
];

const cell = value => {
  const text = String(value ?? '');
  return text.includes(',') || text.includes('"') || text.includes('\n') ? `"${text.replaceAll('"', '""')}"` : text;
};

export function visitsCsv(visits) {
  const lines = [HEAD.join(',')];
  for (const v of visits.slice().reverse()) {
    lines.push(
      [
        v.day,
        v.clock,
        v.countryName,
        v.regionName ?? 'Region not said',
        v.device,
        v.browser,
        v.system,
        v.screen,
        v.sites.join(' and '),
        v.pages.map(p => p.path).join(' > '),
        v.came,
        v.id,
        v.bot ? v.botWords : '',
      ]
        .map(cell)
        .join(','),
    );
  }
  return `${lines.join('\r\n')}\r\n`;
}

export const csvName = period => `visits ${period.from}${period.to === period.from ? '' : ` to ${period.to}`}.csv`;
