# What does not hold yet

Written by `day.ts` on the main of 0146e19797, fix(front): look at a page as a colleague again, with the session's new name (#279): 6 of 56 steps hold, and 13 of 250 pages. `-` is what the old program has, and `+` what is here instead. What is meant to be otherwise stands with its reason in `MEANT` in compare.ts, and no longer here.

## activity

- [ ] The seller writes a note after a call
  - `stuck: click: Error: strict mode violation: getByText('Samtal', { exact: true }) resolved to 7 elements:     1) <span data-label="" class="t1idxvb1">Samtal</span> aka getByText('Samtal').nth(1)     2) <span data-label=""`
- [ ] The seller plans a task
  - `- - button "Skapa Uppgift": Skapa`
  - `- - button "Mina uppgifter · 50"`
  - `- - text: Mina uppgifter · 50`
  - `- - text: Förfallodatum`
  - `- - 'button "Tilldelad: Jag"'`
  - `- - text: "Tilldelad: Jag"`
  - `- - 'button "Status: Inte Done"'`
  - `- - text: "Status: Inte Done"`
  - and 92 more
- [ ] The seller finishes a task
  - `stuck: waitFor: Timeout 15000ms exceeded. Call log:   - waiting for getByText('Fält').visible().first() to be visible`

## agents

- [ ] The admin makes a key for a program
  - `stuck: fill: Timeout 15000ms exceeded. Call log:   - waiting for getByPlaceholder('T.ex. bakre kontor integration')`
- [ ] 2 of 2 pages say something else, such as for the admin at /settings/developers
  - `2 × - - link "Arbetsyta"`
  - `2 × - - /url: /settings/general`
  - `2 × - - listitem: Utvecklare`
  - `2 × - - text: Utvecklare`
  - `2 × - - link "Webkrokar"`
  - `2 × - - /url: /settings/developers#webhooks`
  - `2 × - - link "Appar"`
  - `2 × - - /url: /settings/developers#apps`
  - `2 × - - link "CLI"`
  - `2 × - - /url: /settings/developers#cli`
  - `2 × - - link "MCP"`
  - `2 × - - /url: /settings/developers#mcp`
  - `2 × - - button "Titta på API-demo"`
  - `2 × - - heading "Dokumentation" [level=2]`
  - `2 × - - text: Testa våra REST- eller GraphQL-API-playgroundar Schema`
  - `2 × - - button "Kärna"`
  - `2 × - - text: Kärna`
  - `2 × - - text: API`
  - `2 × - - button "REST"`
  - `2 × - - text: REST`
  - `2 × - - button "Starta"`
  - `2 × - - heading "API-nycklar" [level=2]`
  - `2 × - - text: Aktiva API-nycklar skapade av dig eller ditt team. Namn Roll Utgång`
  - `2 × - - link "oracle Admin Inom 9 år"`
  - `2 × - - /url: /settings/developers/apis/id`
  - `2 × - - text: oracle Admin Inom 9 år`
  - `2 × - - link "Skapa API-nyckel"`
  - `2 × - - /url: /settings/developers/apis/new`
  - `2 × + - listitem: Arbetsyta`
  - `2 × + - listitem: Agenter och program`
  - and 51 more

## audience

- [ ] The seller stops automatic mail to a person
  - `stuck: click: Timeout 15000ms exceeded. Call log:   - waiting for getByRole('button', { name: 'Blockera utskick', exact: true }).or(getByText('Blockera utskick', { exact: true })).visible().last()`
- [ ] The marketer reads a list
  - `- - text: Listor / Nyhetsbrev (1/4)`
  - `- - button "Navigera till nästa Lista"`
  - `- - button "Navigera till föregående Lista"`
  - `- - button "Lägg till i favoriter"`
  - `- - button "List members and sender": Medlemmar`
  - `- - button "Audience source"`
  - `- - button "Duplicera lista": Duplicera`
  - `- - heading "Nyhetsbrev" [level=3]`
  - and 477 more
- [ ] The marketer starts a list
  - `- - text: Listor`
  - `- - button "Skapa Lista": Skapa`
  - `- - button "All audiences · 5"`
  - `- - text: All audiences · 5`
  - `- - button "Namn"`
  - `- - button "Sortera Namn stigande"`
  - `- - button "Skapelsedatum Sortera Skapelsedatum stigande"`
  - `- - button "Skapelsedatum"`
  - and 43 more

## boards

- [ ] The seller moves a deal on the board
  - `- - button "Skapa Affär": Skapa`
  - `- - button "Affärer · 96"`
  - `- - text: Affärer · 96`
  - `- - button "Kvalificering 1.7m Fler alternativ Lägg till ny"`
  - `- - button "Kvalificering"`
  - `- - button "1.7m"`
  - `- - button "Fler alternativ"`
  - `- - button "Lägg till ny"`
  - and 523 more

