# CPU Profile Analysis

## Profile: `CPU.20261217.234200.7.0.001.cpuprofile`

- **Sampling duration:** 3426.15 ms
- **Total sampled CPU time:** 3426.04 ms (1299 samples)
- **Active (non-idle) CPU time:** 2699.96 ms
- **Breakdown:** application 0.00 ms (0%), dependencies 838.86 ms (24.48%), Node runtime/native 1696.02 ms (49.5%), GC 165.08 ms (4.82%), idle 726.08 ms (21.19%).
- **Logging cost (`pino` / `sonic-boom` / `shared/logger` stacks only, excluding HTTP sockets):** 0.00 ms (0% of total sampled time, 0% of active CPU time).
- **HTTP socket I/O cost (`node:_http_*` / `node:net` / `Socket._write*`, excluding logging):** 8.40 ms (0.25% of total sampled time, 0.31% of active CPU time).

### Top functions by self time (non-idle)

| Function | Category | Self (ms) | Self (%) | Total (ms) | Total (%) | Location |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `readFileUtf8` | nodeRuntime | 605.63 | 17.68% | 605.63 | 17.68% | `native:-1` |
| `wrapSafe` | nodeRuntime | 512.92 | 14.97% | 515.24 | 15.04% | `node:internal/modules/cjs/loader:1670` |
| `internalModuleStat` | nodeRuntime | 165.40 | 4.83% | 165.40 | 4.83% | `native:-1` |
| `(garbage collector)` | gc | 165.08 | 4.82% | 165.08 | 4.82% | `native:-1` |
| `(anonymous)` | dependencies | 135.91 | 3.97% | 197.40 | 5.76% | `file:///app/node_modules/prisma/build/index.js:1` |
| `parseSource` | nodeRuntime | 68.14 | 1.99% | 72.51 | 2.12% | `node:internal/deps/cjs-module-lexer/lexer:84` |
| `(anonymous)` | dependencies | 68.13 | 1.99% | 1962.67 | 57.29% | `file:///app/node_modules/prisma/build/index.js:0` |
| `lC` | dependencies | 59.43 | 1.73% | 59.43 | 1.73% | `file:///app/node_modules/prisma/build/index.js:307` |
| `__require2` | dependencies | 59.32 | 1.73% | 110.89 | 3.24% | `file:///app/node_modules/@prisma/fetch-engine/dist/chunk-QGM4M3NI.js:37` |
| `(anonymous)` | dependencies | 59.23 | 1.73% | 60.35 | 1.76% | `file:///app/node_modules/effect/dist/cjs/internal/configProvider/pathPatch.js:0` |
| `makeTypeLiteralClass` | dependencies | 39.74 | 1.16% | 41.90 | 1.22% | `file:///app/node_modules/effect/dist/cjs/Schema.js:1406` |
| `(anonymous)` | nodeRuntime | 39.68 | 1.16% | 2219.11 | 64.77% | `node:internal/modules/cjs/loader:1489` |
| `(anonymous)` | dependencies | 39.55 | 1.15% | 48.32 | 1.41% | `file:///app/node_modules/effect/dist/cjs/FiberId.js:0` |
| `Gue` | dependencies | 39.06 | 1.14% | 39.06 | 1.14% | `file:///app/node_modules/prisma/build/index.js:261` |
| `(anonymous)` | dependencies | 35.71 | 1.04% | 78.92 | 2.30% | `file:///app/node_modules/effect/dist/cjs/internal/fiberRuntime.js:0` |

### Top functions by total (inclusive) time (non-idle)

