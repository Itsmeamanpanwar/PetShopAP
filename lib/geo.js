// Indian cities coordinate catalog and Haversine distance calculator
// Used to enforce the 200 km service radius from Dr. Ashok Panwar's clinic
// while allowing pet & accessory delivery across all of India.

const INDIAN_CITIES = [
  // Delhi NCR & surrounding (North India)
  { name: 'New Delhi', state: 'Delhi', lat: 28.6139, lng: 77.2090, pincodePrefix: '11' },
  { name: 'Noida', state: 'Uttar Pradesh', lat: 28.5355, lng: 77.3910, pincodePrefix: '20' },
  { name: 'Greater Noida', state: 'Uttar Pradesh', lat: 28.4744, lng: 77.5040, pincodePrefix: '20' },
  { name: 'Gurugram', state: 'Haryana', lat: 28.4595, lng: 77.0266, pincodePrefix: '12' },
  { name: 'Faridabad', state: 'Haryana', lat: 28.4089, lng: 77.3178, pincodePrefix: '12' },
  { name: 'Ghaziabad', state: 'Uttar Pradesh', lat: 28.6692, lng: 77.4538, pincodePrefix: '20' },
  { name: 'Sonipat', state: 'Haryana', lat: 28.9931, lng: 77.0151, pincodePrefix: '13' },
  { name: 'Bahadurgarh', state: 'Haryana', lat: 28.6928, lng: 76.9355, pincodePrefix: '12' },
  { name: 'Meerut', state: 'Uttar Pradesh', lat: 28.9845, lng: 77.7064, pincodePrefix: '25' },
  { name: 'Hapur', state: 'Uttar Pradesh', lat: 28.7306, lng: 77.7759, pincodePrefix: '24' },
  { name: 'Bulandshahr', state: 'Uttar Pradesh', lat: 28.4070, lng: 77.8498, pincodePrefix: '20' },
  { name: 'Rohtak', state: 'Haryana', lat: 28.8955, lng: 76.6066, pincodePrefix: '12' },
  { name: 'Rewari', state: 'Haryana', lat: 28.1970, lng: 76.6191, pincodePrefix: '12' },
  { name: 'Panipat', state: 'Haryana', lat: 29.3909, lng: 76.9635, pincodePrefix: '13' },
  { name: 'Karnal', state: 'Haryana', lat: 29.6857, lng: 76.9905, pincodePrefix: '13' },
  { name: 'Aligarh', state: 'Uttar Pradesh', lat: 27.8974, lng: 78.0880, pincodePrefix: '20' },
  { name: 'Mathura', state: 'Uttar Pradesh', lat: 27.4924, lng: 77.6737, pincodePrefix: '28' },
  { name: 'Muzaffarnagar', state: 'Uttar Pradesh', lat: 29.4727, lng: 77.7085, pincodePrefix: '25' },
  { name: 'Alwar', state: 'Rajasthan', lat: 27.5530, lng: 76.6346, pincodePrefix: '30' },
  { name: 'Roorkee', state: 'Uttarakhand', lat: 29.8543, lng: 77.8880, pincodePrefix: '24' },
  { name: 'Kurukshetra', state: 'Haryana', lat: 29.9695, lng: 76.8783, pincodePrefix: '13' },
  { name: 'Saharanpur', state: 'Uttar Pradesh', lat: 29.9680, lng: 77.5552, pincodePrefix: '24' },
  { name: 'Moradabad', state: 'Uttar Pradesh', lat: 28.8386, lng: 78.7733, pincodePrefix: '24' },
  { name: 'Ambala', state: 'Haryana', lat: 30.3752, lng: 76.7821, pincodePrefix: '13' },
  // Uttarakhand & UP
  { name: 'Haridwar', state: 'Uttarakhand', lat: 29.9457, lng: 78.1642, pincodePrefix: '24' },
  { name: 'Rishikesh', state: 'Uttarakhand', lat: 30.0869, lng: 78.2676, pincodePrefix: '24' },
  { name: 'Dehradun', state: 'Uttarakhand', lat: 30.3165, lng: 78.0322, pincodePrefix: '24' },
  { name: 'Mussoorie', state: 'Uttarakhand', lat: 30.4598, lng: 78.0644, pincodePrefix: '24' },
  { name: 'Haldwani', state: 'Uttarakhand', lat: 29.2183, lng: 79.5130, pincodePrefix: '26' },
  { name: 'Nainital', state: 'Uttarakhand', lat: 29.3919, lng: 79.4542, pincodePrefix: '26' },
  { name: 'Agra', state: 'Uttar Pradesh', lat: 27.1767, lng: 78.0081, pincodePrefix: '28' },
  { name: 'Bareilly', state: 'Uttar Pradesh', lat: 28.3670, lng: 79.4304, pincodePrefix: '24' },
  { name: 'Lucknow', state: 'Uttar Pradesh', lat: 26.8467, lng: 80.9462, pincodePrefix: '22' },
  { name: 'Kanpur', state: 'Uttar Pradesh', lat: 26.4499, lng: 80.3319, pincodePrefix: '20' },
  { name: 'Varanasi', state: 'Uttar Pradesh', lat: 25.3176, lng: 82.9739, pincodePrefix: '22' },
  // Other major Indian cities (pan-India pet & accessory delivery)
  { name: 'Chandigarh', state: 'Chandigarh', lat: 30.7333, lng: 76.7794, pincodePrefix: '16' },
  { name: 'Jaipur', state: 'Rajasthan', lat: 26.9124, lng: 75.7873, pincodePrefix: '30' },
  { name: 'Shimla', state: 'Himachal Pradesh', lat: 31.1048, lng: 77.1734, pincodePrefix: '17' },
  { name: 'Amritsar', state: 'Punjab', lat: 31.6340, lng: 74.8723, pincodePrefix: '14' },
  { name: 'Ludhiana', state: 'Punjab', lat: 30.9010, lng: 75.8573, pincodePrefix: '14' },
  { name: 'Mumbai', state: 'Maharashtra', lat: 19.0760, lng: 72.8777, pincodePrefix: '40' },
  { name: 'Pune', state: 'Maharashtra', lat: 18.5204, lng: 73.8567, pincodePrefix: '41' },
  { name: 'Nagpur', state: 'Maharashtra', lat: 21.1458, lng: 79.0882, pincodePrefix: '44' },
  { name: 'Ahmedabad', state: 'Gujarat', lat: 23.0225, lng: 72.5714, pincodePrefix: '38' },
  { name: 'Surat', state: 'Gujarat', lat: 21.1702, lng: 72.8311, pincodePrefix: '39' },
  { name: 'Bhopal', state: 'Madhya Pradesh', lat: 23.2599, lng: 77.4126, pincodePrefix: '46' },
  { name: 'Indore', state: 'Madhya Pradesh', lat: 22.7196, lng: 75.8577, pincodePrefix: '45' },
  { name: 'Bengaluru', state: 'Karnataka', lat: 12.9716, lng: 77.5946, pincodePrefix: '56' },
  { name: 'Hyderabad', state: 'Telangana', lat: 17.3850, lng: 78.4867, pincodePrefix: '50' },
  { name: 'Chennai', state: 'Tamil Nadu', lat: 13.0827, lng: 80.2707, pincodePrefix: '60' },
  { name: 'Kochi', state: 'Kerala', lat: 9.9312, lng: 76.2673, pincodePrefix: '68' },
  { name: 'Kolkata', state: 'West Bengal', lat: 22.5726, lng: 88.3639, pincodePrefix: '70' },
  { name: 'Patna', state: 'Bihar', lat: 25.5941, lng: 85.1376, pincodePrefix: '80' },
  { name: 'Guwahati', state: 'Assam', lat: 26.1445, lng: 91.7362, pincodePrefix: '78' },
  { name: 'Goa (Panaji)', state: 'Goa', lat: 15.4909, lng: 73.8278, pincodePrefix: '40' }
];

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

