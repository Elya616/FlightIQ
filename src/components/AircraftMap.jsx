import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { getLiveData } from '../data/live-api'
import { friendlyError } from '../data/travel'
import Icon from './Icon'
import './AircraftMap.css'

const REGIONS = [
  { id: 'northeast', label: '美国东北部 / 加拿大东部', bounds: [[36, -85], [49, -65]] },
  { id: 'west', label: '美国 / 加拿大西海岸', bounds: [[30, -130], [55, -110]] },
  { id: 'central', label: '美国 / 加拿大中部', bounds: [[25, -110], [55, -85]] },
  { id: 'north_america', label: '北美全域', bounds: [[15, -170], [75, -50]] }
]
const formatNumber = (value, factor, unit) => Number.isFinite(value) ? `${Math.round(value * factor).toLocaleString()} ${unit}` : '未提供'

export default function AircraftMap() {
  const [region, setRegion] = useState('northeast')
  const [snapshot, setSnapshot] = useState(null)
  const [selected, setSelected] = useState(null)
  const [filter, setFilter] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tileError, setTileError] = useState(false)
  const [clock, setClock] = useState(Date.now())
  const element = useRef(null)
  const map = useRef(null)
  const layer = useRef(null)
  const active = useRef(null)
  const currentRegion = REGIONS.find(r => r.id === region)
  const aircraft = useMemo(() => (snapshot?.aircraft || []).filter(a => (a.callsign || a.icao24).toUpperCase().includes(filter.trim().toUpperCase())), [snapshot, filter])

  useEffect(() => {
    const instance = L.map(element.current, { preferCanvas: true, scrollWheelZoom: false, minZoom: 2, maxZoom: 12 })
    instance.fitBounds(REGIONS[0].bounds)
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', noWrap: true
    }).addTo(instance)
    tiles.on('tileerror', () => setTileError(true))
    const markers = L.layerGroup().addTo(instance)
    map.current = instance
    layer.current = markers
    const observer = new ResizeObserver(() => instance.invalidateSize())
    observer.observe(element.current)
    // This timer only updates the stale-data label; it never requests aircraft data.
    const timer = setInterval(() => setClock(Date.now()), 30000)
    return () => {
      active.current?.abort()
      active.current = null
      observer.disconnect()
      clearInterval(timer)
      instance.remove()
      map.current = null
      layer.current = null
    }
  }, [])

  useEffect(() => { map.current?.fitBounds(currentRegion.bounds) }, [region])

  useEffect(() => {
    if (!layer.current) return
    layer.current.clearLayers()
    for (const a of aircraft) {
      const marker = L.marker([a.latitude, a.longitude], {
        keyboard: false,
        icon: L.divIcon({ className: `aircraft-symbol ${selected?.icao24 === a.icao24 ? 'selected' : ''}`, iconSize: [23, 23], iconAnchor: [11.5, 11.5],
          html: `<svg viewBox="0 0 24 24" style="transform:rotate(${Number.isFinite(a.heading) ? a.heading : 0}deg)" aria-hidden="true"><path d="m12 2-3 7-6 3v2l7-2v6l-2 2v1l4-1 4 1v-1l-2-2v-6l7 2v-2l-6-3Z"/></svg>` })
      })
      const label = document.createElement('span')
      label.textContent = a.callsign || a.icao24
      marker.bindTooltip(label)
      marker.on('click', () => setSelected(a))
      marker.addTo(layer.current)
    }
  }, [aircraft, selected])

  function changeRegion(value) {
    active.current?.abort()
    active.current = null
    setBusy(false)
    setRegion(value)
    setSnapshot(null)
    setSelected(null)
    setError('')
    setFilter('')
  }

  async function load() {
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    const timeout = setTimeout(() => controller.abort(), 25000)
    setBusy(true)
    setError('')
    try {
      const data = await getLiveData(`/api/aircraft?region=${region}`, controller.signal)
      if (controller.signal.aborted) return
      if (!Array.isArray(data.aircraft)) throw new Error('The position service returned an invalid aircraft list.')
      setSnapshot(data)
      setSelected(null)
      setClock(Date.now())
    } catch (err) {
      if (active.current === controller) setError(controller.signal.aborted ? '位置查询超时，请稍后重试。' : friendlyError(err))
    } finally {
      clearTimeout(timeout)
      if (active.current === controller) setBusy(false)
    }
  }

  const stale = snapshot && clock - Date.parse(snapshot.sourceTime) > 180000
  return <section className="aircraft-section" aria-labelledby="aircraft-title">
    <div className="section-heading"><h2 id="aircraft-title">北美空域观察</h2><span className="source-tag"><i />OpenSky 观测位置</span></div>
    <p className="muted">选择区域后加载当前飞机。位置按快照展示，拖动地图和筛选不消耗新的航班查询。</p>
    <div className="flight-form map-controls">
      <label className="field" htmlFor="map-region"><span>查看区域</span><select id="map-region" value={region} onChange={e => changeRegion(e.target.value)}>{REGIONS.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}</select></label>
      <label className="field" htmlFor="callsign-filter"><span>筛选呼号 / 飞机识别码</span><input id="callsign-filter" placeholder="例如 AAL / ACA" value={filter} onChange={e => { setFilter(e.target.value); setSelected(null) }} /></label>
      <button className="primary-button" type="button" disabled={busy} onClick={load}><Icon name="refresh" size={17} />{busy ? '加载中…' : snapshot ? '刷新位置' : '加载当前飞机'}</button>
    </div>
    {error && <p className="error-message" role="alert">{error}{snapshot ? ' 当前仍显示上次取得的位置。' : ''}</p>}
    {busy && <p className="muted" role="status">正在获取 OpenSky 观测位置…</p>}
    {tileError && <p className="warning-message" role="status">部分底图未能加载，飞机坐标仍可在下方列表中查看。</p>}
    {snapshot ? <div className="map-summary" role="status"><span><i className="online-dot" /><strong>{aircraft.length.toLocaleString()}</strong> 架可见 / {snapshot.aircraft.length.toLocaleString()} 架观测</span><span>观测时间 {new Date(snapshot.sourceTime).toLocaleString('zh-CN')} · {snapshot.cached ? '缓存快照（约 2 分钟）' : '本次获取'}{stale ? ' · 快照已过时，请刷新' : ''}</span></div>
      : <div className="map-summary"><span><Icon name="info" size={15} />点击「加载当前飞机」获取真实位置</span><span>按需更新 · 不生成演示飞机</span></div>}
    <div className="aircraft-map" ref={element} role="region" aria-label="飞机位置交互地图" />
    {snapshot && !aircraft.length && <p className="muted" role="status">当前筛选下没有近期位置有效的空中飞机。接收站覆盖并非完整。</p>}
    {aircraft.length > 0 && <label className="field aircraft-picker" htmlFor="aircraft-picker"><span>选择飞机，或直接点击地图上的飞机图标</span><select id="aircraft-picker" value={selected?.icao24 || ''} onChange={e => {
      const a = aircraft.find(item => item.icao24 === e.target.value)
      setSelected(a || null)
      if (a) map.current?.panTo([a.latitude, a.longitude])
    }}><option value="">选择一架飞机</option>{aircraft.map(a => <option key={a.icao24} value={a.icao24}>{a.callsign || '呼号未提供'} · {a.icao24}</option>)}</select></label>}
    {selected && <article className="aircraft-details" aria-label="飞机详情">
      <h3><Icon name="plane" />{selected.callsign || '呼号未提供'} <small> · {selected.icao24}</small></h3>
      <dl className="detail-grid">
        <div><dt>经纬度</dt><dd>{selected.latitude.toFixed(3)}, {selected.longitude.toFixed(3)}</dd></div>
        <div><dt>气压高度</dt><dd>{formatNumber(selected.altitudeMeters, 3.28084, '英尺')}</dd></div>
        <div><dt>地速</dt><dd>{formatNumber(selected.speedMetersPerSecond, 1.94384, '节')}</dd></div>
        <div><dt>航向</dt><dd>{formatNumber(selected.heading, 1, '°')}</dd></div>
        <div><dt>注册国家</dt><dd>{selected.registrationCountry || '未提供'}</dd></div>
        <div><dt>位置报告时间</dt><dd>{new Date(selected.positionTime).toLocaleString('zh-CN')}</dd></div>
      </dl>
      <p className="data-caption">呼号为飞机应答机报告，不能直接视为机票航班号。此页面不推断目的地、延误或取消情况。</p>
    </article>}
    <p className="data-caption map-attribution">飞机数据：<a href="https://opensky-network.org/" target="_blank" rel="noreferrer">The OpenSky Network</a> · <a href="https://doi.org/10.1109/IPSN.2014.6846745" target="_blank" rel="noreferrer">研究来源</a>。免费个人 / 非营利用途受来源条款约束。展示近期位置快照，不补全缺失航迹。</p>
  </section>
}
