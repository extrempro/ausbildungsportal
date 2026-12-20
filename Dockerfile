# Ausbildungsportal als Container – Bauen und Starten: docker compose up -d --build

# Node 26 (LTS, Sicherheitsupdates bis April 2029). Die Version steht ausgeschrieben, damit Dependabot sie aktuell hält;
# ein Wechsel der Hauptversion geschieht von Hand – zusammen mit der CI, „engines“ in package.json und @types/node.
# Hebt Dependabot das Abbild, bleiben die CI (node-version) und „engines“ stehen – bei einem Sicherheitsupdate von Hand mitziehen.
# Das Basisabbild ist per Digest festgelegt (Lieferkette): Ein umgebogener Tag ändert nichts; Dependabot hebt den Digest.

# ---------- 1. Oberfläche bauen ----------
FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
WORKDIR /app
# genau die Versionen aus package-lock.json, mit Prüfsumme – nichts wird neu aufgelöst
COPY package.json package-lock.json ./
# Playwright (nur für die E2E-Tests) soll hier keinen Browser herunterladen
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# ---------- 2. Pakete für die Laufzeit (ohne Entwicklungspakete) ----------
FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS pakete
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# ---------- 3. Laufzeit ----------
FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33
# tzdata: Datumsangaben („heute“, Sicherungen) in deutscher Zeit
# su-exec: das Startskript wechselt damit von root zum Benutzer „node“
# apk upgrade: Korrekturen für Pakete des Basisabbilds, die jünger sind als das Abbild selbst (hier busybox samt wget).
# Bewusst nur die genannten Pakete – alles Übrige bleibt, wie der Digest es festlegt. Meldet Trivy am Abbild ein
# weiteres Paket mit Korrektur, kommt es hier dazu; liefert ein neues Basisabbild die Korrektur mit, kann es wieder weg.
RUN apk upgrade --no-cache busybox busybox-binsh ssl_client \
    && apk add --no-cache tzdata su-exec
ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    DATA_DIR=/app/data \
    CONTENT_DIR=/app/content \
    LERN_DIR=/app/lerninhalte \
    TZ=Europe/Berlin
WORKDIR /app

# Ohne npm im fertigen Abbild: Die App braucht es nicht, und das mitgelieferte npm bringt eigene Pakete mit
# (z. B. tar), die Trivy sonst als Lücken meldet. Sicherung und Notfall-Reset haben eigene Befehle (unten).
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg

COPY package.json package-lock.json ./
COPY --from=pakete /app/node_modules ./node_modules

COPY --from=build /app/dist ./dist
COPY server ./server
COPY scripts ./scripts
COPY content ./content
COPY CHANGELOG.md tsconfig.json ./
COPY --chmod=755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
# Befehle für den Betrieb im Container: docker compose exec app backup | admin-reset [benutzer]
RUN printf '#!/bin/sh\ncd /app && exec node_modules/.bin/tsx scripts/backup.ts "$@"\n' > /usr/local/bin/backup \
    && printf '#!/bin/sh\ncd /app && exec node_modules/.bin/tsx scripts/admin-reset.ts "$@"\n' > /usr/local/bin/admin-reset \
    && chmod 755 /usr/local/bin/backup /usr/local/bin/admin-reset
# Windows-Zeilenenden im Startskript entfernen, falls die Datei unter Windows bearbeitet wurde
RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh \
    && mkdir -p /app/data \
    && chown -R node:node /app/data

# Kein USER hier: Das Startskript beginnt als root, richtet bei Bedarf die Rechte am Datenordner
# und startet die App dann als Benutzer „node“ (UID 1000). Die App selbst läuft nie als root.
EXPOSE 3000
VOLUME ["/app/data"]
# bewusst ohne USER (siehe oben) – Ausnahme in .trivyignore und in .github/workflows/sicherheit.yml (Opengrep)
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health > /dev/null || exit 1

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node_modules/.bin/tsx", "server/index.ts", "--production"]
