# Centrum Narzędzi

Statyczna strona GitHub Pages. Dane konfiguracyjne i raporty rozliczeń są szyfrowane; odszyfrowanie odbywa się w przeglądarce.

## Synchronizacja automatyczna

W Actions secrets publicznego *repozytorium Centrum-Narzedzi* ustaw indywidualne tokeny tylko do odczytu GH_TOKEN_ROWER4717 i później GH_TOKEN_TOPOLA0. Nie zapisuj tokenów w plikach. Nie wstawiaj do repo żadnych prywatnych danych w postaci jawnej.
W ustawieniach Pages wybierz GitHub Actions. Workflow Centrum narzędzi - synchronizacja i publikacja pobiera raporty co 3 godziny, z użyciem tokenów przechowywanych jako tajne dane GitHub Actions, i generuje zaszyfrowany stats.enc.json przy użyciu publicznego klucza stats-key.json. Hasło panelu i prywatny klucz nie są przekazywane publicznemu workflow. Tokeny nie są publikowane ani wymagane w przeglądarce. Ponowienie na żądanie: Actions → uruchom workflow. Standardowa kompilacja w publicznym repo nie zużywa prywatnego limitu compute.

Po dodaniu kolejnego konta do zaszyfrowanej konfiguracji dodaj dedykowany sekret, login na liście GH_ACCOUNTS i odpowiednią linię env w centrum-sync.yml. Przy zmianie hasła wygeneruj w prywatnym repozytorium nową zaszyfrowaną konfigurację i publiczny klucz, opublikuj oba pliki w jednym commicie i uruchom workflow. Sekret PANEL_PASSWORD istnieje wyłącznie w prywatnym procesie tworzenia konfiguracji, a stary zbędny sekret o tej nazwie w publicznym repo nie jest używany.