## colleagues

- [ ] The recruiter is refused the deals
  - `There is no such page here.`
- [ ] The admin reads who works here
  - `- - link "Arbetsyta"`
  - `- - /url: /settings/general`
  - `- - button "Titta på medlemsdemo"`
  - `- - heading "Alla roller" [level=2]`
  - `- - text: Assign roles to specify access permissions`
  - `- - textbox "Sök en roll..."`
  - `- - button "Filtrera"`
  - `- - text: Namn App Tilldelad till`
  - and 49 more
- [ ] The admin reads who may do what
  - `+ - text: Åtkomst`
  - `+ - button "Alma Admin admin@scope.example.test Admin 2026-12-23"`
  - `+ - button "Kerstin Kollega colleague@scope.example.test Säljare 2026-12-23" [pressed]`
  - `+ - button "Malte Marknad marketer@scope.example.test Ägare 2026-12-23"`
  - `+ - button "Rut Rekryterare recruiter@scope.example.test Rekryterare 2026-12-23"`
  - `+ - button "Sigge Säljare seller@scope.example.test Säljare 2026-12-23"`
  - `+ - complementary "Kerstin Kollega"`
  - `+ - heading "Kerstin Kollega" [level=2]`
  - and 22 more
- [ ] 8 of 8 pages say something else, such as for the recruiter at /shebang/access
  - `4 × - - link "Hoppa till innehållet"`
  - `4 × - - /url: "#innehall"`
  - `4 × - - main`
  - `4 × - - heading "Åtkomst" [level=1]`
  - `4 × + - text: Ägare`
  - `4 × + - text: Admin`
  - `4 × + - text: Säljare`
  - `4 × + - text: Rekryterare`
  - `2 × - - heading "Din roll i CRM får inte ge andra åtkomst." [level=2]`
  - `2 × + - navigation "Brödsmula"`
  - `2 × + - listitem: Användare`
  - `2 × + - listitem: Profil`
  - `2 × + - text: Profil`
  - `2 × + - heading "Bild" [level=2]`
  - `2 × + - button "Ladda upp"`
  - `2 × + - button "Ta bort" [disabled]`
  - `2 × + - text: Vi stödjer dina kvadratiska PNG, JPEG och GIF som är under 10MB`
  - `2 × + - heading "Namn" [level=2]`
  - `2 × + - text: Ditt namn som det kommer att visas Förnamn`
  - `2 × + - text: Efternamn`
  - `2 × + - text: Befattning`
  - `2 × + - textbox "Befattning"`
  - `2 × + - heading "E-post" [level=2]`
  - `2 × + - text: Du loggar in med Google-kontot för den här adressen, och mejl från Scope går hit`
  - `2 × + - button "Byt adress" [disabled]`
  - `2 × + - heading "Tvåfaktorsautentisering" [level=2]`
  - `2 × + - text: Frågar efter en kod från telefonen efter Google`
  - `2 × + - text: Autentiseringsapp Inaktiverad`
  - `2 × + - button "Koppla en app"`
  - `2 × + - heading "Enheter" [level=2]`
  - and 133 more

## customers

- [ ] The seller adds a contact to a customer
  - `stuck: click: Error: strict mode violation: getByText('Lägg till ny') resolved to 3 elements:     1) <span class="_label_1tycy_217">Lägg till ny</span> aka getByRole('button', { name: 'Lägg till ny' }).first()     2) <sp`
- [ ] The seller makes a deal of it
  - `stuck: click: Error: strict mode violation: getByText('Lägg till ny') resolved to 3 elements:     1) <span class="_label_1tycy_217">Lägg till ny</span> aka getByRole('button', { name: 'Lägg till ny' }).first()     2) <sp`
- [ ] The seller wins a deal
  - `stuck: There is no field Säljsteg.`

## dashboards

- [ ] The seller reads the overview
  - `- - text: Instrumentpaneler / Översikt (1/2)`
  - `- - button "Navigera till nästa Instrumentpanel"`
  - `- - button "Navigera till föregående Instrumentpanel"`
  - `- - button "Lägg till i favoriter"`
  - `- - button "Redigera instrumentpanel": Redigera`
  - `- - button "Kommandomeny"`
  - `- - text: Senaste dialoger · Latest conversations`
  - `- - text: Skapelsedatum`
  - and 99 more
