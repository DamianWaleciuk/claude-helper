# session-helper

Plugin do Claude Code. Każda funkcja to osobny feature w `src/features/`.

## Feature: usage

Pokazuje, za ile zresetuje się limit sesji (5 h) i limit tygodniowy, ile z nich zużyto oraz jak pełny jest kontekst bieżącej sesji.

- **Terminal:** wiersz pod polem promptu, pod własnym status line, jeśli jest ustawiony.
- **Aplikacja desktopowa i VS Code:** pasek nad polem promptu (pod nim te aplikacje nie mają miejsca na status line).

Dane pochodzą z samego Claude Code, plugin nie łączy się z siecią. Limity są widoczne tylko na subskrypcji. Odczyt odświeża się po każdej turze, a odliczanie co 30 s. Ostatnie limity są wspólne dla wszystkich sesji.

## Praca nad pluginem

```
npm install              # raz po sklonowaniu, włącza też hook wersji
claude --plugin-dir .    # uruchomienie z tego folderu
npm run check            # typy, walidacja i testy
```

Architektura, dodawanie feature'ów i wersjonowanie: [CLAUDE.md](CLAUDE.md).
