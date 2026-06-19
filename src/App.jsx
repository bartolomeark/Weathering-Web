import { useEffect, useState } from 'react'
import './App.css'

const GEO_API = 'https://geocoding-api.open-meteo.com/v1/search'
const WEATHER_API = 'https://api.open-meteo.com/v1/forecast'

const commonAreas = [
  { name: 'New York, USA', latitude: 40.7128, longitude: -74.006 },
  { name: 'London, UK', latitude: 51.5074, longitude: -0.1278 },
  { name: 'Tokyo, Japan', latitude: 35.6762, longitude: 139.6503 },
  { name: 'Sydney, Australia', latitude: -33.8688, longitude: 151.2093 },
  { name: 'Cape Town, South Africa', latitude: -33.9249, longitude: 18.4241 },
]

const weatherCodeLabels = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Drizzle light',
  53: 'Drizzle moderate',
  55: 'Drizzle dense',
  56: 'Freezing drizzle light',
  57: 'Freezing drizzle dense',
  61: 'Rain slight',
  63: 'Rain moderate',
  65: 'Rain heavy',
  66: 'Freezing rain light',
  67: 'Freezing rain heavy',
  71: 'Snow fall slight',
  73: 'Snow fall moderate',
  75: 'Snow fall heavy',
  80: 'Rain showers slight',
  81: 'Rain showers moderate',
  82: 'Rain showers violent',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  99: 'Thunderstorm with heavy hail',
}

const getTimeOfDay = (timeString) => {
  if (!timeString) return 'default'
  const date = new Date(timeString)
  if (Number.isNaN(date.valueOf())) return 'default'
  const hour = date.getHours()
  if (hour >= 5 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 18) return 'afternoon'
  if (hour >= 18 && hour < 21) return 'evening'
  return 'night'
}

const getBackgroundStyle = (timeOfDay, weatherType = 'default') => {
  if (weatherType === 'thunderstorm') {
    return 'linear-gradient(180deg, #0f172a 0%, #1e293b 40%, #0f172a 100%)'
  }
  if (weatherType === 'rain') {
    return 'linear-gradient(180deg, #c7d2fe 0%, #e0e7ff 60%, #f8fafc 100%)'
  }
  if (weatherType === 'windy') {
    return 'linear-gradient(180deg, #dbeafe 0%, #cbd5e1 100%)'
  }
  if (weatherType === 'cloudy') {
    return 'linear-gradient(180deg, #e2e8f0 0%, #cbd5e1 100%)'
  }
  if (weatherType === 'snow') {
    return 'linear-gradient(180deg, #eef2ff 0%, #f8fafc 100%)'
  }

  switch (timeOfDay) {
    case 'morning':
      return 'linear-gradient(180deg, #fff7ed 0%, #fde68a 100%)'
    case 'afternoon':
      return 'linear-gradient(180deg, #dbeafe 0%, #bfdbfe 100%)'
    case 'evening':
      return 'linear-gradient(180deg, #e0e7ff 0%, #c7d2fe 100%)'
    case 'night':
      return 'linear-gradient(180deg, #0f172a 0%, #4338ca 100%)'
    default:
      return 'linear-gradient(180deg, #eef2ff 0%, #f8fafc 100%)'
  }
}

const weatherIcons = {
  clear: '☀️',
  cloudy: '☁️',
  rain: '🌧️',
  thunderstorm: '⛈️',
  windy: '🌬️',
  snow: '❄️',
  fog: '🌫️',
  default: '🌤️',
}

const getWeatherType = (weather) => {
  if (!weather) return 'default'
  const code = weather.weathercode
  const windy = weather.windspeed >= 18
  const thunderstormCodes = [95, 96, 99]
  const rainCodes = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82]
  const snowCodes = [71, 73, 75]
  const cloudyCodes = [2, 3, 45, 48]

  if (thunderstormCodes.includes(code)) return 'thunderstorm'
  if (rainCodes.includes(code)) return 'rain'
  if (snowCodes.includes(code)) return 'snow'
  if (cloudyCodes.includes(code)) return 'cloudy'
  if (windy) return 'windy'
  return 'clear'
}

const getWeatherTypeLabel = (type) => {
  switch (type) {
    case 'thunderstorm':
      return 'Thunderstorm'
    case 'rain':
      return 'Rainy'
    case 'windy':
      return 'Windy'
    case 'cloudy':
      return 'Cloudy'
    case 'snow':
      return 'Snow'
    case 'fog':
      return 'Foggy'
    default:
      return 'Clear sky'
  }
}

