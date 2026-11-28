# Conceptvoorstel: leerlijn voor werkwoordstijden

> **Status:** de didactische **sortering in Instellingen is doorgevoerd** (`stage` + `mastery` en `byLearningOrder()`). De bronvolgorde `TENSES`/`sort_order`, de zichtbare `level`-badge, `STANDARD_TENSE_IDS` en de PRO-gate blijven ongewijzigd. De gestage sets en de open beslissingen in §7 zijn nog niet geïmplementeerd.

## 1. Uitgangspunten

De opbouw hieronder is aangeleverd als didactische mening, niet als officiële CEFR-voorschriften. Het Instituto Cervantes werkt met het *Plan Curricular*; de exacte introductie en verdieping per grammaticapunt verschilt per methode.

De drie hoofdlijnen:

1. **Eerst communiceren over het heden.**
2. **Daarna spreken over verleden en toekomst.**
3. **Vervolgens nuanceren, veronderstellen, wensen, adviseren en hypothesen beschrijven.**

De belangrijkste kanttekening, en tegelijk de kern van dit voorstel:

> Een tijd kan op A2 al geïntroduceerd worden, maar pas op B1 of B2 echt goed worden beheerst.

Onze huidige `level`-badge mengt die twee dingen. Daarom stelt dit voorstel **twee aparte velden** voor: `stage` (wanneer de vorm als herkenbaar onderdeel wordt aangeboden) en `mastery` (wanneer beheersing verwacht wordt).

## 2. Vier nuanceringen op de aangeleverde opbouw

1. **Perfecto vóór indefinido is geen universele volgorde.** In Spanje is `he hablado` vroeg A2 logisch (*hoy, esta mañana*); in Latijns-Amerika en veel internationale methodes komt `hablé` eerst of krijgen ze samen A2. Introduceer ze als contrastpaar met een dialectnotitie.
2. **Imperativo irregular hoort bij de imperativo, niet na de subjuntivo.** `haz, di, ven, sal` zijn basiscommunicatie. De A1-kern bevat al zulke chunks (`ven`, `haz`, `ten`); als losse vervoegingsvorm blijft de imperativo A2.
3. **`estar + gerundio`, `ir a + infinitivo` en `tener que + infinitivo` zijn chunks, geen tijden.** Ze mogen op A1 als vaste frase voorkomen, zonder ze al als volwaardige tijd te toetsen. Precies het onderscheid tussen introductie en beheersing.
4. **`Futuro perfecto de subjuntivo` is herkenning op C2, geen productiedoel op B2.** De vorm bestaat, maar is in modern dagelijks Spaans zeldzaam en vooral formeel/juridisch. Evenzo: het academische begrip *aspecto verbal* hoort niet pas op de universiteit thuis — de A2-driedeling perfecto/indefinido/imperfecto is er al een praktische introductie van.

## 3. Datamodel (toegepast voor sortering)

```ts
interface Tense {
  id: number;
  mood: 'indicativo' | 'subjuntivo' | 'imperativo' | 'gerundio';
  name_es: string;
  name_nl: string;
  sort_order: number;      // catalogus/tabellen — ongewijzigd
  level: CefrLevel;        // huidige badge — voorlopig ongewijzigd
  register: TenseRegister;
  is_pro_only: boolean;    // harde PRO-gate — ongewijzigd
  stage?: TenseLevel;      // introductie-/aanbiedingsfase (optioneel voor legacy)
  mastery?: TenseLevel;    // verwachte beheersing (optioneel voor legacy)
}

const CEFR_ORDER = TENSE_LEVELS; // ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

function byLearningOrder(a: Tense, b: Tense): number {
  return (
    CEFR_ORDER.indexOf(a.stage) - CEFR_ORDER.indexOf(b.stage) ||
    CEFR_ORDER.indexOf(a.mastery) - CEFR_ORDER.indexOf(b.mastery) ||
    a.sort_order - b.sort_order
  );
}
```

