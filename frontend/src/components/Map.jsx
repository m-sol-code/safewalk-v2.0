import React from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix for default marker icon missing in React Leaflet
delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const MapComponent = ({ locations }) => {
  // Default position (e.g., Warsaw) if no locations
  const defaultPosition = [52.2297, 21.0122];
  
  // Use locations as-is (already filtered/sorted by parent)
  const lastLocation = locations.length > 0 ? locations[0] : null;

  // Helper to extract coords regardless of structure
  const getCoords = (loc) => {
      // Support both { coords: { latitude, longitude } } and { latitude, longitude }
      if (loc.coords) return [loc.coords.latitude, loc.coords.longitude];
      if (loc.latitude && loc.longitude) return [loc.latitude, loc.longitude];
      return defaultPosition;
  };

  const center = lastLocation ? getCoords(lastLocation) : defaultPosition;

  return (
    <div className="map-container" style={{ height: '100%', width: '100%' }}>
      <MapContainer center={center} zoom={13} scrollWheelZoom={true} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {locations.map((loc, idx) => {
            const pos = getCoords(loc);
            const isSOS = loc.isSOS;
            
            // Only render valid coordinates
            if(!pos[0] || !pos[1]) return null;

            return (
              <Marker 
                key={`${loc.user?.id || loc.user}-${loc.timestamp}-${idx}`} 
                position={pos}
              >
                <Popup>
                  Lat: {pos[0]} <br /> 
                  Lng: {pos[1]} <br />
                  Time: {new Date(loc.timestamp).toLocaleString()} <br />
                  {isSOS && <strong style={{color:'red'}}>SOS ALERT!</strong>}
                </Popup>
              </Marker>
            );
        })}
      </MapContainer>
    </div>
  );
};

export default MapComponent;