- [ ] 3 of 3 pages say something else, such as for the admin at /objects/dashboards?viewId=42ca0b0c-a79d-493e-96c3-058aa87fc291
  - `3 × - - button "Skapa Instrumentpanel": Skapa`
  - `3 × - - text: Titel`
  - `3 × - - text: Skapelsedatum`
  - `3 × - - text: Senaste uppdatering`
  - `3 × - - text: oracle nu nu`
  - `3 × - - text: System nu nu`
  - `2 × + - button "Skapa ny post": Skapa`
  - `2 × + - text: Namn`
  - `2 × + - text: Skapad`
  - `2 × + - text: Senast ändrad`
  - `2 × + - button "Lägg till kolumn"`
  - `2 × + - text: oracle 2026 dec. 23 23:07 2026 dec. 23 23:07`
  - `2 × + - text: System 2026 dec. 23 23:06 2026 dec. 23 23:06`
  - `2 × + - button "Beräkna"`
  - `2 × + - text: Beräkna`
  - `2 × + - button`
  - `1 × - - text: Instrumentpaneler`
  - `1 × - - button "Kommandomeny"`
  - `1 × - - button "All Dashboards · 2"`
  - `1 × - - text: All Dashboards · 2`
  - `1 × - - textbox "Sök"`
  - `1 × - - button "Filtrera"`
  - `1 × - - button "Sortera"`
  - `1 × - - button "Välj"`
  - `1 × - - button "Alternativ"`
  - `1 × - - text: Skapad av`
  - `1 × - - link "Översikt"`
  - `1 × - - /url: /object/dashboard/id`
  - `1 × - - link "My First Dashboard"`

## designer

- [ ] The marketer writes a newsletter
  - `stuck: click: Timeout 15000ms exceeded. Call log:   - waiting for getByRole('link', { name: 'Nytt mejl' }).first()`
- [ ] The marketer puts a mail in the archive
  - `stuck: click: Timeout 15000ms exceeded. Call log:   - waiting for getByRole('listitem').filter({ hasText: 'Personligt brev: exempel' }).getByRole('button', { name: 'Arkivera' })`
- [ ] 4 of 4 pages say something else, such as for the recruiter at /shebang/mail
  - `83 lines differ, in words that are the company's own`

## files

- [ ] The seller files a contract
  - `stuck: click: Timeout 15000ms exceeded. Call log:   - waiting for getByRole('link', { name: 'Filer', exact: true }).last()`

## forms

- [ ] The seller handles what came in from the website
  - `- - in the inbox: 59`
  - `+ - in the inbox: 56`
  - `+ - button "Jobbar på Älvsjö Teknik AB"`
  - `stored: deal "Solgården Finans – Frukostmöte om nätverk" place: - 0 + as it was`
  - `stored: deal "Solgården Finans – Frukostmöte om nätverk" made_by: - as it was + "f7cea50d-8aeb-4fbe-b7d7-d11d1c9d576d"`
- [ ] 4 of 4 pages say something else, such as for the recruiter at /forms
  - `3 × + - button "Jobbar på Solgården Finans AB"`
  - `1 × + - text: Formulär`
  - `1 × + - tablist "Formulär"`
  - `1 × + - tab "Inkommande" [selected]`
  - `1 × + - tab "Aktiva formulär"`
  - `1 × + - tabpanel "Inkommande"`
  - `1 × + - alert`
  - `1 × + - text: Det gick inte att hämta formulärsvaren. Kontrollera din behörighet och försök igen.`
  - `1 × + - button "Att hantera" [pressed]`
  - `1 × + - button "Alla"`
  - `1 × + - button "Klart"`
  - `1 × + - button "Spam"`
  - `1 × + - searchbox "Sök bland formulärsvar"`
  - `1 × + - button "Alla formulär" [pressed]`
  - `1 × + - contentinfo: Av sekretesskäl visas jobbansökningar bara under Rekrytering → Ansökningar.`

## front-records

- [ ] The seller sees a colleague change a deal as it happens
  - `- - text: Affärer / Konsult på plats Lövberga (13/96 i Efter stadium → New)`
  - `- - button "Navigera till nästa Affär"`
  - `- - button "Navigera till föregående Affär"`
  - `- - button "Lägg till i favoriter"`
  - `- - button "Skicka e-post"`
  - `- - heading "Konsult på plats Lövberga" [level=3]`
  - `- - link "Tidslinje"`
  - `- - /url: /object/deal/id#id`
  - and 107 more
- [ ] The seller and a colleague change the same deal at the same time
  - `stuck: There is no field Win probability.`
- [ ] The seller and a colleague change the same amount at the same time, and one is told
  - `stuck: waitFor: Timeout 15000ms exceeded. Call log:   - waiting for getByText(/\u00E4ndra|hann f\u00F6re|n\u00E5gon annan/i).visible().first() to be visible`

## front-start

