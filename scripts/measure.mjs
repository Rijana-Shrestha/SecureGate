// node scripts/measure.mjs https://your-site   (server response times, not browser load)
const base = process.argv[2] ?? "http://localhost:3000";
for (const path of ["/", "/register", "/login", "/api/captcha"]) {
  const times = []; const codes = new Set();
  for (let i = 0; i < 10; i++) {
    const start = performance.now();
    const res = await fetch(base + path); await res.arrayBuffer();
    codes.add(res.status); times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  console.log(`${path}  median ${((times[4] + times[5]) / 2).toFixed(0)} ms  max ${times[9].toFixed(0)} ms  status ${[...codes]}`);
}
