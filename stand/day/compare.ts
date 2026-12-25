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

/** Differences that are meant, with the reason. Each fits a line as `screens` and `stored` write it. */
export const MEANT: [line: RegExp, why: string, step?: RegExp][] = [
  [/^\+ - (button|text:) "?(Lägg till kolumn|Beräkna)"?$/, "One list took the place of two, and does everywhere what one of them did"],
  [/^\+ - button "Sortera .* (stigande|fallande)"$/, "The heading of a column says aloud what pressing it does"],
  [/^\+ - region "Aviseringar"$/, "The place where notices come is there before the first one"],
  [/Webbformulären är tillfälligt otillgängliga/, "The old program's forms were not up yet when that page was recorded"],
  [/[Ll]ösenord/, "Nobody has a password here"],
  [/Senast aktiv nu/, "Each run has browsers of its own"],
  [/^- - button "Skicka e-post"$/, "Skicka mejl beside it does the same, from the colleague's own Gmail"],
  [/^[-+] - button "Skapa [^"]*": Skapa$/, "The button says Skapa on both, and only what is read aloud differs"],
  [/^\+ - (button|text:) "?(Ta bort|Ta tillbaka|Koppla från|Visa fält|Fler \(\d+\))"?$/, "What can be done stands on the page and not behind a menu"],
  [/^- - button "(Fler alternativ|Expandera relation|Redigera relation|Dölj detaljer)"$/, "What can be done stands on the page and not behind a menu"],
  [/^\+ - (row|cell) ".*Koppla från/, "What can be done stands on the page and not behind a menu"],
  [/^- - button "(Ny|Skapa) anteckning"$/, "The box to write in stands open above the notes"],
  [/^- - button "(Konfidentiella anteckningar|Confidential notes|Website application)"$/, "Only those who were given confidential recruitment by name know of it"],
  [/^- - text: (Legal hold|Legal hold reason Legal hold reason|Sealed notes Sealed notes|Stage history( Stage history)?|Retention explanation.*|Retention.*)$/, "It stands in the panels of the application, for those who may see it"],
  [/^- - text: "Retention explanation/, "It stands in the panels of the application, for those who may see it"],
  [/^- - text: (Falskt|Nej|Underkonsult \(gammal\) Underkonsult \(gammal\))$/, "An empty mark says nothing"],
  [/^[-+] - text: (För För|Förmedlat åt Förmedlat åt|Talent pool Talent pool|Talangpool Talangpool)$/, "The field has another name"],
  [/^deal ".*" place: - -?\d+ \+ as it was$/, "A card has a place of its own only when somebody has moved it"],
  [/^deal ".*" amount: - \{"amount":\d+,"currency":"USD"\} \+ \{"amount":\d+,"currency":"SEK"\}$/, "An amount is in kronor unless somebody says otherwise"],
  [/^(note|task) ".*" blocks: /, "A text is kept once"],
  [/^\+ company ".*" changed: \{"logo_of":"[^,]*\}$/, "Scope fetches the logos itself"],
  [/^(note|task) ".*" (body|heading|title): - "(Submitted on|Website form|Follow up)/, "What came from the website is told in Swedish, and without what only a programmer reads"],
  [/^application ".*" confirmed_at: - as it was \+ "nu"$/, "Here no change of stage can have been missed"],
  [/^- - text: (Skapelsedatum|Senaste uppdatering) \d{4} \S+ \d+ [\d:]+$/, "When something was made is told as how long ago that is"],
  [/^- - text: .*\d{4} \S+ \d+ 10:00( nu)?$/, "A deal closes on a day and at no hour"],
  [/Ansvarig ifylld från kunden/, "Who answers for a contact is worked out, and needs no mark of its own"],
  [/^- - (button|text:) "?Namn · Förnamn"?$/, "A list in the order of names says so by their heading"],
  [/^- - (link "Hoppa till innehållet"|\/url: "#innehall")$/, "What was a page within a page is one of the program's own"],
  [/^- - text: Inga \S+ hittades|^- - button "Lägg till (relation|\S+)"|^\+ - text: Inget här än$/, "What is empty says so in fewer words"],
  [/^[-+] - (button |text: |')"?(Säljare|Ägare)( Säljare|: (Jag|Tomt?))?"?'?$|^[-+] - '?(button|text:) "(Säljare|Ägare): (Jag|Tomt?)"'?$/, "Whoever has a deal is called its seller"],
  [/^\+ - text: Inget hittades$/, "An empty list says that it is"],
  [/^- - button "(Uppdatera vy|Visa uppdateringsalternativ)"$|^\+ - button "Spara som min"$/, "A list stays as somebody left it, and is kept for the others only by who says so"],
  [/^\+ - button "Jobbar på /, "Who seems to work at a customer is put there with one press"],
  [/^- - button ".* Fler alternativ Lägg till ny"$|^\+ - button "\d+"$/, "The heading of a column on a board is several buttons, and says how many stand there"],
  [/^[-+] - '?(button|text:) "Inga utskick sedan: /, "It is a day here, and was a mark"],
  [/^- - text: (Send status|E-post thread|E-post sent)/, "A mail is a record of its own, and no longer a kind of note"],
  [/^[-+] - text: (Ingen aktivitet ännu .*|\p{L}+ \d{4})$/u, "That something was made stands in the timeline, and what followed from it by itself does not"],
  [/^- - (button "(List members and sender|Audience source)|text: (Source People view ID|Lägg till ny$|Räkna alla))|^\+ - button "(Navigera till (föregående|nästa) Utskickslista|Vilka som är med på listan|Var listan får sina personer ifrån|Duplicera listan)"/, "The page of a mailing list has the same buttons under other names"],
  [/^- - text: (Reply|Event (starts|reminder)|Reminder at|Cancellation|Allow re-registration|Jobbansökan stage|Create (new|opportunity)|Kind |Sales stage)/, "What a form has goes by other names, and what nothing ever read did not come along"],
  [/^- - (link|text:) .*(Affärer|affärer|Konsulter|Förfallet|Obetalt|Fakturerat|Konto (opportunities|people)|Senaste aktivitet)/, "Of what somebody may not see it is not said that it is there", /^recruiter /],
  [/^- - link ".* · (Instrumentpanel|Personer|Företag|Affärer|Uppgifter|Anteckningar|Utskickslistor|Jobbansökningar)"$|^- - text: .* · (Personer|Företag|Affärer|Uppgifter|Anteckningar)$/, "The menu says what an entry is called, and nothing more"],
  [/^\+ - (button|text:) "?Något är fel"?$/, "Whoever works here can say that something is wrong"],
  [/^\+ - text: (\d+ \p{L}+\.?|nu) · /u, "A note says when it was, who wrote it and what it was"],
  [/^- - '?(button|text:) "Vilket fält som helst: /, "What somebody looks for stands in the box where they wrote it"],
  [/^- - text: nu (Note|Call) /, "The kinds of note have Swedish names"],
  [/^[-+] - (button "Bifoga fil"|\/url: \S*\/file\/)/, "A file has an address of its own, and is put there by the button above"],
  [/^- - (text|button:?|cell).* \$|^\+ - (text:|cell).*SEK 240k/, "An amount is in kronor unless somebody says otherwise", /makes a deal of it$/],
  [/^[-+] - /, "What is begun from a list opens on the whole page, and Back leads to the list", /(plans a task|starts a list)$/],
  [/^[-+] - (text|paragraph|alert|status|heading|listitem)/, "The panel says the same in other words, and has nobody else to wait for", /stops automatic mail to a person$/],
  [/^\+ - /, "Here the step looks for whom it brought in", /brings people in from a file$/],
  [/^[-+] - (button "(Navigera till|Lägg till i favoriter|Skapa ny post|Hem)|text:)/, "Less fits on a phone, and other buttons stand there", / on a phone/],
  [/^[-+] - (time|button "Skapa affär"|text: Öppna affärer|link "Öppna |\/url: \/object)/, "In the old program the deal was still on its way when that was recorded", /sees what a visitor has just written/],
  [/^[-+] - (button "(Kommandomeny|Vad anteckningen handlar om|Anpassa menyn|Fler alternativ|Navigera till (nästa|föregående) Instrumentpanel)"|navigation "Brödsmula"|\/url: \/objects\/(dashboards|mailings))$/, "A page has its buttons where they are of use"],
  [/^- - \/url: \/object\/applicationStageChange\/|^- - link "\S.* → /, "The changes of stage stand on a page of their own, and in the timeline"],
  [/^\+ - text: Beskrivning .* Följer en vy över personer/, "A mailing list has a description, and says whom it follows"],
  [/^- - (link|text:|\/url)/, "How much of a list is drawn before somebody scrolls is up to each program", /signs in$/],
  [/^[-+] - (link|text: (SEK|\d{4} |[\d.]+[km]$)|\/url|button "1\.[78]m")/, "A column shows its first ten, and the rest when somebody asks", /moves a deal on the board$|viewId=589e9b63/],
  [/^\+ - text: Säljare \p{L}+ \p{L}+$/u, "Whoever has a deal is called its seller"],
  [/^[-+] - (text: nu |link |button "Lägg till i favoriter")/, "The latest come first, and many came at the same moment", /reads the overview$/],
  [/^- - text: (\S.*?)( \1)+$/, "A field with nothing in it is not shown"],
  [/^[-+] - text: (Vi stödjer dina kvadratiska|En kvadratisk bild)|^- - heading "Faraområde"/, "It is said in fewer words, and nobody is asked twice whether to erase themselves"],
  [/^\+ - text: "?(oracle .*)?Submitted on /, "The whole text of a note stands in its cell, and the old program broke off"],
  [/^[-+] - (link|\/url|text:)|another order/, "They were all made in the same moment, so they stand in any order", /viewId=d873cd10/],
  [/^- - (nu nu den vanns|text: Faserna bekräftade)$/, "A field with nothing in it is not shown"],
  [/^[-+] - button "\d+(\.\d+)?[km]"$/, "A sum over a column is rounded, and not cut off"],
  [/^\+ - text: Vad webben kallar det /, "The fields stand in another order, so another line has them"],
  [/^[-+] - text: Kerstin Kollega Vunnen SEK 1\.[12]m /, "An amount in a cell is rounded, and not cut off"],
  [/^\+ - text: nu .* → /, "The timeline says of each change what it was, and does not count them"],
  [/^- - (link|text:) "?(Åtkomst|Utskick och automation)"?$|^- - \/url: \/shebang\/(access|delivery|automation)$/, "The menu leads only to what one may open"],
  [/^- - text: Konto (opportunities|people)$/, "It is told once, on the page of the customer itself", /^(?!admin at \/object\/company\/\S*3$)/],
  [/^- - text: Sparat ✓$|^\+ - text: Ctrl\+Enter sparar$/, "The box to write in says how one saves"],
  [/^\+ (address|report|letter) "/, "Whom somebody has written to, and what became of it, stood in another program's database"],
  [/^note ".*" happened: - as it was \+ "nu"$/, "What a visitor wrote stands in the timeline at when it was written"],
  [/^- - button "Redigera fält"$/, "A field is edited where it stands"],
  [/^[-+] - (link|\/url)/, "Those on a list stand in the order of their whole names, so others are the last in sight", /reads a list$|\/object\/messageList\//],
  [/^[-+] - text: \d{4} \p{L}+\.? \d+$/u, "Midnight fell in one of the two days", /files a contract$/],
  [/^[-+] - /, "A folder in which one may open nothing is not shown, so another is the last to be opened", /^recruiter opens every folder/],
  [/^- - text: Stadium New$/, "The old program had a stage of its own beside the company's, and nobody used it"],
  [/^- - button "Filtrera tidslinje"$/, "A timeline with nothing in it has nothing to leave out"],
  [/^[-+] - in the inbox: \d+$/, "The number at the inbox is right at once here, and one step later in the old program"],
  [/^[-+] - text: .*\(\d[\d\s.k]*\/\d[\d\s.k]*( i .*)?\)$/, "Which place a record has is counted in the list that one came from, or else in the first one"],
  [/^- - text: .* uppdaterad( \d+ fält på .*)?$|^\+ - text: .* (uppdaterade?|skapades av) /, "The timeline says of each change what it was, and does not count them"],
  [/^- - text: \S.* → /, "The timeline says of each change what it was, and what follows from it by itself is not told"],
  [/^- - tablist "Standardlayout/, "Which arrangement a page has is said only to whoever changes it"],
  [/^[-+] - \/url: \S*(\?panel=\S*|\/id#id)$/, "The panel beside a list or a record has its place in the address"],
  [/^[-+] - text: .*((Skapelsedatum|Senaste uppdatering) nu|(Skapad|Uppdaterad) av \S+)/, "When something was made and by whom stands on every page"],
  [/^- - '?button ".* SEK .*"'?$/, "A card on a board is no button, and what stands on it counts by itself"],
  [/^\+ - button "Ladda mer"$/, "A long column says that there is more"],
  [/^\+ - text: Din roll låter dig inte se allt/, "Whoever does not see all that waits for them is told so"],
  [/^- - button ".* Site Sigge Säljare Reply/, "What nothing ever read of a form did not come along"],
  [/^\+ - text: .*(Vald säljare|Ägare före importen|Talangpool|Handlar om|Faktureras via)/, "The fields stand in another order, so another line has them"],
  [/^[-+] - text: .*Viktat belopp( |$)/, "The weighted amount is a number, in whole kronor"],
  [/^- - text: Anteckningar \d+$/, "How many notes there are is seen by looking at them"],
  [/^- - link "(Jonna|Lars) \p{L}+"$/u, "Of many people beside a customer the first by name are shown, and not the first that came"],
  [/^- - '?button ".* (Belopp|Nästa granskning)\b.*"'?$|^- - text: (Belopp|Viktat belopp|Stängningsdatum|Sannolikhet|Företag|Nästa granskning)$/, "An empty field on a card says nothing"],
  [/^[-+] - (button|text:) "?(Relationer|Handlar om|Innehåll|Text|Verksamhet|Appinställningar)"?( \[expanded\])?$/, "The same stands there under another name"],
  [/^- - text: Uppdaterad av → /, "Who changed something is told once, and not as a change of its own"],
  [/^- - '?(button|text:) "Underkonsult: true"'?$/, "A mark that a list asks for is said in words"],
  [/^[-+] - \/url: \/objects\/\w+\?(filter|where)/, "The address of a list with a test is written in another way"],
  [/^[-+] - (link|text:) "?(Webbformulär|Formulär på webben)"?$/, "The forms of the website are a list like every other"],
  [/^- - \/url: (\/page\/id|\/objects\/messageCampaigns)$|^\+ - \/url: \/(mailbox|settings\/mailings)$/, "The shared inbox and mail to many are pages of the program's own"],
]
/** Pages that are not held against the record, since it says nothing of use about them. */
export const UNKNOWN: [page: RegExp, why: string][] = [
  [/at \/settings\/mail-sorting$/, "The old program's sorter was not set up where the record was made"],
  [/at \/settings\/profile$|signs out$/, "One signs in with Google here, so the page about oneself is another"],
  [/at \/(shebang\/)?news$|reads the news$/, "The news were a file of the old program's, and move/news/news.ts brings them at the switch"],
  [/at \/settings\/(accounts(\/(emails|calendars))?|applications|admin-panel|community|profile\/two-factor-authentication\/TOTP)$/, "One's own Gmail and codes are connected in other places, and what the rest was for is not here"],
  [/at \/objects\/jobApplications\?viewId=(4f688195|a9a0175f)/, "The old program works out how long an application is kept by a job that was off where the record was made"],
  [/makes a key for a program$/, "A key is made on another page, and the step sees for itself that it is there"],
  [/^recruiter at \/object\/company\/\S*100$/, "The old page had not drawn its table when that was recorded"],
  [/finds a person by name$/, "The last press fell beside the line in the old program when that was recorded"],
  [/^(seller|recruiter|marketer) at \/shebang\/access$|^(seller|recruiter) at \/settings\/objects\//, "Whoever may not see that page comes to the one about themselves"],
  [/at \/(page\/[-0-9a-f]{36}|objects\/messageCampaigns\b.*)$/, "The shared inbox stands at /mailbox and mail to many at /settings/mailings"],
  [/^recruiter (at \/object\/(opportunity|note|websiteForm)\/|is refused the deals$)/, "Of what somebody may not see it is not said that it is there"],
]
const counts = (step: string) => (line: string) => !MEANT.some(([meant, , only]) => meant.test(line) && (!only || only.test(step)))

/** The menu stands beside every page and is looked at by itself, but for the number at the inbox where both show one. */
const MENU_ENDS = "Ändra storlek på navigeringspanelen", waiting = (screen: string) => /link "Inkorg (\d+)"/.exec(screen)?.[1]
function without_menu(all: string[]) {
  const both = all.every(waiting)
  return all.map((one) => { const lines = one.split("\n"), end = lines.findIndex((line) => line.includes(MENU_ENDS)); return [...(both ? [`- in the inbox: ${waiting(one)}`] : []), ...lines.slice(end + 1)].join("\n") })
}

/** What the new program calls the kinds of record in an address. The old names go on leading there. */
const KINDS: Record<string, string> = { opportunity: "deal", opportunities: "deals", jobApplication: "application", jobApplications: "applications", recruitingJob: "opening", recruitingJobs: "openings", messageList: "list", messageLists: "lists", websiteForm: "form", websiteForms: "forms", kleerAssignment: "assignment", kleerAssignments: "assignments", kleerMonth: "month", kleerMonths: "months" }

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
  ["Utskick blockerade", "Inga utskick sedan"], ["Utskick: anledning", "Varför utskick blockerades eller tilläts"], ["Declined email tracking", "Vill inte bli mätt"],
  ["Applications", "Jobbansökningar"], ["Application", "Jobbansökan"], ["Jobs", "Tjänster"], ["Job", "Tjänst"], ["Next review", "Nästa granskning"], ["Follow-up task ID", "Uppgift för uppföljningen"], ["Case closed on (from source)", "Avslutad, innan den kom hit"],
  ["Stage history confirmed", "Faserna bekräftade"], ["Case closed", "Ärendet avslutat"], ["Evidence kept until", "Sparas till"],
  ["HubSpot owner", "Ägare före importen"], ["HubSpot ID", "Id före importen"], ["Activity type", "Typ"], ["Occurred at", "Inträffade"], ["Done", "Klar"], ["Klart", "Klar"], ["To do", "Att göra"], ["Draft", "Utkast"],
  ["Listmedlemmar", "På en utskickslista"], ["Listmedlem", "På en utskickslista"], ["Listor", "Utskickslistor"], ["Email direction", "Riktning"], ["Email from", "Från"], ["Email", "E-post"], ["Swedish", "Svenska"], ["M ndags", "Måndag"], ["Sales clean-up", "Att städa"], ["Setup", "Inställningar"], ["Expandera post", "Öppna på helsida"], ["Denna vecka", "Den här veckan"], ["Översikt · Instrumentpanel", "Översikt"], ["Talent pool", "Talangpool"], [/\bRetention(?= ?:| Active case$)/gm, "Hur länge den sparas"], [/\bOther$/gm, "Annat"], ["Retired", "Avslutat"], ["Sant", "Ja"], ["Falskt", "Nej"], [/: Tom(?="|$)/gm, ": Tomt"],
  ["Open", "Öppna"], ["Closed", "Stängd"], [/\bActive\b(?! case)/g, "Aktiv"], [/: Icke tom(?="|$)/gm, ": Ifyllt"], ["Contact request", "Kontaktförfrågan"], ["Newsletter signup", "Nyhetsbrevsanmälan"], ["Event registration", "Eventanmälan"],
  ["Source form ID", "Vad webben kallar det"], ["Definition source", "Gjort i"], ["Follow-up owner", "Ansvarig"], ["Follow-up due (days)", "Dagar att svara"], ["Recruitment", "Rekrytering"], ["nu vunnen", "nu den vanns"], ["Mejl och webb", "Formulär på webben"], ["Förfluten", "har varit"], ["In progress", "Pågående"], ["Automatiska utskick", "Inga utskick sedan"], ["Website forms", "Webbformulär"], [/\bWebsite form\b(?!:)/g, "Webbformulär"], ["Newsletter consent field", "Rutan som är ett ja till nyhetsbrevet"], ["Consent statement", "Orden bredvid rutan"],
]
const WORDS = RENAMED.map(([old, now]) => [old instanceof RegExp ? old : new RegExp(String.raw`(?<![\p{L}\d])${old.replace(/[().?]/g, String.raw`\$&`)}(?![\p{L}\d])`, "gu"), now] as const)

/** A line as it counts. The letter in a round picture says nothing that the name beside it does not, and a record's address may say which list it
 * was opened from. */
const short = (all: string) => { const n = Number(all.replace(/\s/g, "")); return (n < 1e6 ? `${(n / 1e3).toFixed(1)}k` : `${(n / 1e6).toFixed(1)}m`).replace(".0", "") }
const plain = (line: string) => line.trim().replace(/\b(\d{1,2}) (\p{L}{3,4}\.?) (\d{4})\b/gu, "$3 $2 $1").replace(/(?<![\d:.]|\d[ \u00a0])\d{1,3}(?:[ \u00a0]\d{3})+(?!\d|[ \u00a0]\d\d(?!\d))/g, short).replace(/(\d),(\d+[kKmM])\b/g, "$1.$2").replace(/(\d[kKmM])\b/g, (one) => one.toLowerCase()).replace(/(\d{4} \S+ \d+) 10:00\b/g, "$1").replace(ID, "id").replace(/\?viewId=id$/, "").replace(/(\/objects?\/)(\w+)/, (_, at, kind) => at + (KINDS[kind] ?? kind)).replace(/(^|["\s])[A-ZÅÄÖ] (?=[A-ZÅÄÖ\d])/g, "$1").replace(/:$/, "").replace(/ : /g, ": ")
export const renamed = (screen: string) => WORDS.reduce((all, [old, now]) => all.replace(old, now), screen)

/** The rows of a list that are drawn beyond those in sight are as many as each program likes, so both end at the same row. */
function as_long(all: string[][]) {
  const rows = all.map((lines) => { const first = lines.find((one) => /^- \/url: \/object\/\w+\/id$/.test(one)); return lines.flatMap((one, i) => (one === first ? [i] : [])) })
  const least = Math.min(...rows.map((one) => one.length))
  return least > 5 ? all.map((lines, i) => (rows[i].length > least ? lines.slice(0, rows[i][least] - 1) : lines)) : all
}

/** What a line says to whoever reads it, without what sort of thing it is, and in which small words. */
const said = (line: string) => line.replace(/^- (\/url: )?/, (_, url) => url ?? "").replace(/^'?(button|link|text|heading|textbox|searchbox|checkbox|radio|switch|tab|tablist|tabpanel|option|combobox|dialog|alert|status|time|code|main|navigation|listitem|list|row|rowgroup|cell|gridcell|columnheader|grid|table|region|complementary|group|radiogroup|contentinfo|article|figure|banner|iframe|separator|document|img|strong|emphasis|paragraph)\b/, "").replace(/\[[a-z]+(=\w+)?\]/g, " ")
const words = (line: string) => (line.startsWith("- /url") ? [said(line).trim()] : said(line).toLowerCase().split(/[\s"':·,;()|→]+|\/(?=\s)/).filter((one) => /[\p{L}\d]/u.test(one)))

/** What one of two screens says and the other says nowhere, line by line, as `- ` for the first and `+ ` for the second. How a page is built and
 * how often it says a thing do not count, and records that both have must stand in the same order. */
export function screens(a: string, b: string, menu = false, step = ""): string[] {
  // Behind these stands an example that says nothing.
  for (const [said, why] of [["Det finns ingen sida här", "There is no such page here."], ["Tyvärr, något gick fel", "The page breaks down."]]) if (b.includes(said) && !a.includes(said)) return [why]
  const [x, y] = as_long((menu ? [renamed(a), b] : without_menu([renamed(a), b])).map((one) => one.split("\n").map(plain).filter(Boolean)))
  const only = (some: string[], others: string[], mark: string) => {
    const there = new Set(others.flatMap(words))
    return [...new Set(some)].filter((line) => words(line).some((one) => !there.has(one))).map((line) => `${mark} ${line}`)
  }
  const rows = (lines: string[]) => [...new Set(lines.flatMap((line, i) => (/^- \/url: \/object\//.test(line) ? [said(lines[i - 1] ?? "").trim()] : [])))]
  // The order counts in a list, but for a few that are alike in what it is sorted by. On a page the blocks stand elsewhere, and a board says its cards row by row or column by column.
  const [p, q] = [a, b].every((one) => one.includes('button "Sortera"')) && !/button "Kvalificering/.test(b) ? [rows(x), rows(y)] : [[], []], both = [p.filter((one) => q.includes(one)), q.filter((one) => p.includes(one))], elsewhere = both[0].filter((one, i) => one !== both[1][i]).length
  return [...only(x, y, "-"), ...only(y, x, "+"), ...(elsewhere * 10 <= both[0].length ? [] : ["The same records in another order."])].filter(counts(step))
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
 * aside in their inbox, nor as what. */
const ASIDE = new Set(["id", "dismissed_as", "made_via", "changed_via", "changed_at", "changed_by"])

/** Nothing is nothing, however it is written, and what stands beside each other in a value has no order. */
function tidy(value: unknown): unknown {
  if (value === false || value === "" || value === undefined || (Array.isArray(value) && !value.length)) return null
  if (Array.isArray(value)) return value.map(tidy)
  return value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([name, one]) => [name, tidy(one)] as const).filter(([, one]) => one !== null).sort(([m], [n]) => (m < n ? -1 : 1))) : value
}

/** Holds what one step did to two databases against each other. `names` leads from the ids that came on the first side to those of the second, and
 * `began` is when each of the two days did. */
export function stored(a: Change[], b: Change[], names: Map<string, string>, began: [number, number]): string[] {
  const plain = (value: unknown, side: 0 | 1): string => {
    const text = JSON.stringify(tidy(value)).replace(ID, (id) => names.get(id) ?? id)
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
  return out.filter(counts(""))
}