`renderSettings()` sorteert nu een **kopie** van de gefilterde tijden met `byLearningOrder` (stage → mastery → `sort_order` → id). `lookup.ts` blijft `sort_order` gebruiken. Omdat dit alleen statische contentmetadata is, is er geen `UserSettings`-veld en geen `STORAGE_VERSION`-bump nodig.

Auditregels die eraan gekoppeld zijn:

- `stage` en `mastery` zijn geldige CEFR-waarden en aanwezig voor alle 34 tijden.
- `stage <= mastery`: een tijd kan niet later geïntroduceerd dan beheerst worden.
- `sort_order` en `id` blijven exact behouden; geen enkele CSV of kaart-ref verandert.

## 4. Volledige mapping van de huidige 34 tijden

`Huidig` is de huidige badge + PRO-status. `stage`/`mastery` zijn het voorstel.

| id | Tijd | Huidig | stage | mastery | Nota |
|---:|---|---|---|---|---|
| 1 | Presente | A1 | A1 | A1 | Basis van A1; drie regelmatige groepen + kernonregelmatigen. |
| 2 | Pretérito indefinido | A2 | A2 | B1 | Contrast met 9; dialectnotitie (Spanje vs. Latijns-Amerika). |
| 3 | Pretérito imperfecto | A2 | A2 | B2 | Contrast met 2: gewoonte/beschrijving vs. afgerond. Praktische introductie van aspect. |
| 4 | Futuro simple | A2 | B1 | B2 | Voorgesteld als B1, niet A2. Koppelen aan 5. |
| 5 | Condicional simple | B1 | B1 | B2 | Samen met 4: conditionaliteit/hypothese in eenvoudige vorm. |
| 6 | Presente de subjuntivo | B1 | B1 | B2 | Wensen, emoties, twijfel: `espero que hables`. |
| 7 | Pretérito imperfecto de subjuntivo (-ra) | B1, PRO | B2 | C1 | `-ra` vóór `-se`; PRO-gate blijft vooralsnog staan. |
| 8 | Imperativo afirmativo | A1 | A2 | A2 | Op A1 als chunk (`ven`, `haz`); als vervoegingsvorm A2. |
| 9 | Pretérito perfecto | A2 | A2 | B1 | Relatie met het heden; naast/tegenover 2. |
| 10 | Pretérito pluscuamperfecto | B1 | B1 | B2 | Na 2/3/9; verleden vóór verleden. |
| 11 | Futuro perfecto | B1 | B2 | B2 | Samengestelde toekomst. |
| 12 | Condicional perfecto | B2 | B2 | C1 | Samengestelde conditionalis. |
| 13 | Presente perfecto de subjuntivo | B2 | B2 | B2 | Voltooid subjuntivo. |
| 14 | Pretérito pluscuamperfecto (-ra) | B2, PRO | B2 | C1 | Bij 7; PRO-gate blijft. |
| 15 | Imperativo negativo | A2 | A2 | A2 | `no hables`; naast 8. |
| 16 | Futuro de subjuntivo | C2, PRO, literair | C2 | C2 | Herkenning, vooral juridisch/formeel. |
| 17 | Pretérito imperfecto de subjuntivo (-se) | C1, PRO, literair | C1 | C2 | Naast 7, maar literair; herkenning vóór productie. |
| 18 | Pretérito pluscuamperfecto (-se) | C2, PRO, literair | C1 | C2 | Herkenning; naast 14. |
| 19 | Presente progresivo | A2 | A1 | A2 | `estar + gerundio` als chunk op A1, vorm op A2. |
| 20 | Pretérito imperfecto progresivo | B1 | B1 | B2 | Verlengde/Progressieve beschrijving. |
| 21 | Futuro progresivo | B2, PRO, formeel | B2 | C1 | Formeel register. |
| 22 | Condicional progresivo | B2, PRO, formeel | B2 | C1 | Formeel register. |
| 23 | Presente progresivo (subjuntivo) | C1, PRO, formeel | C1 | C2 | Zeer beperkt gebruik. |
| 24 | Pretérito imperfecto progresivo (-ra) | C1, PRO, formeel | C1 | C2 | Zeer beperkt gebruik. |
| 25 | Pretérito anterior | C2, PRO, literair | C2 | C2 | Herkenning in literaire teksten. |
| 26 | Futuro perfecto progresivo | C1, PRO, formeel | C1 | C2 | Herkenning/productie in formeel taalgebruik. |
| 27 | Gerundio | B1 | A2 | B1 | Onderdeel van 19; losse vorm pas bewust toetsen. |
| 28 | Afirmativo con pronombre | A2 | A2 | B1 | `háblame`; praktische imperatief. |
| 29 | Negativo con pronombre | A2 | A2 | B1 | `no me hables`. |
| 30 | Futuro perfecto de subjuntivo | C2, PRO, literair | C2 | C2 | **Niet B2**: herkenning, juridisch/formeel. |
| 31 | Condicional perfecto progresivo | C1, PRO, formeel | C1 | C2 | Zeer beperkt gebruik. |
| 32 | Pretérito imperfecto progresivo (-se) | C2, PRO, literair | C1 | C2 | Herkenning; naast 24. |
| 33 | Pretérito pluscuamperfecto progresivo (-se) | C2, PRO, literair | C1 | C2 | Herkenning; naast 18. |
| 34 | Futuro próximo | A2 | A1 | A2 | `ir a + infinitief` als chunk op A1. |

