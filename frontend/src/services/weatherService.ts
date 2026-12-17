// Open-Meteo Free Public Weather Service for WildWatch AI
// Requires NO API Key - 100% open scientific meteorological service

export interface LiveMicroclimate {
  temperature: number; // in Celsius
  humidity: number; // in %
  precipitation: number; // in mm
  windSpeed: number; // in km/h
  weatherCode: number;
  weatherDescription: string;
  isDay: boolean;
  cachedAt: number;
}

// Map WMO Weather Interpretation Codes to human readable descriptions
export const getWeatherDescription = (code: number, isDay = true): { description: string; condition: 'clear' | 'cloudy' | 'rain' | 'fog' | 'storm' } => {
  switch (code) {
    case 0:
      return { description: isDay ? 'Clear Sky / Sunny' : 'Clear Night', condition: 'clear' };
    case 1:
      return { description: 'Mainly Clear', condition: 'clear' };
    case 2:
      return { description: 'Partly Cloudy', condition: 'cloudy' };
    case 3:
      return { description: 'Overcast Forest Canopy', condition: 'cloudy' };
    case 45:
    case 48:
      return { description: 'Dense Valley Fog & Mist', condition: 'fog' };
    case 51:
    case 53:
    case 55:
      return { description: 'Light Forest Drizzle', condition: 'rain' };
    case 61:
    case 63:
    case 65:
      return { description: 'Steady Monsoon Rain', condition: 'rain' };
    case 80:
    case 81:
    case 82:
      return { description: 'Tropical Rain Showers', condition: 'rain' };
    case 95:
    case 96:
    case 99:
      return { description: 'Thunderstorm & Lightning', condition: 'storm' };
    default:
      return { description: 'Fair Canopy Weather', condition: 'clear' };
  }
};

const weatherCache = new Map<string, LiveMicroclimate>();
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

export const fetchCameraWeather = async (
  lat: number,
  lng: number
): Promise<LiveMicroclimate> => {
  const cacheKey = `${lat.toFixed(2)}_${lng.toFixed(2)}`;
  const now = Date.now();

  const cached = weatherCache.get(cacheKey);
  if (cached && now - cached.cachedAt < CACHE_TTL_MS) {
    return cached;
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,is_day`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      const current = data?.current;
      if (current) {
        const { description } = getWeatherDescription(current.weather_code, Boolean(current.is_day));
        const result: LiveMicroclimate = {
          temperature: Math.round(current.temperature_2m * 10) / 10,
          humidity: Math.round(current.relative_humidity_2m),
          precipitation: current.precipitation || 0.0,
          windSpeed: Math.round(current.wind_speed_10m * 10) / 10,
          weatherCode: current.weather_code,
          weatherDescription: description,
          isDay: Boolean(current.is_day),
          cachedAt: now,
        };
        weatherCache.set(cacheKey, result);
        return result;
      }
    }
  } catch (err) {
    console.warn('Open-Meteo live weather fetch failed, utilizing ecological baseline', err);
  }

  // Realistic tropical reserve baseline fallback if offline or network down
  const fallback: LiveMicroclimate = {
    temperature: 28.5,
    humidity: 82,
    precipitation: 0.0,
    windSpeed: 8.5,
    weatherCode: 2,
    weatherDescription: 'Warm Forest Canopy (Partly Cloudy)',
    isDay: true,
    cachedAt: now,
  };
  return fallback;
};
