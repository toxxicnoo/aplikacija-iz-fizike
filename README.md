# FizikaLab — aplikacija iz fizike

Aplikacija za obradu laboratorijskih vežbi iz fizike: tabela merenja sa formulama, račun grešaka (metod maksimalne greške), grafik na milimetarskom papiru sa nagibom, konačan rezultat i izveštaj za štampu (PDF).

## Pokretanje (Next.js verzija)

```bash
pnpm install
pnpm dev
```

Za produkciju: `pnpm build`, zatim `pnpm start`.

## Struktura

- `app/`, `components/fizika-lab/`, `lib/fizika.ts` — React/Next.js aplikacija
- `html-verzija/index.html` — samostalna verzija u jednom HTML fajlu (otvara se direktno u browseru)

Podaci se čuvaju lokalno u browseru (localStorage), a vežba se može sačuvati i otvoriti kao `.fizlab.json` fajl.
