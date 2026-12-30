import React, { useEffect, useRef, useState, useCallback } from 'react';
import { FiMapPin, FiNavigation, FiSearch, FiCheckCircle } from 'react-icons/fi';
import toast from 'react-hot-toast';

let googleMapsLoaderPromise = null;

function loadGoogleMapsScript(apiKey) {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.google?.maps?.places) return Promise.resolve(window.google.maps);
  if (!apiKey) return Promise.reject(new Error('VITE_GOOGLE_MAPS_API_KEY is not configured'));

  if (!googleMapsLoaderPromise) {
    googleMapsLoaderPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-google-maps-loader="true"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(window.google.maps));
        existing.addEventListener('error', () => reject(new Error('Failed to load Google Maps script')));
        return;
      }

      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
      script.async = true;
      script.defer = true;
      script.dataset.googleMapsLoader = 'true';
      script.onload = () => {
        if (window.google?.maps) resolve(window.google.maps);
        else reject(new Error('Google Maps failed to initialize'));
      };
      script.onerror = () => {
        googleMapsLoaderPromise = null;
        reject(new Error('Failed to load Google Maps API'));
      };
      document.head.appendChild(script);
    });
  }

  return googleMapsLoaderPromise;
}

function parseAddressComponents(components = []) {
  let city = '';
  let state = '';
  let pincode = '';

  for (const comp of components) {
    const types = comp.types || [];
    if (!city && (types.includes('locality') || types.includes('administrative_area_level_2'))) {
      city = comp.long_name;
    }
    if (!state && types.includes('administrative_area_level_1')) {
      state = comp.long_name;
    }
    if (!pincode && types.includes('postal_code')) {
      pincode = comp.long_name.replace(/\D/g, '').slice(0, 6);
    }
  }

  return {
    city: city.replace(/[^a-zA-Z\s]/g, '').trim(),
    state: state.replace(/[^a-zA-Z\s]/g, '').trim(),
    pincode
  };
}

const DEFAULT_CENTER = { lat: 26.9124, lng: 75.7873 };

