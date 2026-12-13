# Ausbildungsportal als Container – Bauen und Starten: docker compose up -d --build

# Node 26 (LTS, Sicherheitsupdates bis April 2029). Die Version steht ausgeschrieben, damit Dependabot sie aktuell hält;
# ein Wechsel der Hauptversion geschieht von Hand – zusammen mit der CI, „engines“ in package.json und @types/node.
# Das Basisabbild ist per Digest festgelegt (Lieferkette): Ein umgebogener Tag ändert nichts; Dependabot hebt den Digest.

# ---------- 1. Oberfläche bauen ----------
FROM node:26-alpine@sha256:86e5f875d14818ce8131f24a3e8936c20694140045b8f03b645e60534852424e AS build
WORKDIR /app
# genau die Versionen aus package-lock.json, mit Prüfsumme – nichts wird neu aufgelöst
COPY package.json package-lock.json ./
# Playwright (nur für die E2E-Tests) soll hier keinen Browser herunterladen
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# ---------- 2. Laufzeit ----------
FROM node:26-alpine@sha256:86e5f875d14818ce8131f24a3e8936c20694140045b8f03b645e60534852424e
# tzdata: Datumsangaben („heute“, Sicherungen) in deutscher Zeit
# su-exec: das Startskript wechselt damit von root zum Benutzer „node“
RUN apk add --no-cache tzdata su-exec
ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    DATA_DIR=/app/data \
    CONTENT_DIR=/app/content \
    LERN_DIR=/app/lerninhalte \
    TZ=Europe/Berlin
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY --from=build /app/dist ./dist
COPY server ./server
COPY scripts ./scripts
COPY content ./content
COPY CHANGELOG.md tsconfig.json ./
COPY --chmod=755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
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
