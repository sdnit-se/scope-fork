// What counts as a difference between two programs that somebody did the same thing in: what the page says, and what is stored. Ids and moments
// that came during the run differ by themselves and do not count, as long as they are used in the same way.

const SPAN = String.raw`(?:(?:ungefär|nästan|över|mindre än) )*\S+ (?:sekund|minut|timm|dag|veck|månad|år)\S*`
const FROM_NOW = new RegExp(String.raw`(?<=^|[\s"])(?:(?:för )?${SPAN} sedan|om ${SPAN}|i (?:förrgår|går|dag|morgon|övermorgon))(?=$|[\s",])`, "gim")
const ZONE = "Europe/Stockholm"
const ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g

/** The page's words without how long ago something was, and without the time of the run. */
export function timeless(screen: string, began: number) {
  let text = screen.replace(FROM_NOW, "nu")
    // Lists that the old program drew before the Swedish words had loaded have their months in English.
    .replace(/(\d{4}) ([A-Z][a-z]{2}) (?=\d)/g, (_, year, month) => `${year} ${new Date(`${month} 1 2026`).toLocaleString("sv-SE", { month: "short" })} `)
  for (let t = began - 60_000; t < Date.now() + 60_000; t += 60_000) {
    const at = new Date(t), [day, clock] = at.toLocaleString("sv-SE", { timeZone: ZONE }).split(" "), month = at.toLocaleString("sv-SE", { timeZone: ZONE, month: "short" })
    text = text.replace(new RegExp(`${day} ${clock.slice(0, 5)}(:\\d\\d)?`, "g"), "nu").replaceAll(`${day.slice(0, 4)} ${month} ${Number(day.slice(8))} ${clock.slice(0, 5)}`, "nu")
  }
  return text
}

type Found = RegExpExecArray
/** A sum that the old program cut off after one decimal and this one rounds, as the other of the two says it. */
const beside = ([, whole, unit]: Found, by: number) => `"${(Number(whole) + by).toFixed(1).replace(".0", "")}${unit}"`
const BOARD = /on the board$|jobs and applications$|viewId=(589e9b63|5828e4d5|a5d91b76|dfe18310|1f352d91)/
const DEAL = /deal of it$|wins a deal$|change (a|the same) deal|at \/object\/opportunity\//
/** What the old pages say of a field with nothing in it: its name, and its name again in the place of the value. Each of these is there here too,
 * under "Fler" or as soon as it holds something. A name that is not among them is a field that is lost. */
const EMPTY = `För|Via|Ägare före importen|Id före importen|Förfallet, med moms|Obetalt, med moms|Förmedlat i (?:år|fjol)|Fakturerat i fjol|Fakturerat per månad|Senaste (?:faktura|aktivitet|beställning)|Fakturerat (?:i år|på tre månader)|Betalar efter dagar|Trend|Vad Kleer senast sa om kunden|Dotterbolag|Tjänster|Jobbansökningar|Konto|Konsulter|Konto opportunities|Talangpool|Underkonsult \\(gammal\\)|Ansvarig|Fakturerat sedan den vanns|Uppgift för uppföljningen|Ärendet avslutat|Webbformulär|Hur länge den sparas`

/**
 * Differences that are meant, with the reason. Each fits a line as `screens` and `stored` write it, on the steps that `step` fits. `instead` is
 * what the other program must say on the same page for the reason to be true, so that the rule hides nothing once that is gone.
 *
 * A rule is as narrow as it can be: it names what it is about, and not only what sort of line that is. One that fits nothing any more goes.
 */
