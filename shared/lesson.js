/* Tiny page helper. It does NOT implement any table logic - it just keeps a
   crash in your pane from taking the Tabulator reference pane down with it. */
(function (global) {
  function mine(fn) {
    try {
      if (typeof global.MyTable !== "function") {
        throw new Error("window.MyTable is not defined yet - write it in src/mytable.js");
      }
      return fn();
    } catch (err) {
      const pane = document.querySelector("#mine");
      if (pane) {
        pane.innerHTML = "";
        const box = document.createElement("pre");
        box.className = "lesson-error";
        box.textContent = err && err.stack ? err.stack : String(err);
        pane.appendChild(box);
      }
      console.error(err);
      return null;
    }
  }
  global.mine = mine;
})(window);