const formatTime = (timeString, options = {}) => {
  if (!timeString) return ''
  const date = new Date(timeString)
  if (Number.isNaN(date.valueOf())) return timeString
  return date.toLocaleString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    day: 'numeric',
    month: 'short',
    weekday: 'short',
    ...options,
  })
}

const formatHour = (timeString) => {
  if (!timeString) return ''
  const date = new Date(timeString)
  if (Number.isNaN(date.valueOf())) return timeString
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

function App() {
  const [searchTerm, setSearchTerm] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [selectedPlace, setSelectedPlace] = useState(null)
  const [weather, setWeather] = useState(null)
  const [hourlyForecast, setHourlyForecast] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [geoStatus, setGeoStatus] = useState('idle')

  useEffect(() => {
    if (!selectedPlace) {
      return
    }

    const controller = new AbortController()
    const fetchWeather = async () => {
      setLoading(true)
      setError('')
      setWeather(null)

      try {
        const url = `${WEATHER_API}?latitude=${selectedPlace.latitude}&longitude=${selectedPlace.longitude}&current_weather=true&hourly=temperature_2m,weathercode,windspeed_10m&forecast_days=2&timezone=auto`
        const response = await fetch(url, { signal: controller.signal })
        if (!response.ok) {
          throw new Error('Unable to fetch weather data.')
        }

        const data = await response.json()
        if (!data.current_weather) {
          throw new Error('Weather service returned no current weather.')
        }

        const hourly = data.hourly || {}
        const currentIndex = hourly.time?.findIndex((time) => time === data.current_weather.time)
        const forecastItems = (hourly.time || []).map((time, index) => ({
          time,
          temperature: hourly.temperature_2m?.[index],
          weathercode: hourly.weathercode?.[index],
          windspeed: hourly.windspeed_10m?.[index],
        }))

        setWeather({
          location: selectedPlace.name,
          latitude: selectedPlace.latitude,
          longitude: selectedPlace.longitude,
          timezone: data.timezone,
          ...data.current_weather,
        })

        setHourlyForecast(
          forecastItems.slice(currentIndex >= 0 ? currentIndex : 0, (currentIndex >= 0 ? currentIndex : 0) + 24)
        )
      } catch (fetchError) {
        if (fetchError.name !== 'AbortError') {
          setError(fetchError.message || 'Weather request failed.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    fetchWeather()

    return () => controller.abort()
  }, [selectedPlace])

  const handleSearch = async (event) => {
    event.preventDefault()
    if (!searchTerm.trim()) {
      setError('Please enter a city or area name to search.')
      return
    }

    setError('')
    setSearchResults([])
    setLoading(true)

    try {
      const url = `${GEO_API}?name=${encodeURIComponent(searchTerm.trim())}&count=6&language=en&format=json`
      const response = await fetch(url)
      if (!response.ok) {
        throw new Error('Unable to search locations.')
      }

      const data = await response.json()
      if (!data.results || data.results.length === 0) {
        setError('No matching locations found. Try a different area name.')
        return
      }

      setSearchResults(data.results)
    } catch (lookupError) {
      setError(lookupError.message || 'Location search failed.')
    } finally {
      setLoading(false)
    }
  }

  const handlePlaceSelect = (place) => {
    setSelectedPlace({
      name: place.name + (place.country ? `, ${place.country}` : ''),
      latitude: place.latitude,
      longitude: place.longitude,
    })
    setSearchResults([])
    setSearchTerm('')
    setHourlyForecast([])
    setError('')
  }

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by this browser.')
      return
    }

    setGeoStatus('requesting')
    setError('')
    setLoading(true)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeoStatus('granted')
        setSelectedPlace({
          name: 'Your current location',
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        })
        setHourlyForecast([])
      },
      (err) => {
        setLoading(false)
        setGeoStatus('denied')
        setError(
          err.code === 1
            ? 'Location permission denied. Please allow location access and try again.'
            : 'Unable to get your location. Check browser settings and retry.'
        )
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    )
  }

  const weatherDescription = weather ? weatherCodeLabels[weather.weathercode] || 'Weather updated' : ''
  const weatherType = getWeatherType(weather)
  const weatherIcon = weatherIcons[weatherType] || weatherIcons.default
  const weatherTypeLabel = getWeatherTypeLabel(weatherType)
  const pageBackground = weather ? getBackgroundStyle(undefined, weatherType) : getBackgroundStyle(getTimeOfDay(weather?.time))
  const localTimestamp = weather ? formatTime(weather.time) : ''

  return (
    <div className={`app-shell weather-${weatherType}`} style={{ background: pageBackground }}>
      <header className="hero-panel">
        <div>
          <p className="eyebrow">Weather app</p>
          <h1>Choose area or use location</h1>
          <p>
            Let the user choose a city or get permission to detect the current
            location. The app displays current weather from Open-Meteo.
          </p>
          {weather && <p className="hero-timestamp">Local timestamp: {localTimestamp}</p>}
        </div>
        <div className="action-block">
          <button className="primary-button" type="button" onClick={handleUseMyLocation}>
            Use my location
          </button>
          <p className="subtext">Your browser will ask for location consent.</p>
        </div>
      </header>

      <section className="control-panel">
        <form className="search-form" onSubmit={handleSearch}>
          <label htmlFor="searchArea">Search for a city or area</label>
          <div className="search-row">
            <input
              id="searchArea"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="e.g. Paris, Berlin, Lagos"
              aria-label="Search for a city or area"
            />
            <button type="submit" className="secondary-button">
              Search
            </button>
          </div>
        </form>

        {searchResults.length > 0 && (
          <div className="search-results">
            <p>Choose a matching location</p>
            <ul>
              {searchResults.map((place) => (
                <li key={`${place.latitude}-${place.longitude}-${place.id}`}>
                  <button type="button" onClick={() => handlePlaceSelect(place)}>
                    {place.name}, {place.admin1 || place.country} ({place.latitude.toFixed(2)}, {place.longitude.toFixed(2)})
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="quick-picks">
          <p>Or pick a common area</p>
          <div className="pill-list">
            {commonAreas.map((place) => (
              <button
                key={place.name}
                type="button"
                className="pill"
                onClick={() => handlePlaceSelect(place)}
              >
                {place.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="status-panel">
        {error && <div className="status-message error">{error}</div>}
        {!error && loading && <div className="status-message info">Loading weather data…</div>}
        {!error && !loading && selectedPlace && !weather && (
          <div className="status-message info">Fetching weather for {selectedPlace.name}…</div>
        )}
      </section>

      <section className="weather-panel">
        {weather ? (
          <>
            <div className="weather-card">
              <div className="weather-card-header">
                <div>
                  <p className="label">Location</p>
                  <h2>{weather.location}</h2>
                  <div className="weather-meta-row">
                    <p className="timestamp">Updated: {localTimestamp}</p>
                    <p className={`temp-inline ${weather.temperature >= 18 ? 'hot' : 'cold'}`}>
                      {weather.temperature.toFixed(1)}°C
                      <span className="temp-arrow">{weather.temperature >= 18 ? '↑' : '↓'}</span>
                    </p>
                  </div>
                </div>
                <div className="weather-badge">
                  <span className="weather-icon">{weatherIcon}</span>
                  <span>{weatherTypeLabel}</span>
                </div>
              </div>

              <div className="weather-grid">
                <div className="weather-stat">
                  <p className="label">Temperature</p>
                  <strong>{weather.temperature.toFixed(1)}°C</strong>
                </div>
                <div className="weather-stat">
                  <p className="label">Wind speed</p>
                  <strong>{weather.windspeed.toFixed(1)} km/h</strong>
                </div>
                <div className="weather-stat">
                  <p className="label">Wind direction</p>
                  <strong>{weather.winddirection.toFixed(0)}°</strong>
                </div>
                <div className="weather-stat">
                  <p className="label">Current weather</p>
                  <strong>{weatherDescription}</strong>
                </div>
                <div className="weather-stat full-width">
                  <p className="label">Coordinates</p>
                  <strong>
                    {weather.latitude.toFixed(4)}, {weather.longitude.toFixed(4)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="hourly-panel">
              <div className="hourly-header">
                <div>
                  <p className="label">Hourly forecast</p>
                  <h3>Next 24 hours</h3>
                </div>
                <p className="timestamp">Base time: {localTimestamp}</p>
              </div>
              <div className="hourly-list">
                {hourlyForecast.map((item) => {
                  const type = getWeatherType(item)
                  return (
                    <div key={item.time} className="hourly-item">
                      <p className="hourly-time">{formatHour(item.time)}</p>
                      <div className="hourly-icon">{weatherIcons[type]}</div>
                      <p className="hourly-temp">{item.temperature?.toFixed(0)}°</p>
                      <p className="hourly-label">{getWeatherTypeLabel(type)}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          </>
        ) : (
          <div className="weather-empty">
            <p>Select an area or use location consent to see current weather.</p>
          </div>
        )}
      </section>

      <footer className="footer-note">
        Weather data from Open-Meteo. No API key required for this demo.
      </footer>
    </div>
  )
}

export default App