- [ ] The seller signs in
  - `- - button "Exempelbolaget"`
  - `- - text: Exempelbolaget`
  - `- - link "Mina kontakter · Personer"`
  - `- - text: Mina kontakter · Personer`
  - `- - link "Underkonsulter · Personer"`
  - `- - text: Underkonsulter · Personer`
  - `- - link "Personer"`
  - `- - text: Personer`
  - and 64 more
- [ ] The recruiter signs in
  - `- - button "Exempelbolaget"`
  - `- - text: Exempelbolaget`
  - `- - link "Inkorg 8"`
  - `- - /url: /inbox`
  - `- - text: Inkorg 8`
  - `- - link "Kunder · Företag"`
  - `- - text: Kunder · Företag`
  - `- - link "Mina kontakter · Personer"`
  - and 429 more
- [ ] The marketer signs in
  - `- - button "Exempelbolaget"`
  - `- - text: Exempelbolaget`
  - `- - link "Mina kontakter · Personer"`
  - `- - text: Mina kontakter · Personer`
  - `- - link "Underkonsulter · Personer"`
  - `- - text: Underkonsulter · Personer`
  - `- - link "Personer"`
  - `- - text: Personer`
  - and 64 more
- [ ] The admin signs in
  - `- - button "Exempelbolaget"`
  - `- - text: Exempelbolaget`
  - `- - link "Mina kontakter · Personer"`
  - `- - text: Mina kontakter · Personer`
  - `- - link "Underkonsulter · Personer"`
  - `- - text: Underkonsulter · Personer`
  - `- - link "Personer"`
  - `- - text: Personer`
  - and 64 more
- [ ] 7 of 9 pages say something else, such as for the admin at /settings/layout
  - `5 × There is no such page here.`
  - `2 × - - text: Kommandon 99`
  - `2 × - - text: Visningar 111`
  - `2 × - - text: Sidor 69`
  - `2 × - - text: Widgets 17`
  - `2 × + - text: Kommandon 0`
  - `2 × + - text: Visningar 80`
  - `2 × + - text: Sidor 27`

## gmail

- [ ] 9 of 13 pages say something else, such as for the admin at /settings/accounts
  - `6 × There is no such page here.`
  - `3 × - - listitem: Konto`
  - `3 × - - text: Konto`
  - `3 × - - heading "Anslutna konton" [level=2]`
  - `3 × - - text: Hantera dina internetkonton.`
  - `3 × - - link "Anslut via IMAP/SMTP"`
  - `3 × - - /url: /settings/accounts/new-imap-smtp-caldav-connection`
  - `3 × - - text: Anslut via IMAP/SMTP`
  - `3 × - - heading "Blocklista" [level=2]`
  - `3 × - - text: Uteslut följande personer och domäner från min e-postsynk. Interna konversationer kommer inte att importeras`
  - `3 × - - textbox "eddy@gmail.com, @apple.com"`
  - `3 × - - button "Lägg till i blocklistan"`
  - `3 × - - heading "Inställningar" [level=2]`
  - `3 × - - text: Konfigurera dina e-post- och kalenderinställningar.`
  - `3 × - - link "E-postmeddelanden Ställ in e-postns synlighet, hantera din blocklista och mer."`
  - `3 × - - /url: /settings/accounts/emails`
  - `3 × - - text: E-postmeddelanden`
  - `3 × - - text: Ställ in e-postns synlighet, hantera din blocklista och mer.`
  - `3 × - - link "Kalender Konfigurera och anpassa dina kalenderinställningar."`
  - `3 × - - /url: /settings/accounts/calendars`
  - `3 × - - text: Kalender`
  - `3 × - - text: Konfigurera och anpassa dina kalenderinställningar.`
  - `3 × + - listitem: Appinställningar`
  - `3 × + - text: Appinställningar`
  - `3 × + - region "Gmail (läsa, bara de mejl du väljer)"`
  - `3 × + - heading "Gmail (läsa, bara de mejl du väljer)" [level=2]`
  - `3 × + - text: För att hitta mejl att logga, och för din signatur och dina avsändare när du skriver härifrån. Inget sparas utom det du väljer.`
  - `3 × + - strong: Inte ansluten`
  - `3 × + - button "Lägg till anslutning"`
  - `3 × + - region "Gmail (skicka mejl du skriver i CRM)"`
  - and 2 more

## import-export

- [ ] The seller takes a list home as a file
  - `stuck: click: Timeout 15000ms exceeded. Call log:   - waiting for getByText('Exportera vy')`
- [ ] The seller brings people in from a file
  - `stuck: click: Timeout 15000ms exceeded. Call log:   - waiting for getByRole('button', { name: 'Importera Personer' }).last()`

## inbox

