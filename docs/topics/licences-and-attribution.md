# Licences and attribution

- **Code** in this repository: MIT (see `LICENSE`; `NOTICE` says what it does not cover).
- **Layer data** belongs to the source repositories and their upstream publishers. Each layer links to its repository in
  the [Layer panel](../features/layer-panel.md) and in popups; the [Source catalogue](../sources.md) lists each repository's
  licence as reported by GitHub. "unspecified" means the repository has no licence file: we show its data with attribution
  and remove it on request.
- **Non-commercial data:** the wastewater layers use WastewaterSCAN data, published under CC BY-NC 4.0. Do not use them
  commercially. The "blocked websites" dataset is published under CC BY-NC-SA 4.0 (non-commercial as well). The radar
  detections of ships without AIS come from [Global Fishing Watch](https://globalfishingwatch.org) (non-commercial use,
  attribution), and the sanctions lists behind the sanctioned-tanker positions from
  [OpenSanctions](https://www.opensanctions.org) (CC BY-NC 4.0).
- **Share-alike and copyleft data:** some repositories publish under ODbL, AGPL or GPL (see the
  [Source catalogue](../sources.md)). Flight tracks and the military aircraft snapshot derive from
  [adsb.lol](https://adsb.lol) data (ODbL).
- **Data under its publishers' own terms:** Australian fuel prices come from the state fuel price schemes, whose terms
  govern reuse. The Spanish station readings are from AEMET, which asks to be named as the source; the layer's
  description does so. Volcano positions in the raised-alert layer come from the Smithsonian Global Volcanism Program
  (_Volcanoes of the World_, v. 5.4.1, doi:10.5479/si.GVP.VOTW5-2026.5.4).
- **AI-compiled data:** the conflict event layers for the Middle East and Sudan are compiled with AI help from news
  reports. Each event keeps its status label (confirmed, disputed, one side's claim, unverified) and a link to its first
  source; the free-text captions are left out because they can name victims. The layer of floods and droughts in Brazil is compiled the same way: only the kind of
  event, the municipality, the date and a link to one news report are shown, not the AI-written titles and summaries.
- **OSINT reports:** the strike, protest, alert and influence-operation layers are collected by their publishers from
  news and official channels, partly by machine, and are not verified here. Report texts that can name people are left
  out; what remains are places, counts, kinds, headlines of news outlets and links
  ([ADR 0008](../adr/0008-privacy.md)).
- **Government travel advice:** the UK warnings are published under the Open Government Licence v3.0, the Canadian advice
  under the Open Government Licence – Canada, the Dutch advice under CC0.
- **Lyon lifts and escalators:** the layer shows what SYTRAL Mobilités reports as out of service, including equipment
  closed during line stoppages such as strikes. It contains information from the _Alerte accessibilité du réseau des
  Transports en Commun Lyonnais_ database (SYTRAL Mobilités, data.grandlyon.com), available under the
  [Licence Mobilités](https://data.grandlyon.com/portail/fr/assets/licences/Licence_mobilit%C3%A9s_V_02_2021.pdf). Station
  names come from the repository's own `data/stations.toml`.
- **Swiss mobile antennas:** the data is open government data of the Federal Office of Communications (OFCOM), free to
  use with attribution. The AGPL-3.0 of the repository covers only its scripts and workflows.
- **German bathing waters:** the ratings and samples come from the state authorities. Hamburg and Saxony ask to be named
  as the source (dl-de/by-2-0); each dot links to the authority's page where there is one. Photos and profile texts, which
  Lower Saxony reserves, are not used.
- **Gazetteer:** countries from [mledoze/countries](https://github.com/mledoze/countries) (ODbL 1.0); US counties from the
  US Census Bureau Gazetteer (public domain); airports from [OurAirports](https://ourairports.com/data/) (public domain);
  cities from [GeoNames](https://www.geonames.org/) (CC BY 4.0).
- **Basemap:** [OpenFreeMap](https://openfreemap.org), © [OpenMapTiles](https://www.openmaptiles.org/),
  © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. Shown in the map's attribution control.
- **Place search:** [Photon](https://photon.komoot.io) by Komoot over © OpenStreetMap contributors (ODbL), credited in
  the search list ([ADR 0034](../adr/0034-place-search-through-photon.md)).
- **Fonts:** [Space Grotesk](https://github.com/floriankarsten/space-grotesk) and
  [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), both SIL Open Font License 1.1, served with the site
  ([ADR 0021](../adr/0021-self-hosted-fonts.md)).
- **Name:** "GitHub's Eye View" is an independent project and is not affiliated with or endorsed by GitHub, Inc.

## Reuse policy

GitHub's Eye View is a non-commercial project. Data is used unless its repository or publisher forbids redistribution or reuse
in writing ([ADR 0018](../adr/0018-use-unless-forbidden-in-writing.md)). Conditions that do not forbid our use
("attribution required", "non-commercial only") are met and recorded in the source's licence field. Anyone who reuses
this map or its data commercially has to clear the rights themselves.

## Requesting removal

Publishers and people concerned can ask for data to be removed with a
[removal request](https://github.com/JohnnyTheTank/githubs-eye-view/issues/new?template=remove-data.yml). Issues are
public, so the request should not contain personal data. A removal also covers the [Data archive](../features/archive.md):
the maintainer replaces the affected daily files or deletes them. Also reachable through the "Report or remove data" link in the
[Layer panel](../features/layer-panel.md).

## Sources we do not use

| Data                                                                        | Why                                                                           |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| IFRC emergency appeals (metacog-osint/relief)                               | The data bank may not be redistributed                                        |
| Seoul places and apartment prices (sojw/seoul-nearby, seoul-apt-dashboard)  | LICENSE forbids redistribution without written permission                     |
| Brazil farm exports, US cotton harvest (BMR-Com)                            | README forbids redistribution without written permission                      |
| Rhode Island bird hotspots (RyanPocasset/RIAvianFlux)                       | LICENSE forbids redistribution without written permission                     |
| parkrun events                                                              | parkrun's terms forbid reuse of its data                                      |
| PeeringDB data centres and exchange points                                  | Acceptable use policy: no reproduction without permission                     |
| TeleGeography submarine cables                                              | "Access to the underlying databases remains restricted to paying subscribers" |
| Middle East strike maps and claimed areas (ISW)                             | "You may not use this geodata without the written consent of ISW"             |
| UK canal notices (Canal & River Trust)                                      | Website terms bar copying and distributing site content                       |
| Spanish duty pharmacies (CGCOF)                                             | Reproduction and distribution need prior written permission                   |
| Turkish fuel prices (Petrol Ofisi)                                          | Copying beyond personal use is forbidden                                      |
| Greek duty pharmacies (vrisko.gr)                                           | Terms forbid copying and redistribution                                       |
| Concerts scraped from ticketing sites                                       | The ticketing sites' terms forbid it                                          |
| ESA ionosphere nowcast, Space-Track reentry messages                        | Terms restrict passing the data on                                            |
| Australian casual jobs (workopia)                                           | Quality: promotional sample of a commercial job board                         |
| Vessel positions scraped from MarineTraffic (simplylu/shadow-fleet-tracker) | MarineTraffic's terms forbid scraping and passing the data on                 |
| Maps of where people are stopped or detained                                | Privacy and safety                                                            |

Repositories without a licence file ("unspecified") have not been checked one by one against their original owners' terms.
