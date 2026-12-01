# MyTable lab

Build a Tabulator-style table library from scratch, with the finished product sitting
right next to yours for comparison.

Every lesson page is split horizontally into two panes:

```
┌──────────────────────────────────────────┐
│ YOURS   · new MyTable("#mine", config)   │  ← empty until you build it
├──────────────────────────────────────────┤
│ REFERENCE · new Tabulator("#theirs", cfg)│  ← what you are aiming for
└──────────────────────────────────────────┘
```

Both constructors receive **the same `config` object**, defined once in the page's
`<script>`. Read the config, look at what Tabulator does with it, make yours do the same.

## Layout

```
index.html               lesson menu
src/mytable.js           YOUR library (empty - must expose window.MyTable)
src/mytable.css          YOUR styles (empty)
shared/data.js           deterministic sample data: DATA.small / .medium / .large (10k)
shared/lesson.css        page chrome + the split layout
shared/lesson.js         mine() - catches errors in your pane so Tabulator still renders
lessons/01-render/       columns + rows on screen
lessons/02-formatters/   formatters, widths, alignment
lessons/03-sorting/      click-to-sort, sorter types
lessons/04-filtering/    header filters + setFilter API
lessons/05-editing/      cell editors
lessons/06-events/       selection, event bus, addRow/deleteRow
lessons/07-pagination/   page slicing + footer controls
lessons/08-virtual-dom/  10 000 rows, render only what is visible
```

## Running it

Open `index.html` directly, or serve the folder (Tabulator loads from unpkg, so you
need to be online the first time):

```
npx serve .
```

## The contract your library must satisfy

```js
const t = new MyTable("#mine", config);
```

Config keys used across the lessons — `data`, `columns`, `layout`, `height`,
`placeholder`, `initialSort`, `pagination`, `paginationSize`, `paginationCounter`,
`selectableRows`, `index`, `renderVertical`, `rowHeight`; per column — `title`,
`field`, `width`, `widthGrow`, `hozAlign`, `headerSort`, `sorter`, `formatter`,
`formatterParams`, `editor`, `editorParams`, `headerFilter`, `headerFilterFunc`,
`headerFilterParams`.

Methods the lesson buttons call (04 and 06): `setFilter(field, type, value)`,
`clearFilter()`, `addRow(row, top)`, `deleteRow(index)`, `getSelectedData()`.

## Rules

1. Never touch the Tabulator pane. It is the answer key.
2. Never change the shared `config` to make your side easier — match it instead.
3. Don't read Tabulator's source until you've made your own attempt; diff behaviour in
   the browser first.
