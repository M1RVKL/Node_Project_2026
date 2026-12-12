
.PHONY: install up down db-migrate lint format

install:
	npm install

up:
	docker compose up -d

down:
	docker compose down


lint:
	npm run lint

format:
	npx prettier --write "src/**/*.ts"

test-unit:
	npm run test:unit

coverage:
	npm run test:coverage

mutation:
	npm run mutation