export const MEANT: [line: RegExp, why: string, step?: RegExp, instead?: (found: Found) => string][] = [
  // Everywhere.
  [/^\+ - (button|text:) "?(Lägg till kolumn|Beräkna)"?$/, "One list took the place of two, and does everywhere what one of them did"],
  [/^\+ - button "Sortera .* (stigande|fallande)"$/, "The heading of a column says aloud what pressing it does"],
  [/^\+ - region "Aviseringar"$/, "The place where notices come is there before the first one"],
  [/^\+ - (button|text:) "?Något är fel"?$/, "Whoever works here can say that something is wrong"],
  [/^- - button "Skapa [^"]*": Skapa$/, "The button says Skapa on both, and only what is read aloud differs", undefined, () => 'button "Skapa ny post": Skapa'],
  [/^\+ - button "Skapa ny post"(: Skapa)?$/, "The button says Skapa on both, and only what is read aloud differs"],
  [/^- - tablist "Standardlayout för (person|affär)"$/, "Which arrangement a page has is said only to whoever changes it"],
  [/^[-+] - \/url: \S*(\?panel=\S*|\/id#id)$/, "The panel beside a list or a record has its place in the address"],

  // The menu.
  [/^- - \/url: \/shebang\/access$|^- - (link|text:) "?Åtkomst"?$/, "The menu leads only to what one may open", /^(seller|recruiter) opens every folder/],
  [/^- - (link|text:) "?(Formulär|Inbox)"?$|^- - \/url: \/forms$/, "The menu leads only to what one may open, and whoever recruits may not see what visitors write", /^recruiter (signs in|opens every folder)/],
  [/^- - \/url: \/page\/id$/, "The shared inbox and the switch for mail to many are pages of the program's own", /opens every folder/, () => "/url: /settings/mailings"],
  [/^\+ - \/url: \/(mailbox|settings\/mailings)$/, "The shared inbox and the switch for mail to many are pages of the program's own", /opens every folder/],
  [/^\+ - button "Anpassa menyn"$/, "Everybody has a menu of their own to arrange", /^recruiter /],

  // Lists and boards.
  [/^- - (button|text:) "?Namn · Förnamn"?$/, "A list in the order of names says so by their heading", undefined, () => 'button "Sortera Namn '],
  [/^- - text: Inga \S+ hittades /, "What is empty says so in fewer words", undefined, () => "Inget hittades"],
  [/^\+ - text: Inget hittades$/, "What is empty says so in fewer words", undefined, () => " hittades "],
  [/^- - '?(button|text:) "Vilket fält som helst: (.*)"'?$/, "What somebody looks for stands in the box where they wrote it", undefined, ([, , words]) => `textbox "Sök": ${words}`],
  [/^- - button "(Uppdatera vy|Visa uppdateringsalternativ)"$/, "A list stays as somebody left it, and is kept for the others only by who says so", undefined, () => "Spara som min"],
  [/^\+ - button "Spara som min"$/, "A list stays as somebody left it, and is kept for the others only by who says so"],
  [/^- - button "(\S+) .*Fler alternativ Lägg till ny"$/, "The heading of a column on a board is several buttons", BOARD, ([, name]) => `button "${name}`],
  [/^\+ - button "\d+"$/, "The heading of a column says how many stand there", BOARD],
  [/^- - '?button ".* (Sannolikhet|Stängningsdatum|Nästa granskning|Reply \/ confirmation email)"'?$/, "A card on a board is no button, and what stands on it counts by itself", BOARD],
  [/^- - text: (Belopp|Viktat belopp|Stängningsdatum|Sannolikhet|Företag|Nästa granskning)$/, "An empty field on a card says nothing", BOARD],
  [/^- - button "(\d+(?:\.\d+)?)([km])"$/, "A sum over a column is rounded, and not cut off", BOARD, (found) => beside(found, 0.1)],
  [/^\+ - button "(\d+(?:\.\d+)?)([km])"$/, "A sum over a column is rounded, and not cut off", BOARD, (found) => beside(found, -0.1)],
  [/^- - text: .* Summa för Viktat belopp \S+m$/, "The weighted amount is a number in whole kronor, and its sum stands on the button below it", /at \/objects\/opportunities/, () => 'button "Summa '],
  [/^\+ - text: Kerstin Kollega Vunnen SEK 1\.2m /, "An amount in a cell is rounded, and not cut off", /viewId=aa082b2e/, () => "SEK 1.1m"],
  [/^\+ - text: "?(oracle .*)?Submitted on /, "The whole text of a note or a task stands in its cell, and the old program broke off", /at \/objects\/(notes|tasks)/],
  [/^The row of "Follow up .* says something else: - {2}\+ company /, "The whole text of a note or a task stands in its cell, and the old program broke off", /at \/objects\/tasks/],
  [/^The row of .* says something else: - summa för viktat belopp \S+m \+ $/, "The weighted amount is a number in whole kronor, and its sum stands on the button below it", /at \/objects\/opportunities/, () => 'button "Summa '],
  [/^[-+] - link|another order/, "The notes were all made in the same moment, so they stand in any order", /viewId=d873cd10/],
  [/^- - text: Reply \/ confirmation email$/, "Automatic replies, reminders and mail about events were never used by a form that is active", /viewId=1f352d91/],

  [/^\+ - text: (SEK 240k|48k)$/, "The deal made a minute before is on the board at once", /on the board$/],
  [/^- - (region "Aviseringar"|status: Draggable item)/, "What the old program had read aloud when a card was moved", /on the board$/],

  [/^- - (button "Skapa kampanj": Skapa|text: Add your first Kampanj )/, "Mail to many is written under Designa mejl, and the list shows what has been sent", /messageCampaigns/],
  [/^\+ - (text: Utskick|button "(Välj|Lägg till utskick)")$/, "Mail to many is written under Designa mejl, and the list shows what has been sent", /messageCampaigns/],

  // Whoever has a deal is called its seller, which only a colleague's role was before.
  [/^- - '?(button|text:) "?Ägare(: Jag|: Tomt)?"?'?$/, "Whoever has a deal is called its seller", undefined, ([, , whom = ""]) => `Säljare${whom}`],
  [/^\+ - '?(button|text:) "?Säljare(: Jag|: Tomt)?"?'?$/, "Whoever has a deal is called its seller", /deal|overview|at \/objects?\/opportunit/, ([, , whom = ""]) => `Ägare${whom}`],
  [/^\+ - text: Säljare (Säljare|\p{L}+ \p{L}+)$/u, "Whoever has a deal is called its seller", DEAL, () => "text: Ägare"],

  // The page of a record.
  [/^\+ - (button|text:) "?Verksamhet"?( \[expanded\])?$/, "The fields of a customer stand in groups"],
  [/^- - text: Relationer$/, "The fields of a customer stand in groups", /writes a note/],
  [/^\+ - (button|text:) "?(Ta bort|Ta tillbaka|Koppla från|Visa fält|Fler \(\d+\))"?$/, "What can be done stands on the page and not behind a menu"],
  [/^\+ - (row|cell) ".*Koppla från/, "What can be done stands on the page and not behind a menu"],
  [/^- - button "(Fler alternativ|Expandera relation|Redigera relation)"$/, "What can be done stands on the page and not behind a menu", undefined, () => 'button "Ta bort"'],
  [/^- - button "(Fler alternativ|Expandera relation|Redigera relation)"$/, "Whoever recruits may not take a person or an application away", /^recruiter /],
  [/^- - button "Dölj detaljer"$/, "A single change is told in one line, with nothing to fold"],
  [/^- - button "Lägg till relation"(: Lägg till)?$/, "Whoever has a deal is chosen in its field", DEAL, () => "Säljare Säljare"],
  [/^\+ - text: Inget här än$/, "What is empty says so in fewer words"],
  [/^- - text: .+ \/ (.+) \(\d.*\)$/, "Which place a record has is counted in the list that one came from, or else in the first one", undefined, ([, name]) => `text: ${name}`],
  [/^\+ - text: (.+) \(\d\S*\/\d\S*( i .+)?\)$/, "Which place a record has is counted in the list that one came from, or else in the first one", undefined, ([, name]) => ` / ${name} (`],
  [new RegExp(String.raw`^- - text: (${EMPTY})( \1)+$`), "A field with nothing in it is not shown"],
  [/^- - (nu nu den vanns|text: (Nej|Faserna bekräftade))$/, "A field with nothing in it is not shown"],
  [/^- - text: Konto (opportunities|people)$/, "No company of the old program belongs to a group, 0 of 375, so these say again what the customer's own do"],
  [/^- - text: Stadium New$/, "The stage that came with the old program, beside the company's own. Nine deals had anything but New there, and eight of them the company's own as well", DEAL],
  [/^- - text: Ansvarig ifylld från kunden /, "Who answers for a contact is worked out, and needs no mark of its own"],
  [/^- - text: (Skapelsedatum|Senaste uppdatering) \d{4} \S+ \d+ [\d:]+$/, "When something was made is told as how long ago that is", undefined, ([, name]) => `${name} nu`],
  [/^- - text: (Skapelsedatum nu|Senaste uppdatering nu|(Skapad|Uppdaterad) av .+)$/, "The page of a mailing list does not say who made it and when. It can be shown in the list of lists", /(reads|starts) a list$|at \/object\/messageList\//],
  [/^- - text: Uppdaterad av (Shebang|oracle)( Tidslinje| Anteckningar 0)$/, "What Scope works out by itself is no change by anybody", /applicant|at \/object\/(recruitingJob|jobApplication|websiteForm)\//],
  [/^\+ - text: .*\b(Skapad av|Vald säljare|Faserna bekräftade|Viktat belopp|Hur de kom in|Handlar om|Skapelsedatum nu)\b/, "The fields stand in another order, so another line has them"],
  [/^- - button "Skicka e-post"$/, "Skicka mejl beside it does the same, from the colleague's own Gmail", undefined, () => 'button "Skicka mejl"'],
  [/^- - \/url: \/objects\/deals\?filter/, "Of what somebody may not see it is not said that it is there: deals, notes and what follows from them", /^recruiter /],
  [/^[-+] - \/url: \/objects\/(people|deals)\?(filter|where)/, "The address of a list with a test is written in another way", undefined, ([, kind]) => `/url: /objects/${kind}?`],
  [/^- - link "(Jonna|Lars) \p{L}+"$/u, "Of many people beside a customer the first five by name are shown, and not the first that came", /note after a call$|deal of it$|files a contract$/, () => "Visa alla personer"],

  // Notes, tasks and the timeline.
  [/^- - text: (Relationer|Innehåll)$/, "What a note or a task is about has a name that says so, and so has its text", undefined, ([, name]) => (name === "Innehåll" ? "text: Text" : "Handlar om")],
  [/^\+ - (button|text:) "?(Handlar om|Text)"?$/, "What a note or a task is about has a name that says so, and so has its text", undefined, ([, , name]) => (name === "Text" ? "text: Innehåll" : "Relationer")],
  [/^- - button "Skapa anteckning"$/, "The box to write in stands open above the notes", undefined, () => "Skriv en anteckning"],
  [/^- - button "(Ny|Skapa) anteckning"$/, "Whoever may not write a note is not offered to", /is refused an ordinary note/],
  [/^- - text: Anteckningar \d+$/, "How many notes there are is seen by looking at them"],
  [/^- - text: Sparat ✓$|^\+ - text: Ctrl\+Enter sparar$/, "The box to write in is empty again, and the note stands below it", /writes a note/],
  [/^\+ - text: (\d+ \p{L}+\.?|nu) · /u, "A note says when it was, who wrote it and what it was", /writes a note/],
  [/^\+ - button "Vad anteckningen handlar om"$/, "A note can be about more than the page it is written on", /writes a note/],
  [/^- - text: ((?:Du|\p{L}+ \p{L}+)) uppdaterad( \d+ fält på .*)?$/u, "The timeline says of each change what it was, and does not count them", undefined, ([, who]) => `${who} uppdaterade `],
  [/^- - text: Scope uppdaterad( \d+ fält på .*)?$/, "What follows from a change by itself is not told as one"],
  [/^\+ - text: .* (uppdaterade|skapades av) |^\+ - text: nu .* → /, "The timeline says of each change what it was"],
  [/^- - text: "?(Uppdaterad av|Viktat belopp|Senaste aktivitet|Ansvarig ifylld från kunden|Hur länge den sparas|Retention explanation) → /, "What follows from a change by itself is not told as one"],
  [/^- - text: Sannolikhet → 0,005$/, "What is stored as a share is shown in per cent", undefined, () => "Sannolikhet → 1%"],
  [/^- - text: Ingen aktivitet ännu /, "That somebody was added stands in the timeline", /person/, () => " skapades av "],
  [/^\+ - text: december 2026$/, "That somebody was added stands in the timeline", /person/],
  [/^\+ - text: Ingen aktivitet ännu |^- - text: december 2026$/, "What follows from a change by itself is not told as one", /at \/object\/opportunity\//],
  [/^- - button "Filtrera tidslinje"$/, "A timeline with nothing in it has nothing to leave out", undefined, () => "Ingen aktivitet ännu"],

  // Files.
  [/^- - (button "Bifoga fil"|\/url: \S*\/file\/)/, "A file has an address of its own, and is put there by the button above", /files a contract$/, () => 'button "Lägg till fil"'],
  [/^\+ - \/url: \/file\/id$/, "A file has an address of its own, and is put there by the button above", /files a contract$/],
  [/^[-+] - text: \d{4} \p{L}+\.? \d+$/u, "Midnight fell in one of the two days", /files a contract$/],

  // Applications.
  [/^- - button "(Confidential notes|Website application)"$/, "Only those who were given confidential recruitment by name know of it", /applicant|at \/object\/(jobApplication|person)\//],
  [/^- - text: "?(Legal hold( reason Legal hold reason)?|Sealed notes Sealed notes|Stage history( Stage history)?|Retention explanation.*)$/, "It stands in the panels of the application, for those who may see it", /applicant|at \/objects?\/jobApplications?/],
  [/^- - \/url: \/object\/applicationStageChange\/|^- - link "Intervju \d → /, "The changes of stage stand on a page of their own, and in the timeline", /applicant/],
  [/^- - (link|text:) .*(Affärer|affärer|Konsulter|Förfallet|Obetalt|Fakturerat|Senaste aktivitet)/, "Of what somebody may not see it is not said that it is there: deals, notes and what follows from them", /^recruiter at \/objects?\/(company|person|people)/],
  [/^- - text: Hur länge den sparas Slutdatum saknas$/, "Here no change of stage can have been missed, so what is not known is only for how long", /says no to an applicant$/, () => "Avslutat: ingen har sagt hur länge"],
  [/^\+ - text: Din roll låter dig inte se allt/, "Whoever does not see all that waits for them is told so", /^recruiter at \/inbox$/],

  // Mail and mailing lists.
  [/^- - text: (Send status|E-post (thread|sent|message ID)|Riktning|Från) /, "A mail is a record of its own, and no longer a kind of note", /at \/object\/note\//],
  [/^- - (button "List members and sender|text: (Source People view ID|Räkna alla))/, "The page of a mailing list has the same buttons under other names", /list$|\/messageList\//, () => 'button "Vilka som är med på listan"'],
  [/^- - button "Audience source"/, "The page of a mailing list has the same buttons under other names", /list$|\/messageList\//, () => 'button "Var listan får sina personer ifrån"'],
  [/^- - (text: Lägg till ny|button "Lägg till ny")$/, "Somebody is added to a mailing list by the button above", /list$|\/messageList\//, () => 'button "Lägg till relation"'],
  [/^\+ - button "(Navigera till (föregående|nästa) Utskickslista|Vilka som är med på listan|Var listan får sina personer ifrån|Duplicera listan)"/, "The page of a mailing list has the same buttons under other names", /list$|\/messageList\//],
  [/^\+ - text: Beskrivning .* Följer en vy över personer/, "A mailing list has a description, and says whom it follows"],
  [/^- - (link "Hoppa till innehållet"|\/url: ("#innehall"|mail\/(new|email\/id)))$|^\+ - \/url: \/shebang\/mail\/(new|email\/id)$/, "What was a page within a page is one of the program's own"],
  [/^- - paragraph: Schemalagda och skickade mejl visas här när utskick är byggt/, "Mail to many is there"],
  [/^- - (alert: "Mejlet .* är arkiverat|button "(Ångra|Stäng)"$)/, "The notice and its Ångra stay on the page where the mail was, and what is in the archive has a button to take it back", /in the archive$/],
  [/^- - (radiogroup "Utskickslistor"|(radio|text:) "?(Kandidater DevOps|Konsulter nätverk|Inbjudan frukostmöte) 45 personer)/, "The other lists are folded when one has been chosen", /writes a newsletter$/, () => 'button "Fler listor (4)'],
  [/^- - (alert: Utskick är inte inställt än|text: 45 är med i listan)/, "Who has said yes is known here, so it says how many get the mail and who does not", /writes a newsletter$/, () => "45 får mejlet av 45 i Nyhetsbrev"],
  [/^\+ - (alert: E-post från Scope står på Av|(radio|text:) "?Nyhetsbrev Går bara till dem|text: 45 får mejlet av 45)/, "Who has said yes is known here, so it says how many get the mail and who does not", /writes a newsletter$/],

  // Forms of the website.
  [/^- - text: (Reply|Event (starts|reminder)|Reminder at|Cancellation|Allow re-registration)/, "Automatic replies, reminders and mail about events were never used by a form that is active", /\/websiteForm\//],
  [/^- - text: (Jobbansökan stage|Create (new|opportunity)|Kind |Sales stage)/, "What a form has goes by other names", /\/websiteForm\//, () => "Startar en affär i"],
  [/^- - text: Tjänst Tjänst$/, "What a form has goes by other names", /\/websiteForm\//, () => "Ansökningar gäller"],
  [/^\+ - text: Vad webben kallar det /, "What a form has goes by other names", /\/websiteForm\//],
  [/^\+ - button "Jobbar på /, "Who seems to work at a customer is put there with one press", /website$|at \/forms$/],

  // What is not the same because of when or how it was recorded.
  [/^[-+] - in the inbox: \d+$/, "The number at the inbox is right at once here, and one step later in the old program", /handles what came in|reads the customer list|plans a task|finishes a task|takes it back|just written/],
  [/^[-+] - time: denna minut · |^- - button "Skapa affär" \[disabled\]$|^\+ - (text: Öppna affärer · 1 |link "Öppna (affär|kontakt)"|\/url: \/object\/(deal|person)\/id$)/, "In the old program the deal was still on its way when that was recorded", /just written on the website$/],
  [/^- - (text|cell).* \$240k/, "An amount is in kronor unless somebody says otherwise", /makes a deal of it$/, () => "SEK 240k"],
  [/^\+ - (text:|cell).*SEK 240k/, "An amount is in kronor unless somebody says otherwise", /makes a deal of it$/, () => "$240k"],
  [/^[-+] - (text: nu (Not|Anteckning|Förlorad)|link "(Molnflytt Björkudden|Björkudden Livs AB|Nätverksdrift Åsblick|Åsblick Teknik AB)")/, "Of the deals that came over in the same moment any may be among the ten that changed last", /reads the overview$/],
  [/^- - button "(Navigera till (nästa|föregående) Instrumentpanel|Kommandomeny|Lägg till i favoriter)"$/, "What can be done with a dashboard stands in one menu, and it has no star", /reads the overview$/, () => 'button "Fler alternativ"'],
  [/^\+ - (button "Fler alternativ"|navigation "Brödsmula"|\/url: \/objects\/dashboards)$/, "What can be done with a dashboard stands in one menu, and it has no star", /reads the overview$/],
  [/^\+ - button "Kommandomeny"$/, "What can be done stands behind one button on every page", /as a file$/],
  [/^- - (separator "Ändra storlek på sidopanelen"|button "(Öppna på helsida|Stäng sidopanelen|Lägg till i favoriter|Duplicera lista)"|text: (Fält|E-post|Företag|Beskrivning Beskrivning|Source People view ID .*)|button "(Audience source|List members and sender)".*|button "Lägg till relation": Lägg till)$/, "In the old program the new list is still open beside the others", /starts a list$/],
  [/another order/, "What is new stands first", /starts a list$/],
  [/^- - button "Navigera till (nästa|föregående) Företag"$/, "Less fits on a phone, and there are no arrows to the next customer there", / on a phone/],
  [/^\+ - button "(Lägg till i favoriter|Hem)"$/, "Other buttons stand there on a phone", / on a phone/],

  // The panel that stops mail to somebody.
  [/^- - text: ": inga automatiska utskick sedan nu\. Anledning: (.*?)\.*"$/, "The panel says the same in other words", /stops automatic mail/, ([, why]) => `(${why}`],
  [/^\+ - text: ": inga automatiska utskick sedan /, "The panel says the same in other words", /stops automatic mail/],
  [/^[-+] - paragraph: (Blockerad betyder inga nyhetsbrev|Tillåt igen tar bara bort den här blockeringen)/, "The panel says the same in other words", /stops automatic mail/],
  [/^- - (alert|status): (Utskickstjänsten har inte bekräftat|Blockerat i Scope, men utskickstjänsten)/, "No other program has to follow, so nobody waits for it", /stops automatic mail/, () => "Personen får inga fler utskick."],
  [/^\+ - (status: Personen får inga fler utskick|heading "Andra spärrar som ligger kvar"|listitem: Har inte sagt ja till nyhetsbrev)/, "The panel also says what else keeps mail away", /stops automatic mail/],

  // What is stored.
  [/^deal ".*" place: - -?\d+ \+ as it was$/, "A card has a place of its own only when somebody has moved it"],
  [/^deal ".*" amount: - \{"amount":(\d+),"currency":"USD"\} \+ \{"amount":\1,"currency":"SEK"\}$/, "An amount is in kronor unless somebody says otherwise"],
  [/^(note|task) ".*" blocks: /, "A text is kept once"],
  [/^(note|task) ".*" (body|heading|title): - "(Submitted on|Website form|Follow up).* \+ "[^"]/, "What came from the website is told in Swedish, and without what only a programmer reads"],
  [/^application ".*" confirmed_at: - as it was \+ "nu"$/, "Here no change of stage can have been missed"],
  [/^note ".*" happened: - as it was \+ "nu"$/, "What a visitor wrote stands in the timeline at when it was written"],
  [/^\+ address ".*" made: /, "Whom somebody has written to stood in another program's database"],
  [/^\+ letter ".*" made: /, "The mail to the colleague who is to answer stood in another program's database", /just written on the website$/],
  [/^\+ report ".*" made: /, "What became of a mail stood in another program's database, and it is told whenever that is known"],

  // Settings: what the pages of the old program had that is gone, each with why. What is new there is no loss.
  [/^\+ - /, "What is new in Settings is no loss", /at \/(settings\/|shebang\/access)|works here$|who may do what$|adds a field/],
  [/^- - button "Titta på \S+"$/, "Films about how another program is used"],
  [/^- - (\/url: \/settings\/general(#(general|security))?|\/placeholder: Apple|text: (Namn på ditt arbetsområde Namn|Vi stödjer dina kvadratiska .*))$/, "It is one page, in fewer words", /settings\/|works here$/],
  [/^- - (heading "Faraområde"|text: Ta bort hela din arbetsyta)/, "Each company has a database of its own, so nobody deletes one of several", /settings\/general$/],
  [/^- - (heading "Hantera medlemmar"|text: (Hantera medlemmarna|Namn E-post )|button "Öppna"$)/, "The list is there, and the colleagues' other fields stand in the data model", /settings\/members$/, () => 'listitem: Medlemmar'],
  [/^- - (heading "Alla roller"|text: (Assign roles|Namn App Tilldelad till)|textbox "Sök en roll|button "(Filtrera|Skapa roll)"|link "(Admin|Member|Rekrytering operator|Ägare) |text: (Standard$|Member Anpassad|Rekrytering operator|Ägare )|img "\p{L}+ \p{L}+": |\/url: \/settings\/members\/roles\/id)/u, "The roles stand there with how many have each, and who has which stands under Åtkomst", /works here$/, () => 'heading "Roller"'],
  [/^- - (link|text:) "?Shebang application Shebang"?$/, "A role of the old program for itself, which no person could have", /works here$/],
  [/^- - ((row|cell|columnheader|button) |alert: |text: colleague@|'?(radio|text:) "?(Rekryterare|Medarbetare|Admin|Ägare|Shebang application)\b|paragraph: Serverns adminverktyg)/, "Every role with what it gives stands there, worked out from the rights themselves, so no table can say otherwise", /who may do what$|at \/shebang\/access$/, () => "Det här kan "],
  [/^- - (listitem:|text:) Utvecklare$/, "The page has another name", /settings\/developers$/, () => "Agenter och program"],
  [/^- - (link "(Webkrokar|Appar|MCP)"|\/url: \/settings\/developers#(webhooks|apps|cli|mcp))/, "No webhook and no app was ever made. Others ask for what has changed since they asked last, and an agent is let in under Agent", /settings\/developers$/, () => 'link "Agent"'],
  [/^- - (text: (Testa våra REST|Kärna$|REST$)|button "(Kärna|REST|Starta)"$)/, "There is one way in, and every operation stands with its words under API", /settings\/developers$/, () => "/settings/developers#api"],
  [/^- - (text: (Aktiva API-nycklar|oracle Admin)|link "(oracle Admin|Skapa API-nyckel)|\/url: \/settings\/developers\/apis\/)/, "The keys stand under a tab of their own, and new ones are given out at the switch", /settings\/developers$/, () => "/settings/developers#keys"],
  [/^- - (link "(E-postmeddelanden|WhatsApp Snart|Samtal Snart)"|\/url: \/settings\/communications#)/, "Mail is the only one there ever was", /settings\/communications$/],
  [/^- - (heading "Kanaler"|text: Addresses your workspace|button "Lägg till e-postkanal")/, "Each shared inbox stands there itself, with the way to a new one", /settings\/communications$/, () => 'heading "Ny delad inkorg"'],
  [/^- - (heading "(Synkronisera|Blocklista)"|text: (Styr vad arbetsytan|Synkronisera interna|Uteslut följande|Hantera blockeringslista)|switch "Synkronisera|button "Hantera blockeringslista")/, "Nobody's mailbox or calendar was ever synchronised, and the list was empty", /settings\/communications$/],
  [/^- - text: (Alla layoutobjekt|Kommandon \d+|Visningar \d+|Sidor \d+|Widgets \d+)/, "The counts leave out what the old program had made for itself", /settings\/layout$/, () => "text: Vyer "],
  [/^- - (link|text:) "?(Background leases|Menu choices|Stage history) |^- - \/url: \/settings\/objects\/(backgroundLeases|menuChoices|applicationStageChanges)$/, "The old program kept these three for itself", /settings\/objects$/],
  [/^- - (link|text:) "?Sealed notes|^- - text: ·Sealed notes|^- - \/url: \/settings\/objects\/candidateNotes$/, "Only those who were given confidential recruitment by name see that kind", /settings\/objects/],
  [/^- - (link|text:) "?(\S+(?: per månad)?) (Standard|Shebang) [\d.km ]+"?$/, "Each kind stands there, with fields and records counted anew", /settings\/objects$/, ([, , name]) => `link "${name} `],
  [/^- - (text: App (Fält Poster|Typ|Datatyp)|text: (Har många|Tillhör en|Länkar|Flerval|Aktör|Välj|Nummer( · %)?|Valuta|Ja\/falskt|Unikt ID|Fullständigt namn|Shebang)|text: Anpassa de fält .*)$/, "The sorts of field have other names, and where a field came from is said in words", /adds a field|settings\/objects/],
  [/^- - \/url: \/settings\/objects\/(companies|people|deals|months|openings|assignments|applications)(#layout|\/\S+)?$/, "The address of a field ends in its new name", /adds a field|settings\/objects\//],
  [/^- - link "Layout"$/, "How a page looks is changed on the page itself, and where a record opens under Inställningar", /adds a field|settings\/objects\//, () => 'link "Inställningar"'],
  [/^- - (link|text:) "?(Raderad den|Senaste uppdatering|Skapad av|Skapelsedatum|Uppdaterad av)"?$/, "Every kind has these, so no kind lists them", /adds a field|settings\/objects\//],
  [/^- - text: ·(Dotterbolag|Konto (opportunities|people)|Fakturerat per månad|Tjänster|Konsulter|Huvudbolag|Konto|Jobbansökningar) Shebang$/, "Where a field came from is said in words", /adds a field|settings\/objects\//],
  [/^- - (link|text:) "?(Ansvarig ifylld från kunden|Avatar|Avatarfil|Underkonsult \(gammal\) ·Mestadels tom|För ·Mestadels tom)"?$/, "One is worked out, two became one, one was replaced long ago and one has another name", /adds a field|settings\/objects\//],
]
/** Pages that are not held against the record, since it says nothing of use about them. Each of them has been gone through by hand. */
export const UNKNOWN: [page: RegExp, why: string][] = [
  [/at \/settings\/mail-sorting$/, "The old program's sorter was not set up where the record was made"],
  [/at \/settings\/profile$|signs out$/, "One signs in with Google here, so there is no password to change, and nobody deletes their own history. All else is there"],
  [/at \/(shebang\/)?news$|reads the news$/, "The news were a file of the old program's, and somebody writes the first here"],
  [/at \/settings\/(accounts(\/(emails|calendars))?|admin-panel|profile\/two-factor-authentication\/TOTP)$/, "Those addresses lead to the page that has what they were for: one's own Gmail, how Scope stands, and the code from one's phone"],
  [/at \/settings\/(applications|community)$/, "Apps from elsewhere, and trials of a program that is not ours"],
  [/at \/objects\/jobApplications\?viewId=(4f688195|a9a0175f)/, "The old program works out how long an application is kept by a job that was off where the record was made"],
  [/makes a key for a program$/, "A key is made on another page, and the step sees for itself that it is there"],
  [/^recruiter at \/object\/company\/\S*100$/, "The old page had not drawn its table when that was recorded, and the same is held for company 3"],
  [/brings people in from a file$/, "The last press fell beside the line in the old program when that was recorded, and the step sees for itself that the person opens. What was stored is compared"],
  [/finds a person by name$/, "The last press fell beside the line in the old program when that was recorded, and the step sees for itself that the person opens"],
  [/^(seller|recruiter) at \/(shebang\/access|settings\/objects\/\w+)$/, "Whoever may not see that page comes to the one about themselves, in both"],
  [/at \/page\/[-0-9a-f]{36}$/, "The two pages that somebody had laid out lead to the shared inbox and to the switch for mail to many. In the invented company they have other ids"],
  [/^recruiter (at \/object\/(opportunity|note|websiteForm)\/|at \/forms$|is refused the deals$)/, "Whoever may not see something reads that there is no such page"],
]
/** Whether a line counts, on a step, beside what the other program says there. */
const counts = (step: string, other = "") => (line: string) => !MEANT.some(([meant, , only, instead]) => {
  const found = meant.exec(line)
  return found && (!only || only.test(step)) && (!instead || other.includes(instead(found)))
})

/** The menu stands beside every page and is looked at by itself, but for the number at the inbox where both show one. */
const MENU_ENDS = "Ändra storlek på navigeringspanelen", waiting = (screen: string) => /link "Inkorg (\d+)"/.exec(screen)?.[1]
function without_menu(all: string[]) {
  const both = all.every(waiting)
  return all.map((one) => { const lines = one.split("\n"), end = lines.findIndex((line) => line.includes(MENU_ENDS)); return [...(both ? [`- in the inbox: ${waiting(one)}`] : []), ...lines.slice(end + 1)].join("\n") })
}

/** What the new program calls the kinds of record in an address. The old names go on leading there. */
const KINDS: Record<string, string> = { opportunity: "deal", opportunities: "deals", jobApplication: "application", jobApplications: "applications", recruitingJob: "opening", recruitingJobs: "openings", messageList: "list", messageLists: "lists", websiteForm: "form", websiteForms: "forms", kleerAssignment: "assignment", kleerAssignments: "assignments", kleerMonth: "month", kleerMonths: "months", messageCampaign: "mailing", messageCampaigns: "mailings" }

/** What the old program had an English word for, or one that said less than it could, and what people read here. */
const RENAMED: [old: string | RegExp, now: string][] = [
  ["Accounts without owner", "Kunder utan ansvarig"], ["Deals without type", "Affärer utan typ"], ["All Tasks", "Alla uppgifter"], ["My overdue follow-ups", "Mina försenade uppföljningar"], ["All Notes", "Alla anteckningar"], ["All Dashboards", "Alla översikter"],
  ["Consultants by skill", "Konsulter per kompetens"], ["Consulting pipeline", "Konsultaffärer"], ["My consulting deals", "Mina konsultaffärer"], ["All audiences", "Alla målgrupper"], ["Sales forecast", "Säljprognos"], ["By status", "Per status"], ["By stage", "Per steg"],
  ["Imported activity", "Importerad aktivitet"], ["Active cases without review", "Aktiva ärenden utan uppföljning"], ["Closure date needed", "Slutdatum saknas"], ["Retention ended", "Lagringstiden slut"], ["Talent pool consent expired", "Talangpool med utgånget samtycke"],
  ["Open deals without owner", "Öppna affärer utan ansvarig"], ["Candidates without purpose", "Kandidater utan ändamål"], ["Open deals past close date", "Öppna affärer som passerat slutdatum"], ["Email history", "Mejlhistorik"],
  ["Affärsmöjligheter", "Affärer"], ["Affärsmöjlighet", "Affär"], ["affärsmöjligheter", "affärer"], ["affärsmöjlighet", "affär"], ["Engagement type", "Typ av affär"], ["Consulting", "Konsult"], ["Win probability", "Sannolikhet"], ["Weighted amount (SEK)", "Viktat belopp"], ["Fakturerat sedan vunnen", "Fakturerat sedan den vanns"],
  ["Master account", "Huvudbolag"], ["Account entities", "Dotterbolag"], ["Account", "Konto"], ["Antal affärer", "Affärer"], ["Technologies", "Tekniker"], ["Typ av kund", "Kund"],
  ["Betalar i snitt, dagar", "Betalar efter dagar"], ["Senaste 3 mån", "Fakturerat på tre månader"], ["Kleer-kund-id", "Kundnummer i Kleer"], ["Kund enligt Kleer", "Vad Kleer senast sa om kunden"], ["Fakturering per månad", "Fakturerat per månad"],
  ["Skills (konsult)", "Kompetenser"], ["Kompetensområden (konsult)", "Kompetensområden"], ["Roll (klassificering)", "Roll i köpet"], ["Telefoner", "Telefon"], ["Beställde senast", "Senaste beställning"],
  ["Hur kom kandidaten in? (rekrytering)", "Hur de kom in"], ["Kandidatstatus", "Kandidat"], ["Talent pool consent expires", "I talangpoolen till"], ["Talent pool consent given", "Samtyckte till talangpoolen"], ["Talent pool consent evidence", "Var det står"],
  [/\b(Automatiska utskick|Utskick blockerade) ?: Inga automatiska utskick\b/g, "Inga utskick sedan: Ifyllt"], ["Utskick blockerade", "Inga utskick sedan"], ["Utskick: anledning", "Varför utskick blockerades eller tilläts"], ["Declined email tracking", "Vill inte bli mätt"],
  ["Applications", "Jobbansökningar"], ["Application", "Jobbansökan"], ["Jobs", "Tjänster"], ["Job", "Tjänst"], ["Next review", "Nästa granskning"], ["Follow-up task ID", "Uppgift för uppföljningen"], ["Case closed on (from source)", "Avslutad, innan den kom hit"],
  ["Stage history confirmed", "Faserna bekräftade"], ["Case closed", "Ärendet avslutat"], ["Evidence kept until", "Sparas till"],
  ["HubSpot owner", "Ägare före importen"], ["HubSpot ID", "Id före importen"], ["Activity type", "Typ"], ["Occurred at", "Inträffade"], ["Done", "Klar"], ["Klart", "Klar"], ["To do", "Att göra"], ["Draft", "Utkast"],
  ["Listmedlemmar", "På en utskickslista"], ["Listmedlem", "På en utskickslista"], ["Listor", "Utskickslistor"], ["Email direction", "Riktning"], ["Email from", "Från"], ["Email", "E-post"], ["Swedish", "Svenska"], ["M ndags", "Måndag"], ["Sales clean-up", "Att städa"], ["Setup", "Inställningar"], ["Expandera post", "Öppna på helsida"], ["Denna vecka", "Den här veckan"], ["Översikt · Instrumentpanel", "Översikt"], ["Talent pool", "Talangpool"], [/\bRetention\b(?! explanation)/g, "Hur länge den sparas"], ["Active case", "Pågående ärende"], [/Closed: period not configured/g, "Avslutat: ingen har sagt hur länge"], [/\bUnderkonsult ?: true\b/g, "Underkonsult: Ja"], ["In pool", "I talangpoolen"], ["Consent expired", "Samtycket har gått ut"], ["Purpose review", "Ändamålet behöver ses över"], ["Call", "Samtal"], ["Note", "Anteckning"], [/\bOther$/gm, "Annat"], ["Retired", "Avslutat"], ["Sant", "Ja"], ["Falskt", "Nej"], [/: Tom(?="|$)/gm, ": Tomt"],
  ["Open", "Öppna"], ["Closed", "Stängd"], [/\bActive\b(?! case)/g, "Aktiv"], [/: Icke tom(?="|$)/gm, ": Ifyllt"], ["Contact request", "Kontaktförfrågan"], ["Newsletter signup", "Nyhetsbrevsanmälan"], ["Event registration", "Eventanmälan"],
  ["Source form ID", "Vad webben kallar det"], ["Definition source", "Gjort i"], ["Follow-up owner", "Ansvarig"], ["Follow-up due (days)", "Dagar att svara"], ["Recruitment", "Rekrytering"], ["nu vunnen", "nu den vanns"], ["Mejl och webb", "Formulär på webben"], ["Förfluten", "har varit"], ["In progress", "Pågående"], ["Automatiska utskick", "Inga utskick sedan"], ["Website forms", "Webbformulär"], [/\bWebsite form\b(?!:)/g, "Webbformulär"], ["Newsletter consent field", "Rutan som är ett ja till nyhetsbrevet"], ["Consent statement", "Orden bredvid rutan"],
]
const WORDS = RENAMED.map(([old, now]) => [old instanceof RegExp ? old : new RegExp(String.raw`(?<![\p{L}\d])${old.replace(/[().?]/g, String.raw`\$&`)}(?![\p{L}\d])`, "gu"), now] as const)

/** A line as it counts. The letter in a round picture says nothing that the name beside it does not, and a record's address may say which list it
 * was opened from. */
const short = (all: string) => { const n = Number(all.replace(/\s/g, "")); return (n < 1e6 ? `${(n / 1e3).toFixed(1)}k` : `${(n / 1e6).toFixed(1)}m`).replace(".0", "") }
const plain = (line: string) => line.trim().replace(/\b(\d{1,2}) (\p{L}{3,4}\.?) (\d{4})\b/gu, "$3 $2 $1").replace(/(?<![\d:.]|\d[ \u00a0])\d{1,3}(?:[ \u00a0]\d{3})+(?!\d|[ \u00a0]\d\d(?!\d))/g, short).replace(/(\d),(\d+[kKmM])\b/g, "$1.$2").replace(/(\d[kKmM])\b/g, (one) => one.toLowerCase()).replace(/(\d{4} \S+ \d+) 10:00\b/g, "$1").replace(ID, "id").replace(/\?viewId=id$/, "").replace(/(\/objects?\/)(\w+)/, (_, at, kind) => at + (KINDS[kind] ?? kind)).replace(/(^|["\s])[A-ZÅÄÖ] (?=[A-ZÅÄÖ\d])/g, "$1").replace(/:$/, "").replace(/ : /g, ": ")
export const renamed = (screen: string) => WORDS.reduce((all, [old, now]) => all.replace(old, now), screen)

/** Where a row leads. The menu leads to a dashboard, above every list. */
const ROW = /^- \/url: \/object\/(?!dashboard)\w+\/id$/

/** The rows of a list that are drawn beyond those in sight are as many as each program likes, so both end at the same row. */
function as_long(all: string[][]) {
  const rows = all.map((lines) => { const first = lines.find((one) => ROW.test(one)); return lines.flatMap((one, i) => (one === first ? [i] : [])) })
  const least = Math.min(...rows.map((one) => one.length))
  return least > 5 ? all.map((lines, i) => (rows[i].length > least ? lines.slice(0, rows[i][least] - 1) : lines)) : all
}

/** What a line says to whoever reads it, without what sort of thing it is, and in which small words. */
const said = (line: string) => line.replace(/^- (\/url: )?/, (_, url) => url ?? "").replace(/^'?(button|link|text|heading|textbox|searchbox|checkbox|radio|switch|tab|tablist|tabpanel|option|combobox|dialog|alert|status|time|code|main|navigation|listitem|list|row|rowgroup|cell|gridcell|columnheader|grid|table|region|complementary|group|radiogroup|contentinfo|article|figure|banner|iframe|separator|document|img|strong|emphasis|paragraph)\b/, "").replace(/\[[a-z]+(=\w+)?\]/g, " ")
const words = (line: string) => (line.startsWith("- /url") ? [said(line).trim()] : said(line).toLowerCase().split(/[\s"':·,;()|→]+|\/(?=\s)/).filter((one) => /[\p{L}\d]/u.test(one)))

/** What each row of a list says, by the name that stands first in it. A name that several have says nothing about which is which. */
function told(lines: string[]) {
  const first = lines.find((one) => ROW.test(one)), all = new Map<string, Set<string> | undefined>()
  let row: Set<string> | undefined
  lines.forEach((line, i) => {
    if (/^- (button "?(Lägg till|Ladda mer|Beräkna|Summa)|text: Lägg till|separator|complementary|region)/.test(line)) row = undefined
    if (lines[i + 1] === first) { const name = said(line).trim(); row = all.has(name) ? undefined : new Set(); all.set(name, row) }
    else for (const one of words(line)) row?.add(one)
  })
  return all
}

/** Only the menu of a page, where that is what somebody looks at. */
const menu_of = (screen: string) => { const lines = screen.split("\n"); return lines.slice(0, lines.findIndex((line) => line.includes(MENU_ENDS))).join("\n") }

/** What one of two screens says and the other says nowhere, line by line, as `- ` for the first and `+ ` for the second. How a page is built and
 * how often it says a thing do not count, and records that both have must stand in the same order. */
export function screens(a: string, b: string, menu = false, step = ""): string[] {
  // Beside each mail stands a small picture of it, which was a page of its own that the old program had read aloud.
  if (/at \/shebang\/mail$|in the archive$/.test(step)) [a, b] = [a, b].map((one) => one.split(/\n(?=- article ")/)[0])
  if (/folder of the menu$/.test(step)) [a, b] = [menu_of(a), menu_of(b)]
  // Behind these stands an example that says nothing.
  for (const [said, why] of [["Det finns ingen sida här", "There is no such page here."], ["Tyvärr, något gick fel", "The page breaks down."]]) if (b.includes(said) && !a.includes(said)) return [why]
  const lines = (menu ? [renamed(a), b] : without_menu([renamed(a), b])).map((one) => one.split("\n").map(plain).filter(Boolean))
  // A board has been opened to its last card.
  const [x, y] = BOARD.test(step) ? lines : as_long(lines)
  const only = (some: string[], others: string[], mark: string) => {
    const there = new Set(others.flatMap(words))
    return [...new Set(some)].filter((line) => words(line).some((one) => !there.has(one))).map((line) => `${mark} ${line}`)
  }
  const rows = (lines: string[]) => [...new Set(lines.flatMap((line, i) => (/^- \/url: \/object\//.test(line) ? [said(lines[i - 1] ?? "").trim()] : [])))]
  // The order counts in a list, but for a few that are alike in what it is sorted by. On a page the blocks stand elsewhere, and a board says its cards row by row or column by column.
  const [p, q] = [a, b].every((one) => one.includes('button "Sortera"')) && !/button "Kvalificering/.test(b) ? [rows(x), rows(y)] : [[], []], both = [p.filter((one) => q.includes(one)), q.filter((one) => p.includes(one))], elsewhere = both[0].filter((one, i) => one !== both[1][i]).length
  // A word that a row lacks may stand in the one below, and a person has another's address then.
  const [here, there] = [p.length, q.length].every(Boolean) && !BOARD.test(step) ? [told(x), told(y)] : [new Map(), new Map()]
  const unlike = [...here].flatMap(([name, row]) => { const other = there.get(name); return row && other && [...row, ...other].some((one) => !row.has(one) || !other.has(one)) ? [`The row of ${name} says something else: - ${[...row].filter((one) => !other.has(one)).join(" ")} + ${[...other].filter((one) => !row.has(one)).join(" ")}`] : [] })
  return [...unlike, ...only(x, y, "-"), ...only(y, x, "+"), ...(elsewhere * 10 <= both[0].length ? [] : ["The same records in another order."])].filter((line) => counts(step, (line.startsWith("+") ? x : y).join("\n"))(line))
}

/** Every record of a database: kind, id, and its fields. */
export type Rows = Map<string, { kind: string; row: Record<string, unknown> }>
export interface Change { kind: string; id: string; before?: Record<string, unknown>; after?: Record<string, unknown> }

export function changes(before: Rows, after: Rows): Change[] {
  const out: Change[] = []
  for (const [id, { kind, row }] of after) {
    const was = before.get(id)?.row
    if (!was) out.push({ kind, id, after: row })
    else if (JSON.stringify(was) !== JSON.stringify(row)) out.push({ kind, id, before: was, after: row })
  }
  for (const [id, { kind, row }] of before) if (!after.has(id)) out.push({ kind, id, before: row })
  return out
}

/** Who wrote a record last and when follows from the rest, and each side has its own idea of how. The old program did not keep who set something
 * aside in their inbox, nor as what, nor by which window a mail was saved last, and it had no logos of its own. */
const ASIDE = new Set(["id", "saved", "logo_of", "dismissed_as", "made_via", "changed_via", "changed_at", "changed_by"])

/** Nothing is nothing, however it is written, and what stands beside each other in a value has no order. */
function tidy(value: unknown): unknown {
  if (value === false || value === "" || value === undefined || (Array.isArray(value) && !value.length)) return null
  if (Array.isArray(value)) return value.map(tidy)
  return value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([name, one]) => [name, tidy(one)] as const).filter(([, one]) => one !== null).sort(([m], [n]) => (m < n ? -1 : 1))) : value
}

/** Holds what one step did to two databases against each other. `names` leads from the ids that came on the first side to those of the second, and
 * `began` is when each of the two days did. */
export function stored(a: Change[], b: Change[], names: Map<string, string>, began: [number, number], step = ""): string[] {
  const plain = (value: unknown, side: 0 | 1): string => {
    const text = JSON.stringify(tidy(value)).replace(ID, (id) => names.get(id) ?? id).replace(/\\?"id\\?":\\?"[0-9a-f]{12}\\?"/g, '"id":"part"')
    return text.replace(/"\d{4}-\d\d-\d\dT[\d:.+Z-]+"/g, (at) => (Date.parse(JSON.parse(at)) >= began[side] - 1000 ? '"nu"' : JSON.stringify(new Date(JSON.parse(at)).toISOString())))
  }
  const fields = (one: Change, side: 0 | 1) => {
    const all = new Set([...Object.keys(one.before ?? {}), ...Object.keys(one.after ?? {})]), out: Record<string, string> = {}
    for (const name of all) if (!ASIDE.has(name) && plain(one.before?.[name], side) !== plain(one.after?.[name], side)) out[name] = plain(one.after?.[name], side)
    return out
  }
  const [x, y] = ([a, b] as const).map((all, side) => all.map((one) => ({ ...one, how: !one.before ? "made" : !one.after ? "gone" : "changed", now: fields(one, side as 0 | 1) })))
  const pairs: [typeof x[0], typeof y[0]][] = [], left = new Set(y)
  for (const one of x) {
    const same = [...left].find((other) => other.id === (names.get(one.id) ?? one.id))
    if (same) { pairs.push([one, same]); left.delete(same) }
  }
  // What came new has another id on each side, so the two that are most alike belong together.
  const alike = (m: typeof x[0], n: typeof y[0]) => Object.entries(m.now).filter(([name, value]) => n.now[name] === value).length
  for (const one of x.filter((one) => one.how === "made" && !pairs.some(([m]) => m === one))) {
    const [best] = [...left].filter((other) => other.how === "made" && other.kind === one.kind).sort((m, n) => alike(one, n) - alike(one, m))
    if (best) { names.set(one.id, best.id); pairs.push([one, best]); left.delete(best) }
  }
  const out: string[] = [], called = (one: typeof x[0]) => `${one.kind} ${JSON.stringify(one.after?.name ?? one.after?.title ?? one.before?.name ?? one.before?.title ?? one.id)}`
  const short = (text: string | undefined) => (text === undefined ? "as it was" : text.length > 160 ? `${text.slice(0, 160)}…` : text)
  for (const one of x) if (!pairs.some(([m]) => m === one) && Object.keys(one.now).length) out.push(`- ${called(one)} ${one.how}: ${short(JSON.stringify(one.now))}`)
  for (const [m, n] of pairs) {
    // Of two that became one the other is in the trash here, and knows which it became, so that it can be taken back.
    if (m.how === "gone" && n.after?.merged_into) continue
    const [was, is] = [fields(m, 0), fields(n, 1)]
    for (const name of new Set([...Object.keys(was), ...Object.keys(is)])) if (was[name] !== is[name] && !(name === "made_by" && was[name] === undefined)) out.push(`${called(n)} ${name}: - ${short(was[name])} + ${short(is[name])}`)
  }
  for (const one of left) if (Object.keys(one.now).length) out.push(`+ ${called(one)} ${one.how}: ${short(JSON.stringify(one.now))}`)
  return out.filter(counts(step))
}
