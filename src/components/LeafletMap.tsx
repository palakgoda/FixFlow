import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CATEGORY_LABELS,
  DEFAULT_CENTER,
  URGENCY_COLORS,
  URGENCY_LABELS,
  type ReportRecord,
} from '../types';

function createPinIcon(color: string, isDemo = false, isSelected = false): L.DivIcon {
  const size = isSelected ? 34 : 28;
  const stroke = isSelected ? '#0f172a' : '#ffffff';
  const strokeWidth = isSelected ? 2.5 : 2;
  const ring = isDemo
    ? `<circle cx="14" cy="13" r="4.5" fill="none" stroke="white" stroke-width="1.5" stroke-dasharray="2 1.5" />`
    : `<circle cx="14" cy="13" r="4" fill="white" />`;

  return L.divIcon({
    className: 'fixflow-map-pin',
    html: `<svg width="${size}" height="${Math.round(size * 1.25)}" viewBox="0 0 28 35" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 2px 4px rgba(15,23,42,0.28));">
      <path d="M14 1.5C7.1 1.5 1.5 7.05 1.5 13.9C1.5 22.9 14 33.5 14 33.5C14 33.5 26.5 22.9 26.5 13.9C26.5 7.05 20.9 1.5 14 1.5Z" fill="${color}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
      ${ring}
    </svg>`,
    iconSize: [size, Math.round(size * 1.25)],
    iconAnchor: [size / 2, Math.round(size * 1.25)],
    popupAnchor: [0, -Math.round(size * 1.1)],
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface PickerMapProps {
  mode: 'picker';
  selectedLocation: [number, number] | null;
  onSelectLocation: (coords: [number, number]) => void;
  heightClass?: string;
}

interface DashboardMapProps {
  mode: 'dashboard';
  reports: ReportRecord[];
  selectedReportId?: string | null;
  onSelectReport?: (report: ReportRecord) => void;
  heightClass?: string;
}

type LeafletMapProps = PickerMapProps | DashboardMapProps;

export default function LeafletMap(props: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectLocationRef = useRef<((coords: [number, number]) => void) | null>(null);
  const onSelectReportRef = useRef<((report: ReportRecord) => void) | null>(null);

  if (props.mode === 'picker') {
    onSelectLocationRef.current = props.onSelectLocation;
  } else {
    onSelectReportRef.current = props.onSelectReport ?? null;
  }

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: DEFAULT_CENTER,
      zoom: 14,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layerGroup;

    if (props.mode === 'picker') {
      map.on('click', (e: L.LeafletMouseEvent) => {
        if (onSelectLocationRef.current) {
          onSelectLocationRef.current([
            Number(e.latlng.lat.toFixed(6)),
            Number(e.latlng.lng.toFixed(6)),
          ]);
        }
      });
    }

    // Ensure map renders tiles cleanly after container layout settles
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, [props.mode]);

  // Sync picker pin
  const pickerLat = props.mode === 'picker' && props.selectedLocation ? props.selectedLocation[0] : null;
  const pickerLng = props.mode === 'picker' && props.selectedLocation ? props.selectedLocation[1] : null;

  useEffect(() => {
    if (props.mode !== 'picker' || !markersLayerRef.current || !mapRef.current) return;
    markersLayerRef.current.clearLayers();

    if (pickerLat !== null && pickerLng !== null) {
      const marker = L.marker([pickerLat, pickerLng], {
        icon: createPinIcon('#0E7490', false, true),
      });
      marker.bindPopup(
        `<div style="font-size:12px;color:#0f172a;">
          <div style="font-weight:600;">Selected issue location</div>
          <div style="font-family:IBM Plex Mono,monospace;color:#475569;margin-top:2px;">${pickerLat.toFixed(5)}, ${pickerLng.toFixed(5)}</div>
        </div>`,
      );
      marker.addTo(markersLayerRef.current);
    }
  }, [props.mode, pickerLat, pickerLng]);

  // Sync dashboard pins
  const dashboardReports = props.mode === 'dashboard' ? props.reports : null;
  const selectedId = props.mode === 'dashboard' ? props.selectedReportId ?? null : null;

  useEffect(() => {
    if (props.mode !== 'dashboard' || !markersLayerRef.current || !mapRef.current || !dashboardReports) return;
    const layer = markersLayerRef.current;
    const map = mapRef.current;
    layer.clearLayers();

    const bounds: L.LatLngExpression[] = [];

    dashboardReports.forEach((report) => {
      const color = URGENCY_COLORS[report.urgency] ?? '#0E7490';
      const isSelected = selectedId === report.id;
      const marker = L.marker([report.latitude, report.longitude], {
        icon: createPinIcon(color, report.is_demo === 1, isSelected),
      });

      const demoTag = report.is_demo === 1 ? ' · [DEMO]' : '';
      const popupHtml = `
        <div style="min-width:190px;max-width:240px;">
          <div style="font-size:11px;font-weight:600;color:${color};">
            ${escapeHtml(URGENCY_LABELS[report.urgency])} urgency${escapeHtml(demoTag)}
          </div>
          <div style="font-size:13px;font-weight:600;color:#0f172a;margin-top:2px;">
            ${escapeHtml(CATEGORY_LABELS[report.category])}
          </div>
          <div style="font-size:12px;color:#475569;margin-top:2px;">
            ${escapeHtml(report.location_label)}
          </div>
          <div style="font-size:11px;color:#64748b;margin-top:6px;">
            Status: <strong style="color:#0f172a;">${escapeHtml(report.status)}</strong>
          </div>
          <div style="font-size:11px;font-family:IBM Plex Mono,monospace;color:#64748b;margin-top:2px;">
            ${report.latitude.toFixed(4)}, ${report.longitude.toFixed(4)}
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.on('click', () => {
        if (onSelectReportRef.current) {
          onSelectReportRef.current(report);
        }
      });
      marker.addTo(layer);
      bounds.push([report.latitude, report.longitude]);
    });

    if (bounds.length > 0 && !selectedId) {
      if (bounds.length === 1) {
        map.setView(bounds[0], 15, { animate: true });
      } else {
        map.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 15 });
      }
    }
  }, [props.mode, dashboardReports, selectedId]);

  const heightClass = props.heightClass ?? 'h-[360px]';

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-lg border border-slate-200 bg-slate-100 overflow-hidden`}
      aria-label={
        props.mode === 'picker'
          ? 'Interactive map centered on Dombivli and Mumbai. Click to pick the issue location.'
          : 'Interactive priority map showing reported water leaks and drain hazards.'
      }
    />
  );
}
