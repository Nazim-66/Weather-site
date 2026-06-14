// Open-Meteo API Configuration (Free, No API Key Required)
const GEOCODING_API = 'https://geocoding-api.open-meteo.com/v1/search';
const WEATHER_API = 'https://api.open-meteo.com/v1/forecast';

// DOM Elements
const cityInput = document.getElementById('cityInput');
const searchBtn = document.getElementById('searchBtn');
const currentWeatherDiv = document.getElementById('currentWeather');
const detailsGrid = document.getElementById('detailsGrid');
const forecastSection = document.getElementById('forecastSection');
const forecastContainer = document.getElementById('forecastContainer');
const errorMessage = document.getElementById('errorMessage');
const suggestionsList = document.getElementById('suggestionsList');
const mapPanel = document.getElementById('mapPanel');
const mapLocation = document.getElementById('mapLocation');
const locationMap = document.getElementById('locationMap');

// Popular cities for suggestions
const popularCities = [
    'New York', 'London', 'Paris', 'Tokyo', 'Sydney',
    'Dubai', 'Singapore', 'Mumbai', 'Bangkok', 'Hong Kong',
    'Los Angeles', 'Chicago', 'Toronto', 'Berlin', 'Madrid',
    'Rome', 'Amsterdam', 'Istanbul', 'Moscow', 'Rio de Janeiro',
    'Mexico City', 'Sao Paulo', 'Cairo', 'Delhi', 'Beijing',
    'Shanghai', 'Seoul', 'Kuala Lumpur', 'Jakarta', 'Manila'
];

searchBtn.addEventListener('click', handleSearch);
cityInput.addEventListener('keypress', (event) => {
    if (event.key === 'Enter') {
        handleSearch();
    }
});

cityInput.addEventListener('input', handleSuggestions);
document.addEventListener('click', (event) => {
    if (event.target !== cityInput) {
        suggestionsList.innerHTML = '';
    }
});

async function handleSearch() {
    const city = cityInput.value.trim();
    if (!city) {
        showError('Please enter a city name');
        return;
    }

    clearError();
    showLoading();
    suggestionsList.innerHTML = '';

    try {
        const location = await getLocationCoordinates(city);
        const weatherData = await fetchWeatherData(location.lat, location.lon, location.name, location.country);
        displayWeather(weatherData, location);
        updateMap(location);
        await fetchForecast(location.lat, location.lon);
        cityInput.value = '';
    } catch (error) {
        showError(error.message);
    }
}

