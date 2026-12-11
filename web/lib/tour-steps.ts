/** The stops of the guided tour (docs/features/tour.md). `show` is a selection as in a share link. */
import type { MessageKey } from "../i18n/en.ts";

export interface Step {
  /** Keys of the texts in the catalogues (web/i18n/). */
  title: MessageKey;
  text: MessageKey;
  /** "featured", or `lens=…` / `theme=…` / `layers=…` as in the URL hash. */
  show: string;
  center: [lon: number, lat: number];
  zoom: number;
}

export const STEPS: Step[] = [
  {
    title: "tour.1.title",
    text: "tour.1.text",
    show: "featured",
    center: [15, 25],
    zoom: 1.6,
  },
  {
    title: "tour.2.title",
    text: "tour.2.text",
    show: "theme=flights",
    center: [10, 40],
    zoom: 2.2,
  },
  {
    title: "tour.3.title",
    text: "tour.3.text",
    show: "theme=ships",
    center: [60, 15],
    zoom: 1.8,
  },
  {
    title: "tour.4.title",
    text: "tour.4.text",
    show: "layers=bear-sightings",
    center: [138, 38],
    zoom: 4.4,
  },
  {
    title: "tour.5.title",
    text: "tour.5.text",
    show: "layers=gps-jamming",
    center: [42, 36],
    zoom: 3.4,
  },
  {
    title: "tour.6.title",
    text: "tour.6.text",
    show: "layers=mcbroken",
    center: [-96, 39],
    zoom: 3.2,
  },
  {
    title: "tour.7.title",
    text: "tour.7.text",
    show: "theme=economy",
    center: [10, 48],
    zoom: 2.6,
  },
  {
    title: "tour.8.title",
    text: "tour.8.text",
    show: "lens=osint",
    center: [35, 35],
    zoom: 1.8,
  },
  {
    title: "tour.9.title",
    text: "tour.9.text",
    show: "layers=all",
    center: [15, 25],
    zoom: 1.5,
  },
];