| Function | Category | Total (ms) | Total (%) | Self (ms) | Location |
| --- | --- | ---: | ---: | ---: | --- |
| `(anonymous)` | nodeRuntime | 2222.55 | 64.87% | 19.71 | `node:internal/modules/cjs/loader:1192` |
| `wrapModuleLoad` | nodeRuntime | 2222.55 | 64.87% | 5.49 | `node:internal/modules/cjs/loader:236` |
| `(anonymous)` | nodeRuntime | 2219.11 | 64.77% | 39.68 | `node:internal/modules/cjs/loader:1489` |
| `(anonymous)` | nodeRuntime | 2215.82 | 64.68% | 2.20 | `node:internal/modules/cjs/loader:1877` |
| `(anonymous)` | nodeRuntime | 2202.30 | 64.28% | 2.19 | `node:internal/modules/cjs/loader:1730` |
| `(anonymous)` | nodeRuntime | 2130.37 | 62.18% | 0.00 | `node:internal/main/run_main_module:0` |
| `executeUserEntryPoint` | nodeRuntime | 2120.26 | 61.89% | 0.00 | `node:internal/modules/run_main:156` |
| `(anonymous)` | dependencies | 1962.67 | 57.29% | 68.13 | `file:///app/node_modules/prisma/build/index.js:0` |
| `(anonymous)` | nodeRuntime | 1237.35 | 36.12% | 5.17 | `node:internal/modules/cjs/loader:1518` |
| `require` | nodeRuntime | 1232.94 | 35.99% | 2.32 | `node:internal/modules/helpers:145` |
| `(anonymous)` | dependencies | 864.41 | 25.23% | 1.10 | `file:///app/node_modules/@prisma/config/dist/index.js:0` |
| `(anonymous)` | dependencies | 855.61 | 24.97% | 0.00 | `file:///app/node_modules/effect/dist/cjs/index.js:0` |
| `readFileSync` | nodeRuntime | 619.72 | 18.09% | 6.48 | `node:fs:432` |
| `readFileUtf8` | nodeRuntime | 605.63 | 17.68% | 605.63 | `native:-1` |
| `wrapSafe` | nodeRuntime | 515.24 | 15.04% | 512.92 | `node:internal/modules/cjs/loader:1670` |

### Top non-idle call stacks

