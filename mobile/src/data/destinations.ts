export type Destination = {
  city: string
  country: string
  timeZone: string
}

/**
 * Curated destination list for the jet lag planner. Offsets are always
 * resolved live via Intl, so DST never goes stale here.
 */
export const DESTINATIONS: Destination[] = [
  { city: 'Amsterdam', country: 'Netherlands', timeZone: 'Europe/Amsterdam' },
  { city: 'Athens', country: 'Greece', timeZone: 'Europe/Athens' },
  { city: 'Auckland', country: 'New Zealand', timeZone: 'Pacific/Auckland' },
  { city: 'Bangkok', country: 'Thailand', timeZone: 'Asia/Bangkok' },
  { city: 'Beijing', country: 'China', timeZone: 'Asia/Shanghai' },
  { city: 'Berlin', country: 'Germany', timeZone: 'Europe/Berlin' },
  { city: 'Boston', country: 'United States', timeZone: 'America/New_York' },
  {
    city: 'Buenos Aires',
    country: 'Argentina',
    timeZone: 'America/Argentina/Buenos_Aires'
  },
  {
    city: 'Cape Town',
    country: 'South Africa',
    timeZone: 'Africa/Johannesburg'
  },
  { city: 'Chicago', country: 'United States', timeZone: 'America/Chicago' },
  { city: 'Delhi', country: 'India', timeZone: 'Asia/Kolkata' },
  { city: 'Denver', country: 'United States', timeZone: 'America/Denver' },
  { city: 'Dubai', country: 'United Arab Emirates', timeZone: 'Asia/Dubai' },
  { city: 'Dublin', country: 'Ireland', timeZone: 'Europe/Dublin' },
  { city: 'Helsinki', country: 'Finland', timeZone: 'Europe/Helsinki' },
  { city: 'Hong Kong', country: 'China', timeZone: 'Asia/Hong_Kong' },
  { city: 'Honolulu', country: 'United States', timeZone: 'Pacific/Honolulu' },
  { city: 'Istanbul', country: 'Türkiye', timeZone: 'Europe/Istanbul' },
  { city: 'Jakarta', country: 'Indonesia', timeZone: 'Asia/Jakarta' },
  { city: 'Lisbon', country: 'Portugal', timeZone: 'Europe/Lisbon' },
  { city: 'London', country: 'United Kingdom', timeZone: 'Europe/London' },
  {
    city: 'Los Angeles',
    country: 'United States',
    timeZone: 'America/Los_Angeles'
  },
  { city: 'Madrid', country: 'Spain', timeZone: 'Europe/Madrid' },
  { city: 'Mexico City', country: 'Mexico', timeZone: 'America/Mexico_City' },
  { city: 'Miami', country: 'United States', timeZone: 'America/New_York' },
  { city: 'Nairobi', country: 'Kenya', timeZone: 'Africa/Nairobi' },
  { city: 'New York', country: 'United States', timeZone: 'America/New_York' },
  { city: 'Oslo', country: 'Norway', timeZone: 'Europe/Oslo' },
  { city: 'Paris', country: 'France', timeZone: 'Europe/Paris' },
  { city: 'Reykjavík', country: 'Iceland', timeZone: 'Atlantic/Reykjavik' },
  { city: 'Rio de Janeiro', country: 'Brazil', timeZone: 'America/Sao_Paulo' },
  { city: 'Rome', country: 'Italy', timeZone: 'Europe/Rome' },
  {
    city: 'San Francisco',
    country: 'United States',
    timeZone: 'America/Los_Angeles'
  },
  { city: 'Seoul', country: 'South Korea', timeZone: 'Asia/Seoul' },
  { city: 'Singapore', country: 'Singapore', timeZone: 'Asia/Singapore' },
  { city: 'Stockholm', country: 'Sweden', timeZone: 'Europe/Stockholm' },
  { city: 'Sydney', country: 'Australia', timeZone: 'Australia/Sydney' },
  { city: 'São Paulo', country: 'Brazil', timeZone: 'America/Sao_Paulo' },
  { city: 'Tallinn', country: 'Estonia', timeZone: 'Europe/Tallinn' },
  { city: 'Tokyo', country: 'Japan', timeZone: 'Asia/Tokyo' },
  { city: 'Toronto', country: 'Canada', timeZone: 'America/Toronto' },
  { city: 'Vancouver', country: 'Canada', timeZone: 'America/Vancouver' }
]
