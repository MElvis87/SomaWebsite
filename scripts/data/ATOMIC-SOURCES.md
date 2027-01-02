# Atomic reference data

- PubChem PUG REST periodic table JSON: https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/JSON — numeric element records and electron configurations.
- NIST Atomic Weights and Isotopic Compositions: https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl?ele=&ascii=ascii2&isotype=some — isotope mass numbers and abundances; extracted numeric snapshot in nist-isotopes.json.
- RSC Lawrencium: https://periodic-table.rsc.org/element/103/lawrencium — override outdated 6d assignment with 7p1.

Run `python scripts/build-element-data.py`, then `python scripts/build-atomic-models.py`. No network dependency at runtime. Government reference facts are used; no source artwork or descriptive prose is copied. Generated geometry and teaching descriptions are original Soma material. Isotope selection is illustrative: highest listed abundance, or the lowest listed mass number when no abundance exists; it does not claim the longest-lived isotope. Configurations of very heavy elements are explicitly marked as reference/predicted. Occupied shell count is not always the period (for example, palladium).