- [ ] The seller reads the inbox and puts something off
  - `stored: mark "909b4831-235f-88a1-8f6a-34ee076fa214" made_by: - as it was + "f7cea50d-8aeb-4fbe-b7d7-d11d1c9d576d"`
  - `stored: mark "e0cfe205-060f-8402-80f5-ba91af5709ed" made_by: - as it was + "f7cea50d-8aeb-4fbe-b7d7-d11d1c9d576d"`
  - `stored: mark "e0cfe205-060f-8402-80f5-ba91af5709ed" dismissed_as: - as it was + "negotiation 2026-11-26"`
- [ ] 3 of 4 pages say something else, such as for the seller at /inbox
  - `2 × - - alert`
  - `2 × - - text: Webbformulären är tillfälligt otillgängliga.`
  - `1 × - - 'button "Uppgifter Oläst nu Follow up Kontakta oss: Ida Kihl Ida Kihl"'`
  - `1 × - - strong: "Follow up Kontakta oss: Ida Kihl"`
  - `1 × - - text: Ida Kihl`
  - `1 × - - 'button "Uppgifter Oläst nu Follow up Frukostmöte om nätverk: Saga Kihl Saga Kihl"'`
  - `1 × - - strong: "Follow up Frukostmöte om nätverk: Saga Kihl"`
  - `1 × - - text: Saga Kihl`
  - `1 × - - 'button "Uppgifter Oläst nu Follow up Kontakta oss: Agnes Klint Agnes Klint"'`
  - `1 × - - strong: "Follow up Kontakta oss: Agnes Klint"`
  - `1 × - - text: Agnes Klint`
  - `1 × - - 'button "Uppgifter Oläst nu Follow up Frukostmöte om nätverk: Greta Klint Greta Klint"'`
  - `1 × - - strong: "Follow up Frukostmöte om nätverk: Greta Klint"`
  - `1 × - - text: Greta Klint`
  - `1 × - - 'button "Uppgifter Oläst nu Follow up Kontakta oss: Ivar Klint Ivar Klint"'`
  - `1 × - - strong: "Follow up Kontakta oss: Ivar Klint"`
  - `1 × - - text: Ivar Klint`
  - `1 × - - 'button "Uppgifter Oläst nu Follow up Frukostmöte om nätverk: Sixten Klint Sixten Klint"'`
  - `1 × - - strong: "Follow up Frukostmöte om nätverk: Sixten Klint"`
  - `1 × - - text: Sixten Klint`
  - `1 × - - 'button "Uppgifter Oläst nu Follow up Kontakta oss: Alva Kvist Alva Kvist"'`
  - `1 × - - strong: "Follow up Kontakta oss: Alva Kvist"`
  - `1 × - - text: Alva Kvist`
  - `1 × - - 'button "Uppgifter Oläst nu Follow up Frukostmöte om nätverk: Hanna Kvist Hanna Kvist"'`
  - `1 × - - strong: "Follow up Frukostmöte om nätverk: Hanna Kvist"`
  - `1 × - - text: Hanna Kvist`
  - `1 × - - text: Uppgifter`
  - `1 × + - button "Formulär"`
  - `1 × + - button "Formulär Oläst nu Ida Kihl Kontakta oss"`
  - `1 × + - text: Formulär`
  - and 19 more

## intake

- [ ] The seller sees what a visitor has just written on the website
  - `stuck: The website got 401.`

## kleer

- [ ] `move` leaves these old tables behind
  - `_kleerAssignment, _kleerMonth`

## lists

- [ ] The seller reads the customer list
  - `- - in the inbox: 59`
  - `- - button "Skapa Företag": Skapa`
  - `- - button "Kunder · 10"`
  - `- - text: Kunder · 10`
  - `- - textbox "Sök": stenvik`
  - `- - 'button "Vilket fält som helst: stenvik"'`
  - `- - text: "Vilket fält som helst: stenvik"`
  - `- - button "Lägg till filter"`
  - and 88 more
- [ ] The seller reads the customer list on a phone
  - `- - button "Skapa Företag"`
  - `- - button "Lägg till filter"`
  - `- - text: Domännamn`
  - `- - text: Kontoinnehavare`
  - `- - text: Pågående diskussioner`
  - `- - text: Intresseområden`
  - `- - text: Senaste faktura`
  - `+ - button "Skapa ny post"`
  - and 11 more
