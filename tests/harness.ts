/** Minimal test runner shared by the MICRION test files (the original engine.test.ts keeps its own). */
type TestFn = () => Promise<void> | void;
const tests: [string, TestFn][] = [];
export const test = (name: string, fn: TestFn) => tests.push([name, fn]);

export async function run(suite: string) {
  console.log(suite);
  let failed = 0;
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log(`  ok   ${name}`);
    } catch (error) {
      failed += 1;
      console.log(`  FAIL ${name}\n       ${(error as Error).message}`);
    }
  }
  process.exit(failed ? 1 : 0);
}

let seed = 11;
export const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
export const randomSeq = (n: number) => Array.from({ length: n }, () => "ACGT"[Math.floor(rnd() * 4)]).join("");
