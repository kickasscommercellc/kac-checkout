import { env } from "./env";
import { STATEMENT_NAME } from "./methods";

/**
 * Kanaal per aanbieder (Repayd: één channel per vendor met eigen subMID en afschriftnaam).
 * Instelling VENDOR_CHANNELS (JSON, geen geheimen), bijvoorbeeld:
 * [{"name":"Blue Bay Bonaire","entityId":"8ac7...","descriptor":"rpy.meKAC/BlueBayBonaire","activities":[20924,20936]}]
 * Product niet gevonden of instelling leeg: standaard AXCESS_ENTITY_ID en STATEMENT_NAME.
 */
type Channel = { name?: string; entityId?: string; descriptor?: string; activities?: (number | string)[] };

function channels(): Channel[] {
  try {
    const v = JSON.parse(process.env.VENDOR_CHANNELS || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    console.error("VENDOR_CHANNELS is geen geldige JSON");
    return [];
  }
}

export function channelFor(activityId?: string | number | null) {
  const id = Number(activityId);
  const c = id ? channels().find((x) => (x.activities || []).map(Number).includes(id)) : undefined;
  return {
    name: c?.name || "Kick Ass Commerce",
    entityId: c?.entityId || env("AXCESS_ENTITY_ID"),
    descriptor: c?.descriptor || STATEMENT_NAME,
  };
}
