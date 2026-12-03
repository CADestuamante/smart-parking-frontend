import { useEffect, useRef, useState } from 'react'
import L, { type LatLngBoundsExpression, type LatLngTuple } from 'leaflet'
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import MarkerClusterGroup from 'react-leaflet-cluster'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'
import type { ParkingLot } from '../api/client'

const MAP_BOUNDS: LatLngBoundsExpression = [[15.63, 107.62], [16.47, 108.63]]
const DA_NANG_CENTER: LatLngTuple = [16.0544, 108.2022]

export function isWithinMapBounds(lat: number, lng: number) {
  return lat >= 15.63 && lat <= 16.47 && lng >= 107.62 && lng <= 108.63
}

// divIcon tránh lỗi ảnh marker mặc định của Leaflet khi build bằng Vite.
const redMarker = L.divIcon({ className: 'lot-marker', iconSize: [20, 20], iconAnchor: [10, 10] })

const mapProps = {
  center: DA_NANG_CENTER,
  zoom: 12,
  minZoom: 11,
  maxBounds: MAP_BOUNDS,
  maxBoundsViscosity: 1,
}

function Tiles() {
  const [provider, setProvider] = useState<'esri' | 'osm'>('esri')
  const fallbackStarted = useRef(false)
  const useFallback = () => {
    if (fallbackStarted.current) return
    fallbackStarted.current = true
    setProvider('osm')
  }

  if (provider === 'osm') {
    return (
      <TileLayer
        key="osm"
        attribution="&copy; OpenStreetMap contributors"
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
    )
  }

  return (
    <TileLayer
      key="esri"
      attribution="Tiles &copy; Esri, HERE, Garmin, OpenStreetMap contributors, and the GIS User Community"
      url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
      eventHandlers={{ tileerror: useFallback }}
    />
  )
}

function FlyTo({ position }: { position: LatLngTuple | null }) {
  const map = useMap()
  useEffect(() => {
    if (position) map.flyTo(position, 15)
  }, [map, position])
  return null
}

export function ParkingMap({ lots, onBook }: { lots: ParkingLot[]; onBook: (lot: ParkingLot) => void }) {
  const [myPosition, setMyPosition] = useState<LatLngTuple | null>(null)
  const [locateMessage, setLocateMessage] = useState('')
  const mappedLots = lots.filter((lot) => lot.latitude !== null && lot.longitude !== null)

  function locateMe() {
    setLocateMessage('')
    if (!navigator.geolocation) {
      setLocateMessage('Trình duyệt không hỗ trợ định vị.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!isWithinMapBounds(coords.latitude, coords.longitude)) {
          setLocateMessage('Bạn đang ở ngoài khu vực bản đồ hiện hỗ trợ.')
          return
        }
        setMyPosition([coords.latitude, coords.longitude])
      },
      () => setLocateMessage('Không lấy được vị trí. Hãy cho phép truy cập vị trí trong trình duyệt.'),
    )
  }

  return (
    <section className="map-section">
      <div className="map-toolbar">
        <span>{mappedLots.length} bãi trên bản đồ</span>
        <button className="secondary-button compact" type="button" onClick={locateMe}>Vị trí của tôi</button>
      </div>
      {locateMessage && <p className="error-message">{locateMessage}</p>}
      <MapContainer {...mapProps} className="map-view">
        <Tiles />
        <FlyTo position={myPosition} />
        {myPosition && <CircleMarker center={myPosition} radius={9} pathOptions={{ color: '#1d4ed8', fillColor: '#3b82f6', fillOpacity: 0.9 }}><Popup>Vị trí của bạn</Popup></CircleMarker>}
        <MarkerClusterGroup chunkedLoading showCoverageOnHover={false} maxClusterRadius={55}>
          {mappedLots.map((lot) => (
            <Marker key={lot.id} position={[lot.latitude as number, lot.longitude as number]} icon={redMarker}>
              <Popup>
                <strong>{lot.name}</strong><br />
                {lot.address}<br />
                {lot.available_slots}/{lot.total_slots} chỗ trống<br />
                {lot.available_slots > 0 && <button className="book-button" type="button" onClick={() => onBook(lot)}>Đặt chỗ</button>}
              </Popup>
            </Marker>
          ))}
        </MarkerClusterGroup>
      </MapContainer>
    </section>
  )
}

function ClickToPick({ onPick }: { onPick: (position: LatLngTuple) => void }) {
  useMapEvents({
    click: (event) => {
      if (isWithinMapBounds(event.latlng.lat, event.latlng.lng)) onPick([event.latlng.lat, event.latlng.lng])
    },
  })
  return null
}

export function LocationPicker({ value, onChange }: { value: LatLngTuple | null; onChange: (position: LatLngTuple) => void }) {
  return (
    <div className="location-picker">
      <span className="picker-label">Vị trí bãi (bấm lên bản đồ để chọn)</span>
      <MapContainer {...mapProps} className="map-view map-picker">
        <Tiles />
        <ClickToPick onPick={onChange} />
        {value && <Marker position={value} icon={redMarker} />}
      </MapContainer>
      <span className="picker-hint">{value ? `Đã chọn: ${value[0].toFixed(5)}, ${value[1].toFixed(5)}` : 'Chưa chọn vị trí'}</span>
    </div>
  )
}
