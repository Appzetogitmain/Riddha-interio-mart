const axios = require('axios');
const filterService = require('./filterService');
const cacheService = require('./cacheService');
const { geocodeAddress } = require('../utils/geocoder');

/**
 * Builds a zero-API-key Google Maps redirect URL for turn-by-turn navigation
 * or route preview in the browser / Google Maps app.
 */
function buildGoogleMapsUrl({ originCoords, destinationCoords, originAddress, destinationAddress } = {}) {
  const formatPoint = (coords, fallbackText) => {
    if (coords && Number.isFinite(Number(coords.latitude)) && Number.isFinite(Number(coords.longitude))) {
      return `${Number(coords.latitude)},${Number(coords.longitude)}`;
    }
    return fallbackText ? String(fallbackText).trim() : '';
  };

  const origin = formatPoint(originCoords, originAddress);
  const destination = formatPoint(destinationCoords, destinationAddress);

  if (!destination) return '';

  const params = new URLSearchParams({ api: '1', destination, travelmode: 'driving' });
  if (origin) params.set('origin', origin);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

const hasValidCoords = (c) =>
  Boolean(c && Number.isFinite(Number(c.latitude)) && Number.isFinite(Number(c.longitude)) && (Number(c.latitude) !== 0 || Number(c.longitude) !== 0));

/**
 * Calculates driving distance in km without requiring a Google Maps API key:
 * 1. Manual override (if provided)
 * 2. Google Maps Distance Matrix (only if GOOGLE_MAPS_API_KEY is configured & enabled)
 * 3. Free OSRM public routing API (actual road distance)
 * 4. Haversine * roadDetourFactor fallback (works offline/always)
 * Also returns a `googleMapsUrl` redirect link.
 */
async function calculateRoadDistance({
  originCoords,
  destinationCoords,
  originAddress,
  destinationAddress,
  manualDistanceKm = null,
  distanceConfig = {}
} = {}) {
  const useGoogleMaps = Boolean(distanceConfig.useGoogleMaps && process.env.GOOGLE_MAPS_API_KEY);
  const roadDetourFactor = Number(distanceConfig.roadDetourFactor) > 0 ? Number(distanceConfig.roadDetourFactor) : 1.25;
  const cacheTtlSeconds = Number(distanceConfig.cacheTtlSeconds) > 0 ? Number(distanceConfig.cacheTtlSeconds) : 86400;

  // Resolve missing coordinates via geocoder (uses Nominatim/mock when no Google key)
  let resolvedOrigin = hasValidCoords(originCoords)
    ? { latitude: Number(originCoords.latitude), longitude: Number(originCoords.longitude) }
    : null;
  let resolvedDest = hasValidCoords(destinationCoords)
    ? { latitude: Number(destinationCoords.latitude), longitude: Number(destinationCoords.longitude) }
    : null;

  if (!resolvedOrigin && originAddress) {
    resolvedOrigin = await geocodeAddress(originAddress);
  }
  if (!resolvedDest && destinationAddress) {
    resolvedDest = await geocodeAddress(destinationAddress);
  }

  const googleMapsUrl = buildGoogleMapsUrl({
    originCoords: resolvedOrigin,
    destinationCoords: resolvedDest,
    originAddress,
    destinationAddress
  });

  if (manualDistanceKm !== null && manualDistanceKm !== undefined && Number(manualDistanceKm) >= 0) {
    return {
      distanceKm: Number(Number(manualDistanceKm).toFixed(2)),
      distanceSource: 'manual',
      originCoords: resolvedOrigin,
      destinationCoords: resolvedDest,
      googleMapsUrl
    };
  }

  if (!resolvedOrigin || !resolvedDest) {
    return {
      distanceKm: 0,
      distanceSource: 'haversine',
      originCoords: resolvedOrigin,
      destinationCoords: resolvedDest,
      googleMapsUrl
    };
  }

  const cacheKey = `dist:${resolvedOrigin.latitude.toFixed(4)},${resolvedOrigin.longitude.toFixed(4)}->${resolvedDest.latitude.toFixed(4)},${resolvedDest.longitude.toFixed(4)}`;
  const cached = cacheService.get(cacheKey);
  if (cached && typeof cached.distanceKm === 'number') {
    return { ...cached, googleMapsUrl };
  }

  // 1. Optional Google Maps Routes API (v2) with legacy Distance Matrix fallback
  if (useGoogleMaps) {
    try {
      const routesUrl = 'https://routes.googleapis.com/directions/v2:computeRoutes';
      const { data: routesData } = await axios.post(
        routesUrl,
        {
          origin: { location: { latLng: { latitude: resolvedOrigin.latitude, longitude: resolvedOrigin.longitude } } },
          destination: { location: { latLng: { latitude: resolvedDest.latitude, longitude: resolvedDest.longitude } } },
          travelMode: 'DRIVE'
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': process.env.GOOGLE_MAPS_API_KEY,
            'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration'
          },
          timeout: 5000
        }
      );
      const distanceMeters = routesData?.routes?.[0]?.distanceMeters;
      if (Number.isFinite(distanceMeters) && distanceMeters >= 0) {
        const result = {
          distanceKm: Number((distanceMeters / 1000).toFixed(2)),
          distanceSource: 'google_maps',
          originCoords: resolvedOrigin,
          destinationCoords: resolvedDest
        };
        cacheService.set(cacheKey, result, cacheTtlSeconds);
        return { ...result, googleMapsUrl };
      }
    } catch (routesErr) {
      // Fallback to legacy Distance Matrix API if Routes API is not enabled
      try {
        const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${resolvedOrigin.latitude},${resolvedOrigin.longitude}&destinations=${resolvedDest.latitude},${resolvedDest.longitude}&mode=driving&key=${process.env.GOOGLE_MAPS_API_KEY}`;
        const { data } = await axios.get(url, { timeout: 5000 });
        const element = data?.rows?.[0]?.elements?.[0];
        if (data?.status === 'OK' && element?.status === 'OK' && element?.distance?.value >= 0) {
          const result = {
            distanceKm: Number((element.distance.value / 1000).toFixed(2)),
            distanceSource: 'google_maps',
            originCoords: resolvedOrigin,
            destinationCoords: resolvedDest
          };
          cacheService.set(cacheKey, result, cacheTtlSeconds);
          return { ...result, googleMapsUrl };
        }
      } catch (dmErr) {
        console.warn('[DistanceService] Google Maps distance lookup failed, falling back:', routesErr.message || dmErr.message);
      }
    }
  }

  // 2. Free OSRM Driving Route API (no API key required)
  try {
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${resolvedOrigin.longitude},${resolvedOrigin.latitude};${resolvedDest.longitude},${resolvedDest.latitude}?overview=false`;
    const { data } = await axios.get(osrmUrl, { timeout: 3500 });
    const meters = data?.routes?.[0]?.distance;
    if (data?.code === 'Ok' && Number.isFinite(meters)) {
      const result = {
        distanceKm: Number((meters / 1000).toFixed(2)),
        distanceSource: 'haversine', // Enum-safe road estimate
        originCoords: resolvedOrigin,
        destinationCoords: resolvedDest
      };
      cacheService.set(cacheKey, result, cacheTtlSeconds);
      return { ...result, googleMapsUrl };
    }
  } catch {
    // Silent fallback to Haversine * detour factor
  }

  // 3. Haversine * roadDetourFactor fallback
  const straightKm = filterService.calculateDistance(
    [resolvedOrigin.longitude, resolvedOrigin.latitude],
    [resolvedDest.longitude, resolvedDest.latitude]
  ) || 0;

  const estimatedRoadKm = Number((straightKm * roadDetourFactor).toFixed(2));
  const result = {
    distanceKm: estimatedRoadKm,
    distanceSource: 'haversine',
    originCoords: resolvedOrigin,
    destinationCoords: resolvedDest
  };
  cacheService.set(cacheKey, result, Math.min(cacheTtlSeconds, 3600));
  return { ...result, googleMapsUrl };
}

module.exports = {
  buildGoogleMapsUrl,
  calculateRoadDistance
};
