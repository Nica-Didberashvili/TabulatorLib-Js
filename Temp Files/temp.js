// 09-01

(async () => {
  const T = (name, cond, extra) => console.log((cond ? "PASS " : "FAIL ") + name, cond ? "" : (extra ?? ""));
  const domRows = () => myTable.tbody.querySelectorAll(".table-row").length;
  const firstCell = () => myTable.tbody.querySelector(".table-row .table-cell")?.textContent;
  const firstRowData = () => myTable.tbody.querySelector(".table-row")?._rowData;
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  console.log("=== 9.01 PAGINATION ===");

  // A. Constructor and initial state
  T("A1 paginated flag", myTable.paginated === true);
  T("A2 virtual off", myTable.virtual === false);
  T("A3 pageSize 20", myTable.pageSize === 20);
  T("A4 starts on page 1", myTable.page === 1);
  T("A5 footer exists", myTable.footer !== null && document.body.contains(myTable.footer));
  T("A6 counter text", myTable.counterEl.textContent === "Showing 1-20 of 10000 rows", myTable.counterEl.textContent);
  T("A7 exactly 20 DOM rows", domRows() === 20, `got ${domRows()}`);
  T("A8 no internal scroll", myTable.scroll.scrollHeight <= myTable.scroll.clientHeight + 1);
  // FIXED: initialSort means sortedData[0] is the oldest, not id 1
  T("A9 first row matches sortedData[0]",
    String(firstRowData().id) === String(myTable.sortedData[0].id));

  // B. Page navigation
  myTable.setPage(2);
  T("B1 page 2 counter", myTable.counterEl.textContent === "Showing 21-40 of 10000 rows", myTable.counterEl.textContent);
  // FIXED: sortedData[20] is the first row of page 2 after the age-desc sort
  T("B2 first row matches sortedData[20]",
    String(firstRowData().id) === String(myTable.sortedData[20].id));
  T("B3 still 20 DOM rows", domRows() === 20);

  myTable.setPage(500);
  T("B4 last page counter", myTable.counterEl.textContent === "Showing 9981-10000 of 10000 rows", myTable.counterEl.textContent);
  T("B5 last page has 20 rows", domRows() === 20);
  T("B6 next disabled on last page", [...myTable.pagerEl.querySelectorAll("button")].at(-2).disabled === true);
  T("B7 last disabled on last page", [...myTable.pagerEl.querySelectorAll("button")].at(-1).disabled === true);

  // C. Clamping
  myTable.setPage(99999);
  T("C1 high clamp", myTable.page === 500, `page=${myTable.page}`);
  myTable.setPage(0);
  T("C2 low clamp", myTable.page === 1, `page=${myTable.page}`);
  myTable.setPage(-42);
  T("C3 negative clamp", myTable.page === 1, `page=${myTable.page}`);
  myTable.setPage("3");
  T("C4 string coerce", myTable.page === 3, `page=${myTable.page}`);

  // D. Button states
  myTable.setPage(1);
  let btns = [...myTable.pagerEl.querySelectorAll("button")];
  T("D1 First disabled at page 1", btns[0].disabled === true);
  T("D2 Prev disabled at page 1", btns[1].disabled === true);
  T("D3 Next enabled at page 1", btns.at(-2).disabled === false);
  T("D4 Last enabled at page 1", btns.at(-1).disabled === false);

  // E. Numbered window
  myTable.setPage(1);
  let nums = [...myTable.pagerEl.querySelectorAll("button")].slice(2, -2);
  T("E1 5 numbered buttons on page 1", nums.length === 5, `got ${nums.length}`);
  T("E2 first number is 1", nums[0].textContent === "1");
  T("E3 active button marked", nums[0].classList.contains("is-active"));

  myTable.setPage(250);
  nums = [...myTable.pagerEl.querySelectorAll("button")].slice(2, -2);
  T("E4 middle window centered", nums[2].textContent === "250", nums.map(b => b.textContent).join(","));
  T("E5 middle active", nums[2].classList.contains("is-active"));

  myTable.setPage(500);
  nums = [...myTable.pagerEl.querySelectorAll("button")].slice(2, -2);
  T("E6 last window shifted", nums[4].textContent === "500" && nums[0].textContent === "496", nums.map(b => b.textContent).join(","));

  // F. Sort resets page — FIXED: toggle a column that ISN'T the initial sort,
  // so the first click sets asc rather than clearing the existing desc sort.
  myTable.setPage(7);
  myTable._handleSort("name");
  T("F1 page resets after sort", myTable.page === 1);
  T("F2 sort applied", myTable.sortField === "name" && myTable.sortDir === "asc",
    `field=${myTable.sortField} dir=${myTable.sortDir}`);
  T("F3 render matches sortedData[0]",
    String(firstRowData().id) === String(myTable.sortedData[0].id));

  // G. Filter resets page
  myTable.setPage(7);
  myTable.setFilter("age", ">=", 30);
  T("G1 page resets after filter", myTable.page === 1);
  T("G2 all filtered rows age >= 30", myTable.sortedData.every(r => r.age >= 30));
  T("G3 counter matches filtered count", myTable.counterEl.textContent.includes(`${myTable.sortedData.length} rows`), myTable.counterEl.textContent);
  myTable.clearFilter();
  T("G4 clearFilter restores count", myTable.sortedData.length === config.data.length);

  // H. Add / delete
  myTable.setPage(3);
  const before = myTable.data.length;
  myTable.addRow({ id: "NEW-TEST", name: "Tester", age: 25, color: "blue", salary: 1, progress: 1, rating: 1, passed: true }, true);
  T("H1 page resets after add", myTable.page === 1);
  T("H2 new row is in the data", myTable.data.some(r => r.id === "NEW-TEST"));
  T("H3 count +1", myTable.data.length === before + 1);

  myTable.sortField = null; myTable.sortDir = null;
  myTable._refreshBody();
  myTable.addRow({ id: "NEW-PREPEND", name: "Prepend", age: 25, color: "blue", salary: 1, progress: 1, rating: 1, passed: true }, true);
  T("H4 prepend wins with no sort", firstRowData().id === "NEW-PREPEND");

  myTable.deleteRow("NEW-TEST");
  myTable.deleteRow("NEW-PREPEND");
  T("H5 count back", myTable.data.length === before);
  T("H6 both new rows gone", !myTable.data.some(r => r.id === "NEW-TEST" || r.id === "NEW-PREPEND"));

  // I. Edit persists across pages
  myTable.setPage(1);
  const nameCell = myTable.tbody.querySelector(".table-row .table-cell:nth-child(2)");
  const origName = firstRowData().name;
  nameCell.click();
  const ed = nameCell.querySelector(".cell-editor");
  ed.value = "PAGE_EDIT_TEST";
  ed.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  T("I1 edit committed", firstRowData().name === "PAGE_EDIT_TEST");
  myTable.setPage(2);
  myTable.setPage(1);
  T("I2 edit survives page change", firstRowData().name === "PAGE_EDIT_TEST");
  firstRowData().name = origName;
  myTable._renderBodyOnly();

  // J. Zero-result filter
  myTable.setFilter("name", "=", "ZZZ_NOMATCH");
  T("J1 zero rows in body", domRows() === 0);
  T("J2 counter says 0 of 0", myTable.counterEl.textContent === "Showing 0-0 of 0 rows", myTable.counterEl.textContent);
  T("J3 still one page", [...myTable.pagerEl.querySelectorAll("button")].filter(b => /^\d+$/.test(b.textContent)).length >= 1);
  T("J4 First disabled", [...myTable.pagerEl.querySelectorAll("button")][0].disabled === true);
  myTable.clearFilter();

  // K. Perf
  const t0 = performance.now();
  for (let i = 1; i <= 50; i++) myTable.setPage(i);
  const dt = performance.now() - t0;
  T("K1 50 page renders under 500ms", dt < 500, `${dt.toFixed(0)}ms`);

  console.log("=== 9.01 DONE ===");
})();

