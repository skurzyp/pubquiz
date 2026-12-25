/**
 * Polish for the sentences the server sends or stores with a quiz. They stay English there, so
 * switching the language also translates messages saved earlier. Unknown ones are shown as they are.
 */
const EXACT: Record<string, string> = {
  // Progress
  "Choosing categories": "Wybieram kategorie",
  "Writing and checking the questions": "Piszę i sprawdzam pytania",
  "Reading your notes": "Czytam twoje uwagi",
  "Reading your feedback": "Czytam twoje uwagi",
  "Making your changes": "Wprowadzam zmiany",

  // The setup form
  "The youngest age can't be above the oldest.": "Najmłodsza osoba nie może być starsza od najstarszej.",
  "There are more music and film categories than categories in total.": "Kategorii muzycznych i filmowych jest więcej niż wszystkich razem.",

  // Requests
  "Couldn't reach the app. Check that it's still running, then try again.": "Brak połączenia z aplikacją. Sprawdź, czy nadal działa, i spróbuj ponownie.",
  "Something went wrong. Try again.": "Coś poszło nie tak. Spróbuj ponownie.",
  "This quiz doesn't exist.": "Ten quiz nie istnieje.",
  "The agent is already working on this quiz.": "Agent już pracuje nad tym quizem.",
  "Wait until the agent has finished, then edit.": "Poczekaj z edycją, aż agent skończy.",
  "There is no quiz here yet. Try generating it again.": "Nie ma tu jeszcze quizu. Spróbuj wygenerować go ponownie.",
  "This quiz is already written. Send your changes instead.": "Ten quiz jest już napisany. Wyślij prośby o zmiany.",
  "Those changes couldn't be read. Reload the page and try again.": "Nie udało się odczytać tych zmian. Odśwież stronę i spróbuj ponownie.",
  "Say what you'd like changed first.": "Najpierw napisz, co zmienić.",
  "The quiz has changed since you opened it. Reload the page and try again.": "Quiz zmienił się od czasu otwarcia strony. Odśwież ją i spróbuj ponownie.",
  "A team can't have more points than there are questions.": "Drużyna nie może mieć więcej punktów, niż jest pytań.",
  "There is no room for another team on the results slide.": "Na slajdzie z wynikami nie zmieści się więcej drużyn.",
  "Those scores couldn't be read. Reload the page and try again.": "Nie udało się odczytać tych punktów. Odśwież stronę i spróbuj ponownie.",
  "There's nothing to undo.": "Nie ma czego cofać.",
  "That's not the password.": "To nie jest właściwe hasło.",
  "This quiz was changed somewhere else in the meantime, so your change wasn't saved. You now see the newer version. Make your change again.": "Ktoś w międzyczasie zmienił ten quiz w innym miejscu, więc twoja zmiana nie została zapisana. Widzisz teraz nowszą wersję. Wprowadź zmianę jeszcze raz.",
  "You're logged out. Reload the page to log in again.": "Sesja wygasła. Odśwież stronę, żeby zalogować się ponownie.",
  "The clip has to end after it starts.": "Koniec nagrania musi być po początku.",
  "That doesn't look like a YouTube video link.": "To nie wygląda na link do filmu na YouTube.",
  "That video doesn't exist or can't be played outside YouTube.": "To wideo nie istnieje albo nie można go odtwarzać poza YouTube.",
  "No playable original of that song was found. Check the artist and title.": "Nie znaleziono oryginału tej piosenki do odtworzenia. Sprawdź wykonawcę i tytuł.",

  // The agent's work
  "The agent works only on the computer where it's signed in to Claude. Open the app there to write or change quizzes with it.": "Agent działa tylko na komputerze, na którym jest zalogowany do Claude'a. Otwórz aplikację tam, żeby pisać lub zmieniać z nim quizy.",
  "You stopped it.": "Praca została zatrzymana.",
  "The agent was interrupted before it finished (the app restarted). Start it again.": "Agent nie zdążył skończyć, bo aplikacja uruchomiła się ponownie. Zacznij jeszcze raz.",
  "The agent didn't find anything to change. Point at a category or question, or say more about what you'd like.": "Agent nie znalazł nic do zmiany. Wskaż kategorię lub pytanie albo napisz dokładniej, czego chcesz.",
  "Claude isn't signed in on this computer. Open a terminal, run `claude`, log in with your subscription, then try again.": "Claude nie jest zalogowany na tym komputerze. Otwórz terminal, uruchom `claude`, zaloguj się swoją subskrypcją i spróbuj ponownie.",
  "Your Claude subscription has hit its usage limit. Wait until it resets (run `claude` and type /usage to see when), then try again.": "Twoja subskrypcja Claude osiągnęła limit użycia. Poczekaj na odnowienie (uruchom `claude` i wpisz /usage, żeby sprawdzić kiedy) i spróbuj ponownie.",
  "Your Claude account can't use the chosen model. Check QUIZ_WRITER_MODEL and QUIZ_CHECKER_MODEL.": "Twoje konto Claude nie ma dostępu do wybranego modelu. Sprawdź QUIZ_WRITER_MODEL i QUIZ_CHECKER_MODEL.",
  "Claude is overloaded right now. Try again in a few minutes.": "Claude jest teraz przeciążony. Spróbuj ponownie za kilka minut.",
  "Claude took too long to answer.": "Claude zbyt długo nie odpowiadał.",
  "Claude's answer came back in the wrong shape.": "Odpowiedź Claude'a miała niewłaściwy format.",
  "the answer came back in the wrong shape": "odpowiedź miała niewłaściwy format",
  "a requested question was not returned": "zabrakło jednego z zamówionych pytań",
};

const PATTERNS: [RegExp, (...parts: string[]) => string][] = [
  [/^The request didn't work \(error (\d+)\)\. Try again\.$/, (status) => `Żądanie się nie powiodło (błąd ${status}). Spróbuj ponownie.`],
  [/^"(.*)" failed twice: (.*)$/s, (label, reason) => `„${label === "Tiebreaker" ? "Dogrywka" : label}”: dwie nieudane próby. ${polishMessage(reason)}`],
  [/^Claude couldn't finish the work \((.*)\)\.$/s, (detail) => `Claude nie dokończył pracy (${detail}).`],
];

export function polishMessage(text: string): string {
  if (Object.hasOwn(EXACT, text)) return EXACT[text];
  for (const [pattern, translate] of PATTERNS) {
    const match = pattern.exec(text);
    if (match) return translate(...match.slice(1));
  }
  return text;
}
