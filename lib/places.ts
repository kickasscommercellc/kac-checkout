/**
 * Google-bedrijfsprofiel per product, voor de interactieve kaart bij "Meeting point".
 * q = zoals de zaak op Google Maps heet; cid = het profiel (uit de Google Maps-link, 0x… achter de dubbele punt, decimaal).
 * Geen profiel? Dan het gewone kaartje met de locatie uit Bókun.
 */
export type Place = { q: string; cid: string; lat: number; lng: number; name?: string; address?: string };

// Blue Bay Bonaire (Harbour Village Marina). name/address alleen als Bókun zelf geen meeting point heeft.
const BLUE_BAY: Place = { q: "Blue Bay Bonaire", cid: "294718368349476258", lat: 12.1645921, lng: -68.2841559, name: "Blue Bay Bonaire", address: "Harbour Village Marina, Kralendijk" };
const BLUE_BAY_IDS = [1387091, 20924, 20936, 692963, 692965, 693987, 694007, 995855, 995856, 1079154, 1141567, 806207, 20376, 76035, 26761, 388246];

const PLACES: Record<number, Place> = {
  // Caribe Watersport En Watertaxi Bonaire
  1167909: { q: "Caribe Watersport En Watertaxi Bonaire", cid: "11365158993675231730", lat: 12.1518295, lng: -68.2778265 },
  ...Object.fromEntries(BLUE_BAY_IDS.map((id) => [id, BLUE_BAY])),
};

export function placeFor(activityId: number): Place | null {
  return PLACES[activityId] ?? null;
}
