/** The stops of the guided tour (docs/features/tour.md). `show` is a selection as in a share link. */
export interface Step {
  title: string;
  text: string;
  /** "featured", or `lens=…` / `theme=…` / `layers=…` as in the URL hash. */
  show: string;
  center: [lon: number, lat: number];
  zoom: number;
}

export const STEPS: Step[] = [
  {
    title: "The world, as scraped",
    text: "Everything on this globe comes from public GitHub repositories that collect it again and again: open-source intelligence, and plenty of oddities. Nine short stops.",
    show: "featured",
    center: [15, 25],
    zoom: 1.6,
  },
  {
    title: "In the air",
    text: "Paths airliners really flew, GPS jamming and closed airspace, each from its own repository.",
    show: "theme=flights",
    center: [10, 40],
    zoom: 2.2,
  },
  {
    title: "At sea",
    text: "Ship positions, navigation warnings and ferry lines.",
    show: "theme=ships",
    center: [60, 15],
    zoom: 1.8,
  },
  {
    title: "Bears in Japan",
    text: "Reported bear sightings. Click a dot: the popup says what it is and links the repository it came from.",
    show: "layers=bear-sightings",
    center: [138, 38],
    zoom: 4.4,
  },
  {
    title: "Where GPS fails",
    text: "Areas where aircraft reported unreliable satellite positions, from Eastern Europe to the Gulf.",
    show: "layers=gps-jamming",
    center: [42, 36],
    zoom: 3.4,
  },
  {
    title: "Broken ice-cream machines",
    text: "Someone checks which McDonald's cannot serve ice cream right now. Red is broken.",
    show: "layers=mcbroken",
    center: [-96, 39],
    zoom: 3.2,
  },
  {
    title: "Prices",
    text: "Fuel, electricity, subscriptions and jobs. Search the panel for “price” to see more.",
    show: "theme=economy",
    center: [10, 48],
    zoom: 2.6,
  },
  {
    title: "Open-source intelligence",
    text: "The OSINT button gathers airspace, shipping, conflict, sanctions, internet and outage layers from all themes.",
    show: "lens=osint",
    center: [35, 35],
    zoom: 1.8,
  },
  {
    title: "Everything at once",
    text: "Hundreds of layers. Pick your own in the panel: every one links to its repository.",
    show: "layers=all",
    center: [15, 25],
    zoom: 1.5,
  },
];