- **483.68 ms (14.12%):** `(anonymous) (file:///app/node_modules/prisma/build/index.js:0) -> Hot (file:///app/node_modules/prisma/build/index.js:385) -> Yge (file:///app/node_modules/prisma/build/index.js:385) -> readFileSync (node:fs:432) -> readFileUtf8 (native:-1)`
- **165.08 ms (4.82%):** `(garbage collector) (native:-1)`
- **145.27 ms (4.24%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> (anonymous) (node:internal/modules/cjs/loader:1489) -> (anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> wrapSafe (node:internal/modules/cjs/loader:1670)`
- **79.07 ms (2.31%):** `(anonymous) (node:internal/modules/cjs/loader:1920) -> loadSource (node:internal/modules/cjs/loader:1796) -> defaultLoadImpl (node:internal/modules/cjs/loader:1111) -> readFileSync (node:fs:432) -> readFileUtf8 (native:-1)`
- **70.64 ms (2.06%):** `(anonymous) (file:///app/node_modules/prisma/build/index.js:1) -> (anonymous) (file:///app/node_modules/prisma/build/index.js:149) -> (anonymous) (file:///app/node_modules/prisma/build/index.js:1) -> (anonymous) (file:///app/node_modules/prisma/build/index.js:149) -> (anonymous) (file:///app/node_modules/prisma/build/index.js:1)`
- **68.14 ms (1.99%):** `commonjsStrategy (node:internal/modules/esm/translators:339) -> createCJSModuleWrap (node:internal/modules/esm/translators:211) -> cjsPreparseModuleExports (node:internal/modules/esm/translators:396) -> parseCJS (node:internal/deps/cjs-module-lexer/lexer:39) -> parseSource (node:internal/deps/cjs-module-lexer/lexer:84)`
- **68.13 ms (1.99%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> (anonymous) (node:internal/modules/cjs/loader:1489) -> (anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> (anonymous) (file:///app/node_modules/prisma/build/index.js:0)`
- **67.95 ms (1.98%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> (anonymous) (node:internal/modules/cjs/loader:1489) -> (anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> wrapSafe (node:internal/modules/cjs/loader:1670)`

## Profile: `CPU.20261217.234203.27.0.001.cpuprofile`

- **Sampling duration:** 1199.20 ms
- **Total sampled CPU time:** 1198.38 ms (414 samples)
- **Active (non-idle) CPU time:** 244.21 ms
- **Breakdown:** application 0.00 ms (0%), dependencies 11.97 ms (1%), Node runtime/native 162.75 ms (13.58%), GC 69.49 ms (5.8%), idle 954.17 ms (79.62%).
- **Logging cost (`pino` / `sonic-boom` / `shared/logger` stacks only, excluding HTTP sockets):** 0.00 ms (0% of total sampled time, 0% of active CPU time).
- **HTTP socket I/O cost (`node:_http_*` / `node:net` / `Socket._write*`, excluding logging):** 23.85 ms (1.99% of total sampled time, 9.77% of active CPU time).

### Top functions by self time (non-idle)

| Function | Category | Self (ms) | Self (%) | Total (ms) | Total (%) | Location |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `wrapSafe` | nodeRuntime | 79.79 | 6.66% | 79.79 | 6.66% | `node:internal/modules/cjs/loader:1670` |
| `(garbage collector)` | gc | 69.49 | 5.80% | 69.49 | 5.80% | `native:-1` |
| `(program)` | nodeRuntime | 14.07 | 1.17% | 14.07 | 1.17% | `native:-1` |
| `compileForInternalLoader` | nodeRuntime | 8.69 | 0.73% | 26.13 | 2.18% | `node:internal/bootstrap/realm:384` |
| `isIPv6` | nodeRuntime | 4.33 | 0.36% | 4.33 | 0.36% | `node:internal/net:39` |
| `createToken` | dependencies | 3.27 | 0.27% | 3.27 | 0.27% | `file:///app/node_modules/prisma/build/child.js:115` |
| `internalBinding` | nodeRuntime | 3.24 | 0.27% | 3.24 | 0.27% | `node:internal/bootstrap/realm:184` |
| `parse` | nodeRuntime | 2.17 | 0.18% | 2.17 | 0.18% | `node:url:175` |
| `connect` | nodeRuntime | 2.17 | 0.18% | 7.57 | 0.63% | `node:internal/tls/wrap:1947` |
| `(anonymous)` | dependencies | 2.16 | 0.18% | 29.38 | 2.45% | `file:///app/node_modules/prisma/build/child.js:0` |
| `normalizeString` | nodeRuntime | 1.34 | 0.11% | 1.34 | 0.11% | `node:path:92` |
| `(anonymous)` | nodeRuntime | 1.17 | 0.10% | 1.17 | 0.10% | `node:internal/perf/nodetiming:0` |
| `TLSSocket.getPeerCertificate` | nodeRuntime | 1.15 | 0.10% | 2.23 | 0.19% | `node:internal/tls/wrap:1314` |
| `SemVer$1` | dependencies | 1.12 | 0.09% | 1.12 | 0.09% | `file:///app/node_modules/prisma/build/child.js:338` |
| `writeFile` | nodeRuntime | 1.12 | 0.09% | 2.23 | 0.19% | `node:internal/fs/promises:1198` |

### Top functions by total (inclusive) time (non-idle)

| Function | Category | Total (ms) | Total (%) | Self (ms) | Location |
| --- | --- | ---: | ---: | ---: | --- |
| `(anonymous)` | nodeRuntime | 124.58 | 10.40% | 0.00 | `node:internal/main/run_main_module:0` |
| `wrapModuleLoad` | nodeRuntime | 115.75 | 9.66% | 0.00 | `node:internal/modules/cjs/loader:236` |
| `(anonymous)` | nodeRuntime | 114.67 | 9.57% | 0.00 | `node:internal/modules/cjs/loader:1489` |
| `(anonymous)` | nodeRuntime | 114.67 | 9.57% | 1.09 | `node:internal/modules/cjs/loader:1192` |
| `(anonymous)` | nodeRuntime | 113.59 | 9.48% | 0.00 | `node:internal/modules/cjs/loader:1877` |
| `executeUserEntryPoint` | nodeRuntime | 112.34 | 9.37% | 0.00 | `node:internal/modules/run_main:156` |
| `(anonymous)` | nodeRuntime | 110.34 | 9.21% | 0.00 | `node:internal/modules/cjs/loader:1730` |
| `wrapSafe` | nodeRuntime | 79.79 | 6.66% | 79.79 | `node:internal/modules/cjs/loader:1670` |
| `(garbage collector)` | gc | 69.49 | 5.80% | 69.49 | `native:-1` |
| `(anonymous)` | dependencies | 29.38 | 2.45% | 2.16 | `file:///app/node_modules/prisma/build/child.js:0` |
| `compileForInternalLoader` | nodeRuntime | 26.13 | 2.18% | 8.69 | `node:internal/bootstrap/realm:384` |
| `(anonymous)` | nodeRuntime | 23.99 | 2.00% | 0.00 | `node:internal/modules/cjs/loader:1518` |
| `check` | dependencies | 21.70 | 1.81% | 1.09 | `file:///app/node_modules/prisma/build/child.js:82826` |
| `require` | nodeRuntime | 20.75 | 1.73% | 0.00 | `node:internal/modules/helpers:145` |
| `requireBuiltin` | nodeRuntime | 19.59 | 1.63% | 0.00 | `node:internal/bootstrap/realm:421` |

### Top non-idle call stacks

- **79.79 ms (6.66%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> (anonymous) (node:internal/modules/cjs/loader:1489) -> (anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> wrapSafe (node:internal/modules/cjs/loader:1670)`
- **69.49 ms (5.80%):** `(garbage collector) (native:-1)`
- **14.07 ms (1.17%):** `(program) (native:-1)`
- **3.27 ms (0.27%):** `(anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> (anonymous) (file:///app/node_modules/prisma/build/child.js:0) -> (anonymous) (file:///app/node_modules/prisma/build/child.js:80) -> createToken (file:///app/node_modules/prisma/build/child.js:115)`
- **3.25 ms (0.27%):** `addRequest (node:_http_agent:372) -> normalizeServerName (node:_http_agent:497) -> calculateServerName (node:_http_agent:502) -> isIP (node:internal/net:46) -> isIPv6 (node:internal/net:39)`
- **2.17 ms (0.18%):** `addRequest (node:https:485) -> addRequest (node:_http_agent:372) -> createSocket (node:_http_agent:450) -> createConnection (node:https:333) -> connect (node:internal/tls/wrap:1947)`
- **2.16 ms (0.18%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> (anonymous) (node:internal/modules/cjs/loader:1489) -> (anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> (anonymous) (file:///app/node_modules/prisma/build/child.js:0)`
- **1.34 ms (0.11%):** `prepareMainThreadExecution (node:internal/process/pre_execution:51) -> prepareExecution (node:internal/process/pre_execution:95) -> patchProcessObject (node:internal/process/pre_execution:257) -> resolve (node:path:1259) -> normalizeString (node:path:92)`

## Profile: `CPU.20261217.234204.1.0.001.cpuprofile`

- **Sampling duration:** 126727.39 ms
- **Total sampled CPU time:** 126727.23 ms (110663 samples)
- **Active (non-idle) CPU time:** 20449.66 ms
- **Breakdown:** application 344.80 ms (0.27%), dependencies 9738.20 ms (7.68%), Node runtime/native 5143.94 ms (4.06%), GC 5222.72 ms (4.12%), idle 106277.57 ms (83.86%).
- **Logging cost (`pino` / `sonic-boom` / `shared/logger` stacks only, excluding HTTP sockets):** 1014.94 ms (0.8% of total sampled time, 4.96% of active CPU time).
- **HTTP socket I/O cost (`node:_http_*` / `node:net` / `Socket._write*`, excluding logging):** 2593.79 ms (2.05% of total sampled time, 12.68% of active CPU time).

### Top functions by self time (non-idle)

| Function | Category | Self (ms) | Self (%) | Total (ms) | Total (%) | Location |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `(garbage collector)` | gc | 5222.72 | 4.12% | 5222.72 | 4.12% | `native:-1` |
| `serialize` | dependencies | 2533.09 | 2.00% | 2535.28 | 2.00% | `file:///app/node_modules/fastify/lib/reply.js:1085` |
| `Te` | dependencies | 1739.62 | 1.37% | 1773.85 | 1.40% | `file:///app/node_modules/@prisma/client/runtime/library.js:28` |
| `parseEngineResponse` | dependencies | 1346.71 | 1.06% | 1346.71 | 1.06% | `file:///app/node_modules/@prisma/client/runtime/library.js:111` |
| `(program)` | nodeRuntime | 1270.55 | 1.00% | 1270.55 | 1.00% | `native:-1` |
| `writev` | nodeRuntime | 566.29 | 0.45% | 566.29 | 0.45% | `native:-1` |
| `Ka` | dependencies | 400.19 | 0.32% | 1285.23 | 1.01% | `file:///app/node_modules/@prisma/client/runtime/library.js:30` |
| `Km` | dependencies | 332.96 | 0.26% | 681.79 | 0.54% | `file:///app/node_modules/@prisma/client/runtime/library.js:109` |
| `writeString` | nodeRuntime | 320.51 | 0.25% | 320.51 | 0.25% | `native:-1` |
| `(anonymous)` | dependencies | 303.44 | 0.24% | 365.33 | 0.29% | `file:///app/node_modules/@prisma/client/runtime/library.js:110` |
| `writevGeneric` | nodeRuntime | 288.91 | 0.23% | 938.22 | 0.74% | `node:internal/stream_base_commons:120` |
| `Gn` | dependencies | 280.58 | 0.22% | 2618.22 | 2.07% | `file:///app/node_modules/@prisma/client/runtime/library.js:30` |
| `Hm` | dependencies | 272.22 | 0.21% | 272.22 | 0.21% | `file:///app/node_modules/@prisma/client/runtime/library.js:109` |
| `wrapSafe` | nodeRuntime | 262.17 | 0.21% | 265.39 | 0.21% | `node:internal/modules/cjs/loader:1670` |
| `Vr` | dependencies | 245.14 | 0.19% | 859.08 | 0.68% | `file:///app/node_modules/@prisma/client/runtime/library.js:109` |

### Top functions by total (inclusive) time (non-idle)

| Function | Category | Total (ms) | Total (%) | Self (ms) | Location |
| --- | --- | ---: | ---: | ---: | --- |
| `(garbage collector)` | gc | 5222.72 | 4.12% | 5222.72 | `native:-1` |
| `Reply.send` | dependencies | 3872.11 | 3.06% | 24.97 | `file:///app/node_modules/fastify/lib/reply.js:155` |
| `preSerializationHook` | dependencies | 3833.03 | 3.02% | 6.62 | `file:///app/node_modules/fastify/lib/reply.js:523` |
| `preSerializationHookEnd` | dependencies | 3826.40 | 3.02% | 7.67 | `file:///app/node_modules/fastify/lib/reply.js:537` |
| `(anonymous)` | dependencies | 2774.31 | 2.19% | 7.71 | `file:///app/node_modules/fastify/lib/wrap-thenable.js:13` |
| `a` | dependencies | 2737.68 | 2.16% | 38.77 | `file:///app/node_modules/@prisma/client/runtime/library.js:129` |
| `Ha` | dependencies | 2621.49 | 2.07% | 4.36 | `file:///app/node_modules/@prisma/client/runtime/library.js:30` |
| `Gn` | dependencies | 2618.22 | 2.07% | 280.58 | `file:///app/node_modules/@prisma/client/runtime/library.js:30` |
| `serialize` | dependencies | 2535.28 | 2.00% | 2533.09 | `file:///app/node_modules/fastify/lib/reply.js:1085` |
| `visitor` | dependencies | 1933.87 | 1.53% | 35.36 | `file:///app/node_modules/@prisma/client/runtime/library.js:30` |
| `processTicksAndRejections` | nodeRuntime | 1865.06 | 1.47% | 65.28 | `node:internal/process/task_queues:70` |
| `request` | dependencies | 1822.22 | 1.44% | 94.06 | `file:///app/node_modules/@prisma/client/runtime/library.js:111` |
| `Te` | dependencies | 1773.85 | 1.40% | 1739.62 | `file:///app/node_modules/@prisma/client/runtime/library.js:28` |
| `parseEngineResponse` | dependencies | 1346.71 | 1.06% | 1346.71 | `file:///app/node_modules/@prisma/client/runtime/library.js:111` |
| `Ka` | dependencies | 1285.23 | 1.01% | 400.19 | `file:///app/node_modules/@prisma/client/runtime/library.js:30` |

### Top non-idle call stacks

- **5222.72 ms (4.12%):** `(garbage collector) (native:-1)`
- **2057.41 ms (1.62%):** `(anonymous) (file:///app/node_modules/fastify/lib/wrap-thenable.js:13) -> Reply.send (file:///app/node_modules/fastify/lib/reply.js:155) -> preSerializationHook (file:///app/node_modules/fastify/lib/reply.js:523) -> preSerializationHookEnd (file:///app/node_modules/fastify/lib/reply.js:537) -> serialize (file:///app/node_modules/fastify/lib/reply.js:1085)`
- **1343.36 ms (1.06%):** `request (file:///app/node_modules/@prisma/client/runtime/library.js:111) -> parseEngineResponse (file:///app/node_modules/@prisma/client/runtime/library.js:111)`
- **1270.55 ms (1.00%):** `(program) (native:-1)`
- **1042.50 ms (0.82%):** `Ha (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> Gn (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> Gn (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> visitor (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> Te (file:///app/node_modules/@prisma/client/runtime/library.js:28)`
- **474.23 ms (0.37%):** `Gn (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> Ka (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> Gn (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> visitor (file:///app/node_modules/@prisma/client/runtime/library.js:30) -> Te (file:///app/node_modules/@prisma/client/runtime/library.js:28)`
- **471.31 ms (0.37%):** `(anonymous) (file:///app/dist/bracket/bracket.routes.js:13) -> Reply.send (file:///app/node_modules/fastify/lib/reply.js:155) -> preSerializationHook (file:///app/node_modules/fastify/lib/reply.js:523) -> preSerializationHookEnd (file:///app/node_modules/fastify/lib/reply.js:537) -> serialize (file:///app/node_modules/fastify/lib/reply.js:1085)`
- **303.75 ms (0.24%):** `doWrite (node:internal/streams/writable:586) -> Socket._writev (node:net:972) -> Socket._writeGeneric (node:net:935) -> writevGeneric (node:internal/stream_base_commons:120) -> writev (native:-1)`

