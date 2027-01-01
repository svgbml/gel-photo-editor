# Geldoka

Maakt van een gelfoto een figuur voor je labjournaal of verslag, voor agarosegels en SDS-PAGE. Je zet de gel recht, verbetert licht en contrast, geeft de lanen namen en zet de ladder erbij. Het programma houdt bij wat je aan de foto hebt veranderd.

*English: turns a photo of an agarose or SDS-PAGE gel into a figure: straighten, crop, contrast, lane names, ladder and arrows, with a record of every edit. Use the English button on the first screen.*

<!-- screenshots:start -->
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/overview-dark.png"><img src="docs/screenshots/overview.png" alt="Het voorbeeld in Geldoka" width="1200"></picture>
<!-- screenshots:end -->

## Gebruiken

1. Download `Gel-Photo-Editor.html` bij [Releases](../../releases/latest).
2. Dubbelklik op het bestand. Het opent in je browser.
3. Sleep een of meer gelfoto's in het venster. Neem liefst de originele TIFF van je imager.
4. *Foto*: het programma heeft de gel al rechtgezet en bijgesneden. Loop de lijn van de uitsnede na en verschuif hem als er iets buiten valt.
5. *Lanen*: klik op een laan en kies wat erin zit: ladder, monster, positieve controle, negatieve controle of leeg. De groottes staan ernaast, wat er gevonden is staat eronder.
6. *Figuur*: vink de controles af, kies waarvoor je het figuur nodig hebt en sla het op. Opslaan kan pas als alle controles gedaan zijn.

De uitsnede geldt ook bij *Lanen* en in het figuur, met dezelfde verhouding tussen breedte en hoogte. Staan er twee rijen slotjes onder elkaar op de foto, dan krijgt elke rij eigen lanen en een eigen ladder, en staan ze in het figuur ook onder elkaar.

De lanen hebben overal hetzelfde nummer als in het figuur. Een ladder heet M, of M1 en M2 bij twee soorten, en telt niet mee. Een laan die je weglaat of verplaatst, houdt zijn nummer.

Alle andere onderdelen vind je met *Gereedschap zoeken* of Ctrl+K.

Installeren is niet nodig. Op het startscherm staat een verzonnen voorbeeld, met een rondleiding.

## Wat het kan

