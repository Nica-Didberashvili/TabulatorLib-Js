/* Shared sample datasets. Loaded as a plain <script>, exposes window.DATA. */
(function (global) {
  const FIRST = ["Oli", "Mary", "Christine", "Brendon", "Margret", "Nino", "Luka", "Ana", "Data", "Sopho"];
  const LAST = ["Bob", "May", "Lobowski", "Philips", "Marmajuke", "Beridze", "Kapanadze", "Tsereteli"];
  const CARS = [true, false];
  const RATINGS = [1, 2, 3, 4, 5];
  const COLORS = ["red", "green", "blue", "orange", "purple"];

  // deterministic pseudo-random so both tables always get identical data
  let seed = 42;
  function rnd() {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  }
  function pick(arr) {
    return arr[Math.floor(rnd() * arr.length)];
  }

  function generate(count) {
    seed = 42;
    const rows = [];
    for (let i = 1; i <= count; i++) {
      rows.push({
        id: i,
        name: pick(FIRST) + " " + pick(LAST),
        age: 18 + Math.floor(rnd() * 50),
        color: pick(COLORS),
        dob: `${1 + Math.floor(rnd() * 28)}/${1 + Math.floor(rnd() * 12)}/${1970 + Math.floor(rnd() * 35)}`,
        rating: pick(RATINGS),
        passed: pick(CARS),
        progress: Math.floor(rnd() * 101),
        salary: 20000 + Math.floor(rnd() * 90000),
      });
    }
    return rows;
  }

  global.DATA = {
    generate,
    small: generate(8),
    medium: generate(120),
    large: generate(10000),
  };
})(window);
