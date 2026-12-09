# fabiocalderon-math.com

Source of the personal website of Fabio Alejandro Calderón Mateus (School of Mathematics,
Universidad Industrial de Santander).

- Built with [Jekyll](https://jekyllrb.com/) and the [al-folio](https://github.com/alshedivat/al-folio)
  theme (MIT License, see `LICENSE`). GitHub Actions builds the site and publishes it to the
  `gh-pages` branch (`.github/workflows/deploy.yml`).
- Site style: `_sass/_editorial.scss`, loaded by the local override `assets/css/main.scss`.
- Content: the pages in `_pages/` read the data files in `_data/`. The lists of talks and attended
  events (`_data/talks.yml`, `_data/attended.yml`) are generated from the author's records; do not
  edit them by hand.
- Illustrations in `assets/img/decor/` (knots, links and a Hopf fibration) are original drawings
  made for this site. The string diagrams in `assets/img/diagrams/` come from the author's talks.