- [ ] 92 of 93 pages say something else, such as for the recruiter at /objects/companies?viewId=ae206d0b-5bc3-4092-be6e-64939e660f27
  - `82 × + - button "Skapa ny post": Skapa`
  - `73 × + - button "Lägg till kolumn"`
  - `67 × - - button "Lägg till filter"`
  - `38 × + - button "Beräkna"`
  - `38 × + - text: Beräkna`
  - `32 × + - region "Aviseringar"`
  - `27 × - - text: Personer`
  - `27 × - - button "Skapa Person": Skapa`
  - `26 × + - text: People`
  - `21 × - - text: Relationer`
  - `21 × + - text: Is about`
  - `19 × - - button "Skapa Affär": Skapa`
  - `17 × - - text: Stängningsdatum`
  - `15 × + - text: Namn`
  - `15 × + - 'button "Kind of deal: Consulting"'`
  - `15 × + - text: "Kind of deal: Consulting"`
  - `14 × + - text: Fas`
  - `14 × + - text: Closes`
  - `14 × - - 'button "Typ av affär: Consulting"'`
  - `14 × - - text: "Typ av affär: Consulting"`
  - `13 × - - text: Ägare`
  - `13 × + - button "Välj"`
  - `13 × - - text: Säljsteg`
  - `12 × - - text: Befattning`
  - `12 × - - text: E-post`
  - `12 × + - text: Job title`
  - `12 × + - text: E-mail`
  - `12 × - - button "Namn · Förnamn"`
  - `12 × - - text: Namn · Förnamn`
  - `12 × - - button "Skapa Uppgift": Skapa`
  - and 1297 more

## many

- [ ] The seller deletes a task by mistake and takes it back
  - `stuck: waitFor: Timeout 15000ms exceeded. Call log:   - waiting for getByText('Fält').visible().first() to be visible`
- [ ] The seller makes one of two people who are the same
  - `stuck: click: Timeout 15000ms exceeded. Call log:   - waiting for getByRole('button', { name: 'Slå ihop Personer' }).last()`

## menu

- [ ] The seller opens every folder of the menu
  - `- - button "Exempelbolaget"`
  - `- - text: Exempelbolaget`
  - `- - link "Mina kontakter · Personer"`
  - `- - text: Mina kontakter · Personer`
  - `- - link "Underkonsulter · Personer"`
  - `- - text: Underkonsulter · Personer`
  - `- - link "Personer"`
  - `- - text: Personer`
  - and 208 more
- [ ] The seller finds a person by name
  - `stuck: click: Timeout 15000ms exceeded. Call log:   - waiting for getByText('Nora Nykund').last()`
- [ ] The seller keeps a customer as a favourite
  - `stuck: click: Timeout 15000ms exceeded. Call log:   - waiting for getByRole('button', { name: 'Lägg till i favoriter', exact: true }).or(getByText('Lägg till i favoriter', { exact: true })).visible().last()`
- [ ] The recruiter opens every folder of the menu
  - `- - button "Exempelbolaget"`
  - `- - text: Exempelbolaget`
  - `- - link "Inkorg 8"`
  - `- - /url: /inbox`
  - `- - text: Inkorg 8`
  - `- - link "Kunder · Företag"`
  - `- - text: Kunder · Företag`
  - `- - link "Mina kontakter · Personer"`
  - and 385 more
- [ ] The marketer opens every folder of the menu
  - `- - button "Exempelbolaget"`
  - `- - text: Exempelbolaget`
  - `- - link "Mina kontakter · Personer"`
  - `- - text: Mina kontakter · Personer`
  - `- - link "Underkonsulter · Personer"`
  - `- - text: Underkonsulter · Personer`
  - `- - link "Personer"`
  - `- - text: Personer`
  - and 208 more
- [ ] The admin opens every folder of the menu
  - `- - button "Exempelbolaget"`
  - `- - text: Exempelbolaget`
  - `- - link "Mina kontakter · Personer"`
  - `- - text: Mina kontakter · Personer`
  - `- - link "Underkonsulter · Personer"`
  - `- - text: Underkonsulter · Personer`
  - `- - link "Personer"`
  - `- - text: Personer`
  - and 208 more
- [ ] 8 of 8 pages say something else, such as for the recruiter at /page/8bd81c83-e247-45d1-95f7-267fced12507
  - `8 × There is no such page here.`

## news

- [ ] The marketer reads the news
  - `stuck: waitFor: Timeout 15000ms exceeded. Call log:   - waiting for getByRole('heading').first() to be visible`
- [ ] 4 of 4 pages say something else, such as for the recruiter at /shebang/news
  - `106 lines differ, in words that are the company's own`

## record-page

- [ ] The seller opens a customer and reads every tab
  - `stuck: click: Timeout 15000ms exceeded. Call log:   - waiting for getByRole('link', { name: 'Konsulter', exact: true }).last()`
- [ ] The seller corrects what a person does
  - `stuck: There is no field Befattning.`
