# Geldoka

Maakt van een gelfoto een figuur voor je labjournaal of verslag, voor agarosegels en SDS-PAGE. Je zet de gel recht, verbetert licht en contrast, geeft de lanen namen en zet de ladder erbij. Het programma houdt bij wat je aan de foto hebt veranderd.

*English: turns a photo of an agarose or SDS-PAGE gel into a figure: straighten, crop, contrast, lane names, ladder and arrows, with a record of every edit. Use the English button at the top right.*

<!-- screenshots:start -->
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/overview-dark.png"><img src="docs/screenshots/overview.png" alt="Het voorbeeld in Geldoka" width="1200"></picture>
<!-- screenshots:end -->

## Gebruiken

1. Download `Gel-Photo-Editor.html` bij [Releases](../../releases/latest).
2. Dubbelklik op het bestand. Het opent in je browser.
3. Sleep een of meer gelfoto's in het venster. Neem liefst de originele TIFF van je imager.
4. Loop de zes tabbladen af, van *Uitsnede* tot *Figuur*, en sla het figuur op.

Installeren is niet nodig. Op het startscherm staat een verzonnen voorbeeld.

## Wat het kan

- TIFF openen met 8, 16 of 32 bit, .scn van Bio-Rad Image Lab, en PNG, JPEG, WebP en BMP
- De gel opzoeken in de foto en rechtzetten; draaien, spiegelen en uitsnijden kan ook met de hand, en een schuin genomen foto corrigeer je via de vier hoeken
- Een SDS-PAGE-gel die ondersteboven ligt vanzelf omdraaien, als de ladder daarna zeker is
- Zwartpunt, witpunt, gamma, omkeren en ongelijke belichting corrigeren; bij een kleurenfoto kiest het de kleur met het meeste contrast
- Overbelichte plekken laten zien
- Lanen zoeken, namen geven, weglaten en verplaatsen
- Zoeken welke lanen de ladder zijn en welke ladder het is; bij twijfel kies jij
- Dertien DNA- en eiwitladders, of je eigen ladder, en de grootte van een band schatten
- Aanvinken welke ladders je lab gebruikt; lijken twee ladders op elkaar, dan kiest het programma eerst uit deze
- Pijlen, tekst en kaders
- Meer gels in één figuur, met A, B, C
- Opslaan als PNG, TIFF of SVG met de juiste maat in mm en dpi, of kopiëren naar Word
- Een bijschrift en een verslag van alle bewerkingen
- Het werk opslaan als project en later verdergaan; de originele foto zit erin en verandert nooit

## Wat het met opzet niet kan

