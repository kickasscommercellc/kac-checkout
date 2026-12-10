/**
 * Google-bedrijfsprofiel per product, voor de interactieve kaart bij "Meeting point".
 * q = zoals de zaak op Google Maps heet; cid = het profiel (uit de Google Maps-link, 0x… achter de dubbele punt, decimaal).
 * Geen profiel? Dan het gewone kaartje met de locatie uit Bókun.
 */
export type Place = { q: string; cid: string; lat: number; lng: number };

const PLACES: Record<number, Place> = {
  // Caribe Watersport En Watertaxi Bonaire
  1167909: { q: "Caribe Watersport En Watertaxi Bonaire", cid: "11365158993675231730", lat: 12.1518295, lng: -68.2778265 },
};

export function placeFor(activityId: number): Place | null {
  return PLACES[activityId] ?? null;
}
