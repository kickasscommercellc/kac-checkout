import { redirect } from "next/navigation";

// checkout.kickasscommerce.com toont direct de demo van de widget en checkout (Caribe Watertaxi, preview: er wordt niets geboekt).
export default function Home() {
  redirect("/preview/1167909");
}
