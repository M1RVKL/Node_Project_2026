.PHONY: install up down db-migrate db-test-prepare build lint format format-check test test-unit test-integration test-e2e coverage mutation seed-load load profile

install:
	npm install

up:
	docker compose up -d

down:
	docker compose down

db-migrate:
	npx prisma migrate deploy

db-test-prepare:
	npx tsx scripts/prepare-test-db.ts

build:
	npm run build

lint:
	npm run lint

format:
	npx prettier --write "src/**/*.ts" "e2e/**/*.ts" "scripts/**/*.ts"

format-check:
	npm run format:check

test:
	npx tsx scripts/prepare-test-db.ts --bootstrap-env
	npm run build
	npm run test:unit
	npm run test:integration
	npm run test:e2e

test-unit:
	npm run test:unit

test-integration:
	npm run test:integration

test-e2e:
	npm run test:e2e

coverage:
	npm run test:coverage

mutation:
	npm run mutation

seed-load:
	npm run seed:load

load:
	npm run load:test

profile:
	npx prisma generate
	npm run build
	node --experimental-strip-types scripts/profile.ts
