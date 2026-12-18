# CPU Profile Analysis

## Profile: `CPU.20261217.234641.7.0.001.cpuprofile`

- **Sampling duration:** 2191.30 ms
- **Total sampled CPU time:** 2190.55 ms (1090 samples)
- **Active (non-idle) CPU time:** 1823.84 ms
- **Breakdown:** application 0.00 ms (0%), dependencies 638.39 ms (29.14%), Node runtime/native 1095.79 ms (50.02%), GC 89.67 ms (4.09%), idle 366.71 ms (16.74%).
- **Logging cost (`pino` / `sonic-boom` / `shared/logger` stacks only, excluding HTTP sockets):** 0.00 ms (0% of total sampled time, 0% of active CPU time).
- **HTTP socket I/O cost (`node:_http_*` / `node:net` / `Socket._write*`, excluding logging):** 8.69 ms (0.4% of total sampled time, 0.48% of active CPU time).

### Top functions by self time (non-idle)

| Function | Category | Self (ms) | Self (%) | Total (ms) | Total (%) | Location |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `wrapSafe` | nodeRuntime | 476.26 | 21.74% | 481.69 | 21.99% | `node:internal/modules/cjs/loader:1670` |
| `readFileUtf8` | nodeRuntime | 130.49 | 5.96% | 130.49 | 5.96% | `native:-1` |
| `(garbage collector)` | gc | 89.67 | 4.09% | 89.67 | 4.09% | `native:-1` |
| `internalModuleStat` | nodeRuntime | 73.76 | 3.37% | 73.76 | 3.37% | `native:-1` |
| `escapeStringRegexp` | dependencies | 71.04 | 3.24% | 71.04 | 3.24% | `file:///app/node_modules/jiti/dist/jiti.cjs:0` |
| `Xn` | dependencies | 68.20 | 3.11% | 68.20 | 3.11% | `file:///app/node_modules/prisma/build/index.js:274` |
| `parseSource` | nodeRuntime | 62.47 | 2.85% | 64.68 | 2.95% | `node:internal/deps/cjs-module-lexer/lexer:84` |
| `(anonymous)` | dependencies | 60.94 | 2.78% | 200.11 | 9.14% | `file:///app/node_modules/prisma/build/index.js:1` |
| `compileForInternalLoader` | nodeRuntime | 52.50 | 2.40% | 64.97 | 2.97% | `node:internal/bootstrap/realm:384` |
| `__require2` | dependencies | 46.61 | 2.13% | 60.64 | 2.77% | `file:///app/node_modules/@prisma/get-platform/dist/chunk-2ESYSVXG.js:43` |
| `e` | dependencies | 44.94 | 2.05% | 44.94 | 2.05% | `file:///app/node_modules/prisma/build/index.js:48` |
| `Module` | nodeRuntime | 42.99 | 1.96% | 42.99 | 1.96% | `native:-1` |
| `(anonymous)` | dependencies | 36.61 | 1.67% | 37.72 | 1.72% | `file:///app/node_modules/fast-check/lib/arbitrary/stringMatching.js:0` |
| `e` | dependencies | 34.80 | 1.59% | 34.80 | 1.59% | `file:///app/node_modules/prisma/build/index.js:4387` |
| `stat` | nodeRuntime | 32.92 | 1.50% | 56.12 | 2.56% | `node:internal/modules/cjs/loader:263` |

### Top functions by total (inclusive) time (non-idle)