- [ ] The seller opens a customer on a phone and writes a note
  - `stuck: click: Timeout 15000ms exceeded. Call log:   - waiting for getByRole('link', { name: 'Anteckningar', exact: true }).last()`
- [ ] 44 of 44 pages say something else, such as for the recruiter at /object/company/0a0b0c0d-0000-4000-800c-000000000003
  - `32 × - - button "Lägg till i favoriter"`
  - `32 × - - text: Fält`
  - `32 × - - text: Skapad av oracle`
  - `29 × - - link "Anteckningar"`
  - `29 × - - link "Uppgifter"`
  - `29 × - - link "Tidslinje"`
  - `29 × - - link "Filer"`
  - `29 × - - text: Skapelsedatum nu`
  - `28 × + - heading "Fält" [level=2]`
  - `27 × + - button "Ta bort"`
  - `26 × - - button "Expandera relation"`
  - `25 × + - button "System" [expanded]`
  - `24 × - - button "Lägg till relation": Lägg till`
  - `23 × - - text: E-post`
  - `21 × - - button "Filtrera tidslinje"`
  - `21 × - - button "Skapa relaterad"`
  - `21 × - - button "Skicka e-post"`
  - `20 × - - text: Intresseområden Intresseområden`
  - `20 × - - text: Affärer`
  - `20 × - - link "Visa alla affärsmöjligheter som är länkade till den här posten"`
  - `20 × - - text: Telefoner`
  - `19 × + - button "Allmänt" [expanded]`
  - `18 × + - text: Webbadress`
  - `18 × - - text: Tidslinje`
  - `17 × + - button "Lägg till ny"`
  - `17 × + - text: E-mail`
  - `17 × + - text: Telefon`
  - `17 × + - heading "Företag" [level=2]`
  - `16 × - - button "Fler alternativ"`
  - `15 × + - heading "Opportunities" [level=2]`
  - and 790 more

## recruitment

- [ ] The recruiter reads jobs and applications
  - `stuck: click: Timeout 15000ms exceeded. Call log:   - waiting for getByRole('button', { name: 'Recruitment', exact: true }).or(getByText('Recruitment', { exact: true })).visible().last()`
- [ ] The recruiter takes an applicant to the next interview
  - `stuck: waitFor: Timeout 15000ms exceeded. Call log:   - waiting for getByText('Fält').visible().first() to be visible`
- [ ] The recruiter says no to an applicant
  - `stuck: waitFor: Timeout 15000ms exceeded. Call log:   - waiting for getByText('Fält').visible().first() to be visible`
- [ ] The recruiter is refused an ordinary note about an applicant
  - `stuck: waitFor: Timeout 15000ms exceeded. Call log:   - waiting for getByText('Fält').visible().first() to be visible`
- [ ] 31 of 32 pages say something else, such as for the recruiter at /objects/recruitingJobs?viewId=dfe18310-5c08-4842-ba1a-3f4245d1141a
  - `19 × - - text: Applications`
  - `18 × + - button "Skapa ny post": Skapa`
  - `15 × - - button "Skapa Application": Skapa`
  - `14 × + - text: Jobbansökningar`
  - `12 × - - button "Lägg till i favoriter"`
  - `12 × - - link "Tidslinje"`
  - `12 × - - link "Uppgifter"`
  - `12 × - - link "Anteckningar"`
  - `12 × - - link "Filer"`
  - `12 × - - text: Fält`
  - `12 × - - text: Skapelsedatum 2026 dec. 23 23:08`
  - `12 × - - text: Skapad av oracle`
  - `12 × - - text: Senaste uppdatering 2026 dec. 23 23:08`
  - `12 × - - text: Uppdaterad av oracle Tidslinje`
  - `12 × - - button "Filtrera tidslinje"`
  - `12 × - - button "Skapa relaterad"`
  - `12 × - - text: Ingen aktivitet ännu Det finns ingen aktivitet kopplad till den här posten.`
  - `12 × + - button "Fler (2)"`
  - `12 × + - text: Fler (2)`
  - `11 × - - button "Lägg till filter"`
  - `11 × - - text: Stadium`
  - `11 × - - text: Retention explanation`
  - `11 × - - text: Inga Application hittades Inga poster som matchar filterkriterierna hittades.`
  - `11 × - - button "Lägg till Application"`
  - `11 × + - text: Fas`
  - `11 × + - button "Lägg till kolumn"`
  - `9 × + - button "Ta bort"`
  - `8 × - - button "-"`
  - `8 × - - button "Fler alternativ"`
  - `8 × - - button "Lägg till ny"`
  - and 353 more

## shape

