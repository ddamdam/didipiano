# Didi Piano

Mobilne studio do nauki gry na pianinie w Next.js. Zagraj na klawiaturze ekranowej albo włącz mikrofon przy instrumencie. Tryb nauki czeka po pominięciu nuty. Tryb płynny utrzymuje tempo. „Posłuchaj” odtwarza obie ręce.

## Uruchomienie

Wymagany jest Node.js 22 i npm.

```sh
npm ci
npm run dev
```

Otwórz `http://localhost:3000`. Na telefonie w tej samej sieci Wi-Fi użyj adresu IP komputera i portu 3000. Do korzystania z mikrofonu na telefonie potrzebny jest HTTPS. Aplikację produkcyjną uruchom przez `npm run build` i `npm start`.

## Ćwiczenie z partyturą

Nuta i naciśnięty klawisz świecą na czerwono po błędnym dźwięku i na niebiesko po trafieniu. Komunikat obok odtwarzacza pokazuje zagraną i oczekiwaną nutę. Cyfry nad melodią podpowiadają palce prawej ręki od kciuka (1) do małego palca (5). Pogrubiona cyfra oznacza zmianę pozycji. Są to sugestie aplikacji. Metronom włącza się w ustawieniach gry. Domyślnie odliczanie jest tylko wizualne.

## Własne nuty

Na komputerze z Windows i Pythonem 3.11 uruchom w PowerShellu `./scripts/setup-score-reader.ps1`. Skrypt pobiera lokalny silnik Audiveris i biblioteki odczytu partytur. W aplikacji wybierz **Wgraj nuty** i podaj PDF, JPG lub PNG. Utworzone ćwiczenia są przechowywane w pamięci przeglądarki. Rozpoznawanie skanów może wymagać sprawdzenia rytmu i wysokości dźwięków.

## Biblioteka utworów

Podane czasy dotyczą tempa 1×, od początku utworu do wybrzmienia ostatniej zapisanej nuty. Utwory w katalogu mają co najmniej 60 sekund.

| Aranż | Czas | Materiał odniesienia |
|---|---|---|
| Interstellar | 3:34 | [Joyce Leong](https://joycemusic1.com/wp-content/uploads/2016/08/interstellar-main-theme.pdf) |
| Interstellar — Piano Beginner | 2:03 | Kupiony aranż dostępny z prywatnego linku lub po wpisaniu kodu. |
| Time | 1:00 | [Nuty Anne Ku](https://www.anneku.com/scores/time_inception_easy_piano.pdf) |
| Davy Jones | 1:05 | [Partytura Sophie Sauveterre](https://www.sophiesauveterre.com/wp-content/uploads/Davy-Jones-from-Pirates-of-the-Caribbean-Dead-Mans-Chest-Violin-and-Piano-Easy-Score-and-parts.pdf). Aranż ćwiczebny obejmuje 32 takty z rozwiniętym podkładem w drugiej części. |
| He’s a Pirate | 1:22 | [Opracowanie Dimitrisa Theologitisa](https://electricodysseas.com/wp-content/uploads/2020/11/Hes-A-Pirate-easy-Piano.pdf). 55 taktów ze wstępem, głównym tematem i przejściem do 3/4. |
| Oogway Ascends | 1:24 | [Opracowanie Patrika Pietschmanna](https://assets-global.website-files.com/5fcc62d86ada3843c072ce92/647897c8af3105a9809908ef_qLjLta8HZ7q4AWQmkGCwrkoHmkSX7f0i40B5E0WHeHo.pdf). 28 taktów w uproszczonym układzie na melodię i akompaniament. |

## Testy i brzmienie

Uruchom `node --test tests/*.test.mjs`, aby sprawdzić ocenianie rytmu i podpowiedzi palców. Informacje o użytych próbkach fortepianu znajdują się w [atrybucji Salamander Grand Piano](public/piano/CREDITS.txt).