| Function | Category | Total (ms) | Total (%) | Self (ms) | Location |
| --- | --- | ---: | ---: | ---: | --- |
| `(anonymous)` | nodeRuntime | 1400.38 | 63.93% | 7.55 | `node:internal/modules/cjs/loader:1192` |
| `wrapModuleLoad` | nodeRuntime | 1400.38 | 63.93% | 4.33 | `node:internal/modules/cjs/loader:236` |
| `(anonymous)` | nodeRuntime | 1397.93 | 63.82% | 0.00 | `node:internal/modules/cjs/loader:1489` |
| `(anonymous)` | nodeRuntime | 1395.73 | 63.72% | 2.19 | `node:internal/modules/cjs/loader:1877` |
| `(anonymous)` | nodeRuntime | 1384.79 | 63.22% | 4.33 | `node:internal/modules/cjs/loader:1730` |
| `(anonymous)` | nodeRuntime | 1384.16 | 63.19% | 1.08 | `node:internal/main/run_main_module:0` |
| `executeUserEntryPoint` | nodeRuntime | 1376.24 | 62.83% | 0.00 | `node:internal/modules/run_main:156` |
| `(anonymous)` | dependencies | 1216.66 | 55.54% | 23.93 | `file:///app/node_modules/prisma/build/index.js:0` |
| `(anonymous)` | nodeRuntime | 929.31 | 42.42% | 2.21 | `node:internal/modules/cjs/loader:1518` |
| `require` | nodeRuntime | 926.02 | 42.27% | 1.62 | `node:internal/modules/helpers:145` |
| `(anonymous)` | dependencies | 714.56 | 32.62% | 2.18 | `file:///app/node_modules/@prisma/config/dist/index.js:0` |
| `(anonymous)` | dependencies | 704.74 | 32.17% | 1.09 | `file:///app/node_modules/effect/dist/cjs/index.js:0` |
| `wrapSafe` | nodeRuntime | 481.69 | 21.99% | 476.26 | `node:internal/modules/cjs/loader:1670` |
| `(anonymous)` | dependencies | 200.11 | 9.14% | 60.94 | `file:///app/node_modules/prisma/build/index.js:1` |
| `(anonymous)` | dependencies | 199.97 | 9.13% | 0.00 | `file:///app/node_modules/effect/dist/cjs/Arbitrary.js:0` |

### Top non-idle call stacks