// Haversine straight-line distance in kilometers; road factor (~1.22x) gives a realistic driving estimate
function calculateDistanceKm(lat1, lng1, lat2, lng2, roadFactor = 1.18) {
  const R = 6371; // Earth radius km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * roadFactor);
}

function findCity(cityName) {
  if (!cityName || typeof cityName !== 'string') return null;
  const norm = cityName.trim().toLowerCase();
  return INDIAN_CITIES.find(c => c.name.toLowerCase() === norm) ||
    INDIAN_CITIES.find(c => norm.includes(c.name.toLowerCase()) || c.name.toLowerCase().includes(norm)) ||
    null;
}

function checkServiceEligibility(cityName, settings, manualDistanceKm = null) {
  const radius = Number(settings.serviceRadiusKm) || 200;
  const clinicLat = Number(settings.clinicLat) || 28.6139;
  const clinicLng = Number(settings.clinicLng) || 77.2090;
  const clinicCity = settings.clinicCity || 'New Delhi';

  const matched = findCity(cityName);
  if (matched) {
    if (matched.name.toLowerCase() === clinicCity.toLowerCase()) {
      return {
        city: matched.name,
        state: matched.state,
        distanceKm: 8,
        radiusKm: radius,
        eligible: true,
        source: 'city-match',
        message: `${matched.name} is inside Dr. Ashok Panwar's home clinic zone (within ${radius} km).`
      };
    }
    const distanceKm = calculateDistanceKm(clinicLat, clinicLng, matched.lat, matched.lng);
    const eligible = distanceKm <= radius;
    return {
      city: matched.name,
      state: matched.state,
      distanceKm,
      radiusKm: radius,
      eligible,
      source: 'city-match',
      message: eligible
        ? `Estimated ${distanceKm} km from ${clinicCity} — Eligible for veterinary services (within ${radius} km range).`
        : `Estimated ${distanceKm} km from ${clinicCity} — Outside our ${radius} km in-person service range. Pet & accessory delivery is still available across India! Call ${settings.phone} for tele-consult.`
    };
  }

  if (manualDistanceKm !== null && manualDistanceKm !== '' && Number.isFinite(Number(manualDistanceKm)) && Number(manualDistanceKm) >= 0) {
    const d = Math.round(Number(manualDistanceKm));
    const eligible = d <= radius;
    return {
      city: (cityName || 'Custom Location').trim(),
      state: 'India',
      distanceKm: d,
      radiusKm: radius,
      eligible,
      source: 'manual',
      message: eligible
        ? `${d} km from ${clinicCity} — Eligible for services (subject to address confirmation).`
        : `${d} km from ${clinicCity} — Outside our ${radius} km service range. Call ${settings.phone} for phone/video advice.`
    };
  }

  return {
    city: (cityName || '').trim(),
    state: 'India',
    distanceKm: null,
    radiusKm: radius,
    eligible: false,
    source: 'unknown',
    message: `We couldn't auto-locate "${cityName}". Select a nearby city from the list or call ${settings.phone} to confirm if you're within ${radius} km of ${clinicCity}.`
  };
}

module.exports = {
  INDIAN_CITIES,
  calculateDistanceKm,
  findCity,
  checkServiceEligibility
};
