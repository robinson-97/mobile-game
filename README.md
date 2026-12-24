# Sakuramura

Een mobiel spel in het Nederlands: verdedig een Japans samoeraidorp tegen dertig golven. Je plaatst geen torens, je bouwt het dorp uit met keuzes. Speelbaar staand en liggend.

- **10 gebouwen, elk 3 paden van 10 niveaus**, met blijvende splitsingen op niveau 3 en 7. Vijf gebouwen koop je vrij met munten of wijsheid.
- **14 verbanden** tussen paden van verschillende gebouwen, **22 gebeurtenissen** met keuzes die goed of slecht uitpakken, 5 bevelen, 5 eindbazen en weer.
- Tijdens een golf zet je een banier waar je krijgers verzamelen. Sleep of scroll om rond te kijken, knijp (of Ctrl + scroll, of + en -) om te zoomen.

## Spelen
Zet de map op een webserver, bijvoorbeeld `python3 -m http.server`, en open `index.html`. Er is geen bouwstap. De voortgang staat in de browser.

## Opbouw
| Pad | Wat |
| --- | --- |
| `js/dorp.js` | plattegrond: muur, poorten, wegen, bouwplaatsen |
| `js/data.js` | gebouwen, upgrades, vijanden, gebeurtenissen |
| `js/sim.js` | spelregels, zonder beeld |
| `js/render.js`, `js/ui.js`, `js/audio.js` | beeld, bediening, geluid |
| `art/bron/` | bronvellen met de beelden |
| `art/maak.py` | snijdt de bronvellen tot `assets/` en maakt `js/licht.js` |
| `art/kader.py` | rendert de houten menu-onderdelen met Blender |
| `test/sim.test.js` | controleert de inhoud en speelt automatisch potjes voor de balans |

`node test/sim.test.js [aantal] [niets|willekeurig|gericht]`

Lettertypes: Potta One en Fredoka (SIL Open Font License).