## 5. Voorgestelde sets (ter discussie)

De huidige `STANDARD_TENSE_IDS` = `[1, 2, 3, 4, 5, 6, 8, 9, 34]` (9 tijden). Met `stage` wordt één set onnatuurlijk; drie gestage sets passen beter bij de opbouw:

| Set | Tijden | Aantal |
|---|---|---:|
| Start A1 | 1, 19, 34 | 3 |
| Kern A1–A2 | 1, 2, 3, 8, 9, 15, 19, 27, 28, 29, 34 | 11 |
| Kern A1–B1 | boven + 4, 5, 6, 10, 20 | 16 |

Dit zijn **geen** wijzigingen aan `DEFAULT_SETTINGS`. Als dit ooit wordt doorgevoerd, moet besloten worden of bestaande gebruikers hun keuze houden (zoals bij de huidige preset het geval is) en of de knoppen in Instellingen worden uitgebreid. Er komt geen nieuwe topbar-knop bij.

## 6. Wat dit niet oplost

- Conjugato oefent **vormen**, geen communicatie. De doelen “gesprekken voeren” en “hypothetische situaties beschrijven” vragen zinsframes/cloze-oefeningen; de tijdenvolgorde stuurt nu alleen de checkboxlijst en de SRS-mix, niet een leerpad.
- Periphrases (`tener que`, `seguir hablando`), indirecte rede, passief en `se`-constructies zijn geen `Tense`-records. Die horen bij de frame-catalogus of bij nieuwe oefentypes, niet bij een extra kolom in `TENSES`.
- De PRO-gate is een productbeslissing, geen CEFR-beslissing. Zo is id 7 nu B1 maar PRO-only, terwijl de leerlijn `-ra` op B2 plaatst. Dit voorstel laat die gate bewust met rust.

## 7. Open beslissingen

1. `level` behouden als zichtbare badge en `stage`/`mastery` alleen intern gebruiken, of de badge zelf op `mastery` zetten?
2. Drie gestage sets toevoegen, of de huidige 9-tijden-preset laten zoals hij is?
3. `-ra`/`-se` en de formele progresieven ontgrendelen zoals nu (PRO), of aan de leerlijn koppelen?
4. Willen we een zichtbare “aanbevolen volgorde” in Instellingen, of alleen sorteren?

Zolang deze vragen open staan, blijft de productwijziging beperkt tot de sortering in Instellingen; de overige onderdelen van dit voorstel worden niet doorgevoerd.
