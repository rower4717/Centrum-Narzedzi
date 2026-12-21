# Centrum narzędzi — instrukcja awaryjna

## Najważniejsza zasada
Strona jest na GitHub Pages; nie wymaga serwera, Dockera, Proxmoxa ani instalacji. Pliki aplikacji nie są kopiowane. Tokeny i hasło nie znajdują się w kodzie publicznym.

## 1. Brak danych, nieaktualne statystyki
Wejdź w [Actions](https://github.com/rower4717/Centrum-Narzedzi/actions/workflows/centrum-sync.yml). Wybierz **Run workflow → main → Run workflow**. Po zielonym wyniku odśwież panel. Harmonogram synchronizuje raport co 3 godziny (GitHub może opóźniać zaplanowane uruchomienia). Nie wklejaj tokenu na stronie.

## 2. Token wygasł lub został unieważniony
Wygeneruj nowy fine-grained personal access token na koncie, którego dane mają być odczytywane. Wszystkie własne repozytoria, uprawnienia wyłącznie do odczytu: Metadata, Actions, Plan.
W [Actions secrets](https://github.com/rower4717/Centrum-Narzedzi/settings/secrets/actions) zaktualizuj właściwy sekret: GH_TOKEN_ROWER4717 lub GH_TOKEN_TOPOLA0. Nie dodawaj tokenu do plików. Uruchom synchronizację.
Nie potrzeba hasła panelu w publicznym repozytorium. Synchronizacja korzysta z publicznego klucza stats-key.json.

## 3. Awaria nowej wersji — szybki rollback
W [Settings → Pages](https://github.com/rower4717/Centrum-Narzedzi/settings/pages) zmień Source na **Deploy from a branch**, wybierz **main** i **/ (root)**, kliknij Save. Główny katalog zachowuje poprzednią samodzielną wersję: index.html, style.css, panel.js, config.enc.json. Po zakończeniu ponownej publikacji będzie działać poprzedni panel (w nim token nie jest zapamiętywany, więc to tylko rozwiązanie awaryjne).
Jeśli harmonogram po powrocie ciągle uruchamia synchronizację, w Actions wybierz workflow → menu ⋯ → Disable workflow. Po naprawie włącz workflow ponownie, wybierz Pages → GitHub Actions i uruchom synchronizację.

## 4. Aktualizacja i przywracanie kodu
W historii commitów repozytorium są poprzednie wersje plików. Nie usuwaj repozytorium ani pliku config.enc.json. Przed zmianami w automatyzacji sprawdź testy: node --test automation/test.mjs.
Kod nowej wersji znajduje się w katalogu automation; statystyki z GitHuba są szyfrowane w trakcie workflow. Wdrożenie publikuje tylko interfejs, zaszyfrowaną konfigurację i zaszyfrowany raport.
Stan sekretów jest utrzymywany osobno od kodu i nie jest częścią historii commitów; istniejących sekretów nie można odczytać z powrotem. Przechowuj własne hasło i daty ważności tokenów w menedżerze haseł.

## 5. Utrata hasła do panelu
Nie da się odszyfrować config.enc.json bez prawidłowego hasła. Źródłowa lista odnośników pozostaje w prywatnym repozytorium, z którego można wygenerować nowy zaszyfrowany plik. Ustaw nowe hasło w prywatnym procesie szyfrowania konfiguracji. Opublikuj config.enc.json i stats-key.json jednocześnie, po czym uruchom synchronizację. Nie publikuj źródłowej listy odnośników ani tokenów.

## Adres panelu
https://rower4717.github.io/Centrum-Narzedzi/

Nie zmieniaj widoczności istniejących prywatnych repozytoriów. Przy awarii panelu wszystkie niezależne projekty nadal działają.
