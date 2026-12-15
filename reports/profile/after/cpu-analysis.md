# CPU Profile Analysis

## Profile: `CPU.20261215.171449.8.0.001.cpuprofile`

- **Sampling duration:** 3381.56 ms
- **Total sampled CPU time:** 3381.32 ms (1162 samples)
- **Active (non-idle) CPU time:** 2953.39 ms
- **Breakdown:** application 0.00 ms (0%), dependencies 807.96 ms (23.89%), Node runtime/native 1969.03 ms (58.23%), GC 176.40 ms (5.22%), idle 427.93 ms (12.66%).
- **Logging cost (`pino` / `sonic-boom` / `shared/logger` stacks only, excluding HTTP sockets):** 0.00 ms (0% of total sampled time, 0% of active CPU time).
- **HTTP socket I/O cost (`node:_http_*` / `node:net` / `Socket._write*`, excluding logging):** 48.94 ms (1.45% of total sampled time, 1.66% of active CPU time).

### Top functions by self time (non-idle)

| Function | Category | Self (ms) | Self (%) | Total (ms) | Total (%) | Location |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `wrapSafe` | nodeRuntime | 848.01 | 25.08% | 850.17 | 25.14% | `node:internal/modules/cjs/loader:1670` |
| `(garbage collector)` | gc | 176.40 | 5.22% | 176.40 | 5.22% | `native:-1` |
| `(anonymous)` | dependencies | 175.44 | 5.19% | 339.60 | 10.04% | `file:///app/node_modules/prisma/build/index.js:1` |
| `internalModuleStat` | nodeRuntime | 93.07 | 2.75% | 93.07 | 2.75% | `native:-1` |
| `normalizeString` | nodeRuntime | 88.36 | 2.61% | 88.36 | 2.61% | `node:path:92` |
| `readFileUtf8` | nodeRuntime | 87.40 | 2.58% | 87.40 | 2.58% | `native:-1` |
| `(program)` | nodeRuntime | 81.51 | 2.41% | 81.51 | 2.41% | `native:-1` |
| `(anonymous)` | dependencies | 64.81 | 1.92% | 85.78 | 2.54% | `file:///app/node_modules/jiti/dist/jiti.cjs:0` |
| `parseCJS` | nodeRuntime | 61.25 | 1.81% | 79.28 | 2.34% | `node:internal/deps/cjs-module-lexer/lexer:39` |
| `_interopRequireWildcard` | dependencies | 49.18 | 1.45% | 49.18 | 1.45% | `file:///app/node_modules/effect/dist/cjs/MutableRef.js:10` |
| `spawn` | nodeRuntime | 46.89 | 1.39% | 53.01 | 1.57% | `node:internal/child_process:353` |
| `Module` | nodeRuntime | 43.50 | 1.29% | 43.50 | 1.29% | `native:-1` |
| `(anonymous)` | dependencies | 38.04 | 1.12% | 1877.90 | 55.54% | `file:///app/node_modules/prisma/build/index.js:0` |
| `toRealPath` | nodeRuntime | 35.65 | 1.05% | 55.58 | 1.64% | `node:internal/modules/helpers:59` |
| `N_` | dependencies | 34.52 | 1.02% | 34.52 | 1.02% | `file:///app/node_modules/prisma/build/index.js:1` |

### Top functions by total (inclusive) time (non-idle)

| Function | Category | Total (ms) | Total (%) | Self (ms) | Location |
| --- | --- | ---: | ---: | ---: | --- |
| `wrapModuleLoad` | nodeRuntime | 2342.51 | 69.28% | 4.64 | `node:internal/modules/cjs/loader:236` |
| `(anonymous)` | nodeRuntime | 2340.92 | 69.23% | 18.61 | `node:internal/modules/cjs/loader:1489` |
| `(anonymous)` | nodeRuntime | 2340.92 | 69.23% | 13.04 | `node:internal/modules/cjs/loader:1192` |
| `(anonymous)` | nodeRuntime | 2328.15 | 68.85% | 0.00 | `node:internal/modules/cjs/loader:1877` |
| `(anonymous)` | nodeRuntime | 2309.77 | 68.31% | 31.04 | `node:internal/modules/cjs/loader:1730` |
| `(anonymous)` | nodeRuntime | 2237.21 | 66.16% | 0.00 | `node:internal/main/run_main_module:0` |
| `executeUserEntryPoint` | nodeRuntime | 2235.98 | 66.13% | 0.00 | `node:internal/modules/run_main:156` |
| `(anonymous)` | dependencies | 1877.90 | 55.54% | 38.04 | `file:///app/node_modules/prisma/build/index.js:0` |
| `require` | nodeRuntime | 1450.67 | 42.90% | 31.12 | `node:internal/modules/helpers:145` |
| `(anonymous)` | nodeRuntime | 1436.80 | 42.49% | 30.34 | `node:internal/modules/cjs/loader:1518` |
| `(anonymous)` | dependencies | 1075.20 | 31.80% | 9.60 | `file:///app/node_modules/@prisma/config/dist/index.js:0` |
| `(anonymous)` | dependencies | 1056.97 | 31.26% | 15.60 | `file:///app/node_modules/effect/dist/cjs/index.js:0` |
| `wrapSafe` | nodeRuntime | 850.17 | 25.14% | 848.01 | `node:internal/modules/cjs/loader:1670` |
| `(anonymous)` | dependencies | 434.09 | 12.84% | 0.00 | `file:///app/node_modules/effect/dist/cjs/Arbitrary.js:0` |
| `(anonymous)` | dependencies | 377.27 | 11.16% | 0.00 | `file:///app/node_modules/effect/dist/cjs/FastCheck.js:0` |