async function getLocationCoordinates(city) {
    const response = await fetch(
        `${GEOCODING_API}?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
    );

    if (!response.ok) {
        throw new Error('Failed to get location coordinates.');
    }

    const data = await response.json();

    if (!data.results || data.results.length === 0) {
        throw new Error('City not found. Please try another search.');
    }

    const result = data.results[0];
    return {
        name: result.name,
        country: result.country,
        lat: result.latitude,
        lon: result.longitude
    };
}

async function fetchWeatherData(lat, lon, cityName, country) {
    const response = await fetch(
        `${WEATHER_API}?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,pressure_msl,apparent_temperature,cloud_cover,visibility&timezone=auto`
    );

    if (!response.ok) {
        throw new Error('Failed to fetch weather data.');
    }

    const data = await response.json();
    return {
        ...data.current,
        location: { name: cityName, country },
        timezone: data.timezone
    };
}

async function fetchForecast(lat, lon) {
    try {
        const response = await fetch(
            `${WEATHER_API}?latitude=${lat}&longitude=${lon}&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`
        );

        if (!response.ok) {
            throw new Error('Failed to fetch forecast data.');
        }

        const data = await response.json();
        displayForecast(data.daily);
    } catch (error) {
        console.error('Forecast error:', error);
    }
}

function displayWeather(data, location) {
    const icon = getWeatherIcon(data.weather_code);
    const description = getWeatherDescription(data.weather_code);

    currentWeatherDiv.innerHTML = `
        <div class="weather-info">
            <div class="weather-icon">${icon}</div>
            <div class="weather-main">
                <div class="city-name">${location.name}, ${location.country}</div>
                <div class="temperature">${Math.round(data.temperature_2m)}&deg;C</div>
                <div class="weather-description">${description}</div>
            </div>
        </div>
    `;

    document.getElementById('humidity').textContent = `${data.relative_humidity_2m}%`;
    document.getElementById('windSpeed').textContent = `${data.wind_speed_10m} m/s`;
    document.getElementById('visibility').textContent = `${(data.visibility / 1000).toFixed(1)} km`;
    document.getElementById('pressure').textContent = `${Math.round(data.pressure_msl)} hPa`;
    document.getElementById('feelsLike').textContent = `${Math.round(data.apparent_temperature)}°C`;
    document.getElementById('cloudiness').textContent = `${data.cloud_cover}%`;

    detailsGrid.style.display = 'grid';
}

function displayForecast(dailyData) {
    let forecastHTML = '';

    for (let i = 1; i < Math.min(6, dailyData.time.length); i++) {
        const date = new Date(dailyData.time[i] + 'Z').toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric'
        });
        const weatherCode = dailyData.weather_code[i];
        const icon = getWeatherIcon(weatherCode);
        const description = getWeatherDescription(weatherCode);

        forecastHTML += `
            <div class="forecast-card">
                <div class="forecast-day">${date}</div>
                <div class="forecast-icon">${icon}</div>
                <div class="forecast-temp">${Math.round(dailyData.temperature_2m_max[i])}&deg; / ${Math.round(dailyData.temperature_2m_min[i])}&deg;</div>
                <div class="forecast-desc">${description}</div>
            </div>
        `;
    }

    forecastContainer.innerHTML = forecastHTML;
    forecastSection.style.display = 'block';
}

function handleSuggestions(event) {
    const value = event.target.value.trim().toLowerCase();

    if (!value) {
        suggestionsList.innerHTML = '';
        return;
    }

    const filtered = popularCities.filter((city) =>
        city.toLowerCase().includes(value)
    ).slice(0, 8);

    if (filtered.length === 0) {
        suggestionsList.innerHTML = '';
        return;
    }

    suggestionsList.innerHTML = filtered.map((city) => `
        <div class="suggestion-item" onclick="selectSuggestion('${city}')">${city}</div>
    `).join('');
}

function selectSuggestion(city) {
    cityInput.value = city;
    handleSearch();
}

function updateMap(location) {
    const lat = Number(location.lat);
    const lon = Number(location.lon);
    const delta = 0.08;
    const bbox = [
        lon - delta,
        lat - delta,
        lon + delta,
        lat + delta
    ].join(',');

    locationMap.src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lon}`;
    mapLocation.textContent = `${location.name}, ${location.country}`;
    mapPanel.classList.add('has-map');
}

function getWeatherIcon(code) {
    if (code === 0 || code === 1) return '<i class="fas fa-sun"></i>';
    if (code === 2) return '<i class="fas fa-cloud-sun"></i>';
    if (code === 3) return '<i class="fas fa-cloud"></i>';
    if (code === 45 || code === 48) return '<i class="fas fa-smog"></i>';
    if (code === 51 || code === 53 || code === 55) return '<i class="fas fa-cloud-rain"></i>';
    if (code === 61 || code === 63 || code === 65) return '<i class="fas fa-cloud-showers-heavy"></i>';
    if (code === 71 || code === 73 || code === 75 || code === 77) return '<i class="fas fa-snowflake"></i>';
    if (code === 80 || code === 81 || code === 82) return '<i class="fas fa-cloud-showers-heavy"></i>';
    if (code === 85 || code === 86) return '<i class="fas fa-snowflake"></i>';
    if (code === 95 || code === 96 || code === 99) return '<i class="fas fa-cloud-bolt"></i>';
    return '<i class="fas fa-cloud-sun"></i>';
}

function getWeatherDescription(code) {
    const descriptions = {
        0: 'Clear sky',
        1: 'Mainly clear',
        2: 'Partly cloudy',
        3: 'Overcast',
        45: 'Foggy',
        48: 'Foggy with rime',
        51: 'Light drizzle',
        53: 'Moderate drizzle',
        55: 'Dense drizzle',
        61: 'Slight rain',
        63: 'Moderate rain',
        65: 'Heavy rain',
        71: 'Slight snow',
        73: 'Moderate snow',
        75: 'Heavy snow',
        77: 'Snow grains',
        80: 'Slight rain showers',
        81: 'Moderate rain showers',
        82: 'Violent rain showers',
        85: 'Slight snow showers',
        86: 'Heavy snow showers',
        95: 'Thunderstorm',
        96: 'Thunderstorm with hail',
        99: 'Thunderstorm with large hail'
    };

    return descriptions[code] || 'Unknown weather';
}

function showLoading() {
    currentWeatherDiv.innerHTML = `
        <div class="loading">
            <i class="fas fa-spinner"></i>
            <p>Loading weather data...</p>
        </div>
    `;
    detailsGrid.style.display = 'none';
    forecastSection.style.display = 'none';
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = 'flex';
    currentWeatherDiv.innerHTML = `
        <div class="loading">
            <i class="fas fa-exclamation-triangle" style="color: #a4262c;"></i>
            <p>${message}</p>
        </div>
    `;
    detailsGrid.style.display = 'none';
    forecastSection.style.display = 'none';
    mapPanel.classList.remove('has-map');
    mapLocation.textContent = 'Search a city';
    locationMap.removeAttribute('src');
}

function clearError() {
    errorMessage.style.display = 'none';
    errorMessage.textContent = '';
}

window.addEventListener('load', () => {
    console.log('WeatherHub initialized successfully with Open-Meteo API');
});