const LocationPicker = ({
  latitude = null,
  longitude = null,
  onLocationSelect,
  compact = false
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  const searchInputRef = useRef(null);
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const geocoderRef = useRef(null);

  const [mapsReady, setMapsReady] = useState(false);
  const [mapsError, setMapsError] = useState('');
  const [locating, setLocating] = useState(false);
  const [locationAccuracy, setLocationAccuracy] = useState(null);
  const [searchValue, setSearchValue] = useState('');

  const hasCoords =
    Number.isFinite(Number(latitude)) &&
    Number.isFinite(Number(longitude)) &&
    (Number(latitude) !== 0 || Number(longitude) !== 0);

  const emitLocation = useCallback(
    (payload) => {
      if (typeof onLocationSelect === 'function') {
        onLocationSelect(payload);
      }
    },
    [onLocationSelect]
  );

  const reverseGeocodeCoords = useCallback(
    (lat, lng) => {
      if (!geocoderRef.current) {
        emitLocation({ latitude: lat, longitude: lng });
        return;
      }

      geocoderRef.current.geocode({ location: { lat, lng } }, (results, status) => {
        if (status === 'OK' && results && results.length > 0) {
          const top = results[0];
          const parsed = parseAddressComponents(top.address_components);
          const formatted = top.formatted_address || '';
          setSearchValue(formatted);
          emitLocation({
            latitude: lat,
            longitude: lng,
            placeId: top.place_id || '',
            formattedAddress: formatted,
            fullAddress: formatted,
            city: parsed.city,
            state: parsed.state,
            pincode: parsed.pincode
          });
        } else {
          emitLocation({ latitude: lat, longitude: lng });
        }
      });
    },
    [emitLocation]
  );

  const updateMapPosition = useCallback((lat, lng) => {
    const pos = { lat: Number(lat), lng: Number(lng) };
    if (mapInstanceRef.current) {
      mapInstanceRef.current.panTo(pos);
      if (mapInstanceRef.current.getZoom() < 15) {
        mapInstanceRef.current.setZoom(16);
      }
    }
    if (markerRef.current) {
      markerRef.current.setPosition(pos);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!apiKey) {
      setMapsError('Google Maps key not configured on frontend.');
      return;
    }

    loadGoogleMapsScript(apiKey)
      .then((maps) => {
        if (cancelled) return;
        setMapsReady(true);
        geocoderRef.current = new maps.Geocoder();

        const initialPos = hasCoords
          ? { lat: Number(latitude), lng: Number(longitude) }
          : DEFAULT_CENTER;

        if (mapContainerRef.current && !mapInstanceRef.current) {
          const map = new maps.Map(mapContainerRef.current, {
            center: initialPos,
            zoom: hasCoords ? 16 : 12,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: false
          });
          mapInstanceRef.current = map;

          const marker = new maps.Marker({
            position: initialPos,
            map,
            draggable: true,
            title: 'Drag to your exact delivery location'
          });
          markerRef.current = marker;

          marker.addListener('dragend', (ev) => {
            const lat = Number(ev.latLng.lat().toFixed(6));
            const lng = Number(ev.latLng.lng().toFixed(6));
            setLocationAccuracy(null);
            reverseGeocodeCoords(lat, lng);
          });

          map.addListener('click', (ev) => {
            const lat = Number(ev.latLng.lat().toFixed(6));
            const lng = Number(ev.latLng.lng().toFixed(6));
            marker.setPosition({ lat, lng });
            setLocationAccuracy(null);
            reverseGeocodeCoords(lat, lng);
          });
        }

        if (searchInputRef.current && maps.places) {
          const autocomplete = new maps.places.Autocomplete(searchInputRef.current, {
            componentRestrictions: { country: 'in' },
            fields: ['address_components', 'formatted_address', 'geometry', 'place_id']
          });

          autocomplete.addListener('place_changed', () => {
            const place = autocomplete.getPlace();
            const loc = place?.geometry?.location;
            if (!loc) return;

            const lat = Number(loc.lat().toFixed(6));
            const lng = Number(loc.lng().toFixed(6));
            const parsed = parseAddressComponents(place.address_components || []);
            const formatted = place.formatted_address || '';

            setSearchValue(formatted);
            setLocationAccuracy(null);
            updateMapPosition(lat, lng);
            emitLocation({
              latitude: lat,
              longitude: lng,
              placeId: place.place_id || '',
              formattedAddress: formatted,
              fullAddress: formatted,
              city: parsed.city,
              state: parsed.state,
              pincode: parsed.pincode
            });
          });
        }
      })
      .catch((err) => {
        if (!cancelled) setMapsError(err.message || 'Unable to load Google Maps');
      });

    return () => {
      cancelled = true;
    };
  }, [apiKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (mapsReady && hasCoords) {
      updateMapPosition(latitude, longitude);
    }
  }, [mapsReady, hasCoords, latitude, longitude, updateMapPosition]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const accuracyMeters = Math.round(position.coords.accuracy || 0);
        setLocationAccuracy(accuracyMeters > 0 ? accuracyMeters : null);
        updateMapPosition(lat, lng);
        reverseGeocodeCoords(lat, lng);
        setLocating(false);
        if (accuracyMeters > 250) {
          const approxLabel = accuracyMeters >= 1000
            ? `~${(accuracyMeters / 1000).toFixed(1)} km`
            : `~${accuracyMeters} m`;
          toast(`Approximate location (${approxLabel}) detected via laptop/Wi-Fi. Search your address or drag the pin for exact delivery.`, { icon: '📍' });
        } else {
          toast.success('Delivery location pinned!');
        }
      },
      (err) => {
        setLocating(false);
        toast.error(err.message || 'Unable to fetch your current location.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
          <input
            ref={searchInputRef}
            type="text"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder={mapsReady ? 'Search area, street, or building on Google Maps...' : 'Enter area or use current location'}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-200 bg-white text-sm font-medium focus:outline-none focus:border-[#189D91]/60"
          />
        </div>
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={locating}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#189D91] text-[#189D91] hover:bg-[#189D91] hover:text-white text-xs font-bold transition-all disabled:opacity-50 whitespace-nowrap cursor-pointer"
        >
          <FiNavigation size={13} />
          {locating ? 'Locating...' : 'Use Current Location'}
        </button>
      </div>

      {!mapsError ? (
        <div
          ref={mapContainerRef}
          className={`w-full rounded-xl border border-gray-200 bg-gray-100 overflow-hidden ${
            compact ? 'h-40' : 'h-48 sm:h-56'
          }`}
        />
      ) : (
        <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-3 py-2 text-[11px] text-gray-500 flex items-center gap-2">
          <FiMapPin className="text-[#189D91] shrink-0" size={13} />
          <span>{mapsError} You can still use Current Location or enter your address manually.</span>
        </div>
      )}

      {hasCoords && (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
            <FiCheckCircle size={12} />
            <span>
              Exact delivery pin saved ({Number(latitude).toFixed(5)}, {Number(longitude).toFixed(5)}) — drag pin to adjust
            </span>
          </div>
          {locationAccuracy && locationAccuracy > 250 && (
            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              Approximate location detected ({locationAccuracy >= 1000 ? `~${(locationAccuracy / 1000).toFixed(1)} km` : `~${locationAccuracy} m`} accuracy on laptop/Wi-Fi). Please search your exact address above or drag the map pin.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default LocationPicker;
