# Innovasive

A Toronto field guide with six invasive plants, a sightings map, local programs and a report worksheet. This portable version is based on the 17 December 2026 edition of [Innovasive](https://innovasive.shimm3r.chatgpt.site/).

## Open the site

Open **public/index.html** in a current browser. Keep the whole public folder together. No build or account is needed. For a local web server, run `python -m http.server 8000 --bind 127.0.0.1 --directory public` from this folder and open [localhost](http://127.0.0.1:8000/).

- The guide, full photos, thumbnails, program listings and 264 saved observations are included. Use List if the base map is unavailable.
- OpenStreetMap tiles, current iNaturalist results and external links need an internet connection. Location and clipboard features may need HTTPS or localhost and browser permission. A draft stays in the browser until you copy it.
- Edit **public/index.html** for the guide, **public/local.css** for map and program styles and **public/local.js** for their interactions. Keep the photo credits, observation licences and Leaflet notice with the files.
- **public/programs.js** contains the portable calendar. Update its items and checked date together. Expired entries disappear using Toronto dates. The original site's scheduled updater is separate and does not write to this folder.

## Optional local API

Use a current Node 24 installation with npm. Run these commands from the repository root. Initialize the database once per fresh local environment.

```sh
npm install
npm run db:init
npm run dev
```

Open the address printed by the development server. The Worker serves the same guide with same-origin program and sighting endpoints. Its local D1 database starts empty and uses the seed files in **worker/**. The database ID in wrangler.json is a placeholder for local development. Keep any editor credentials and database exports outside the repository.

## Shared hosting

Only the **contents of public/** go in the document root for a static installation. Keep the rest of the project outside it. Test the guide, program dates, map, list and report form over HTTPS. A static installation refreshes sightings in the browser. The Worker database, program editing API and scheduled program updates need a separate integration for cPanel.
