import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import snapshot from './snowflake-snapshot.json'

const source = 'https://status.snowflake.com'
const day = 86400000
const centralTime = 'America/Chicago'
const centralCalendar = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: centralTime })
const centralClock = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short', timeZone: centralTime })
// Compare local calendar days, not 24-hour spans, so DST never shifts a date boundary.
function centralDay(t: number) {
  const parts = Object.fromEntries(centralCalendar.formatToParts(t).map(({ type, value }) => [type, Number(value)]))
  return Date.UTC(parts.year, parts.month - 1, parts.day) / day
}
const dayLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const levels = ['critical', 'major', 'minor', 'other'] as const
type Level = (typeof levels)[number]
type Incident = (typeof snapshot.incidents)[number] & { resolved_at: string | null }
type Feed = { page: { updated_at: string }; incidents: Incident[] }
const colors = { critical: '#fb7185', major: '#fbbf64', minor: '#47c7f4', other: '#a7b4ce' }
const badges = { critical: 'bg-[#3d202e] text-[#fda4af]', major: 'bg-[#3b2b22] text-[#ffd08b]', minor: 'bg-[#153346] text-[#81dcff]', other: 'bg-[#263247] text-[#ccd6eb]' }
const providers = ['All clouds', 'AWS', 'Azure', 'GCP'] as const
type Provider = (typeof providers)[number]
const categories = [
  ['Databases, Tables, and Views', '#42c8fa'],
  ['Virtual Warehouses', '#a798fa'],
  ['Data Loading and Unloading', '#52dbaa'],
  ['Applications', '#fba171'],
  ['Snowpark Container Services', '#f474a1'],
  ['Security and Privacy Features', '#f5ce67'],
  ['AI and ML', '#659afc'],
  ['Organization and Account Management', '#71d6dc'],
  ['Listings and Collaboration', '#c591e9'],
  ['Alerts and Notifications', '#d9da7b'],
  ['Developer Tools', '#fa8989'],
  ['Business Continuity', '#8aa5c4'],
] as const
const categoryIds = new Set<string>(categories.map(([name]) => name.toLowerCase()))
const icons = {
  snow: 'M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 3 3-3M9 20l3-3 3 3M3.6 10.5l4.1-1.1-1.1-4.1m10.8 13.4-1.1-4.1 4.1-1.1M3.6 13.5l4.1 1.1-1.1 4.1m10.8-13.4-1.1 4.1 4.1 1.1',
  grid: 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  list: 'M8 5h13M8 12h13M8 19h13M3 5h.01M3 12h.01M3 19h.01',
  external: 'M13 5h6v6m0-6-9 9m7-1v6H5V7h6',
  activity: 'M2 12h5l3-8 4 16 3-8h5',
  alert: 'M12 8v5m0 3h.01M10.3 4.9l-7.5 13A1.4 1.4 0 0 0 4 20h16a1.4 1.4 0 0 0 1.2-2.1l-7.5-13a2 2 0 0 0-3.4 0Z',
  clock: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  pulse: 'M12 8v8m-4-4h8m5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  refresh: 'M20 7v5h-5M4 17v-5h5m-3.5-3A7 7 0 0 1 17 6.5L20 12M4 12l3 5.5a7 7 0 0 0 11.5-2.5',
  calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm-2 5h18M8 3v4m8-4v4',
  filter: 'M4 7h16M7 12h10m-7 5h4',
  globe: 'M3 12h18m-9 9a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0 0c2.2-2 3.5-5.3 3.5-9s-1.3-7-3.5-9c-2.2 2-3.5 5.3-3.5 9s1.3 7 3.5 9Z',
  layers: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5',
  down: 'm6 9 6 6 6-6',
  right: 'm9 6 6 6-6 6',
  left: 'm15 6-6 6 6 6',
  search: 'm20 20-4.5-4.5m1.5-5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z',
  close: 'm6 6 12 12M18 6 6 18',
}
type IconName = keyof typeof icons
function Icon({ name, className = 'size-4' }: { name: IconName; className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>
}
const panel = 'rounded-xl border border-[#25334b] bg-[#111c30]'
const control = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#2b3a54] bg-[#121e33] px-3.5 text-sm font-medium text-[#d4def0] hover:border-[#4a6484] hover:bg-[#192a44]'
const muted = 'text-[#a5b5ce]'
const start = (i: Incident) => Date.parse(i.started_at || i.created_at)
const level = (i: Incident): Level => i.impact === 'critical' || i.impact === 'major' || i.impact === 'minor' ? i.impact : 'other'
const open = (i: Incident) => !['resolved', 'postmortem', 'completed'].includes(i.status)
const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const date = (t: number, year = false) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}), timeZone: centralTime }).format(t)
const hm = (t: number) => centralClock.format(t)
const duration = (minutes: number) => {
  const n = Math.round(minutes)
  return n >= 1440 ? `${Math.floor(n / 1440)}d ${Math.floor(n % 1440 / 60)}h` : n >= 60 ? `${Math.floor(n / 60)}h ${n % 60}m` : `${n}m`
}
const elapsed = (i: Incident) => i.resolved_at ? Math.max(0, (Date.parse(i.resolved_at) - start(i)) / 60000) : null
const componentNames = (i: Incident) => [...new Set(i.components.map(c => c.name))]
function Badge({ impact }: { impact: Level }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold ${badges[impact]}`}><span className="size-1.5 rounded-full bg-current" />{titleCase(impact)}</span>
}
function Filter({ label, icon, value, set, options }: { label: string; icon: IconName; value: string; set: (value: string) => void; options: [string, string][] }) {
  return <div className="relative w-full rounded-lg border border-[#2b3a54] bg-[#121e33] text-sm font-medium text-[#d4def0] hover:border-[#4a6484] sm:w-auto">
    <Icon name={icon} className="pointer-events-none absolute top-3.5 left-3 size-4 text-[#9db2ce]" />
    <select aria-label={label} value={value} onChange={e => set(e.target.value)} className="min-h-11 w-full max-w-full appearance-none rounded-lg bg-transparent py-2 pl-9 pr-9 sm:max-w-64">
      {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
    </select>
    <Icon name="down" className="pointer-events-none absolute top-3.5 right-3 size-4 text-[#9db2ce]" />
  </div>
}
function Card({ icon, label, value, note, tone }: { icon: IconName; label: string; value: ReactNode; note: string; tone: string }) {
  return <article className={`${panel} px-4 py-4 sm:px-5`}>
    <div className="flex items-center gap-3"><span className={`grid size-9 shrink-0 place-items-center rounded-lg ${tone}`}><Icon name={icon} className="size-[19px]" /></span><h2 className="text-sm font-medium text-[#bccbe0]">{label}</h2></div>
    <p className="mt-3 text-[30px] leading-none font-semibold tracking-tight tabular-nums text-[#f3f7ff]">{value}</p>
    <p className={`mt-2.5 text-sm ${muted}`}>{note}</p>
  </article>
}
function Trend({ incidents, from, to }: { incidents: Incident[]; from: number; to: number }) {
  const weeks = Math.max(1, Math.ceil((to - from) / 7))
  const values = Array.from({ length: weeks }, () => 0)
  incidents.forEach(i => values[Math.floor((centralDay(start(i)) - from) / 7)]++)
  const weekLabel = (i: number) => dayLabel.format((from + i * 7) * day)
  const max = Math.max(4, Math.ceil(Math.max(...values) / 4) * 4)
  const pts = values.map((v, i) => [weeks === 1 ? 0 : 600 * i / (weeks - 1), 132 - v / max * 132])
  if (weeks === 1) pts.push([600, pts[0][1]])
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ')
  const ticks = [...new Set([0, Math.round((weeks - 1) / 3), Math.round((weeks - 1) * 2 / 3), weeks - 1])]
  return <section aria-labelledby="trend-heading" className={`${panel} min-w-0 p-5`}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div><h2 id="trend-heading" className="font-semibold tracking-tight">Incident volume</h2><p className={`mt-1 text-sm ${muted}`}>Reported incidents over time</p></div>
      <span className="inline-flex items-center gap-2 rounded-md border border-[#293c55] px-2.5 py-1 text-xs font-medium text-[#bfcee5]"><span className="size-2 rounded-full bg-[#47c7f4]" /> Weekly</span>
    </div>
    <div role="img" aria-label={values.map((v, i) => `${weekLabel(i)}: ${v} incidents`).join('; ')} className="mt-5 grid grid-cols-[24px_minmax(0,1fr)] gap-x-2">
      <div aria-hidden="true" className="flex h-[145px] flex-col justify-between text-xs tabular-nums text-[#a5b5ce]">{[max, max * .75, max * .5, max * .25, 0].map(n => <span key={n}>{n}</span>)}</div>
      <div aria-hidden="true" className="relative mt-1.5 h-[133px]">
        <div className="absolute inset-0 flex flex-col justify-between">{[0, 1, 2, 3, 4].map(n => <div key={n} className="border-t border-dashed border-[#2b3b53]" />)}</div>
        <svg viewBox="0 0 600 132" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          <defs><linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#38bdf8" stopOpacity=".29" /><stop offset="1" stopColor="#38bdf8" stopOpacity=".025" /></linearGradient></defs>
          <path d={`${line} L600,132 L0,132 Z`} fill="url(#trend-fill)" />
          <path d={line} fill="none" stroke="#46c8fb" strokeWidth="2.25" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        {pts.map(([x, y], i) => <span key={i} title={`Week of ${weekLabel(Math.min(i, weeks - 1))}: ${values[Math.min(i, weeks - 1)]}`} className="absolute size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#8fe4ff] bg-[#39bff0]" style={{ left: `${x / 6}%`, top: `${y / 1.32}%` }} />)}
      </div>
      <div aria-hidden="true" className="col-start-2 mt-1 flex justify-between gap-1 text-xs text-[#a5b5ce]">{ticks.map(t => <span key={t}>{weekLabel(t)}</span>)}</div>
    </div>
  </section>
}
function Breakdown({ counts, total }: { counts: Record<Level, number>; total: number }) {
  let offset = 0
  const keys = levels.filter(key => key !== 'other' || counts.other > 0)
  return <section aria-labelledby="impact-heading" className={`${panel} min-w-0 p-5`}>
    <h2 id="impact-heading" className="font-semibold tracking-tight">Severity breakdown</h2><p className={`mt-1 text-sm ${muted}`}>Incidents by reported impact</p>
    <div className="mt-5 flex flex-wrap items-center gap-5 xl:flex-nowrap">
      <div className="relative grid size-[139px] shrink-0 place-items-center">
        <svg aria-hidden="true" viewBox="0 0 140 140" className="absolute inset-0 size-full -rotate-90" fill="none">
          <circle cx="70" cy="70" r="57" stroke="#24344d" strokeWidth="15" />
          {keys.map(key => {
            const length = total ? counts[key] / total * 100 : 0
            const position = offset
            offset += length
            return length > 0 && <circle key={key} cx="70" cy="70" r="57" pathLength="100" stroke={colors[key]} strokeWidth="15" strokeDasharray={`${length === 100 ? 100 : Math.max(.2, length - 1.35)} 100`} strokeDashoffset={-position} />
          })}
        </svg>
        <div className="text-center"><div className="text-3xl leading-none font-semibold tabular-nums">{total}</div><div className={`mt-1 text-sm ${muted}`}>Incidents</div></div>
      </div>
      <ul className="min-w-28 flex-1 space-y-3.5">{keys.map(key => <li key={key} className="flex items-center gap-2.5 text-sm"><span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors[key] }} /><span className="flex-1 text-[#c9d5e8]">{titleCase(key)}</span><span className="font-semibold tabular-nums">{counts[key]}</span></li>)}</ul>
    </div>
  </section>
}

function CategoryChart({ counts }: { counts: Map<string, number> }) {
  const entries = categories.map(([name, color]) => ({ name, color, count: counts.get(name.toLowerCase()) ?? 0 }))
  const total = entries.reduce((sum, entry) => sum + entry.count, 0)
  let angle = 0
  const segments = entries.filter(({ count }) => count > 0).map(({ count, color }) => {
    const start = angle
    angle += count / total * 360
    return `${color} ${start}deg ${angle}deg`
  })
  return <section aria-labelledby="category-heading" className={`${panel} mt-4 p-5`}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div><h2 id="category-heading" className="font-semibold tracking-tight">Incidents by service category</h2><p className={`mt-1 text-sm ${muted}`}>Share of category matches in the selected view</p></div>
      <span className="rounded-md border border-[#293c55] px-2.5 py-1 text-sm font-medium text-[#bfcee5] tabular-nums">{total} category {total === 1 ? 'match' : 'matches'}</span>
    </div>
    <div className="mt-4 grid items-center gap-4 lg:grid-cols-[170px_minmax(0,1fr)] lg:gap-7">
      <div className="mx-auto grid size-36 place-items-center rounded-full border border-[#293c55] lg:size-40" aria-hidden="true" style={{ background: total ? `conic-gradient(${segments.join(', ')})` : '#16243a' }}>
        {!total && <span className={`text-sm ${muted}`}>No matches</span>}
      </div>
      <ul aria-label="Incident counts and shares by service category" className="grid gap-x-5 sm:grid-cols-2">
        {entries.map(({ name, color, count }) => <li key={name} className="flex min-h-10 items-center gap-2.5 border-b border-[#25334b] py-2 text-sm">
          <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
          <span className="min-w-0 flex-1 text-[#c9d5e8]">{name}</span>
          <span className="shrink-0 font-semibold tabular-nums">{count}</span>
          <span className={`w-10 shrink-0 text-right tabular-nums ${muted}`}>{total ? Math.round(count / total * 100) : 0}%</span>
        </li>)}
      </ul>
    </div>
    <p className={`mt-4 text-sm ${muted}`}>An incident can affect multiple categories. Each incident counts once per matching category.</p>
  </section>
}

export default function App() {
  const [feed, setFeed] = useState<Feed>(snapshot)
  const [regionMap, setRegionMap] = useState<Record<string, string>>(snapshot.regions)
  const [connection, setConnection] = useState<'connecting' | 'live' | 'snapshot'>('connecting')
  const [refreshing, setRefreshing] = useState(false)
  const [range, setRange] = useState('90')
  const [impact, setImpact] = useState('all')
  const [region, setRegion] = useState('all')
  const [provider, setProvider] = useState<Provider>('All clouds')
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [view, setView] = useState<'overview' | 'explorer'>('overview')
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<Incident | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const request = useRef<AbortController | null>(null)

  async function refresh() {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    const signal = controller.signal
    setRefreshing(true)
    const timer = window.setTimeout(() => controller.abort('timeout'), 12000)
    void fetch(`${source}/api/v2/components.json`, { signal }).then(r => r.ok ? r.json() : null).then((data: { components: { id: string; name: string; group: boolean }[] } | null) => {
      if (data && !signal.aborted) setRegionMap(old => ({ ...old, ...Object.fromEntries(data.components.filter(c => c.group).map(c => [c.id, c.name])) }))
    }).catch(() => {})
    try {
      const response = await fetch(`${source}/api/v2/incidents.json`, { signal, cache: 'no-cache' })
      if (!response.ok) throw new Error('Feed unavailable')
      const data: Feed = await response.json()
      if (!Array.isArray(data.incidents) || !Number.isFinite(Date.parse(data.page?.updated_at))) throw new Error('Invalid feed')
      if (!signal.aborted) { setFeed(data); setConnection('live') }
    } catch {
      if (request.current === controller && (!signal.aborted || signal.reason === 'timeout')) setConnection('snapshot')
    } finally {
      if (request.current === controller && (!signal.aborted || signal.reason === 'timeout')) setRefreshing(false)
      window.clearTimeout(timer)
    }
  }
  useEffect(() => {
    document.title = 'Snowflake Incident Monitor'
    void refresh()
    const interval = window.setInterval(() => void refresh(), 120000)
    return () => { window.clearInterval(interval); request.current?.abort() }
  }, [])
  useEffect(() => {
    if (selected && !dialog.current?.open) dialog.current?.showModal()
  }, [selected])

  const incidents = [...feed.incidents].sort((a, b) => start(b) - start(a))
  const focusRegions = ['Azure - East US 2 (Virginia)', 'AWS - US East (N. Virginia)']
  const virginiaFocus = 'virginia-focus'
  const regionsFor = (i: Incident) => [...new Set(i.components.map(c => c.group_id ? regionMap[c.group_id] : undefined).filter((name): name is string => Boolean(name)))]
  const regions = [...new Set(incidents.flatMap(regionsFor))].sort().filter(name => !focusRegions.includes(name))
  const matchesRegion = (name: string) => region === virginiaFocus ? focusRegions.includes(name) : name === region
  const inCloudScope = (name: string) => (region === 'all' || matchesRegion(name))
    && (provider === 'All clouds' || name.startsWith(`${provider} - `))
  const hasCloudScope = region !== 'all' || provider !== 'All clouds'
  const scopedComponents = (i: Incident) => i.components.filter(c => !hasCloudScope || inCloudScope(regionMap[c.group_id ?? ''] ?? ''))
  const categoryOf = (name: string) => name.trim().toLowerCase()
  const stamp = Date.parse(feed.page.updated_at)
  const to = centralDay(stamp) + 1
  const from = range === 'all' ? (incidents.length ? centralDay(start(incidents[incidents.length - 1])) : to - 90) : to - Number(range)
  const filtered = incidents.filter(i => {
    const location = regionsFor(i)
    const incidentDay = centralDay(start(i))
    return incidentDay >= from && incidentDay < to && (impact === 'all' || level(i) === impact)
      && (!hasCloudScope || location.some(inCloudScope))
      && (category === 'all' || scopedComponents(i).some(c => categoryOf(c.name) === category))
      && (!query.trim() || [i.name, ...location, ...componentNames(i), i.status].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  })
  const counts = { critical: 0, major: 0, minor: 0, other: 0 }
  filtered.forEach(i => counts[level(i)]++)
  const categoryCounts = new Map<string, number>()
  filtered.forEach(i => {
    const matches = new Set(scopedComponents(i).map(c => categoryOf(c.name)))
    matches.forEach(name => {
      if (categoryIds.has(name) && (category === 'all' || category === name)) categoryCounts.set(name, (categoryCounts.get(name) ?? 0) + 1)
    })
  })
  const durations = filtered.map(elapsed).filter((n): n is number => n !== null).sort((a, b) => a - b)
  const median = durations.length ? (durations[Math.floor(durations.length / 2)] + durations[Math.floor((durations.length - 1) / 2)]) / 2 : null
  const active = filtered.filter(open).length
  const activeFeed = incidents.filter(open).length
  const pageSize = 6
  const lastPage = Math.max(0, Math.ceil(filtered.length / pageSize) - 1)
  const currentPage = Math.min(page, lastPage)
  const visible = filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize)
  const reset = () => { setRange('90'); setImpact('all'); setRegion('all'); setProvider('All clouds'); setCategory('all'); setQuery(''); setPage(0) }
  const changeView = (next: typeof view) => { setView(next); setPage(0); window.scrollTo(0, 0) }
  const nav = (id: typeof view, label: string, icon: IconName) => <button onClick={() => changeView(id)} aria-current={view === id ? 'page' : undefined} className={`flex min-h-11 items-center gap-3 whitespace-nowrap rounded-lg px-3 text-left text-sm font-semibold ${view === id ? 'bg-[#12324b] text-[#79ddff]' : 'text-[#aebed6] hover:bg-[#192941] hover:text-white'}`}><Icon name={icon} className="size-[18px]" />{label}</button>
  const columns = 'grid-cols-[minmax(0,1.35fr)_minmax(0,1.35fr)_minmax(75px,.7fr)_minmax(95px,.85fr)_minmax(67px,.55fr)_44px]'

  return <div className="min-h-screen md:grid md:grid-cols-[218px_minmax(0,1fr)]">
    <aside className="flex flex-col gap-4 border-b border-[#24324a] bg-[#0e182a] px-4 py-4 md:sticky md:top-0 md:h-screen md:border-r md:border-b-0 md:py-6">
      <div className="flex items-center gap-3 md:px-2">
        <span className="grid size-10 shrink-0 place-items-center rounded-[11px] border border-[#275271] bg-[#153650] text-[#65d7fe]"><Icon name="snow" className="size-[23px]" /></span>
        <div><div className="text-base leading-tight font-bold tracking-tight">Snowflake</div><div className={`mt-0.5 text-sm ${muted}`}>Incident Monitor</div></div>
      </div>
      <div className="md:mt-7">
        <p className="mb-2 hidden px-3 text-xs font-semibold tracking-[.15em] text-[#a1b4ce] md:block">WORKSPACE</p>
        <nav aria-label="Dashboard" className="flex flex-wrap gap-1.5 md:grid">{nav('overview', 'Overview', 'grid')}{nav('explorer', 'Incident explorer', 'list')}</nav>
      </div>
      <div className="hidden md:block">
        <p className="mt-4 mb-2 px-3 text-xs font-semibold tracking-[.15em] text-[#a1b4ce]">RESOURCES</p>
        <a href={source} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-[#b6c6dd] hover:bg-[#192941]"><Icon name="external" className="size-[18px]" /> Snowflake status</a>
      </div>
      <div className="mt-auto hidden rounded-xl border border-[#26374d] bg-[#111f33] p-3.5 md:block">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#dce8f7]"><span className={`size-2 rounded-full ${connection === 'live' ? 'bg-[#56e4ae] shadow-[0_0_10px_#56e4ae55]' : 'bg-[#fbbf64]'}`} />{connection === 'live' ? 'Live data feed' : connection === 'connecting' ? 'Connecting to feed' : 'Saved snapshot'}</div>
        <a href={`${source}/api/v2/incidents.json`} target="_blank" rel="noreferrer" className={`inline-flex min-h-11 items-center gap-1.5 text-sm hover:text-[#79ddff] ${muted}`}>Official Status API <Icon name="external" className="size-3.5" /></a>
      </div>
    </aside>
    <main className="min-w-0">
      <header className="flex min-h-[65px] flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[#203049] bg-[#0d1728] px-4 py-2 sm:px-7 xl:px-9">
        <div className="flex items-center gap-2.5 text-sm"><span className={muted}>Monitor</span><Icon name="right" className="size-3.5 text-[#899eb9]" /><span className="font-medium">{view === 'overview' ? 'Overview' : 'Incident explorer'}</span></div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {connection === 'live' && <span className={`flex items-center gap-2 text-sm ${activeFeed ? 'text-[#ffd08b]' : 'text-[#8aefc5]'}`}><span className={`size-2 rounded-full ${activeFeed ? 'bg-[#ffd08b]' : 'bg-[#57e0a9]'}`} />{activeFeed ? `${activeFeed} active in feed` : 'No active incidents in feed'}</span>}
          <button className={control} onClick={() => void refresh()} disabled={refreshing}><Icon name="refresh" className={`size-4 ${refreshing ? 'motion-safe:animate-spin' : ''}`} />{refreshing ? 'Refreshing' : 'Refresh'}</button>
        </div>
      </header>
      <div className="mx-auto max-w-[1600px] px-4 pt-7 pb-8 sm:px-7 xl:px-9">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs font-bold tracking-[.16em] text-[#75d9fb]"><Icon name="activity" /> SERVICE INTELLIGENCE</p>
            <h1 className="text-3xl leading-tight font-semibold tracking-[-.035em] sm:text-[38px]">{view === 'overview' ? 'Incident overview' : 'Incident explorer'}</h1>
            <p className={`mt-2 text-sm leading-6 sm:text-base ${muted}`}>{view === 'overview' ? 'Track Snowflake service disruptions and assess their potential impact.' : 'Search public reports by incident ID, component, or cloud region.'}</p>
          </div>
          <p role="status" className={`text-sm tabular-nums ${muted}`}>{connection === 'snapshot' ? 'Saved data · ' : connection === 'connecting' ? 'Connecting · ' : 'Feed updated · '}{date(stamp)}, {hm(stamp)}</p>
        </div>
        {connection === 'snapshot' && <p className="mt-4 rounded-lg border border-[#5e4a32] bg-[#2a231f] px-3 py-2 text-sm text-[#ffd49b]">The live feed is unavailable. Showing the most recent data available to this page.</p>}
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <Filter label="Date range" icon="calendar" value={range} set={v => { setRange(v); setPage(0) }} options={ [['30', 'Last 30 days'], ['90', 'Last 90 days'], ['all', 'All available dates']] } />
          <Filter label="Severity" icon="filter" value={impact} set={v => { setImpact(v); setPage(0) }} options={[['all', 'All severities'], ...levels.filter(i => i !== 'other' || incidents.some(x => level(x) === 'other')).map(i => [i, titleCase(i)] as [string, string])]} />
          <Filter label="Cloud region" icon="globe" value={region} set={v => { setRegion(v); setPage(0) }} options={[['all', 'All regions'], [virginiaFocus, 'Virginia focus (Azure + AWS)'], ...[...focusRegions, ...regions].map(r => [r, r] as [string, string])]} />
          <Filter label="Service category" icon="layers" value={category} set={v => { setCategory(v); setPage(0) }} options={[['all', 'All service categories'], ...categories.map(([name]): [string, string] => [categoryOf(name), name])]} />
          {(range !== '90' || impact !== 'all' || region !== 'all' || provider !== 'All clouds' || category !== 'all' || query) && <button className="min-h-11 rounded-lg px-3 text-sm font-semibold text-[#80ddff] hover:bg-[#16334a]" onClick={reset}>Reset filters</button>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span id="provider-label" className={`text-sm font-medium ${muted}`}>Cloud provider</span>
          <div role="group" aria-labelledby="provider-label" className="inline-flex min-w-0 flex-wrap gap-1 rounded-lg border border-[#2b3a54] bg-[#0e192c] p-1">
            {providers.map(name => <button key={name} type="button" aria-pressed={provider === name} onClick={() => { setProvider(name); setPage(0) }} className={`min-h-11 min-w-11 rounded-md px-2.5 text-sm font-semibold sm:px-3 ${provider === name ? 'bg-[#15384f] text-[#8ce0ff]' : 'text-[#b6c6dd] hover:bg-[#192a44]'}`}>{name}</button>)}
          </div>
        </div>
        {region === virginiaFocus && <p className={`mt-2 text-sm ${muted}`}>Showing incidents that affect Azure East US 2 (Virginia), AWS US East (N. Virginia), or both.</p>}
        {view === 'overview' && <>
          <section aria-label="Incident metrics" className="mt-5 grid grid-cols-1 gap-3.5 min-[400px]:grid-cols-2 xl:grid-cols-4">
            <Card icon="activity" label="Total incidents" value={filtered.length} note="In the selected view" tone="bg-[#16384f] text-[#73d9fc]" />
            <Card icon="alert" label="Critical incidents" value={counts.critical} note={filtered.length ? `${Math.round(counts.critical / filtered.length * 100)}% of reported incidents` : 'No matching incidents'} tone="bg-[#392536] text-[#fda4af]" />
            <Card icon="clock" label="Median time to resolve" value={median === null ? '—' : duration(median)} note="From public incident timestamps" tone="bg-[#282947] text-[#c1b8ff]" />
            <Card icon="pulse" label="Active incidents" value={active} note={active ? 'Unresolved in the selected view' : 'None in the selected view'} tone="bg-[#163c3b] text-[#80e8ba]" />
          </section>
          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <Trend incidents={filtered} from={from} to={to} /><Breakdown counts={counts} total={filtered.length} />
          </div>
          <CategoryChart counts={categoryCounts} />
        </>}
        <section aria-labelledby="recent" className={`${panel} mt-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
            <div><h2 id="recent" className="font-semibold tracking-tight">{view === 'overview' ? 'Recent incidents' : 'Incident reports'}</h2><p className={`mt-1 text-sm ${muted}`}>Latest public reports from Snowflake Status</p></div>
            <label className="relative w-full sm:w-56"><Icon name="search" className="pointer-events-none absolute top-3.5 left-3 size-4 text-[#a8bbd4]" /><input type="search" aria-label="Search incidents" placeholder="Search incidents…" value={query} onChange={e => { setQuery(e.target.value); setPage(0) }} className="min-h-11 w-full rounded-lg border border-[#30405b] bg-[#0e192c] pr-3 pl-9 text-sm placeholder:text-[#a5b5ce]" /></label>
          </div>
          <div role="table" aria-label="Snowflake incident reports" className="w-full">
            <div role="row" className={`sr-only lg:not-sr-only lg:grid ${columns} items-center gap-2 border-y border-[#27374f] bg-[#142137] px-5 py-3 text-sm font-medium text-[#b4c5dd]`}>
              {['Incident', 'Cloud / Region', 'Severity', 'Started (CT)', 'Duration', 'Details'].map(label => <div role="columnheader" key={label} className={label === 'Details' ? 'sr-only' : ''}>{label}</div>)}
            </div>
            {visible.map(i => {
              const time = start(i), minutes = elapsed(i)
              const scoped = scopedComponents(i).filter(c => category === 'all' || categoryOf(c.name) === category)
              const components = [...new Set([...scoped.map(c => c.name), ...componentNames(i)])]
              const locations = [...new Set([...scoped.map(c => regionMap[c.group_id ?? '']).filter(Boolean), ...regionsFor(i)])]
              return <div role="row" key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 border-b border-[#26364d] px-4 py-3 text-sm last:border-b-0 hover:bg-[#16243b] sm:px-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1.35fr)_minmax(75px,.7fr)_minmax(95px,.85fr)_minmax(67px,.55fr)_44px] lg:gap-2 lg:py-1.5">
                <div role="cell" className="min-w-0"><div className="break-words font-semibold text-[#edf4ff]">{i.name}</div><div className={`mt-0.5 truncate ${muted}`} title={components.join(', ')}>{components[0] || 'Service incident'}{components.length > 1 ? ` +${components.length - 1}` : ''}</div></div>
                <div role="cell" className="col-start-1 row-start-2 min-w-0 truncate text-[#bdcbe1] lg:col-start-auto lg:row-start-auto" title={locations.join(', ')}>{locations[0] || 'Region not listed'}{locations.length > 1 ? ` +${locations.length - 1}` : ''}</div>
                <div role="cell" className="col-start-2 row-start-1 lg:col-start-auto lg:row-start-auto"><Badge impact={level(i)} /></div>
                <div role="cell" className="text-[#c5d3e8]"><span>{date(time)}</span><span className={`ml-1.5 whitespace-nowrap ${muted}`}>{hm(time)}</span></div>
                <div role="cell" className="col-start-2 row-start-2 text-[#c5d3e8] lg:col-start-auto lg:row-start-auto">{minutes === null ? (open(i) ? 'Ongoing' : '—') : duration(minutes)}</div>
                <div role="cell" className="justify-self-end"><button aria-label={`View incident ${i.name}`} onClick={e => { trigger.current = e.currentTarget; setSelected(i) }} className="grid size-11 place-items-center rounded-lg text-[#8edcff] hover:bg-[#203854]"><Icon name="right" /></button></div>
              </div>
            })}
            {!visible.length && <div role="row"><div role="cell" className={`border-t border-[#26364d] px-5 py-10 text-center text-sm ${muted}`}>No incidents match your filters. <button onClick={reset} className="min-h-11 rounded px-2 font-semibold text-[#8edcff] hover:underline">Reset filters</button></div></div>}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#27374f] px-4 py-2 sm:px-5">
            <p className={`text-sm tabular-nums ${muted}`}>{filtered.length ? `Showing ${currentPage * pageSize + 1}–${Math.min(filtered.length, (currentPage + 1) * pageSize)} of ${filtered.length}` : '0 incidents'}</p>
            <div className="flex items-center gap-1"><button aria-label="Previous page" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)} className="grid size-11 place-items-center rounded-md text-[#c8dcf4] hover:bg-[#203450] disabled:text-[#8498b3] disabled:hover:bg-transparent"><Icon name="left" /></button><span className={`text-sm ${muted}`}>{currentPage + 1} / {lastPage + 1}</span><button aria-label="Next page" disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)} className="grid size-11 place-items-center rounded-md text-[#c8dcf4] hover:bg-[#203450] disabled:text-[#8498b3] disabled:hover:bg-transparent"><Icon name="right" /></button></div>
          </div>
        </section>
        <footer className={`mt-3 flex flex-wrap items-center justify-between gap-x-3 text-sm ${muted}`}><span>Public incident records do not measure account-level downtime.</span><a href={`${source}/history`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-[#8edcff] hover:underline">Snowflake status history <Icon name="external" /></a></footer>
      </div>
    </main>
    <dialog ref={dialog} aria-labelledby="detail-title" onClose={() => { setSelected(null); trigger.current?.focus() }} className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-[680px] overflow-y-auto rounded-2xl border border-[#354965] bg-[#111c30] p-0 text-[#f1f6ff] shadow-2xl backdrop:bg-[#070d19]/80">
      {selected && <div className="p-5 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div><p className="mb-2 text-xs font-semibold tracking-[.15em] text-[#78dbff]">PUBLIC INCIDENT REPORT</p><h2 id="detail-title" className="break-words text-2xl font-semibold">{selected.name}</h2></div>
          <button autoFocus onClick={() => dialog.current?.close()} aria-label="Close incident details" className={`${control} size-11 shrink-0 px-0`}><Icon name="close" /></button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3"><Badge impact={level(selected)} /><span className={`text-sm ${muted}`}>{titleCase(selected.status)} · {date(start(selected), true)}, {hm(start(selected))}</span></div>
        <dl className="mt-4 grid gap-3 rounded-lg border border-[#2a3a54] bg-[#0e192b] p-4 text-sm sm:grid-cols-2">
          <div><dt className={muted}>Cloud / Region</dt><dd className="mt-1">{regionsFor(selected).join(' · ') || 'Region not listed'}</dd></div>
          <div><dt className={muted}>Affected components</dt><dd className="mt-1">{componentNames(selected).join(', ') || 'Not listed'}</dd></div>
        </dl>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-3"><h3 className="font-semibold">Incident updates</h3><a className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#8edcff] hover:underline" href={`${source}/incidents/${encodeURIComponent(selected.id)}`} target="_blank" rel="noreferrer">View official report <Icon name="external" /></a></div>
        <p className={`mb-3 text-sm ${muted}`}>Update timestamps use Central Time. Times quoted in Snowflake’s report text remain as published.</p>
        <ol className="mt-2 space-y-3">{[...selected.incident_updates].sort((a, b) => Date.parse(b.display_at || b.created_at) - Date.parse(a.display_at || a.created_at)).map(u => {
          const time = Date.parse(u.display_at || u.created_at)
          return <li key={u.id} className="rounded-lg border border-[#273851] px-4 py-3 text-sm"><div className="flex flex-wrap justify-between gap-1"><strong className="text-[#8edcff]">{titleCase(u.status)}</strong><span className={muted}>{date(time)}, {hm(time)}</span></div><p className="mt-2 leading-relaxed break-words whitespace-pre-wrap text-[#ccd8eb]">{u.body.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1').replace(/\\([()])/g, '$1')}</p></li>
        })}</ol>
        {!selected.incident_updates.length && <p className={`mt-3 text-sm ${muted}`}>No public updates were included in the feed.</p>}
      </div>}
    </dialog>
  </div>
}
