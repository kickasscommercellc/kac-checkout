// Preview: de header van de site van de aanbieder, zodat de klant de widget in zijn eigen site ziet.
const SITES: Record<number, { logo: string; home: string; nav: [string, string][]; book: string }> = {
  1167909: {
    logo: "/preview/caribe-logo.png",
    home: "https://caribewatersportbonaire.com/",
    nav: [
      ["Watertaxi ⌄", "https://caribewatersportbonaire.com/"],
      ["Cruise ship passengers", "https://caribewatersportbonaire.com/"],
      ["Snorkeling tour", "https://caribewatersportbonaire.com/"],
      ["Gallery", "https://caribewatersportbonaire.com/"],
      ["About", "https://caribewatersportbonaire.com/"],
      ["Contact", "https://caribewatersportbonaire.com/"],
    ],
    book: "Book now",
  },
};

export default function SiteHeader({ id }: { id: number }) {
  const s = SITES[id];
  if (!s) return null;
  return (
    <header className="sh">
      <a className="sh-logo" href={s.home}><img src={s.logo} alt="Caribe Watersport" /></a>
      <nav className="sh-nav">{s.nav.map(([t, h]) => <a key={t} href={h}>{t}</a>)}</nav>
      <span className="sh-flag" aria-hidden="true"><i /><i /><i /></span>
      <span className="sh-book">{s.book}</span>
    </header>
  );
}
