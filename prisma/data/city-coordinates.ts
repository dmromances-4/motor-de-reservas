/** Approximate city centres for seed/backfill when Google Geocoding is unavailable. */
export const CITY_COORDINATES: Record<string, { latitude: number; longitude: number }> = {
  Barcelona: { latitude: 41.3874, longitude: 2.1686 },
  Girona: { latitude: 41.9794, longitude: 2.8214 },
  Madrid: { latitude: 40.4168, longitude: -3.7038 },
  Atxondo: { latitude: 43.1333, longitude: -2.5833 },
  Getaria: { latitude: 43.3033, longitude: -2.2044 },
  Larrabetzu: { latitude: 43.2167, longitude: -2.85 },
  Ronda: { latitude: 36.7423, longitude: -5.1667 },
  Cáceres: { latitude: 39.4753, longitude: -6.3724 },
  Zamora: { latitude: 41.5035, longitude: -5.7446 },
  Valencia: { latitude: 39.4699, longitude: -0.3763 },
  Sevilla: { latitude: 37.3891, longitude: -5.9845 },
  París: { latitude: 48.8566, longitude: 2.3522 },
  Jongieux: { latitude: 45.8167, longitude: 5.8 },
  Alba: { latitude: 44.7, longitude: 8.0333 },
  Rubano: { latitude: 45.4333, longitude: 11.7833 },
  "Castel di Sangro": { latitude: 41.7833, longitude: 14.1 },
  "Gardone Riviera": { latitude: 45.6167, longitude: 10.5667 },
  Modena: { latitude: 44.6471, longitude: 10.9252 },
  Senigallia: { latitude: 43.7167, longitude: 13.2167 },
  Copenhague: { latitude: 55.6761, longitude: 12.5683 },
  Estocolmo: { latitude: 59.3293, longitude: 18.0686 },
  Viena: { latitude: 48.2082, longitude: 16.3738 },
  Lisboa: { latitude: 38.7223, longitude: -9.1393 },
  Londres: { latitude: 51.5074, longitude: -0.1278 },
  Berlín: { latitude: 52.52, longitude: 13.405 },
  Amsterdam: { latitude: 52.3676, longitude: 4.9041 },
  Bruselas: { latitude: 50.8503, longitude: 4.3517 },
  Zúrich: { latitude: 47.3769, longitude: 8.5417 },
};

/** Spread venues within a city so map pins don't stack. */
export function coordsForCity(
  city: string,
  index = 0,
): { latitude: number; longitude: number } | null {
  const base = CITY_COORDINATES[city];
  if (!base) return null;
  const angle = (index * 137.508) * (Math.PI / 180);
  const radius = 0.008 + (index % 5) * 0.002;
  return {
    latitude: base.latitude + Math.cos(angle) * radius,
    longitude: base.longitude + Math.sin(angle) * radius,
  };
}