- [ ] The admin adds a field to customers
  - `- - link "Layout"`
  - `- - /url: /settings/objects/companies#layout`
  - `- - text: Relation mellan det här objektet och andra objekt`
  - `- - button "Filtrera"`
  - `- - text: Namn`
  - `- - text: App Typ`
  - `- - link "Företag"`
  - `- - /url: /settings/objects/companies`
  - and 446 more
- [ ] 10 of 10 pages say something else, such as for the recruiter at /settings/objects/companies
  - `6 × - - text: Namn`
  - `4 × - - link "Användare"`
  - `4 × - - /url: /settings/profile`
  - `4 × - - /placeholder: Tim`
  - `4 × - - /placeholder: Cook`
  - `4 × - - text: E-posten associerad med ditt konto`
  - `4 × - - text: Förbättrar säkerheten genom att kräva en kod tillsammans med ditt lösenord`
  - `4 × - - link "Autentiseringsapp Inaktiverad"`
  - `4 × - - /url: /settings/profile/two-factor-authentication/TOTP`
  - `4 × - - heading "Byt Lösenord" [level=2]`
  - `4 × - - text: Ta emot ett e-postmeddelande med länk för att uppdatera lösenordet`
  - `4 × - - button "Byt Lösenord"`
  - `4 × - - text: Enheter med en aktiv session på ditt konto`
  - `4 × - - text: Chrome på Linux Senast aktiv nu · ::ffff:10.0.2.2 Den här enheten`
  - `4 × - - text: Okänd enhet Senast aktiv nu · ::ffff:10.10.20.140`
  - `4 × - - button "Fler alternativ"`
  - `4 × - - button "Logga ut alla andra enheter"`
  - `4 × - - heading "Faraområde" [level=2]`
  - `4 × - - text: Radera konto och all associerad data`
  - `4 × - - button "Radera konto"`
  - `4 × + - listitem: Användare`
  - `4 × + - text: Befattning`
  - `4 × + - textbox "Befattning"`
  - `4 × + - text: Du loggar in med Google-kontot för den här adressen, och mejl från Scope går hit`
  - `4 × + - button "Byt adress" [disabled]`
  - `4 × + - text: Frågar efter en kod från telefonen efter Google`
  - `4 × + - button "Koppla en app"`
  - `4 × + - button "Logga ut alla andra"`
  - `4 × + - text: Där du är inloggad`
  - `4 × + - text: Okänd enhet ::ffff:10.10.20.140 · 23 dec. 2026 23:06`
  - and 634 more

## signin

- [ ] The admin signs out
  - `- - link "Scope"`
  - `- - /url: /welcome`
  - `- - text: Välkommen, Exempelbolaget.`
  - `- - textbox "E-post"`
  - `- - button "Fortsätt"`
  - `- - link "Integritetspolicy"`
  - `- - /url: https://…`
  - `- - link "Källkod"`
  - and 4 more
- [ ] 8 of 12 pages say something else, such as for the recruiter at /settings/profile
  - `4 × - - button "Exempelbolaget"`
  - `4 × - - text: Exempelbolaget`
  - `4 × - - button "Dokumentation"`
  - `4 × - - text: Dokumentation`
  - `4 × - - link "Användare"`
  - `4 × - - /url: /settings/profile`
  - `4 × - - /placeholder: Tim`
  - `4 × - - /placeholder: Cook`
  - `4 × - - text: E-posten associerad med ditt konto`
  - `4 × - - text: Förbättrar säkerheten genom att kräva en kod tillsammans med ditt lösenord`
  - `4 × - - link "Autentiseringsapp Inaktiverad"`
  - `4 × - - /url: /settings/profile/two-factor-authentication/TOTP`
  - `4 × - - heading "Byt Lösenord" [level=2]`
  - `4 × - - text: Ta emot ett e-postmeddelande med länk för att uppdatera lösenordet`
  - `4 × - - button "Byt Lösenord"`
  - `4 × - - text: Enheter med en aktiv session på ditt konto`
  - `4 × - - text: Chrome på Linux Senast aktiv nu · ::ffff:10.0.2.2 Den här enheten`
  - `4 × - - text: Okänd enhet Senast aktiv nu · ::ffff:10.10.20.140`
  - `4 × - - button "Fler alternativ"`
  - `4 × - - button "Logga ut alla andra enheter"`
  - `4 × - - heading "Faraområde" [level=2]`
  - `4 × - - text: Radera konto och all associerad data`
  - `4 × - - button "Radera konto"`
  - `4 × + - button "Scope"`
  - `4 × + - text: Scope`
  - `4 × + - link "Appinställningar"`
  - `4 × + - /url: /settings/app-preferences`
  - `4 × + - text: Appinställningar`
  - `4 × + - listitem: Användare`
  - `4 × + - text: Befattning`
  - and 73 more
