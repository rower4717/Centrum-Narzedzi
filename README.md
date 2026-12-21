# Centrum Narzędzi

Statyczna strona GitHub Pages. Dane konfiguracyjne i raporty rozliczeń są szyfrowane; odszyfrowanie odbywa się w przeglądarce.

## Synchronizacja automatyczna

W Actions secrets publicznego *repozytorium Centrum-Narzedzi* ustaw PANEL_PASSWORD (to samo hasło, które odblokowuje panel) oraz indywidualne tokeny tylko do odczytu GH_TOKEN_ROWER4717 i później GH_TOKEN_TOPOLA0. Nie zapisuj tokenów w plikach. Nie wstawiaj do repo żadnych prywatnych danych w postaci jawnej.
W ustawieniach Pages wybierz GitHub Actions. Workflow Centrum narzędzi - synchronizacja i publikacja pobiera raporty co 3 godziny, z użyciem tokenów przechowywanych jako tajne dane GitHub Actions, i generuje zaszyfrowany stats.enc.json. Tokeny nie są publikowane ani wymagane w przeglądarce. Ponowienie na żądanie: Actions → uruchom workflow. Standardowa kompilacja w publicznym repo nie zużywa prywatnego limitu compute.

Po dodaniu kolejnego konta do zaszyfrowanej konfiguracji dodaj dedykowany sekret i odpowiednią linię env w centrum-sync.yml. Przy zmianie hasła użyj nowej zaszyfrowanej konfiguracji i zmień sekret PANEL_PASSWORD, następnie uruchom workflow.
