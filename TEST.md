# Test stage — PASS

build and tests passed

## npm ci

```
added 157 packages, and audited 158 packages in 3s

27 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities
npm notice
npm notice New major version of npm available! 10.9.8 -> 12.0.2
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.0.2
npm notice To update run: npm install -g npm@12.0.2
npm notice
```

## npm run build

```
> build
> tsc --noEmit && vite build

vite v7.3.6 building client environment for production...
transforming...
✓ 48 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                       0.39 kB │ gzip:   0.27 kB
dist/assets/sql-wasm-DfANybxk.wasm  658.41 kB │ gzip: 322.99 kB
dist/assets/index-C8jfFGha.css        4.02 kB │ gzip:   1.22 kB
dist/assets/index-GGlsEmoS.js       248.46 kB │ gzip:  80.18 kB
✓ built in 645ms
npm notice
npm notice New major version of npm available! 10.9.8 -> 12.0.2
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.0.2
npm notice To update run: npm install -g npm@12.0.2
npm notice
```

## npm test

```
> test
> vitest run


[1m[30m[46m RUN [49m[39m[22m [36mv4.1.11 [39m[90m/workspace[39m

 [32m✓[39m src/db/customerDatabase.test.ts [2m([22m[2m15 tests[22m[2m)[22m[32m 50[2mms[22m[39m
 [32m✓[39m src/App.test.tsx [2m([22m[2m8 tests[22m[2m)[22m[33m 444[2mms[22m[39m
 [32m✓[39m src/components/CustomerForm.test.tsx [2m([22m[2m7 tests[22m[2m)[22m[32m 141[2mms[22m[39m
 [32m✓[39m src/db/sqlJs.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 5[2mms[22m[39m
 [32m✓[39m src/db/createBrowserDatabase.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 25[2mms[22m[39m
 [32m✓[39m src/validation.test.ts [2m([22m[2m9 tests[22m[2m)[22m[32m 3[2mms[22m[39m

[2m Test Files [22m [1m[32m6 passed[39m[22m[90m (6)[39m
[2m      Tests [22m [1m[32m45 passed[39m[22m[90m (45)[39m
[2m   Start at [22m 15:25:36
[2m   Duration [22m 4.39s[2m (transform 129ms, setup 407ms, import 211ms, tests 668ms, environment 2.65s)[22m

npm notice
npm notice New major version of npm available! 10.9.8 -> 12.0.2
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.0.2
npm notice To update run: npm install -g npm@12.0.2
npm notice
```

RESULT: PASS
