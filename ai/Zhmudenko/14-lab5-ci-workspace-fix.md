Онови `.github/workflows/ci.yml` для підтримки локального workspace-пакета `@node-project/registration` на чистому checkout:

1. У джобі `lint-and-style` додай крок `Build workspace packages` із командою `npm run build:workspaces` безпосередньо перед кроком `Typecheck` (`npx tsc --noEmit`), щоб `tsc --noEmit` бачив згенеровані декларації `packages/registration/dist/index.d.ts`.
2. НЕ змінюй джоби `commitlint` та `build-and-test` (у `build-and-test` уже викликається `npm run build`, який виконує `build:workspaces`).
3. Перевір, що чистий сценарій працює: видали `packages/registration/dist`, потім виконай `npm run build:workspaces && npx tsc --noEmit` і покажи результат.