Het programma heeft geen gum, kloonstempel of helderheid voor een deel van de foto. Elke aanpassing geldt voor de hele gel. Laat je een laan weg of verplaats je er een, dan komt er altijd een lijn op die plek. Dat volgt de regels uit [Rossner en Yamada 2004](https://doi.org/10.1083/jcb.200406019) en van [Nature](https://www.nature.com/authors/policies/image.html).

## Waar je op moet letten

- **Controleer de ladder altijd.** Welke waarde bij welke band hoort is vaak niet zeker uit de foto af te leiden, zeker als er banden ontbreken of een andere ladder is gekozen. Met twee knoppen schuif je alle waarden een band op.
- Een grootte is een schatting: een rechte lijn in de logaritme tussen de twee dichtstbijzijnde ladderbanden, afgerond op twee cijfers. Bij SDS-PAGE noemt Bio-Rad een [fout van ongeveer 10%](https://www.bio-rad.com/webroot/web/pdf/lsr/literature/Bulletin_3133.pdf). Buiten de ladder geeft het programma geen getal, alleen groter of kleiner.
- Klopt het aantal lanen niet, vul het dan in. Het zoeken gaat vaker mis bij gels met twee rijen slots, bij banden die elkaar raken en bij foto's waar tekst op staat. Controleer eerst of het kader precies om de gel ligt. Heeft je gel twee rijen slots, zet het kader dan om één rij tegelijk. Het programma meldt twee rijen alleen als het boven en onder een duidelijke ladder ziet; vaak merkt het ze niet op.
- Van de GeneRuler 100 bp, 100 bp Plus en 50 bp, de Precision Plus en de NEB P7719 en P7717 zijn het aantal banden en het bereik nagekeken bij de fabrikant, maar niet elke waarde. Vergelijk die met je eigen verpakking.
- Wil je banden meten (densitometrie), gebruik dan [Blotmeter](https://github.com/svgbml/western-blot-measurer) op de originele foto, niet op dit figuur.

## Waarop het is getest

- Verzonnen gels met bekende maten: hoek, lanen, ladder en bandgroottes kloppen (binnen 4%).
- Echte gelfoto's uit een practicumlab: 1.333 van agarosegels (167 met 16 bit) en 176 van SDS-PAGE gaan zonder fout open tot en met de ladder. Van 50 andere gels zijn de lanen en ladders met de hand nagekeken. Die gels zijn niet gebruikt om het programma af te stellen, maar wel om de versies 1.0.0 en 1.2.0 tot en met 1.7.0 te vergelijken:

  | Versie 1.7.0 (tussen haakjes 1.6.0) | Agarose (30 gels) | SDS-PAGE (20 gels) |
  |---|---|---|
  | Alle lanen goed en geen te veel | 22 (20) | 14 (14) |
  | Gebruikte lanen gevonden | 126 (124) van 139 | 85 (85) van 88 |
  | Lanen te veel | 7 (9) | 16 (17) |
  | Ladder bij de juiste naam genoemd | 11 (11) van 26 | 9 (9) van 20 |
  | Verkeerde ladder genoemd | 1 (1) | 3 (3) |
  | Ladderbanden met de juiste grootte | niet gemeten | 78 (78) van 166 |
  | Ladderbanden met een verkeerde grootte | niet gemeten | 23 (23) |

  Bij de andere ladders twijfelt het programma en kies jij. Het nakijken is door Claude gedaan, niet door een analist. Na de eerste meting zijn 12 ladders van de agarosegels opnieuw nagekeken en verbeterd; beide versies zijn met die verbeterde lijst vergeleken.

  Bij SDS-PAGE klopt dus bijna een kwart van de ingevulde groottes niet, vooral als het programma de verkeerde ladder kiest. Kies daar altijd zelf je ladder, of vink bij Mijn ladders aan welke je lab gebruikt. Met de juiste eiwitladder aangevinkt gingen op deze 20 gels de goede groottes van 78 naar 86 en de verkeerde van 23 naar 15.
- 105 gel- en blotfoto's uit de open brongegevens van artikelen in eLife: 103 openen en gaan zonder fout tot het figuur. Twee TIFF-bestanden met een ongewone opbouw gaan niet open; het programma meldt dat. Van 17 uitsneden van die foto's klopten de lanen bij 12, op het oog beoordeeld; de andere 5 hadden vooral een brede ladder aan de rand, elkaar rakende banden of tekst in beeld. Een deel van deze uitsneden is gebruikt om het zoeken te verbeteren. De ladders op die foto's zijn niet stuk voor stuk nagekeken.
- Chromium. Firefox, Safari, aanraakschermen en foto's van een telefoon zijn niet getest. Het lezen van .scn is getest met vijf bestanden: de pixels zijn gelijk aan die van de TIFF uit Image Lab.

## Internet en updates

Je bestanden blijven op je eigen computer. Zodra je een bestand opent, blokkeert de browser elke verbinding. Het programma kijkt hoogstens één keer per dag bij GitHub of er een nieuwe versie is; uitzetten kan bij *Uitleg*. Met *Bijwerken* vervangt het zichzelf in Chrome en Edge. In andere browsers download je zo het nieuwe bestand.

## Voor ontwikkelaars

Geschreven in JavaScript, zodat het zonder installatie in de browser werkt. Er zijn geen dependencies. `calc.js` bevat het rekenwerk, `figure.js` tekent het figuur, `ladders.js` bevat de ladders, `tiff.js` leest en schrijft TIFF, `scn.js` leest .scn-bestanden, `app.js` is de interface, `text.js` bevat de teksten en `example.js` tekent het voorbeeld. De bestanden die met `kit` beginnen komen uit [tool-starter](https://github.com/svgbml/tool-starter).

```
node --test        # tests
node build.js      # maakt dist/Gel-Photo-Editor.html
node look.js       # schermafbeeldingen in beide talen (heeft Playwright nodig)
node look-gel.js   # werkt het programma door in een echte browser (heeft Playwright nodig)
```

Nieuwe versie uitbrengen: verhoog `version` in `tool.js`, schrijf in `release-notes.md` wat er nieuw is en start bij *Actions* de workflow *Release*.
