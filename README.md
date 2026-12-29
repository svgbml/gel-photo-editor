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
4. Kijk na of het kader, de lanen en de ladderlaan kloppen. Het programma heeft de gel dan al rechtgezet.
5. Kies per laan wat erin zit: monster, negatieve controle, positieve controle, leeg, of iets wat je zelf invult.
6. Het programma zet de namen en de ladder erbij en snijdt de foto bij. Kijk het figuur en de meldingen na en sla het op.

Wil je alles met de hand instellen, klik dan op *Alles zelf instellen*. Je krijgt dan zes tabbladen, van *Uitsnede* tot *Figuur*.

Installeren is niet nodig. Op het startscherm staat een verzonnen voorbeeld.

## Wat het kan

- TIFF openen met 8, 16 of 32 bit, .scn van Bio-Rad Image Lab, en PNG, JPEG, WebP en BMP
- De gel opzoeken in de foto en rechtzetten; draaien, spiegelen en uitsnijden kan ook met de hand, en een schuin genomen foto corrigeer je via de vier hoeken
- Een SDS-PAGE-gel die ondersteboven ligt vanzelf omdraaien, als de ladder daarna zeker is
- Zwartpunt, witpunt, gamma, omkeren en ongelijke belichting corrigeren; bij een kleurenfoto kiest het de kleur met het meeste contrast
- Overbelichte plekken laten zien
- De slots opzoeken met een klein getraind netwerk en daar de lanen op zetten; namen geven, weglaten en verplaatsen kan met de hand, en het programma zegt het erbij als het twijfelt over het aantal
- Met één knop strak bijsnijden tot de lanen en banden
- Een agarosegel met twee rijen slots herkennen en met één knop in twee gels splitsen
- Zoeken welke lanen de ladder zijn en welke ladder het is; bij twijfel kies jij
- De naam van de ladder boven de maten zetten, en meer dan één soort ladder in een gel aan
- Per laan melden wat er mis lijkt: te veel geladen, een smeer (alleen DNA), een band in een lege laan of negatieve controle, of geen band in een positieve controle. Bij de meeste meldingen staan een mogelijke oorzaak, hoe je het voorkomt en de bron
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
- Klopt het aantal lanen niet, vul het dan in. Het zoeken gaat vaker mis bij banden die elkaar raken en bij foto's waar tekst op staat. Controleer eerst of het kader precies om de gel ligt.
- Meldt het programma twee rijen slots, klik dan bij *Lanen* op *In twee gels splitsen* en controleer beide kaders. Tot je dat doet, vult het geen maten in. Soms is het toch één rij: kies dan zelf je ladder, dan komen de maten er wel bij. Bij donkere banden op een lichte achtergrond meldt het twee rijen alleen als het ook een DNA-ladder ziet.
- Van de GeneRuler 100 bp, 100 bp Plus en 50 bp, de Precision Plus en de NEB P7719 en P7717 zijn het aantal banden en het bereik nagekeken bij de fabrikant, maar niet elke waarde. Vergelijk die met je eigen verpakking.
- Wil je banden meten (densitometrie), gebruik dan [Blotmeter](https://github.com/svgbml/western-blot-measurer) op de originele foto, niet op dit figuur.

## Waarop het is getest

- Verzonnen gels met bekende maten: hoek, lanen, ladder en bandgroottes kloppen (binnen 4%).
- Echte gelfoto's uit een practicumlab: 1.333 van agarosegels (167 met 16 bit) en 176 van SDS-PAGE gaan zonder fout open tot en met de ladder. Van een deel zijn de lanen en ladders met de hand nagekeken. Dat is door Claude gedaan, niet door een analist.
- 51 van die agarosegels zijn apart gezet en nagekeken voordat een versie erop is gemeten. Versie 1.8.0 is er één keer op gemeten, versie 1.9.0 een paar keer tijdens de laatste controles, steeds met dezelfde uitkomst:

  | 51 agarosegels | Versie 1.8.0 | Versie 1.9.0 |
  |---|---|---|
  | Gels met alle lanen goed en geen te veel | 41 | 48 |
  | Gebruikte lanen gevonden, van 280 | 272 | 276 |
  | Lanen te veel | 31 | 12 |
  | Ladderlanen herkend, van 57 | 46 | 46 |
  | Andere lanen als ladder aangewezen | 1 | 0 |
  | Ladder bij de juiste naam genoemd, van 40 | 21 | 22 |
  | Verkeerde ladder genoemd | 1 | 0 |
  | Twee rijen slots gemeld, bij de 8 gels die ze hebben | 5 | 8 |

  Bij bijna de helft van de ladders noemt het programma dus geen naam. Daar kies je zelf de ladder. Van de 3 gels met een fout in de lanen kreeg er 1 een waarschuwing.
- Oudere reeksen zijn ook niet gebruikt om af te stellen, maar wel vaker om versies te vergelijken. Een paar van deze gels zijn bekeken om fouten te begrijpen, en de laatste aanpassing van 1.9.0 is gemaakt nadat er twee slechter uitkwamen. Zie deze cijfers dus als een ruwe indruk:

  | | Agarose (134 gels), 1.8.0 | Agarose, 1.9.0 | SDS-PAGE (55 gels), 1.8.0 | SDS-PAGE, 1.9.0 |
  |---|---|---|---|---|
  | Alle lanen goed en geen te veel | 100 | 115 | 34 | 36 |
  | Gebruikte lanen gevonden | 669 van 691 | 684 van 691 | 218 van 244 | 223 van 244 |
  | Lanen te veel | 62 | 33 | 58 | 56 |
  | Ladder bij de juiste naam genoemd | 63 van 148 | 70 van 148 | 23 van 53 | 23 van 53 |
  | Verkeerde ladder genoemd | 2 | 1 | 8 | 8 |
  | Ladderbanden met de juiste grootte | 132 van 321 | 158 van 321 | 193 van 454 | 193 van 454 |
  | Ladderbanden met een verkeerde grootte | 11 | 6 | 68 | 68 |

  Bij SDS-PAGE klopt dus ruim een kwart van de ingevulde groottes niet, vooral als het programma de verkeerde ladder kiest. Kies daar altijd zelf je ladder, of vink bij Mijn ladders aan welke je lab gebruikt.
- Een ladderlaan die nog niet als ladder is aangewezen, krijgt soms de melding dat er te veel is geladen. Die verdwijnt als je de laan als ladder aanwijst.
- Meldingen over wat er mis is: Claude heeft 60 echte gels per laan op het oog beoordeeld. Met 40 daarvan zijn de grenzen ingesteld, de andere 20 zijn één keer getest. Twijfelgevallen telden niet mee.

  | 20 testgels | Gevonden | Onterecht gemeld |
  |---|---|---|
  | Te veel geladen, agarose | 3 van 6 lanen | 0 |
  | Smeer, agarose | 4 van 12 lanen | 0 |
  | Te veel geladen, SDS-PAGE | 1 van 2 lanen | 1 |
  | Band gezien in een lege laan, agarose | | 8 van 51 lanen |
  | Band gezien in een lege laan, SDS-PAGE | | 2 van 21 lanen |

  Geen melding betekent dus niet dat een laan goed is. Het herkennen van besmetting in een negatieve controle is niet op echte voorbeelden getest: een melding daarover is een reden om zelf te kijken, geen bewijs.
- Strak bijsnijden: op 60 agarosegels en 34 SDS-PAGE-gels viel geen nagekeken laan of ladderband buiten het kader. Van de meeste monsterlanen zijn de banden niet stuk voor stuk nagekeken.
- Twee rijen slots: buiten de nagekeken gels meldde het programma dit bij 152 foto's. Op het oog klopte dat bij alle 152, al lag de splitlijn bij twee daarvan op de verkeerde plek.
- 97 gel- en blotfoto's uit de open brongegevens van artikelen in eLife: 95 openen en gaan zonder fout tot het figuur. Met 67 beelden uit die bron is ook de hele route in drie stappen doorlopen, zonder fout; 8 daarvan waren geen gel maar een microscoopfoto. Twee TIFF-bestanden met een ongewone opbouw gaan niet open; het programma meldt dat. Van 17 uitsneden van die foto's klopten de lanen bij 12, op het oog beoordeeld; de andere 5 hadden vooral een brede ladder aan de rand, elkaar rakende banden of tekst in beeld. Een deel van deze uitsneden is gebruikt om het zoeken te verbeteren. De ladders op die foto's zijn niet stuk voor stuk nagekeken.
- Chromium. Firefox, Safari, aanraakschermen en foto's van een telefoon zijn niet getest. Het lezen van .scn is getest met vijf bestanden: de pixels zijn gelijk aan die van de TIFF uit Image Lab.

## Het netwerk dat de slots zoekt

`wells.js` bevat een klein neuraal netwerk met 4.121 getallen. Het kijkt naar een verkleinde grijze foto van de gel en geeft aan waar slots zitten. Daarna zoekt het programma de rij met gelijke afstanden die daar het best bij past. Is die rij niet duidelijk genoeg, dan zoekt het de lanen op de oude manier, aan de hand van de banden. Bij SDS-PAGE is dat meestal zo.

Het netwerk is getraind op 186 nagekeken gels uit een practicumlab: 119 agarosegels en 67 SDS-PAGE-gels. Claude heeft de slots op die foto's aangewezen, niet een analist. De foto's staan niet in dit programma en zijn niet openbaar. Het netwerk draait op je eigen computer en leert niets van jouw foto's.

## Internet en updates

Je bestanden blijven op je eigen computer. Zodra je een bestand opent, blokkeert de browser elke verbinding. Het programma kijkt hoogstens één keer per dag bij GitHub of er een nieuwe versie is; uitzetten kan bij *Uitleg*. Met *Bijwerken* vervangt het zichzelf in Chrome en Edge. In andere browsers download je zo het nieuwe bestand.

## Voor ontwikkelaars

Geschreven in JavaScript, zodat het zonder installatie in de browser werkt. Er zijn geen dependencies. `calc.js` bevat het rekenwerk, `wells.js` zoekt de slots, `figure.js` tekent het figuur, `ladders.js` bevat de ladders, `tiff.js` leest en schrijft TIFF, `scn.js` leest .scn-bestanden, `app.js` is de interface, `text.js` bevat de teksten en `example.js` tekent het voorbeeld. De bestanden die met `kit` beginnen komen uit [tool-starter](https://github.com/svgbml/tool-starter).

```
node --test        # tests
node build.js      # maakt dist/Gel-Photo-Editor.html
node look.js       # schermafbeeldingen in beide talen (heeft Playwright nodig)
node look-gel.js   # werkt het programma door in een echte browser (heeft Playwright nodig)
node look-guide.js # hetzelfde voor de begeleide route: nakijken, invullen, opslaan
```

Nieuwe versie uitbrengen: verhoog `version` in `tool.js`, schrijf in `release-notes.md` wat er nieuw is en start bij *Actions* de workflow *Release*.