// 09-02

(async () => {
  const T = (name, cond, extra) => console.log((cond ? "PASS " : "FAIL ") + name, cond ? "" : (extra ?? ""));
  const domRows = () => myTable.tbody.querySelectorAll(".table-row").length;
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const settle = async () => { myTable._onScroll(); await sleep(50); };

  console.log("=== 9.02 VIRTUAL DOM ===");

  // A. Initial state
  T("A1 virtual flag", myTable.virtual === true);
  T("A2 paginated off", myTable.paginated === false);
  T("A3 rowHeight 30", myTable.rowHeight === 30);
  T("A4 buffer 10", myTable.buffer === 10);
  T("A5 spacer exists", myTable.spacer !== null);
  T("A6 viewport exists", myTable.viewport !== null);
  T("A7 spacer height", myTable.spacer.style.height === (10000 * 30) + "px", myTable.spacer.style.height);
  T("A8 DOM rows < 50", domRows() < 50, `got ${domRows()}`);
  T("A9 scrollTop is 0", myTable.scroll.scrollTop === 0);
  T("A10 first rendered index 0", myTable._firstRendered === 0);

  // B. Scroll to middle
  myTable.scroll.scrollTop = 150000;
  await settle();
  T("B1 first rendered ~4990", myTable._firstRendered >= 4980 && myTable._firstRendered <= 4990, `got ${myTable._firstRendered}`);
  T("B2 DOM rows still < 50", domRows() < 50, `got ${domRows()}`);
  const expectedTranslate = myTable._firstRendered * myTable.rowHeight;
  T("B3 translate matches first index", myTable.viewport.style.transform === `translateY(${expectedTranslate}px)`, myTable.viewport.style.transform);

  // C. Scroll to bottom — FIXED: compare against sortedData, not literal 10000
  myTable.scroll.scrollTop = myTable.scroll.scrollHeight;
  await settle();
  const last = myTable.viewport.querySelector(".table-row:last-child");
  T("C1 last row is sortedData last", last._rowData === myTable.sortedData[myTable.sortedData.length - 1]);
  T("C2 last row id matches sortedData last id", String(last._rowData.id) === String(myTable.sortedData[myTable.sortedData.length - 1].id));
  T("C3 DOM rows < 50", domRows() < 50);

  // D. Scroll back to top — FIXED: compare against sortedData[0], not literal 1
  myTable.scroll.scrollTop = 0;
  await settle();
  T("D1 first rendered index 0", myTable._firstRendered === 0);
  T("D2 first row matches sortedData first id", String(myTable.tbody.querySelector(".table-row")?._rowData.id) === String(myTable.sortedData[0].id));

  // E. Rapid scroll
  myTable.scroll.scrollTop = 0;
  await sleep(40);
  for (let i = 1; i <= 20; i++) myTable.scroll.scrollTop = i * 30000;
  await sleep(80);
  myTable._onScroll();
  await sleep(60);
  T("E1 DOM has rows after rapid scroll", domRows() > 0);
  T("E2 DOM rows < 60", domRows() < 60, `got ${domRows()}`);
  T("E3 no NaN in transform", !String(myTable.viewport.style.transform).includes("NaN"));

  // F. Sort resets scroll
  myTable.scroll.scrollTop = 150000;
  myTable._handleSort("age");
  T("F1 scroll reset to 0", myTable.scroll.scrollTop === 0);
  T("F2 first rendered index 0", myTable._firstRendered === 0);
  T("F3 sorted by age desc", myTable.sortedData[0].age >= myTable.sortedData[1].age);

  // G. Filter applies to full dataset
  myTable.scroll.scrollTop = 150000;
  myTable.setFilter("age", ">=", 40);
  await sleep(60);
  T("G1 filter applied to all 10000", myTable.sortedData.length < 10000 && myTable.sortedData.every(r => r.age >= 40));
  T("G2 scroll reset after filter", myTable.scroll.scrollTop === 0);
  T("G3 DOM rows < 50", domRows() < 50);
  myTable.clearFilter();
  await sleep(60);

  // H. Edit mid-window persists
  myTable.scroll.scrollTop = 30000;
  await settle();
  const row = myTable.tbody.querySelector(".table-row");
  const nameCell = row.children[1];
  const origName = row._rowData.name;
  nameCell.click();
  const ed = nameCell.querySelector(".cell-editor");
  ed.value = "VIRTUAL_EDIT";
  ed.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  T("H1 edit committed", row._rowData.name === "VIRTUAL_EDIT");

  myTable.scroll.scrollTop = 200000;
  await settle();
  myTable.scroll.scrollTop = 30000;
  await settle();
  const back = [...myTable.viewport.querySelectorAll(".table-row")].find(r => r._rowData.name === "VIRTUAL_EDIT");
  T("H2 edit survives scroll away+back", back !== undefined);
  const orig = myTable.data.find(r => r.name === "VIRTUAL_EDIT");
  if (orig) orig.name = origName;
  myTable._renderRows();

  // I. Selection survives scroll
  myTable.scroll.scrollTop = 0;
  await settle();
  const firstRow = myTable.tbody.querySelector(".table-row");
  firstRow.click();
  T("I1 row selected", firstRow.classList.contains("is-selected"));
  const selectedRow = firstRow._rowData;

  myTable.scroll.scrollTop = 200000;
  await settle();
  myTable.scroll.scrollTop = 0;
  await settle();
  const backRow = myTable.tbody.querySelector(".table-row");
  T("I2 selection survived scroll", backRow.classList.contains("is-selected"));
  T("I3 same row data", backRow._rowData === selectedRow);

  // J. Row height integrity
  myTable.scroll.scrollTop = 0;
  await settle();
  const rows = [...myTable.viewport.querySelectorAll(".table-row")];
  const heights = rows.map(r => r.offsetHeight);
  T("J1 all rows exactly 30px", heights.every(h => h === 30), `heights: ${[...new Set(heights)].join(",")}`);
  T("J2 window size 20-60", rows.length >= 20 && rows.length <= 60, `got ${rows.length}`);

  // K. Perf — FIXED: let the scroll event drive _onScroll so the guard can skip
  await new Promise(resolve => {
    const t0 = performance.now();
    let frames = 0;
    function step() {
      myTable.scroll.scrollTop = (myTable.scroll.scrollTop + 5000) % 300000;
      frames++;
      if (frames < 100) requestAnimationFrame(step);
      else {
        const dt = performance.now() - t0;
        T("K1 100 scroll frames under 2000ms", dt < 2000, `${dt.toFixed(0)}ms`);
        resolve();
      }
    }
    step();
  });

  console.log("=== 9.02 DONE ===");
})();