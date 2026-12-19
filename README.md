# session-helper

Plugin do Claude Code: kontekst, limity i zużycie tokenów zawsze pod ręką.

## Co pokazuje

- **Kontekst:** ile zajmuje bieżąca rozmowa. Kreska na pasku to miejsce, w którym ruszy auto-compact (nigdy nie przecina liczby, więc może stać tuż obok niej). Pasek robi się żółty, gdy zostało do niego 20 tys. tokenów, i czerwony przy 5 tys.
- **Agenci:** gdy pracują, najpełniejszy kontekst wśród nich i ich liczba. Po otwarciu rozmowy agenta panel pokazuje jego kontekst (VS Code i aplikacja desktopowa).
- **Sesja i tydzień:** zużycie limitów i czas do resetu. Tylko na subskrypcji.
- **Fable** (i inne modele z własnym limitem tygodniowym): tylko jeśli Twoje konto ma taki limit. Na planie bez niego nie ma ani paska, ani przełącznika w ustawieniach.

Gdzie: w terminalu wiersz pod polem promptu, pod własnym status line; w VS Code panel z trzema kartami (Limity, Statystyki, Ustawienia); w aplikacji desktopowej mały panel, a statystyki i ustawienia przez komendę. Wszystko mieści się w jednej linii, a paski zwężają się razem z oknem.

## Komenda

```
/limits                  panel
/limits stats            statystyki
/limits settings         ustawienia
/limits language pl      język: en, pl, de, es, fr, ja, pt
```

**Statystyki:** ile zostało do auto-compactu, prognoza, czy limit wystarczy do resetu, tokeny w tej sesji, dziś i z 7 dni plan konta oraz szacunkowy koszt sesji. Tokeny są liczone od zainstalowania pluginu. Prognoza zakłada zużycie w takim tempie jak od początku okna limitu.

**Ustawienia** są wspólne dla wszystkich okien: język, widoczne paski, liczby i kreska auto-compactu, procent zużyty albo pozostały, odliczanie albo godzina resetu, pełne albo skrócone nazwy, szerokość i kolory pasków (także dla daltonistów), próg ostrzeżeń. Na dole karty jest podgląd na żywo.

**Ustawienia samego Claude Code** są w tej samej karcie: auto-compact (włączony, także w bezczynności, rozmiar okna), model, domyślne uprawnienia, styl odpowiedzi, wznawianie po resecie limitu, podpowiedzi promptów, czas odpowiedzi i porady. Kliknięcie zmienia ustawienia Claude Code na stałe, tak jak `/config` i `/autocompact`. Okno auto-compactu zapisuje się osobno dla każdego modelu, a kliknięte w trakcie odpowiedzi zmieni się po jej zakończeniu. Ustawień zablokowanych w Claude Code nie ma na liście.

Dane pochodzą z samego Claude Code i zostają na tym komputerze. Co 5 minut (raz dla wszystkich okien) plugin uruchamia w tle `claude -p /usage`, które pyta Anthropic o aktualne limity. Nie działa przy tym żaden model, więc nie zużywa to tokenów ani limitu. Z danych konta zapisywana jest tylko nazwa planu.

## Praca nad pluginem

```
npm install              # raz po sklonowaniu, włącza też hook wersji
claude --plugin-dir .    # uruchomienie z tego folderu
npm run check            # typy, walidacja i testy
```

Architektura, dodawanie feature'ów i wersjonowanie: [CLAUDE.md](CLAUDE.md).
