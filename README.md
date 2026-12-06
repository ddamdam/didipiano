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

## Dwa łatwe tematy filmowe

Aby przygotować je w lokalnej bibliotece, utwórz katalog `.local/sheets` i zapisz w nim dwa pliki źródłowe.

| Plik | Opracowanie i ćwiczenie |
|---|---|
| `time-inception.pdf` | „Time” z *Incepcji*, takty 9–24 w uproszczeniu na melodię z basem, 64 BPM. [Nuty Anne Ku](https://www.anneku.com/scores/time_inception_easy_piano.pdf) |
| `now-we-are-free.pdf` | „Now We Are Free” z *Gladiatora*, pierwsza fraza w tempie ćwiczebnym 96 BPM. Melodia pochodzi z partii fletu, a bas z partii marimby w opracowaniu Jorge Benayasa i Ester López. [Nuty Listen Play Create](https://listenplaycreate.wordpress.com/wp-content/uploads/2019/03/now-we-are-free-lisa-gerrard-hans-zimmer.pdf) |

Po instalacji bibliotek odczytu partytur wykonaj `python -m pip install --target .tools/score-python pymupdf`, a następnie `python scripts/prepare-zimmer.py`. Odśwież bibliotekę w przeglądarce. Skrypt jest przeznaczony dla wskazanych wydań PDF. Publiczna biblioteka zawiera gotowe ćwiczenia „Interstellar”, „Time” i „Now We Are Free”. Kupiony aranż Piano Beginner otwiera się osobistym linkiem. Po otwarciu linku lub jednorazowym wpisaniu kodu przeglądarka pobiera ćwiczenie z Vercela i zapisuje je na urządzeniu. Bibliotekę otwiera przycisk z tytułem w lewym górnym rogu poziomego ekranu gry.

## Kolejne tematy do gry

| Ćwiczenie | Fragment i tempo ćwiczebne | Materiał odniesienia |
|---|---|---|
| Davy Jones | 16 taktów tematu pozytywki, 3/4, ćwierćnuta = 84 | [Partytura Sophie Sauveterre](https://www.sophiesauveterre.com/wp-content/uploads/Davy-Jones-from-Pirates-of-the-Caribbean-Dead-Mans-Chest-Violin-and-Piano-Easy-Score-and-parts.pdf) |
| He’s a Pirate | 12 taktów głównego tematu, 6/8, ćwierćnuta z kropką = 80 | [Opracowanie Dimitrisa Theologitisa](https://electricodysseas.com/wp-content/uploads/2020/11/Hes-A-Pirate-easy-Piano.pdf) |
| Oogway Ascends | 8 taktów od wejścia melodii, 4/4, ćwierćnuta = 76 | [Opracowanie Patrika Pietschmanna](https://assets-global.website-files.com/5fcc62d86ada3843c072ce92/647897c8af3105a9809908ef_qLjLta8HZ7q4AWQmkGCwrkoHmkSX7f0i40B5E0WHeHo.pdf) |

Każda lekcja zawiera pojedynczą linię melodyczną i uproszczony akompaniament fortepianowy.

## Testy i brzmienie

Uruchom `node --test tests/*.test.mjs`, aby sprawdzić ocenianie rytmu i podpowiedzi palców. Informacje o użytych próbkach fortepianu znajdują się w [atrybucji Salamander Grand Piano](public/piano/CREDITS.txt).