- TIFF openen met 8, 16 of 32 bit, .scn van Bio-Rad Image Lab, .1sc van Bio-Rad Quantity One, PNG (ook met 16 bit), JPEG, WebP en BMP; een schermafdruk plakken met Ctrl+V
- Een gelfoto uit een Word-, PowerPoint-, Excel- of PDF-bestand halen, of een foto maken met de camera, met een raster en een waarschuwing voor schittering
- Kiezen welk beeld je gebruikt uit een TIFF met meer beelden
- Meer belichtingen van dezelfde blot naast elkaar houden, met een voorstel voor de beste, en het signaal over de foto met de gekleurde ladder leggen
- Een hele map nakijken: een lijst met welke gels goed lijken en welke je moet nakijken
- Vooraf een pipetteerschema maken en dat later bij de foto invullen
- Waarschuwen bij een schermafdruk, een foto uit een chat of document en een sterk samengeperste JPEG
- Leren: een rondleiding, bij elke stap waarom die er is, getekende voorbeelden van problemen, oefenen met een getekende gel, en een lijst met adviezen voor de volgende gel
- De gel opzoeken in de foto en rechtzetten; draaien, spiegelen en uitsnijden kan ook met de hand, en een schuin genomen foto corrigeer je via de vier hoeken
- Een SDS-PAGE-gel die ondersteboven ligt vanzelf omdraaien, als de ladder daarna zeker is
- Zwartpunt, witpunt, gamma, omkeren en ongelijke belichting corrigeren; bij een kleurenfoto kiest het de kleur met het meeste contrast
- Overbelichte plekken laten zien
- De slots opzoeken met een klein getraind netwerk en daar de lanen op zetten; namen geven, weglaten en verplaatsen kan met de hand, en het programma zegt het erbij als het twijfelt over het aantal
- Met één knop strak bijsnijden tot de lanen en banden
- Twee rijen lanen onder elkaar herkennen en als één gel behandelen; de lijn ertussen kun je verslepen
- Zoeken welke lanen de ladder zijn en welke ladder het is; bij twijfel kies jij
- De naam van de ladder boven de maten zetten, en meer dan één soort ladder in een gel aan
- Per laan melden wat er mis lijkt: te veel geladen, een smeer (alleen DNA), een band in een lege laan of negatieve controle, of geen band in een positieve controle. Bij de meeste meldingen staan een mogelijke oorzaak, hoe je het voorkomt en de bron
- Dertien DNA- en eiwitladders, of je eigen ladder, en de grootte van een band schatten
- Aanvinken welke ladders je lab gebruikt; lijken twee ladders op elkaar, dan kiest het programma eerst uit deze. Een ladder die je zelf kiest, zet je daar met één klik bij
- Herkent het programma één ladder, dan zoekt het daarmee ook andere soorten ladders in dezelfde DNA-gel
- Pijlen, tekst en kaders
- Alle banden van een gel in één keer meten en weghalen wat geen band is
- Per laan een verwachte grootte invullen en in een tabel zien wat is gevonden; de tabel gaat ook als CSV op te slaan
- Rijen boven de lanen, bijvoorbeeld met + en −, en groepsnamen over meer lanen; plakken uit Excel kan
- Een ijklijn met vergelijking en R², tegen Rf als je de slots en het kleurstoffront aanwijst, op te slaan als PNG, SVG of CSV
- Een bijlage als PDF met de hele, onbijgesneden foto, de laannamen, de laddermaten en de SHA-256 van het bestand, zoals [PLOS ONE](https://journals.plos.org/plosone/s/figures) vraagt
- Kiezen wat voor gel het is: agarose, RNA, DNA in polyacrylamide, Southern, Northern, SDS-PAGE, native PAGE of western blot, met drie RNA-ladders. Op een native gel zet het geen massa's
- Ongeknipt plasmide een eigen rol geven: de banden heten dan OC, L en SC en krijgen geen grootte. Bij RNA krijgen de twee sterkste banden de namen 28S en 18S, met een melding als 28S zwakker is dan 18S of als een van beide is overbelicht
- Kromme banden (smile) corrigeren in de groottes, zonder de foto te veranderen
- Groottes berekenen tussen de twee dichtstbijzijnde ladderbanden of met een lijn door de hele ladder, met een marge (±)
- Verwachte groottes uitrekenen: knippen met een van 72 restrictie-enzymen, een PCR-product uit een sequentie en twee primers, of de massa van een eiwit; en welk gelpercentage daarbij past
- Lanen vergelijken, ook tussen gels: lichtkrommes over elkaar, een virtuele gel naast de echte, de som van de fragmenten tegen de grootte van het plasmide, een 1/0-tabel, een boom (Dice, UPGMA), lanen naast elkaar op grootte en gemiddeldes van herhalingen
- Een vaste test bewaren met de naam en grootte van elke band; de resultaten noemen dan elke band bij naam en zeggen wat er ontbreekt
- Een reeks over de lanen invullen (gradiënt-PCR, verdunning, tijd, concentratie) en aflezen: de laatste laan met een band en de lanen met alleen de verwachte band
- Kind, moeder en mogelijke vader naast elkaar zetten: welke banden komen bij wie voor. Een conclusie trekt het programma niet
- Een lijst met wat er mis kan zijn bij een PCR (geen, verkeerde of extra banden) of een eiwit dat hoger of lager staat dan berekend
- Nakijken hoe ver elke ladderband van de lijn ligt, en een gebogen lijn voor gradiëntgels
- Een Ferguson-plot voor native PAGE, met een schatting van de grootte
- Bij het pipetteerschema uitrekenen hoeveel monster, water en laadbuffer je per laan mengt
- Het figuur nakijken voor het opslaan: te kleine letters, tekst over elkaar, geen maten, lanen zonder naam of met dezelfde naam, een uitsnede door een band, en een foto of laan die twee keer is gebruikt
- De negatieve controle van dichtbij bekijken met veel contrast, zonder het figuur te veranderen
- Tabellen opslaan als Excel met een blad per gel, alles als .eln voor een elektronisch labjournaal, en een PowerPoint-dia waarin de lanen een voor een verschijnen
- De laatste vijf projecten terugvinden op het startscherm (uit te zetten), en een map met projecten doorzoeken
- Laannamen voorstellen uit een monsterlijst
- Oefenen met herkennen wat er mis is, en een gel nabootsen met schuiven voor percentage, spanning en tijd
- Meer gels in één figuur, met A, B, C, of elke gel als los figuur in één ZIP
- Banden, lanen, pijlen en teksten verslepen of met de pijltjes schuiven, met een vergrootglas; Delete haalt weg
- Meer lanen tegelijk invullen, verplaatsen of gelijk verdelen, en namen naar een andere gel kopiëren
- Zoomen met het muiswiel of twee vingers, volledig scherm, en een schuif tussen de foto met en zonder bewerking
- Eigen ladders met een naam, en de gegevens van de vorige gel met één klik
- Opslaan als PNG, TIFF, SVG of PDF met de juiste maat in mm en dpi, als Word-bestand met bijschrift, tabel en bewerkingen, of als PowerPoint-dia waarin elke naam een eigen tekstvak is; kopiëren naar Word kan ook
- Alles in één ZIP: de originele foto's, het figuur, het project, de bewerkingen en de bandgroottes
- Instellingen van een tijdschrift (zie *Maten van tijdschriften*), vier lettertypen, en eigen stijlen die je als bestand kunt delen
- Alleen stroken van een gel tonen, zoals bij western blots gebruikelijk is, met een naam links; het bijschrift zegt dat de rest is weggelaten
- Een deel van de gel vergroot ernaast zetten, met de factor erin
- Tekens zoals \* en † bij een band, met de betekenis in het bijschrift; accolades, polen, slots, kleurstoffront en een pijl op de verwachte grootte naast de gel
- Griekse letters, cursief, en hoger of lager geplaatste tekens
- Op een naam of titel in het figuur klikken om hem te wijzigen
- Witte letters zonder achtergrond, voor donkere dia's
- Laddermaten weglaten uit het figuur, en een melding als er geen enkele maat bij staat
- Een bijschrift, een zin voor de methode en een verslag van alle bewerkingen, in het Nederlands, Engels of allebei
- Het werk opslaan als project en later verdergaan; de originele foto zit erin en verandert nooit
- Vragen of je zeker weet dat je weggaat, als er werk is dat nog niet is opgeslagen

## Wat het met opzet niet kan

Het programma heeft geen gum, kloonstempel of helderheid voor een deel van de foto. Elke aanpassing geldt voor de hele gel. Laat je een laan weg of verplaats je er een, dan komt er altijd een lijn op die plek. Dat volgt de regels uit [Rossner en Yamada 2004](https://doi.org/10.1083/jcb.200406019) en van [Nature](https://www.nature.com/authors/policies/image.html).

## Maten van tijdschriften

Gelezen op 29 december 2026. Kijk altijd zelf na wat jouw tijdschrift vraagt.

| Keuze | Breedte | Letters | Resolutie | Bron |
|---|---|---|---|---|
| Nature, 1 of 2 kolommen | 89 of 183 mm | 5 tot 7 pt, Arial of Helvetica | minstens 300 dpi | [Nature](https://www.nature.com/nature/for-authors/final-submission) |
| JCB, volle breedte | hoogstens 175 mm | 8 pt | 600 dpi bij foto met tekst | [JCB](https://rupress.org/jcb/pages/fig-vid-guidelines) |
| PLOS, tekstkolom of volle breedte | 132 of 190 mm | 8 tot 12 pt, Arial, Times of Symbol | 300 tot 600 dpi, TIFF of EPS | [PLOS Medicine](https://journals.plos.org/plosmedicine/s/figures) |

## Waar de getallen vandaan komen

| Wat | Bron |
|---|---|
| DNA-ladders van Thermo | GeneRuler [1 kb](https://documents.thermofisher.com/TFS-Assets/LSG/manuals/MAN0013004_GeneRuler_1kb_DNALadder_250ug_UG.pdf), [1 kb Plus](https://documents.thermofisher.com/TFS-Assets/LSG/manuals/MAN0013047_GeneRuler_1kb_Plus_DNALadder_250ug_UG.pdf), [100 bp](https://storage.mtender.gov.md/get/9047e79a-425c-4967-821a-4b0b8fb9e77b-1771738846456), [100 bp Plus](https://documents.thermofisher.com/TFS-Assets/LSG/manuals/MAN0013008_GeneRuler_100bp_Plus_DNALadder_50ug_UG.pdf), [50 bp](https://wahoo.cns.umass.edu/sites/default/files/2022-08/MAN0013016_GeneRuler_50bp_DNALadder_50ug_UG.pdf) |
| DNA-ladders van NEB | [1 kb](https://www.neb.com/en-au/products/n3232-1-kb-dna-ladder), [1 kb Plus](https://www.neb.com/en-au/products/n3200-1-kb-plus-dna-ladder) (heette 2-Log), [100 bp](https://www.neb.com/en-au/products/n3231-100-bp-dna-ladder) |
| Eiwitladders | [PageRuler Plus](https://www.thermofisher.com/order/catalog/product/mx/en/26619), [PageRuler](https://www.thermofisher.com/order/catalog/product/26616), [Precision Plus](https://www.bio-rad.com/webroot/web/pdf/lsr/literature/Bulletin_4110023.pdf), [NEB P7719 en P7717](https://www.neb.com/en/-/media/nebus/files/brochures/protein_expression_brochure.pdf?rev=1fcf793b835f4aa8931f8ac116785a6e&hash=689B719E2DA98E403943DB6333FABA66) |
| Percentage agarose | [Qiagen](https://www.qiagen.com/br/knowledge-and-support/knowledge-hub/bench-guide/plasmid/analyzing-dna/dna-analysis-using-analytical-gels) |
| Percentage polyacrylamide voor DNA | [Thermo Fisher](https://commerce.thermofisher.com/in/en/home/references/ambion-tech-support/rna-electrophoresis-markers/general-articles/gel-electrophoresis-tables.html) |
| Percentage SDS-PAGE, en waar kleurstoffen lopen | [Promega](https://webpages.charlotte.edu/~jweller2/pages/BINF8350f2011/BINF8350_Presentations/Promega_DyeMigrationAgarAcrylGels.pdf) |
| RNA-ladders | [RiboRuler High Range](https://documents.thermofisher.com/TFS-Assets/LSG/manuals/MAN0013096_RiboRuler_HighRange_RNA_Ladder_UG.pdf), [RiboRuler Low Range](https://www.thermofisher.com/order/catalog/product/de/en/SM1831), [NEB Low Range ssRNA](https://www.neb.com/en-us/products/n0364-low-range-ssrna-ladder) |
| 28S en 18S, ongeveer 2 op 1 bij heel RNA | [Thermo Fisher](https://www.thermofisher.com/br/en/home/references/ambion-tech-support/rna-isolation/tech-notes/is-your-rna-intact.html) |
| Vormen van ongeknipt plasmide | [BiteSize Bio](https://bitesizebio.com/13524/how-to-identify-supercoils-nicks-and-circles-in-plasmid-preps/) |
| Oorzaken bij een PCR die mislukt | [NEB](https://www.neb.com/en-us/tools-and-resources/troubleshooting-guides/pcr-troubleshooting-guide) |
| Heteroduplex boven de verwachte band | [NEB](https://www.neb.com/en-us/faqs/why-do-i-see-an-extra-band-when-i-run-the-undigested-heteroduplex-on-a-bioanalyzer-or-agarose-gel), [Thompson e.a. 2002](https://doi.org/10.1093/nar/30.9.2083) |
| Eiwit op een andere hoogte dan berekend | [Proteintech](https://ptglab.com/support/western-blot-protocol/western-blot-troubleshooting-why-does-the-observed-protein-molecular-weight-mw-differ-from-the-calculated-one) |
| Banden van kind en ouders | [Memorial University](https://mun.ca/biology/scarr/VNTR_fingerprinting_for_parentage_answers.html) |
| Ferguson-plot | [Hedrick en Smith 1968](https://doi.org/10.1016/0003-9861(68)90569-9) |
| Volumes en 10% extra | [Addgene](https://www.addgene.org/plasmid-protocols/gel-electrophoresis/) |
| Kleinste letters van 5 pt | [Nature](https://www.nature.com/nature/for-authors/final-submission) |
| .eln-bestand | [The ELN Consortium](https://github.com/TheELNConsortium/TheELNFileFormat/blob/master/SPECIFICATION.md) |
| Minstens 10% marge bij SDS-PAGE | [Bio-Rad](https://www.bio-rad.com/webroot/web/pdf/lsr/literature/Bulletin_3133.pdf) |

De opbouw van .1sc-bestanden komt uit de [beschrijving van Matthew Clapp](https://github.com/itsayellow/biorad1sc_doc); Bio-Rad heeft er zelf geen openbaar gemaakt. Het advies tegen JPEG en schermafdrukken komt van het [Journal of Cell Biology](https://rupress.org/jcb/pages/fig-vid-guidelines).

## Waar je op moet letten

- **Controleer de ladder altijd.** Welke waarde bij welke band hoort is vaak niet zeker uit de foto af te leiden, zeker als er banden ontbreken of een andere ladder is gekozen. Met twee knoppen schuif je alle waarden een band op.
- Een grootte is een schatting tussen de twee dichtstbijzijnde ladderbanden, afgerond op twee cijfers. Bij DNA is dat een rechte lijn in de logaritme. Bij eiwit volgt het programma de loopcurve 1 / (1 + (grootte / 30)^1,4), met de grootte in kDa. Met dezelfde curve herkent het programma een eiwitladder. Op 108 ladders die het zeker herkende, paste die beter dan de logaritme: met één ladderband weggelaten kwam de grootte van die band bij negen van de tien binnen 4% uit, tegen 11% eerst. Bij SDS-PAGE noemt Bio-Rad een [fout van ongeveer 10%](https://www.bio-rad.com/webroot/web/pdf/lsr/literature/Bulletin_3133.pdf). Kies je de lijn door de hele ladder, dan staat dat in het bijschrift. Buiten de ladder geeft het programma geen getal, alleen groter of kleiner.
- *Alle banden meten* mist vaak zwakke banden en zet soms een maat bij iets dat geen band is, zoals een stofje of een rand (zie *Waarop het is getest*). Kijk elke meting na en haal in de tabel weg wat niet klopt. De tabel noemt een band gevonden als de grootte minder dan ongeveer 15% afwijkt; die grens heeft Claude gekozen.
- De ijklijn is een rechte lijn door de logaritme van de groottes. Aan de uiteinden van een ladder klopt die vaak niet; kies dan een kleiner bereik. De maten in het figuur komen alleen uit deze lijn als je dat kiest.
- De marge (±) komt uit de ladder zelf: elke ladderband wordt voorspeld met de andere, en twee ladders in een gel worden met elkaar vergeleken. Fouten door zout, lading of een scheef monster zitten er niet in.
- De namen OC, L, SC, 28S en 18S zijn een voorstel op volgorde en sterkte. Alleen een geknipte controle of een ladder voor supercoiled DNA maakt een vorm zeker.
- Banden heten gelijk als de groottes minder dan 5% verschillen, en banden te dicht op elkaar als ze minder dan 1,5% van de gelhoogte schelen. Die grenzen heeft Claude gekozen; de eerste kun je aanpassen.
- Een PCR-product verschijnt alleen als de laatste 15 letters van elke primer precies passen. Het zegt niets over de annealingtemperatuur.
- De rekenhulp knipt op elke herkenningsplek en houdt geen rekening met methylering. DpnI knipt alleen gemethyleerd DNA.
- *Lijkt goed* in de lijst van een map betekent alleen dat het programma nergens aan twijfelt. Kijk elke gel zelf na.
- Leg je twee foto's over elkaar, dan moeten ze vanaf precies dezelfde plek zijn gemaakt. Het programma schuift ze niet op elkaar. Het bijschrift vermeldt dat het er twee zijn.
- De beste belichting is de foto met het sterkste signaal zonder overbelichte plekken (hoogstens 0,05% van het kader). De waarschuwing voor JPEG komt onder kwaliteit 80. Beide grenzen heeft Claude gekozen.
- Beveiligde PDF's gaan niet open. Beelden in een PDF met een kleurtabel worden overgeslagen; het programma zegt het als dat zo is.
- Klopt het aantal lanen niet, vul het dan in. Tel alle slotjes mee, ook de lege: het programma zoekt dan de rij met precies dat aantal. Het zoeken gaat vaker mis bij banden die elkaar raken en bij foto's waar tekst op staat. Controleer eerst of het kader precies om de gel ligt.
- Meldt het programma twee rijen slots, klik dan bij *Foto* op *In twee rijen verdelen* en controleer de lijn ertussen. Tot je dat doet, vult het geen maten in. Soms is het toch één rij: kies dan zelf je ladder, dan komen de maten er wel bij. Bij donkere banden op een lichte achtergrond meldt het twee rijen alleen als het ook een DNA-ladder ziet.
- Alle laddermaten zijn band voor band vergeleken met de fabrikant (bronnen in de tabel hierboven). Van de NEB P7719 en P7717 staan de losse maten alleen in de brochure, niet op de productpagina. Hun voorgangers, de P7712 (12 banden, 11 tot 245 kDa) en de vorige ongekleurde (12 banden), hebben [andere eiwitten](https://www.neb.com/en/faqs/how-does-the-new-color-prestained-protein-standard-broad-range-differ-from-nebs-previous-color-prestained-protein-standard): vul bij die ladders zelf de maten van het etiket in. De bovenste band van PageRuler Prestained heet in een folder van de fabrikant [170](https://documents.thermofisher.com/TFS-Assets/LSG/brochures/1602395-Protein-Ladder-Flier.pdf) kDa en op de productpagina 180 kDa; kijk op je etiket.
- De gebogen lijn is een parabool door de logaritme van de groottes. Claude heeft die gekozen; er is geen bron voor gevonden dat dit bij gradiëntgels de beste is. Kijk bij *Klopt de ladder met de lijn?* of hij past.
- De controle van het figuur waarschuwt alleen. Een kopie van een laan in een andere foto vindt het alleen als de korrel nog gelijk is, dus niet na draaien, vergroten of sterk samenpersen. Bij heel veel lanen (meer dan 3.000 paren) vergelijkt het de rest niet.
- De nagebootste gel is een vereenvoudigd model om mee te leren en voorspelt jouw gel niet. Het bereik per percentage komt van Qiagen; dat een gel van 5 V/cm na 90 minuten vol is, heeft Claude gekozen.
- De laatste vijf projecten staan met foto en al in de opslag van je browser. Zet dat op een gedeelde computer uit op het startscherm.
- Het programma geeft geen hoeveelheden: geen bandvolume, aandeel van de laan of ng. De enige verhouding die het noemt is 28S tegen 18S, en die is geen maat voor de kwaliteit van RNA: [Schroeder 2006](https://pmc.ncbi.nlm.nih.gov/articles/PMC1413964) vond maar een zwak verband. Op verzonnen gels was die verhouding meestal minder dan 5% fout bij een lineaire foto zonder overbelichting, en ongeveer 16% te laag bij een foto met gamma 0,45, zoals van een telefoon. Op 25 openbare foto's van andere gels gaven de manieren van ImageJ (rechte basislijn en *rolling ball*) in 14% van de lanen een andere uitkomst dan dit programma op de vraag welke van twee losse banden het sterkst is, en onderling ook in 14%. Zie de melding dus als een reden om te kijken.
- Wil je banden meten (densitometrie), gebruik dan [Blotmeter](https://github.com/svgbml/western-blot-measurer) op de originele foto, niet op dit figuur.

## Waarop het is getest

- Verzonnen gels met bekende maten: hoek, lanen, ladder en bandgroottes kloppen (binnen 4%).
- Echte gelfoto's uit een practicumlab: 1.333 van agarosegels (167 met 16 bit) en 176 van SDS-PAGE gaan zonder fout open tot en met de ladder. Van een deel zijn de lanen en ladders met de hand nagekeken. Dat is door Claude gedaan, niet door een analist.
- 37 agarosegels, door loting gekozen, en de 5 SDS-PAGE-gels die nog niet waren gebruikt, zijn apart gezet en nagekeken voordat een versie erop is gemeten. Versie 1.8.0 en 1.10.0 zijn er één keer op gemeten. Versie 1.11.0 is na die meting nog aangepast en opnieuw gemeten, met dezelfde uitkomst:

  | | Agarose (37), 1.8.0 | 1.10.0 | 1.11.0 | SDS-PAGE (5), 1.8.0 | 1.10.0 | 1.11.0 |
  |---|---|---|---|---|---|---|
  | Alle lanen goed en geen te veel | 25 | 34 | 36 | 2 | 2 | 3 |
  | Gebruikte lanen gevonden | 197 van 210 | 198 | 205 | 14 van 17 | 14 | 16 |
  | Lanen te veel | 14 | 5 | 0 | 8 | 8 | 7 |
  | Foute gels met een waarschuwing | 5 van 12 | 1 van 3 | 0 van 1 | 2 van 3 | 2 van 3 | 2 van 2 |
  | Goede gels met een onnodige waarschuwing | 2 | 0 | 1 | 1 | 1 | 2 |

  Van 38 ladderlanen op de agarosegels kregen er 13 de juiste naam en 3 een verkeerde. Bij 22 kies je de ladder zelf. Vijf SDS-PAGE-gels zijn te weinig voor een conclusie.
- Een oudere reeks is ook gebruikt om keuzes te maken, dus zie die cijfers als een ruwe indruk. In 15 van de 41 gels die eerst fout leken, bleek de telling van Claude fout en niet het programma. Die tellingen zijn verbeterd, ook voor 1.8.0:

  | | Agarose (185), 1.8.0 | 1.10.0 | 1.11.0 | SDS-PAGE (55), 1.8.0 | 1.10.0 | 1.11.0 |
  |---|---|---|---|---|---|---|
  | Alle lanen goed en geen te veel | 144 | 177 | 179 | 35 | 37 | 38 |
  | Gebruikte lanen gevonden | 943 van 971 | 963 | 970 | 218 van 244 | 223 | 219 |
  | Lanen te veel | 88 | 23 | 21 | 57 | 55 | 51 |
  | Foute gels met een waarschuwing | 15 van 41 | 3 van 8 | 3 van 6 | 10 van 20 | 9 van 18 | 13 van 17 |
  | Goede gels met een onnodige waarschuwing | 17 | 1 | 1 | 9 | 4 | 6 |

  Bij twee SDS-PAGE-gels die al fout waren, vindt 1.11.0 minder lanen dan 1.10.0. Beide krijgen een waarschuwing.

  Bij SDS-PAGE is dus ongeveer 3 op de 10 gels niet helemaal goed. In versie 1.9.0 klopte daar ook ruim een kwart van de ingevulde laddermaten niet (68 van 261), vooral als het programma de verkeerde ladder kiest. Kies daar altijd zelf je ladder, of vink bij Mijn ladders aan welke je lab gebruikt.
- Versie 1.12.0 zoekt de lanen vanzelf nog net zo als 1.11.0; de tabellen hierboven veranderen niet. Wel anders, op gels waarmee ook keuzes zijn gemaakt:

  | | 1.11.0 | 1.12.0 |
  |---|---|---|
  | Rij slots goed na zelf tellen van alle slots, agarose | 175 van 292 gels | 284 |
  | Hetzelfde, SDS-PAGE | 74 van 127 gels | 98 |
  | Ladderlanen met de juiste naam, 185 agarosegels | 94 van 188 | 104 |
  | Ladderlanen met een verkeerde naam, dezelfde gels | 1 | 1 |

  Tel je alleen de gevulde lanen, dan gaat het bij de meeste gels nog mis (goed bij 123 van 255 agarosegels en 35 van 123 SDS-PAGE-gels).
- Banden zonder naam: in 46 gels heeft Claude eerst zelf de banden aangewezen. In de 26 gels waarmee de grens is gekozen, daalde het aantal onterechte banden van 34 naar 20 (agarose) en van 3 naar 0 (SDS-PAGE). In 20 nieuwe gels was de winst klein: van 16 naar 15 en van 12 naar 8. Daar verdwenen bij SDS-PAGE ook 1 duidelijke en 2 zwakke banden. Van de duidelijke banden ziet het programma er in de eerste 26 gels 54 van 65 (agarose) en 95 van 198 (SDS-PAGE).
- Een ladderlaan die nog niet als ladder is aangewezen, krijgt soms de melding dat er te veel is geladen. Die verdwijnt als je de laan als ladder aanwijst.
- Meldingen over wat er mis is (versie 1.13.2): Claude heeft echte gels per laan op het oog beoordeeld en de grenzen daarna één keer getest op gels die niet zijn gebruikt om ze te kiezen: 42 voor agarose, 16 voor SDS-PAGE. Twijfelgevallen telden niet mee.

  | Testgels | Gevonden | Onterecht gemeld |
  |---|---|---|
  | Te veel geladen, agarose | 8 van 15 lanen (1.13.1: 9) | 1 van 277 lanen (1.13.1: 3) |
  | Smeer, agarose | 5 van 15 lanen | 4 van 277 lanen |
  | Te veel geladen, SDS-PAGE | 2 van 10 lanen | 0 van 95 lanen |
  | Smeer, SDS-PAGE | wordt niet gemeld | |

  Op alle 246 beoordeelde agarosegels samen, dus ook die waarmee de grens is gekozen, vindt het programma 43 van 73 te vol geladen lanen, met 5 onterechte meldingen op 1241 lanen (1.13.1: 45 en 14). Vooral lanen vol banden en een ongelijke achtergrond geven onterechte meldingen. Op 20 andere testgels, gemeten met 1.10.0, zag het een band in 8 van 51 lege agaroselanen en 2 van 21 lege SDS-PAGE-lanen.

  Geen melding betekent dus niet dat een laan goed is. Het herkennen van besmetting in een negatieve controle is niet op echte voorbeelden getest: een melding daarover is een reden om zelf te kijken, geen bewijs.
- Alle banden meten: op 20 echte labgels die niet zijn gebruikt om de grenzen te kiezen, is geteld wat de knop vindt in versie 1.12.0.

  | | Agarose | SDS-PAGE |
  |---|---|---|
  | Duidelijke banden gemeten | 25 van 34 | 95 van 105 |
  | Zwakke banden gemeten | 15 van 31 | 59 van 128 |
  | Streep waar geen band is | 21 | 13 |
- De restrictie-enzymen geven op willekeurige sequenties dezelfde knipplekken als Biopython (7.332 knipplekken; PmeI kwam daarin niet voor). De massa's van eiwitten schelen hoogstens 0,4 Da met ProtParam in Biopython.
- De soorten gels, de smile-correctie, de marge, de namen van banden en het vergelijken van lanen zijn alleen op verzonnen gels getest.
- De tabel, de ijklijn en de bijlage zijn alleen op de twee verzonnen gels getest. De pixels in de bijlage zijn daar gelijk aan die van het bestand.
- .1sc: vijf voorbeeldbestanden uit [biorad1sc_reader](https://github.com/itsayellow/biorad1sc_reader) geven precies dezelfde pixels als de TIFF uit Image Lab, alleen omgekeerd: hier zijn de banden licht.
- PNG met 16 bit, foto's uit Word, PowerPoint en PDF, meer belichtingen, een hele map en de oefengels zijn alleen met zelfgemaakte bestanden getest. De camera is alleen getest met het testbeeld van Chromium, niet met een echte telefoon.
- De Word- en PowerPoint-bestanden zijn geopend in LibreOffice en niet in Microsoft Office.
- Strak bijsnijden: op 60 agarosegels en 34 SDS-PAGE-gels viel geen nagekeken laan of ladderband buiten het kader. Van de meeste monsterlanen zijn de banden niet stuk voor stuk nagekeken.
- Twee rijen slots: buiten de nagekeken gels meldde het programma dit bij 152 foto's. Op het oog klopte dat bij alle 152, al lag de splitlijn bij twee daarvan op de verkeerde plek.
- Versie 1.12.1 zoekt lanen en ladders nog net zo als 1.12.0. Alleen het bijsnijden verandert: loopt er een liniaal door de buitenste laan, dan blijft die vaker buiten beeld. Van 341 agarosegels worden er 33 kleiner bijgesneden, van 127 SDS-PAGE-gels geen; er valt geen aangewezen laan of ladderband af.
- Versie 1.12.2 vindt dezelfde lanen als 1.12.1, maar waarschuwt vaker als SDS-PAGE-lanen opvallend ver uit elkaar liggen. Op 48 SDS-PAGE-gels uit open brongegevens krijgen nu 20 van de 26 foute gels een waarschuwing (was 15) en 8 van de 22 goede gels een onnodige (was 6). Op 122 SDS-PAGE-gels uit het lab zijn er nog 3 foute gels zonder waarschuwing (was 5); er kwam 1 onnodige waarschuwing bij. De grens is met deze gels gekozen.
- 97 gel- en blotfoto's uit de open brongegevens van artikelen in eLife: 95 openen en gaan zonder fout tot het figuur. Met 67 beelden uit die bron is ook de hele route in drie stappen doorlopen, zonder fout; 8 daarvan waren geen gel maar een microscoopfoto. Twee TIFF-bestanden met een ongewone opbouw gaan niet open; het programma meldt dat. 48 losse SDS-PAGE-gels uit die bron zijn ook geteld: alle lanen klopten bij 20 in versie 1.10.0 en bij 22 in versie 1.11.0 tot en met 1.14.0 bij 31 in versie 1.14.1, bij 36 in versie 1.14.2 en 1.14.3. Bij 51 andere SDS-PAGE-gels uit die bron, geteld voordat er gemeten werd, ging het van 24 naar 29 in versie 1.14.1, 33 in versie 1.14.2 en 36 in versie 1.14.3; geen gel die goed was werd slechter. Een deel van deze gels is gebruikt om de regel te kiezen. De winst komt doordat een heel smal kader om een paar donkere lanen niet meer voor de gel wordt aangezien. Bij 6 van deze 99 eiwitgels gaf het programma ten onrechte een DNA-ladder als zeker; sinds 1.14.1 moet je een DNA-ladder bij donkere banden zelf bevestigen. Van 17 uitsneden van die foto's klopten de lanen bij 12, op het oog beoordeeld; de andere 5 hadden vooral een brede ladder aan de rand, elkaar rakende banden of tekst in beeld. Een deel van deze uitsneden is gebruikt om het zoeken te verbeteren. De ladders op die foto's zijn niet stuk voor stuk nagekeken.
- Waarschuwing dat de uitsnede door een band loopt: op 82 foto's van gels en blots uit open brongegevens van eLife gaf het programma er bij 30 een. Op het oog klopten er ongeveer 20; de andere kwamen door tekst, slots of de rand van een blot. De grenzen zijn met deze foto's bijgesteld. Hoeveel het er mist, is niet geteld.
- Kopieën van lanen: bij ongeveer 8.700 willekeurige paren lanen uit die foto's was er geen onterechte melding. Een echte kopie met ander contrast is alleen met een verzonnen gel getest.
- Vaste tests, reeksen, vergelijken van kind en ouders, de Ferguson-plot en de volumes zijn alleen met verzonnen gegevens getest. Het Excel-bestand is geopend met openpyxl en LibreOffice, de dia in stappen met python-pptx en LibreOffice, niet in Microsoft Office. Het .eln-bestand is alleen op opbouw en controlegetallen nagekeken, niet ingelezen in een labjournaal.
- Gels die op hun kant liggen (versie 1.14.2): op 613 labfoto's die niet zijn gebruikt om de regel te maken, zette het programma er 4 terecht rechtop, geen enkele ten onrechte, en miste het er 1. Van ruim 200 openbare foto's draaide het er 1, terecht. Een ladder helemaal aan de rand kan daarna nog gemist worden.
- Lanen aan de zijkant (versie 1.14.3, alleen bij donkere banden): eindigt het gevonden kader net binnen de buitenste laan, dan wordt het breder als daar een laan met 3 tot 15 duidelijke banden ligt. Is het programma zeker van de slots, dan blijft het kader staan. Op de 49 openbare SDS-PAGE-gels die niet zijn gebruikt om de regel te maken, veranderden 3 gels: 2 beter, en bij 1 gel waar al 7 lanen misten kwam er een laan te veel bij. Bij 157 labgels met donkere banden veranderde er geen kader. Is het kader zelf al door jou verschoven, dan blijft het zoals het is.
- Lanen in eiwitgels (versie 1.14.4, alleen bij donkere banden en alleen als het programma niet zeker is): een klein getraind netwerk zoekt dan zelf de rij lanen. Het is getraind op 98 openbare SDS-PAGE-gels. Vier metingen, alle lanen goed in versie 1.14.3 en 1.14.4: 127 SDS-PAGE-gels uit het lab, die het netwerk nooit zag, 101 en 105 (5 beter, 1 slechter); 99 openbare gels, telkens gemeten met een netwerk dat de gel niet kende, 72 en 76 (5 beter, 1 slechter); 63 nieuwe openbare gels, geteld voordat er gemeten werd, 37 en 39 (geen slechter); 311 agarosegels met lichte banden veranderen niet. De lanen blijven als onzeker gemarkeerd, dus kijk ze na.
- Foto's die uitlopen in een lege achtergrond (hersteld in versie 1.14.4): een afrondingsfout kon daar het zoeken naar slots en lanen verstoren. Dat speelde bij 7 van 157 labgels met donkere banden. Op de getelde gels veranderde door dit herstel alleen geen enkele uitkomst.
- Het kader om eiwitgels (versie 1.14.5, toen alleen bij donkere banden): een vierde klein netwerk bekijkt de foto over de volle breedte. Liggen er lanen met duidelijke banden buiten het kader, dan wordt het kader breder. Alle lanen goed in versie 1.14.4 en 1.14.5: 132 openbare gels, telkens gemeten met een netwerk dat de gel niet kende, 93 en 95 (0 slechter); 91 openbare gels die niet voor training of voor de keuze van de regel zijn gebruikt, 58 en 60 (0 slechter); 157 labgels met donkere banden en 60 met lichte: geen verschil. De winst is dus klein en zit in gels waarvan het kader lanen afsneed.
- Het kader om eiwitgels met lichte banden (versie 1.14.6): het kader wordt daar nu op dezelfde manier breder. Alle lanen goed in versie 1.14.5 en 1.14.6: 18 openbare gels met fluorescentie of stain-free 7 en 10 (0 slechter; één grens is na een eerste blik op deze gels aangepast, dus dit is geen onafhankelijke proef); 139 openbare gels waarvan de foto is omgekeerd, zodat de banden licht werden, 51 en 76; 246 openbare gels met donkere banden 158 en 159. Bij 468 labgels verandert er niets: van de 12 SDS-PAGE-gels met lichte banden daar blijven er 5 goed. Eiwitgels met lichte banden blijven dus een zwak punt: kijk de lanen na.
- Snelheid (versie 1.14.5): op 217 labgels duurt openen en zoeken bij eiwitgels 2,1 in plaats van 2,7 seconden (mediaan). De traagste openbare gel ging van 18 naar 7 seconden.
- Een lijn die op de foto is getekend kon voor slots worden aangezien, waarna een rechte gel een kwartslag draaide. Vanaf versie 1.14.5 gebeurt dat niet als de lanen al rechtop staan. Een eiwitgel met donkere banden die echt op zijn kant ligt en hoger is dan breed, draait het programma niet zelf: in een proef met 20 gedraaide gels draaide het er geen een terug.
- TIFF-bestanden in CMYK of met JPEG-compressie, zoals tijdschriften ze soms bij brongegevens zetten, gaan open vanaf versie 1.14.5. Bij negen echte bestanden (acht in CMYK, een met JPEG) waren de pixels op vijf plekken per foto gelijk aan die van Pillow. CMYK wordt omgerekend zonder kleurprofiel, dus de tint kan iets afwijken.
- Ladderlaan zonder passende ladder (versie 1.14.2): past geen enkele ladder, dan wijst het programma bij agarose de laan met een aantal sterke banden dicht bij elkaar aan, zonder maten. Op 145 labgels die niet zijn gebruikt om de regel te maken, gaf dat 20 nieuwe ladderlanen: 18 terecht, 1 onterecht en 1 onduidelijk.
- De schermen *Foto*, *Lanen* en *Figuur* (versie 1.15.0): met verzonnen gels doorgewerkt in beide talen, met 8, 30 en 2 x 16 lanen en in vensters van verschillende maten.
- De uitsnede (versie 1.15.1): naast een heel heldere ladder tellen zwakke banden onderin nu mee, en zijn de slots niet bekend, dan ook zwakke banden boven de eerste sterke. Op 468 labgels verandert de uitsnede bij 46: 7 beter, 35 zonder verschil, 4 met een strook achtergrond erbij. Nergens valt iets weg wat er eerst in zat. Drie van de 7 betere gels zijn gebruikt om de regel te maken.
- Lanen in de hele foto (versie 1.15.2, alleen bij donkere banden): zijn de slots niet zeker en twijfelt het programma over de lanen, dan zoekt een vijfde netwerk de rij lanen in de hele foto. Het vervangt de lanen als die rij duidelijk beter past en niet meer dan de helft van de lanen wegvalt. Alle lanen goed in versie 1.15.1 en 1.15.2: 230 openbare SDS-PAGE-gels, telkens gemeten met een netwerk dat de gel niet kende, 158 en 171 (1 slechter); 46 nieuwe openbare gels 23 en 28 (0 slechter; van de helft waren de fouten eerder bekeken); 115 labgels 100 en 101 (2 beter, 1 slechter), met 6 in plaats van 8 gemiste gebruikte lanen en 27 in plaats van 25 lanen te veel. 30 agarosegels met donkere banden uit het lab bleven gelijk. De regel is aangescherpt nadat een eerdere vorm op deze labgels slechter was, dus het lab is hier geen onafhankelijke proef. Een eiwitgel openen duurt mediaan 2,8 in plaats van 2,4 seconden.
- De ladderlaan bij donkere banden (versie 1.15.3): eerst kiest het programma de lanen die op een ladder lijken, en alleen die bepalen welke ladder het is. Wat een ladderlaan is, is geleerd (logistische regressie op 20 kenmerken per laan) uit de lanen van 274 openbare eiwitgels; Claude heeft de ladders daarop aangewezen, niet een analist. Lijkt geen laan op een ladder, dan wijst het er geen aan. Openbare gels met een ladder (253, telkens gemeten met kenmerken die van andere artikelen zijn geleerd): alleen de goede lanen aangewezen bij 92 en 187, een verkeerde laan bij 90 en 29, geen laan bij 71 en 37 (versie 1.15.2 en 1.15.3). Labgels: van 121 ladderlanen op 115 SDS-PAGE-gels 106 en 116 aangewezen, en 14 en 3 monsters voor een ladder aangezien; van 44 ladderlanen op 30 agarosegels met donkere banden 22 en 32, maar daar worden nu 5 andere lanen aangewezen in plaats van geen.
- De naam van een eiwitladder: zolang je er geen hebt gekozen, gaat het programma uit van Precision Plus Protein, omdat die op alle herkenbare labgels staat. Op die 115 labgels zijn dan 81 namen goed, 3 fout en 32 open. Zonder die voorkeur waren dat er in versie 1.15.2 57, 9 en 50. Over labs met een andere ladder zegt dit niets.
- Waarschuwing dat een band aan de zijkant buiten de uitsnede doorloopt (versie 1.15.3): een kleurfront of gelrand telt minder snel mee. Op 38 labgels met zo'n waarschuwing gingen de onterechte van 38 naar 19; de 4 terechte bleven. De regel is op deze gels gekozen.
- Lanen bij donkere banden (versie 1.15.4): het netwerk dat de hele foto leest beslist nu ook mee als er geen gelrand is gevonden, en bij zekere slots als het beeld duidelijk is. Op 276 openbare eiwitgels kloppen alle lanen nu op 208 in plaats van 198. Op 197 gels uit het lab verandert er niets.
- Aantal lanen intypen bij donkere banden (versie 1.15.4): het programma vult de gevonden lanen aan of haalt de minst duidelijke weg. Met het juiste aantal blijven alle gevulde lanen goed op 145 in plaats van 103 van 194 openbare eiwitgels. Getest op echte resultaten: 103 in plaats van 89 van 115 eiwitgels, en 28 in plaats van 29 van 30 agarosegels.
- Aantal lanen intypen (versie 1.15.5): de ladder, zijn naam en je eigen lanennamen blijven staan bij lanen die op hun plek blijven. Getest op echte resultaten: op 115 eiwitgels gaat er geen goede laddernaam meer verloren, in versie 1.15.4 waren dat er 7.
- DNA-ladders (versie 1.15.6): de sterke 500-band van een 100 bp-ladder wordt niet meer 600 genoemd. Ladders die je bij Mijn ladders aanvinkt gaan voor. Bij twee rijen slots helpen beide rijen elkaar, en een hoge gel met donkere banden kan nu ook een DNA-ladder krijgen. Getest op echte resultaten met twee ladders aangevinkt: bij lichte banden 180 in plaats van 176 van 320 namen goed (2 fout, evenveel als eerst), bij twee rijen 29 in plaats van 22 van 63, bij donkere banden 10 in plaats van 0 van 24.
- Nog niet goed (versie 1.15.6): een NEB 1 kb-ladder wordt soms voor NEB 100 bp aangezien, en boven in een 100 bp-ladder kan 1000 soms 1200 heten. Een hoge eiwitgel kan voor een DNA-gel worden aangezien: 1 extra van 276 openbare gels. Kijk de maten dus na.
- DNA-ladders (versie 1.15.7): een 1 kb-ladder waarvan de sterke 3000-band 4000 of 5000 zou heten krijgt geen maten meer, een 100 bp-ladder met een te zwakke 500-band geen naam, en een laan met zwakke strepen telt niet meer als tweede ladder.
- Twee rijen slots (versie 1.15.7): bij lichte banden splitst het programma de gel nu zelf als de tweede rij duidelijk is. Bij Foto maak je er met een klik weer een rij van. Getest op echte resultaten: 34 van 44 gels met twee rijen gesplitst, 0 van 267 gels met een rij. Van 191 openbare foto's met lichte banden (137 daarvan omgekeerde eiwitgels) wordt er geen onterecht gesplitst; die foto's zijn ook gebruikt om de regel te kiezen.
- Proef op agarosegels die nooit eerder zijn gebruikt (twee ladders aangevinkt; Claude heeft lanen en ladders vooraf op het oog aangewezen, niet een analist). Eerste 100 gels met versie 1.15.6: alle lanen goed bij 78 van 84 gels met een rij en 15 van 16 met twee rijen; laddernamen 50 goed, 2 fout, 57 open. Een eerste vorm van 1.15.7 gaf daar 53 goed en 4 fout en is daarom hersteld. Daarna 60 andere nieuwe gels, versie 1.15.6 en 1.15.7: alle lanen goed bij 57 van 60, gelijk; laddernamen 28 en 31 goed, 0 en 0 fout, 45 en 42 open; van 13 gels met twee rijen 0 en 7 gesplitst.
- Nog niet goed (versie 1.15.7): bij agarose blijft ongeveer de helft van de laddernamen open, vooral bij twee rijen die niet gesplitst zijn. Bij een zwakke of overbelichte 1 kb-ladder kan de naam nog fout zijn.
- DNA-ladders (versie 1.15.8): staat de naam na het automatisch bijsnijden nog open, dan kijkt het programma een tweede keer. Een overbelichte 1 kb-ladder naast een 100 bp-ladder waarvan alle maten een band verschoven zouden zijn, krijgt nu geen naam. Getest op echte resultaten met twee ladders aangevinkt: op 267 gelabelde gels met een rij 183 in plaats van 176 namen goed, 1 fout zoals eerst en 73 open. Op 144 gels die niet eerder waren gebruikt kregen 5 ladders er een naam bij, alle 5 goed; de rest van die gels gaf in beide versies hetzelfde en is niet nagekeken.
- Twee rijen slots (versie 1.15.9): is de tweede rij minder duidelijk, dan splitst het programma de gel ook als beide rijen zeker dezelfde ladder in dezelfde laan hebben. Anders vraagt het nog steeds of er twee rijen zijn. Een bovenste maat die los staat, met twee of meer ontbrekende maten eronder, krijgt geen getal meer. Getest op echte resultaten met twee ladders aangevinkt: 37 in plaats van 34 van 44 gels met twee rijen gesplitst, 0 van 267 met een rij; op die 44 gels 30 in plaats van 24 van 63 laddernamen goed, 0 fout. Op 20 gels met twee rijen die niet eerder waren gebruikt: 15 in plaats van 12 gesplitst, 6 namen erbij en alle 6 goed. Een maat was daar fout; de regel voor de bovenste maat is daarna gemaakt en dus nog niet op nieuwe gels bewezen.
- Maten als je zelf de DNA-ladder kiest (versie 1.15.10): in een felle foto wordt de sterke 3000-band van een 1 kb-ladder afgekapt, en dan konden alle maten twee of drie banden verschoven staan. Zulke lezingen worden nu geweigerd. Past er geen enkele, dan komen er geen maten en klik je de banden zelf aan. Getest op echte resultaten, op lanen waarvan Claude twee of drie vaste banden op het oog had gelezen: 50 lanen met NEB 1 kb, 20 naar 33 goed, 24 naar 2 fout en 6 naar 15 zonder maten; 48 lanen met NEB 100 bp, 25 naar 29 goed, 18 naar 11 fout en 5 naar 8 zonder maten. De grenzen zijn op deze lanen gekozen. Op 156 andere gels veranderden 17 van 167 lanen: 6 van fout naar goed, 6 van fout naar geen maten, geen enkele van goed naar fout.
- Twee ladderbanden aanklikken (versie 1.15.11): op Lanen klik je een band van de ladder aan en kies je zijn grootte; na twee banden vult het programma andere groottes in. Bij NEB 1 kb moet 3000 erbij zijn, bij een 100 bp-ladder 500 en 1000, en daar blijft alles boven 1000 leeg. Getest op echte resultaten, de aangeklikte banden niet meegeteld: NEB 1 kb (3000 en de onderste band, 50 lanen) 240 maten goed, 3 fout en 9 ontbrekend; 100 bp (1000 en 500, 51 lanen) 230 goed, 11 fout en 71 ontbrekend. De regel voor 100 bp is op deze lanen gekozen en dus nog niet op nieuwe gels bewezen. Precision Plus (bovenste en onderste band, 107 tot 116 lanen): 624 goed, 24 fout en 52 ontbrekend; met twee andere banden 7 tot 10% van de ingevulde maten fout. Andere ladders zijn hiermee alleen op verzonnen ladders getest.
- Laddernamen (versie 1.15.12): een eiwitladder die niet jouw eigen ladder is, wordt niet meer als zeker gemeld; het programma vraagt het dan, met jouw eigen ladder erbij. Niets aangevinkt betekent Precision Plus Protein. Kies je een ladder zelf, dan wordt die onthouden. Is bij een 100 bp-ladder met een sterke 1000-band geen band 1000 genoemd, terwijl er boven 500 een band is die duidelijk de sterkste is, dan krijgt die nu 1000. Getest op echte resultaten: bij 122 SDS-PAGE-gels met een bekende ladder gaan de verkeerde namen van 4 naar 1 en blijven de 83 goede gelijk. Bij 48 lanen met NEB 100 bp, waarvan de ladder met de hand was gekozen omdat het programma hem niet of verkeerd noemde, gaan de maten van 29 naar 32 lanen goed en van 11 naar 8 lanen fout. De keerzijde: op 178 openbare eiwitgels met een gemarkeerde ladderlaan worden 15 zekere namen een vraag, waaronder minstens 2 goede.
- Aangevinkte ladders (versie 1.15.13): heb je onder Mijn ladders een eiwitladder aangevinkt, dan maken ladders die je lab niet heeft de naam niet meer onzeker, en bij precies één aangevinkte eiwitladder past het programma bij twijfel alleen die. Dat gebeurt niet als twee of meer sterke banden zonder maat blijven, want dan is het waarschijnlijk een andere ladder. Een DNA-ladder die je niet hebt aangevinkt wordt ook niet meer als zeker gemeld. Getest op echte resultaten met Precision Plus Protein, NEB 100 bp en NEB 1 kb aangevinkt: van 122 SDS-PAGE-gels met een bekende ladder krijgen er nu 100 in plaats van 83 de goede naam en geen enkele meer een verkeerde; 22 blijven open of zonder ladderlaan. De regels zijn op deze gels gekozen. In de 17 nieuwe gels zijn 135 maten goed en 2 fout. Op 341 agarosegels verdwijnt geen goede naam. Ligt er toch een andere ladder op de gel dan je hebt aangevinkt, dan kan de naam onterecht zeker zijn: op openbare eiwitgels met andere ladders gebeurde dat nog een paar keer.
- Tweede rij en overbelichte band (versie 1.15.14): toont een gel met donkere banden duidelijk een tweede rij slots, of wordt die rij pas na het bijsnijden zichtbaar, dan vraagt het programma nu of er twee rijen zijn. Een overbelichte 1000-band van een 100 bp-ladder heeft een vlakke top en kreeg daardoor soms geen maat; die komt er nu bij, in het midden van het vlakke stuk. Getest op echte resultaten: op 341 agarosegels krijgen 3 gels met twee rijen de vraag die ze eerst misten, en krijgen 5 ladderlanen hun 1000 erbij; verder verandert er niets. De regels zijn op deze gels gemaakt. Op ruim 600 openbare foto's komt de vraag er 1 keer onterecht bij, op een figuur zonder gel. Een overbelichte band kwam daar niet voor.
- Grote maten van een 1 kb-ladder (versie 1.15.15): de banden boven 3000 kregen soms allemaal één maat te laag, bijvoorbeeld 8000, 6000, 5000 en 4000 waar 10000, 8000, 6000 en 5000 liggen, omdat de dikke 3000-band de 4000 kan verbergen. Bij vier of meer duidelijke banden boven 3000 kijkt het programma nu naar de onderlinge afstanden. Het maakt maten alleen groter, en alleen als de nieuwe verdeling minstens twee keer zo goed past. Getest op echte resultaten: van 89 lanen met NEB 1 kb waren er 9 fout, daarvan zijn er nu 7 goed; op 156 andere gels veranderen 2 lanen, beide terecht. Goed betekent hier: op het oog en op de afstanden beoordeeld. Reken je met banden boven 3000 uit een oudere versie, kijk ze dan na.
- Volgorde bij twijfel over de DNA-ladder (versie 1.15.16): heb je NEB 100 bp en NEB 1 kb allebei aangevinkt en weet het programma de ladder niet zeker, dan staat de ladder waar de laan het meest op lijkt nu vooraan. Het blijft een vraag: jij kiest, en alle andere antwoorden blijven staan. Getest op echte resultaten, op gels met lichte banden en een open vraag: op 17 gels die het programma nog niet kende stond de goede ladder eerst 9 keer vooraan en nu 14 keer; op 77 bekende gels ging dat van 51 naar 71. Zelf een naam invullen kan dit netwerk niet veilig genoeg: op de nieuwe gels waren 12 namen goed en 2 fout. Daarom doet het programma dat niet.
- Ladder die eerst werd overgeslagen (versie 1.15.17): heb je NEB 100 bp en NEB 1 kb allebei aangevinkt en vindt het programma geen ladder, dan merkt het nu toch een laan als het netwerk die bijna zeker een ladder vindt. Het programma vult dan geen maten in en vraagt welke ladder het is. Getest op echte resultaten: op 124 foto's die het programma nog niet kende, merkte het 9 ladderlanen extra en geen enkel monster. Op 497 bekende gels waren het 35 ladderlanen extra en 1 monster. Een deel van de ladders blijft ongemerkt; die wijs je zelf aan.
- Egale rand om de foto (versie 1.15.18): zit er om de foto een rand van één kleur, bijvoorbeeld door een schermafbeelding of een ander programma, dan laat het programma die rand nu weg voordat het de gel zoekt. Eerst zag het vaak de rand van de foto aan voor de gel. Zo'n rand telt alleen mee als hij aan twee overstaande kanten zit en langs de hele zijde loopt. Getest op echte resultaten, met een rand van 15% die er voor de test omheen is gezet: van 110 gels waarop eerst alle lanen goed waren, ging het door de rand bij 28 mis en nu nog bij 6. Op 624 foto's zonder zo'n rand verandert er niets. Een foto die in een ander programma is gedraaid en gekleurde hoeken heeft, blijft lastig: controleer daar het kader.
- Te lichte foto's (versie 1.15.18): bij veel licht steken lichte banden nauwelijks boven de gel uit, en dan zag het programma ze soms aan voor donkere. Het kijkt nu ook naar de hele foto. Getest op echte resultaten die voor de test lichter zijn gemaakt: op 467 gels met lichte banden ging het 69 keer mis en nu 10 keer. Van 30 agarosegels met donkere banden gaat het dan wel bij 2 mis. Op foto's die niet lichter zijn gemaakt verandert er niets. Banden die door te veel licht in elkaar overlopen, krijgt het programma niet terug: maak dan een nieuwe foto met een kortere belichting.
- Gedraaide agarosegels (versie 1.15.19): lag de gel scheef in de foto, dan nam het programma soms bijna de hele foto als kader. Vanaf 2 graden let het nu meer op de randen van de gel zelf. Getest op echte resultaten die voor de test 3, 5, 7 en 10 graden zijn gedraaid: bij 78 gels waarop eerst alle lanen goed waren, ging het in die vier standen samen 31 keer mis en nu 14 keer. Van 497 foto's die niet voor de test zijn gedraaid, heeft er één nu de goede lanen en één een laan te veel. Geven de oude en de nieuwe manier een ander aantal lanen, dan vraagt het programma je om ze te controleren.
- Lage maten van Precision Plus op SDS-PAGE (versie 1.15.20): het programma sloeg soms een duidelijke lage band over en zette de maat dan op het kleurfront of op de volgende band, zonder iets te vragen. Nu krijgt vanaf 37 kDa elke duidelijke band de volgende maat en de laatste geen, want dat is bijna altijd het front. Getest op echte resultaten, 108 ladders die het programma zeker herkende: van de lage maten waren er eerst 306 goed en 64 fout, nu 334 goed en 11 fout. Geen goede maat werd fout; 4 goede maten zijn nu leeg. Claude heeft de banden zelf op het oog beoordeeld, geen analist. Is er op de foto geen front te zien, dan blijft de onderste band vaak leeg: zet die maat er zelf bij. Controleer de lage maten in figuren die met een oudere versie zijn gemaakt.
- Banden in de monsters (versie 1.15.21): voor het eerst gemeten of het programma de banden in een monsterlaan vindt. Getest op echte resultaten die Claude eerst zelf op het oog heeft afgelezen: 100 willekeurige agaroselanen en 30 eiwitlanen. Van de duidelijke banden worden er 133 van de 140 (agarose) en 86 van de 93 (eiwit) gevonden; zwakke banden mist het programma vaak. Valse banden op die agaroselanen: eerst 49, nu 28. De twee randen van één felle band zijn nu één band, en de randen van een slotje tellen niet meer mee. In een buitenste laan met een liniaal ernaast werd eerst niets gevonden, nu 30 van de 40 duidelijke banden. Het streepje ligt nu in het midden van een dikke band in plaats van aan de rand; gemeten maten veranderen daardoor meestal 1 tot 3%. Liggen twee banden tegen elkaar aan, controleer ze dan zelf.
- Twee ladders in een scheve gel (versie 1.15.22): onderaan en bovenaan de gel reikt soms maar één van de twee ladders. Het programma nam dan die ene ladder alsof de gel recht liep. Nu telt het hoogteverschil tussen de twee ladders ook daar mee. Nagerekend op verzonnen gels die 4% van de hoogte scheef lopen: grootste fout op die plekken met twee keer NEB 100 bp van 22% naar 3%, met twee keer NEB 1 kb van 8% naar 0,4%, en met een 100 bp-ladder links en een 1 kb-ladder rechts van 22% naar 13%. Niet op echte gels gemeten. Heb je een oudere figuur met twee ladders in een scheve gel, kijk de maten bij de uiteinden dan na. De maten van alle ladders zijn per band vergeleken met de opgave van de fabrikant: geen fouten.
- Negen herstelde fouten (versie 1.15.23), gevonden door het programma te gebruiken zoals een student dat doet. De ergste: bij twee rijen met elk een andere ladder kreeg de tweede rij soms zonder vraag de ladder van de eerste, en dan klopte geen enkele maat. Nu vraagt het programma het. Verder: een verwachte maat als 1.500 of 1,500 bp werd gelezen als 1,5 bp; van bp naar kb wisselen veranderde de ingevulde maten niet mee; een bewaard project vergat dat een gel ondersteboven staat; een project openen over werk dat nog niet was opgeslagen is nu ongedaan te maken; banden die je zelf had toegevoegd verdwenen na het meten; zonder zichtbare lanen bleef het figuur leeg; en een TIFF met lege pixels opende zwart.
- Ladders naast een liniaal (versie 1.15.23): ligt er een liniaal langs de rand, dan leest het programma de buitenste ladder nu op de helft zonder liniaal. Getest op echte resultaten: op 497 agarosegels kregen 13 ladders meer vanzelf de goede naam, en geen enkele een verkeerde. Het werkt alleen voor ladders die bij Mijn ladders zijn aangevinkt. Op verzonnen linialen lag 1 van de 6 keer één streepje 3% te hoog of te laag.
- Banden onder in een eiwitgel (versie 1.15.24): een band laag in de gel die in de meeste lanen staat, werd voor het lopende front aangezien en verdween. Nu kijkt het programma of hij tussen de lanen doorloopt: een front doet dat, een band niet. Gemeten op 100 lanen van openbare gels die Claude eerst zelf op het oog had afgelezen: van de 401 duidelijke banden vond het programma er eerst 338 en in een proef met deze regel 356, met 3 valse banden meer (176 en 179). Op echte resultaten (127 eiwitgels) kwamen er ongeveer 104 banden bij, waarvan ongeveer een kwart geen echte band is, zoals een stukje front of de rand van de gel. Kijk lage banden dus na. Ook hersteld: gave RNA kon afgebroken worden genoemd doordat een brede 28S-band te smal werd gemeten.
- Drie herstelde fouten (versie 1.15.25): een sterke band boven in een korrelige agarosegel werd voor de rij slotjes aangezien en verdween; een geplakte lijst met alleen monsternamen schoof na een ladder een laan op, nu slaat hij de ladders over; en met twee soorten ladders bleef de tweede zonder maten nadat je de vraag over de eerste had beantwoord. Op 635 openbare foto's veranderden 5 foto's: 10 banden erbij, geen enkele weg.
- Korrel is geen band (versie 1.15.26): in een eiwitgel of blot met maar één rij banden onderin telde de korrel als band. Op een nagemaakte gel zakte dat van 41 tot 52 naar 1 band per laan; op 635 openbare foto's verdwenen 95 banden op 3 foto's, op de twee die zijn nagekeken was dat korrel. In de Nederlandse tabel met gemiddelden staat nu overal een komma.
- Banden in monsterlanen (versie 1.15.27): zwakke losse banden tellen in een eiwitgel mee, een heel dikke band in een agarosegel krijgt ook een streepje, en korrel in een donkere DNA-foto, lijnen en kaders niet meer. Een buitenste eiwitlaan met veel banden werd soms voor een liniaal aangezien en bleef dan leeg; dat is hersteld.
- Meer rijen en lanen naast het kader (versie 1.15.28): staat dezelfde ladder twee keer onder elkaar in één laan, dan splitst het programma de gel in twee rijen, ook als de putjes niet te zien zijn. Gaat de rij lanen naast het kader op dezelfde afstand verder, met banden zoals in de gevonden lanen, zonder gelrand ertussen en zonder duidelijke rij putjes, dan wordt het kader breder (alleen lichte banden). Op 96 openbare agarosefoto's van andere labs (twee lezers) gingen de foto's met alle lanen goed van 57 naar 62, waarvan met meer rijen van 5 naar 8 van de 22. Op de helft die niet gebruikt is om de regels te maken ging het van 30 naar 31 van de 48. Verder telt de onderrand van de gel niet meer als band, en lossen de ladders die je hebt aangevinkt vaker zelf de vraag op welke ladder het is.
- Eiwitgroottes en tweede ladder (versie 1.15.29): groottes in een SDS-PAGE-gel volgen tussen twee ladderbanden de loopcurve voor eiwit (zie boven). Gemeten met één merk ladder, niet met monsters van bekende grootte. In een DNA-gel wijst het programma een laan met dezelfde banden op dezelfde hoogte als de ladder ook als ladder aan: op 683 openbare foto's gebeurde dat vijf keer, alle vijf terecht.
- Twee rijen putjes vanzelf splitsen (versie 1.15.30): het programma vroeg vaak nog of er twee rijen waren terwijl het de tweede rij al zag. Nu splitst het zelf als die rij op zichzelf duidelijk is, ongeveer halverwege de gel ligt en op twee manieren op dezelfde plek wordt gezien. Op 731 openbare foto's werd geen enkele gel met één rij hierdoor gesplitst. Met één klik is het weer één rij.
- Laan te veel en zwakke losse banden (versie 1.15.31): heeft een rij één putje meer dan een gewone kam (8, 15 of 20), lijkt dat laatste putje er nauwelijks op en zit er geen duidelijke band onder, dan vervalt die laan. In een DNA-gel krijgt een zwakke band die in maar één laan staat nu ook een markering, als hij minstens vijftien keer zo sterk is als de ruis. Getest op echte labresultaten: bij 8 van 497 agarosegels verdween de laan te veel, steeds terecht. Van 120 bekeken nieuwe markeringen waren er 87 echt, 21 niet en 12 twijfelachtig: controleer een zwakke losse band dus zelf.
- Tweede ladder in een kromme gel (versie 1.15.32): liggen de banden van een tweede ladder allemaal ongeveer even ver hoger of lager dan die van de bekende ladder, dan herkent het programma hem nu ook, alleen met de ladders die je zelf hebt aangevinkt. Ontbreekt daarin een van de grote banden, dan blijven de maten boven de dikste band leeg. Ook telt na het bijsnijden de rij putjes opnieuw mee als die precies een hele kam toont. Getest op echte labresultaten: 4 ladderlanen erbij in 497 agarosegels, geen verkeerde naam.
- Chromium. Firefox, Safari, aanraakschermen en foto's van een telefoon zijn niet getest. Het lezen van .scn is getest met vijf bestanden: de pixels zijn gelijk aan die van de TIFF uit Image Lab.

## Het netwerk dat de slots zoekt

`wells.js` bevat een klein neuraal netwerk met 4.121 getallen. Het kijkt naar een verkleinde grijze foto van de gel en geeft aan waar slots zitten. Daarna zoekt het programma de rij met gelijke afstanden die daar het best bij past. Is die rij niet duidelijk genoeg, dan zoekt het de lanen op de oude manier, aan de hand van de banden. Bij SDS-PAGE is dat meestal zo. Dan kijkt ook een tweede netwerk van dezelfde grootte. Dat is geoefend op de gels zoals ze op de foto staan, zonder de kleuren om te keren. Zijn de banden ook onduidelijk, dan gebruikt het programma de rij van dat tweede netwerk. Lijken de lanen op geen van beide rijen, dan meldt het programma dat het aantal onzeker is.

Beide netwerken zijn getraind op 186 nagekeken gels uit een practicumlab: 119 agarosegels en 67 SDS-PAGE-gels. Claude heeft de slots op die foto's aangewezen, niet een analist. De foto's staan niet in dit programma en zijn niet openbaar. Het netwerk draait op je eigen computer en leert niets van jouw foto's.

Een derde netwerk van dezelfde grootte (versie 1.14.4) zoekt geen slots maar de lanen zelf, en alleen in gels met donkere banden waarvan de lanen onzeker zijn. Het is getraind op 98 SDS-PAGE-gels uit de open brongegevens van eLife, niet op labfoto's. Ook daar heeft Claude de lanen aangewezen, niet een analist. Een vierde (versie 1.14.5) is getraind op 127 openbare gels, in het kader en in de hele foto, en zoekt alleen lanen die buiten het kader liggen. Een vijfde (versie 1.15.2), met 12 in plaats van 8 kanalen per laag, is getraind op 223 openbare gels en zoekt de lanen in de hele foto.

`order.js` bevat een netwerk met 22.635 getallen (versie 1.15.16). Het zoekt geen slots of lanen, maar vergelijkt de helderheid langs een ladderlaan met NEB 100 bp en NEB 1 kb. Het is eerst geoefend op berekende lanen en daarna op gels uit hetzelfde practicumlab. Claude heeft de ladders op die foto's benoemd, niet een analist. Het bepaalt welke ladder vooraan staat als het programma het vraagt, en merkt een laan als er nog geen ladder is gevonden. De naam kies jij altijd zelf.

## Internet en updates

Je bestanden blijven op je eigen computer. Zodra je een bestand opent, blokkeert de browser elke verbinding. Het programma kijkt hoogstens één keer per dag bij GitHub of er een nieuwe versie is; uitzetten kan bij *Uitleg*. Met *Bijwerken* vervangt het zichzelf in Chrome en Edge. In andere browsers download je zo het nieuwe bestand.

## Voor ontwikkelaars

Geschreven in JavaScript, zodat het zonder installatie in de browser werkt. Er zijn geen dependencies. `calc.js` bevat het rekenwerk, `wells.js` zoekt de slots, `order.js` zet bij twijfel de waarschijnlijkste DNA-ladder vooraan, `figure.js` tekent het figuur, `ladders.js` bevat de ladders, `tiff.js` leest en schrijft TIFF, `scn.js` leest .scn-bestanden, `extras.js` rekent en tekent de ijklijn en de bijlage, `more.js` is het scherm daarvan, `handy.js` regelt kiezen, zoomen, sneltoetsen en meer lanen tegelijk, `finish.js` regelt de afwerking van het figuur en het opslaan, `read.js` rekent aan groottes, sequenties en vergelijkingen, `study.js` is het scherm daarvan, `sources.js` leest .1sc, PNG met 16 bit en foto's in andere bestanden, `photos.js` is het scherm daarvan, `learn.js` tekent de oefengels en `lessons.js` is het scherm om te leren, `office.js` schrijft Word en PowerPoint, `bench.js` rekent aan vaste tests, reeksen, volumes en de controles, `assays.js` en `guard.js` zijn de schermen daarvan, `pack.js` schrijft Excel, .eln en de dia in stappen, `shelf.js` regelt opslaan, zoeken en monsterlijsten, `table.js` is het scherm voor foto, lanen en figuur en het zoeken van gereedschap, `words.js` en `terms.js` hebben de teksten bij die onderdelen, `app.js` is de interface, `text.js` bevat de teksten en `example.js` tekent het voorbeeld. De bestanden die met `kit` beginnen komen uit [tool-starter](https://github.com/svgbml/tool-starter).

```
node --test        # tests
node build.js      # maakt dist/Gel-Photo-Editor.html
node look.js       # schermafbeeldingen in beide talen (heeft Playwright nodig)
node look-gel.js   # werkt het programma door in een echte browser (heeft Playwright nodig)
node look-guide.js # hetzelfde voor de weg van foto tot figuur: nakijken, invullen, opslaan
node look-table.js # hetzelfde voor de uitsnede, twee rijen, veel lanen, gereedschap zoeken en alle venstermaten
node look-handy.js # hetzelfde voor kiezen, verslepen, zoomen en sneltoetsen
node look-finish.js # hetzelfde voor stijlen, stroken, tekens, Word, PowerPoint en PDF
node look-study.js  # hetzelfde voor soorten gels, groottes, sequenties en vergelijken
node look-photos.js # hetzelfde voor documenten, belichtingen, camera, mappen en schema's
node look-lessons.js # hetzelfde voor de rondleiding, voorbeelden en oefenen
node look-assays.js # hetzelfde voor vaste tests, reeksen, controles, Excel, .eln, zoeken en nabootsen
node look-extras.js # hetzelfde voor rijen, verwachte groottes, ijklijn en bijlage
node look-flow.js # hetzelfde voor fouten die bij gewoon gebruik zijn gevonden
```

Nieuwe versie uitbrengen: verhoog `version` in `tool.js`, schrijf in `release-notes.md` wat er nieuw is en start bij *Actions* de workflow *Release*.