- **148.62 ms (6.78%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> (anonymous) (node:internal/modules/cjs/loader:1489) -> (anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> wrapSafe (node:internal/modules/cjs/loader:1670)`
- **89.67 ms (4.09%):** `(garbage collector) (native:-1)`
- **74.02 ms (3.38%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> (anonymous) (node:internal/modules/cjs/loader:1489) -> (anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> wrapSafe (node:internal/modules/cjs/loader:1670)`
- **71.04 ms (3.24%):** `loadConfig (file:///app/node_modules/c12/dist/shared/c12.BXpNC6YI.mjs:123) -> createJiti (file:///app/node_modules/jiti/lib/jiti.mjs:17) -> createJiti (file:///app/node_modules/jiti/dist/jiti.cjs:0) -> (anonymous) (file:///app/node_modules/jiti/dist/jiti.cjs:0) -> escapeStringRegexp (file:///app/node_modules/jiti/dist/jiti.cjs:0)`
- **68.20 ms (3.11%):** `parse (file:///app/node_modules/prisma/build/index.js:3711) -> Xn (file:///app/node_modules/prisma/build/index.js:274)`
- **62.47 ms (2.85%):** `commonjsStrategy (node:internal/modules/esm/translators:339) -> createCJSModuleWrap (node:internal/modules/esm/translators:211) -> cjsPreparseModuleExports (node:internal/modules/esm/translators:396) -> parseCJS (node:internal/deps/cjs-module-lexer/lexer:39) -> parseSource (node:internal/deps/cjs-module-lexer/lexer:84)`
- **61.08 ms (2.79%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> (anonymous) (node:internal/modules/cjs/loader:1489) -> (anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> wrapSafe (node:internal/modules/cjs/loader:1670)`
- **53.24 ms (2.43%):** `(anonymous) (node:internal/modules/cjs/loader:1877) -> loadSource (node:internal/modules/cjs/loader:1796) -> defaultLoadImpl (node:internal/modules/cjs/loader:1111) -> readFileSync (node:fs:432) -> readFileUtf8 (native:-1)`

## Profile: `CPU.20261217.234643.27.0.001.cpuprofile`

- **Sampling duration:** 911.34 ms
- **Total sampled CPU time:** 910.75 ms (430 samples)
- **Active (non-idle) CPU time:** 375.54 ms
- **Breakdown:** application 0.00 ms (0%), dependencies 84.72 ms (9.3%), Node runtime/native 281.01 ms (30.85%), GC 9.82 ms (1.08%), idle 535.20 ms (58.77%).
- **Logging cost (`pino` / `sonic-boom` / `shared/logger` stacks only, excluding HTTP sockets):** 0.00 ms (0% of total sampled time, 0% of active CPU time).
- **HTTP socket I/O cost (`node:_http_*` / `node:net` / `Socket._write*`, excluding logging):** 26.16 ms (2.87% of total sampled time, 6.96% of active CPU time).

### Top functions by self time (non-idle)

| Function | Category | Self (ms) | Self (%) | Total (ms) | Total (%) | Location |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `wrapSafe` | nodeRuntime | 80.25 | 8.81% | 80.25 | 8.81% | `node:internal/modules/cjs/loader:1670` |
| `createToken` | dependencies | 75.94 | 8.34% | 75.94 | 8.34% | `file:///app/node_modules/prisma/build/child.js:115` |
| `(program)` | nodeRuntime | 73.39 | 8.06% | 73.39 | 8.06% | `native:-1` |
| `initRead` | nodeRuntime | 65.11 | 7.15% | 65.11 | 7.15% | `node:internal/tls/wrap:666` |
| `(garbage collector)` | gc | 9.82 | 1.08% | 9.82 | 1.08% | `native:-1` |
| `compileForInternalLoader` | nodeRuntime | 8.67 | 0.95% | 24.93 | 2.74% | `node:internal/bootstrap/realm:384` |
| `isIPv6` | nodeRuntime | 4.36 | 0.48% | 4.36 | 0.48% | `node:internal/net:39` |
| `readFileUtf8` | nodeRuntime | 3.26 | 0.36% | 3.26 | 0.36% | `native:-1` |
| `emit` | nodeRuntime | 2.16 | 0.24% | 5.44 | 0.60% | `node:events:465` |
| `internalBinding` | nodeRuntime | 1.27 | 0.14% | 1.27 | 0.14% | `node:internal/bootstrap/realm:184` |
| `internalModuleStat` | nodeRuntime | 1.21 | 0.13% | 1.21 | 0.13% | `native:-1` |
| `methodProxy` | nodeRuntime | 1.14 | 0.13% | 1.14 | 0.13% | `node:internal/tls/wrap:807` |
| `(anonymous)` | dependencies | 1.14 | 0.12% | 1.14 | 0.12% | `file:///app/node_modules/prisma/build/child.js:82404` |
| `(anonymous)` | nodeRuntime | 1.12 | 0.12% | 2.21 | 0.24% | `node:zlib:0` |
| `request` | nodeRuntime | 1.12 | 0.12% | 15.22 | 1.67% | `node:https:765` |

### Top functions by total (inclusive) time (non-idle)

| Function | Category | Total (ms) | Total (%) | Self (ms) | Location |
| --- | --- | ---: | ---: | ---: | --- |
| `(anonymous)` | nodeRuntime | 193.46 | 21.24% | 0.00 | `node:internal/main/run_main_module:0` |
| `wrapModuleLoad` | nodeRuntime | 184.56 | 20.26% | 0.00 | `node:internal/modules/cjs/loader:236` |
| `(anonymous)` | nodeRuntime | 183.47 | 20.14% | 0.00 | `node:internal/modules/cjs/loader:1192` |
| `(anonymous)` | nodeRuntime | 182.26 | 20.01% | 0.00 | `node:internal/modules/cjs/loader:1877` |
| `(anonymous)` | nodeRuntime | 182.26 | 20.01% | 0.00 | `node:internal/modules/cjs/loader:1489` |
| `executeUserEntryPoint` | nodeRuntime | 181.31 | 19.91% | 0.00 | `node:internal/modules/run_main:156` |
| `(anonymous)` | nodeRuntime | 179.00 | 19.65% | 0.00 | `node:internal/modules/cjs/loader:1730` |
| `(anonymous)` | dependencies | 97.79 | 10.74% | 0.00 | `file:///app/node_modules/prisma/build/child.js:0` |
| `wrapSafe` | nodeRuntime | 80.25 | 8.81% | 80.25 | `node:internal/modules/cjs/loader:1670` |
| `(anonymous)` | dependencies | 77.04 | 8.46% | 1.10 | `file:///app/node_modules/prisma/build/child.js:80` |
| `createToken` | dependencies | 75.94 | 8.34% | 75.94 | `file:///app/node_modules/prisma/build/child.js:115` |
| `(program)` | nodeRuntime | 73.39 | 8.06% | 73.39 | `native:-1` |
| `processTicksAndRejections` | nodeRuntime | 69.45 | 7.63% | 1.08 | `node:internal/process/task_queues:70` |
| `initRead` | nodeRuntime | 65.11 | 7.15% | 65.11 | `node:internal/tls/wrap:666` |
| `compileForInternalLoader` | nodeRuntime | 24.93 | 2.74% | 8.67 | `node:internal/bootstrap/realm:384` |

### Top non-idle call stacks

- **80.25 ms (8.81%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> (anonymous) (node:internal/modules/cjs/loader:1489) -> (anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> wrapSafe (node:internal/modules/cjs/loader:1670)`
- **75.94 ms (8.34%):** `(anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> (anonymous) (file:///app/node_modules/prisma/build/child.js:0) -> (anonymous) (file:///app/node_modules/prisma/build/child.js:80) -> createToken (file:///app/node_modules/prisma/build/child.js:115)`
- **73.39 ms (8.06%):** `(program) (native:-1)`
- **65.11 ms (7.15%):** `processTicksAndRejections (node:internal/process/task_queues:70) -> initRead (node:internal/tls/wrap:666)`
- **9.82 ms (1.08%):** `(garbage collector) (native:-1)`
- **3.27 ms (0.36%):** `addRequest (node:_http_agent:372) -> normalizeServerName (node:_http_agent:497) -> calculateServerName (node:_http_agent:502) -> isIP (node:internal/net:46) -> isIPv6 (node:internal/net:39)`
- **2.19 ms (0.24%):** `requireBuiltin (node:internal/bootstrap/realm:421) -> compileForInternalLoader (node:internal/bootstrap/realm:384) -> (anonymous) (node:tls:0) -> requireBuiltin (node:internal/bootstrap/realm:421) -> compileForInternalLoader (node:internal/bootstrap/realm:384)`
- **2.19 ms (0.24%):** `(anonymous) (node:internal/modules/cjs/loader:1877) -> loadSource (node:internal/modules/cjs/loader:1796) -> defaultLoadImpl (node:internal/modules/cjs/loader:1111) -> readFileSync (node:fs:432) -> readFileUtf8 (native:-1)`

## Profile: `CPU.20261217.234644.1.0.001.cpuprofile`

- **Sampling duration:** 126396.87 ms
- **Total sampled CPU time:** 126396.42 ms (65202 samples)
- **Active (non-idle) CPU time:** 70313.55 ms
- **Breakdown:** application 1592.28 ms (1.26%), dependencies 31496.25 ms (24.92%), Node runtime/native 13093.07 ms (10.36%), GC 24131.94 ms (19.09%), idle 56082.87 ms (44.37%).
- **Logging cost (`pino` / `sonic-boom` / `shared/logger` stacks only, excluding HTTP sockets):** 2541.67 ms (2.01% of total sampled time, 3.61% of active CPU time).
- **HTTP socket I/O cost (`node:_http_*` / `node:net` / `Socket._write*`, excluding logging):** 8190.04 ms (6.48% of total sampled time, 11.65% of active CPU time).

### Top functions by self time (non-idle)

| Function | Category | Self (ms) | Self (%) | Total (ms) | Total (%) | Location |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `(garbage collector)` | gc | 24131.94 | 19.09% | 24131.94 | 19.09% | `native:-1` |
| `Te` | dependencies | 8409.06 | 6.65% | 8533.61 | 6.75% | `file:///app/node_modules/@prisma/client/runtime/library.js:28` |
| `serialize` | dependencies | 6979.60 | 5.52% | 6980.68 | 5.52% | `file:///app/node_modules/fastify/lib/reply.js:1085` |
| `(program)` | nodeRuntime | 3087.88 | 2.44% | 3087.88 | 2.44% | `native:-1` |
| `parseEngineResponse` | dependencies | 3060.83 | 2.42% | 3060.83 | 2.42% | `file:///app/node_modules/@prisma/client/runtime/library.js:111` |
| `writev` | nodeRuntime | 2133.29 | 1.69% | 2133.29 | 1.69% | `native:-1` |
| `Ka` | dependencies | 2024.03 | 1.60% | 6735.81 | 5.33% | `file:///app/node_modules/@prisma/client/runtime/library.js:30` |
| `(anonymous)` | dependencies | 1446.82 | 1.14% | 1518.76 | 1.20% | `file:///app/node_modules/@prisma/client/runtime/library.js:110` |
| `Gn` | dependencies | 1332.77 | 1.05% | 12068.66 | 9.55% | `file:///app/node_modules/@prisma/client/runtime/library.js:30` |
| `writevGeneric` | nodeRuntime | 1279.41 | 1.01% | 3776.85 | 2.99% | `node:internal/stream_base_commons:120` |
| `writeString` | nodeRuntime | 698.73 | 0.55% | 698.73 | 0.55% | `native:-1` |
| `Km` | dependencies | 679.18 | 0.54% | 1563.57 | 1.24% | `file:///app/node_modules/@prisma/client/runtime/library.js:109` |
| `Hm` | dependencies | 650.64 | 0.51% | 650.64 | 0.51% | `file:///app/node_modules/@prisma/client/runtime/library.js:109` |
| `Vr` | dependencies | 628.39 | 0.50% | 1970.43 | 1.56% | `file:///app/node_modules/@prisma/client/runtime/library.js:109` |
| `$allOperations` | application | 530.47 | 0.42% | 1747.30 | 1.38% | `file:///app/dist/db.js:15` |

### Top functions by total (inclusive) time (non-idle)

| Function | Category | Total (ms) | Total (%) | Self (ms) | Location |
| --- | --- | ---: | ---: | ---: | --- |
| `(garbage collector)` | gc | 24131.94 | 19.09% | 24131.94 | `native:-1` |
| `a` | dependencies | 12593.90 | 9.96% | 203.45 | `file:///app/node_modules/@prisma/client/runtime/library.js:129` |
| `Ha` | dependencies | 12079.87 | 9.56% | 10.10 | `file:///app/node_modules/@prisma/client/runtime/library.js:30` |
| `Gn` | dependencies | 12068.66 | 9.55% | 1332.77 | `file:///app/node_modules/@prisma/client/runtime/library.js:30` |
| `Reply.send` | dependencies | 11809.29 | 9.34% | 34.16 | `file:///app/node_modules/fastify/lib/reply.js:155` |
| `preSerializationHook` | dependencies | 11693.17 | 9.25% | 17.64 | `file:///app/node_modules/fastify/lib/reply.js:523` |
| `preSerializationHookEnd` | dependencies | 11675.53 | 9.24% | 66.01 | `file:///app/node_modules/fastify/lib/reply.js:537` |
| `visitor` | dependencies | 8701.81 | 6.88% | 75.95 | `file:///app/node_modules/@prisma/client/runtime/library.js:30` |
| `Te` | dependencies | 8533.61 | 6.75% | 8409.06 | `file:///app/node_modules/@prisma/client/runtime/library.js:28` |
| `(anonymous)` | dependencies | 7997.65 | 6.33% | 14.37 | `file:///app/node_modules/fastify/lib/wrap-thenable.js:13` |
| `serialize` | dependencies | 6980.68 | 5.52% | 6979.60 | `file:///app/node_modules/fastify/lib/reply.js:1085` |
| `Ka` | dependencies | 6735.81 | 5.33% | 2024.03 | `file:///app/node_modules/@prisma/client/runtime/library.js:30` |
| `processTicksAndRejections` | nodeRuntime | 5852.50 | 4.63% | 64.10 | `node:internal/process/task_queues:70` |
| `request` | dependencies | 4925.79 | 3.90% | 274.92 | `file:///app/node_modules/@prisma/client/runtime/library.js:111` |
| `onSendHook` | dependencies | 4628.84 | 3.66% | 7.70 | `file:///app/node_modules/fastify/lib/reply.js:564` |

### Top non-idle call stacks

- **24131.94 ms (19.09%):** `(garbage collector) (native:-1)`
- **5453.64 ms (4.31%):** `(anonymous) (file:///app/node_modules/fastify/lib/wrap-thenable.js:13) -> Reply.send (file:///app/node_modules/fastify/lib/reply.js:155) -> preSerializationHook (file:///app/node_modules/fastify/lib/reply.js:523) -> preSerializationHookEnd (file:///app/node_modules/fastify/lib/reply.js:537) -> serialize (file:///app/node_modules/fastify/lib/reply.js:1085)`
- **4143.08 ms (3.28%):** `Ha (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> Gn (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> Gn (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> visitor (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> Te (file:///app/node_modules/@prisma/client/runtime/library.js:28)`
- **3087.88 ms (2.44%):** `(program) (native:-1)`
- **3052.07 ms (2.41%):** `request (file:///app/node_modules/@prisma/client/runtime/library.js:111) -> parseEngineResponse (file:///app/node_modules/@prisma/client/runtime/library.js:111)`
- **2758.71 ms (2.18%):** `Gn (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> Ka (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> Gn (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> visitor (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> Te (file:///app/node_modules/@prisma/client/runtime/library.js:28)`
- **1495.71 ms (1.18%):** `(anonymous) (file:///app/dist/bracket/bracket.routes.js:13) -> Reply.send (file:///app/node_modules/fastify/lib/reply.js:155) -> preSerializationHook (file:///app/node_modules/fastify/lib/reply.js:523) -> preSerializationHookEnd (file:///app/node_modules/fastify/lib/reply.js:537) -> serialize (file:///app/node_modules/fastify/lib/reply.js:1085)`
- **1377.60 ms (1.09%):** `Ka (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> Gn (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> Gn (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> visitor (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> Te (file:///app/node_modules/@prisma/client/runtime/library.js:28)`