### Top non-idle call stacks

- **325.97 ms (9.64%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> (anonymous) (node:internal/modules/cjs/loader:1489) -> (anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> wrapSafe (node:internal/modules/cjs/loader:1670)`
- **176.40 ms (5.22%):** `(garbage collector) (native:-1)`
- **105.34 ms (3.12%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> (anonymous) (node:internal/modules/cjs/loader:1489) -> (anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> wrapSafe (node:internal/modules/cjs/loader:1670)`
- **81.51 ms (2.41%):** `(program) (native:-1)`
- **61.25 ms (1.81%):** `#translate (node:internal/modules/esm/loader:549) -> commonjsStrategy (node:internal/modules/esm/translators:339) -> createCJSModuleWrap (node:internal/modules/esm/translators:211) -> cjsPreparseModuleExports (node:internal/modules/esm/translators:396) -> parseCJS (node:internal/deps/cjs-module-lexer/lexer:39)`
- **56.92 ms (1.68%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> (anonymous) (node:internal/modules/cjs/loader:1489) -> (anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> wrapSafe (node:internal/modules/cjs/loader:1670)`
- **56.77 ms (1.68%):** `(anonymous) (file:///app/node_modules/jiti/dist/jiti.cjs:0) -> (anonymous) (file:///app/node_modules/jiti/dist/jiti.cjs:0) -> (anonymous) (file:///app/node_modules/jiti/dist/jiti.cjs:0) -> (anonymous) (file:///app/node_modules/jiti/dist/jiti.cjs:0) -> (anonymous) (file:///app/node_modules/jiti/dist/jiti.cjs:0)`
- **49.18 ms (1.45%):** `(anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> (anonymous) (file:///app/node_modules/effect/dist/cjs/MutableRef.js:0) -> _interopRequireWildcard (file:///app/node_modules/effect/dist/cjs/MutableRef.js:10) -> _interopRequireWildcard (file:///app/node_modules/effect/dist/cjs/MutableRef.js:10)`

## Profile: `CPU.20261215.171452.28.0.001.cpuprofile`

- **Sampling duration:** 1194.70 ms
- **Total sampled CPU time:** 1193.84 ms (411 samples)
- **Active (non-idle) CPU time:** 446.22 ms
- **Breakdown:** application 0.00 ms (0%), dependencies 12.43 ms (1.04%), Node runtime/native 400.33 ms (33.53%), GC 33.46 ms (2.8%), idle 747.62 ms (62.62%).
- **Logging cost (`pino` / `sonic-boom` / `shared/logger` stacks only, excluding HTTP sockets):** 0.00 ms (0% of total sampled time, 0% of active CPU time).
- **HTTP socket I/O cost (`node:_http_*` / `node:net` / `Socket._write*`, excluding logging):** 129.12 ms (10.82% of total sampled time, 28.94% of active CPU time).

### Top functions by self time (non-idle)

| Function | Category | Self (ms) | Self (%) | Total (ms) | Total (%) | Location |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `wrapSafe` | nodeRuntime | 52.49 | 4.40% | 52.49 | 4.40% | `node:internal/modules/cjs/loader:1670` |
| `getNearestParentPackageJSONType` | nodeRuntime | 33.98 | 2.85% | 33.98 | 2.85% | `native:-1` |
| `(garbage collector)` | gc | 33.46 | 2.80% | 33.46 | 2.80% | `native:-1` |
| `(program)` | nodeRuntime | 30.20 | 2.53% | 30.20 | 2.53% | `native:-1` |
| `TLSSocket._start` | nodeRuntime | 28.31 | 2.37% | 28.31 | 2.37% | `node:internal/tls/wrap:1266` |
| `final` | nodeRuntime | 28.22 | 2.36% | 28.22 | 2.36% | `node:internal/streams/transform:125` |
| `compileForInternalLoader` | nodeRuntime | 27.35 | 2.29% | 56.72 | 4.75% | `node:internal/bootstrap/realm:384` |
| `parse` | nodeRuntime | 27.25 | 2.28% | 27.25 | 2.28% | `node:url:175` |
| `isIPv6` | nodeRuntime | 23.29 | 1.95% | 23.29 | 1.95% | `node:internal/net:39` |
| `(anonymous)` | nodeRuntime | 17.96 | 1.50% | 17.96 | 1.50% | `node:zlib:0` |
| `createSecureContext` | nodeRuntime | 17.84 | 1.49% | 21.23 | 1.78% | `node:internal/tls/common:95` |
| `request` | nodeRuntime | 15.18 | 1.27% | 80.58 | 6.75% | `node:https:765` |
| `mkdir` | nodeRuntime | 14.44 | 1.21% | 14.44 | 1.21% | `native:-1` |
| `Writable` | nodeRuntime | 11.15 | 0.93% | 11.15 | 0.93% | `node:internal/streams/writable:391` |
| `connect` | nodeRuntime | 10.83 | 0.91% | 54.97 | 4.60% | `node:internal/tls/wrap:1947` |

### Top functions by total (inclusive) time (non-idle)

| Function | Category | Total (ms) | Total (%) | Self (ms) | Location |
| --- | --- | ---: | ---: | ---: | --- |
| `(anonymous)` | nodeRuntime | 177.31 | 14.85% | 0.00 | `node:internal/main/run_main_module:0` |
| `executeUserEntryPoint` | nodeRuntime | 152.33 | 12.76% | 0.00 | `node:internal/modules/run_main:156` |
| `check` | dependencies | 131.38 | 11.00% | 0.00 | `file:///app/node_modules/prisma/build/child.js:82826` |
| `(anonymous)` | nodeRuntime | 118.35 | 9.91% | 0.00 | `node:internal/modules/cjs/loader:1877` |
| `(anonymous)` | nodeRuntime | 118.35 | 9.91% | 0.00 | `node:internal/modules/cjs/loader:1489` |
| `(anonymous)` | nodeRuntime | 118.35 | 9.91% | 0.00 | `node:internal/modules/cjs/loader:1192` |
| `wrapModuleLoad` | nodeRuntime | 118.35 | 9.91% | 0.00 | `node:internal/modules/cjs/loader:236` |
| `(anonymous)` | nodeRuntime | 115.63 | 9.69% | 0.00 | `node:internal/modules/cjs/loader:1730` |
| `(anonymous)` | dependencies | 114.81 | 9.62% | 3.30 | `file:///app/node_modules/prisma/build/child.js:82312` |
| `fetch` | dependencies | 114.81 | 9.62% | 0.00 | `file:///app/node_modules/prisma/build/child.js:82302` |
| `request` | nodeRuntime | 80.58 | 6.75% | 15.18 | `node:https:765` |
| `emit` | nodeRuntime | 79.49 | 6.66% | 1.87 | `node:events:465` |
| `addRequest` | nodeRuntime | 65.40 | 5.48% | 0.00 | `node:_http_agent:372` |
| `addRequest` | nodeRuntime | 65.40 | 5.48% | 0.00 | `node:https:485` |
| `ClientRequest` | nodeRuntime | 65.40 | 5.48% | 0.00 | `node:_http_client:190` |

### Top non-idle call stacks

- **52.49 ms (4.40%):** `(anonymous) (node:internal/modules/cjs/loader:1192) -> (anonymous) (node:internal/modules/cjs/loader:1489) -> (anonymous) (node:internal/modules/cjs/loader:1877) -> (anonymous) (node:internal/modules/cjs/loader:1730) -> wrapSafe (node:internal/modules/cjs/loader:1670)`
- **33.98 ms (2.85%):** `(anonymous) (node:internal/main/run_main_module:0) -> executeUserEntryPoint (node:internal/modules/run_main:156) -> shouldUseESMLoader (node:internal/modules/run_main:63) -> getNearestParentPackageJSONType (native:-1)`
- **33.46 ms (2.80%):** `(garbage collector) (native:-1)`
- **30.20 ms (2.53%):** `(program) (native:-1)`
- **28.31 ms (2.37%):** `afterConnectMultiple (node:net:1691) -> afterConnect (node:net:1590) -> emit (node:events:465) -> onceWrapper (node:events:627) -> TLSSocket._start (node:internal/tls/wrap:1266)`
- **28.22 ms (2.36%):** `onend (node:internal/streams/readable:945) -> Writable.end (node:internal/streams/writable:807) -> finishMaybe (node:internal/streams/writable:927) -> prefinish (node:internal/streams/writable:905) -> final (node:internal/streams/transform:125)`
- **26.07 ms (2.18%):** `(anonymous) (file:///app/node_modules/prisma/build/child.js:82312) -> Request (file:///app/node_modules/prisma/build/child.js:82061) -> parseURL (file:///app/node_modules/prisma/build/child.js:82022) -> urlParse (node:url:132) -> parse (node:url:175)`
- **17.96 ms (1.50%):** `loadBuiltinWithHooks (node:internal/modules/cjs/loader:1158) -> loadBuiltinModule (node:internal/modules/helpers:112) -> compileForPublicLoader (node:internal/bootstrap/realm:331) -> compileForInternalLoader (node:internal/bootstrap/realm:384) -> (anonymous) (node:zlib:0)`

## Profile: `CPU.20261215.171453.1.0.001.cpuprofile`

- **Sampling duration:** 131976.93 ms
- **Total sampled CPU time:** 131976.74 ms (38538 samples)
- **Active (non-idle) CPU time:** 72375.55 ms
- **Breakdown:** application 1342.66 ms (1.02%), dependencies 27644.53 ms (20.95%), Node runtime/native 24537.04 ms (18.59%), GC 18851.33 ms (14.28%), idle 59601.19 ms (45.16%).
- **Logging cost (`pino` / `sonic-boom` / `shared/logger` stacks only, excluding HTTP sockets):** 4809.45 ms (3.64% of total sampled time, 6.65% of active CPU time).
- **HTTP socket I/O cost (`node:_http_*` / `node:net` / `Socket._write*`, excluding logging):** 16869.07 ms (12.78% of total sampled time, 23.31% of active CPU time).

### Top functions by self time (non-idle)

| Function | Category | Self (ms) | Self (%) | Total (ms) | Total (%) | Location |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `(garbage collector)` | gc | 18851.33 | 14.28% | 18851.33 | 14.28% | `native:-1` |
| `writev` | nodeRuntime | 7419.32 | 5.62% | 7419.32 | 5.62% | `native:-1` |
| `serialize` | dependencies | 6661.65 | 5.05% | 6662.95 | 5.05% | `file:///app/node_modules/fastify/lib/reply.js:1085` |
| `writeString` | nodeRuntime | 3445.67 | 2.61% | 3445.67 | 2.61% | `native:-1` |
| `parseEngineResponse` | dependencies | 2439.20 | 1.85% | 2439.20 | 1.85% | `file:///app/node_modules/@prisma/client/runtime/library.js:111` |
| `Te` | dependencies | 2061.23 | 1.56% | 2188.16 | 1.66% | `file:///app/node_modules/@prisma/client/runtime/library.js:28` |
| `Ka` | dependencies | 2003.66 | 1.52% | 3986.86 | 3.02% | `file:///app/node_modules/@prisma/client/runtime/library.js:30` |
| `onResFinished` | dependencies | 1963.01 | 1.49% | 2434.26 | 1.84% | `file:///app/node_modules/fastify/lib/reply.js:977` |
| `mkdir` | nodeRuntime | 1868.60 | 1.42% | 1869.92 | 1.42% | `native:-1` |
| `(program)` | nodeRuntime | 1759.34 | 1.33% | 1759.34 | 1.33% | `native:-1` |
| `(anonymous)` | dependencies | 1716.76 | 1.30% | 1829.60 | 1.39% | `file:///app/node_modules/@prisma/client/runtime/library.js:110` |
| `Gn` | dependencies | 1230.29 | 0.93% | 5996.19 | 4.54% | `file:///app/node_modules/@prisma/client/runtime/library.js:30` |
| `Vr` | dependencies | 1066.32 | 0.81% | 2383.67 | 1.81% | `file:///app/node_modules/@prisma/client/runtime/library.js:109` |
| `openFileHandle` | nodeRuntime | 823.06 | 0.62% | 823.14 | 0.62% | `native:-1` |
| `writevGeneric` | nodeRuntime | 785.35 | 0.60% | 8644.12 | 6.55% | `node:internal/stream_base_commons:120` |

### Top functions by total (inclusive) time (non-idle)

| Function | Category | Total (ms) | Total (%) | Self (ms) | Location |
| --- | --- | ---: | ---: | ---: | --- |
| `(garbage collector)` | gc | 18851.33 | 14.28% | 18851.33 | `native:-1` |
| `Reply.send` | dependencies | 16761.21 | 12.70% | 45.30 | `file:///app/node_modules/fastify/lib/reply.js:155` |
| `preSerializationHook` | dependencies | 16585.65 | 12.57% | 44.46 | `file:///app/node_modules/fastify/lib/reply.js:523` |
| `preSerializationHookEnd` | dependencies | 16541.19 | 12.53% | 7.90 | `file:///app/node_modules/fastify/lib/reply.js:537` |
| `(anonymous)` | dependencies | 10734.62 | 8.13% | 114.03 | `file:///app/node_modules/fastify/lib/wrap-thenable.js:13` |
| `onSendEnd` | dependencies | 9871.10 | 7.48% | 118.13 | `file:///app/node_modules/fastify/lib/reply.js:598` |
| `onSendHook` | dependencies | 9869.51 | 7.48% | 52.16 | `file:///app/node_modules/fastify/lib/reply.js:564` |
| `processTicksAndRejections` | nodeRuntime | 9431.54 | 7.15% | 220.40 | `node:internal/process/task_queues:70` |
| `writePayload` | dependencies | 9254.92 | 7.01% | 64.69 | `file:///app/node_modules/fastify/lib/reply.js:717` |
| `end` | nodeRuntime | 9182.86 | 6.96% | 63.86 | `node:_http_outgoing:1086` |
| `Writable.uncork` | nodeRuntime | 8881.25 | 6.73% | 39.24 | `node:internal/streams/writable:519` |
| `clearBuffer` | nodeRuntime | 8839.84 | 6.70% | 44.31 | `node:internal/streams/writable:743` |
| `doWrite` | nodeRuntime | 8797.70 | 6.67% | 25.41 | `node:internal/streams/writable:586` |
| `Socket._writev` | nodeRuntime | 8772.29 | 6.65% | 36.75 | `node:net:972` |
| `Socket._writeGeneric` | nodeRuntime | 8722.00 | 6.61% | 58.20 | `node:net:935` |

### Top non-idle call stacks

- **18851.33 ms (14.28%):** `(garbage collector) (native:-1)`
- **5815.31 ms (4.41%):** `(anonymous) (file:///app/node_modules/fastify/lib/wrap-thenable.js:13) -> Reply.send (file:///app/node_modules/fastify/lib/reply.js:155) -> preSerializationHook (file:///app/node_modules/fastify/lib/reply.js:523) -> preSerializationHookEnd (file:///app/node_modules/fastify/lib/reply.js:537) -> serialize (file:///app/node_modules/fastify/lib/reply.js:1085)`
- **3207.98 ms (2.43%):** `doWrite (node:internal/streams/writable:586) -> Socket._writev (node:net:972) -> Socket._writeGeneric (node:net:935) -> writevGeneric (node:internal/stream_base_commons:120) -> writev (native:-1)`
- **2878.37 ms (2.18%):** `doWrite (node:internal/streams/writable:586) -> Socket._writev (node:net:972) -> Socket._writeGeneric (node:net:935) -> writevGeneric (node:internal/stream_base_commons:120) -> writev (native:-1)`
- **2428.24 ms (1.84%):** `request (file:///app/node_modules/@prisma/client/runtime/library.js:111) -> parseEngineResponse (file:///app/node_modules/@prisma/client/runtime/library.js:111)`
- **2211.39 ms (1.68%):** `wrapper (node:fs:806) -> SonicBoom.release (file:///app/node_modules/sonic-boom/index.js:174) -> actualWrite (file:///app/node_modules/sonic-boom/index.js:635) -> write (node:fs:805) -> writeString (native:-1)`
- **1963.01 ms (1.49%):** `afterWrite (node:internal/streams/writable:698) -> callback (node:internal/streams/writable:763) -> onFinish (node:_http_outgoing:1081) -> emit (node:events:465) -> onResFinished (file:///app/node_modules/fastify/lib/reply.js:977)`
- **1841.47 ms (1.40%):** `(anonymous) (file:///app/dist/profiling/runtimeMetrics.js:42) -> mkdir (node:internal/fs/promises:846) -> mkdir (native:-1)`

