# Croqui.

[Português](README.md) · English · [Español](README.es.md)

A 3D home-office planner for the web. You enter the room measurements, place the door, window, and furniture, compare two layouts, and see what fits before you buy.

This repository is the open version of Croqui.: the full planner, with no hosted deployment, no affiliate links, no sales, no user accounts, no AI, and no server. Everything runs on your computer, and the code is free to study and change (see [License](#license)).

The name is "Croqui.", with the final period: that is how it appears in the title, the brand, and the footer. In the middle of a sentence it appears without the period ("Croqui warns…"). The internal name `cabe`, which appears in the browser keys, is from the start of the project and stays on purpose.

## Run

You need Node 22 or newer.

```bash
npm install
npm run dev
```

It opens at http://localhost:5173. To try it on a phone, use the network address shown in the terminal.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm test` | Tests for the rules (fit, door, prices, stores) |
| `npm run build` | Checks types and builds the site into `dist/` |
| `npm run preview` | Opens the site built in `dist/` |

On GitHub, CI (`.github/workflows/ci.yml`) tests and builds every branch and every pull request.

The output in `dist/` is a static site, with no server. This repository does not include a deployment.

## Where things live

- `src/model/`: measurements, fit rules, catalog, prices, and stores. Everything is in centimeters. The piece list is in `src/model/pieces.ts`; `src/model/catalog.ts` looks pieces up and resizes them.
- `src/scene/`: the 3D scene in Three.js, with furniture, materials, camera, and gestures. The 3D models are in `src/scene/furniture/`; the textures, in `src/scene/textures/`.
- `src/ui/`: panels and screens in Preact.
- `src/app/`: project state (`store.ts`), saved projects, summary, and augmented-reality tape measure.
- `src/pdf/`: assembly sheet, quote request, and PDF spec sheets.
- `tests/`: tests for the rules.

## Assembly sheet

The "Folha de montagem" button, in the summary, generates an A4 PDF with the plan to scale, the distance from each piece to the four walls, the shopping list, the walls seen from the front, and the spec sheet for each planned piece of furniture, for every layout that has furniture. The plan and tables are in `src/pdf/`, with the calculations in `src/model/assembly.ts`. The wall views are in `src/pdf/elevation.ts`, with the calculations in `src/model/elevation.ts`.

The sheet opens with a cover: the 3D image of the first layout that has furniture, what the project asks of each trade (purchase and assembly, electrical installation, cabinetry) with the page of each part, the room measurements, and lines for handwritten notes. The cover is drawn last, once the page of each part is known, and is moved to the front of the file.

A wall gets a page only if it has a door, a window, an installation point, or a piece with its back to that wall. Ceiling, door, and window heights are entered in Espaço. Until you change them, the values in `HEIGHTS`, in `src/model/rules.ts`, apply, and the PDF says they are reference values.

The sheet is generated in the browser and has no cost and no lock.

## Quote request for the cabinetmaker

When the open layout has planned furniture, the Summary shows "Pedir orçamento". You write name, contact, neighborhood, deadline, and notes, all optional and stored only in the browser. The result is a PDF (`src/pdf/quote.ts`) with a letter in front (who is asking, what they are asking for, the room, and a space for the cabinetmaker to answer with price, deadline, and validity), the plan, the walls that receive the planned pieces, and the spec sheet for each one. Croqui's price estimate is included only if you check that option.

On a phone, the PDF and the message go together through the system share sheet, and you choose WhatsApp or email. On a computer the PDF is downloaded, and the screen offers to open WhatsApp or an email with the message ready, so you can attach the file. Croqui does not send anything.

## Measure the room with the phone

In Espaço, "Medir passo a passo, com a trena" opens a sequence to do standing in the room: the front wall, the right wall, the ceiling, the door, and the window. Each step highlights on the drawing what to measure. You stand with your back to the door, which goes on the front wall of the model. Door and window are measured from the left corner as you face the wall, the same rule as the points table on the sheet. The calculation is in `src/model/measure.ts`.

Where the browser has augmented reality (WebXR `immersive-ar` with `hit-test`, currently Chrome on Android), each field gets a camera button: you tap the two ends and the distance goes into the field (`src/app/ar-ruler.ts`). On iPhone the button does not appear. This tape measure has not yet been tested on a device.

## My projects

Each person can have more than one project. The open one is saved as usual; the others are stored in `src/app/library.ts`, in this browser. Starting a new project or opening a saved one stores the open project, unless it is only the sample or the empty room.

Up to 20 fit (`MAX_PROJECTS`, in `src/app/library.ts`): the open project counts as one.

## Planned furniture

The `planejado` and `planejado-aereo` pieces are built from modules: doors, drawers, open, or a free bay. The modules live in `item.plan`, and the sum of the widths is the width of the piece. All the calculation is in `src/model/planned.ts`, in millimeters: it feeds the 3D view, collisions, the estimate, and the cabinetmaker spec sheet (`src/pdf/planned.ts`).

The cabinetmaker spec sheet appears on the assembly sheet and in the quote request. The values in `RATE` and `UNIT` are an initial guess and need to be checked with cabinetmakers.

## Furniture sizes

Each piece accepts its own size: select the furniture and tap the measurements. The limits are in `range`, in the catalog. A changed size has its own price on the list and starts with the price of the original piece.

## Wall pieces

Pictures and air conditioners have `wall` in the catalog: the suggested height from the floor to the base. They stay attached to a wall, and dragging changes both place and height. Croqui warns when one of them sits on the window, in the door swing, or hits a tall piece of furniture. In 3D, they disappear when their wall is folded away and reappear when you rotate the view.

## Ready-made templates

"Começar projeto novo" opens the choice between a blank room and the templates in `src/model/templates.ts`. Each template states the room and the list of pieces in order; Croqui places them one by one with the same suggested spot used when you add a piece of furniture. The tests check that no template starts with a conflict.

## Outlets, switches, network, and light

The Elétrica category includes an outlet, a switch, a network point, and a ceiling light point. They have `point` in the catalog: they do not enter the shopping list or the total, and they do not collide with furniture, only with each other. Each one gets its own code (T1, I1, R1, L1), counted from the back wall, which appears on the plan, on the wall views, and in the "Pontos da instalação" table on the sheet.

On the wall, the position runs from the left corner as you face the wall to the center of the box, and the height runs from the floor to the center, as an electrician marks it. The light point sits flush with the ceiling height entered in Espaço.

After you mark the first point, Croqui warns when a desk has no outlet within 120 cm, when the air conditioner has no nearby high outlet, and when an outlet sits behind a cabinet or bookcase. The limits are in `REACH`, in `src/model/rules.ts`.

## Register store products

Products and links live in `src/model/stores.ts`, with an example at the top of the file. The first offer for each piece sets the estimate price. With no registered offer, the button opens a size search on Amazon, with no affiliate code at all: change the address in `SEARCH`, or set it to `null` to hide the search.

After editing, run `npm test`: the tests flag an invalid link, price, date, or size. Prices do not update on their own.

The catalog prices in `src/model/pieces.ts` are illustrative.

## Contributing

Before opening a pull request, run `npm test` and `npm run build`. Rules and geometry live in `src/model/`, with no UI and no 3D, and with tests in `tests/`. Model measurements are in centimeters. Screen text lives in `src/i18n/` (Portuguese, English, and Spanish), short, and without jargon. People switch language on the intro screen and in the project menu.

## License

[GNU AGPL, version 3 or later](LICENSE). You may use, study, and change the code. The condition is that anyone who publishes a modified version, even only as a site that other people use, must also offer its source code, under the same license (AGPL section 13).

The name and the drawing of the "Croqui." brand are not included with the code license.
