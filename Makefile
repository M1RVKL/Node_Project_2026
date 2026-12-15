.PHONY: install up down db-migrate build lint format format-check test test-unit test-integration test-e2e coverage mutation seed-load load profile

install:
	npm install

up:
	docker compose up -d

down:
	docker compose down

db-migrate:
	npx prisma migrate deploy

build:
	npm run build

lint:
	npm run lint

format:
	npx prettier --write "src/**/*.ts" "e2e/**/*.ts" "scripts/**/*.ts"

format-check:
	npm run format:check

test:
	docker compose up -d
	@echo "Waiting for PostgreSQL to be ready..."
	@i=0; until docker compose exec -T postgres pg_isready -U postgres -d tournament_test >/dev/null 2>&1; do \
		i=$$((i + 1)); \
		if [ "$$i" -ge 30 ]; then \
			echo "PostgreSQL did not become ready in time" >&2; \
			exit 1; \
		fi; \
		sleep 1; \
	done
	node --env-file=.env.test ./node_modules/prisma/build/index.js migrate deploy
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
