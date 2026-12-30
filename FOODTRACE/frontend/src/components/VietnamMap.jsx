import { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import 'leaflet-polylinedecorator';
import { GeoJSON, MapContainer, Marker, Popup, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { Layers, Maximize2 } from 'lucide-react';
import { ENT_TYPES, dateTime, qty } from '../services/format';
import { cn } from './ui';

let geoCache = null;
function useVietnam() {
  const [geo, setGeo] = useState(geoCache);
  useEffect(() => {
    if (geoCache) return;
    fetch('/geo/vietnam.geojson').then((r) => r.json()).then((g) => { geoCache = g; setGeo(g); }).catch(() => {});
  }, []);
  return geo;
}

const VN_BOUNDS = [[7.2, 102], [23.5, 117.5]];

function markerIcon(e, active) {
  const c = ENT_TYPES[e.type]?.color || '#475569';
  const size = active ? 38 : 30;
  return L.divIcon({
    className: 'ft-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:999px;background:${c};border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);color:#fff;font:700 ${e.code.length > 2 ? 8 : 10}px/1 sans-serif;display:flex;align-items:center;justify-content:center;opacity:${e.is_active === false ? 0.45 : 1}">${e.code}</div>`,
  });
}

function curve(a, b, bend) {
  const [y1, x1] = a;
  const [y2, x2] = b;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const cx = mx - (y2 - y1) * bend;
  const cy = my + (x2 - x1) * bend;
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const u = 1 - t;
    pts.push([u * u * y1 + 2 * u * t * cy + t * t * y2, u * u * x1 + 2 * u * t * cx + t * t * x2]);
  }
  return pts;
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function Routes({ routes, byId, colors, focus }) {
  const map = useMap();
  useEffect(() => {
    const group = L.layerGroup().addTo(map);
    const seen = {};
    routes.forEach((r) => {
      const a = byId[r.from];
      const b = byId[r.to];
      if (!a || !b) return;
      const key = [r.from, r.to].sort().join('-');
      const n = seen[key] || 0;
      seen[key] = n + 1;
      const bend = 0.18 + n * 0.12;
      const pts = curve([a.latitude, a.longitude], [b.latitude, b.longitude], bend);
      const color = colors?.[r.branch] || '#059669';
      const dim = focus && focus !== r.branch;
      const opacity = dim ? 0.15 : 0.95;
      const line = L.polyline(pts, { color, weight: dim ? 2 : 3.5, opacity, dashArray: r.status === 'PENDING' ? '6 8' : null }).addTo(group);
      if (!dim) L.polyline(pts, { color: '#fff', weight: 1.5, opacity: 0.7, className: 'ft-flow', interactive: false }).addTo(group);
      L.polylineDecorator(line, {
        patterns: [{ offset: '55%', repeat: 0, symbol: L.Symbol.arrowHead({ pixelSize: 13, polygon: true, pathOptions: { stroke: false, fillColor: color, fillOpacity: opacity } }) }],
      }).addTo(group);
      line.bindPopup(`<div style="min-width:180px;font-size:12px;line-height:1.5">
        <b>${esc(r.product)}</b> · Lô ${esc(r.batch)}<br/>
        ${esc(a.name)} → ${esc(b.name)}<br/>
        Số lượng: ${esc(qty(r.quantity, r.unit))}<br/>
        Xuất: ${esc(dateTime(r.shippedAt))}<br/>
        ${r.receivedAt ? `Nhận: ${esc(dateTime(r.receivedAt))}` : '<i>Đang vận chuyển</i>'}
        ${r.vehicle ? `<br/>${esc(r.vehicle)}` : ''}</div>`);
    });
    return () => group.remove();
  }, [map, routes, byId, colors, focus]);
  return null;
}

function Fit({ points, mode, once }) {
  const map = useMap();
  const key = once ? 'once' : points.map((p) => p.join(',')).join('|');
  useEffect(() => {
    if (mode === 'vn' || !points.length) map.fitBounds(VN_BOUNDS);
    else if (points.length === 1) map.setView(points[0], 11);
    else map.fitBounds(points, { padding: [45, 45], maxZoom: 13 });
  }, [map, key, mode]); // eslint-disable-line
  return null;
}

function Picker({ onPick }) {
  useMapEvents({ click: (e) => onPick?.(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5))) });
  return null;
}

function ZoomWatch({ onZoom }) {
  const map = useMapEvents({ zoomend: () => onZoom(map.getZoom()) });
  useEffect(() => { onZoom(map.getZoom()); }, [map, onZoom]);
  return null;
}

