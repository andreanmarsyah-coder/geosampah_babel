import { useEffect } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMapEvents } from 'react-leaflet';

const createMapIcon = (color) => L.divIcon({
  className: 'map-marker-icon',
  html: `<svg aria-hidden="true" width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg"><path d="M16 1C7.7 1 1 7.5 1 15.4 1 25.8 16 39 16 39s15-13.2 15-23.6C31 7.5 24.3 1 16 1Z" fill="${color}" stroke="#fff" stroke-width="2"/><circle cx="16" cy="15" r="5" fill="#fff"/></svg>`,
  iconSize: [32, 40],
  iconAnchor: [16, 39],
  popupAnchor: [0, -36]
});
const partnerIcon = createMapIcon('#168255');
const customerIcon = createMapIcon('#e58b2f');

function MapClick({ onPick }) {
  useMapEvents({
    click(event) {
      onPick?.({ latitude: event.latlng.lat, longitude: event.latlng.lng });
    }
  });
  return null;
}

function Recenter({ center }) {
  const map = useMapEvents({});
  useEffect(() => {
    if (center) map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

export default function MapView({ points = [], orders = [], onPick, selected, height = '420px' }) {
  const center = [-2.119, 106.114];
  return (
    <div className="map-frame" style={{ height }}>
      <MapContainer center={center} zoom={13} scrollWheelZoom className="leaflet-map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Recenter center={selected ? [selected.latitude, selected.longitude] : null} />
        <MapClick onPick={onPick} />
        {points.map((point) => (
          <Marker key={`point-${point.point_id}`} position={[Number(point.latitude), Number(point.longitude)]} icon={partnerIcon}>
            <Popup>
              <strong>{point.nama_titik}</strong><br />
              {point.jenis_titik} · {point.status}<br />
              {point.alamat}
            </Popup>
          </Marker>
        ))}
        {orders.map((order) => (
          <Marker key={`order-${order.order_id}`} position={[Number(order.latitude), Number(order.longitude)]} icon={customerIcon}>
            <Popup>
              <strong>Pesanan #{order.order_id}</strong><br />
              {order.nama_pelanggan} · {order.status}<br />
              {order.nama_titik}
            </Popup>
          </Marker>
        ))}
        {selected && (
          <Marker position={[selected.latitude, selected.longitude]} icon={customerIcon}>
            <Popup>Titik jemput yang dipilih</Popup>
          </Marker>
        )}
      </MapContainer>
    </div>
  );
}
