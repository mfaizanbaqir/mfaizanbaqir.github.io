# Muhammad Faizan Baqir - Academic Portfolio

A responsive academic portfolio for Muhammad Faizan Baqir, a PhD candidate in Mechanical Engineering at Kyung Hee University.

The site presents research in structural dynamics, dynamic substructuring, component mode synthesis, reduced-order modelling, finite element analysis, and machine-learning-enabled simulation.

## Content structure

- `index.html`: the single-page layout (hero, research, interactive demos, publications, experience, collaboration network, news, contact).
- `data/publications.json`: journal articles (with JCR quartile), manuscripts under review and conference papers.
- `data/news.json`: dated news items.
- `data/collaborations.json`: co-authors and institutions for the network globe and graph.
- `data/scholar.json`: Google Scholar metrics, refreshed daily by `.github/workflows/update-scholar.yml` (`scripts/update-scholar.mjs`).
- `data/world-dots.json`: land outline for the globe.
- `assets/css/site.css`: design system (light and dark themes, responsive layout).
- `assets/js/site.js`: publications, network, news, Scholar metrics, visit counter.
- `assets/js/thesis.js`: interactive research demos (substructuring, component mode synthesis, model order reduction).
- `assets/js/experience.js`: animated illustrations for the research positions.
- Visitor analytics: GoatCounter (no cookies).

## Local preview

Serve the repository with any static HTTP server and open `index.html`. JSON content is loaded with `fetch`, so opening the file directly with a `file://` URL is not supported by all browsers.

## Deployment

The project is compatible with GitHub Pages and does not require a build step.

## Contact

- Email: [faizanbaqir@khu.ac.kr](mailto:faizanbaqir@khu.ac.kr)
- LinkedIn: [Muhammad Faizan Baqir](https://www.linkedin.com/in/muhammad-faizan-baqir-8b581a15a/)
- Google Scholar: [M. Faizan Baqir](https://scholar.google.com/citations?hl=en&user=Dfnav4EAAAAJ)
- ResearchGate: [Muhammad Faizan Baqir](https://www.researchgate.net/profile/Muhammad-Baqir-4?ev=hdr_xprf)

## License

This project is available under the MIT License.