function Resizer() {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 200);
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => { clearTimeout(t); ro.disconnect(); };
  }, [map]);
  return null;
}

export default function VietnamMap({ enterprises = [], routes = [], colors, focus, height = 520, onPick, picked, showLabels = true, className }) {
  const geo = useVietnam();
  const [tiles, setTiles] = useState(true);
  const [mode, setMode] = useState('fit');
  const [zoom, setZoom] = useState(5);
  const byId = useMemo(() => Object.fromEntries(enterprises.map((e) => [e.id, e])), [enterprises]);
  const focused = focus ? routes.filter((r) => r.branch === focus).flatMap((r) => [byId[r.from], byId[r.to]]).filter(Boolean) : [];
  const points = picked ? [picked] : (focused.length ? focused : enterprises).map((e) => [e.latitude, e.longitude]);

  return (
    <div className={cn('relative overflow-hidden rounded-xl border border-slate-200', className)} style={{ height }}>
      <MapContainer center={[16, 107]} zoom={5} minZoom={4} maxZoom={18} zoomSnap={0.25} zoomDelta={0.5} wheelPxPerZoomLevel={120} scrollWheelZoom className="h-full w-full">
        <Resizer />
        <ZoomWatch onZoom={setZoom} />
        {tiles && (
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
        )}
        {geo && (
          <GeoJSON
            key={tiles ? 't' : 'g'}
            data={geo}
            interactive={!onPick && !tiles}
            style={{ color: '#047857', weight: tiles ? 0.6 : 1, opacity: tiles ? 0.35 : 0.7, fillColor: '#bbf7d0', fillOpacity: tiles ? 0.08 : 0.9 }}
            onEachFeature={(f, l) => l.bindTooltip(f.properties.name, { sticky: true })}
          />
        )}
        {!tiles && [['QĐ. Hoàng Sa (Việt Nam)', [16.5, 112]], ['QĐ. Trường Sa (Việt Nam)', [10, 114]]].map(([t, p]) => (
          <Marker key={t} position={p} icon={L.divIcon({ className: 'ft-marker', html: `<div style="white-space:nowrap;font:600 11px sans-serif;color:#065f46">${t}</div>` })} interactive={false} />
        ))}
        {routes.length > 0 && <Routes routes={routes} byId={byId} colors={colors} focus={focus} />}
        {enterprises.map((e) => (
          <Marker key={e.id} position={[e.latitude, e.longitude]} icon={markerIcon(e)}>
            <Tooltip key={showLabels && zoom >= 11 ? 'p' : 'h'} permanent={showLabels && zoom >= 11} direction="bottom" offset={[0, 14]} className="ft-label">{e.name}</Tooltip>
            <Popup>
              <div className="min-w-[190px] text-xs leading-5">
                <div className="text-sm font-semibold text-slate-900">{e.name}</div>
                <div style={{ color: ENT_TYPES[e.type]?.color }} className="font-medium">{ENT_TYPES[e.type]?.label} · {e.code}</div>
                <div>MST: {e.tax_code}</div>
                <div>{e.address}</div>
                {e.description && <div className="mt-1 text-slate-500">{e.description}</div>}
              </div>
            </Popup>
          </Marker>
        ))}
        {onPick && <Picker onPick={onPick} />}
        {picked && <Marker position={picked} icon={L.divIcon({ className: 'ft-marker', iconSize: [22, 22], iconAnchor: [11, 11], html: '<div style="width:22px;height:22px;border-radius:99px;background:#dc2626;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4)"></div>' })} />}
        <Fit points={points} mode={mode} once={Boolean(onPick)} />
      </MapContainer>
      <div className="absolute right-3 top-3 z-[500] flex gap-1.5">
        <button type="button" onClick={() => setMode(mode === 'fit' ? 'vn' : 'fit')} className="flex items-center gap-1 rounded-lg bg-white/95 px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow hover:bg-white">
          <Maximize2 className="h-3.5 w-3.5" />{mode === 'fit' ? 'Toàn Việt Nam' : 'Khu vực liên quan'}
        </button>
        <button type="button" onClick={() => setTiles(!tiles)} title="Chuyển bản đồ nền" className="flex items-center gap-1 rounded-lg bg-white/95 px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow hover:bg-white">
          <Layers className="h-3.5 w-3.5" />{tiles ? 'Bản đồ ngoại tuyến' : 'Bản đồ chi tiết'}
        </button>
      </div>
    </div>
  );
}
