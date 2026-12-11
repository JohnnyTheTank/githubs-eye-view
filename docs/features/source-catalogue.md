# Source catalogue

**What:** more than 100 [Sources](../GLOSSARY.md#source), each a git-scraping repository
([ADR 0001](../adr/0001-git-scraping-repositories-as-sources.md)), grouped into three [Categories](../GLOSSARY.md#category).
The full, generated list with repositories and licences is in [sources.md](../sources.md).

**Examples of the "not obvious" data**

- Nature: bear sightings in Japan, Antarctic icebergs, whale sightings, toxic algae, lightning, foliage, groundwater.
- Infrastructure: broken McDonald's ice-cream machines, Cloudflare data-centre status, power outages on four continents,
  fuel and supercharger prices, satellites, Tor relays, internet blackouts.
- Society: UFO reports, GPS jamming, attacks on merchant ships, air-raid alerts in Ukraine, wastewater pathogens, rat
  sightings, travel safety, Netflix number ones.

**How a source is chosen:** pushed within the last 14 days, a fetchable data file, a location we can place, no private
individuals ([ADR 0008](../adr/0008-privacy.md)). See [Adding a source](../topics/adding-a-source.md).
