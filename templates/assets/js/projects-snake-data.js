export function contributionGrid(payload) {
  if (!Array.isArray(payload?.contributions) || !payload.contributions.length) throw new Error('没有可用的贡献记录');
  const days = payload.contributions.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (days.length > 371) throw new Error('请使用最近一年的贡献数据');
  const dates = new Set();
  days.forEach(day => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day.date) || dates.has(day.date) ||
        !Number.isInteger(day.count) || day.count < 0 || !Number.isInteger(day.level) || day.level < 0 || day.level > 4) {
      throw new Error('贡献数据格式不正确');
    }
    dates.add(day.date);
  });
  const start = Date.parse(`${days[0].date}T00:00:00Z`);
  const end = Date.parse(`${days.at(-1).date}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end - start > 370 * 86400000) throw new Error('贡献日期范围不正确');
  const sunday = start - new Date(start).getUTCDay() * 86400000;
  const map = new Map(days.map(day => [day.date, day]));
  const count = Math.ceil(((end - sunday) / 86400000 + 1) / 7) * 7;
  const weeks = [];
  for (let i = 0; i < count; i++) {
    if (i % 7 === 0) weeks.push([]);
    const date = new Date(sunday + i * 86400000).toISOString().slice(0, 10);
    weeks.at(-1).push(map.get(date) || { date, count: 0, level: 0 });
  }
  return { weeks, totalContributions: days.reduce((sum, day) => sum + day.count, 0) };
}

