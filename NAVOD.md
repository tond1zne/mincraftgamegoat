# Nasazení krok za krokem
1. Založ účet na github.com, vytvoř **private** repozitář a tlačítkem „uploading an existing file“ do něj přetáhni rozbalený obsah ZIPu (složky api, lib a soubory).
2. Na neon.com se zaregistruj → New project → region **Frankfurt**. V nastavení compute dej maximum **0.25 CU**. Přes **Connect** zkopíruj connection string (`postgresql://…`).
3. Na vercel.com se přihlas přes GitHub → Add New → Project → vyber repozitář.
4. Před Deploy přidej Environment Variables:
   - `DATABASE_URL` = text z Neonu
   - `APP_SECRET` = dlouhý náhodný text (40+ znaků), nikomu ho neukazuj
   - `SEASON_START`, `SEASON_END`, např. `2027-01-01T00:00:00+01:00`
   - volitelně `BOSSES`, např. `{"minecraft:ender_dragon":1,"minecraft:wither":1}` (bez toho platí 4 bossové z modu)
5. Klikni Deploy. Tabulky se vytvoří samy. Otevři adresu `https://….vercel.app`, založ účet a tým, vygeneruj kód.
6. Na herním serveru v `uhardcore/config.json` nastav `webUrl` na tuto adresu a restartuj. Ve hře `/uh login <kód>`.

Po změně proměnných dej ve Vercelu Redeploy.

## Administrace
Ve Vercelu přidej proměnnou `ADMIN_PASSWORD` (dlouhé heslo) a dej Redeploy. Potom otevři `/admin`: schvalování a zneplatnění RUNů, soutěžní období, bossové, hashe, podezřelé události, týmy a hesla.

## Kapacita zdarma (odhad, zátěž neměřena)
- Jeden běžící server = asi 720 požadavků za hodinu (v boji víc).
- Vercel Hobby: 1 000 000 volání a 4 hodiny CPU měsíčně. Počítej zhruba s 1 000 serverohodinami.
- Neon Free: 100 CU-hodin = asi 400 hodin bdělé databáze měsíčně (~13 h denně), ať hraje jeden tým nebo víc.
- Příklad: 5 týmů × 6 h denně vyjde na 900 serverohodin. Asi 10 týmů naráz by neměl být problém, pokud hrají kratší dobu.
- Vypínej servery, když se nehraje: i pozastavený server dál posílá data.
- Vercel Hobby je jen pro nekomerční použití (žádné startovné ani reklamy).

## Vyzkoušení na počítači
    npm install
    npm test
